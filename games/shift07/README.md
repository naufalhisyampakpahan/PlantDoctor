# Shift 07 · Bay HX

An interactive PlantDoctor vertical slice. The same outlet indication can
come from different faults. Walk to the equipment, compare the probe with the
panel, make a simulated repair, verify the updated readings and hand over.
Two deterministic cases; no diagnosis multiple choice.

In the 3D view, left-click or tap equipment to interact. Right-clicks, drags,
and two-finger gestures on the view do not move the operator or use equipment.
The action button and keyboard controls still work.

## Run locally

Requires Node.js 20+ and Python 3 for the optional static server:

```sh
npm ci
npm test
npm run build
python -m http.server --directory dist 8000
```

GitHub Actions runs the Shift 07 model tests and bundles the game with Node.js
24 in a separate job from the Python checks. This verifies the build, not
rendering, touch controls, or gameplay in a browser.

Open http://localhost:8000 (a compiled static host is appropriate for mobile).
Tap the floor or a station label, or use the arrows to move. Labels only
move the operator. After stopping near a station, tap the model itself, press
E, or use the action button. The independent probe is at the HX.
Ganti shift switches between the two cases without exposing their fault labels.
The transmitter light shows power only. It does not tell you whether the
reading is trustworthy: compare it with a physical HX probe measurement.
Handover requires normal pump mode, cold flow within 0.05 kg/s of the
2.00 kg/s target and acceptable temperatures for two consecutive simulation
seconds. Record a fresh probe reading during that stable interval; a reading
taken while the pump is still settling cannot close the round.

The numbers use a steady-state counterflow effectiveness–NTU calculation
with constant heat capacities. First-order display and flow response and
sensor bias are illustrative teaching parameters. Nothing is calibrated for
real process operation, industrial alarms, or operating procedures.

The panel chart keeps a twenty-second simulation-time window on a fixed
temperature scale. The blue point is one independent HX probe sample, not a
continuous probe trace. The panel retains the last paired probe/indicated
values at the time of measurement, even after that point leaves the chart.
A reading taken before an intervention is labelled as historical. A vertical
marker shows when the latest equipment action happened; the panel compares
its indication just before that action with the live indication. Those numbers
are not extra probe samples. The marker leaves the graph after twenty
simulation seconds, but the last action and comparison remain visible.

The separate HX measurement comparison records the paired probe and panel
values at the time of each sample. The baseline is the last sample after the
previous action, if any. The after reading appears only when the operator
physically samples the HX again after the latest action. Missing readings are
shown as missing; live panel movement never fills either slot. A new action
starts a new comparison, and a new shift clears it. This record does not
waive the separate stable-flow and fresh-sample rules for handover.

Probe menampilkan suhu lokal dan indikasi panel pada waktu yang sama, beserta selisihnya. Bacaan sebelum tindakan terakhir tetap terlihat, tetapi ditandai sebagai sampel lama. Penolakan serah terima tidak menunjuk alat yang rusak; bandingkan bukti di ruang mesin sebelum bertindak.

The blue flowmeter on the pump records a local cold-side mass-flow sample
(kg/s), with pump mode and simulator timestamp. Walk to the pump, stop, and
tap that instrument, press Q, or use the separate **Catat flowmeter** button.
This does not change pump mode or advance the simulation. The dashboard keeps
the most recent reading, distinguishes it from live data, and marks it
historical after a pump adjustment, even if the two events share a timestamp.
Changing the transmitter does not invalidate a flow measurement. The optional
record supplements, but does not replace, the HX probe and normal-flow
handover conditions; a new round clears it.

### Optional browser smoke test

The model tests run without a graphical browser. To independently exercise
both rounds with actual pointer and touch input against the built static page,
install Python Playwright in a development environment, and run:

```sh
python -m pip install playwright
python -m playwright install chromium
npm run build
python tests/browser_flowmeter.py
```

The smoke test requires OpenSSL to generate a temporary certificate for a
private loopback HTTPS server. An existing Chromium executable can be passed
with `--chrome`; optional `--screenshots` saves end-of-round screenshots.
Touch emulation is not a physical Android device test.

### Local control panel

The live indicated temperature, trend and consolidated instrument evidence are readable only when the operator is stationary at the control panel. Walking to the HX, pump or transmitter hides the panel readouts; the simulated process and its twenty-second history continue to run. Local measurements and the shift log remain available in the field, and returning to the panel reveals the latest indication, trend and recorded evidence. Use the panel pin or the return button to physically walk back; neither performs a handover. After a successful handover, the process and trend freeze; the operator may still walk back to review the final record. This is an interaction constraint for the teaching game, not an assertion about industrial control-room design.
