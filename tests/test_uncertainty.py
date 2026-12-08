import math
import unittest
from dataclasses import replace

from plantdoctor.core import Reading, diagnose
from plantdoctor.uncertainty import MeasurementUncertainty, screen_with_uncertainty


class UncertaintyTests(unittest.TestCase):
    def test_equal_duties_temperature_uncertainty_propagates(self):
        result = screen_with_uncertainty(
            Reading(2, 2, 80, 60, 20, 40), MeasurementUncertainty(0, 0, .2, .2, .2, .2))
        self.assertAlmostEqual(result["residual_standard_uncertainty"], .02)
        self.assertAlmostEqual(result["screening_interval"][1], .04)
        self.assertEqual(result["status"], "consistent")

    def test_near_threshold_result_abstains(self):
        r = Reading(2, 2, 80, 60, 20, 38.9)
        self.assertEqual(diagnose(r)["status"], "imbalance")
        self.assertEqual(screen_with_uncertainty(
            r, MeasurementUncertainty(0, 0, .15, .15, .15, .15))["status"],
            "insufficient_evidence")

    def test_signed_bias_is_detectable_both_directions(self):
        r = Reading(2, 2, 80, 63, 20, 40)
        u = MeasurementUncertainty(.02, .02, .1, .1, .1, .1)
        a = screen_with_uncertainty(r, u)
        b = screen_with_uncertainty(Reading(2, 2, 80, 60, 20, 37), u)
        self.assertEqual((a["status"], b["status"]), ("imbalance", "imbalance"))
        self.assertAlmostEqual(a["residual_standard_uncertainty"], b["residual_standard_uncertainty"])
        self.assertAlmostEqual(a["screening_interval"][1], -b["screening_interval"][0])

    def test_low_uncertain_duty_cannot_certify_ratio(self):
        result = screen_with_uncertainty(
            Reading(1, 1, 30, 29.5, 20, 20.5), MeasurementUncertainty(.3, .3, .3, .3, .3, .3))
        self.assertEqual(result["status"], "insufficient_evidence")
        self.assertIsNone(result["screening_interval"])

    def test_zero_uncertainty_matches_existing_point_classifier(self):
        for r in [Reading(2, 2, 80, 60, 20, 40), Reading(2, 2, 80, 63, 20, 40),
                  Reading(2, 2, 80, 80, 20, 20)]:
            self.assertEqual(screen_with_uncertainty(r, MeasurementUncertainty(0, 0, 0, 0, 0, 0))["status"],
                             diagnose(r)["status"])

    def test_sensor_jacobian_matches_central_difference(self):
        # Check all six derivatives against the original point calculation.
        u = MeasurementUncertainty(.03, .01, .11, .19, .26, .31)
        step = 1e-5
        for cold_out in (37, 40, 43):
            r = Reading(2, 2, 80, 60, 20, cold_out)
            with self.subTest(cold_out=cold_out):
                contributions = []
                for field, sigma in vars(u).items():
                    value = getattr(r, field)
                    hi = diagnose(replace(r, **{field: value + step}))["relative_residual"]
                    lo = diagnose(replace(r, **{field: value - step}))["relative_residual"]
                    contributions.append(sigma * (hi - lo) / (2 * step))
                expected = math.hypot(*contributions)
                actual = screen_with_uncertainty(r, u)["residual_standard_uncertainty"]
                self.assertTrue(math.isclose(actual, expected, rel_tol=5e-6))

    def test_threshold_endpoints_are_inclusive_only_for_consistency(self):
        u = MeasurementUncertainty(0, 0, 0, 0, 0, 0)
        for r in (Reading(2, 2, 80, 64, 20, 34),
                  Reading(2, 2, 80, 66, 20, 36)):
            with self.subTest(reading=r):
                at_threshold = screen_with_uncertainty(r, u, threshold=.125)
                self.assertEqual(at_threshold["status"], "consistent")
                overlap = screen_with_uncertainty(r, replace(u, cold_out=.05), threshold=.125)
                self.assertEqual(overlap["status"], "insufficient_evidence")
                self.assertEqual(at_threshold["screening_interval"],
                                 [at_threshold["relative_residual"]] * 2)

    def test_nominal_domain_screen_retains_out_of_scope(self):
        u = MeasurementUncertainty(0, 0, .1, .1, .1, .1)
        for r in (Reading(1, 1, 30, 31, 20, 30), Reading(1, 1, 30, 30, 20, 20)):
            with self.subTest(reading=r):
                result = screen_with_uncertainty(r, u)
                self.assertEqual(result["status"], "out_of_scope")
                self.assertIsNone(result["screening_interval"])

    def test_expanded_flow_reaching_zero_invalidates_model_even_at_zero_delta_t(self):
        # Zero delta-T hides flow uncertainty from the first-order duty check.
        r = Reading(1, 2, 80, 60, 40, 40)
        for sigma, expected in ((.99, "imbalance"), (1, "insufficient_evidence"),
                                (1.01, "insufficient_evidence")):
            with self.subTest(sigma=sigma):
                result = screen_with_uncertainty(r, MeasurementUncertainty(0, sigma, 0, 0, 0, 0))
                self.assertEqual(result["status"], expected)
                if expected == "insufficient_evidence":
                    self.assertIsNone(result["screening_interval"])

    def test_invalid_parameters_and_nonfinite_computed_values_rejected(self):
        r = Reading(2, 2, 80, 60, 20, 40)
        u = MeasurementUncertainty(0, 0, 0, 0, 0, 0)
        for opts in (dict(k=0), dict(k=-1), dict(k=math.nan), dict(k=math.inf),
                     dict(cp_hot=1e308), dict(threshold=1), dict(min_duty=0)):
            with self.subTest(opts=opts), self.assertRaises(ValueError):
                screen_with_uncertainty(r, u, **opts)
        with self.assertRaises(ValueError):
            screen_with_uncertainty(r, replace(u, hot_in=1e308))

    def test_invalid_uncertainty_rejected(self):
        for x in [-.1, math.inf, math.nan]:
            with self.assertRaises(ValueError):
                screen_with_uncertainty(Reading(2, 2, 80, 60, 20, 40), MeasurementUncertainty(x, 0, 0, 0, 0, 0))
