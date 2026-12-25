"""Score all matching adapters and prompting baselines. No training or network access."""
import argparse
import hashlib
import json
from importlib.metadata import version
from statistics import mean, median
from time import perf_counter

from velari.inference import Translator, MAX_TOKENS
from velari.language import GROUPS, SEED, NOUNS, SUBJECTS, VERBS, score, splits
from velari.paths import ARTIFACTS, MODEL_ID, REVISION, RESULTS
from velari.prompts import ARMS, LEXICON, retrieve, prompt


def aggregate(rows):
    return {key: round(mean(row[key] for row in rows) * 100, 2) for key in rows[0]}


def evaluate(args):
    folder = ARTIFACTS / args.run
    training = {name: json.loads((folder / name / "training.json").read_text(encoding="utf-8"))
                for name in ("lora", "qlora")}
    for key in ("count", "rank", "epochs", "lr", "seed", "batch", "accumulate", "revision"):
        if training["lora"][key] != training["qlora"][key]:
            raise ValueError(f"Unmatched training settings for {key}")
    if training["lora"]["revision"] != REVISION:
        raise ValueError("Adapters trained with a different model")
    train, dev, groups = splits(count=training["lora"]["count"])
    rows = [(group, row) for group, items in groups.items() for row in items]
    records = [dict(group=group, english=row.english(), target=row.target(),
                    cards=retrieve(row.english()), outputs={}) for group, row in rows]
    coverage = []
    for (_, row), rec in zip(rows, records):
        correct = {SUBJECTS[row.subject], NOUNS[row.noun], VERBS[row.verb][1]}
        coverage.append(len(correct & {root for _, root in rec["cards"]}) / 3)
    report = {
        "model": MODEL_ID, "revision": REVISION, "seed": SEED, "groups": GROUPS,
        "arms": ARMS, "training": training, "cases": records, "lexicon": LEXICON,
        "scores": {}, "inference": {}, "train_size": len(train), "validation_size": len(dev),
        "recall_at_3": round(100 * mean(coverage), 2), "max_tokens": MAX_TOKENS,
        "precision": "BF16", "batch": args.batch,
        "versions": {p: version(p) for p in ("unsloth", "torch", "transformers", "peft", "bitsandbytes")},
        "prompt_examples": {arm: prompt(records[0]["english"], arm) for arm in ARMS},
        "train_digest": hashlib.sha256(json.dumps([r.record() for r in train]).encode()).hexdigest(),
    }
    translator = Translator(args.run)
    for arm in ARMS:
        translator.select(arm)
        translator.translate([dev[0].english()], arm)  # warm up
        timings = [translator.translate([r.english()], arm)[1] for r in dev[1:12]]
        start = perf_counter()
        predictions, lengths = [], []
        for offset in range(0, len(records), args.batch):
            batch = records[offset:offset + args.batch]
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
            "median_ms": round(1000 * median(timings), 1),
            "samples_ms": [round(1000 * t, 1) for t in timings],
            "examples_per_second": round(len(records) / elapsed, 2),
            "mean_input_tokens": round(mean(lengths), 1),
        }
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
    parser.add_argument("--run", default="main")
    parser.add_argument("--batch", type=int, default=32)
    evaluate(parser.parse_args())
