import unittest
from plantdoctor.cases import CLEAN_UA, apparent_ua, build_case, cases, temperatures
from plantdoctor.core import Reading

class SimulationTests(unittest.TestCase):
    def test_counterflow_energy_conservation(self):
        for flow in [1.0, 2.0, 4.0]:
            h, c = temperatures(2, flow, 80, 20, CLEAN_UA)
            self.assertAlmostEqual(2 * (80-h), flow * (c-20))
            self.assertTrue(20 < h < 80 and 20 < c < 80)
            self.assertAlmostEqual(apparent_ua(Reading(2,flow,80,h,20,c)), CLEAN_UA)

    def test_all_faults_look_similar_at_outlet(self):
        for name in ['fouling', 'flow', 'sensor', 'unknown']:
            with self.subTest(name=name):
                p=build_case(name)
                self.assertGreater(p[-1]['outlet'], p[0]['outlet']+3)
                self.assertEqual(len(p),16)
                self.assertEqual(p,build_case(name))

    def test_fouling_has_balanced_energy_but_lower_ua_and_higher_dp(self):
        b,e=build_case('fouling')[::15]
        self.assertAlmostEqual(e['balance'], 0)
        self.assertLess(e['ua_kw_per_k'], b['ua_kw_per_k'])
        self.assertGreater(e['pressure'], b['pressure'])
        self.assertEqual(e['flow'], b['flow'])

    def test_flow_case_differs_from_fouling(self):
        b,e=build_case('flow')[::15]
        self.assertLess(e['flow'], b['flow'])
        self.assertEqual(e['pressure'], b['pressure'])
        self.assertEqual(e['ua_kw_per_k'], b['ua_kw_per_k'])

    def test_sensor_bias_and_missing_evidence(self):
        s=build_case('sensor')[-1]
        self.assertGreater(s['outlet']-s['reference'], 6)
        self.assertLess(s['balance'], -5)
        self.assertIsNone(s['ua_kw_per_k'])
        u=build_case('unknown')[-1]
        self.assertTrue(all(u[k] is None for k in ('flow','pressure','reference','balance','ua_kw_per_k')))
        self.assertEqual(set(u['reading']), {'hot_out'})
        self.assertEqual(len({c['id'] for c in cases()}),4)
