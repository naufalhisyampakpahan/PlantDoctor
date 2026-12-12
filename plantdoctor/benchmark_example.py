"""Demonstrate detection coverage versus false alarms on five synthetic samples."""
import argparse
import json
from dataclasses import asdict

from .benchmark import evaluate
from .core import Reading, diagnose


THRESHOLD = 0.05
FLOW_STD = 0.0
TEMP_STD = 0.15
EXPANSION = 2.0


def run(screen=None):
    # Labels are assigned by construction, before either detector sees the data.
    # Positive means deliberately injected *physical thermal imbalance*, not
    # "has any fault": a sensor bias in isolation is a negative for this target.
    samples = (
        ("balanced", 40.0, 0.0, False),
        ("clear imbalance", 37.0, 0.0, True),
        ("balanced with biased sensor", 40.0, -1.1, False),
        ("mild imbalance without bias", 38.9, 0.0, True),
        ("reversed cold duty, scope control", 19.0, 0.0, False),
    )
    rows = []
    for name, actual, bias, thermal_imbalance in samples:
        # Explicit sensor resolution makes the two published readings identical.
        observed = Reading(2, 2, 80, 60, 20, round(actual + bias, 1))
        point = diagnose(observed, threshold=THRESHOLD)
        row = {
            "scenario": name,
            "actual_cold_out_c": actual,
            "injected_sensor_bias_c": bias,
            "injected_thermal_imbalance": thermal_imbalance,
            "observed": asdict(observed),
            "point": point["status"],
            "residual": point["relative_residual"],
        }
        if screen is not None:
            result = screen(observed)
            row["uncertainty"] = result["status"]
            row["screening_interval"] = result["screening_interval"]
        rows.append(row)

    report = {
        "label": "injected thermal imbalance (not any equipment or sensor fault)",
        "threshold": THRESHOLD,
        "scenarios": rows,
        "summary": {},
    }
    detectors = ("point", "uncertainty") if screen is not None else ("point",)
    if screen is not None:
        report["uncertainty_model"] = {
            "flow_std_kg_s": FLOW_STD,
            "temperature_std_c": TEMP_STD,
            "expansion_factor": EXPANSION,
        }
    for detector in detectors:
        metrics = evaluate((row["injected_thermal_imbalance"], row[detector]) for row in rows)
        report["summary"][detector] = {
            **asdict(metrics),
            "out_of_scope_normal": metrics.out_of_scope_normal,
            "out_of_scope_fault": metrics.out_of_scope_fault,
            "coverage": [metrics.tp + metrics.fp + metrics.tn + metrics.fn, len(rows)],
            "recall": [metrics.tp, sum(row["injected_thermal_imbalance"] for row in rows)],
            "false_alarm_rate": [
                metrics.fp, sum(not row["injected_thermal_imbalance"] for row in rows)
            ],
        }
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--uncertainty", action="store_true",
        help="also run the uncertainty screen; requires plantdoctor.uncertainty",
    )
    args = parser.parse_args()
    screen = None
    if args.uncertainty:
        try:
            from .uncertainty import MeasurementUncertainty, screen_with_uncertainty
        except ModuleNotFoundError as exc:
            if exc.name != "plantdoctor.uncertainty":
                raise
            parser.error("--uncertainty needs the uncertainty screen from draft PR #5")
        uncertainty = MeasurementUncertainty(FLOW_STD, FLOW_STD, TEMP_STD, TEMP_STD, TEMP_STD, TEMP_STD)

        def screen(reading):
            return screen_with_uncertainty(reading, uncertainty, threshold=THRESHOLD, k=EXPANSION)

    print(json.dumps(run(screen), indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
