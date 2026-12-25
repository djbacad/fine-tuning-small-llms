"""Materialise the deterministic dataset for inspection without importing torch."""
import json

from velari.language import splits
from velari.paths import ARTIFACTS


def export():
    folder = ARTIFACTS / "dataset"
    folder.mkdir(exist_ok=True, parents=True)
    training, validation, groups = splits()
    for name, rows in {"train": training, "validation": validation, **groups}.items():
        file = folder / f"{name}.jsonl"
        with file.open("w", encoding="utf-8") as handle:
            for row in rows:
                print(json.dumps(row.record()), file=handle)
        print(f"{file.name}  {len(rows)}")


if __name__ == "__main__":
    export()
