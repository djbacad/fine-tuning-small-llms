"""A small compositional grammar with exactly one target per English input."""
from dataclasses import asdict, dataclass
from itertools import product
from random import Random
import re

from .vocabulary import COUNT, DRINKS, MASS, NEW, NOUNS, SUBJECTS, VERBS, plural

TENSES = {"present": "", "past": "ek", "future": "ul"}
WITHHELD = {"drink", "find", "bring", "choose"}
GROUPS = {
    "future": "Withheld futures", "stack": "Stacked rules", "remix": "New sentences",
    "novel": "New nouns", "seen": "Training replay",
}
SEED = 3407


@dataclass(frozen=True, slots=True)
class Example:
    subject: str
    verb: str
    noun: str
    tense: str = "present"
    plural: bool = False
    negative: bool = False
    question: bool = False

    def english(self):
        obj = self.noun if self.noun in MASS else "the " + (plural(self.noun) if self.plural else self.noun)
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
    """Sample directly, reserving evaluation cases before drawing nested training sets."""
    if not len(DEMOS) <= count <= 100_000 or not 1 <= per_group <= 500:
        raise ValueError("Invalid split size")
    rng = Random(seed)
    used = set(DEMOS)
    familiar = list(MASS) + list(COUNT)
    subjects, verbs, tenses = list(SUBJECTS), list(VERBS), list(TENSES)
    held = sorted(WITHHELD)
    flags = [False, True]

    def sample(group, noun=None, verb=None):
        for _ in range(10000):
            v = verb or rng.choice(verbs)
            n = noun or rng.choice(list(DRINKS) if v == "drink" else familiar)
            if v == "drink" and n not in DRINKS:
                continue
            t = "future" if group == "future" else rng.choice(tenses)
            row = Example(rng.choice(subjects), v, n, t, n not in MASS and rng.choice(flags),
                          rng.choice(flags), rng.choice(flags))
            if group == "novel" and ((v in WITHHELD and t == "future")
                                     or (t == "past" and row.negative and row.plural)):
                continue
            if row.group() == group and row not in used:
                used.add(row)
                return row
        raise ValueError("Cannot sample another distinct sentence")

    # The first examples also serve as reproducible starting points in the app.
    test = {"future": [SHOWCASE], "stack": [Example("I", "buy", "key", "past", True, True)],
            "remix": [Example("I", "like", "pizza")], "novel": [Example("I", "see", "drum", plural=True)]}
    used.update(rows[0] for rows in test.values())
    held.remove(SHOWCASE.verb)
    held.insert(0, SHOWCASE.verb)
    for i in range(1, per_group):
        test["future"].append(sample("future", verb=held[i % len(held)]))
        test["stack"].append(sample("stack"))
        test["remix"].append(sample("remix"))
        test["novel"].append(sample("novel", noun=list(NEW)[i % len(NEW)]))
    dev = [sample("remix") for _ in range(128)]
    # Cycle through shuffled nouns so even the smaller 256-row split covers every familiar noun.
    train = DEMOS.copy()
    while len(train) < count:
        rng.shuffle(familiar)
        train.extend(sample("remix", noun=n) for n in familiar[:count - len(train)])
    test["seen"] = (DEMOS[:per_group] + rng.sample(train[len(DEMOS):],
                    max(0, min(len(train), per_group) - len(DEMOS))))
    return train, dev, test


def train_digest(rows):
    import hashlib
    import json
    return hashlib.sha256(json.dumps([r.record() for r in rows]).encode()).hexdigest()


def normal(text):
    return " ".join(text.lower().split()).rstrip(".")


_SUBJECT = {s.lower(): s for s in SUBJECTS}
_PAST = {past: v for v, (past, _) in VERBS.items()}
_PLURALS = {plural(n): n for n in COUNT | NEW}


def parse(text):
    """Reconstruct a candidate, then require a canonical round trip. No giant lookup table."""
    canonical = normal(text)
    words = canonical.removesuffix("?").split()
    if len(words) < 3:
        return None
    question = canonical.endswith("?")
    if question:
        words[0], words[1] = words[1], words[0]
    subject = _SUBJECT.get(words.pop(0))
    aux = words.pop(0) if words[0] in ("do", "did", "will") else None
    negative = words[0] == "not"
    if negative:
        words.pop(0)
    if len(words) < 2:
        return None
    action, obj = words[0], words[-1]
    verb = _PAST.get(action, action)
    noun = _PLURALS.get(obj, obj)
    if not subject or verb not in VERBS or noun not in NOUNS or (verb == "drink" and noun not in DRINKS):
        return None
    tense = "future" if aux == "will" else "past" if aux == "did" or action in _PAST else "present"
    row = Example(subject, verb, noun, tense, obj in _PLURALS, negative, question)
    return row if normal(row.english()) == canonical else None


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
