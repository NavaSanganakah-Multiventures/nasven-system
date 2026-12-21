"""Verify Cowork routing without loading ML packages or model weights."""
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import MagicMock, patch


class PromotionTest(unittest.TestCase):
    def test_promotion_and_rollback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("v1.2-master", "v2.1-pure", "v1.2-vach"):
                (root / name).mkdir()
                (root / name / "config.json").write_text("{}")
            with patch.dict(os.environ, VISHTUTI_MODELS_DIR=tmp), patch.dict(
                "sys.modules", torch=MagicMock(), transformers=MagicMock()
            ):
                resolve = runpy.run_path(str(Path(__file__).with_name("server.py")))["resolve_model_id"]
            link = root / "current"
            link.symlink_to("v2.1-pure")
            self.assertEqual(resolve("master"), "v2.1-pure")
            self.assertEqual(resolve("vach"), "v1.2-vach")
            self.assertEqual(resolve("v1.2-master"), "v1.2-master")
            link.unlink()
            link.symlink_to("v1.2-master")
            self.assertEqual(resolve("master"), "v1.2-master")
            self.assertEqual(resolve(""), "v1.2-master")


if __name__ == "__main__":
    unittest.main()
