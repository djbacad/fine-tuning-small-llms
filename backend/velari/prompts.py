"""Same instruction for every arm. Retrieval has access only to the English text."""
from math import sqrt
import re

from .language import DEMOS, MASS, NOUNS, SUBJECTS, VERBS, plural

ARMS = {
    "base": "Untuned", "few": "Few-shot", "guide": "Full guide",
    "rag": "Vector RAG", "lora": "LoRA", "qlora": "QLoRA",
    "lora_rag": "LoRA + RAG", "hybrid": "QLoRA + RAG",
}
RULES = """Write subject, object, verb. Omit articles and auxiliaries. Append in to plural nouns.
Append ek to past verbs or ul to future verbs. Present uses the root. Prefix na to negative verbs.
End questions with a separate ve? No other punctuation. Join affixes without spaces."""
EXAMPLES = "\n".join(f"{r.english()} → {r.target()}" for r in DEMOS)
LEXICON = [(s, v) for s, v in SUBJECTS.items()]
LEXICON += [(f"{v}/{past}", root) for v, (past, root) in VERBS.items()]
LEXICON += [(n if n in MASS else f"{n}/{plural(n)}", root) for n, root in NOUNS.items()]


def terms(text):
    return set(re.findall("[a-z]+", text.lower()))


def retrieve(text, k=3):
    """Cosine similarity over sparse binary word vectors, with English aliases."""
    query = terms(text)
    ranked = []
    for key, value in LEXICON:
        vector = terms(key)
        if query & vector:
            similarity = len(query & vector) / sqrt(len(query) * len(vector))
            ranked.append((similarity, key, value))
    return [(key, value) for _, key, value in sorted(ranked, reverse=True)[:k]]


def prompt(text, arm):
    if arm not in ARMS:
        raise ValueError(f"Unknown method {arm}")
    parts = ["Translate English to Velari. Reply with only the translation."]
    if arm in ("guide", "rag", "lora_rag", "hybrid"):
        cards = LEXICON if arm == "guide" else retrieve(text)
        parts += [RULES, "Dictionary\n" + "\n".join(f"{word} = {root}" for word, root in cards)]
    if arm in ("few", "guide", "rag", "lora_rag", "hybrid"):
        parts.append("Examples\n" + EXAMPLES)
    parts.append(f"English: {text}\nVelari:")
    return "\n\n".join(parts)


def chat(tokenizer, text, arm):
    return tokenizer.apply_chat_template(
        [{"role": "user", "content": prompt(text, arm)}],
        add_generation_prompt=True, enable_thinking=False, tokenize=False,
    )
