"""Embed deterministic simulation data in the standalone HTML template."""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from plantdoctor.cases import cases


def main():
    parser = argparse.ArgumentParser(
        description=__doc__,
        allow_abbrev=False,
    )
    parser.add_argument(
        "--check", action="store_true",
        help="Check that docs/index.html is up to date without writing it.",
    )
    args = parser.parse_args()

    source = ROOT / "tools" / "shift.template.html"
    target = ROOT / "docs" / "index.html"
    marker = "__PLANTDOCTOR_CASES__"
    template = source.read_text(encoding="utf-8")
    if template.count(marker) != 1:
        parser.exit(1, "Expected exactly one simulation-data placeholder\n")
    output = template.replace(
        marker, json.dumps(cases(), separators=(",", ":"), ensure_ascii=False)
    )
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != output:
            parser.exit(1, "Run python tools/build_game.py to refresh docs/index.html\n")
    else:
        target.write_text(output, encoding="utf-8")


if __name__ == "__main__":
    main()
