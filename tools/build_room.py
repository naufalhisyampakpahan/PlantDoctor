"""Package the 3D room as a self-contained offline HTML file."""
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
parts = root / "tools" / "room"
template = (parts / "room.template.html").read_text(encoding="utf-8")
marker = "/*ROOM_SCRIPTS*/"
assert template.count(marker) == 1
body = "\n".join((parts / name).read_text(encoding="utf-8")
                 for name in ("model.js", "scene.js", "game.js"))
assert "</script" not in body.lower()
output = template.replace(marker, "\n" + body)
dest = root / "docs" / "room.html"
if "--check" in sys.argv:
    assert dest.read_text(encoding="utf-8") == output, "Rebuild docs/room.html"
else:
    dest.write_text(output, encoding="utf-8")
