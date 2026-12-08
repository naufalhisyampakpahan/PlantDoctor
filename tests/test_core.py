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
