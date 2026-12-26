"""Download pinned model data and verify it against the upstream file hashes."""
import argparse
import hashlib
import json
import shutil
import urllib.request

from velari.paths import MODELS, configure


def download(key):
    configure()
    model = MODELS[key]
    model.path.mkdir(parents=True, exist_ok=True)
    print(model.name, model.revision, flush=True)
    metadata = f"https://huggingface.co/api/models/{model.name}/revision/{model.revision}?blobs=true"
    with urllib.request.urlopen(metadata, timeout=60) as response:
        info = json.load(response)
    if info["sha"] != model.revision:
        raise ValueError("Unexpected model revision")
    for item in info["siblings"]:
        name = item["rfilename"]
        path = model.path / name
        if path.name != name or not (name.endswith(".safetensors") or name in {
            "config.json", "generation_config.json", "tokenizer.json", "tokenizer_config.json",
            "special_tokens_map.json", "merges.txt", "vocab.json", "model.safetensors.index.json", "LICENSE",
        }):
            continue
        partial = path.with_suffix(path.suffix + ".part")
        if not path.exists():
            print("Downloading", name, flush=True)
            url = f"https://huggingface.co/{model.name}/resolve/{model.revision}/{name}"
            with urllib.request.urlopen(url, timeout=180) as response, partial.open("wb") as target:
                shutil.copyfileobj(response, target, 4 * 1024**2)
        source = path if path.exists() else partial
        if source.stat().st_size != item["size"]:
            raise ValueError(f"Truncated file {source}")
        with source.open("rb") as stream:
            if "lfs" in item:
                ok = hashlib.file_digest(stream, "sha256").hexdigest() == item["lfs"]["sha256"]
            else:
                blob = f"blob {item['size']}\0".encode() + stream.read()
                ok = hashlib.sha1(blob).hexdigest() == item["blobId"]
        if not ok:
            raise ValueError(f"Checksum mismatch for {source}")
        if source == partial:
            partial.replace(path)
        print("Verified", name, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=[*MODELS, "all"], default="all")
    args = parser.parse_args()
    for key in MODELS if args.model == "all" else [args.model]:
        download(key)
