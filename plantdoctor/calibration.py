"""Offline threshold evaluation for independently labelled residual scores."""
from bisect import bisect_right
from math import isfinite

def threshold_sweep(samples, thresholds):
    """Return metrics for each threshold; None scores are abstentions.

    Samples are (is_fault: bool, absolute_residual: float | None).
    Rates use all true-class samples, including abstentions.
    Scored counts show how coverage is distributed across true classes.
    """
    faults = normals = 0
    fault_scores, normal_scores = [], []
    for label, score in samples:
        if type(label) is not bool:
            raise ValueError("Labels must be bool")
        if score is not None and (not isfinite(score) or not 0 <= score <= 1):
            raise ValueError("Scores must be finite and in [0, 1]")
        if label:
            faults += 1
            if score is not None:
                fault_scores.append(score)
        else:
            normals += 1
            if score is not None:
                normal_scores.append(score)
    total = faults + normals
    if not total:
        raise ValueError("At least one labelled sample is required")
    candidates = list(thresholds)
    if not candidates or any(not isfinite(t) or not 0 < t < 1 for t in candidates):
        raise ValueError("Thresholds must be finite and in (0, 1)")
    scored_faults = len(fault_scores)
    scored_normals = len(normal_scores)
    covered = scored_faults + scored_normals
    candidates = sorted(set(candidates))

    # For a single threshold, scanning is cheaper than sorting.
    # For a sweep, sort each class once. bisect_right excludes scores equal
    # to the threshold, preserving the original strict alarm boundary.
    if len(candidates) > 1:
        fault_scores.sort()
        normal_scores.sort()

    results = []
    for threshold in candidates:
        if len(candidates) == 1:
            tp = sum(score > threshold for score in fault_scores)
            fp = sum(score > threshold for score in normal_scores)
        else:
            tp = scored_faults - bisect_right(fault_scores, threshold)
            fp = scored_normals - bisect_right(normal_scores, threshold)
        results.append(dict(threshold=threshold, true_positives=tp, false_positives=fp,
                            fault_count=faults, normal_count=normals,
                            scored_fault_count=scored_faults, scored_normal_count=scored_normals,
                            recall=tp / faults if faults else None,
                            false_alarm_rate=fp / normals if normals else None,
                            coverage=covered / total))
    return results
