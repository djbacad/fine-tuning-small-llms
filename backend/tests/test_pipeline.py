import unittest

from httpx import ASGITransport, AsyncClient
from serve import create_app
from train import collate, encode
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
            self.assertEqual(response.json(), {"live": False, "loaded": False})
            response = await api.post("/api/translate", json={"english": "I drink water."})
            self.assertEqual(response.status_code, 409)

    async def test_invalid_input_never_loads_model(self):
        transport = ASGITransport(app=create_app(live=True))
        async with AsyncClient(transport=transport, base_url="http://test") as api:
            for text in ("", "invent the answer", "a" * 101):
                response = await api.post("/api/translate", json={"english": text})
                self.assertEqual(response.status_code, 422)
            self.assertFalse((await api.get("/api/status")).json()["loaded"])
