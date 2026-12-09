"""Фигуры людей: скелет из суставов и капсулы вместо отдельных деталей.

Точки задаются в системе, где 0 — уровень стоп, отрицательный Y — вверх.
Взрослый персонаж занимает около 300 единиц роста.
"""

from __future__ import annotations

SKIN = "#e7b48f"
HAIR = "#2b2f38"
UNI = "#1b3f6e"
UNI_D = "#132f55"
VEST = "#0b1a2f"
REFLECT = "#dbe6f7"
MEDIC = "#eef3fa"
MEDIC_D = "#c9d5e6"
CIV = "#7c8ba1"
CIV_D = "#5e6d84"
CIV_WARM = "#a8877c"
CIV_WARM_D = "#8a6b62"
BOOTS = "#1b2431"
DARK_BG = "#0f172a"


def _clothes(kind):
    if kind == "police":
        return UNI, UNI_D, BOOTS
    if kind == "medic":
        return MEDIC, MEDIC_D, "#2c3a52"
    if kind == "civ2":
        return CIV_WARM, CIV_WARM_D, "#33383f"
    return CIV, CIV_D, "#33383f"


def _cap(p, q, w, color, op=1.0):
    (x1, y1), (x2, y2) = p, q
    op_attr = f' opacity="{op}"' if op != 1.0 else ""
    return (
        f'<path d="M{x1:.1f} {y1:.1f} L{x2:.1f} {y2:.1f}" stroke="{color}" stroke-width="{w}" '
        f'stroke-linecap="round" fill="none"{op_attr}/>'
    )


def _caps(points, w, color):
    """Капсула по цепочке точек — конечности и корпус без разрывов."""
    d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in points)
    return (
        f'<path d="{d}" stroke="{color}" stroke-width="{w}" stroke-linecap="round" '
        f'stroke-linejoin="round" fill="none"/>'
    )


POSES = {
    # у каждой позы: neck, hip, плечи/колени/стопы/локти/кисти, наклон головы
    "stand": dict(
        neck=(0, -238), hip=(0, -140),
        knee_l=(-19, -74), ankle_l=(-21, -2), knee_r=(19, -74), ankle_r=(22, -2),
        elbow_l=(-37, -192), hand_l=(-40, -140), elbow_r=(37, -192), hand_r=(41, -140),
        tilt=0,
    ),
    "walk": dict(
        neck=(4, -236), hip=(0, -138),
        knee_l=(-30, -74), ankle_l=(-48, -4), knee_r=(26, -72), ankle_r=(40, -2),
        elbow_l=(-36, -188), hand_l=(-52, -140), elbow_r=(40, -190), hand_r=(30, -146),
        tilt=3,
    ),
    "run": dict(
        neck=(14, -232), hip=(2, -136),
        knee_l=(-40, -80), ankle_l=(-62, -22), knee_r=(40, -70), ankle_r=(58, -6),
        elbow_l=(-24, -196), hand_l=(-10, -232), elbow_r=(52, -186), hand_r=(72, -212),
        tilt=10,
    ),
    "lie": dict(
        neck=(-104, -34), hip=(26, -28),
        knee_l=(86, -34), ankle_l=(150, -26), knee_r=(84, -18), ankle_r=(146, -14),
        elbow_l=(-64, -62), hand_l=(-30, -84), elbow_r=(-52, -6), hand_r=(-16, -4),
        tilt=-84,
    ),
    "side": dict(
        neck=(-62, -62), hip=(38, -34),
        knee_l=(76, -54), ankle_l=(40, -96), knee_r=(70, -28), ankle_r=(34, -72),
        elbow_l=(-78, -46), hand_l=(-46, -18), elbow_r=(-40, -74), hand_r=(-14, -52),
        tilt=-52,
    ),
    "sit": dict(
        neck=(10, -176), hip=(6, -74),
        knee_l=(62, -78), ankle_l=(52, -8), knee_r=(56, -72), ankle_r=(46, -6),
        elbow_l=(-26, -146), hand_l=(-6, -104), elbow_r=(48, -150), hand_r=(60, -110),
        tilt=4,
    ),
    "kneel": dict(
        neck=(-6, -196), hip=(4, -104),
        knee_l=(44, -78), ankle_l=(8, -12), knee_r=(38, -70), ankle_r=(2, -8),
        elbow_l=(-30, -172), hand_l=(-16, -118), elbow_r=(30, -172), hand_r=(44, -122),
        tilt=-4,
    ),
    "cpr": dict(
        neck=(-18, -186), hip=(26, -96),
        knee_l=(66, -70), ankle_l=(28, -8), knee_r=(60, -62), ankle_r=(22, -6),
        elbow_l=(-44, -140), hand_l=(-58, -56), elbow_r=(-4, -132), hand_r=(-25, -54),
        tilt=-14,
    ),
    "choke": dict(
        neck=(0, -238), hip=(0, -140),
        knee_l=(-18, -74), ankle_l=(-20, -2), knee_r=(18, -74), ankle_r=(20, -2),
        elbow_l=(-20, -206), hand_l=(-9, -252), elbow_r=(20, -206), hand_r=(9, -252),
        tilt=-6,
    ),
    "reach": dict(
        neck=(2, -236), hip=(0, -138),
        knee_l=(-20, -74), ankle_l=(-22, -2), knee_r=(20, -74), ankle_r=(20, -2),
        elbow_l=(-38, -196), hand_l=(-40, -142), elbow_r=(46, -204), hand_r=(84, -232),
        tilt=6,
    ),
    "point": dict(
        neck=(0, -238), hip=(0, -140),
        knee_l=(-18, -74), ankle_l=(-20, -2), knee_r=(18, -74), ankle_r=(20, -2),
        elbow_l=(-28, -200), hand_l=(-12, -168), elbow_r=(46, -206), hand_r=(92, -222),
        tilt=0,
    ),
}

CHILD_SCALE = 0.68


def person(pose, x, y, s=1.0, kind="civil", flip=False):
    """Силуэтная фигура без лица: цвет корпуса задаёт роль."""
    base = POSES.get(pose, POSES["stand"])
    body, body_d, boots = _clothes(kind)
    scale = s * (CHILD_SCALE if kind == "child" else 1.0)
    parts = [f'<g transform="translate({x} {y}) scale({-scale if flip else scale} {scale})">']

    neck = base["neck"]
    hip = base["hip"]
    shoulder = (neck[0], neck[1] + 22)
    head_x, head_y = neck[0], neck[1] - 44
    r = 23

    parts.append(
        f'<ellipse cx="{(neck[0] + hip[0]) / 2 + 8:.0f}" cy="2" rx="70" ry="12" '
        f'fill="{DARK_BG}" opacity=".13"/>'
    )

    for side in ("l", "r"):
        knee = base[f"knee_{side}"]
        ankle = base[f"ankle_{side}"]
        parts.append(_caps([hip, knee, ankle], 26, body_d))
        parts.append(_cap(ankle, (ankle[0] + 15, ankle[1] - 2), 24, boots))

    parts.append(_cap((neck[0], neck[1] + 2), (head_x, head_y + 10), 15, body_d))
    parts.append(_caps([shoulder, hip], 70, body))

    for side in ("l", "r"):
        elbow = base[f"elbow_{side}"]
        hand = base[f"hand_{side}"]
        parts.append(_caps([shoulder, elbow, hand], 21, body if side == "l" else body_d))

    if kind == "police":
        mid = ((shoulder[0] + hip[0]) / 2, (shoulder[1] + hip[1]) / 2)
        upper = (shoulder[0] + (mid[0] - shoulder[0]) * 0.55, shoulder[1] + (mid[1] - shoulder[1]) * 0.55)
        parts.append(_caps([shoulder, upper], 60, VEST))
        parts.append(_cap((shoulder[0] - 20, shoulder[1] + 18), (upper[0] - 20, upper[1] + 8), 4.5, REFLECT, 0.95))
        parts.append(_cap((shoulder[0] + 4, shoulder[1] + 18), (upper[0] + 4, upper[1] + 8), 4.5, REFLECT, 0.6))
    elif kind == "medic":
        mid = ((shoulder[0] + hip[0]) / 2, (shoulder[1] + hip[1]) / 2)
        parts.append(_cap((mid[0] - 8, mid[1] - 5), (mid[0] + 8, mid[1] - 5), 5.5, "#2f6fed"))
        parts.append(_cap((mid[0], mid[1] - 13), (mid[0], mid[1] + 3), 5.5, "#2f6fed"))

    parts.append(f'<circle cx="{head_x}" cy="{head_y}" r="{r}" fill="{body}"/>')

    parts.append("</g>")
    return "".join(parts)
