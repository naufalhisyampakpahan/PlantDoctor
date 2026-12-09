import math
import unittest
from plantdoctor.transient import step

class ThermalStepTests(unittest.TestCase):
    def test_equilibrium(self):
        self.assertAlmostEqual(step(30, 20, 1, 100, 1000, 1000, 10), 30)

    def test_time_constant(self):
        self.assertAlmostEqual(step(40, 20, 1, 100, 1000, 0, 10), 20 + 20/math.e)

    def test_zero_flow(self):
        self.assertAlmostEqual(step(20, 20, 0, 100, 1000, 500, 10), 25)

    def test_semigroup(self):
        args = (20, 1, 100, 1000, 500)
        self.assertAlmostEqual(step(step(40, *args, 3), *args, 7), step(40, *args, 10))

    def test_zero_time(self):
        self.assertEqual(step(40, 20, 1, 100, 1000, 500, 0), 40)

    def test_invalid(self):
        for args in [(40,20,-1,100,1000,0,1), (40,20,1,100,0,0,1),
                     (40,20,1,100,1000,0,-1), (40,20,1,100,1000,float('nan'),1)]:
            with self.assertRaises(ValueError):
                step(*args)
