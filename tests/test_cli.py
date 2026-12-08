import json
import subprocess
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class CliTests(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, "-m", "plantdoctor", *args],
            check=True, capture_output=True, text=True, cwd=ROOT,
        ).stdout

    def test_legacy_demo_still_reports_two_point_results(self):
        output = self.run_cli()
        decoder = json.JSONDecoder()
        first, end = decoder.raw_decode(output)
        remaining = output[end:].lstrip()
        second, end = decoder.raw_decode(remaining)
        self.assertEqual(remaining[end:].strip(), "")
        self.assertEqual(
            [(row["scenario"], row["status"]) for row in (first, second)],
            [("balanced", "consistent"), ("synthetic sensor bias", "imbalance")],
        )
        self.assertAlmostEqual(first["hot_duty_w"], 167200)
        self.assertAlmostEqual(second["relative_residual"], 0.15)
        self.assertNotIn("screening_interval", first)

    def test_uncertainty_demo_exposes_disagreement_at_threshold(self):
        balanced, marginal, biased = json.loads(self.run_cli("--uncertainty"))
        self.assertEqual(balanced["status"], "consistent")
        self.assertEqual((marginal["point_status"], marginal["status"]),
                         ("imbalance", "insufficient_evidence"))
        lower, upper = marginal["screening_interval"]
        self.assertLess(lower, 0.05)
        self.assertGreater(upper, 0.05)
        self.assertEqual(biased["status"], "imbalance")
        self.assertGreater(biased["screening_interval"][0], 0.05)


if __name__ == "__main__":
    unittest.main()
