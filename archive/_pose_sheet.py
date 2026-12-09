import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import figures

poses = [("stand", "police"), ("walk", "civil"), ("run", "civil"), ("lie", "civil"),
         ("side", "civil"), ("kneel", "police"), ("cpr", "police"), ("sit", "civil"),
         ("choke", "civil"), ("reach", "police")]

W = 1280
cell = 240
cols = 5
rows = (len(poses) + cols - 1) // cols
H = rows * 320
parts = [f'<rect width="{W}" height="{H}" fill="#eef3fa"/>']
for i, (pose, kind) in enumerate(poses):
    cx = (i % cols) * cell + cell / 2
    cy = (i // cols) * 320 + 290
    parts.append(f'<rect x="{(i % cols) * cell + 8}" y="{(i // cols) * 320 + 8}" width="{cell - 16}" height="304" rx="12" fill="#fff" opacity=".7"/>')
    parts.append(figures.person(pose, cx, cy, 1.0, kind))
    parts.append(f'<text x="{cx}" y="{(i // cols) * 320 + 24}" font-family="Segoe UI" font-size="15" fill="#33415a" text-anchor="middle">{pose} / {kind}</text>')
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">' + "".join(parts) + "</svg>"
out = Path(__file__).resolve().parent.parent / "_art-test"
out.mkdir(exist_ok=True)
(out / "poses.svg").write_text(svg, encoding="utf-8")
(out / "poses.html").write_text(f"<html><body style='margin:0;background:#222'><img src='poses.svg' style='width:1200px'></body></html>", encoding="utf-8")
print("ok")
