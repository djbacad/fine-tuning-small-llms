"""Evaluate all adapters against the same frozen BF16 checkpoint."""
from contextlib import nullcontext
from itertools import groupby
from time import perf_counter

from .paths import ARTIFACTS, MODELS, configure
from .prompts import chat

ADAPTER = {"lora": "lora", "qlora": "qlora", "lora_rag": "lora", "hybrid": "qlora"}
MAX_TOKENS = 20


class Translator:
    def __init__(self, model="qwen", run=None):
        configure()
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        checkpoint = MODELS[model]
        self.run = run or model
        self.key = model
        self.torch = torch
        self.tokenizer = AutoTokenizer.from_pretrained(checkpoint.path, local_files_only=True, padding_side="left")
        if self.tokenizer.pad_token_id is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token
        self.model = AutoModelForCausalLM.from_pretrained(
            checkpoint.path, dtype=torch.bfloat16, device_map={"": 0}, local_files_only=True,
            attn_implementation="sdpa",
        ).eval()
        self.loaded = {}

    def select(self, arm, *, epoch=None):
        from peft import PeftModel

        adapter = ADAPTER.get(arm)
        if adapter:
            path = ARTIFACTS / self.run / adapter
            if epoch is not None:
                path /= f"epoch-{epoch:02d}"
            # A different snapshot of the same method must replace the old adapter.
            # Unload without merging so every checkpoint sees the original BF16 base.
            if adapter in self.loaded and self.loaded[adapter] != path:
                self.model = self.model.unload()
                # PEFT can leave the old adapter names on the unwrapped base. On a
                # later switch, load_adapter would skip creating the named layers.
                if hasattr(self.model, "peft_config"):
                    del self.model.peft_config
                self.loaded.clear()
            if not self.loaded:
                self.model = PeftModel.from_pretrained(self.model, path, adapter_name=adapter)
            elif adapter not in self.loaded:
                self.model.load_adapter(str(path), adapter_name=adapter)
            self.loaded[adapter] = path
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
            predictions = self._generate(**batch)
            torch.cuda.synchronize()
            seconds = perf_counter() - start
        return predictions, seconds, batch.attention_mask.sum(1).tolist()

    def _generate(self, input_ids, **kwargs):
        if input_ids.shape[1] + MAX_TOKENS > self.model.config.max_position_embeddings:
            raise ValueError(f"{self.key} cannot fit the full prompt")
        generated = self.model.generate(
            input_ids=input_ids, **kwargs, do_sample=False, use_cache=True,
            max_new_tokens=MAX_TOKENS, pad_token_id=self.tokenizer.pad_token_id,
            temperature=None, top_k=None, top_p=None, repetition_penalty=1.0,
        )
        return self.tokenizer.batch_decode(generated[:, input_ids.shape[1]:], skip_special_tokens=True)

    def score_full_guide(self, texts, batch_size):
        """Reuse only identical prefix tokens for offline throughput. Latency uses full requests."""
        from transformers import DynamicCache

        if self.loaded:
            raise RuntimeError("Score the untuned guide before attaching adapters")
        torch = self.torch
        prompts = [chat(self.tokenizer, text, "guide") for text in texts]
        ids = self.tokenizer(prompts, add_special_tokens=False).input_ids
        lengths = list(map(len, ids))
        # All rows start with the same instruction, dictionary and demonstrations.
        shared = next((i for i, tokens in enumerate(zip(*ids)) if len(set(tokens)) > 1), min(lengths)-1)
        shared = min(shared, min(lengths)-1)
        predictions = [None] * len(texts)
        with torch.inference_mode():
            prefix = torch.tensor([ids[0][:shared]], device=self.model.device)
            state = self.model.base_model(input_ids=prefix, use_cache=True).past_key_values.to_legacy_cache()
            # Equal lengths avoid padding in the middle of a cached prompt. Each batch
            # starts with a fresh cache, so no question or answer can affect the next one.
            order = sorted(range(len(ids)), key=lengths.__getitem__)
            for _, group in groupby(order, key=lengths.__getitem__):
                group = list(group)
                for start in range(0, len(group), batch_size):
                    indices = group[start:start + batch_size]
                    batch = torch.tensor([ids[i] for i in indices], device=self.model.device)
                    cache = DynamicCache((k.expand(len(indices), -1, -1, -1), v.expand(len(indices), -1, -1, -1))
                                         for k, v in state)
                    outputs = self._generate(batch, attention_mask=torch.ones_like(batch), past_key_values=cache)
                    del cache
                    for i, output in zip(indices, outputs, strict=True):
                        predictions[i] = output
        return predictions, lengths, shared
