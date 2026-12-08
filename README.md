# PlantDoctor

Physics-informed industrial process diagnostics — a chemical engineering research prototype.

## Research question
Can physically interpretable residuals help distinguish process inconsistencies before applying statistical or machine-learning methods?

## First experiment: heat exchanger energy balance
For steady-state, single-phase operation with negligible environmental heat transfer and approximately constant heat capacities:

- Hot duty: Qh = mh * Cph * (Th,in - Th,out)
- Cold duty: Qc = mc * Cpc * (Tc,out - Tc,in)
- Signed normalized residual: (Qh - Qc) / max(Qh, Qc)

Mass flow is kg/s, heat capacity J/(kg K), temperatures degrees Celsius and duty watts. The illustrative threshold is 5%, not a calibrated industrial alarm. Below 1 kW or reversed duty, the model abstains. A residual identifies inconsistency only; multiple causes may produce the same observation. A balanced result does not establish safe operation or absence of fouling.

## Run locally
Python 3.10+; no external dependencies.

```sh
python -m plantdoctor
python -m unittest discover -s tests -v
```

The demo uses synthetic water-like measurements, including an artificial cold-outlet sensor bias. It does not contain plant data or trained AI. Expected cases: balanced at 167.2 kW per side and biased at 15% residual. Unit tests check arithmetic and input handling, not real-world diagnostic accuracy.

## Research roadmap
- [x] Initial deterministic energy-balance residual and synthetic example
- [ ] Measurement uncertainty propagation and threshold calibration
- [ ] Simulated transient processes and fault injection
- [ ] Benchmark on appropriately licensed public process datasets
- [ ] Compare statistical baselines and physics-informed methods; report false alarms, recall and detection delay
- [ ] Explainable diagnosis and interactive dashboard

## Scope and safety
Educational/research use only. Not validated for industrial alarms, operational decisions, safety systems or process control. Hypotheses are not confirmed root causes. No claim of research novelty or industrial validation is made. License to be selected by the repository owner.
