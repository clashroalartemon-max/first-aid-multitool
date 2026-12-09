"""Иллюстрации для банка ситуаций: плоский вектор без внешних ресурсов.

Каждая сцена собирается из фона, действующих лиц, предметов и знака исхода.
Размер холста — 1280x720, как у прежних иллюстраций сценариев.
"""

from __future__ import annotations

W, H = 1280, 720

SKIN = "#e6b28c"
SKIN_D = "#c9956f"
HAIR = "#2c2f38"
UNI = "#1c3f6e"
UNI_D = "#15305a"
VEST = "#0e1c33"
REFLECT = "#dbe6f7"
CIV = "#6f7f96"
CIV2 = "#8d7f74"
CIV3 = "#9c5d57"
WHITE = "#ffffff"
RED = "#c0392b"
GREEN = "#17795e"
AMBER = "#d79a2b"


def esc(t: str) -> str:
    return (
        t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    )


def _head(cx, cy, r, kind):
    hair = HAIR
    if kind == "child":
        hair = "#3a3226"
    return (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{SKIN}"/>'
        f'<path d="M{cx - r} {cy - r * 0.25} a{r} {r} 0 0 1 {2 * r} 0 '
        f'q-{r * 0.35} -{r * 0.62} -{r} -{r * 0.62} q-{r * 0.65} 0 -{r} {r * 0.62} z" fill="{hair}"/>'
    )


def _shadow(cx, cy, rx, ry=10, op=0.16):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#0f172a" opacity="{op}"/>'


from figures import person  # noqa: E402  (фигуры вынесены отдельно)


def prop(name: str, x: float, y: float, s: float = 1.0):
    t = f'translate({x} {y}) scale({s})'
    g = [f'<g transform="{t}">']
    if name == "blood":
        g.append('<ellipse cx="0" cy="0" rx="54" ry="16" fill="#8f1d16" opacity=".85"/>')
        g.append('<ellipse cx="-14" cy="-4" rx="22" ry="7" fill="#b3261e" opacity=".7"/>')
        g.append('<path d="M18 -2 q28 6 40 2" stroke="#8f1d16" stroke-width="5" fill="none" opacity=".7"/>')
    elif name == "blood_small":
        g.append('<ellipse cx="0" cy="0" rx="24" ry="8" fill="#9c221a" opacity=".8"/>')
    elif name == "bandage":
        g.append('<rect x="-26" y="-9" width="54" height="18" rx="7" fill="#f4f7fb"/>')
        g.append('<rect x="-6" y="-9" width="10" height="18" fill="#dfe6f0"/>')
        g.append('<rect x="-26" y="-9" width="54" height="18" rx="7" fill="none" stroke="#c9d3e0" stroke-width="1.5"/>')
    elif name == "tourniquet":
        g.append('<rect x="-20" y="-12" width="42" height="24" rx="6" fill="#2b2f36"/>')
        g.append('<rect x="-16" y="-16" width="10" height="32" rx="3" fill="#3d434c"/>')
        g.append('<path d="M22 -8 l26 -6" stroke="#2b2f36" stroke-width="5" stroke-linecap="round"/>')
    elif name == "splint":
        g.append('<rect x="-70" y="-10" width="140" height="12" rx="5" fill="#b9a184"/>')
        g.append('<rect x="-40" y="-16" width="12" height="26" rx="4" fill="#e8eef7"/>')
        g.append('<rect x="20" y="-16" width="12" height="26" rx="4" fill="#e8eef7"/>')
    elif name == "aed":
        g.append('<rect x="-44" y="-34" width="88" height="66" rx="10" fill="#e8a41c"/>')
        g.append('<rect x="-34" y="-24" width="42" height="30" rx="5" fill="#1b2a3d"/>')
        g.append('<circle cx="22" cy="-10" r="7" fill="#c0392b"/>')
        g.append('<path d="M-6 26 h34" stroke="#1b2a3d" stroke-width="4" stroke-linecap="round"/>')
    elif name == "phone":
        g.append('<rect x="-12" y="-22" width="24" height="44" rx="5" fill="#1b2a3d"/>')
        g.append('<rect x="-8" y="-16" width="16" height="28" rx="3" fill="#8fc3ff"/>')
    elif name == "car":
        g.append('<path d="M-150 0 q10 -46 44 -56 l40 -26 q26 -12 60 -10 l52 6 q34 4 46 30 l18 22 q10 12 10 34 z" fill="#35608f"/>')
        g.append('<path d="M-92 -60 l30 -22 q22 -9 46 -7 l40 5 q20 3 28 24 z" fill="#cfe2f7" opacity=".9"/>')
        g.append('<circle cx="-84" cy="4" r="26" fill="#1b2531"/><circle cx="-84" cy="4" r="11" fill="#8a95a5"/>')
        g.append('<circle cx="102" cy="4" r="26" fill="#1b2531"/><circle cx="102" cy="4" r="11" fill="#8a95a5"/>')
    elif name == "car_smoke":
        g.append('<ellipse cx="60" cy="-120" rx="46" ry="30" fill="#9aa6b5" opacity=".55"/>')
        g.append('<ellipse cx="104" cy="-150" rx="34" ry="24" fill="#b3bdc9" opacity=".45"/>')
        g.append('<ellipse cx="26" cy="-156" rx="26" ry="18" fill="#c3ccd6" opacity=".35"/>')
    elif name == "fire":
        g.append('<path d="M0 0 q-26 -34 -8 -62 q10 18 26 22 q-6 -30 18 -48 q6 34 24 46 q14 20 -6 42 z" fill="#e0662c"/>')
        g.append('<path d="M6 -8 q-14 -20 -2 -36 q12 16 20 24 q6 12 -4 20 z" fill="#f2b13c"/>')
    elif name == "ice":
        g.append('<rect x="-40" y="-24" width="80" height="48" rx="12" fill="#cfe9f5" opacity=".9"/>')
        g.append('<path d="M-22 -14 l14 10 M-6 -18 l10 8 M8 -14 l12 10" stroke="#9fd0e6" stroke-width="4" stroke-linecap="round"/>')
    elif name == "water":
        g.append('<path d="M-120 0 q40 -14 80 0 q40 14 80 0 q40 -14 80 0 v40 h-240 z" fill="#3f7fb5" opacity=".85"/>')
    elif name == "blanket":
        g.append('<path d="M-70 -6 q60 -34 140 -18 q10 22 -12 32 q-70 8 -128 -2 z" fill="#c9d8ea"/>')
    elif name == "vomit":
        g.append('<ellipse cx="0" cy="0" rx="34" ry="12" fill="#b6a86e" opacity=".8"/>')
    elif name == "gas":
        g.append('<ellipse cx="0" cy="-30" rx="70" ry="34" fill="#9fb0c2" opacity=".35"/>')
        g.append('<ellipse cx="40" cy="-70" rx="44" ry="24" fill="#b8c6d6" opacity=".28"/>')
    elif name == "box":
        g.append('<rect x="-34" y="-34" width="68" height="68" rx="6" fill="#b08a5f"/>')
        g.append('<path d="M-34 -10 h68 M0 -34 v68" stroke="#8f6f49" stroke-width="4"/>')
    elif name == "bag":
        g.append('<path d="M-30 10 q0 -44 30 -44 q30 0 30 44 z" fill="#2f6fed"/>')
        g.append('<path d="M-12 -34 q12 -12 24 0" stroke="#1b4a9c" stroke-width="5" fill="none"/>')
    elif name == "helmet":
        g.append('<path d="M-26 0 q0 -34 26 -34 q26 0 26 34 z" fill="#e8eef7"/>')
        g.append('<rect x="-30" y="-2" width="60" height="8" rx="4" fill="#c9d3e0"/>')
    elif name == "needle":
        g.append('<path d="M-40 0 l80 -16" stroke="#9aa6b5" stroke-width="4"/>')
        g.append('<rect x="-16" y="-12" width="26" height="10" rx="3" fill="#cfe2f7"/>')
    elif name == "pill":
        g.append('<rect x="-26" y="-30" width="52" height="60" rx="8" fill="#e2e9f3"/>')
        g.append('<rect x="-18" y="-20" width="36" height="14" rx="3" fill="#f4f8ff"/>')
        g.append('<circle cx="0" cy="12" r="10" fill="#c0392b" opacity=".75"/>')
    elif name == "dog":
        g.append('<path d="M-50 0 q0 -30 26 -34 l30 -6 q20 0 24 18 l6 22 z" fill="#6b5a4a"/>')
        g.append('<path d="M28 -30 q10 -14 16 0 l-4 14 z" fill="#57483b"/>')
        g.append('<circle cx="44" cy="-16" r="3" fill="#1b1b1b"/>')
    elif name == "smoke_low":
        g.append('<ellipse cx="0" cy="-14" rx="90" ry="26" fill="#9aa6b5" opacity=".35"/>')
    g.append("</g>")
    return "".join(g)


def _bg_wall(top="#eef3fb", bottom="#dde5f2", floor="#cfd8e6"):
    return (
        f'<rect width="{W}" height="{H}" fill="url(#wall)"/>'
        f'<rect y="500" width="{W}" height="{H - 500}" fill="url(#floor)"/>'
        f'<defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>'
        f'<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{floor}"/><stop offset="1" stop-color="#b9c5d6"/></linearGradient></defs>'
    )


def background(kind: str):
    g = []
    if kind == "street":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#dbe9fb"/><stop offset="1" stop-color="#eef3fa"/></linearGradient>'
            '<linearGradient id="asph" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#8d99a8"/><stop offset="1" stop-color="#6f7b8b"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<rect x="-40" y="150" width="420" height="240" rx="10" fill="#c9d6e6"/>'
            '<rect x="60" y="200" width="70" height="70" rx="6" fill="#eef4fc"/>'
            '<rect x="170" y="200" width="70" height="70" rx="6" fill="#eef4fc"/>'
            '<rect x="60" y="300" width="70" height="70" rx="6" fill="#eef4fc"/>'
            '<rect x="170" y="300" width="70" height="70" rx="6" fill="#eef4fc"/>'
            '<rect x="860" y="120" width="460" height="280" rx="12" fill="#c2d1e3"/>'
            '<rect x="900" y="170" width="90" height="80" rx="6" fill="#eaf1fa"/>'
            '<rect x="1020" y="170" width="90" height="80" rx="6" fill="#eaf1fa"/>'
            '<rect x="900" y="280" width="90" height="80" rx="6" fill="#eaf1fa"/>'
            '<rect x="1020" y="280" width="90" height="80" rx="6" fill="#eaf1fa"/>'
            '<rect y="440" width="1280" height="280" fill="url(#asph)"/>'
            '<rect y="566" width="1280" height="10" fill="#f2f5fa" opacity=".85"/>'
            '<rect x="80" y="572" width="120" height="8" rx="4" fill="#f2f5fa" opacity=".8"/>'
            '<rect x="360" y="572" width="120" height="8" rx="4" fill="#f2f5fa" opacity=".8"/>'
            '<rect x="640" y="572" width="120" height="8" rx="4" fill="#f2f5fa" opacity=".8"/>'
            '<rect x="920" y="572" width="120" height="8" rx="4" fill="#f2f5fa" opacity=".8"/>'
        )
    elif kind == "night":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#16233a"/><stop offset="1" stop-color="#26364f"/></linearGradient>'
            '<linearGradient id="asph" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#3a4658"/><stop offset="1" stop-color="#2b3545"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<rect x="820" y="90" width="460" height="330" rx="12" fill="#1d2b40"/>'
            '<rect x="860" y="140" width="90" height="80" rx="6" fill="#f4d58a" opacity=".55"/>'
            '<rect x="990" y="140" width="90" height="80" rx="6" fill="#f4d58a" opacity=".35"/>'
            '<rect x="860" y="260" width="90" height="80" rx="6" fill="#f4d58a" opacity=".3"/>'
            '<rect y="440" width="1280" height="280" fill="url(#asph)"/>'
            '<ellipse cx="300" cy="180" rx="220" ry="150" fill="#ffe9b0" opacity=".10"/>'
            '<rect x="240" y="200" width="12" height="240" fill="#3f4c60"/>'
            '<circle cx="246" cy="196" r="16" fill="#ffe1a0" opacity=".9"/>'
        )
    elif kind == "room":
        g.append(_bg_wall())
        g.append('<rect x="90" y="120" width="300" height="230" rx="10" fill="#cfe0f4"/>')
        g.append('<path d="M240 120 v230 M90 235 h300" stroke="#b3c7de" stroke-width="8"/>')
        g.append('<rect x="880" y="180" width="240" height="160" rx="10" fill="#e3ecf7"/>')
        g.append('<rect x="900" y="200" width="200" height="120" rx="6" fill="#cddcee"/>')
        g.append('<rect x="820" y="470" width="330" height="70" rx="16" fill="#a8b8cc"/>')
        g.append('<rect x="60" y="470" width="240" height="26" rx="8" fill="#b9c8db"/>')
    elif kind == "kitchen":
        g.append(_bg_wall(top="#f6f3ee", bottom="#e9e2d8", floor="#d8cfc2"))
        g.append('<rect x="60" y="150" width="420" height="60" rx="8" fill="#c9b79b"/>')
        g.append('<rect x="60" y="210" width="420" height="200" rx="6" fill="#d8c9b3"/>')
        g.append('<rect x="120" y="230" width="130" height="120" rx="8" fill="#b7a68c"/>')
        g.append('<circle cx="380" cy="290" r="46" fill="#8d99a8"/><circle cx="380" cy="290" r="34" fill="#6f7b8b"/>')
        g.append('<rect x="760" y="180" width="260" height="180" rx="10" fill="#e7eef8"/>')
        g.append('<rect x="780" y="200" width="220" height="140" rx="6" fill="#cfe0f4"/>')
    elif kind == "bathroom":
        g.append(_bg_wall(top="#eef6fb", bottom="#dbe9f3", floor="#c9d9e6"))
        g.append('<rect x="820" y="150" width="300" height="220" rx="14" fill="#e9f3fb" stroke="#bcd3e6" stroke-width="6"/>')
        g.append('<rect x="60" y="200" width="180" height="260" rx="10" fill="#dbe8f3"/>')
        g.append('<circle cx="150" cy="330" r="40" fill="#c3d9ea"/>')
    elif kind == "stairwell":
        g.append(_bg_wall(top="#e7eaf0", bottom="#d6dbe4", floor="#c3c9d4"))
        g.append('<rect x="80" y="120" width="420" height="380" fill="#cfd5df"/>')
        g.append('<rect x="120" y="160" width="150" height="300" fill="#b9c1cd"/>')
        g.append('<path d="M540 500 h300 v-40 h240 v40" stroke="#aab3c2" stroke-width="14" fill="none"/>')
        g.append('<rect x="900" y="160" width="200" height="120" rx="8" fill="#dfe5ee"/>')
    elif kind == "forest":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#e8f2fb"/><stop offset="1" stop-color="#eef6f1"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<path d="M0 470 q180 -60 360 -20 q220 50 460 10 q240 -40 460 10 v250 H0 z" fill="#cfdcc9"/>'
            '<g fill="#8fae94">'
            '<path d="M180 470 l-70 0 l70 -180 l70 180 z"/><path d="M1040 470 l-80 0 l80 -200 l80 200 z"/>'
            '<path d="M1180 470 l-60 0 l60 -150 l60 150 z"/></g>'
            '<rect x="172" y="460" width="16" height="70" fill="#7a6a52"/>'
            '<rect x="1032" y="450" width="16" height="80" fill="#7a6a52"/>'
        )
    elif kind == "water":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#dcecf9"/><stop offset="1" stop-color="#eef7fb"/></linearGradient>'
            '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#4f8fbf"/><stop offset="1" stop-color="#2f6f9e"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<circle cx="1050" cy="120" r="60" fill="#ffe6a8" opacity=".7"/>'
            '<rect y="300" width="1280" height="420" fill="url(#sea)"/>'
            '<path d="M0 340 q80 18 160 0 q80 -18 160 0 q80 18 160 0 q80 -18 160 0 q80 18 160 0 q80 -18 160 0 q80 18 160 0" stroke="#9cc7e4" stroke-width="6" fill="none" opacity=".7"/>'
            '<path d="M0 392 q80 16 160 0 q80 -16 160 0 q80 16 160 0 q80 -16 160 0 q80 16 160 0 q80 -16 160 0 q80 16 160 0" stroke="#9cc7e4" stroke-width="5" fill="none" opacity=".45"/>'
            '<path d="M-20 470 q160 -30 320 0 v250 H-20 z" fill="#e8dfc8"/>'
        )
    elif kind == "field":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#e9f1fb"/><stop offset="1" stop-color="#f4f8fc"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<rect y="430" width="1280" height="290" fill="#d6e2cd"/>'
            '<path d="M0 430 q200 30 420 6 q240 -26 480 6 q200 24 380 -4" stroke="#bccfb2" stroke-width="8" fill="none"/>'
        )
    elif kind == "shop":
        g.append(_bg_wall(top="#f2f5fa", bottom="#e4e9f2", floor="#cfd7e4"))
        g.append('<rect x="80" y="150" width="360" height="300" rx="10" fill="#dae3f0"/>')
        g.append('<rect x="110" y="190" width="300" height="14" rx="6" fill="#c2cde0"/>')
        g.append('<rect x="110" y="250" width="300" height="14" rx="6" fill="#c2cde0"/>')
        g.append('<rect x="110" y="310" width="300" height="14" rx="6" fill="#c2cde0"/>')
        g.append('<rect x="870" y="140" width="330" height="300" rx="10" fill="#e7edf7"/>')
        g.append('<rect x="900" y="176" width="270" height="120" rx="6" fill="#cdd8e8"/>')
    elif kind == "car":
        g.append(
            '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#d9e6f6"/><stop offset="1" stop-color="#edf3fa"/></linearGradient></defs>'
            f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
            '<rect y="470" width="1280" height="250" fill="#7f8b9b"/>'
            '<rect y="560" width="1280" height="10" fill="#f2f5fa" opacity=".8"/>'
            '<rect x="690" y="250" width="520" height="240" rx="40" fill="#dfe7f2"/>'
            '<path d="M760 250 q60 -70 150 -70 h130 q70 0 90 70 z" fill="#cdd8e8"/>'
        )
    elif kind == "gym":
        g.append(_bg_wall(top="#eef4fb", bottom="#dde6f2", floor="#c9d3e1"))
        g.append('<rect x="60" y="90" width="300" height="180" rx="10" fill="#dbe7f6"/>')
        g.append('<rect x="760" y="130" width="400" height="120" rx="10" fill="#eef3fa"/>')
        g.append('<rect x="760" y="270" width="400" height="120" rx="10" fill="#eef3fa"/>')
    else:
        g.append(_bg_wall())
    return "".join(g)


def badge(ok: bool):
    color = GREEN if ok else RED
    mark = (
        '<path d="M-14 2 l9 10 l20 -22" stroke="#fff" stroke-width="7" fill="none" '
        'stroke-linecap="round" stroke-linejoin="round"/>'
        if ok
        else '<path d="M-12 -12 l24 24 M12 -12 l-24 24" stroke="#fff" stroke-width="7" stroke-linecap="round"/>'
    )
    return (
        f'<g transform="translate(1172 92)">'
        f'<circle r="52" fill="{color}" opacity=".14"/><circle r="38" fill="{color}"/>{mark}</g>'
    )


def make(spec: dict) -> str:
    bg = background(spec.get("bg", "room"))
    parts = [bg]
    for it in spec.get("items", []):
        parts.append(prop(it[0], it[1], it[2], it[3] if len(it) > 3 else 1.0))
    for a in spec.get("actors", []):
        pose, x, y = a[0], a[1], a[2]
        s = a[3] if len(a) > 3 else 1.0
        kind = a[4] if len(a) > 4 else "civil"
        flip = a[5] if len(a) > 5 else False
        parts.append(person(pose, x, y, s, kind, flip))
    if "verdict" in spec:
        parts.append(badge(bool(spec["verdict"])))
    label = spec.get("label")
    if label:
        parts.append(f'<title>{esc(label)}</title>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
        f'role="img" aria-label="{esc(spec.get("alt", "Учебная ситуация"))}">'
        + "".join(parts)
        + "</svg>"
    )
