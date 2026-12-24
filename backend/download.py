"""Download one immutable Qwen revision. Only data files, no remote Python."""
import hashlib
import json
import shutil
import urllib.request

from velari.paths import MODEL, MODEL_ID, REVISION, configure


def download():
    configure()
    MODEL.mkdir(parents=True, exist_ok=True)
    metadata = f"https://huggingface.co/api/models/{MODEL_ID}/revision/{REVISION}?blobs=true"
    with urllib.request.urlopen(metadata, timeout=60) as response:
        info = json.load(response)
    if info["sha"] != REVISION:
        raise ValueError("Unexpected model revision")
    for item in info["siblings"]:
        name = item["rfilename"]
        path = MODEL / name
        if path.name != name or not (name.endswith((".json", ".safetensors", ".txt")) or name == "LICENSE"):
            continue
        partial = path.with_suffix(path.suffix + ".part")
        if not path.exists():
            print("Downloading", name, flush=True)
            url = f"https://huggingface.co/{MODEL_ID}/resolve/{REVISION}/{name}"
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
    download()
