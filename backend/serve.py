"""Local read-only experiment viewer, with optional GPU inference."""
import argparse
from functools import lru_cache
from threading import Lock

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from velari.inference import Translator
from velari.language import normal, universe
from velari.paths import ARTIFACTS, ROOT
from velari.prompts import ARMS, retrieve


class Request(BaseModel):
    english: str = Field(min_length=1, max_length=100)


@lru_cache(maxsize=1)
def grammar():
    return {normal(r.english()): r for r in universe()}


def create_app(live=False):
    app = FastAPI(title="Velari Lab", docs_url=None, redoc_url=None)
    lock = Lock()
    model = None

    @app.get("/api/status")
    def status():
        return {"live": live, "loaded": model is not None}

    @app.post("/api/translate")
    def translate(request: Request):
        nonlocal model
        if not live:
            raise HTTPException(409, "Start the server with --live to enable local generation.")
        row = grammar().get(normal(request.english))
        if row is None:
            raise HTTPException(422, "Use a sentence from the lab grammar, including the article 'the' for count nouns.")
        if not lock.acquire(blocking=False):
            raise HTTPException(409, "GPU busy. Try again after the current translation.")
        try:
            if model is None:
                model = Translator()
            outputs = {}
            for arm in ARMS:
                model.select(arm)
                texts, _, _ = model.translate([row.english()], arm)
                outputs[arm] = texts[0]
            return dict(group=row.group(), english=row.english(), target=row.target(),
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
    if args.live and not all((ARTIFACTS / "main" / name / "adapter_model.safetensors").exists()
                             for name in ("lora", "qlora")):
        parser.error("Train both adapters before starting live mode.")
    if not (ROOT / "frontend" / "dist" / "index.html").exists():
        parser.error("Build the dashboard first with npm run build in frontend.")
    uvicorn.run(create_app(args.live), host="127.0.0.1", port=args.port)
