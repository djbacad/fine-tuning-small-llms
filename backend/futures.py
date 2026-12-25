"""Follow-up diagnostic. Exhaust the future-tense cases for all four withheld verbs."""
import json
from argparse import ArgumentParser

from velari.inference import Translator
from velari.language import SEED, WITHHELD, normal, splits, universe
from velari.paths import ARTIFACTS, RESULTS, REVISION


def summarise(rows, outputs):
    breakdown = {}
    for verb in sorted(WITHHELD):
        matches = [normal(row.target()) == normal(out)
                   for row, out in zip(rows, outputs, strict=True) if row.verb == verb]
        breakdown[verb] = dict(total=len(matches), correct=sum(matches))
    return dict(correct=sum(x["correct"] for x in breakdown.values()),
                total=len(rows), by_verb=breakdown,
                macro=round(100 * sum(v["correct"] / v["total"] for v in breakdown.values()) / len(breakdown), 2))


def study(run, batch):
    rows = [r for r in universe() if r.group() == "future"]
    folder = ARTIFACTS / run
    model = Translator(run)
    report = {"run": run, "batch": batch, "revision": REVISION, "data_seed": SEED, "methods": {}}
    for arm in ("lora", "qlora"):
        meta = json.loads((folder / arm / "training.json").read_text(encoding="utf-8"))
        train, dev, _ = splits(count=meta["count"])
        if set(rows).intersection(train + dev) or meta["revision"] != REVISION:
            raise ValueError("Check dataset overlap and base model revision")
        model.select(arm)
        outputs = []
        for i in range(0, len(rows), batch):
            texts = [row.english() for row in rows[i:i + batch]]
            outputs.extend(model.translate(texts, arm)[0])
        stats = summarise(rows, outputs)
        print(run, arm, stats, flush=True)
        report["methods"][arm] = dict(**stats, training=meta, outputs=outputs)
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"futures-{run}.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--run", default="main")
    parser.add_argument("--batch", type=int, default=64)
    args = parser.parse_args()
    study(args.run, args.batch)
