"""Command-line demonstrations on synthetic heat-exchanger measurements."""

import argparse
import json

from .core import Reading, diagnose
from .uncertainty import MeasurementUncertainty, screen_with_uncertainty


BASE_CASES = (
    ("balanced", Reading(2, 2, 80, 60, 20, 40)),
    ("synthetic sensor bias", Reading(2, 2, 80, 60, 20, 37)),
)
NEAR_THRESHOLD = ("near threshold", Reading(2, 2, 80, 60, 20, 38.9))
EXAMPLE_UNCERTAINTY = MeasurementUncertainty(
    hot_flow=0.01, cold_flow=0.01,
    hot_in=0.15, hot_out=0.15, cold_in=0.15, cold_out=0.15,
)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--uncertainty",
        action="store_true",
        help="Show how standard measurement uncertainty affects the demo screening results.",
    )
    args = parser.parse_args(argv)
    if not args.uncertainty:
        for name, reading in BASE_CASES:
            print(json.dumps({"scenario": name, **diagnose(reading)}, indent=2))
        return

    rows = []
    for name, reading in (BASE_CASES[0], NEAR_THRESHOLD, BASE_CASES[1]):
        rows.append({
            "scenario": name,
            "point_status": diagnose(reading)["status"],
            **screen_with_uncertainty(reading, EXAMPLE_UNCERTAINTY),
        })
    print(json.dumps(rows, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
