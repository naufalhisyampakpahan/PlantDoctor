"""Embed deterministic simulation data in the standalone HTML template."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from plantdoctor.cases import cases

source = ROOT / "tools" / "shift.template.html"
target = ROOT / "docs" / "index.html"
marker = "__PLANTDOCTOR_CASES__"
template = source.read_text(encoding="utf-8")
assert template.count(marker) == 1, "Expected exactly one simulation-data placeholder"
output = template.replace(marker, json.dumps(cases(), separators=(",", ":"), ensure_ascii=False))
if "--check" in sys.argv:
    if not target.exists() or target.read_text(encoding="utf-8") != output:
        raise SystemExit("Run python tools/build_game.py to refresh docs/index.html")
else:
    target.write_text(output, encoding="utf-8")
