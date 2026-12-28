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

## Screen a small CSV export

The original demo uses built-in synthetic readings. To screen your own small
export without uploading it, run:

```sh
python -m plantdoctor.batch examples/hx_readings.csv > report.json
```

Use a comma-separated UTF-8 file (an Excel UTF-8 BOM is supported) with exactly
these six measurement headers, in any order; optionally include a unique
column named `sample_id` for opaque labels (e.g. a timestamp or sample code):

```csv
hot_flow_kg_s,cold_flow_kg_s,hot_in_c,hot_out_c,cold_in_c,cold_out_c
2,2,80,60,20,40
```

Flow is kg/s, temperatures °C, and the decimal separator is a period. Convert
other units before import; the script cannot detect incorrectly labeled units.
Use decimal or scientific notation; comma decimals and digit separators
are not accepted. A nonzero decimal too small to represent as a nonzero
floating-point value is rejected instead of silently becoming zero. All readings
use one pair of constant heat capacities; override defaults with
`--cp-hot` / `--cp-cold` in J/(kg K), `--threshold` as a fraction (not a
percent), and `--min-duty` in watts. The JSON records these settings, per-status
counts, and each result with the physical CSV line where the record ends.
For fully numeric rows the report also records the finite measurements used,
and carries the optional sample ID unchanged; no data leave the local command.

The supplied synthetic file should give one `consistent`, one `imbalance`,
and one `out_of_scope` reading. Invalid individual records stay in the report
as `invalid_data`, with an error rather than fabricated duties; every nonempty
CSV record is counted. Temperature readings at or below −273.15 °C are
rejected as physically impossible; other temperatures are not automatically
validated for the fluid, its phase, or the sensor range. The exit status is 0 for a structurally valid file with
no invalid records, 1 if any record is invalid, and 2 for a file/configuration
error (no JSON report). Neither an exit status of zero nor a consistent balance
establishes safe operation. Blank lines are ignored. This is an in-memory
report for small exports, not a streaming historian or calibrated alarm.
Data remain on the machine running the command. Avoid supplying private plant
data in bug reports.

## Research roadmap
- [x] Initial deterministic energy-balance residual and synthetic example
- [ ] Measurement uncertainty propagation and threshold calibration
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
