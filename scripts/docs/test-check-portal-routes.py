"""Offline CLI regressions: python3 scripts/docs/test-check-portal-routes.py."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("check-portal-routes.py")


class PortalRoutesTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.docs = self.root / "backend/docs"
        self.docs.mkdir(parents=True)

    def write(self, name, text=""):
        path = self.docs / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def check(self):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--root", str(self.root)],
            capture_output=True, text=True, check=False,
        )

    def test_existing_routes_and_query_fragments(self):
        self.write("index.md", """
[Home](/docs)
[Home slash](/docs/)
[Worker](/docs/worker)
[link with title](/docs/worker#scope "title")
[query and anchor](/docs/worker?mode=test#scope)
[reference][worker]
[worker]: /docs/worker/
""")
        self.write("worker.md")
        result = self.check()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("Checked 6 portal route references in 2 canonical Markdown files", result.stdout)
        self.assertIn("0 unresolved", result.stdout)

    def test_missing_routes_not_masked_by_repo_paths_or_nested_docs(self):
        self.write("index.md", "[missing](/docs/missing)\n[nested](/docs/nested/leaf)\n[index](/docs/index)\n")
        self.write("nested/leaf.md")
        fake = self.root / "docs/missing"
        fake.parent.mkdir()
        fake.write_text("not a portal page", encoding="utf-8")
        result = self.check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("'/docs/missing'", result.stdout)
        self.assertIn("'/docs/nested/leaf'", result.stdout)
        self.assertIn("'/docs/index'", result.stdout)
        self.assertIn("3 unresolved", result.stdout)
        self.assertIn("1 canonical Markdown files", result.stdout)

    def test_unrelated_links_and_markdown_code_are_out_of_scope(self):
        self.write("index.md", """
[external](https://example.com/docs/missing)
[scheme relative](//example.com/docs/missing)
[relative](./docs/missing)
[encoded relative](%2Fdocs/missing)
[API route](/api/docs/missing)
[docs prefix only](/docstore/missing)
`[inline code](/docs/missing)`
<!-- [comment](/docs/missing) -->
```md
[code block](/docs/missing)
```
""")
        result = self.check()
        self.assertEqual(result.returncode, 0)
        self.assertIn("Checked 0 portal route references", result.stdout)

    def test_missing_index_is_detected_by_root_link(self):
        self.write("worker.md", "[home](/docs)")
        result = self.check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("'/docs'", result.stdout)

    def test_missing_collection_fail_closed(self):
        self.docs.rmdir()
        result = self.check()
        self.assertEqual(result.returncode, 2)
        self.assertIn("Cannot audit portal source routes", result.stderr)


if __name__ == "__main__":
    unittest.main()
