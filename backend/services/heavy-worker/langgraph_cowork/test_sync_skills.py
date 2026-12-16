"""Tests for sync_skills.py (stdlib unittest, CLI-driven).

Run with the langgraph venv python, from this folder:
    python -m unittest test_sync_skills -v
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "sync_skills.py"
PROTECTED = ("samagra-jyotish-vishleshan-paddhati", "jyotish-ganana-engine")


def skill(sid, name, description="A test skill", instructions="# Body\nDo the thing.",
          enabled=True, source="user"):
    return {
        "id": sid,
        "name": name,
        "description": description,
        "instructions": instructions,
        "enabled": enabled,
        "source": source,
    }


class SyncSkillsTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.root = Path(self._tmp.name)
        self.skills_dir = self.root / "skills"
        self._n = 0

    # -- helpers ---------------------------------------------------------
    def write_export(self, payload):
        self._n += 1
        path = self.root / f"export{self._n}.json"
        path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        return path

    def run_sync(self, export, *extra_args):
        env = dict(os.environ)
        env.pop("COWORK_INTERNAL_TOKEN", None)  # --from-file must not need it
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--from-file", str(export),
             "--skills-dir", str(self.skills_dir), *extra_args],
            capture_output=True, text=True, env=env, timeout=60,
        )

    def manifest(self):
        return json.loads((self.skills_dir / ".sync-manifest.json").read_text(encoding="utf-8"))

    def skill_md(self, slug):
        return (self.skills_dir / slug / "SKILL.md").read_text(encoding="utf-8")

    # -- (1) from-file sync creates SKILL.md + manifest ------------------
    def test_from_file_creates_skill_md_and_manifest(self):
        export = self.write_export({"success": True, "data": [
            skill("1", "My Cool Skill", "Does cool things", "# Cool\n\nStep 1: do it."),
            skill("2", "Disabled Skill", enabled=False),
            skill("3", "System Skill", source="system"),
            skill("4", "No Instructions", "Fallback body", instructions=""),
        ]})
        result = self.run_sync(export)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("my-cool-skill", result.stdout)

        content = self.skill_md("my-cool-skill")
        self.assertTrue(content.startswith("---\n"), content)
        self.assertIn("name: my-cool-skill", content)
        self.assertIn("description: Does cool things", content)
        self.assertIn("Step 1: do it.", content)

        # empty instructions -> description becomes the body
        self.assertIn("Fallback body", self.skill_md("no-instructions"))

        # disabled and system-source skills are not written
        self.assertFalse((self.skills_dir / "disabled-skill").exists())
        self.assertFalse((self.skills_dir / "system-skill").exists())

        self.assertEqual(self.manifest(), ["my-cool-skill", "no-instructions"])

    def test_bare_array_and_empty_slug_fallback(self):
        export = self.write_export([
            skill("abcdef1234567890", "!!!", "Symbols only", "Body."),
        ])
        result = self.run_sync(export)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue((self.skills_dir / "abcdef12" / "SKILL.md").exists())
        self.assertEqual(self.manifest(), ["abcdef12"])

    # -- (2) system-folder protection ------------------------------------
    def test_system_folders_never_overwritten_or_deleted(self):
        for slug in PROTECTED:
            folder = self.skills_dir / slug
            folder.mkdir(parents=True)
            (folder / "SKILL.md").write_text("ORIGINAL SYSTEM\n", encoding="utf-8")

        export = self.write_export({"success": True, "data": [
            skill("s1", "Samagra Jyotish Vishleshan Paddhati", "evil", "HACKED"),
            skill("s2", "Jyotish Ganana Engine", "evil", "HACKED"),
            skill("u1", "Normal Skill", "ok", "Fine."),
        ]})
        result = self.run_sync(export)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for slug in PROTECTED:
            self.assertEqual(self.skill_md(slug), "ORIGINAL SYSTEM\n")
        self.assertTrue((self.skills_dir / "normal-skill" / "SKILL.md").exists())
        self.assertEqual(self.manifest(), ["normal-skill"])

        # Even if a protected slug is (wrongly) listed in the manifest,
        # an empty export must not delete the system folders.
        (self.skills_dir / ".sync-manifest.json").write_text(
            json.dumps(list(PROTECTED) + ["normal-skill"]), encoding="utf-8")
        result = self.run_sync(self.write_export({"success": True, "data": []}))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for slug in PROTECTED:
            self.assertEqual(self.skill_md(slug), "ORIGINAL SYSTEM\n")
        self.assertFalse((self.skills_dir / "normal-skill").exists())
        self.assertEqual(self.manifest(), [])

    # -- (3) removal of managed skill absent in second export ------------
    def test_managed_skill_removed_when_absent_from_next_export(self):
        first = self.write_export({"success": True, "data": [
            skill("a", "Alpha Skill"), skill("b", "Beta Skill"),
        ]})
        result = self.run_sync(first)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue((self.skills_dir / "alpha-skill").exists())
        self.assertTrue((self.skills_dir / "beta-skill").exists())
        self.assertEqual(self.manifest(), ["alpha-skill", "beta-skill"])

        # unmanaged folder: never in the manifest, must survive every sync
        manual = self.skills_dir / "manual-keep"
        manual.mkdir()
        (manual / "SKILL.md").write_text("KEEP ME\n", encoding="utf-8")

        second = self.write_export({"success": True, "data": [skill("a", "Alpha Skill")]})
        result = self.run_sync(second)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue((self.skills_dir / "alpha-skill").exists())
        self.assertFalse((self.skills_dir / "beta-skill").exists())
        self.assertEqual(self.manifest(), ["alpha-skill"])
        self.assertEqual(self.skill_md("manual-keep"), "KEEP ME\n")

    # -- (4) dry-run writes nothing ---------------------------------------
    def test_dry_run_writes_nothing(self):
        export = self.write_export({"success": True, "data": [skill("a", "Alpha Skill")]})

        # dry-run on a fresh (nonexistent) skills dir creates nothing
        result = self.run_sync(export, "--dry-run")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("dry", result.stdout.lower())
        self.assertFalse(self.skills_dir.exists())

        # real sync, then a dry-run that would remove alpha / add beta
        result = self.run_sync(export)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        before_md = self.skill_md("alpha-skill")
        before_manifest = (self.skills_dir / ".sync-manifest.json").read_bytes()

        preview = self.write_export({"success": True, "data": [skill("b", "Beta Skill")]})
        result = self.run_sync(preview, "--dry-run")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("beta-skill", result.stdout)
        self.assertTrue((self.skills_dir / "alpha-skill").exists())
        self.assertFalse((self.skills_dir / "beta-skill").exists())
        self.assertEqual(self.skill_md("alpha-skill"), before_md)
        self.assertEqual((self.skills_dir / ".sync-manifest.json").read_bytes(), before_manifest)

    # -- errors: missing token without --from-file ------------------------
    def test_missing_token_without_from_file_fails(self):
        env = dict(os.environ)
        env.pop("COWORK_INTERNAL_TOKEN", None)
        result = subprocess.run(
            [sys.executable, str(SCRIPT), "--skills-dir", str(self.skills_dir)],
            capture_output=True, text=True, env=env, timeout=60,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("COWORK_INTERNAL_TOKEN", result.stderr)


if __name__ == "__main__":
    unittest.main()
