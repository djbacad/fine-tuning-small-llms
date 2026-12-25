"""A small compositional grammar with exactly one target per English input."""
from dataclasses import asdict, dataclass
from itertools import product
from random import Random
import re

SUBJECTS = {"I": "Ka", "you": "Tu", "we": "Mir", "they": "Sen"}
# English infinitive -> (past, Velari root)
VERBS = {
    "drink": ("drank", "veku"), "find": ("found", "luma"),
    "bring": ("brought", "kori"), "choose": ("chose", "savi"),
    "see": ("saw", "tavi"), "buy": ("bought", "nora"),
    "sell": ("sold", "pelo"), "take": ("took", "rima"),
    "like": ("liked", "dela"), "share": ("shared", "zora"),
    "want": ("wanted", "moku"), "carry": ("carried", "fero"),
}
MASS = {"water": "nali", "tea": "siru", "milk": "meli", "juice": "kiva",
        "coffee": "rova", "bread": "toren", "rice": "salo", "honey": "heli"}
COUNT = {"book": "liri", "stone": "daru", "flower": "mera", "key": "zeli",
         "apple": "poma", "cup": "toma", "shell": "sula", "map": "ravi",
         "boat": "lora", "chair": "telu", "coin": "vani", "lamp": "fira",
         "pear": "pira", "pen": "karo", "bag": "dori", "seed": "mira"}
NEW = {"drum": "beko", "kite": "runi", "bell": "vala", "star": "sena",
       "ring": "loki", "spoon": "noru"}
NOUNS = MASS | COUNT | NEW
DRINKS = {"water", "tea", "milk", "juice", "coffee"}
TENSES = {"present": "", "past": "ek", "future": "ul"}
WITHHELD = {"drink", "find", "bring", "choose"}
GROUPS = {
    "future": "Withheld futures", "stack": "Stacked rules", "remix": "New sentences",
    "novel": "New nouns", "seen": "Training replay",
}
SEED = 3407


@dataclass(frozen=True)
class Example:
    subject: str
    verb: str
    noun: str
    tense: str = "present"
    plural: bool = False
    negative: bool = False
    question: bool = False

    def english(self):
        obj = self.noun if self.noun in MASS else "the " + self.noun + ("s" if self.plural else "")
        auxiliary = {"present": "do", "past": "did", "future": "will"}[self.tense]
        if self.question or self.negative or self.tense == "future":
            start = [auxiliary, self.subject] if self.question else [self.subject, auxiliary]
            words = start + (["not"] if self.negative else []) + [self.verb, obj]
        else:
            verb = VERBS[self.verb][0] if self.tense == "past" else self.verb
            words = [self.subject, verb, obj]
        words[0] = words[0].capitalize()
        return " ".join(words) + ("?" if self.question else ".")

    def target(self):
        obj = NOUNS[self.noun] + ("in" if self.plural else "")
        action = ("na" if self.negative else "") + VERBS[self.verb][1] + TENSES[self.tense]
        return f"{SUBJECTS[self.subject]} {obj} {action}" + (" ve?" if self.question else "")

    def group(self):
        if self.noun in NEW:
            return "novel"
        if self.verb in WITHHELD and self.tense == "future":
            return "future"
        if self.tense == "past" and self.negative and self.plural:
            return "stack"
        return "remix"

    def record(self):
        return dict(english=self.english(), target=self.target(), **asdict(self))


def universe():
    flags = (False, True)
    for s, v, n, t, p, neg, q in product(SUBJECTS, VERBS, NOUNS, TENSES, flags, flags, flags):
        if (p and n in MASS) or (v == "drink" and n not in DRINKS):
            continue
        yield Example(s, v, n, t, p, neg, q)


# Demonstrations are also training rows. No withheld forms appear here.
DEMOS = [
    Example("I", "drink", "water"),
    Example("we", "see", "flower", "future"),
    Example("they", "buy", "book", "past", True),
    Example("you", "carry", "stone", negative=True),
    Example("we", "want", "tea", question=True),
    Example("I", "share", "apple", "future", True, True, True),
]
SHOWCASE = Example("we", "drink", "water", "future")


def splits(seed=SEED, count=1024, per_group=100):
    """Fixed test and validation rows for all nested training subsets."""
    rng = Random(seed)
    buckets = {key: [] for key in GROUPS if key != "seen"}
    for row in universe():
        if row not in DEMOS and row != SHOWCASE:
            buckets[row.group()].append(row)
    for pool in buckets.values():
        rng.shuffle(pool)
    # Reserve test and development data before sampling any training data.
    ordinary = buckets["remix"]
    start = per_group + 128
    train = DEMOS + ordinary[start:start + count - len(DEMOS)]
    if not len(DEMOS) <= count == len(train) or not 1 <= per_group <= min(map(len, buckets.values())):
        raise ValueError("Choose smaller splits or increase the vocabulary")
    test = {k: pool[:per_group] for k, pool in buckets.items()}
    test["future"][0] = SHOWCASE
    # Keep novel nouns separate from unseen inflections and stacked rules.
    test["novel"] = [row for row in buckets["novel"]
                     if not (row.verb in WITHHELD and row.tense == "future")
                     and not (row.tense == "past" and row.negative and row.plural)][:per_group]
    test["seen"] = rng.sample(train, min(per_group, len(train)))
    return train, ordinary[per_group:start], test


def normal(text):
    return " ".join(text.lower().split()).rstrip(".")


def score(row, prediction):
    """Exact match and interpretable word/affix diagnostics. Invalid outputs count as misses."""
    tokens = normal(prediction).split()
    target = normal(row.target())
    subject, noun, verb = SUBJECTS[row.subject].lower(), NOUNS[row.noun], VERBS[row.verb][1]
    subject_ok = subject in tokens
    noun_ok = any(t in (noun, noun + "in") for t in tokens)
    verb_ok = any(re.fullmatch(f"(na)?{verb}(ek|ul)?", t) for t in tokens)
    obj = tokens[1] if len(tokens) > 1 else ""
    action = tokens[2] if len(tokens) > 2 else ""
    parsed = re.fullmatch(r"(na)?(" + "|".join(v[1] for v in VERBS.values()) + r")(ek|ul)?", action)
    order = (len(tokens) in (3, 4) and tokens[0] in {v.lower() for v in SUBJECTS.values()}
             and obj in OBJECT_FORMS and bool(parsed) and (len(tokens) == 3 or tokens[3] == "ve?"))
    return {
        "exact": int(normal(prediction) == target),
        "vocabulary": (subject_ok + noun_ok + verb_ok) / 3,
        "order": int(order),
        "tense": int(bool(parsed) and (parsed[3] or "") == TENSES[row.tense]),
        "negation": int(bool(parsed) and bool(parsed[1]) == row.negative),
        "number": int(obj in OBJECT_FORMS and obj.endswith("in") == row.plural),
        "question": int(order and (len(tokens) == 4) == row.question),
    }


OBJECT_FORMS = set(NOUNS.values()) | {value + "in" for value in (COUNT | NEW).values()}
