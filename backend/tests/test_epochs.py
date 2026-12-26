"""Re-check recorded results without loading the study's GPU checkpoints."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from epochs import METHODS, STUDY_GROUPS, score_groups, study_rows, verify_run
from velari.inference import Translator
from velari.language import train_digest
from velari.paths import MODELS, RESULTS, STUDY_EPOCHS


class AdapterTests(unittest.TestCase):
    def test_select_checkpoint_replaces_only_the_adapter(self):
        """Use real PEFT weights and a tiny random CPU model. No downloads or CUDA."""
        import torch
        from peft import LoraConfig, get_peft_model
        from transformers import LlamaConfig, LlamaForCausalLM

        engine = Translator.__new__(Translator)
        engine.loaded = {}
        engine.run = "epochs/tiny"
        torch.manual_seed(3407)
        base = LlamaForCausalLM(LlamaConfig(
            vocab_size=16, hidden_size=16, intermediate_size=32, num_hidden_layers=1,
            num_attention_heads=2, num_key_value_heads=1, max_position_embeddings=32,
        )).eval()
        original = {key: p.detach().clone() for key, p in base.named_parameters()}
        peft = get_peft_model(base, LoraConfig(r=2, target_modules=["q_proj"]))
        inputs = torch.tensor([[1, 5, 6, 9]])
        with TemporaryDirectory() as tmp, patch("velari.inference.ARTIFACTS", Path(tmp)), torch.no_grad():
            references = {}
            for method, epoch, weight in [("lora", 1, 1), ("lora", 2, 2), ("qlora", 1, -3), ("qlora", 2, -4)]:
                peft.base_model.model.model.layers[0].self_attn.q_proj.lora_B["default"].weight.fill_(weight)
                peft.save_pretrained(Path(tmp) / engine.run / method / f"epoch-{epoch:02d}")
                references[method, epoch] = peft(inputs).logits
            self.assertFalse(torch.equal(references["lora", 1], references["lora", 2]))
            engine.model = peft.unload()
            if hasattr(engine.model, "peft_config"):
                del engine.model.peft_config
            # Same order as batch evaluation, then revisit the first adapter.
            for method, epoch in [*references, ("lora", 1)]:
                engine.select(method, epoch=epoch)
                self.assertEqual(engine.model.active_adapter, method)
                torch.testing.assert_close(engine.model(inputs).logits, references[method, epoch], rtol=0, atol=0)
            for key, parameter in engine.model.unload().named_parameters():
                torch.testing.assert_close(parameter, original[key], rtol=0, atol=0)


class EpochReportTests(unittest.TestCase):
    def test_incomplete_or_incompatible_runs_are_rejected(self):
        baseline = json.loads((RESULTS / "qwen.json").read_text(encoding="utf-8"))
        digest = baseline["train_digest"]
        with self.assertRaisesRegex(ValueError, "epoch_study"):
            verify_run(baseline["training"]["lora"], "qwen", "lora", digest)
        study = json.loads((RESULTS / "epochs" / "qwen.json").read_text(encoding="utf-8"))
        run = study["runs"]["lora"]
        with self.assertRaisesRegex(ValueError, "train_digest"):
            verify_run(run, "qwen", "lora", "different training examples")
        with self.assertRaisesRegex(ValueError, "incomplete epoch history"):
            verify_run({**run, "history": run["history"][:-1]}, "qwen", "lora", digest)
        _, groups, _ = study_rows()
        outputs = run["checkpoints"][0]["outputs"]
        for incomplete in [outputs[:-1], outputs + ["extra"]]:
            with self.assertRaises(ValueError):
                score_groups(groups, incomplete)

    def test_all_recorded_predictions_and_metrics(self):
        train, groups, cases = study_rows()
        self.assertEqual(len(train), 1024)
        self.assertEqual(len(cases), 628)
        self.assertEqual(len(groups["validation"]), 128)
        digest = train_digest(train)
        fingerprints = set()
        for key, checkpoint in MODELS.items():
            baseline = json.loads((RESULTS / f"{key}.json").read_text(encoding="utf-8"))
            study = json.loads((RESULTS / "epochs" / f"{key}.json").read_text(encoding="utf-8"))
            self.assertEqual((study["key"], study["revision"]), (key, checkpoint.revision))
            self.assertEqual(study["train_digest"], digest)
            self.assertEqual(baseline["train_digest"], digest)
            self.assertEqual(study["groups"], STUDY_GROUPS)
            self.assertEqual(study["cases"], cases)
            self.assertEqual(cases[:500], [{k: row[k] for k in ("group", "english", "target")}
                                           for row in baseline["cases"]])
            self.assertEqual(study["epochs"], list(STUDY_EPOCHS))
            self.assertEqual(set(study["runs"]), set(METHODS))
            for method in METHODS:
                run = study["runs"][method]
                verify_run(run, key, method, digest)
                history = run["history"]
                self.assertEqual([r["steps"] for r in history], list(range(64, 769, 64)))
                for a, b in zip(history, history[1:]):
                    self.assertGreater(a["learning_rate"], b["learning_rate"])
                    self.assertLess(a["training_seconds"], b["training_seconds"])
                self.assertEqual([r["epoch"] for r in run["checkpoints"]], list(STUDY_EPOCHS))
                for snapshot in run["checkpoints"]:
                    with self.subTest(model=key, method=method, epoch=snapshot["epoch"]):
                        self.assertRegex(snapshot["adapter_sha256"], r"^[0-9a-f]{64}$")
                        fingerprints.add(snapshot["adapter_sha256"])
                        self.assertEqual(len(snapshot["outputs"]), len(cases))
                        self.assertEqual(score_groups(groups, snapshot["outputs"]), snapshot["scores"])
        self.assertEqual(len(fingerprints), 42)
