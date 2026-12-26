"""Score all matching adapters and prompting baselines. No training or network access."""
import argparse
import json
from importlib.metadata import version
from statistics import mean, median
from time import perf_counter

from velari.inference import Translator, MAX_TOKENS
from velari.language import GROUPS, SEED, NOUNS, SUBJECTS, VERBS, NEW, DRINKS, score, splits, train_digest
from velari.paths import ARTIFACTS, MODELS, RESULTS
from velari.prompts import ARMS, LEXICON, retrieve, prompt


def aggregate(rows):
    return {key: round(mean(row[key] for row in rows) * 100, 2) for key in rows[0]}


def evaluate(args):
    args.run = args.run or args.model
    checkpoint = MODELS[args.model]
    folder = ARTIFACTS / args.run
    training = {name: json.loads((folder / name / "training.json").read_text(encoding="utf-8"))
                for name in ("lora", "qlora")}
    for key in ("count", "rank", "epochs", "lr", "seed", "batch", "accumulate", "revision", "train_digest"):
        if training["lora"][key] != training["qlora"][key]:
            raise ValueError(f"Unmatched training settings for {key}")
    if training["lora"]["revision"] != checkpoint.revision:
        raise ValueError("Adapters trained with a different model")
    train, dev, groups = splits(count=training["lora"]["count"])
    if training["lora"]["train_digest"] != train_digest(train):
        raise ValueError("Adapters trained with a different dataset")
    rows = [(group, row) for group, items in groups.items() for row in items]
    records = [dict(group=group, english=row.english(), target=row.target(),
                    cards=retrieve(row.english()), outputs={}) for group, row in rows]
    coverage = []
    for (_, row), rec in zip(rows, records):
        correct = {SUBJECTS[row.subject], NOUNS[row.noun], VERBS[row.verb][1]}
        coverage.append(len(correct & {root for _, root in rec["cards"]}) / 3)
    report = {
        "key": args.model, "model": checkpoint.name, "revision": checkpoint.revision, "seed": SEED, "groups": GROUPS,
        "word_types": {"subjects": len(SUBJECTS), "verbs": len(VERBS), "new": len(NEW), "drinks": list(DRINKS)},
        "arms": ARMS, "training": training, "cases": records, "lexicon": LEXICON,
        "scores": {}, "inference": {}, "train_size": len(train), "validation_size": len(dev),
        "recall_at_3": round(100 * mean(coverage), 2), "max_tokens": MAX_TOKENS,
        "precision": "BF16", "batch": args.batch,
        "versions": {p: version(p) for p in ("unsloth", "torch", "transformers", "peft", "bitsandbytes")},
        "prompt_examples": {arm: prompt(records[0]["english"], arm) for arm in ARMS},
        "train_digest": train_digest(train),
    }
    translator = Translator(args.model, args.run)
    for arm in ARMS:
        print(f"Evaluating {args.model} / {arm}", flush=True)
        translator.torch.cuda.empty_cache()
        translator.select(arm)
        translator.translate([dev[0].english()], arm)  # warm up
        timings = [translator.translate([r.english()], arm)[1] for r in dev[1:12]]
        predictions, lengths, shared = [], [], 0
        size = min(args.batch, args.guide_batch) if arm == "guide" else args.batch
        if arm == "guide":
            # Compare both execution paths on validation data before scoring.
            check = [row.english() for row in dev[:4]]
            direct = [translator.translate([text], arm)[0][0] for text in check]
            cached, _, _ = translator.score_full_guide(check, size)
            matches = sum(a == b for a,b in zip(direct,cached,strict=True))
            print(f"Guide validation: {matches}/{len(check)} identical outputs with prefix reuse", flush=True)
            translator.torch.cuda.empty_cache()
        start = perf_counter()
        if arm == "guide":
            predictions, lengths, shared = translator.score_full_guide([r["english"] for r in records], size)
        else:
            for offset in range(0, len(records), size):
                batch = records[offset:offset + size]
                outputs, _, tokens = translator.translate([r["english"] for r in batch], arm)
                predictions.extend(outputs)
                lengths.extend(tokens)
        elapsed = perf_counter() - start
        scores = {key: [] for key in groups}
        for (group, row), record, output in zip(rows, records, predictions, strict=True):
            metrics = score(row, output)
            record["outputs"][arm] = output
            scores[group].append(metrics)
        report["scores"][arm] = {key: aggregate(s) for key, s in scores.items()}
        report["inference"][arm] = {
            "batch": size,
            "shared_prefix_tokens": shared,
            "median_ms": round(1000 * median(timings), 1),
            "samples_ms": [round(1000 * t, 1) for t in timings],
            "examples_per_second": round(len(records) / elapsed, 2),
            "mean_input_tokens": round(mean(lengths), 1),
        }
        if arm == "guide":
            report["inference"][arm]["prefix_validation"] = {"identical": matches, "total": len(check)}
        print(arm, {k: v["exact"] for k, v in report["scores"][arm].items()},
              f"{elapsed:.1f}s", flush=True)
        (folder / "progress.json").write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    RESULTS.mkdir(exist_ok=True)
    file = RESULTS / f"{args.run}.json"
    staged = file.with_suffix(".json.tmp")
    staged.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    staged.replace(file)
    print(f"Saved {file}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=MODELS, default="qwen")
    parser.add_argument("--run")
    parser.add_argument("--batch", type=int, default=32)
    parser.add_argument("--guide-batch", type=int, default=3, help="Limit memory for the longer full-dictionary prompt")
    evaluate(parser.parse_args())
