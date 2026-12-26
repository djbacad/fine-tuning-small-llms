import unittest
from types import SimpleNamespace
from unittest.mock import patch, MagicMock

from httpx import ASGITransport, AsyncClient
from serve import create_app
from train import collate, encode
from velari.inference import Translator
from velari.language import SHOWCASE


class Tokenizer:
    pad_token_id = 0
    eos_token_id = 9

    @staticmethod
    def apply_chat_template(messages, **kwargs):
        return "question"

    @staticmethod
    def encode(text, **kwargs):
        return [1, 2, 3] if text == "question" else [5, 6]


class PipelineTests(unittest.TestCase):
    def test_dictionary_prefix_preserves_outputs_and_order(self):
        """A tiny local transformer exercises the real generation cache on CPU."""
        import torch
        from transformers import LlamaConfig, LlamaForCausalLM

        tokens = [[1, 3, 5, 6, 9], [1, 3, 5, 2], [1, 3, 5, 8, 11], [1, 3, 5, 7]]
        engine = Translator.__new__(Translator)
        engine.loaded = {}
        engine.torch = torch
        engine.tokenizer = MagicMock(pad_token_id=0)
        engine.tokenizer.return_value = SimpleNamespace(input_ids=tokens)
        engine.tokenizer.batch_decode.side_effect = lambda t, **kw: t.tolist()
        torch.manual_seed(3407)
        engine.model = LlamaForCausalLM(LlamaConfig(
            vocab_size=16, hidden_size=16, intermediate_size=32, num_hidden_layers=1,
            num_attention_heads=2, num_key_value_heads=1, max_position_embeddings=32,
            pad_token_id=0, eos_token_id=None,
        )).eval()
        with patch("velari.inference.MAX_TOKENS", 3), torch.inference_mode():
            direct = [engine._generate(torch.tensor([ids]))[0] for ids in tokens]
            actual, lengths, shared = engine.score_full_guide(["a","b","c","d"], 2)
        self.assertEqual((shared, lengths), (3, [5,4,5,4]))
        self.assertEqual(actual, direct)

    def test_only_completion_receives_loss(self):
        encoded = encode(SHOWCASE, Tokenizer())
        self.assertEqual(encoded, ([1, 2, 3, 5, 6, 9], [-100, -100, -100, 5, 6, 9]))
        batch = collate([encoded, ([1, 9], [-100, 9])], 0, device="cpu")
        self.assertEqual(batch["attention_mask"].tolist()[1], [1, 1, 0, 0, 0, 0])
        self.assertEqual(batch["labels"].tolist()[1], [-100, 9, -100, -100, -100, -100])


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_offline(self):
        async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="http://test") as api:
            response = await api.get("/api/status")
            self.assertEqual(response.json(), {"live": False, "loaded": False, "active": None, "models": []})
            response = await api.post("/api/translate", json={"english": "I drink water."})
            self.assertEqual(response.status_code, 409)

    async def test_invalid_input_never_loads_model(self):
        transport = ASGITransport(app=create_app(live=True))
        async with AsyncClient(transport=transport, base_url="http://test") as api:
            for text in ("", "invent the answer", "a" * 101):
                response = await api.post("/api/translate", json={"english": text})
                self.assertEqual(response.status_code, 422)
            self.assertFalse((await api.get("/api/status")).json()["loaded"])

    async def test_switch_models(self):
        def fake(key):
            instance = MagicMock(key=key)
            instance.translate.return_value = ([key], 0, [])
            return instance

        with patch("serve.available_models", return_value=["qwen","smol"]), patch("serve.Translator", side_effect=fake) as load:
            transport = ASGITransport(app=create_app(live=True))
            async with AsyncClient(transport=transport, base_url="http://test") as api:
                for key, code in [("../invalid",422), ("olmo",409), ("qwen",200), ("qwen",200), ("smol",200)]:
                    response = await api.post("/api/translate", json={"english":"I like pizza.", "model":key})
                    self.assertEqual(response.status_code, code)
                    if code == 200:
                        self.assertEqual(response.json()["outputs"]["lora"], key)
                        self.assertEqual((await api.get("/api/status")).json()["active"], key)
                self.assertEqual(load.call_count, 2)
