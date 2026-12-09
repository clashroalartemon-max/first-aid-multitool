import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import art

out = Path(__file__).resolve().parent.parent / "_art-test"
out.mkdir(exist_ok=True)

specs = {
    "a": dict(bg="street", actors=[("lie", 430, 640, 1.2, "civil", True), ("kneel", 620, 660, 1.1, "police", True)],
              items=[("blood", 330, 648, 1.2), ("car", 980, 600, 1.0), ("car_smoke", 980, 600, 1.0)], verdict=True),
    "b": dict(bg="room", actors=[("stand", 300, 660, 1.15, "police"), ("sit", 760, 640, 1.0, "civil", True)],
              items=[("gas", 800, 480, 1.4)], verdict=False),
    "c": dict(bg="water", actors=[("cpr", 640, 640, 1.2, "police")],
              items=[("water", 620, 660, 2.0)], verdict=True),
    "d": dict(bg="stairwell", actors=[("lie", 380, 650, 1.25, "civil"), ("cpr", 640, 655, 1.1, "police")],
              items=[("blood", 300, 660, 1.0), ("aed", 900, 630, 0.9)], verdict=False),
}

for name, spec in specs.items():
    (out / f"{name}.svg").write_text(art.make(spec), encoding="utf-8")

html = "<html><body style='margin:0;background:#111'>" + "".join(
    f"<img src='{n}.svg' style='width:640px;margin:4px'>" for n in specs
) + "</body></html>"
(out / "index.html").write_text(html, encoding="utf-8")
print("ok", out)
