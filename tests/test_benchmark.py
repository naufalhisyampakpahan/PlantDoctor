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

    def test_synthetic_integration(self):
        cases = [(False, Reading(2, 2, 80, 60, 20, 40)),
                 (True, Reading(2, 2, 80, 60, 20, 37))]
        m = evaluate((fault, diagnose(reading)["status"]) for fault, reading in cases)
        self.assertEqual((m.tp, m.tn), (1, 1))
        self.assertEqual(m.coverage, 1)
