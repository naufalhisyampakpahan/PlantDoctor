"""Exercise the documented sample from the command line."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import unittest


ROOT = Path(__file__).resolve().parents[1]
COMMAND = [sys.executable, "-m", "plantdoctor.benchmark_example"]


class ResidualComparisonTests(unittest.TestCase):
    def test_point_and_indistinguishable_inputs(self):
        report = json.loads(subprocess.check_output(COMMAND, cwd=ROOT, text=True))
        self.assertEqual(set(report["summary"]), {"point"})
        self.assertEqual(len(report["scenarios"]), 5)
        self.assertNotIn("uncertainty_model", report)
        self.assertEqual(report["threshold"], 0.05)
        biased, mild = report["scenarios"][2:4]
        self.assertEqual(biased["observed"], mild["observed"])
        self.assertFalse(biased["injected_thermal_imbalance"])
        self.assertTrue(mild["injected_thermal_imbalance"])
        self.assertEqual(biased["point"], "imbalance")
        self.assertEqual(mild["point"], "imbalance")
        self.assertEqual(report["scenarios"][-1]["point"], "out_of_scope")
        point = report["summary"]["point"]
        self.assertEqual(point["coverage"], [4, 5])
        self.assertEqual(point["recall"], [2, 2])
        self.assertEqual(point["false_alarm_rate"], [1, 3])
        self.assertEqual(point["out_of_scope_normal"], 1)

    def test_uncertainty_requires_the_optional_screen(self):
        proc = subprocess.run(
            [*COMMAND, "--uncertainty"], cwd=ROOT, text=True, capture_output=True,
        )
        if importlib.util.find_spec("plantdoctor.uncertainty") is None:
            self.assertEqual(proc.returncode, 2, proc.stderr)
            self.assertEqual(proc.stdout, "")
            self.assertIn("needs the uncertainty screen", proc.stderr)
            return

        self.assertEqual(proc.returncode, 0, proc.stderr)
        report = json.loads(proc.stdout)
        self.assertEqual(
            report["uncertainty_model"],
            {"flow_std_kg_s": 0.0, "temperature_std_c": 0.15, "expansion_factor": 2.0},
        )
        screen = report["summary"]["uncertainty"]
        self.assertEqual(screen["coverage"], [2, 5])
        self.assertEqual(screen["recall"], [1, 2])
        self.assertEqual(screen["false_alarm_rate"], [0, 3])
        self.assertEqual(screen["insufficient_evidence_normal"], 1)
        self.assertEqual(screen["insufficient_evidence_fault"], 1)
        self.assertEqual(screen["out_of_scope_normal"], 1)
        self.assertEqual(report["scenarios"][-1]["uncertainty"], "out_of_scope")
        for row in report["scenarios"][2:4]:
            self.assertEqual(row["uncertainty"], "insufficient_evidence")
            lower, upper = row["screening_interval"]
            self.assertLess(lower, 0.05)
            self.assertGreater(upper, 0.05)
