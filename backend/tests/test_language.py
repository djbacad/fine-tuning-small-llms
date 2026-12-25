"""Check the reference engine, split guarantees and completed predictions without a GPU."""
from collections import Counter
import hashlib
import json
import unittest

from velari.language import (
    COUNT, DEMOS, Example, GROUPS, MASS, NEW, NOUNS, SHOWCASE, SUBJECTS, VERBS, WITHHELD,
    normal, score, splits, universe,
)
from velari.paths import RESULTS, REVISION
from velari.prompts import ARMS, prompt, retrieve
from futures import summarise
from word_choices import OUTPUT as WORD_CHOICES


class LanguageTests(unittest.TestCase):
    def test_chat_word_choices(self):
        grammar = json.loads(WORD_CHOICES.read_text(encoding="utf-8"))

        def sentences(index, prefix):
            menu = grammar["menus"][index]
            if not menu:
                yield " ".join(prefix)
            for word, child in menu.items():
                yield from sentences(child, [*prefix, word])

        self.assertEqual(set(sentences(grammar["start"], [])), {row.english() for row in universe()},
                         "Run backend/word_choices.py after changing the English grammar.")

    def test_examples(self):
        self.assertEqual(SHOWCASE.english(), "We will drink water.")
        self.assertEqual(SHOWCASE.target(), "Mir nali vekuul")
        self.assertEqual(Example("I", "drink", "water", "past").target(), "Ka nali vekuek")
        stack = Example("we", "see", "flower", "past", True, True, True)
        self.assertEqual(stack.english(), "Did we not see the flowers?")
        self.assertEqual(stack.target(), "Mir merain nataviek ve?")

    def test_injective(self):
        rows = list(universe())
        self.assertEqual(len(rows), 27696)
        for f in (Example.english, Example.target):
            self.assertEqual(len({normal(f(r)) for r in rows}), len(rows))
        for row in rows:
            self.assertTrue(all(v == 1 for v in score(row, row.target()).values()))

    def test_errors(self):
        self.assertEqual(score(SHOWCASE, " MIR  nali  vekuul. ")["exact"], 1)
        lost = score(SHOWCASE, "Mir nali veku")
        self.assertEqual((lost["vocabulary"], lost["tense"], lost["exact"]), (1, 0, 0))
        shuffled = score(SHOWCASE, "Mir vekuul nali")
        self.assertEqual((shuffled["vocabulary"], shuffled["order"]), (1, 0))
        self.assertFalse(any(score(SHOWCASE, "").values()))
        self.assertEqual(score(SHOWCASE, "Mir nali navekuul")["negation"], 0)
        self.assertEqual(score(SHOWCASE, "Mir nali vekuul ve?")["question"], 0)

    def test_disjoint(self):
        train, dev, groups = splits()
        self.assertEqual([len(train), len(dev)], [1024, 128])
        self.assertEqual(groups["future"][0], SHOWCASE)
        self.assertEqual(splits(count=256)[0], train[:256])
        self.assertLessEqual(set(DEMOS), set(train))
        self.assertLessEqual(set(groups["seen"]), set(train))
        self.assertEqual(set(groups), set(GROUPS))
        self.assertEqual(len(set(train + dev)), len(train + dev))
        new = set(train + dev)
        for key, group in groups.items():
            self.assertEqual(len(set(group)), 100)
            if key != "seen":
                self.assertTrue(all(r.group() == key for r in group))
                self.assertFalse(new.intersection(group))
                new.update(group)
        for count in (256, 1024):
            training = train[:count]
            self.assertEqual({r.verb for r in training}, set(VERBS))
            self.assertEqual({r.noun for r in training}, set(COUNT) | set(MASS))
            for row in training + dev:
                self.assertNotIn(row.noun, NEW)
                self.assertFalse(row.verb in WITHHELD and row.tense == "future")
                self.assertFalse(row.tense == "past" and row.plural and row.negative)

    def test_retrieval(self):
        self.assertEqual(retrieve("unrecognised"), [])
        for r in splits()[2]["novel"] + splits()[2]["stack"]:
            self.assertEqual({root for _, root in retrieve(r.english())},
                             {SUBJECTS[r.subject], NOUNS[r.noun], VERBS[r.verb][1]})
        self.assertEqual(prompt("I drink water.", "rag"), prompt("I drink water.", "hybrid"))
        self.assertNotIn("vekuul", prompt(SHOWCASE.english(), "guide"))
        self.assertNotIn("veku", prompt(SHOWCASE.english(), "qlora"))


class RecordedRunTests(unittest.TestCase):
    def test_saved_scores(self):
        report = json.loads((RESULTS / "main.json").read_text(encoding="utf-8"))
        self.assertEqual(report["revision"], REVISION)
        train, _, groups = splits()
        self.assertEqual(report["train_digest"], hashlib.sha256(
            json.dumps([r.record() for r in train]).encode()
        ).hexdigest())
        self.assertEqual(len(report["cases"]), 500)
        for method in ARMS:
            for name, rows in groups.items():
                cases = [c for c in report["cases"] if c["group"] == name]
                sums = Counter()
                for r, c in zip(rows, cases, strict=True):
                    self.assertEqual((r.english(), r.target()), (c["english"], c["target"]))
                    self.assertEqual(set(c["outputs"]), set(ARMS))
                    sums.update(score(r, c["outputs"][method]))
                for key, total in sums.items():
                    self.assertAlmostEqual(report["scores"][method][name][key],
                                           100 * total / len(rows), delta=.00501)

    def test_futures(self):
        rows = [r for r in universe() if r.group() == "future"]
        self.assertEqual(len(rows), 2000)
        for path in RESULTS.glob("futures-*.json"):
            report = json.loads(path.read_text(encoding="utf-8"))
            for entry in report["methods"].values():
                for key, value in summarise(rows, entry["outputs"]).items():
                    self.assertEqual(entry[key], value)


if __name__ == "__main__":
    unittest.main()
