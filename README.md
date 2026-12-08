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

## Experiment: screening with measurement uncertainty

Run the opt-in demo; the default `python -m plantdoctor` still produces the original two scenarios.

```sh
python -m plantdoctor --uncertainty
```

The demo applies the same synthetic standard uncertainties to every case: **0.01 kg/s** for each flow and **0.15 °C** for each temperature reading. The JSON contains the original point decision alongside the uncertainty-aware result. Residuals in the JSON are fractions; the table converts them to percent.

| Case | Point residual | Expanded interval (`k=2`) | Screening result |
|---|---:|---:|---|
| Balanced | 0.00% | −3.32% to 3.32% | Consistent |
| Near threshold | +5.50% | 2.29% to 8.71% | Insufficient evidence |
| Synthetic sensor bias | +15.00% | 11.97% to 18.03% | Imbalance |

For the Python API, import `MeasurementUncertainty` and `screen_with_uncertainty` from `plantdoctor.uncertainty`. Uncertainties are **one standard deviation** in the same units as the corresponding `Reading` field. The optional keyword arguments retain the base model's heat capacities, minimum useful duty and illustrative 5% screening tolerance; `k` controls how many standard uncertainties to show on either side of the residual.

The method propagates independent flow and temperature uncertainties to each duty and then to the signed residual using first-order sensitivities ([JCGM 100:2008, §5.1](https://www.bipm.org/documents/20126/2071204/JCGM_100_2008_E.pdf/cb0ef43f-baa5-11cf-3f85-4dcd86f77bd6#page=31)). An interval wholly within the tolerance is consistent with the model. An interval wholly outside on one side indicates imbalance. An interval crossing a threshold calls for more evidence. The screen also abstains if marginal expanded lower bounds allow nonpositive flow, reversed heat duty, or both duties below the minimum useful duty. These are domain checks, not a joint confidence region. A nominal reading already outside that domain stays `out_of_scope`.

This is a linearized illustration, not a calibrated confidence interval. It assumes independent readings and known heat capacities, and does not account for shared sensor calibration, heat losses, or transients. It neither establishes safe operation nor identifies the cause of an imbalance.

## Research roadmap
- [x] Initial deterministic energy-balance residual and synthetic example
- [x] Initial independent-measurement uncertainty propagation for steady-state residuals
- [ ] Correlated measurement uncertainty and threshold calibration
- [ ] Simulated transient processes and fault injection
- [ ] Benchmark on appropriately licensed public process datasets
- [ ] Compare statistical baselines and physics-informed methods; report false alarms, recall and detection delay
- [ ] Explainable diagnosis and interactive dashboard

## Scope and safety
Educational/research use only. Not validated for industrial alarms, operational decisions, safety systems or process control. Hypotheses are not confirmed root causes. No claim of research novelty or industrial validation is made. License to be selected by the repository owner.

## Jaga Shift: investigate an exchanger fault

The browser lab is in **`docs/index.html`**. Download that file and open it directly,
or serve it locally from this repository:

```sh
python -m http.server --directory docs 8000
```

Open `http://localhost:8000`. No packages, API key, or internet connection are
needed to play. The current interface is in Indonesian.

1. Choose a case and observe the 45-minute hot-outlet trend.
2. Reveal up to two of four evidence channels: cold flow, hot-side pressure
   drop, an independent outlet sensor, and the energy-balance residual.
3. Submit a hypothesis or choose **Bukti belum cukup**. The debrief distinguishes
   the scenario's injected cause from the claim justified by the evidence opened.

The four exercises cover declining heat transfer with rising pressure drop,
reduced coolant flow, instrument bias, and an underdetermined case. Each sample
is a steady state in a synthetic sequence, not a transient simulation. The
model uses counterflow effectiveness–NTU with constant heat capacity.
Apparent UA is estimated with the counterflow log-mean temperature difference
only when the heat duties close within the demo's fixed tolerance. Pressure
drop and instrument error are illustrative scenario inputs, not calibrated
models. A balanced energy residual does not rule out fouling.

Rebuild the self-contained page after editing the model or template:

```sh
python tools/build_game.py
python tools/build_game.py --check
python -m unittest discover -s tests -v
```

Further reading: [U.S. DOE Mechanical Science handbook, Heat Exchangers](https://www.energy.gov/documents/doe-hdbk-1018-93vol1#page=75),
[ASHRAE Handbook, Heat Transfer](https://handbook.ashrae.org/handbooks/F25/IP/F25_Ch04/F25_Ch04_ip.aspx), and
[Alfa Laval's fouling overview](https://www.alfalaval.com/products/process-solutions/evaporation-systems/alfaflash-zld/chronicles-from-the-zld-space-time-lab/fouling-of-heat-exchangers-an-overview/).
