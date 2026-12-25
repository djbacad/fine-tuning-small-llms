"""Export the English words the chat can offer at each step of the Velari grammar."""
import json

from velari.language import universe
from velari.paths import ROOT

OUTPUT = ROOT / "frontend" / "src" / "wordChoices.json"


def word_choices():
    tree = {}
    for sentence in universe():
        node = tree
        for word in sentence.english().split():
            node = node.setdefault(word, {})

    # Prefixes with the same continuations share one menu, including the empty end menu.
    menus = []
    indices = {}

    def menu(node):
        choices = tuple((word, menu(child)) for word, child in node.items())
        if choices not in indices:
            indices[choices] = len(menus)
            menus.append(dict(choices))
        return indices[choices]

    return {"start": menu(tree), "menus": menus}


if __name__ == "__main__":
    OUTPUT.write_text(json.dumps(word_choices(), indent=2) + "\n", encoding="utf-8")
