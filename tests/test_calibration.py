import unittest
from plantdoctor.calibration import threshold_sweep

class ThresholdSweepTests(unittest.TestCase):
    def test_tradeoff_and_abstention(self):
        rows = [(True, .08), (True, .2), (False, .06), (False, None)]
        low, high = threshold_sweep(rows, [.1, .05])
        self.assertEqual((low["recall"], low["false_alarm_rate"], low["coverage"]), (1, .5, .75))
        self.assertEqual((high["recall"], high["false_alarm_rate"], high["coverage"]), (.5, 0, .75))

    def test_strict_boundary(self):
        self.assertEqual(threshold_sweep([(True, .05)], [.05])[0]["recall"], 0)

    def test_missing_class(self):
        self.assertIsNone(threshold_sweep([(True, None)], [.05])[0]["false_alarm_rate"])

    def test_invalid_scores(self):
        for score in [float("nan"), float("inf"), -1, 1.1]:
            with self.subTest(score=score), self.assertRaises(ValueError):
                threshold_sweep([(True, score)], [.05])

    def test_invalid_thresholds(self):
        for candidates in [[], [0], [1], [float("nan")]]:
            with self.subTest(candidates=candidates), self.assertRaises(ValueError):
                threshold_sweep([(True, .2)], candidates)

    def test_empty_and_invalid_labels(self):
        for rows in [[], [(1, .2)]]:
            with self.assertRaises(ValueError):
                threshold_sweep(rows, [.05])

    def test_duplicate_candidates(self):
        self.assertEqual(len(threshold_sweep([(False, 0)], [.1, .1])), 1)


    def test_equal_overall_coverage_can_hide_all_faults_unscored(self):
        mostly_normal = threshold_sweep([(True, None), (False, .02)], [.05])[0]
        mostly_fault = threshold_sweep([(True, .02), (False, None)], [.05])[0]
        for key in ("coverage", "recall", "false_alarm_rate"):
            self.assertEqual(mostly_normal[key], mostly_fault[key])
        self.assertEqual((mostly_normal["scored_fault_count"],
                          mostly_normal["scored_normal_count"]), (0, 1))
        self.assertEqual((mostly_fault["scored_fault_count"],
                          mostly_fault["scored_normal_count"]), (1, 0))
