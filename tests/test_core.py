import unittest
from plantdoctor.core import Reading, diagnose

class BalanceTests(unittest.TestCase):
    def test_balanced(self):
        r = diagnose(Reading(2, 2, 80, 60, 20, 40))
        self.assertEqual(r['status'], 'consistent')
        self.assertAlmostEqual(r['hot_duty_w'], 167200)
        self.assertAlmostEqual(r['relative_residual'], 0)

    def test_bias(self):
        r = diagnose(Reading(2, 2, 80, 60, 20, 37))
        self.assertEqual(r['status'], 'imbalance')
        self.assertAlmostEqual(r['relative_residual'], 0.15)

    def test_negative_residual(self):
        self.assertEqual(diagnose(Reading(2, 2, 80, 60, 20, 45))['status'], 'imbalance')

    def test_low_duty(self):
        self.assertEqual(diagnose(Reading(2, 2, 80, 80, 20, 20))['status'], 'out_of_scope')

    def test_invalid(self):
        with self.assertRaises(ValueError):
            diagnose(Reading(0, 2, 80, 60, 20, 40))

    def test_nan(self):
        with self.assertRaises(ValueError):
            diagnose(Reading(2, 2, float('nan'), 60, 20, 40))

    def test_nonfinite_derived_duties_are_rejected(self):
        cases = (
            Reading(1e308, 2, 80, 60, 20, 40),       # positive overflow
            Reading(2, 1e308, 80, 60, 20, 40),       # cold side
            Reading(1e308, 2, 60, 80, 20, 40),       # negative overflow
            Reading(1e308, 2, 80, 80, 20, 40),       # infinity times zero
            Reading(2, 2, 1e308, -1e308, 20, 40),    # subtraction overflow
        )
        for inputs in cases:
            with self.subTest(inputs=inputs):
                with self.assertRaisesRegex(ValueError, 'Derived heat duties must be finite'):
                    diagnose(inputs)

    def test_finite_reversed_duty_abstains(self):
        result = diagnose(Reading(2, 2, 60, 80, 20, 40))
        self.assertEqual(result['status'], 'out_of_scope')
        self.assertIsNone(result['relative_residual'])
        self.assertEqual(result['hot_duty_w'], -167200)

    def test_large_finite_duties_are_compared(self):
        result = diagnose(Reading(5e303, 5e303, 80, 75, 20, 25))
        self.assertEqual(result['status'], 'consistent')
        self.assertEqual(result['relative_residual'], 0)

    def test_one_zero_duty_still_reports_imbalance(self):
        result = diagnose(Reading(2, 2, 80, 60, 20, 20))
        self.assertEqual(result['status'], 'imbalance')
        self.assertEqual(result['cold_duty_w'], 0)
        self.assertEqual(result['relative_residual'], 1)

    def test_threshold_equality_still_reports_consistent(self):
        result = diagnose(Reading(1, 1, 80, 60, 20, 35),
                          cp_hot=100, cp_cold=100, threshold=.25)
        self.assertEqual(result['relative_residual'], .25)
        self.assertEqual(result['status'], 'consistent')

    def test_reversed_underflow_preserves_abstention(self):
        # Positive subnormal flow and reversed temperature difference can
        # produce a signed zero. The physical direction must still abstain.
        cases = (
            (Reading(5e-324, 2, 0, 5e-324, 20, 40), 'hot_duty_w'),
            (Reading(2, 5e-324, 80, 60, 5e-324, 0), 'cold_duty_w'),
        )
        from math import copysign
        for inputs, side in cases:
            with self.subTest(side=side):
                result = diagnose(inputs)
                self.assertEqual(result['status'], 'out_of_scope')
                self.assertIsNone(result['relative_residual'])
                self.assertEqual(result['hypotheses'], [])
                self.assertEqual(result[side], 0)
                self.assertEqual(copysign(1, result[side]), -1)
