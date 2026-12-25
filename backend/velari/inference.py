"""Evaluate all adapters against the same frozen BF16 checkpoint."""
from contextlib import nullcontext
from time import perf_counter

from .paths import ARTIFACTS, MODEL, configure
from .prompts import chat

ADAPTER = {"lora": "lora", "qlora": "qlora", "lora_rag": "lora", "hybrid": "qlora"}
MAX_TOKENS = 20


class Translator:
    def __init__(self, run="main"):
        configure()
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        self.run = run
        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(MODEL, local_files_only=True, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(
            MODEL, dtype=torch.bfloat16, device_map={"": 0}, local_files_only=True,
            attn_implementation="sdpa",
        ).eval()
        self.loaded = set()

    def select(self, arm):
        from peft import PeftModel

        adapter = ADAPTER.get(arm)
        if adapter:
            path = ARTIFACTS / self.run / adapter
            if not self.loaded:
                self.model = PeftModel.from_pretrained(self.model, path, adapter_name=adapter)
            elif adapter not in self.loaded:
                self.model.load_adapter(str(path), adapter_name=adapter)
            self.loaded.add(adapter)
            self.model.set_adapter(adapter)
            self.model.eval()

    def translate(self, texts, arm):
        """Call select() first. Time prompt building, generation and decoding together."""
        torch = self.torch
        tok = self.tokenizer
        if ADAPTER.get(arm) and ADAPTER[arm] != getattr(self.model, "active_adapter", None):
            raise RuntimeError("Adapter is not selected")
        disabled = self.loaded and arm not in ADAPTER
        with torch.inference_mode(), self.model.disable_adapter() if disabled else nullcontext():
            torch.cuda.synchronize()
            start = perf_counter()
            strings = [chat(tok, text, arm) for text in texts]
            batch = tok(strings, padding=True, add_special_tokens=False, return_tensors="pt").to("cuda")
            generated = self.model.generate(
                **batch, do_sample=False, max_new_tokens=MAX_TOKENS, pad_token_id=tok.pad_token_id,
                temperature=None, top_k=None, top_p=None, repetition_penalty=1.0,
            )
            tokens = generated[:, batch.input_ids.shape[1]:]
            predictions = tok.batch_decode(tokens, skip_special_tokens=True)
            torch.cuda.synchronize()
            seconds = perf_counter() - start
        return predictions, seconds, batch.attention_mask.sum(1).tolist()
