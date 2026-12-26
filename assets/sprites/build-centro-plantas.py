"""Piezas nuevas de la misión 06: el pórtico que une las plantas, cámaras, máquinas y el escudero.

    python assets/sprites/build-centro-plantas.py [carpeta de vistas previas] [piezas…]

  assets/worlds/mission-06/portico.webp        dos pórticos de 520×800 (Galerías y Restaurantes)
  assets/sprites/camara-vigilancia-9.webp      cámara de pared, 9 ángulos (72×56) y una fila rota
  assets/sprites/expendedora-3.webp            máquina expendedora entera, golpeada y rota (60×84)
  assets/sprites/escudero-pasos.webp           pasos del escudero (32×9 celdas de 96×90)
  assets/sprites/escudero-acciones.webp        acciones del escudero (12×19 celdas de 120×98)
El escudero es el antidisturbios del reparto con coraza negra y granate y visera azul.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb, stone, paint, picture, stripes  # noqa: E402

HERE = Path(__file__).parent
WORLD = HERE.parent / 'worlds' / 'mission-06'
HALL = dict(sun=(-.36, .74, .56), warm=(1.02, .9, .74), cool=(.36, .36, .5), rim=(1.0, .72, .4))
BRASS, DARK = rgb(196, 146, 74), rgb(44, 40, 50)


GLYPHS = {'G': '0111010001100001011110001100010111', 'A': '01110100011000111111100011000110001', 'L': '10000100001000010000100001000011111',
          'E': '11111100001000011110100001000011111', 'R': '11110100011000111110101001001010001', 'I': '11111001000010000100001000010011111',
          'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100', 'U': '10001100011000110001100011000101110',
          'N': '10001110011010110011100011000110001', '2': '01110100010000100110010001000011111', '3': '11110000010000101110000010000111110'}
GLYPHS['G'] = '01110100011000010111100011000101111'


def width(word, k=1):
    return len(word) * 6 * k - k


def text(d, word, x, y, color, k=1):
    for i, letter in enumerate(word):
        if letter == 'Í':
            d.rectangle((x + (i * 6 + 2) * k, y - 2 * k, x + (i * 6 + 4) * k - 1, y - k - 1), fill=color)
        for n, bit in enumerate(GLYPHS['I' if letter == 'Í' else letter]):
            if bit == '1':
                px, py = x + (i * 6 + n % 5) * k, y + n // 5 * k
                d.rectangle((px, py, px + k - 1, py + k - 1), fill=color)


def marble(base, seed):
    base = np.array(base, float)

    def mat(p, n):
        u, v = np.where(np.abs(n[:, 0]) > .7, p[:, 2], p[:, 0]), p[:, 1]
        c = base * (.66 + .5 * grain(u / 15, v / 19, seed))[:, None]
        for k, (sx, sy, amp) in enumerate(((13, 34, 1.0), (7, 19, .6))):
            line = np.abs(noise(u / sx + noise(u / 6, v / 9, seed + 4 + k) * 1.3, v / sy, seed + 3 + k) - .5)
            c = blend(c, base * 1.75 + 24, (.026 - line) * 36 * amp)
        return c
    return mat


def ashlar(base, seed, w=46, h=30):
    base = np.array(base, float)

    def mat(p, n):
        u, v = np.where(np.abs(n[:, 0]) > .7, p[:, 2], p[:, 0]) + 400, p[:, 1] + 400
        row = np.floor(v / h)
        a, b = np.mod(u + np.mod(row, 2) * w / 2, w), np.mod(v, h)
        col = np.floor((u + np.mod(row, 2) * w / 2) / w)
        tone = .82 + .26 * noise(col * 3.7, row * 5.1, seed)
        c = base * (tone * (.8 + .34 * grain(u / 7, v / 6, seed + 1)))[:, None]
        c = np.where(((a < 1.5) | (b < 1.4))[:, None], c * .52, c)
        c = np.where(((b >= h - 1.7) & (a >= 1.5))[:, None], c * 1.24, c)
        # Humedad y uso al pie de cada hilada.
        return blend(c, base * .5, (noise(u / 17, v / 40, seed + 6) - .7) * 2.4)
    return mat


def portal(job):
    word, number, tone, wall = job
    w, h, floor = 520, 800, 500
    sc = Scene(w, h, (110, floor), yaw=0, pitch=0, **HALL)
    left, right = (-62, 34), (344, 408)          # Pilares; el hueco va de 34 a 344.
    spring, radius, cx = 176, 155, 189
    skin, deep = ashlar(wall, 5), ashlar(np.array(wall) * .55, 9)
    # Muro: tiras verticales que bajan hasta el arco, con el intradós visible.
    steps = 62
    for i in range(steps):
        x0, x1 = left[1] + 310 * i / steps, left[1] + 310 * (i + 1) / steps
        y0, y1 = (spring + math.sqrt(max(0, radius ** 2 - (x - cx) ** 2)) for x in (x0, x1))
        sc.quad((x0, y0, 0), (x1, y1, 0), (x1, 520, 0), (x0, 520, 0), skin, 1, [(0, 0, 1)] * 4)
        sc.quad((x0, y0, 0), (x1, y1, 0), (x1, y1 + 15, -4), (x0, y0 + 15, -4), deep, 2, [(0, -.7, .7)] * 4)
    sc.count = 2
    for x0, x1 in (left, right):
        sc.box((x0, x1), (-300 if x0 < 0 else 14, 520), (-20, 0), skin)
    # Rosca del arco: dovelas alternas con filo de latón.
    for k in range(21):
        a0, a1 = math.pi * k / 21, math.pi * (k + 1) / 21
        q = lambda r, a: (cx + r * math.cos(a), spring + r * math.sin(a), 7)
        big = 30 if k == 10 else 22 if k % 2 else 19
        sc.quad(q(radius, a0), q(radius, a1), q(radius + big, a1), q(radius + big, a0), marble(tone if k % 2 else (150, 134, 116), 20 + k), None, [(0, 0, 1)] * 4)
    ring = [(cx + (radius + 1) * math.cos(a), spring + (radius + 1) * math.sin(a), 11) for a in np.linspace(0, math.pi, 40)]
    sc.line(ring, 2.6, flat(BRASS, 6))
    sc.line([(cx + (x - cx) * 1.155, spring + (y - spring) * 1.155, z) for x, y, z in ring], 1.9, flat(BRASS * .8, 7))
    # Columnas de mármol con basa y capitel; la izquierda baja hasta la planta inferior.
    for x, foot in ((-14, -146), (376, 14)):
        sc.tube((x, foot + 26, 14), (x, spring - 22, 14), 21, marble(tone, 40), r2=18.5, sides=22)
        for y, r, t, m in ((foot, 31, 12, (126, 112, 98)), (foot + 12, 27, 7, BRASS), (foot + 19, 24, 7, (126, 112, 98)), (spring - 24, 21, 6, BRASS), (spring - 18, 25, 10, (142, 126, 108)), (spring - 8, 30, 8, BRASS * .9)):
            sc.tube((x, y, 14), (x, y + t, 14), r, flat(m, 8), sides=22)
        for k in range(7):
            a = math.pi * (k + .5) / 7
            sc.ball((x + 24 * math.cos(a), spring - 14, 14 + 24 * math.sin(a)), 4, flat(BRASS * 1.1, 9))
        # Aplique: brazo, vaso y luz.
        sc.tube((x, 84, 34), (x, 84, 46), 2, flat(BRASS), sides=8)
        sc.tube((x, 74, 48), (x, 106, 48), 7, glow(rgb(255, 214, 132)), r2=9, sides=12)
        sc.tube((x, 70, 48), (x, 75, 48), 9, flat(BRASS), sides=12)
        sc.tube((x, 106, 48), (x, 110, 48), 10.5, flat(BRASS), sides=12)
    # Cornisas corridas y friso.
    for y, k, t, m in ((388, 13, 7, BRASS), (395, 17, 14, (150, 134, 114)), (409, 21, 6, BRASS * .85), (476, 13, 6, BRASS), (482, 18, 12, (150, 134, 114))):
        sc.box((left[0] - k * .5, right[1] + k * .5), (y, y + t), (-6, k), stone(m, seed=61) if len(m) == 3 and m is not BRASS else flat(m, 5))
    # Rótulo luminoso.
    wide = width(word, 3) + 70
    plate = Image.new('RGBA', (wide, 40), (26, 22, 32, 255))
    d = ImageDraw.Draw(plate)
    d.rectangle((2, 2, wide - 3, 37), outline=(214, 164, 84), width=1)
    d.rectangle((6, 6, 38, 33), fill=(214, 164, 84))
    text(d, number, 14, 9, (30, 24, 32), 3)
    text(d, word, 52, 11, (255, 226, 158), 3)
    shown = picture(plate, (cx - wide / 2, 462, 12), (1, 0, 0), (0, -1, 0))
    shown.lit = True
    sc.box((cx - wide / 2 - 5, cx + wide / 2 + 5), (418, 466), (0, 10), flat(BRASS * .62, 4))
    sc.quad((cx - wide / 2, 422, 12), (cx + wide / 2, 422, 12), (cx + wide / 2, 462, 12), (cx - wide / 2, 462, 12), shown)
    # Estandartes a los lados del rótulo.
    for x in (-14, 376):
        for k in range(12):
            y0, y1 = 372 - k * 12, 360 - k * 12
            sway = [3 * math.sin((k + q) * .8) for q in (0, 1)]
            sc.quad((x - 17 + sway[1], y1, 6), (x + 17 + sway[1], y1, 6), (x + 17 + sway[0], y0, 5), (x - 17 + sway[0], y0, 5),
                    lambda p, n: np.where((np.abs(p[:, 0] - x) > 13)[:, None], BRASS, rgb(126, 30, 40)) * (.72 + .5 * noise(p[:, 0] / 3, p[:, 1] / 11, 13))[:, None], None, [(.2 * math.sin(k), 0, 1)] * 4)
        sc.tube((x - 21, 373, 7), (x + 21, 373, 7), 2.4, flat(BRASS), sides=8)
        for r, c in ((9, BRASS), (5, rgb(126, 30, 40))):
            sc.quad((x, 316 - r * 1.3, 8), (x + r, 316, 8), (x, 316 + r * 1.3, 8), (x - r, 316, 8), flat(c))
    return sc.finish(170, ink=(16, 13, 22))


def camera(job):
    k, broken = job
    sc = Scene(72, 56, (36, 18), yaw=165 - k * 18.75, pitch=-6, **{**HALL, 'warm': (.96, .98, 1.02)})
    shell = paint((150, 160, 170), 0, False, .1, 4)
    if broken:
        sc = Scene(72, 56, (36, 18), yaw=-24, pitch=26, **HALL)
        shell = paint((82, 84, 92), 0, False, .7, 4)
    sc.box((-15, 13), (-15, -2), (-7, 7), shell, taper=1)
    sc.box((-17, 18), (-3, 0), (-9, 9), paint((104, 114, 126), 0, False, .2, 5))
    sc.tube((13, -9, 0), (19, -9, 0), 5.6, flat(DARK), sides=14)
    sc.tube((19, -9, 0), (19.6, -9, 0), 4, flat(rgb(20, 24, 34)) if broken else glow(rgb(90, 150, 190)), sides=14)
    sc.tube((19.6, -9, 0), (20, -9, 0), 1.8, flat(rgb(30, 30, 36)) if broken else glow(rgb(220, 244, 255)), sides=10)
    if not broken:
        sc.ball((8, -4, 7.4), 1.7, glow(rgb(255, 70, 56)))
    # Rótula y brazo fijos a la pared: no giran con la cámara.
    arm = Scene(72, 56, (36, 18), yaw=0, pitch=-6, **HALL)
    arm.tube((0, 0, 0), (0, 9, 0), 3, flat(rgb(96, 104, 116)), sides=10)
    arm.tube((0, 9, 0), (0, 9, -14), 3.4, flat(rgb(96, 104, 116)), sides=10)
    arm.box((-8, 8), (3, 16), (-18, -14), paint((112, 122, 134), 0, True, .2, 8))
    out = arm.finish(40)
    out.alpha_composite(sc.finish(60))
    return out


def vending(state):
    # Mide algo más que una persona: 70 píxeles frente a los 46 de quien la usa.
    k = .68
    sc = Scene(60, 84, (27, 78), yaw=20, pitch=8, **HALL)
    body, dark = paint((150, 40, 44), 0, True, .25 + .3 * state, 6), flat(rgb(26, 26, 36))
    sc.box((-26 * k, 26 * k), (0, 104 * k), (-16 * k, 16 * k), body, taper=1)
    sc.box((-25 * k, 25 * k), (-2, 2), (-14 * k, 17 * k), dark)
    art = Image.new('RGBA', (46, 92), (34, 30, 44, 255))
    d = ImageDraw.Draw(art)
    lit = state < 2
    d.rectangle((2, 2, 43, 15), fill=(255, 206, 92) if lit else (70, 60, 56))
    for i, c in enumerate(((214, 56, 50), (52, 150, 190), (92, 180, 96), (236, 160, 60))):
        d.ellipse((5 + i * 10, 5, 12 + i * 10, 12), fill=c if lit else (56, 50, 56))
    d.rectangle((2, 18, 33, 74), fill=(188, 226, 236) if lit else (26, 34, 44))
    rnd = np.random.default_rng(4)
    for row in range(5):
        for col in range(4):
            if state and rnd.random() < .22 * state + .1:
                continue
            c = [(206, 52, 50), (46, 128, 190), (86, 168, 84), (236, 176, 62), (226, 226, 226)][(row + col) % 5]
            c = c if lit else tuple(int(v * .4) for v in c)
            x, y = 4 + col * 7, 20 + row * 11
            d.rectangle((x, y, x + 5, y + 8), fill=c)
            d.line((x + 1, y, x + 1, y + 8), fill=tuple(min(255, v + 60) for v in c))
        d.line((2, 29 + row * 11, 33, 29 + row * 11), fill=(60, 66, 80))
    d.rectangle((36, 24, 43, 46), fill=(20, 22, 30))
    for y in (27, 32, 37):
        d.rectangle((38, y, 41, y + 2), fill=(120, 236, 150) if lit else (50, 56, 58))
    d.rectangle((8, 79, 32, 88), fill=(12, 12, 18))
    if state:
        for a in np.linspace(.3, 6.1, 7 + 4 * state):
            d.line((18, 44, 18 + math.cos(a) * (14 + 8 * state), 44 + math.sin(a) * (17 + 9 * state)), fill=(244, 250, 252) if lit else (120, 130, 140))
        d.polygon([(10, 38), (18, 34), (27, 41), (24, 53), (13, 55)], fill=(12, 14, 22))
    face = picture(art, (-23 * k, 100 * k, 16.4 * k), (k, 0, 0), (0, -1.02 * k, 0))
    face.lit = lit
    sc.quad((-23 * k, 6 * k, 16.4 * k), (23 * k, 6 * k, 16.4 * k), (23 * k, 100 * k, 16.4 * k), (-23 * k, 100 * k, 16.4 * k), face)
    return sc.finish(90)


def squire(name):
    """Coraza negra y granate, visera azul: el azul marino pasa a granate y el naranja a cian."""
    art = np.array(Image.open(HERE / name).convert('RGBA')).astype(float)
    r, g, b = art[..., 0].copy(), art[..., 1].copy(), art[..., 2].copy()
    top, low = art[..., :3].max(2), art[..., :3].min(2)
    blue = (b >= r) & (b >= g * .98) & (top - low > 8)
    light = top / 255
    art[..., 0] = np.where(blue, 26 + 196 * light ** 1.25, r)
    art[..., 1] = np.where(blue, 16 + 62 * light ** 1.9, g)
    art[..., 2] = np.where(blue, 24 + 70 * light ** 1.7, b)
    visor = (r > 150) & (r > g * 1.2) & (g > b * 1.35)
    art[..., 0] = np.where(visor, r * .32, art[..., 0])
    art[..., 1] = np.where(visor, np.clip(g * 1.35 + 40, 0, 255), art[..., 1])
    art[..., 2] = np.where(visor, 255, art[..., 2])
    return Image.fromarray(np.clip(art, 0, 255).astype(np.uint8), 'RGBA')


def save(image, path, shots):
    image.save(path, 'WEBP', lossless=True, quality=100, method=6)
    print(path.name, image.size, path.stat().st_size)
    if shots:
        back = Image.new('RGBA', image.size, (72, 58, 82, 255))
        back.alpha_composite(image)
        back.convert('RGB').save(Path(shots) / ('c-' + path.stem + '.png'))


def main():
    # Con nombres de pieza detrás de la carpeta solo se rehacen esas: portico camara expendedora escudero.
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    want = set(sys.argv[2:]) or {'portico', 'camara', 'expendedora', 'escudero'}
    jobs = {'portico': (portal, [('GALERÍAS', '2', (92, 60, 96), (142, 118, 118)), ('RESTAURANTES', '3', (38, 92, 78), (134, 116, 94))], WORLD / 'portico.webp'),
            'camara': (camera, [(k, False) for k in range(9)] + [(0, True)], HERE / 'camara-vigilancia-9.webp'),
            'expendedora': (vending, range(3), HERE / 'expendedora-3.webp')}
    with Pool(4) as pool:
        running = [(path, pool.map_async(make, todo)) for name, (make, todo, path) in jobs.items() if name in want]
        for path, work in running:
            cells = work.get()
            w, h = cells[0].size
            page = Image.new('RGBA', (w * len(cells), h))
            for i, im in enumerate(cells):
                page.alpha_composite(im, (i * w, 0))
            save(page, path, shots)
    if 'escudero' in want:
        save(squire('quimera-pasos-warden.webp'), HERE / 'escudero-pasos.webp', None)
        save(squire('quimera-warden.png'), HERE / 'escudero-acciones.webp', shots)


if __name__ == '__main__':
    main()
