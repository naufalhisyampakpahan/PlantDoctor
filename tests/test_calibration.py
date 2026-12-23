import unittest
from decimal import Decimal
from fractions import Fraction
from itertools import product
from math import nextafter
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

    def test_sweep_matches_direct_count_oracle(self):
        # Exhaust all nonempty sequences up to four rows: repeated scores,
        # class imbalance, all-abstaining classes, boundaries and order.
        options = tuple(product((False, True), (None, 0, .1, .5, .9, 1)))
        thresholds = [.9, .1, .5, .1, nextafter(.5, 0), nextafter(.5, 1)]
        for length in range(1, 5):
            for rows in product(options, repeat=length):
                # Exercise both the single-threshold and binary-search paths.
                for candidates in (thresholds, [.5, .5]):
                    actual = threshold_sweep(iter(rows), iter(candidates))
                    self.assertEqual([r["threshold"] for r in actual],
                                     sorted(set(candidates)))
                    for result in actual:
                        t = result["threshold"]
                        fault = [score for label, score in rows if label]
                        normal = [score for label, score in rows if not label]
                        f_scored = [score for score in fault if score is not None]
                        n_scored = [score for score in normal if score is not None]
                        tp = len([s for s in f_scored if s > t])
                        fp = len([s for s in n_scored if s > t])
                        expected = dict(
                            threshold=t, true_positives=tp, false_positives=fp,
                            fault_count=len(fault), normal_count=len(normal),
                            scored_fault_count=len(f_scored),
                            scored_normal_count=len(n_scored),
                            recall=tp / len(fault) if fault else None,
                            false_alarm_rate=fp / len(normal) if normal else None,
                            coverage=(len(f_scored) + len(n_scored)) / len(rows),
                        )
                        self.assertEqual(result, expected)

    def test_mixed_real_types_keep_exact_threshold_ties(self):
        # Binary float 0.3 is just below the exact rational/decimal 0.3.
        rows = [(True, .3), (True, Decimal(".3")), (False, Fraction(3, 10)),
                (False, nextafter(.3, 1)), (False, None)]
        low, high = threshold_sweep(rows, [.3, Decimal(".3")])
        self.assertEqual((low["true_positives"], low["false_positives"]), (1, 2))
        self.assertEqual((high["true_positives"], high["false_positives"]), (0, 1))
        self.assertEqual(low["coverage"], high["coverage"])

    def test_input_iterables_are_consumed_once(self):
        class SinglePass:
            def __init__(self, values):
                self.values = values
                self.consumed = False

            def __iter__(self):
                if self.consumed:
                    raise AssertionError("iterated twice")
                self.consumed = True
                return iter(self.values)

        rows = SinglePass([(True, .5), (False, .5), (False, None)])
        candidates = SinglePass([.5, .25, .5])
        low, high = threshold_sweep(rows, candidates)
        self.assertTrue(rows.consumed and candidates.consumed)
        self.assertEqual((low["recall"], low["false_alarm_rate"]), (1, .5))
        self.assertEqual((high["recall"], high["false_alarm_rate"]), (0, 0))
