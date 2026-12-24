"""Piezas de Nueva York (misión 08) hechas a partir del reparto y del decorado que ya existen.

    python assets/sprites/build-nueva-york.py

  tropa-marcha-nueva-york.webp   ocho pasos (columnas) de 192×128 para cuatro figuras (filas):
                                 agente de gorra, agente de escudo, soldado de asalto y granadero.
                                 El cuerpo no se redibuja: solo se articulan sus propias piernas
  comandante-rendido-2.webp      el Comandante de rodillas, desarmado y ya con las esposas
  patrulla-marcha-4.webp         la patrulla de nueva-york-trafico-v1 con las ruedas girando
  viaducto-metro-4.webp          cuatro celdas de 420×540: el metro elevado entre Manhattan y Midtown
  pilono-plaza.webp              el pilono con el estandarte del Consorcio, a la entrada de la plaza
  letreros-calle-2.webp          dos celdas de 112×108: MIDTOWN y PLAZA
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
        'A': '0110 1001 1001 1111 1001 1001 1001', 'Z': '1111 0001 0010 0110 0100 1000 1111', '^': '00100 01110 11111 00100 00100 00100 00100', ' ': '00 00 00 00 00 00 00'}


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


STEEL = dict(ink='#0b1512', deep='#142a25', dark='#1d3d35', body='#2b5648', lit='#3f7762', pale='#69a488')


def beam(d, box, tone=STEEL, rivets=True):
    x0, y0, x1, y1 = box
    d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=tone['ink'])
    d.rectangle(box, fill=tone['body'])
    if x1 - x0 > y1 - y0:
        d.rectangle((x0, y0, x1, y0 + 1), fill=tone['lit'])
        d.rectangle((x0, y1 - 1, x1, y1), fill=tone['dark'])
        if rivets:
            for x in range(x0 + 5, x1 - 3, 10):
                d.rectangle((x, y0 + 4, x + 1, y0 + 5), fill=tone['pale'])
                d.rectangle((x, y0 + 6, x + 1, y0 + 6), fill=tone['deep'])
    else:
        d.rectangle((x0, y0, x0 + 1, y1), fill=tone['lit'])
        d.rectangle((x1 - 1, y0, x1, y1), fill=tone['dark'])
        if rivets:
            for y in range(y0 + 6, y1 - 3, 12):
                d.rectangle((x0 + 4, y, x0 + 5, y + 1), fill=tone['pale'])


def crosswalk(d, cx, half, top=462):
    """Paso de peatones: tapa la junta entre dos calzadas pintadas por separado."""
    d.rectangle((cx - half, top, cx + half, 540), fill='#272a31')
    for i in range(140):
        x, y = cx - half + (i * 37) % (2 * half), top + (i * 53) % (540 - top)
        d.rectangle((x, y, x + 1, y), fill='#31353d' if i % 2 else '#1f2228')
    y = top + 5
    while y < 540:
        h = 5 + round((y - top) * .09)
        d.rectangle((cx - half + 5, y, cx + half - 5, min(539, y + h)), fill='#b9bcb8')
        d.rectangle((cx - half + 5, y, cx + half - 5, y), fill='#dfe1da')
        for i in range(7):
            x = cx - half + 9 + (i * 41 + y * 7) % (2 * half - 22)
            d.rectangle((x, y + 1 + i % 3, x + 4 + i % 4, y + 1 + i % 3), fill='#8d918f')
        y += h * 2 + 3


def viaduct():
    w, h = 420, 540
    out = Image.new('RGBA', (w * 4, h))
    for f in range(4):
        im = Image.new('RGBA', (w, h))
        d = ImageDraw.Draw(im)
        cx = w // 2
        crosswalk(d, cx, 58)
        # Tren de frente, sobre la vía: tapa el cielo de los dos barrios.
        shake = (0, 1, 0, 1)[f]
        t0 = -6 + shake
        d.rectangle((cx - 83, t0, cx + 83, 69), fill='#090b10')
        d.rectangle((cx - 80, t0, cx + 80, 66), fill='#8d99a5')
        d.rectangle((cx - 80, t0, cx - 74, 66), fill='#c4ced6')
        d.rectangle((cx + 73, t0, cx + 80, 66), fill='#5b6672')
        for y in range(4, 66, 7):
            d.rectangle((cx - 73, y + shake, cx + 72, y + shake), fill='#7b8793')
        for x0, x1 in ((-64, -26), (26, 64)):
            d.rectangle((cx + x0 - 2, 3 + shake, cx + x1 + 2, 33 + shake), fill='#10151d')
            d.rectangle((cx + x0, 5 + shake, cx + x1, 31 + shake), fill='#33536a')
            d.polygon([(cx + x0 + 6, 31 + shake), (cx + x0 + 18, 5 + shake), (cx + x0 + 26, 5 + shake), (cx + x0 + 14, 31 + shake)], fill='#4f7a92')
        d.rectangle((cx - 19, -6, cx + 19, 60 + shake), fill='#10151d')
        d.rectangle((cx - 17, -6, cx + 17, 58 + shake), fill='#717d89')
        d.rectangle((cx - 11, 4 + shake, cx + 11, 27 + shake), fill='#ffd98a')
        d.rectangle((cx - 11, 18 + shake, cx + 11, 27 + shake), fill='#e2a24a')
        d.ellipse((cx - 8, 33 + shake, cx + 8, 49 + shake), fill='#e0632c')
        d.rectangle((cx - 1, 36 + shake, cx + 1, 46 + shake), fill='#fff5dc')
        for x in (-58, 48):
            d.rectangle((cx + x - 2, 40 + shake, cx + x + 12, 52 + shake), fill='#10151d')
            d.rectangle((cx + x, 42 + shake, cx + x + 10, 50 + shake), fill='#fff6cf' if f != 2 else '#ffe7a0')
            d.rectangle((cx + x + 3, 56 + shake, cx + x + 7, 59 + shake), fill='#ff4b3a')
        # Tablero: dos vigas en cajón con celosía entre ellas.
        beam(d, (8, 68, w - 9, 80))
        for x in range(12, w - 30, 24):
            d.line((x, 82, x + 12, 104), fill=STEEL['ink'], width=5)
            d.line((x + 12, 104, x + 24, 82), fill=STEEL['ink'], width=5)
            d.line((x, 82, x + 12, 104), fill=STEEL['body'], width=3)
            d.line((x + 12, 104, x + 24, 82), fill=STEEL['dark'], width=3)
        beam(d, (8, 104, w - 9, 117))
        for x in (2, w - 16):
            beam(d, (x, 62, x + 13, 122), rivets=False)
        # Bombillas de obra bajo el tablero.
        for i, x in enumerate((60, 118, 302, 360)):
            d.rectangle((x, 118, x + 5, 121), fill=STEEL['ink'])
            d.rectangle((x + 1, 122, x + 4, 126), fill='#fff1b8' if (i + f) % 4 else '#c98d3d')
        # Ménsulas curvas y pilar compuesto, más ancho en el pie.
        for side in (-1, 1):
            for i in range(26):
                y = 118 + i * 3
                reach = round(118 * (1 - i / 26) ** 2)
                a, b = sorted((cx + side * 40, cx + side * (40 + reach)))
                d.rectangle((a, y, b, y + 2), fill=STEEL['dark'] if i % 4 else STEEL['body'])
                edge = cx + side * (40 + reach)
                d.rectangle((edge - 2, y, edge + 2, y + 2), fill=STEEL['ink'])
                d.rectangle((edge - side * 5 - 1, y, edge - side * 5 + 1, y + 2), fill=STEEL['lit'])
        d.rectangle((cx - 45, 117, cx + 45, 452), fill=STEEL['ink'])
        d.rectangle((cx - 28, 118, cx + 28, 451), fill=STEEL['deep'])
        for i, y in enumerate(range(150, 440, 34)):
            d.line((cx - 28, y, cx + 28, y + 34), fill=STEEL['ink'], width=9)
            d.line((cx + 28, y, cx - 28, y + 34), fill=STEEL['ink'], width=9)
            d.line((cx - 28, y, cx + 28, y + 34), fill=STEEL['dark'], width=6)
            d.line((cx + 28, y, cx - 28, y + 34), fill=STEEL['body'], width=6)
            d.rectangle((cx - 4, y + 13, cx + 4, y + 21), fill=STEEL['lit'])
            d.rectangle((cx - 1, y + 16, cx + 1, y + 18), fill=STEEL['ink'])
        beam(d, (cx - 43, 117, cx - 27, 451))
        beam(d, (cx + 27, 117, cx + 43, 451))
        beam(d, (cx - 43, 128, cx + 43, 146))
        # Óxido y carteles arrancados, a la altura de la calle.
        for i in range(34):
            x, y = cx - 42 + (i * 29) % 84, 150 + (i * 71) % 296
            d.rectangle((x, y, x + 1 + i % 3, y + i % 2), fill='#7a4a2c' if i % 3 else '#a0632f')
        d.rectangle((cx - 21, 352, cx + 17, 400), fill=STEEL['ink'])
        d.rectangle((cx - 20, 353, cx + 16, 399), fill='#cbbd9b')
        d.rectangle((cx - 20, 353, cx + 16, 362), fill='#8f2a2a')
        for y in (367, 371, 383, 387, 391):
            d.rectangle((cx - 15, y, cx + 6 + y % 5, y + 1), fill='#6c604c')
        d.polygon([(cx + 17, 400), (cx + 17, 386), (cx + 5, 400)], fill=STEEL['deep'])
        # Zócalo de hormigón con franja de aviso.
        for x0, y0, x1, y1, c in ((-56, 440, 56, 466, '#0d1013'), (-54, 442, 54, 464, '#8b8a83'), (-54, 442, 54, 445, '#b7b5aa'), (-54, 460, 54, 464, '#5f605d')):
            d.rectangle((cx + x0, y0, cx + x1, y1), fill=c)
        for x in range(-54, 50, 16):
            d.polygon([(cx + x, 458), (cx + x + 8, 458), (cx + x + 13, 449), (cx + x + 5, 449)], fill='#e0a92f')
        out.paste(im, (w * f, 0))
    out.save(HERE / 'viaducto-metro-4.webp', lossless=True, method=6)


def pylon():
    w, h = 150, 540
    im = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(im)
    cx = w // 2
    crosswalk(d, cx, 58)
    ink, dark, body, lit, pale = '#17130f', '#5d564e', '#8a8175', '#aca294', '#cfc6b4'
    d.rectangle((cx - 53, 0, cx + 53, 452), fill=ink)
    d.rectangle((cx - 51, 0, cx + 51, 451), fill=body)
    # Sillares a matajunta, con luz a la izquierda y sombra a la derecha.
    for row, y in enumerate(range(0, 452, 26)):
        d.rectangle((cx - 51, y, cx + 51, y), fill=lit)
        d.rectangle((cx - 51, y + 24, cx + 51, y + 25), fill=dark)
        for x in range(-51 + (17 if row % 2 else 0), 51, 34):
            d.rectangle((cx + x, y + 1, cx + x, y + 24), fill=dark)
            d.rectangle((cx + x + 1, y + 1, cx + x + 1, y + 23), fill=lit)
        for i in range(9):
            x = cx - 48 + (i * 31 + row * 17) % 94
            d.rectangle((x, y + 4 + (i * 5) % 17, x + 2, y + 4 + (i * 5) % 17), fill='#7b7267' if i % 2 else '#9a9083')
    d.rectangle((cx - 51, 0, cx - 45, 451), fill=pale)
    d.rectangle((cx + 43, 0, cx + 51, 451), fill=dark)
    # Estandarte negro con el rombo rojo de los brazaletes del Consorcio.
    d.rectangle((cx - 37, 60, cx + 37, 66), fill='#2a2118')
    d.rectangle((cx - 37, 61, cx + 37, 63), fill='#a97b38')
    d.polygon([(cx - 32, 66), (cx + 32, 66), (cx + 32, 318), (cx, 300), (cx - 32, 318)], fill='#0b0a0e')
    d.polygon([(cx - 30, 67), (cx + 30, 67), (cx + 30, 314), (cx, 297), (cx - 30, 314)], fill='#1c1a22')
    for x in (-22, -6, 11, 25):
        d.rectangle((cx + x, 68, cx + x + 3, 296), fill='#25232d' if x < 0 else '#15131a')
    d.polygon([(cx - 30, 67), (cx - 26, 67), (cx - 26, 311), (cx - 30, 314)], fill='#a02a2c')
    d.polygon([(cx + 26, 67), (cx + 30, 67), (cx + 30, 314), (cx + 26, 311)], fill='#6e1b20')
    for r, c in ((23, '#c93a36'), (17, '#1c1a22'), (12, '#c93a36'), (5, '#1c1a22')):
        d.polygon([(cx, 170 - r * 1.35), (cx + r, 170), (cx, 170 + r * 1.35), (cx - r, 170)], fill=c)
    # Farol y cornisa del pie.
    d.rectangle((cx - 58, 420, cx + 58, 430), fill=ink)
    d.rectangle((cx - 56, 421, cx + 56, 428), fill=lit)
    d.rectangle((cx - 60, 430, cx + 60, 466), fill=ink)
    d.rectangle((cx - 58, 431, cx + 58, 464), fill=body)
    d.rectangle((cx - 58, 431, cx + 58, 434), fill=pale)
    d.rectangle((cx - 58, 459, cx + 58, 464), fill=dark)
    d.rectangle((cx - 7, 342, cx + 7, 346), fill=ink)
    d.rectangle((cx - 9, 346, cx + 9, 374), fill=ink)
    d.rectangle((cx - 7, 348, cx + 7, 372), fill='#ffcf6b')
    d.rectangle((cx - 4, 350, cx + 3, 367), fill='#fff3c4')
    d.rectangle((cx - 1, 348, cx, 372), fill=ink)
    im.save(HERE / 'pilono-plaza.webp', lossless=True, method=6)


def signs():
    out = Image.new('RGBA', (224, 108))
    d = ImageDraw.Draw(out)
    for i, word in enumerate(('MIDTOWN ^', 'PLAZA ^')):
        cx = 56 + i * 112
        d.rectangle((cx - 4, 2, cx + 3, 105), fill='#0d1013')
        d.rectangle((cx - 2, 3, cx + 1, 105), fill='#66727a')
        d.rectangle((cx - 2, 3, cx - 2, 105), fill='#a9b6bd')
        d.rectangle((cx - 9, 100, cx + 8, 107), fill='#0d1013')
        d.rectangle((cx - 7, 102, cx + 6, 106), fill='#4c565d')
        wide = width(word, 2) // 2 + 6
        d.rectangle((cx - wide - 2, 10, cx + wide + 1, 36), fill='#0d1013')
        d.rectangle((cx - wide, 12, cx + wide - 1, 34), fill='#e9f3ea')
        d.rectangle((cx - wide + 1, 13, cx + wide - 2, 33), fill='#0f6a43')
        d.rectangle((cx - wide + 1, 13, cx + wide - 2, 15), fill='#1b8a59')
        text(d, word, cx - width(word, 2) // 2, 17, '#f4fff6', 2)
    out.save(HERE / 'letreros-calle-2.webp', lossless=True, method=6)


if __name__ == '__main__':
    troops()
    surrender()
    patrol()
    viaduct()
    pylon()
    signs()
