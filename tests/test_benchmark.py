import unittest
from plantdoctor.benchmark import evaluate
from plantdoctor.core import Reading, diagnose

class BenchmarkTests(unittest.TestCase):
    def test_all_outcomes(self):
        m = evaluate([(True, "imbalance"), (False, "imbalance"),
                      (False, "consistent"), (True, "consistent"),
                      (False, "out_of_scope"), (True, "out_of_scope")])
        self.assertEqual((m.tp, m.fp, m.tn, m.fn, m.abstain_normal, m.abstain_fault),
                         (1, 1, 1, 1, 1, 1))
        self.assertAlmostEqual(m.coverage, 4/6)
        self.assertAlmostEqual(m.recall, 1/3)
        self.assertAlmostEqual(m.false_alarm_rate, 1/3)

    def test_empty(self):
        m = evaluate([])
        self.assertIsNone(m.coverage)
        self.assertIsNone(m.recall)
        self.assertIsNone(m.false_alarm_rate)

    def test_all_abstain(self):
        m = evaluate([(True, "out_of_scope"), (False, "out_of_scope")])
        self.assertEqual(m.coverage, 0)
        self.assertEqual(m.recall, 0)
        self.assertEqual(m.false_alarm_rate, 0)

    def test_invalid(self):
        for sample in [(1, "consistent"), (True, "unknown")]:
            with self.subTest(sample=sample), self.assertRaises(ValueError):
                evaluate([sample])

    def test_preserves_both_abstention_reasons_for_each_class(self):
        m = evaluate((label, status) for label in (True, False)
                     for status in ("out_of_scope", "insufficient_evidence"))
        self.assertEqual((m.abstain_normal, m.abstain_fault), (2, 2))
        self.assertEqual((m.insufficient_evidence_normal, m.insufficient_evidence_fault), (1, 1))
        self.assertEqual((m.out_of_scope_normal, m.out_of_scope_fault), (1, 1))
        self.assertEqual((m.tp, m.fp, m.tn, m.fn), (0, 0, 0, 0))
        self.assertEqual((m.coverage, m.recall, m.false_alarm_rate), (0, 0, 0))

    def test_mixed_decisions_keep_original_denominators(self):
        m = evaluate([
            (True, "imbalance"), (False, "imbalance"), (False, "consistent"),
            (True, "consistent"), (True, "insufficient_evidence"),
            (True, "out_of_scope"), (False, "insufficient_evidence"),
        ])
        self.assertEqual((m.tp, m.fp, m.tn, m.fn), (1, 1, 1, 1))
        self.assertEqual((m.abstain_normal, m.abstain_fault), (1, 2))
        self.assertEqual((m.out_of_scope_normal, m.out_of_scope_fault), (0, 1))
        self.assertAlmostEqual(m.coverage, 4 / 7)
        self.assertAlmostEqual(m.recall, 1 / 4)
        self.assertAlmostEqual(m.false_alarm_rate, 1 / 3)

    def test_missing_class_still_has_undefined_rate(self):
        normal_only = evaluate([(False, "insufficient_evidence")])
        fault_only = evaluate([(True, "insufficient_evidence")])
        self.assertIsNone(normal_only.recall)
        self.assertIsNone(fault_only.false_alarm_rate)
        self.assertEqual(normal_only.false_alarm_rate, 0)
        self.assertEqual(fault_only.recall, 0)

    def test_synthetic_integration(self):
        cases = [(False, Reading(2, 2, 80, 60, 20, 40)),
                 (True, Reading(2, 2, 80, 60, 20, 37))]
        m = evaluate((fault, diagnose(reading)["status"]) for fault, reading in cases)
        self.assertEqual((m.tp, m.tn), (1, 1))
        self.assertEqual(m.coverage, 1)
