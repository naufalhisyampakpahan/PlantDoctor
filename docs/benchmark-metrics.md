# Diagnostic benchmark metrics

This baseline evaluates labelled samples without silently dropping abstentions.
Use independently defined fault labels, not labels derived from the detector.
The evaluator accepts the point diagnostic statuses and the optional
uncertainty-screen status `insufficient_evidence`.

- TP/FP: imbalance on fault/normal samples.
- TN/FN: consistent on normal/fault samples.
- Abstentions: `out_of_scope` (outside the point model) and
  `insufficient_evidence` (uncertainty prevents a decision). Both count toward
  the class-specific abstention totals, with separate counts by reason.
- Coverage: non-abstained samples / all samples.
- Recall: TP / (TP + FN + fault abstentions).
- False alarm rate: FP / (FP + TN + normal abstentions).

Undefined denominators return None. Always report coverage and class-specific
abstention counts alongside rates: a detector that abstains everywhere has zero
false alarms but no diagnostic coverage. These are sample-level metrics, not
event-level detection delay. Correlated time-series samples are not independent.

The synthetic integration test checks software behavior only. It is not evidence
of industrial accuracy. Some physical faults (including balanced fouling) may
not cause an energy residual; do not interpret consistency as absence of faults.
Future work should split datasets by independent runs, calibrate thresholds on
training/validation runs only, and evaluate held-out runs with documented labels.

Run: python -m unittest discover -s tests -v
