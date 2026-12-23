# Offline residual threshold evaluation

Use independently labelled calibration samples with absolute normalized energy residuals in [0, 1]. A missing score (None) represents an abstention; never replace a non-finite calculation with a zero residual. The sweep is independent of the diagnostic API and does not fix the non-finite duty issue (#6).

```python
from plantdoctor.calibration import threshold_sweep
rows = [(True, .08), (True, .20), (False, .06), (False, None)]
print(threshold_sweep(rows, [.05, .10]))
```

Expected arithmetic for this illustrative four-row example:

| Threshold | Recall | False alarm rate | Coverage |
| --- | --- | --- | --- |
| 0.05 | 1.0 | 0.5 | 0.75 |
| 0.10 | 0.5 | 0.0 | 0.75 |

An alarm requires a score strictly greater than the threshold, matching the deterministic API. Recall and false alarm rate include abstentions in their class denominators; undefined class rates are None. Coverage is independent of threshold in this point-score model. The result also includes `scored_fault_count` and `scored_normal_count` alongside the full class counts. A 50% overall coverage can mean that every fault lacks a score, or that every normal sample lacks one. The new counts distinguish those cases without treating an abstention as a normal reading. No optimal threshold is selected automatically.

Choose a threshold using calibration data and predeclared cost or performance constraints, then evaluate once on independent held-out data. Split by run or operating regime where appropriate to avoid temporal leakage. Report class counts, coverage and uncertainty; this tiny synthetic example is not evidence of industrial performance. The uncertainty-aware benchmark in PR #10 is complementary; integration should follow review. Do not use these thresholds as operational alarms.

Run tests with `python -m unittest discover -s tests -v`.

### Large offline sweeps

For multiple distinct thresholds, the implementation sorts the valid scores
of each true class once and then uses binary search to count scores strictly
above each threshold. For N samples and M distinct thresholds this avoids
scanning all N samples M times. A single distinct threshold uses a direct
scan instead of sorting. Input iterators are consumed once; no new
dependencies are required. All rate denominators and equal-score handling
are unchanged. See the [Python bisection documentation](https://docs.python.org/3/library/bisect.html#bisect.bisect_right).

For a reproducible synthetic timing comparison, run the following in both
the baseline and optimized checkout with the same Python version. Dataset
generation is excluded from the timer. Compare the complete outputs as well
as elapsed time before drawing a performance conclusion.

```python
from hashlib import sha256
import json
from random import Random
from time import perf_counter
from plantdoctor.calibration import threshold_sweep

rng = Random(20261224)
rows = [(bool(rng.getrandbits(1)),
         None if i % 7 == 0 else rng.randrange(1001) / 1000)
        for i in range(100_000)]
thresholds = [(i + 1) / 1001 for i in range(1000)]
start = perf_counter()
result = threshold_sweep(iter(rows), iter(thresholds))
print("seconds:", perf_counter() - start)
print("output SHA-256:", sha256(json.dumps(result, sort_keys=True).encode()).hexdigest())
```

Repeat timings rather than treating one run as representative. Runtime
varies with interpreter, hardware and score distribution; this test measures
calculation cost, not diagnostic accuracy.
