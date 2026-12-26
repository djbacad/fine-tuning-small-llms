"""Local read-only experiment viewer, with optional GPU inference."""
import argparse
import gc
import json
from threading import Lock

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from velari.inference import Translator
from velari.language import parse, splits, train_digest
from velari.paths import ARTIFACTS, ROOT, MODELS
from velari.prompts import ARMS, retrieve


class Request(BaseModel):
    english: str = Field(min_length=1, max_length=100)
    model: str = "qwen"


def available_models():
    digest = train_digest(splits()[0])
    for key, checkpoint in MODELS.items():
        if not (checkpoint.path / "config.json").is_file() or not any(checkpoint.path.glob("*.safetensors")):
            continue
        for method in ("lora", "qlora"):
            folder = ARTIFACTS / key / method
            if not (folder / "adapter_model.safetensors").is_file() or not (folder / "training.json").is_file():
                break
            meta = json.loads((folder / "training.json").read_text(encoding="utf-8"))
            if meta.get("revision") != checkpoint.revision or meta.get("train_digest") != digest:
                break
        else:
            yield key


def create_app(live=False):
    app = FastAPI(title="Velari Lab", docs_url=None, redoc_url=None)
    lock = Lock()
    model = None
    available = list(available_models()) if live else []

    @app.get("/api/status")
    def status():
        return {"live": bool(available), "loaded": model is not None,
                "models": available, "active": model.key if model else None}

    @app.post("/api/translate")
    def translate(request: Request):
        nonlocal model
        if not live:
            raise HTTPException(409, "Start the server with --live to enable local generation.")
        if request.model not in MODELS:
            raise HTTPException(422, "Unknown model.")
        row = parse(request.english)
        if row is None:
            raise HTTPException(422, "Use a sentence from the lab grammar, including the article 'the' for count nouns.")
        if request.model not in available:
            raise HTTPException(409, "Train both adapters for this model or choose a saved example.")
        if not lock.acquire(blocking=False):
            raise HTTPException(409, "GPU busy. Try again after the current translation.")
        try:
            # A single GPU serves all three models. Release adapters and weights before switching.
            if model is not None and model.key != request.model:
                torch = model.torch
                model = None
                gc.collect()
                torch.cuda.empty_cache()
            if model is None:
                model = Translator(request.model)
            outputs = {}
            for arm in ARMS:
                model.select(arm)
                texts, _, _ = model.translate([row.english()], arm)
                outputs[arm] = texts[0]
            return dict(model=request.model, group=row.group(), english=row.english(), target=row.target(),
                        cards=retrieve(row.english()), outputs=outputs)
        finally:
            lock.release()

    build = ROOT / "frontend" / "dist"
    if build.is_dir():
        app.mount("/", StaticFiles(directory=build, html=True), name="frontend")
    return app


if __name__ == "__main__":
    import uvicorn

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Enable optional local GPU predictions")
    parser.add_argument("--port", type=int, default=8017)
    args = parser.parse_args()
    if args.live and not any(available_models()):
        parser.error("Train both adapters for at least one model before starting live mode.")
    if not (ROOT / "frontend" / "dist" / "index.html").exists():
        parser.error("Build the dashboard first with npm run build in frontend.")
    uvicorn.run(create_app(args.live), host="127.0.0.1", port=args.port)
