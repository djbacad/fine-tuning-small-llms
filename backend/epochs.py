"""Score seven checkpoints from a dedicated 12-epoch trajectory for each adapter."""
import argparse
import hashlib
import json
from importlib.metadata import version

from evaluate import aggregate
from velari.inference import MAX_TOKENS, Translator
from velari.language import GROUPS, SEED, score, splits, train_digest
from velari.paths import ARTIFACTS, MODELS, RESULTS, STUDY_EPOCHS

METHODS = ("lora", "qlora")
STUDY_GROUPS = {**GROUPS, "validation": "Validation"}


def study_rows():
    train, dev, groups = splits()
    groups["validation"] = dev
    cases = [dict(group=name, english=r.english(), target=r.target()) for name, rows in groups.items() for r in rows]
    return train, groups, cases


def score_groups(groups, predictions):
    offset = 0
    scores = {}
    for key, rows in groups.items():
        outputs = predictions[offset:offset + len(rows)]
        scores[key] = aggregate([score(row, output) for row, output in zip(rows, outputs, strict=True)])
        offset += len(rows)
    if offset != len(predictions):
        raise ValueError("Prediction count differs from the study split")
    return scores


def verify_run(run, key, method, digest):
    expected = dict(model=key, revision=MODELS[key].revision, method=method, epoch_study=True,
                    train_digest=digest, epochs=STUDY_EPOCHS[-1], count=1024, seed=SEED,
                    rank=16, batch=8, accumulate=2, lr=0.0005)
    for field, value in expected.items():
        if run.get(field) != value:
            raise ValueError(f"{key} {method}: unexpected {field} in the 12-epoch run")
    if bool(run["four_bit_layers"]) != (method == "qlora"):
        raise ValueError(f"{key} {method}: mismatched training precision")
    if [row["epoch"] for row in run["history"]] != list(range(1, run["epochs"] + 1)):
        raise ValueError(f"{key} {method}: incomplete epoch history")


def evaluate_model(key, batch):
    train, groups, cases = study_rows()
    digest = train_digest(train)
    folder = ARTIFACTS / "epochs" / key
    runs = {}
    for method in METHODS:
        run = json.loads((folder / method / "training.json").read_text(encoding="utf-8"))
        verify_run(run, key, method, digest)
        runs[method] = {**run, "checkpoints": []}

    report = {
        "key": key, "model": MODELS[key].name, "revision": MODELS[key].revision,
        "train_digest": digest, "seed": SEED, "groups": STUDY_GROUPS, "cases": cases,
        "epochs": STUDY_EPOCHS, "batch": batch, "max_tokens": MAX_TOKENS, "precision": "BF16",
        "versions": {p: version(p) for p in ("unsloth", "torch", "transformers", "peft", "bitsandbytes")},
        "runs": runs,
    }
    engine = Translator(key, run=f"epochs/{key}")
    for method, run in runs.items():
        for epoch in STUDY_EPOCHS:
            path = folder / method / f"epoch-{epoch:02d}" / "adapter_model.safetensors"
            with path.open("rb") as stream:
                fingerprint = hashlib.file_digest(stream, "sha256").hexdigest()
            engine.select(method, epoch=epoch)
            predictions = []
            for start in range(0, len(cases), batch):
                prompts = [row["english"] for row in cases[start:start + batch]]
                predictions.extend(engine.translate(prompts, method)[0])
            scores = score_groups(groups, predictions)
            run["checkpoints"].append(dict(epoch=epoch, adapter_sha256=fingerprint,
                                           scores=scores, outputs=predictions))
            print(key, method, epoch, {name: s["exact"] for name, s in scores.items()}, flush=True)

    target = RESULTS / "epochs" / f"{key}.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    staging = target.with_suffix(".json.tmp")
    staging.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    staging.replace(target)
    print(f"Saved {target}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=MODELS, required=True)
    parser.add_argument("--batch", type=int, default=32)
    args = parser.parse_args()
    evaluate_model(args.model, args.batch)
