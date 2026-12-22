"""Verify Cowork routing, cache invalidation, and dtype selection without ML deps."""
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import MagicMock, patch


class PromotionTest(unittest.TestCase):
    def test_promotion_rollback_and_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("v1.2-master", "v1.2-vach-hd", "v6.0-pure"):
                (root / name).mkdir()
                (root / name / "config.json").write_text("{}")
            with patch.dict(os.environ, VISHTUTI_MODELS_DIR=tmp), patch.dict(
                "sys.modules", torch=MagicMock(), transformers=MagicMock()
            ):
                ns = runpy.run_path(str(Path(__file__).with_name("server.py")))
            resolve = ns["resolve_model_id"]
            link = root / "current"
            link.symlink_to("v6.0-pure")
            self.assertEqual(resolve("master"), "v6.0-pure")
            self.assertEqual(resolve(""), "v6.0-pure")
            self.assertEqual(resolve("current"), "v6.0-pure")
            self.assertEqual(resolve("unknown-model"), "v6.0-pure")
            self.assertEqual(resolve("vach"), "v1.2-vach-hd")
            self.assertEqual(resolve("v1.2-master"), "v1.2-master")
            link.unlink()
            link.symlink_to("v1.2-vach-hd")
            self.assertEqual(resolve("master"), "v1.2-vach-hd")
            self.assertEqual(resolve(""), "v1.2-vach-hd")

    def test_dtype_kwarg_by_transformers_major(self):
        torch_mock = MagicMock()
        torch_mock.bfloat16 = "BF16"
        with patch.dict("sys.modules", torch=torch_mock, transformers=MagicMock()):
            dtype_kwarg = runpy.run_path(str(Path(__file__).with_name("server.py")))["_dtype_kwarg"]
        self.assertEqual(dtype_kwarg(torch_mock, "4.49.0"), {"torch_dtype": "BF16"})
        self.assertEqual(dtype_kwarg(torch_mock, "5.20.2"), {"dtype": "BF16"})

    def test_gen_kwargs_repetition_and_sampling(self):
        tok = MagicMock(pad_token_id=1, eos_token_id=0)
        with patch.dict("sys.modules", torch=MagicMock(), transformers=MagicMock()):
            gen_kwargs = runpy.run_path(str(Path(__file__).with_name("server.py")))["_gen_kwargs"]
        greedy = gen_kwargs(tok, 64, 0)
        self.assertEqual(greedy["repetition_penalty"], 1.15)
        self.assertEqual(greedy["no_repeat_ngram_size"], 3)
        self.assertTrue(greedy["use_cache"])
        self.assertFalse(greedy["do_sample"])
        self.assertNotIn("temperature", greedy)
        self.assertEqual(greedy["pad_token_id"], 1)
        self.assertEqual(greedy["eos_token_id"], 0)
        sampled = gen_kwargs(tok, 64, 0.4, streamer="S")
        self.assertTrue(sampled["do_sample"])
        self.assertEqual(sampled["temperature"], 0.4)
        self.assertEqual(sampled["streamer"], "S")


if __name__ == "__main__":
    unittest.main()
