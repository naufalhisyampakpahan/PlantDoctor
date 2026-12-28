import io
import json
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from plantdoctor.batch import COLUMNS, analyze_csv
from plantdoctor.core import Reading, diagnose

HEADER = ",".join(COLUMNS) + "\n"
BALANCED = "2,2,80,60,20,40\n"


class BatchTests(unittest.TestCase):
    def analyze(self, body, **kwargs):
        return analyze_csv(io.StringIO(HEADER + body), **kwargs)

    def test_classes_and_units(self):
        report = self.analyze(BALANCED + "2,2,80,60,20,37\n2,2,80,80,20,20\n")
        self.assertEqual(report["counts"], {
            "consistent": 1, "imbalance": 1, "out_of_scope": 1, "invalid_data": 0})
        self.assertEqual(report["total_readings"], 3)
        self.assertEqual(report["rows"][0]["hot_duty_w"], 167200)
        self.assertAlmostEqual(report["rows"][1]["relative_residual"], 0.15)
        self.assertIsNone(report["rows"][2]["relative_residual"])

    def test_reordered_columns(self):
        report = analyze_csv(io.StringIO(",".join(reversed(COLUMNS)) + "\n40,20,60,80,2,2\n"))
        self.assertEqual(report["rows"][0]["status"], "consistent")

    def test_bad_rows_retained_and_valid_rows_processed(self):
        body = "2,2,80,60,20,\n2,2,80,60,20\n2,2,80,60,20,40,8\n"
        body += "2,2,nan,60,20,40\n1e308,2,80,60,20,40\n0,2,80,60,20,40\n"
        report = self.analyze(body + BALANCED)
        self.assertEqual(report["counts"]["invalid_data"], 6)
        self.assertEqual(report["counts"]["consistent"], 1)
        for row in report["rows"][:6]:
            self.assertNotIn("relative_residual", row)
            self.assertIn("error", row)
        json.dumps(report, allow_nan=False)


    def test_absolute_zero_all_temperature_columns(self):
        rows = []
        for index in range(2, 6):
            for invalid in (-273.15, -300):
                values = [2, 2, 80, 60, 20, 40]
                values[index] = invalid
                rows.append(",".join(map(str, values)) + "\n")
        report = self.analyze("".join(rows) + BALANCED)
        self.assertEqual(report["counts"]["invalid_data"], 8)
        self.assertEqual(report["counts"]["consistent"], 1)
        for i, row in enumerate(report["rows"][:8]):
            self.assertIn(COLUMNS[2 + i // 2], row["error"])
            self.assertIn("absolute zero", row["error"])
            self.assertIn("reading", row)
            self.assertNotIn("relative_residual", row)
        self.assertNotEqual(self.analyze("2,2,-273.149,-270,-260,-250\n")["rows"][0]["status"], "invalid_data")

    def test_seeded_rows_match_core(self):
        rng = random.Random(20261226)
        cases = [[round(rng.uniform(.1, 5), 4), round(rng.uniform(.1, 5), 4),
                  *[round(rng.uniform(5, 120), 4) for _ in range(4)]] for _ in range(200)]
        body = "".join(",".join(map(str, row)) + "\n" for row in cases)
        for row, values in zip(self.analyze(body)["rows"], cases):
            actual = {key: row[key] for key in diagnose(Reading(*values))}
            self.assertEqual(actual, diagnose(Reading(*values)))

    def test_header_validation(self):
        for header in ("", ",".join(COLUMNS[:-1]), ",".join(COLUMNS[:-1] + (COLUMNS[0],)),
                       HEADER.replace("_kg_s", "_kg_h"), HEADER.strip() + ",extra"):
            with self.subTest(header=header), self.assertRaises(ValueError):
                analyze_csv(io.StringIO(header + "\n" + BALANCED))

    def test_opaque_sample_id_and_input_audit(self):
        report = analyze_csv(io.StringIO("sample_id," + HEADER +
            '"lot, A",2,2,80,60,20,40\n"sample B",0,2,80,60,20,40\n'))
        good, bad = report["rows"]
        self.assertEqual(good["sample_id"], "lot, A")
        self.assertEqual(good["reading"], dict(zip(COLUMNS, [2, 2, 80, 60, 20, 40])))
        self.assertEqual(good["status"], "consistent")
        self.assertEqual(bad["sample_id"], "sample B")
        self.assertEqual(bad["reading"]["hot_flow_kg_s"], 0)
        self.assertEqual(bad["status"], "invalid_data")

    def test_number_formats(self):
        report = self.analyze("2e0,+2.0,8E1,60.,20,.4e2\n2,2,8_0,60,20,40\n"
                              '2,2,"80,0",60,20,40\n')
        self.assertEqual(report["counts"]["consistent"], 1)
        self.assertEqual(report["counts"]["invalid_data"], 2)

    def test_nonzero_decimal_underflow_is_invalid_not_rounded_zero(self):
        report = self.analyze("2,2,0,1e-400,20,40\n"
                              "2,2,80,60,1e-400,0\n"
                              "1e-400,2,80,60,20,40\n"
                              "2,2,0e-400,-0.0E+99,20,40\n"
                              "2,2,80,60,0,5e-324\n")
        self.assertEqual(report["counts"]["invalid_data"], 3)
        for row, field in zip(report["rows"], ("hot_out_c", "cold_in_c", "hot_flow_kg_s")):
            self.assertEqual(row["status"], "invalid_data")
            self.assertIn("underflows to zero", row["error"])
            self.assertIn(field, row["error"])
            self.assertNotIn("reading", row)
            self.assertNotIn("hot_duty_w", row)
        self.assertEqual(report["rows"][3]["status"], "imbalance")
        self.assertNotEqual(report["rows"][4]["status"], "invalid_data")
        self.assertGreater(report["rows"][4]["reading"]["cold_out_c"], 0)

    def test_malformed_csv_is_file_error(self):
        with self.assertRaisesRegex(ValueError, "Malformed CSV"):
            self.analyze(BALANCED + '"2,2,80,60,20,40')

    def test_empty_file_body(self):
        with self.assertRaisesRegex(ValueError, "no readings"):
            self.analyze("\n")

    def test_settings(self):
        report = self.analyze(BALANCED, cp_hot=2000, cp_cold=2000, threshold=0.12)
        self.assertEqual(report["settings"]["threshold_fraction"], 0.12)
        self.assertEqual(report["rows"][0]["hot_duty_w"], 80000)
        for kwargs in ({"cp_hot": 0}, {"cp_cold": float("inf")}, {"threshold": 1}, {"min_duty": -1}):
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                self.analyze(BALANCED, **kwargs)

    def test_line_numbers_and_quoted_multiline(self):
        report = self.analyze('\n"2\n",2,80,60,20,40\n' + BALANCED)
        self.assertEqual([r["csv_end_line"] for r in report["rows"]], [4, 5])


class BatchCliTests(unittest.TestCase):
    def run_cli(self, data, *args):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "measurements.csv"
            path.write_bytes(data)
            return subprocess.run([sys.executable, "-m", "plantdoctor.batch", str(path), *args],
                                  text=True, capture_output=True, check=False)

    def test_bom_and_crlf(self):
        result = self.run_cli(b"\xef\xbb\xbf" + (HEADER + BALANCED).replace("\n", "\r\n").encode())
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["counts"]["consistent"], 1)

    def test_invalid_row_status_and_strict_json(self):
        result = self.run_cli((HEADER + "2,2,80,60,20,inf\n" + BALANCED).encode())
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stdout)["counts"]["invalid_data"], 1)

    def test_csv_decimal_underflow_exit_and_audit(self):
        result = self.run_cli((HEADER + "2,2,0,1e-400,20,40\n" + BALANCED).encode())
        self.assertEqual(result.returncode, 1, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["counts"]["invalid_data"], 1)
        self.assertEqual(report["counts"]["consistent"], 1)
        self.assertIn("hot_out_c", report["rows"][0]["error"])
        self.assertNotIn("relative_residual", report["rows"][0])

    def test_invalid_global_config_no_partial_report(self):
        for args in (("--threshold", "nan"), ("--cp-hot", "0"), ("--min-duty", "-1"),
                     ("--thresh", "0.1")):
            result = self.run_cli((HEADER + BALANCED).encode(), *args)
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertEqual(result.stdout, "")

    def test_file_error_no_partial_report(self):
        for data in ((HEADER + BALANCED + '"2').encode(), b"\xff"):
            result = self.run_cli(data)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")
            self.assertIn("Error:", result.stderr)
