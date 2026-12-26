"""One canonical dictionary for the grammar, retrieval and the language guide."""

SUBJECTS = {"I": "Ka", "you": "Tu", "we": "Mir", "they": "Sen"}
# English infinitive -> (past, Velari root)
VERBS = {
    "drink": ("drank", "veku"), "find": ("found", "luma"),
    "bring": ("brought", "kori"), "choose": ("chose", "savi"),
    "see": ("saw", "tavi"), "buy": ("bought", "nora"),
    "sell": ("sold", "pelo"), "take": ("took", "rima"),
    "like": ("liked", "dela"), "share": ("shared", "zora"),
    "want": ("wanted", "moku"), "carry": ("carried", "fero"),
    "eat": ("ate", "paku"), "make": ("made", "dova"),
    "cook": ("cooked", "kesu"), "open": ("opened", "vela"),
    "close": ("closed", "teki"), "draw": ("drew", "mavi"),
    "paint": ("painted", "raku"), "clean": ("cleaned", "senu"),
    "write": ("wrote", "loku"), "build": ("built", "vori"),
    "lose": ("lost", "nemi"), "wash": ("washed", "kasu"),
    "throw": ("threw", "felo"), "catch": ("caught", "zemi"),
    "love": ("loved", "mori"), "need": ("needed", "soru"),
    "use": ("used", "devi"), "move": ("moved", "falu"),
    "hold": ("held", "lavi"), "watch": ("watched", "viku"),
}

DRINKS = {
    "water": "nali", "tea": "siru", "milk": "meli", "juice": "kiva", "coffee": "rova",
    "lemonade": "lemi", "cocoa": "koku", "soda": "zumi", "cider": "pomi",
    "matcha": "veri", "espresso": "reku", "cola": "kola",
}
MASS = DRINKS | {
    "bread": "toren", "rice": "salo", "honey": "heli", "pizza": "piza",
    "pasta": "feli", "soup": "somi", "cheese": "turi", "butter": "vema",
    "chocolate": "kema", "fruit": "fura", "meat": "mora", "sugar": "zira",
    "salt": "sela", "flour": "falon", "oil": "olvi", "sand": "dena",
    "snow": "vasi", "wood": "tala", "paper": "lenu", "music": "lira",
}
COUNT = {
    "book": "liri", "stone": "daru", "flower": "mera", "key": "zeli",
    "apple": "poma", "cup": "toma", "shell": "sula", "map": "ravi",
    "boat": "lora", "chair": "telu", "coin": "vani", "lamp": "fira",
    "pear": "pira", "pen": "karo", "bag": "dori", "seed": "mira",
    # Food and kitchen
    "banana": "bana", "orange": "sila", "lemon": "lema", "lime": "lima",
    "peach": "peza", "plum": "plora", "grape": "rula", "berry": "beri",
    "cherry": "keri", "melon": "melo", "coconut": "koro", "pineapple": "pina",
    "tomato": "tera", "potato": "pata", "carrot": "karu", "onion": "onra",
    "bean": "bira", "pepper": "pika", "mushroom": "musi", "pumpkin": "puko",
    "egg": "ovu", "sandwich": "sandi", "burger": "buro", "taco": "tako",
    "cake": "kala", "cookie": "biso", "pie": "pali", "pancake": "panka",
    "bowl": "balo", "plate": "pela", "fork": "fari", "knife": "niva",
    "bottle": "boti", "glass": "gala", "mug": "muga", "pan": "pano",
    "pot": "poto", "kettle": "keti", "jar": "zaru", "basket": "basa",
    # Animals
    "dog": "dako", "cat": "miau", "bird": "avi", "rabbit": "rabo",
    "horse": "kavo", "cow": "bovi", "goat": "gora", "pig": "pigi",
    "chicken": "kiki", "duck": "duka", "goose": "gusi", "mouse": "miki",
    "fox": "fosa", "wolf": "vulo", "bear": "ursa", "lion": "levo",
    "tiger": "tiga", "elephant": "elva", "monkey": "moni", "panda": "pandor",
    "dolphin": "dilu", "whale": "vele", "shark": "sako", "turtle": "tora",
    "frog": "fogi", "snake": "sinu", "lizard": "lizo", "crab": "krabo",
    "bee": "bizu", "butterfly": "fariro", "ant": "anta", "spider": "arvo",
    # Home, clothes and everyday objects
    "table": "mesa", "bed": "bela", "pillow": "pilo", "blanket": "taviya",
    "sofa": "sofa", "desk": "desi", "shelf": "selo", "mirror": "miro",
    "window": "vinda", "door": "dora", "wall": "vado", "floor": "fola",
    "clock": "tika", "box": "kuba", "candle": "kandi", "towel": "tova",
    "brush": "bari", "comb": "komi", "rope": "ripa", "tool": "tolvi",
    "hammer": "maro", "nail": "nilo", "lock": "loka", "bucket": "buka",
    "shirt": "sira", "dress": "resa", "skirt": "skira", "coat": "kota",
    "hat": "hata", "shoe": "sapo", "sock": "soka", "glove": "gavo",
    "belt": "belu", "jacket": "zaka", "boot": "bula", "button": "botu",
    "pocket": "poki", "backpack": "bako", "umbrella": "umra", "wallet": "valu",
    # School, technology and play
    "pencil": "pensi", "notebook": "noti", "letter": "leta", "card": "karda",
    "story": "seta", "poem": "poeta", "song": "lido", "picture": "piki",
    "photo": "foti", "camera": "kame", "phone": "foni", "computer": "komu",
    "laptop": "lapo", "keyboard": "tasti", "screen": "vizo", "game": "gami",
    "toy": "toya", "ball": "bola", "doll": "doli", "puzzle": "puzi",
    "guitar": "gita", "piano": "pianu", "flute": "flori", "violin": "viola",
    # People and places
    "friend": "ami", "child": "lumi", "baby": "bebi", "teacher": "tiri",
    "student": "stela", "doctor": "meda", "farmer": "farma", "artist": "arta",
    "brother": "bravo", "sister": "sari", "mother": "mama", "father": "papa",
    "family": "fami", "person": "peru", "neighbor": "nevo", "guest": "gesta",
    "house": "kasa", "room": "ruma", "school": "eska", "store": "maki",
    "park": "pari", "garden": "garda", "farm": "ferma", "city": "cita",
    "village": "vila", "street": "strada", "road": "ruda", "bridge": "ponte",
    "tower": "toro", "castle": "kasti", "museum": "muse", "library": "libra",
    # Travel and nature
    "car": "auto", "bus": "busi", "bike": "bika", "train": "trena",
    "plane": "aira", "ship": "navo", "truck": "truko", "wheel": "rulo",
    "tree": "arba", "leaf": "foli", "plant": "plani", "rose": "rosa",
    "hill": "hilo", "mountain": "monta", "river": "rivo", "lake": "laku",
}
# Dictionary entries excluded from all training, validation and prompt demonstrations.
NEW = {
    "drum": "beko", "kite": "runi", "bell": "vala", "star": "sena",
    "ring": "loki", "spoon": "noru", "cloud": "nubo", "island": "isla",
    "ocean": "mari", "beach": "arena", "forest": "silva", "rock": "roko",
    "planet": "orba", "rocket": "roki", "robot": "robo", "dragon": "drako",
    "penguin": "pingu", "zebra": "zeba", "parrot": "paro", "owl": "olva",
    "tulip": "tuli", "chest": "kofa", "crown": "krona", "sword": "sava",
    "ticket": "tiko", "gift": "gifa", "flag": "flaga", "balloon": "balon",
    "peanut": "peku", "salad": "salva", "muffin": "mufi", "pearl": "perla",
}
NOUNS = MASS | COUNT | NEW


def plural(noun):
    irregular = {"goose": "geese", "mouse": "mice", "child": "children", "person": "people",
                 "wolf": "wolves", "shelf": "shelves", "knife": "knives", "leaf": "leaves"}
    if noun in irregular:
        return irregular[noun]
    if noun.endswith("y") and noun[-2] not in "aeiou":
        return noun[:-1] + "ies"
    if noun.endswith(("s", "x", "z", "ch", "sh", "tomato", "potato")):
        return noun + "es"
    return noun + "s"
