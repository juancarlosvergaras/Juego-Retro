"""Piezas de Nueva York (misión 08) hechas a partir del reparto y del decorado que ya existen.

    python assets/sprites/build-nueva-york.py

  tropa-marcha-nueva-york.webp   ocho pasos (columnas) de 192×128 para cuatro figuras (filas):
                                 agente de gorra, agente de escudo, soldado de asalto y granadero.
                                 El cuerpo no se redibuja: solo se articulan sus propias piernas
  comandante-rendido-2.webp      el Comandante de rodillas, desarmado y ya con las esposas
  patrulla-marcha-4.webp         la patrulla de nueva-york-trafico-v1 con las ruedas girando

El metro elevado, el pilono y los letreros salen de build-estructuras.py.
"""
from pathlib import Path
import math

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
INK = (13, 11, 16, 255)


def hard(image):
    """Alfa de todo o nada: el arte del juego no lleva bordes suaves."""
    a = np.asarray(image.convert('RGBA')).copy()
    on = a[..., 3] >= 128
    a[..., 3] = np.where(on, 255, 0)
    a[~on] = 0
    return a


def polygon(shape, points):
    mask = Image.new('1', (shape[1], shape[0]))
    ImageDraw.Draw(mask).polygon(points, fill=1)
    return np.asarray(mask)


# ── Marcha: huesos sobre la pierna adelantada de cada figura ──
CELL = (192, 128)
STEPS = 8
SOLE = 126
OY, OX = np.mgrid[:CELL[1], :CELL[0]].astype(float)
COP = dict(leg=dict(at=(0, 0), hip=(212, 182), knee=(212, 216), ankle=(212, 240), sole=257,
                    area=[(198, 176), (231, 172), (234, 222), (241, 231), (251, 238), (251, 258), (190, 258), (190, 230), (198, 224)]))
RIGS = [
    dict(COP, torso=(0, 0), hip=(200, 184), stride=52, lift=15, lean=0,
         keep=[[(0, 0), (383, 0), (383, 190), (197, 190), (197, 198), (0, 198)],
               [(150, 165), (199, 165), (199, 230), (177, 230), (176, 207), (150, 202)],
               [(224, 160), (254, 160), (254, 200), (224, 200)]]),
    dict(COP, torso=(0, 262), hip=(200, 184), stride=52, lift=15, lean=0,
         keep=[[(0, 0), (383, 0), (383, 190), (197, 190), (197, 198), (0, 198)],
               [(150, 165), (201, 165), (201, 222), (182, 222), (176, 207), (150, 202)],
               [(233, 0), (383, 0), (383, 250), (233, 250)]]),
    dict(torso=(0, 512), hip=(170, 166), stride=78, lift=26, lean=3,
         leg=dict(at=(768, 512), hip=(168, 170), knee=(186, 212), ankle=(187, 235), sole=252,
                  area=[(146, 172), (186, 166), (200, 186), (203, 216), (206, 224), (224, 230), (224, 254), (164, 254), (166, 218), (156, 202), (146, 192)]),
         keep=[[(0, 0), (383, 0), (383, 158), (0, 158)],
               [(130, 120), (200, 120), (200, 168), (150, 172), (130, 160)],
               [(186, 120), (298, 120), (298, 194), (272, 194), (226, 180), (206, 172), (186, 168)]]),
    dict(torso=(0, 746), hip=(202, 188), stride=50, lift=14, lean=0,
         leg=dict(at=(0, 746), hip=(216, 188), knee=(218, 220), ankle=(218, 242), sole=257,
                  area=[(198, 186), (238, 182), (242, 228), (250, 236), (254, 246), (254, 258), (200, 258), (201, 222), (199, 208)]),
         keep=[[(0, 0), (383, 0), (383, 194), (196, 194), (196, 202), (0, 202)],
               [(150, 170), (197, 170), (197, 212), (155, 212)],
               [(230, 150), (260, 150), (260, 202), (230, 202)]]),
]


def bone(a, b, c, d, x, y):
    """Coordenadas de la fuente (hueso a→b) para cada punto del hueso ya movido c→d."""
    a, b, c, d = (np.array(v, float) for v in (a, b, c, d))
    s, m = b - a, d - c
    dx, dy = x - c[0], y - c[1]
    u = (dx * m[0] + dy * m[1]) / np.dot(m, m)
    v = (dy * m[0] - dx * m[1]) / (np.linalg.norm(m) * np.linalg.norm(s))
    return a[0] + u * s[0] - v * s[1], a[1] + u * s[1] + v * s[0]


def pick(layer, x, y):
    h, w = layer.shape[:2]
    ix, iy = np.round(x).astype(int), np.round(y).astype(int)
    ok = (ix >= 0) & (ix < w) & (iy >= 0) & (iy < h)
    out = np.zeros(x.shape + (4,), 'uint8')
    out[ok] = layer[iy[ok], ix[ok]]
    return out


def over(base, top):
    on = top[..., 3] > 0
    base[on] = top[on]


def rim(layer):
    """Contorno de un píxel, para que la pierna no pierda el suyo al separarse del cuerpo."""
    on = layer[..., 3] > 0
    grown = on.copy()
    grown[1:] |= on[:-1]
    grown[:-1] |= on[1:]
    grown[:, 1:] |= on[:, :-1]
    grown[:, :-1] |= on[:, 1:]
    layer[grown & ~on] = INK


def march(sheet, rig):
    lx, ly = rig['leg']['at']
    tx, ty = rig['torso']
    leg = hard(sheet.crop((lx, ly, lx + 384, ly + 262)))
    leg[~polygon(leg.shape, rig['leg']['area'])] = 0
    body = hard(sheet.crop((tx, ty, tx + 384, ty + 262)))
    keep = np.zeros(body.shape[:2], bool)
    for points in rig['keep']:
        keep |= polygon(body.shape, points)
    # La fila de arriba asoma por el borde de la celda: esos píxeles son de otra figura.
    if ty:
        keep[:24] = False
    body[~keep] = 0
    src = rig['leg']
    hip0, knee0, ankle0 = (np.array(src[k], float) for k in ('hip', 'knee', 'ankle'))
    thigh, shin = np.linalg.norm(knee0 - hip0), np.linalg.norm(ankle0 - knee0)
    drop = src['sole'] - ankle0[1]
    # De píxel de la celda a píxel de la hoja: la hoja está al doble.
    sx, sy = (OX - 96) * 2 + 192, (OY - SOLE) * 2 + src['sole']
    yy = np.mgrid[:leg.shape[0], :leg.shape[1]][0]
    parts = [np.where((yy <= knee0[1] + 5)[..., None], leg, 0), np.where((yy >= knee0[1] - 3)[..., None], leg, 0)]
    frames, soles = [], []
    for f in range(STEPS):
        t = f / STEPS
        bob = -2.4 * abs(math.sin(2 * math.pi * t)) * (1 + rig['lean'] * .25)
        frame = np.zeros((CELL[1], CELL[0], 4), 'uint8')
        for far in (1, 0):
            u = (t + far * .5) % 1
            if u < .5:
                x, lift = rig['stride'] * (.5 - 2 * u), 0
            else:
                v = 2 * u - 1
                x, lift = rig['stride'] * (-.5 + v * v * (3 - 2 * v)), rig['lift'] * math.sin(math.pi * v)
            hip = np.array([rig['hip'][0] + (6 if far else -2), rig['hip'][1] + bob])
            foot = np.array([rig['hip'][0] + 4 + x, src['sole'] - drop - lift])
            d = foot - hip
            long = min(np.linalg.norm(d), thigh + shin - .5)
            d = d / np.linalg.norm(d) * long
            along = (thigh ** 2 - shin ** 2 + long ** 2) / (2 * long)
            bend = math.sqrt(max(0, thigh ** 2 - along ** 2))
            knee = hip + (along * d + bend * np.array([d[1], -d[0]])) / long
            foot = hip + d
            layer = np.zeros_like(frame)
            over(layer, pick(parts[0], *bone(hip0, knee0, hip, knee, sx, sy)))
            # La bota acompaña solo en parte a la espinilla: planta entera al apoyar.
            tilt = math.atan2(foot[0] - knee[0], foot[1] - knee[1]) - math.atan2(ankle0[0] - knee0[0], ankle0[1] - knee0[1])
            tilt *= .9 if lift > 3 else .25
            c, s = math.cos(tilt), math.sin(tilt)
            dx, dy = sx - foot[0], sy - foot[1]
            over(layer, pick(parts[1], ankle0[0] + dx * c - dy * s, ankle0[1] + dx * s + dy * c))
            rim(layer)
            if far:
                layer[..., :3] = (layer[..., :3] * .66).astype('uint8')
            over(frame, layer)
            soles.append((far, u, np.where((layer[..., 3] > 0).any(1))[0].max()))
        over(frame, pick(body, sx - rig['lean'], sy - bob))
        frames.append(Image.fromarray(frame))
    planted = [y for _, u, y in soles if .02 < u < .48]
    assert max(planted) - min(planted) <= 4, ('la bota de apoyo no se queda en el suelo', planted)
    return frames


def troops():
    sheet = Image.open(HERE / 'nueva-york-policias-soldados-v1.png').convert('RGBA')
    out = Image.new('RGBA', (CELL[0] * STEPS, CELL[1] * len(RIGS)))
    for row, rig in enumerate(RIGS):
        for col, frame in enumerate(march(sheet, rig)):
            out.paste(frame, (CELL[0] * col, CELL[1] * row))
    out.save(HERE / 'tropa-marcha-nueva-york.webp', lossless=True, method=6)


# ── El Comandante, sin fusil y con las esposas ──
def surrender():
    sheet = Image.open(HERE / 'comandante-nueva-york-v1.png').convert('RGBA')
    cell = hard(sheet.crop((909, 972, 1212, 1296)))
    gun = polygon(cell.shape, [(211, 222), (303, 222), (303, 324), (212, 324), (212, 262), (206, 246)])
    cell[gun] = 0
    half = cell[::2, ::2].copy()
    rim(half)
    free = Image.fromarray(half)
    cuffed = free.copy()
    d = ImageDraw.Draw(cuffed)
    # Dos aros y su cadena, de muñeca a muñeca.
    for x, y in ((63, 110), (99, 110)):
        d.rectangle((x - 1, y - 1, x + 11, y + 4), fill=INK)
        d.rectangle((x, y, x + 10, y + 3), fill='#9fb2bf')
        d.line((x + 1, y, x + 7, y), fill='#f2fbff')
    for i in range(9):
        x, y = 75 + i * 3, 113 + round(4 * math.sin(math.pi * i / 8))
        d.rectangle((x - 1, y - 1, x + 2, y + 2), fill=INK)
        d.rectangle((x, y, x + 1, y + 1), fill='#d8e6ee' if i % 2 else '#8296a3')
    out = Image.new('RGBA', (free.width * 2, free.height))
    out.paste(free, (0, 0))
    out.paste(cuffed, (free.width, 0))
    out.save(HERE / 'comandante-rendido-2.webp', lossless=True, method=6)


# ── Patrulla en marcha ──
def patrol():
    car = hard(Image.open(HERE / 'nueva-york-trafico-v1.png').convert('RGBA').crop((1085, 136, 1435, 298)))
    y, x = np.mgrid[:car.shape[0], :car.shape[1]].astype(float)
    out = Image.new('RGBA', (car.shape[1] * 4, car.shape[0]))
    for f in range(4):
        frame = car.copy()
        for cx, cy in ((84.5, 127), (259.5, 127)):
            dx, dy = x - cx, y - cy
            r = np.hypot(dx, dy)
            a = math.radians(-18 * f)
            hub = pick(car, cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a))
            frame[r < 21] = hub[r < 21]
            # Cinco radios claros: a la escala del juego son los que cuentan el giro.
            ang = (np.degrees(np.arctan2(dy, dx)) - 18 * f) % 72
            spoke = (r > 8) & (r < 17) & ((ang < 13) | (ang > 59))
            frame[spoke] = (146, 158, 170, 255)
            gap = (r > 8) & (r < 17) & ~spoke
            frame[gap] = (30, 30, 37, 255)
        out.paste(Image.fromarray(frame), (car.shape[1] * f, 0))
    out.save(HERE / 'patrulla-marcha-4.webp', lossless=True, method=6)


# ── Decorado entre distritos ──
FONT = {'M': '10001 11011 10101 10101 10001 10001 10001', 'I': '111 010 010 010 010 010 111', 'D': '1110 1001 1001 1001 1001 1001 1110',
        'T': '11111 00100 00100 00100 00100 00100 00100', 'O': '0110 1001 1001 1001 1001 1001 0110', 'W': '10001 10001 10001 10101 10101 11011 10001',
        'N': '10001 11001 11001 10101 10011 10011 10001', 'P': '1110 1001 1001 1110 1000 1000 1000', 'L': '1000 1000 1000 1000 1000 1000 1111',
        'A': '0110 1001 1001 1111 1001 1001 1001', 'Z': '1111 0001 0010 0110 0100 1000 1111', '^': '00100 01110 11111 00100 00100 00100 00100', '>': '00000 00100 00110 11111 00110 00100 00000', ' ': '00 00 00 00 00 00 00'}


def text(d, word, x, y, color, k=1):
    for char in word:
        rows = FONT[char].split()
        for r, line in enumerate(rows):
            for c, on in enumerate(line):
                if on == '1':
                    d.rectangle((x + c * k, y + r * k, x + c * k + k - 1, y + r * k + k - 1), fill=color)
        x += (len(rows[0]) + 1) * k
    return x


def width(word, k=1):
    return sum((len(FONT[c].split()[0]) + 1) * k for c in word) - k


if __name__ == '__main__':
    troops()
    surrender()
    patrol()
