"""Storage and runtime defaults shared by scripts, notebooks and the API."""
import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache"
ARTIFACTS = ROOT / "artifacts"
RESULTS = ROOT / "results"
STUDY_EPOCHS = (1, 2, 4, 6, 8, 10, 12)


@dataclass(frozen=True)
class Checkpoint:
    name: str
    revision: str

    @property
    def path(self):
        return CACHE / "huggingface" / self.name / self.revision


MODELS = {
    "qwen": Checkpoint("Qwen/Qwen3-1.7B", "70d244cc86ccca08cf5af4e1e306ecf908b1ad5e"),
    "smol": Checkpoint("HuggingFaceTB/SmolLM2-1.7B-Instruct", "31b70e2e869a7173562077fd711b654946d38674"),
    "olmo": Checkpoint("allenai/OLMo-2-0425-1B-Instruct", "48d788eca847d4d7548f375ad03d3c9312f6139e"),
}


def configure():
    # Keep changes local to this process. Set these before importing any ML stack.
    for name, folder in {
        "TEMP TMP TMPDIR": "tmp",
        "PIP_CACHE_DIR": "pip",
        "UV_CACHE_DIR": "uv",
        "XDG_CACHE_HOME": "",
        "TORCH_HOME": "torch",
        "TORCHINDUCTOR_CACHE_DIR": "inductor",
        "TORCH_EXTENSIONS_DIR": "extensions",
        "CUDA_CACHE_PATH": "cuda",
        "TRITON_HOME": "triton",
        "TRITON_CACHE_DIR": "triton/cache",
        "UNSLOTH_COMPILE_LOCATION": "unsloth",
        "HF_HOME": "huggingface",
        "HF_HUB_CACHE HUGGINGFACE_HUB_CACHE": "huggingface/hub",
        "HF_DATASETS_CACHE": "huggingface/datasets",
        "HF_XET_CACHE": "huggingface/xet",
        "IPYTHONDIR": "ipython",
        "JUPYTER_RUNTIME_DIR": "jupyter",
        "MPLCONFIGDIR": "matplotlib",
    }.items():
        path = CACHE / folder
        path.mkdir(parents=True, exist_ok=True)
        for key in name.split():
            os.environ[key] = str(path)
    os.environ.update(
        HF_HUB_DISABLE_TELEMETRY="1", HF_HUB_DISABLE_IMPLICIT_TOKEN="1",
        UNSLOTH_DISABLE_STATISTICS="1", UNSLOTH_DISABLE_AUTO_UPDATES="1",
        TOKENIZERS_PARALLELISM="false", UNSLOTH_LORA_BASE_INT8="0",
        HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
    )
