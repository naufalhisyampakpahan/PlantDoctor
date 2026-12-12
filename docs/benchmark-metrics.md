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

## Same readings, different conditions

From the repository root, run the five-row synthetic example:

```sh
python -m plantdoctor.benchmark_example
```

The label is **injected physical thermal imbalance**, not "any fault". One
balanced sample with an injected cold-outlet sensor bias and one physically
imbalanced sample with no bias both report 38.9 °C at the outlet. The two inputs
are identical, so any deterministic method given only those measurements will
give them the same decision. A reversed cold-duty row tests the scope boundary;
it is a negative for this specific target by construction, not evidence of
normal operation.

On a checkout that also includes the uncertainty screen in draft #5 and its
finite-duty guard in #9, add `--uncertainty` to emit both results in one JSON
report. Its temperature standard uncertainties are 0.15 °C each; flow
uncertainty is zero and the expansion factor is 2. The report represents each
rate as `[numerator, denominator]`.

| Diagnostic method | Coverage | Recall | False alarms |
| --- | ---: | ---: | ---: |
| Point, ±5% threshold | 4/5 | 2/2 | 1/3 |
| Uncertainty screen | 2/5 | 1/2 | 0/3 |

The uncertainty screen declines to decide for both identical readings. This
avoids the false alarm but also leaves the mild physical imbalance unreported.
The example demonstrates that trade-off, not calibrated diagnostic performance.
