"""Check the reference engine, split guarantees and completed predictions without a GPU."""
from collections import Counter
import json
import unittest

from velari.language import (
    COUNT, DEMOS, Example, GROUPS, MASS, NEW, NOUNS, SHOWCASE, SUBJECTS, VERBS, WITHHELD,
    normal, parse, score, splits, train_digest, universe,
)
from velari.paths import RESULTS, MODELS
from velari.prompts import ARMS, LEXICON, prompt, retrieve, terms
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

        # Every menu path is unique. Validating each and comparing the count proves full coverage.
        n = 0
        for english in sentences(grammar["start"], []):
            if not parse(english):
                self.fail(f"Invalid chat suggestion: {english}")
            n += 1
        self.assertEqual(n, 738624, "Run backend/word_choices.py after changing the English grammar.")

    def test_examples(self):
        self.assertEqual(SHOWCASE.english(), "We will drink water.")
        self.assertEqual(SHOWCASE.target(), "Mir nali vekuul")
        self.assertEqual(Example("I", "drink", "water", "past").target(), "Ka nali vekuek")
        stack = Example("we", "see", "flower", "past", True, True, True)
        self.assertEqual(stack.english(), "Did we not see the flowers?")
        self.assertEqual(stack.target(), "Mir merain nataviek ve?")
        self.assertEqual(parse(" i LIKE pizza ").target(), "Ka piza dela")
        self.assertEqual(parse("They saw the children.").target(), "Sen lumiin taviek")
        for text in ("I drink pizza.", "We eat pear.", "Did you bought the apples?",
                     "We like the knifes.", "I saw the mouses.", "I like coffee?"):
            self.assertIsNone(parse(text))

    def test_injective(self):
        self.assertEqual(len(LEXICON), 300)
        self.assertEqual(len({root.lower() for _,root in LEXICON}), len(LEXICON))
        self.assertTrue(all(n == 1 for n in Counter(t for k,_ in LEXICON for t in terms(k)).values()))
        targets = set()
        for row in universe():
            if parse(row.english()) != row:
                self.fail(f"Could not recover {row}")
            targets.add(normal(row.target()))
        self.assertEqual(len(targets), 738624)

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
        self.assertEqual(Counter(r.verb for r in groups["future"]), {v:25 for v in WITHHELD})
        self.assertEqual({r.noun for r in groups["novel"]}, set(NEW))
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
        train, dev, groups = splits()
        for r in train + dev + sum(groups.values(), []):
            self.assertEqual({root for _, root in retrieve(r.english())},
                             {SUBJECTS[r.subject], NOUNS[r.noun], VERBS[r.verb][1]})
            self.assertTrue(all(v == 1 for v in score(r, r.target()).values()))
        self.assertEqual(prompt("I drink water.", "rag"), prompt("I drink water.", "hybrid"))
        self.assertNotIn("vekuul", prompt(SHOWCASE.english(), "guide"))
        self.assertNotIn("veku", prompt(SHOWCASE.english(), "qlora"))


class RecordedRunTests(unittest.TestCase):
    def test_saved_scores(self):
        for key in MODELS:
            with self.subTest(model=key):
                self.check_report(key)

    def check_report(self, key):
        report = json.loads((RESULTS / f"{key}.json").read_text(encoding="utf-8"))
        self.assertEqual(report["key"], key)
        self.assertEqual(report["model"], MODELS[key].name)
        self.assertEqual(report["revision"], MODELS[key].revision)
        self.assertEqual(report["lexicon"], [list(pair) for pair in LEXICON])
        train, _, groups = splits()
        self.assertEqual(report["train_digest"], train_digest(train))
        for name, run in report["training"].items():
            self.assertEqual(run["model"], key)
            self.assertEqual(run["revision"], MODELS[key].revision)
            self.assertEqual(run["train_digest"], report["train_digest"])
            self.assertEqual(bool(run["four_bit_layers"]), name=="qlora")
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
        self.assertEqual(len(rows), 20928)
        # Preserve the original ordering of the archived 46-word Qwen experiment.
        old = json.loads((RESULTS / "main.json").read_text(encoding="utf-8"))
        order = [noun.split("/")[0] for noun, _ in old["lexicon"][16:]]
        classic = sorted((r for r in rows if r.noun in order),
                         key=lambda r: (list(SUBJECTS).index(r.subject), list(VERBS).index(r.verb), order.index(r.noun)))
        self.assertEqual(len(classic), 2000)
        for path in RESULTS.glob("futures-*.json"):
            report = json.loads(path.read_text(encoding="utf-8"))
            sentences = classic if report["run"] in ("main","small") else rows
            for entry in report["methods"].values():
                for key, value in summarise(sentences, entry["outputs"]).items():
                    self.assertEqual(entry[key], value)


if __name__ == "__main__":
    unittest.main()
