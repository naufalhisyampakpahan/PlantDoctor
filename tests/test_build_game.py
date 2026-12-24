"""Exercise the documented build/check commands in an isolated checkout."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class BuildGameTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "checkout with spaces"
        self.root.mkdir()
        for folder in ("plantdoctor", "tools", "docs"):
            shutil.copytree(
                ROOT / folder, self.root / folder,
                ignore=shutil.ignore_patterns("__pycache__"),
            )
        self.target = self.root / "docs" / "index.html"
        self.template = self.root / "tools" / "shift.template.html"

    def run_build(self, *args, optimized=False):
        flags = ["-O"] if optimized else []
        return subprocess.run(
            [sys.executable, *flags, "tools/build_game.py", *args],
            cwd=self.root, capture_output=True, text=True, timeout=15,
        )

    def test_unknown_and_abbreviated_options_do_not_write(self):
        self.target.write_text("sentinel", encoding="utf-8")
        for args in (("--chek",), ("--che",), ("--check", "--oops"), ("positional",)):
            with self.subTest(args=args):
                result = self.run_build(*args)
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertEqual(self.target.read_text(encoding="utf-8"), "sentinel")

    def test_help_does_not_write(self):
        self.target.write_text("sentinel", encoding="utf-8")
        result = self.run_build("--help")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("--check", result.stdout)
        self.assertEqual(self.target.read_text(encoding="utf-8"), "sentinel")

    def test_stale_check_does_not_repair_then_build_refreshes(self):
        expected = self.target.read_text(encoding="utf-8")
        self.target.write_text("stale", encoding="utf-8")
        check = self.run_build("--check")
        self.assertNotEqual(check.returncode, 0)
        self.assertIn("refresh docs/index.html", check.stderr)
        self.assertEqual(self.target.read_text(encoding="utf-8"), "stale")
        build = self.run_build()
        self.assertEqual(build.returncode, 0, build.stderr)
        self.assertEqual(self.target.read_text(encoding="utf-8"), expected)
        check = self.run_build("--check")
        self.assertEqual(check.returncode, 0, check.stderr)

    def test_up_to_date_check_does_not_touch_generated_file(self):
        expected = self.target.read_bytes()
        # Set a known past time so a rewrite is observable even on a coarse
        # filesystem clock; compare the actual filesystem's stored value.
        old = 1_600_000_000
        os.utime(self.target, (old, old))
        before = self.target.stat().st_mtime_ns
        result = self.run_build("--check")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.target.read_bytes(), expected)
        self.assertEqual(self.target.stat().st_mtime_ns, before)

    def test_source_edit_requires_regeneration(self):
        before = self.target.read_bytes()
        addition = "\n<!-- Uji temperatur – °C -->\n"
        source = self.template.read_text(encoding="utf-8")
        self.template.write_text(source + addition, encoding="utf-8")

        check = self.run_build("--check")
        self.assertEqual(check.returncode, 1, check.stderr)
        self.assertEqual(self.target.read_bytes(), before)

        build = self.run_build()
        self.assertEqual(build.returncode, 0, build.stderr)
        self.assertIn(addition, self.target.read_text(encoding="utf-8"))
        check = self.run_build("--check")
        self.assertEqual(check.returncode, 0, check.stderr)

    def test_missing_target_check_does_not_create_file(self):
        self.target.unlink()
        result = self.run_build("--check")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.target.exists())

    def test_invalid_template_never_writes_even_with_optimization(self):
        original = self.template.read_text(encoding="utf-8")
        marker = "__PLANTDOCTOR_CASES__"
        self.target.write_text("sentinel", encoding="utf-8")
        for text in (original.replace(marker, ""), original + marker):
            self.template.write_text(text, encoding="utf-8")
            for optimized in (False, True):
                for args in ((), ("--check",)):
                    with self.subTest(optimized=optimized, args=args,
                                      markers=text.count(marker)):
                        result = self.run_build(*args, optimized=optimized)
                        self.assertEqual(result.returncode, 1)
                        self.assertIn("exactly one", result.stderr)
                        self.assertEqual(self.target.read_text(encoding="utf-8"), "sentinel")


if __name__ == "__main__":
    unittest.main()
