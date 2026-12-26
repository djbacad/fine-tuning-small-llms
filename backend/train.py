"""Supervised fine-tuning with Unsloth. One process per adapter for clean VRAM measurements."""
import argparse
import json
from time import perf_counter

from velari.language import SEED, splits, train_digest
from velari.paths import ARTIFACTS, MODELS, STUDY_EPOCHS, configure
from velari.prompts import chat

configure()


def encode(row, tokenizer):
    prefix = tokenizer.encode(chat(tokenizer, row.english(), "base"), add_special_tokens=False)
    answer = tokenizer.encode(row.target(), add_special_tokens=False) + [tokenizer.eos_token_id]
    # Ignore all prompt tokens in the language modelling objective.
    return prefix + answer, [-100] * len(prefix) + answer


def collate(rows, pad, device="cuda"):
    import torch

    width = max(len(ids) for ids, _ in rows)
    inputs, labels, masks = [], [], []
    for ids, target in rows:
        n = width - len(ids)
        inputs.append(ids + [pad] * n)
        labels.append(target + [-100] * n)
        masks.append([1] * len(ids) + [0] * n)
    return {key: torch.tensor(values, device=device) for key, values in
            [("input_ids", inputs), ("labels", labels), ("attention_mask", masks)]}


def train(args):
    from unsloth import FastLanguageModel
    import torch
    import bitsandbytes as bnb
    from transformers import get_cosine_schedule_with_warmup, set_seed

    quantized = args.method == "qlora"
    checkpoint = MODELS[args.model]
    if args.epoch_study:
        if args.run or args.epochs != STUDY_EPOCHS[-1]:
            raise ValueError("The epoch study uses its own folder and a 12-epoch learning-rate schedule")
        args.run = f"epochs/{args.model}"
    else:
        args.run = args.run or args.model
    set_seed(args.seed)
    torch.cuda.reset_peak_memory_stats()
    setup_start = perf_counter()
    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=str(checkpoint.path), max_seq_length=128, dtype=torch.bfloat16,
        load_in_4bit=quantized, load_in_16bit=not quantized, local_files_only=True,
        device_map={"": 0},
    )
    four_bit = sum(isinstance(m, bnb.nn.Linear4bit) for m in model.modules())
    projection = model.model.layers[0].self_attn.q_proj.weight
    if quantized != bool(four_bit) or (not quantized and projection.dtype != torch.bfloat16):
        raise RuntimeError(f"Wrong base precision for {args.method}, found {projection.dtype}")
    model = FastLanguageModel.get_peft_model(
        model, r=args.rank, lora_alpha=2 * args.rank, lora_dropout=0, bias="none",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        use_gradient_checkpointing=False, random_state=args.seed,
    )
    trainable = [p for p in model.parameters() if p.requires_grad]
    if any("lora_" not in name for name, p in model.named_parameters() if p.requires_grad):
        raise RuntimeError("The base model must remain frozen")
    training, validation, _ = splits(count=args.count)
    data = [encode(row, tokenizer) for row in training]
    dev = [encode(row, tokenizer) for row in validation]
    if max(len(ids) for ids, _ in data + dev) > 128:
        raise ValueError("Increase max_seq_length")
    effective = args.batch * args.accumulate
    if args.count % effective:
        raise ValueError("Training count must be divisible by the effective batch size")
    steps = args.count // effective * args.epochs
    optimizer = torch.optim.AdamW(trainable, lr=args.lr, weight_decay=0.01, fused=True)
    schedule = get_cosine_schedule_with_warmup(optimizer, max(1, steps // 20), steps)
    model.config.use_cache = False
    output = ARTIFACTS / args.run / args.method
    output.mkdir(parents=True, exist_ok=True)
    metadata = dict(vars(args), revision=checkpoint.revision, train_digest=train_digest(training),
                    gpu=torch.cuda.get_device_name(),
                    base_dtype=str(projection.dtype), four_bit_layers=four_bit,
                    trainable=sum(p.numel() for p in trainable), steps=steps,
                    setup_seconds=round(perf_counter() - setup_start, 2), history=[])
    print(json.dumps(metadata), flush=True)
    model.train()
    generator = torch.Generator().manual_seed(args.seed)
    step = 0
    torch.cuda.synchronize()
    start = perf_counter()
    validation_time = 0.0
    snapshot_time = 0.0
    for epoch in range(args.epochs):
        order = torch.randperm(len(data), generator=generator).tolist()
        losses = []
        for offset in range(0, len(order), effective):
            batch_loss = 0.0
            optimizer.zero_grad(set_to_none=True)
            for i in range(offset, offset + effective, args.batch):
                batch = collate([data[j] for j in order[i:i + args.batch]], tokenizer.pad_token_id)
                with torch.autocast("cuda", dtype=torch.bfloat16):
                    loss = model(**batch).loss / args.accumulate
                loss.backward()
                batch_loss += loss.detach().item()
            torch.nn.utils.clip_grad_norm_(trainable, 1.0, error_if_nonfinite=True)
            last_lr = optimizer.param_groups[0]["lr"]
            optimizer.step()
            schedule.step()
            step += 1
            losses.append(batch_loss)
            if step == 1 or step % 10 == 0:
                print(f"{step}/{steps}  loss {batch_loss:.4f}  elapsed {perf_counter()-start:.1f}s", flush=True)

        torch.cuda.synchronize()
        val_start = perf_counter()
        training_time = val_start - start - validation_time - snapshot_time
        model.eval()
        val_losses = []
        with torch.no_grad(), torch.autocast("cuda", dtype=torch.bfloat16):
            for i in range(0, len(dev), args.batch):
                batch = collate(dev[i:i + args.batch], tokenizer.pad_token_id)
                val_losses.append(model(**batch).loss.item())
        model.train()
        torch.cuda.synchronize()
        validation_time += perf_counter() - val_start
        record = {"epoch": epoch + 1, "train_loss": round(sum(losses) / len(losses), 5),
                  "validation_loss": round(sum(val_losses) / len(val_losses), 5)}
        if args.epoch_study:
            record.update(steps=step, learning_rate=last_lr, training_seconds=round(training_time, 2))
            if epoch + 1 in STUDY_EPOCHS:
                before_save = perf_counter()
                path = output / f"epoch-{epoch + 1:02d}"
                model.save_pretrained(str(path), safe_serialization=True)
                torch.cuda.synchronize()
                snapshot_time += perf_counter() - before_save
        metadata["history"].append(record)
        print(record, flush=True)
    torch.cuda.synchronize()
    metadata.update(
        training_seconds=round(perf_counter() - start - validation_time - snapshot_time, 2),
        validation_seconds=round(validation_time, 2),
        peak_mib=round(torch.cuda.max_memory_allocated() / 2**20, 1),
        reserved_mib=round(torch.cuda.max_memory_reserved() / 2**20, 1),
    )
    if args.epoch_study:
        metadata["snapshot_seconds"] = round(snapshot_time, 2)
    else:
        model.save_pretrained(str(output), safe_serialization=True)
        metadata["adapter_mib"] = round((output / "adapter_model.safetensors").stat().st_size / 2**20, 2)
    staged = output / "training.json.tmp"
    staged.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    staged.replace(output / "training.json")
    print(json.dumps(metadata), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("method", choices=["lora", "qlora"])
    parser.add_argument("--model", choices=MODELS, default="qwen")
    parser.add_argument("--run", help="Adapter folder (defaults to the model key)")
    parser.add_argument("--count", type=int, default=1024)
    parser.add_argument("--batch", type=int, default=8)
    parser.add_argument("--accumulate", type=int, default=2)
    parser.add_argument("--epochs", type=int)
    parser.add_argument("--epoch-study", action="store_true", help="Save seven checkpoints in a separate 12-epoch study")
    parser.add_argument("--rank", type=int, default=16)
    parser.add_argument("--lr", type=float, default=0.0005)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()
    if args.epochs is None:
        args.epochs = STUDY_EPOCHS[-1] if args.epoch_study else 4
    train(args)
