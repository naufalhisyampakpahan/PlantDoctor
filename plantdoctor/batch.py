"""Screen a CSV export of steady-state heat-exchanger readings locally."""
import argparse
import csv
import json
import re
import sys
from math import isfinite
from pathlib import Path
from typing import TextIO

from .core import Reading, diagnose

COLUMNS = (
    "hot_flow_kg_s", "cold_flow_kg_s",
    "hot_in_c", "hot_out_c", "cold_in_c", "cold_out_c",
)
NUMBER = re.compile(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
STATUSES = ("consistent", "imbalance", "out_of_scope", "invalid_data")


def analyze_csv(source: TextIO, *, cp_hot: float = 4180,
                cp_cold: float = 4180, threshold: float = 0.05,
                min_duty: float = 1000) -> dict:
    """Return an auditable report; malformed file structure raises ValueError."""
    if (not all(isfinite(v) for v in (cp_hot, cp_cold, threshold, min_duty))
            or min(cp_hot, cp_cold, min_duty) <= 0 or not 0 < threshold < 1):
        raise ValueError("Invalid heat capacity, threshold or minimum duty")

    reader = csv.reader(source, strict=True)
    try:
        header = next(reader, None)
        if (header is None or len(header) != len(set(header))
                or set(header) not in (set(COLUMNS), set(COLUMNS) | {"sample_id"})):
            raise ValueError("Expected these unique CSV columns (optional sample_id): " + ", ".join(COLUMNS))
        indexes = [header.index(column) for column in COLUMNS]
        label_index = header.index("sample_id") if "sample_id" in header else None
        rows = []
        counts = dict.fromkeys(STATUSES, 0)
        for fields in reader:
            if not fields:
                continue
            row = {"csv_end_line": reader.line_num}
            try:
                if len(fields) != len(header):
                    raise ValueError("Incorrect number of fields")
                if label_index is not None:
                    # IDs are opaque metadata, not variables in the model.
                    row["sample_id"] = fields[label_index]
                values = []
                for column, index in zip(COLUMNS, indexes):
                    text = fields[index].strip()
                    try:
                        value = float(text)
                    except ValueError:
                        raise ValueError(f"Missing or nonnumeric value: {column}") from None
                    if not isfinite(value):
                        raise ValueError(f"Non-finite value: {column}")
                    if NUMBER.fullmatch(text) is None:
                        raise ValueError(f"Expected a decimal number: {column}")
                    # A finite nonzero decimal can round all the way to zero.
                    # Preserve the distinction: fabricated zero can hide a
                    # reversed temperature direction or alter the reported duty.
                    if value == 0.0:
                        significand = text.lower().partition("e")[0]
                        if any(digit in "123456789" for digit in significand):
                            raise ValueError(f"Nonzero value underflows to zero: {column}")
                    values.append(value)
                # Store exactly the finite numeric inputs used by the calculation.
                row["reading"] = dict(zip(COLUMNS, values))
                # Absolute zero is physically unreachable; colder readings are impossible.
                for column, value in zip(COLUMNS[2:], values[2:]):
                    if value <= -273.15:
                        raise ValueError(f"Temperature at or below absolute zero: {column}")
                result = diagnose(Reading(*values), cp_hot=cp_hot, cp_cold=cp_cold,
                                  threshold=threshold, min_duty=min_duty)
                # Fail closed even on versions of core that lack the #9
                # derived-duty overflow guard.
                if not all(isfinite(result[key]) for key in ("hot_duty_w", "cold_duty_w")):
                    raise ValueError("Non-finite computed heat duty")
                residual = result["relative_residual"]
                if residual is not None and not isfinite(residual):
                    raise ValueError("Non-finite computed residual")
                row.update(result)
            except (ValueError, OverflowError) as exc:
                row.update(status="invalid_data", error=str(exc))
            counts[row["status"]] += 1
            rows.append(row)
        if not rows:
            raise ValueError("CSV contains no readings")
    except csv.Error as exc:
        raise ValueError(f"Malformed CSV near line {reader.line_num}: {exc}") from None

    return {
        "schema_version": 1,
        "settings": {
            "cp_hot_j_kg_k": cp_hot,
            "cp_cold_j_kg_k": cp_cold,
            "threshold_fraction": threshold,
            "min_duty_w": min_duty,
        },
        "total_readings": len(rows),
        "counts": counts,
        "rows": rows,
    }


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, allow_abbrev=False,
        epilog="Educational screening only; not an industrial alarm or root-cause diagnosis."
    )
    parser.add_argument("csv_file", type=Path, help="UTF-8 comma-separated readings")
    parser.add_argument("--cp-hot", type=float, default=4180, help="J/(kg K), default 4180")
    parser.add_argument("--cp-cold", type=float, default=4180, help="J/(kg K), default 4180")
    parser.add_argument("--threshold", type=float, default=0.05, help="fraction, default 0.05")
    parser.add_argument("--min-duty", type=float, default=1000, help="watts, default 1000")
    args = parser.parse_args(argv)
    try:
        with args.csv_file.open(encoding="utf-8-sig", newline="") as source:
            report = analyze_csv(source, cp_hot=args.cp_hot, cp_cold=args.cp_cold,
                                 threshold=args.threshold, min_duty=args.min_duty)
        output = json.dumps(report, indent=2, allow_nan=False)
    except (OSError, UnicodeError, ValueError) as exc:
        parser.exit(2, f"Error: {exc}\n")
    print(output)
    return 1 if report["counts"]["invalid_data"] else 0


if __name__ == "__main__":
    sys.exit(main())
