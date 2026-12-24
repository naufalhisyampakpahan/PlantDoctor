# Contributing to PlantDoctor

PlantDoctor is a research and educational prototype, not a plant safety or
control system. This guide describes the current default branch. The license
is not yet selected by the repository owner (see [issue #7](https://github.com/naufalhisyampakpahan/PlantDoctor/issues/7)).
A contribution guide does not grant a license; do not assume redistribution
rights. Report issues with synthetic data only, and discuss larger code or
data contributions with the maintainer before investing substantial effort.

## Run and locate the code

Use Python 3.10 or later from the repository root. No pip installation is
required.

| Task | Source to inspect |
| --- | --- |
| Steady-state heat balance | [plantdoctor/core.py](plantdoctor/core.py) |
| Command-line synthetic demonstration | [plantdoctor/__main__.py](plantdoctor/__main__.py) |
| Synthetic exchanger scenarios | [plantdoctor/cases.py](plantdoctor/cases.py) |
| Browser interface | [tools/shift.template.html](tools/shift.template.html) |
| HTML generator | [tools/build_game.py](tools/build_game.py) |
| Regression tests | [tests/](tests/) |

```sh
python -m plantdoctor
python -m unittest discover -s tests -v
python tools/build_game.py --check
```

The demonstration prints two separate JSON objects. Expect `consistent` for
the balanced case (167,200 W on both sides, residual 0), then `imbalance` for the
synthetic sensor-bias case (167,200 W hot and 142,120 W cold, residual 0.15).
It is not a proof of the actual cause of a plant fault.

## Change the browser exercise

Edit the Python scenario source or HTML template; do not patch the generated
[`docs/index.html`](docs/index.html) directly. After changing a source, run:

```sh
python tools/build_game.py
python tools/build_game.py --check
python -m unittest discover -s tests -v
python -m http.server --directory docs 8000
```

Open `http://localhost:8000` and play through the affected scenario. Stop the
server with Ctrl+C. The generated page is standalone; no external service is
needed. Commit the source and regenerated page together. The `--check` option
is read-only: a stale or missing generated page causes a nonzero exit code.
Run the build without flags to regenerate it.

## Report a reproducible numerical or gameplay problem

Search existing [issues](https://github.com/naufalhisyampakpahan/PlantDoctor/issues)
and [pull requests](https://github.com/naufalhisyampakpahan/PlantDoctor/pulls)
first. Include:

- Commit or branch, Python version and OS; for browser reports, browser and
  version, scenario, selected evidence, and steps to reproduce.
- A minimal **synthetic** example with flow (kg/s), heat capacity (J/(kg K)),
  temperature (°C), and expected duty (W) or dimensionless residual.
- Expected versus observed behavior, including error output or an applicable
  physical or numerical assumption. Add a focused regression test if proposing
  a code fix.

For example, this report can be reproduced with no external data:

```sh
python -c "from plantdoctor.core import Reading, diagnose; print(diagnose(Reading(2, 2, 80, 60, 20, 37)))"
```

Expected hot duty: 167,200 W; cold duty: 142,120 W; signed normalized residual:
0.15; status: `imbalance`. The residual alone cannot identify a unique cause.
Never submit live plant data, credentials, proprietary datasets, or operating
instructions based on this unvalidated model.

## Review checklist

- Keep the change focused and explain the physical assumptions and units.
- Add tests for new numerical behavior, including relevant boundary or
  abstention cases. Run the unit tests and generated-page check above.
- Report what you actually tested and distinguish software verification
  using synthetic data from real-world performance. Do not claim industrial validation.
