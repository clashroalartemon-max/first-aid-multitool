# Генератор иллюстраций для сценариев (плоский вектор, 1280x720).
# Запуск: python tools/make-scenario-art.py

from pathlib import Path
import random

OUT = Path(__file__).resolve().parent.parent / "scenarios" / "media"

W, H = 1280, 720


def head(cx, cy, r, fill):
    return f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="{r:.0f}" fill="{fill}"/>'


def standing(x, y, h, fill, lean=0):
    hd = h * 0.13
    return (
        f'<g fill="{fill}" transform="rotate({lean} {x} {y})">'
        f'{head(x, y - h + hd, hd, fill)}'
        f'<rect x="{x - h*0.11:.0f}" y="{y - h + hd*2:.0f}" width="{h*0.22:.0f}" height="{h*0.42:.0f}" rx="{h*0.07:.0f}"/>'
        f'<rect x="{x - h*0.11:.0f}" y="{y - h*0.48:.0f}" width="{h*0.09:.0f}" height="{h*0.48:.0f}" rx="{h*0.045:.0f}"/>'
        f'<rect x="{x + h*0.02:.0f}" y="{y - h*0.48:.0f}" width="{h*0.09:.0f}" height="{h*0.48:.0f}" rx="{h*0.045:.0f}"/>'
        f'<rect x="{x - h*0.24:.0f}" y="{y - h*0.78:.0f}" width="{h*0.14:.0f}" height="{h*0.36:.0f}" rx="{h*0.06:.0f}" transform="rotate(14 {x} {y - h*0.78:.0f})"/>'
        f'</g>'
    )


def lying(x, y, w, fill, angle=0):
    """Лежащий человек: центр на (x, y), длина w."""
    hd = w * 0.055
    return (
        f'<g fill="{fill}" transform="rotate({angle} {x} {y})">'
        f'{head(x + w * 0.38, y - w * 0.03, hd, fill)}'
        f'<rect x="{x - w*0.30:.0f}" y="{y - w*0.11:.0f}" width="{w*0.66:.0f}" height="{w*0.11:.0f}" rx="{w*0.055:.0f}"/>'
        f'<rect x="{x - w*0.48:.0f}" y="{y - w*0.09:.0f}" width="{w*0.22:.0f}" height="{w*0.075:.0f}" rx="{w*0.035:.0f}"/>'
        f'<rect x="{x + w*0.30:.0f}" y="{y - w*0.10:.0f}" width="{w*0.20:.0f}" height="{w*0.07:.0f}" rx="{w*0.03:.0f}"/>'
        f'</g>'
    )


def sitting(x, y, h, fill):
    hd = h * 0.17
    return (
        f'<g fill="{fill}">'
        f'{head(x, y - h + hd, hd, fill)}'
        f'<rect x="{x - h*0.14:.0f}" y="{y - h + hd*1.9:.0f}" width="{h*0.28:.0f}" height="{h*0.55:.0f}" rx="{h*0.09:.0f}"/>'
        f'<rect x="{x - h*0.14:.0f}" y="{y - h*0.30:.0f}" width="{h*0.56:.0f}" height="{h*0.12:.0f}" rx="{h*0.05:.0f}"/>'
        f'<rect x="{x + h*0.34:.0f}" y="{y - h*0.30:.0f}" width="{h*0.10:.0f}" height="{h*0.30:.0f}" rx="{h*0.05:.0f}"/>'
        f'<rect x="{x - h*0.24:.0f}" y="{y - h*0.62:.0f}" width="{h*0.12:.0f}" height="{h*0.34:.0f}" rx="{h*0.05:.0f}" transform="rotate(22 {x} {y - h*0.62:.0f})"/>'
        f'</g>'
    )


def defs(sky_from, sky_to, glow="#ffffff"):
    return (
        "<defs>"
        f'<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{sky_from}"/><stop offset="1" stop-color="{sky_to}"/>'
        "</linearGradient>"
        '<radialGradient id="vig" cx="50%" cy="46%" r="70%">'
        '<stop offset="58%" stop-color="#000" stop-opacity="0"/>'
        '<stop offset="100%" stop-color="#000" stop-opacity="0.42"/>'
        "</radialGradient>"
        '<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#ffffff" stop-opacity="0.07"/>'
        '<stop offset="1" stop-color="#000000" stop-opacity="0.22"/>'
        "</linearGradient>"
        "</defs>"
    )


def frame(inner, sky_from="#22303f", sky_to="#3b4a5c", label=""):
    aria = f' aria-label="{label}"' if label else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img"{aria}>'
        + defs(sky_from, sky_to)
        + f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
        + inner
        + f'<rect width="{W}" height="{H}" fill="url(#vig)"/>'
        + "</svg>"
    )


# ---------- Подъезд ----------

def corridor(blood=1, pose="sitting", guard=False, medkit=False, lamp=False):
    p = []
    p.append('<rect y="0" width="1280" height="480" fill="#39424d"/>')
    # плитка стен
    for x in range(0, 1280, 80):
        p.append(f'<rect x="{x}" y="0" width="2" height="480" fill="#424c58" opacity="0.5"/>')
    for y in range(40, 480, 80):
        p.append(f'<rect x="0" y="{y}" width="1280" height="2" fill="#424c58" opacity="0.5"/>')
    # двери
    for x in (60, 330, 980):
        p.append(f'<rect x="{x}" y="120" width="210" height="360" rx="6" fill="#2e3641"/>')
        p.append(f'<rect x="{x+16}" y="142" width="178" height="150" rx="4" fill="#3b4552"/>')
        p.append(f'<circle cx="{x+172}" cy="372" r="8" fill="#aeb9c7"/>')
    # перила
    p.append('<rect x="620" y="150" width="330" height="12" rx="6" fill="#596574"/>')
    for x in range(640, 960, 64):
        p.append(f'<rect x="{x}" y="158" width="7" height="322" fill="#4b5765"/>')
    # пол
    p.append('<rect y="480" width="1280" height="240" fill="#2b333d"/>')
    p.append('<rect y="480" width="1280" height="12" fill="#4c5866"/>')
    # свет от лампы
    if lamp:
        p.append('<path d="M640 0 L900 0 L1080 720 L460 720 Z" fill="#dbe7f5" opacity="0.05"/>')

    if pose == "sitting":
        p.append(sitting(430, 500, 300, "#12181f"))
    elif pose == "lying":
        p.append(lying(430, 560, 420, "#12181f", angle=-4))

    if guard:
        p.append(standing(200, 500, 380, "#1a222c", lean=-3))
    if medkit:
        p.append('<rect x="600" y="470" width="96" height="40" rx="7" fill="#b7372c"/>')
        p.append('<rect x="634" y="484" width="28" height="9" rx="2" fill="#fff"/>')
        p.append('<rect x="644" y="474" width="9" height="29" rx="2" fill="#fff"/>')
    if blood:
        p.append(f'<ellipse cx="470" cy="600" rx="{70*blood:.0f}" ry="{18*blood:.0f}" fill="#6d1a16"/>')
        p.append(f'<ellipse cx="505" cy="586" rx="{30*blood:.0f}" ry="{9*blood:.0f}" fill="#8f231d"/>')
    return "".join(p)


# ---------- Квартира ----------

def kitchen(smoke=2, pose="lying", window_open=False, stove=True):
    p = []
    p.append('<rect y="0" width="1280" height="500" fill="#3b4553"/>')
    p.append('<rect y="500" width="1280" height="220" fill="#2f3742"/>')
    # плитка
    for x in range(0, 1280, 96):
        p.append(f'<rect x="{x}" y="0" width="2" height="500" fill="#45505e" opacity="0.5"/>')
    # окно
    p.append('<rect x="820" y="110" width="360" height="270" rx="10" fill="#22303f"/>')
    if window_open:
        p.append('<rect x="828" y="118" width="166" height="254" fill="#8ea6c0" opacity="0.45"/>')
        p.append('<rect x="1006" y="118" width="166" height="254" fill="#7d94ad" opacity="0.32"/>')
        p.append('<path d="M828 372 L1172 118 L1172 372 Z" fill="#cfe0f2" opacity="0.07"/>')
    else:
        p.append('<rect x="828" y="118" width="344" height="254" fill="#4b5a6b" opacity="0.55"/>')
    # гарнитур
    p.append('<rect x="40" y="300" width="560" height="200" fill="#2a3340"/>')
    p.append('<rect x="40" y="300" width="560" height="16" fill="#4d5966"/>')
    for x in (80, 240, 400):
        p.append(f'<rect x="{x}" y="336" width="130" height="140" rx="5" fill="#333d4b"/>')
        p.append(f'<rect x="{x+56}" y="350" width="18" height="6" rx="3" fill="#59667a"/>')
    # плита
    p.append('<rect x="640" y="330" width="170" height="170" rx="8" fill="#242d39"/>')
    for dx, dy in ((45, 34), (110, 34), (45, 104), (110, 104)):
        p.append(f'<circle cx="{640+dx}" cy="{330+dy}" r="18" fill="#3f4b59"/>')
    if stove:
        p.append('<circle cx="685" cy="364" r="13" fill="#c1622f"/>')
        p.append('<circle cx="685" cy="364" r="20" fill="#c1622f" opacity="0.25"/>')
    if smoke:
        for i in range(smoke):
            p.append(f'<ellipse cx="{720 + i*30}" cy="{290 - i*26}" rx="{80+i*12}" ry="{44+i*8}" fill="#c8d0d9" opacity="{0.14 - i*0.02:.2f}"/>')
    if pose == "lying":
        p.append(lying(470, 570, 430, "#111820", angle=-2))
    return "".join(p)


# ---------- Торговый центр ----------

def mall(crowd=2, pose="lying"):
    p = []
    p.append('<rect y="0" width="1280" height="500" fill="#3a4552"/>')
    p.append('<rect y="500" width="1280" height="220" fill="#2d3742"/>')
    for x in range(0, 1280, 128):
        p.append(f'<rect x="{x}" y="500" width="2" height="220" fill="#38424f" opacity="0.8"/>')
    for y in range(520, 720, 64):
        p.append(f'<rect x="0" y="{y}" width="1280" height="2" fill="#38424f" opacity="0.8"/>')
    # колонны
    for x in (110, 520):
        p.append(f'<rect x="{x}" y="70" width="52" height="430" fill="#4a5665"/>')
        p.append(f'<rect x="{x-12}" y="58" width="76" height="18" rx="4" fill="#566374"/>')
    # эскалатор
    p.append('<path d="M760 500 L1120 180 L1190 226 L826 546 Z" fill="#333e4b"/>')
    p.append('<path d="M792 500 L1132 200 L1162 220 L820 520 Z" fill="#46525f"/>')
    for i in range(10):
        p.append(f'<rect x="{836 + i*32}" y="{228 + i*27}" width="76" height="7" rx="3" fill="#5d6a78"/>')
    # витрины
    for x in (190, 640):
        p.append(f'<rect x="{x}" y="140" width="290" height="210" rx="10" fill="#2b3542"/>')
        p.append(f'<rect x="{x+16}" y="156" width="258" height="160" rx="6" fill="#556372" opacity="0.5"/>')
    # люди
    for i in range(crowd):
        p.append(standing(760 + i * 90, 500, 330 + (i % 2) * 14, "#1a222c"))
    if pose == "lying":
        p.append(lying(440, 570, 440, "#111820", angle=-3))
    return "".join(p)


# ---------- Пруд ----------

def pond(pose="lying", rescuers=2, cold=True):
    p = []
    # небо
    p.append('<rect width="1280" height="360" fill="#243447"/>')
    p.append('<circle cx="1050" cy="120" r="54" fill="#dfe7f2" opacity="0.18"/>')
    # дальний берег и лес
    p.append('<path d="M0 340 Q200 300 420 330 T860 320 T1280 340 L1280 420 L0 420 Z" fill="#1d2a38"/>')
    for x in range(20, 1260, 70):
        h = 40 + (x % 5) * 12
        p.append(f'<path d="M{x} 340 l22 -{h} l22 {h} z" fill="#182330"/>')
    # вода
    p.append('<rect y="400" width="1280" height="320" fill="#274257"/>')
    for i in range(7):
        y = 420 + i * 42
        p.append(f'<path d="M0 {y} Q320 {y-12} 640 {y} T1280 {y}" stroke="#3d5d78" stroke-width="6" fill="none" opacity="0.45"/>')
    # берег
    p.append('<path d="M0 560 Q300 520 600 610 L600 720 L0 720 Z" fill="#3a4150"/>')
    p.append('<path d="M0 584 Q280 548 540 636 L540 720 L0 720 Z" fill="#474f5e"/>')
    if cold:
        for x in range(40, 560, 46):
            p.append(f'<rect x="{x}" y="{500 + (x % 50)}" width="5" height="130" rx="2" fill="#4a5a58"/>')

    if pose == "lying":
        p.append(lying(620, 668, 400, "#12181f", angle=2))
    for i in range(rescuers):
        p.append(standing(150 + i * 92, 668, 250, "#1a222c", lean=8))
    return "".join(p)


# ---------- Зима ----------

def winter(pose="sitting", bench=True, medkit=False, flakes=80):
    p = []
    p.append('<rect width="1280" height="720" fill="#26313d"/>')
    # дома
    for x, h in ((60, 250), (250, 300), (440, 220), (1180, 260)):
        p.append(f'<rect x="{x}" y="{470 - h}" width="{150}" height="{h}" fill="#1e2a37"/>')
        for wy in range(470 - h + 30, 460, 60):
            for wx in range(x + 22, x + 130, 44):
                p.append(f'<rect x="{wx}" y="{wy}" width="22" height="26" fill="#e9d9a0" opacity="0.28"/>')
    # снег
    p.append('<rect y="470" width="1280" height="250" fill="#c9d4e0" opacity="0.20"/>')
    p.append('<path d="M0 520 Q320 486 640 520 T1280 520 L1280 720 L0 720 Z" fill="#e7eef6" opacity="0.18"/>')
    p.append('<ellipse cx="240" cy="640" rx="260" ry="60" fill="#e7eef6" opacity="0.16"/>')
    # фонарь
    p.append('<rect x="1086" y="150" width="14" height="360" rx="4" fill="#4a5563"/>')
    p.append('<circle cx="1093" cy="140" r="30" fill="#f0e2ab" opacity="0.45"/>')
    p.append('<path d="M1093 140 L960 720 L1230 720 Z" fill="#f0e2ab" opacity="0.06"/>')
    if bench:
        p.append('<rect x="360" y="478" width="350" height="20" rx="7" fill="#4b5664"/>')
        p.append('<rect x="360" y="522" width="350" height="18" rx="7" fill="#3f4a58"/>')
        p.append('<rect x="382" y="498" width="16" height="76" fill="#3f4a58"/>')
        p.append('<rect x="672" y="498" width="16" height="76" fill="#3f4a58"/>')

    if pose == "sitting":
        p.append(sitting(520, 478, 290, "#12181f"))
    else:
        p.append(lying(560, 620, 430, "#12181f", angle=-2))
    if medkit:
        p.append('<rect x="700" y="560" width="96" height="40" rx="7" fill="#b7372c"/>')
        p.append('<rect x="734" y="574" width="28" height="9" rx="2" fill="#fff"/>')
        p.append('<rect x="744" y="564" width="9" height="29" rx="2" fill="#fff"/>')

    random.seed(11)
    for _ in range(flakes):
        x = random.randint(10, 1270)
        y = random.randint(10, 710)
        r = random.choice((2, 2, 3, 4))
        p.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#eef4fa" opacity="0.6"/>')
    return "".join(p)


SCENES = {
    "knife-1.svg": frame(corridor(blood=1, pose="sitting", guard=True, medkit=True), "#232c37", "#39434f", "Подъезд: пострадавший у стены, напарник оцепляет"),
    "knife-2a.svg": frame(corridor(blood=1.3, pose="sitting"), "#232c37", "#39434f", "Пострадавший сидит у стены"),
    "knife-2b.svg": frame(corridor(blood=1.8, pose="sitting", medkit=True), "#232c37", "#39434f", "Кровотечение продолжается"),
    "knife-3b.svg": frame(corridor(blood=2.2, pose="lying", medkit=True, lamp=True), "#232c37", "#39434f", "Пострадавший лежит"),
    "gas-1.svg": frame(kitchen(smoke=3), "#2a333f", "#46505d", "Квартира: дым, работает плита"),
    "gas-2a.svg": frame(kitchen(smoke=4, pose="lying"), "#2a333f", "#46505d", "Задымленная квартира, человек на полу"),
    "gas-2b.svg": frame(kitchen(smoke=1, pose="lying", window_open=True), "#2a333f", "#46505d", "Окно открыто, пострадавший на полу"),
    "gas-3a.svg": frame(kitchen(smoke=1, pose="lying", window_open=True), "#2a333f", "#46505d", "Пострадавший без сознания"),
    "gas-3b.svg": frame(kitchen(smoke=0, pose="lying", window_open=True), "#2a333f", "#46505d", "Дым рассеялся"),
    "seizure-1.svg": frame(mall(crowd=3), "#2b3541", "#45505e", "Торговый центр, человек на полу"),
    "seizure-2a.svg": frame(mall(crowd=2), "#2b3541", "#45505e", "Люди рядом с пострадавшим"),
    "seizure-2b.svg": frame(mall(crowd=1), "#2b3541", "#45505e", "После приступа"),
    "seizure-3a.svg": frame(mall(crowd=1), "#2b3541", "#45505e", "Затрудненное дыхание"),
    "seizure-3b.svg": frame(mall(crowd=2), "#2b3541", "#45505e", "Повторный приступ"),
    "water-1.svg": frame(pond(rescuers=2), "#1e2a38", "#334a5e", "Берег пруда, пострадавший на берегу"),
    "water-2b.svg": frame(pond(rescuers=1), "#1e2a38", "#334a5e", "Реанимация на берегу"),
    "water-3a.svg": frame(pond(rescuers=1), "#1e2a38", "#334a5e", "Дыхательные пути заполнены"),
    "water-3b.svg": frame(pond(rescuers=1), "#1e2a38", "#334a5e", "Дыхание восстановилось"),
    "cold-1.svg": frame(winter(pose="sitting"), "#1f2833", "#4a5563", "Зимняя остановка, человек на скамейке"),
    "cold-2a.svg": frame(winter(pose="sitting"), "#1f2833", "#4a5563", "Отморожение кистей"),
    "cold-2b.svg": frame(winter(pose="lying"), "#1f2833", "#4a5563", "Человек без сознания на снегу"),
    "cold-3a.svg": frame(winter(pose="lying"), "#1f2833", "#4a5563", "Затрудненное дыхание"),
    "cold-3b.svg": frame(winter(pose="lying", medkit=True), "#1f2833", "#4a5563", "Термоизоляция и помощь"),
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, svg in SCENES.items():
        (OUT / name).write_text('<?xml version="1.0" encoding="UTF-8"?>\n' + svg + "\n", encoding="utf-8")
    print("готово:", len(SCENES), "файлов в", OUT)
