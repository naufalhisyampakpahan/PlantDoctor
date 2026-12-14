"""Offline threshold evaluation for independently labelled residual scores."""
from math import isfinite

def threshold_sweep(samples, thresholds):
    """Return metrics for each threshold; None scores are abstentions.

    Samples are (is_fault: bool, absolute_residual: float | None).
    Rates use all true-class samples, including abstentions.
    Scored counts show how coverage is distributed across true classes.
    """
    rows = list(samples)
    if not rows:
        raise ValueError("At least one labelled sample is required")
    for label, score in rows:
        if type(label) is not bool:
            raise ValueError("Labels must be bool")
        if score is not None and (not isfinite(score) or not 0 <= score <= 1):
            raise ValueError("Scores must be finite and in [0, 1]")
    candidates = list(thresholds)
    if not candidates or any(not isfinite(t) or not 0 < t < 1 for t in candidates):
        raise ValueError("Thresholds must be finite and in (0, 1)")
    faults = sum(label for label, _ in rows)
    normals = len(rows) - faults
    scored_faults = sum(label and score is not None for label, score in rows)
    scored_normals = sum(not label and score is not None for label, score in rows)
    covered = scored_faults + scored_normals
    results = []
    for threshold in sorted(set(candidates)):
        tp = sum(label and score is not None and score > threshold for label, score in rows)
        fp = sum(not label and score is not None and score > threshold for label, score in rows)
        results.append(dict(threshold=threshold, true_positives=tp, false_positives=fp,
                            fault_count=faults, normal_count=normals,
                            scored_fault_count=scored_faults, scored_normal_count=scored_normals,
                            recall=tp / faults if faults else None,
                            false_alarm_rate=fp / normals if normals else None,
                            coverage=covered / len(rows)))
    return results
