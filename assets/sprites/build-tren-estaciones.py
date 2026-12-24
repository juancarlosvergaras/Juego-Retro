"""Estaciones, patio y taller del Expreso 13.

    python assets/sprites/build-tren-estaciones.py [vestibulo anden terminal patio taller]

  assets/worlds/tren-vestibulo.webp (2050), tren-anden.webp (960), tren-terminal.webp (1250),
  tren-patio.webp (1180) y tren-taller.webp (1180), todos de 540 de alto con el pie de la pared en y=305.
Vestíbulo, terminal y patio parten de las pinturas del juego (atrio, restaurantes y distrito) con
piezas de ferrocarril modeladas encima; andén y taller son modelos completos.
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, masonry, stone, noise, grain, blend, rgb, picture  # noqa: E402
spec = importlib.util.spec_from_file_location('coches', Path(__file__).parent / 'build-tren-coches.py')
C = importlib.util.module_from_spec(spec)
spec.loader.exec_module(C)

HERE = Path(__file__).parent
WORLDS = HERE.parent / 'worlds'
H, FOOT, BRASS, IRON, DARK = 540, 305, C.BRASS, C.IRON, C.DARK
LOOK = dict(sun=(-.3, .74, .6), warm=(1.1, .92, .74), cool=(.44, .44, .6), rim=(1.0, .7, .42))
rand, letters = C.rand, C.letters


def save(image, name):
    image.save(WORLDS / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (WORLDS / name).stat().st_size)


def tiles(source, crop, foot, scale, width, turn=0):
    """Pared repetida en espejo desde el eje de sus columnas, con el pie en y=305."""
    im = Image.open(source).convert('RGB').crop((crop[0], 0, crop[1], foot))
    w, h = round(im.width * scale), round(foot * scale)
    im = im.resize((w, h), Image.LANCZOS).crop((0, h - FOOT, w, h))
    page = Image.new('RGB', (width, FOOT))
    for i in range(math.ceil(width / w)):
        page.paste(im.transpose(Image.FLIP_LEFT_RIGHT) if (i + turn) % 2 else im, (i * w, 0))
    return page


def pavement(source, crop, foot, width, scale=1.0, tint=(1, 1, 1)):
    im = Image.open(source).convert('RGB').crop((crop[0], foot, crop[1], Image.open(source).height))
    im = im.resize((round(im.width * scale), H - FOOT), Image.LANCZOS)
    page = Image.new('RGB', (width, H - FOOT))
    for i in range(math.ceil(width / im.width)):
        page.paste(im.transpose(Image.FLIP_LEFT_RIGHT) if i % 2 else im, (i * im.width, 0))
    return Image.fromarray(np.clip(np.array(page) * np.array(tint), 0, 255).astype(np.uint8))


def join(wall, ground, scene=None, lamps=(), base=None, colors=236):
    page = Image.new('RGB', (wall.width, H))
    page.paste(wall, (0, 0))
    page.paste(ground, (0, FOOT))
    if scene:
        top = scene.finish(230)
        page.paste(top.convert('RGB'), (0, 0), top)
    a = np.array(page).astype(float)
    if base:
        y, x = np.mgrid[0:H, 0:page.width].astype(float)
        light = np.ones((H, page.width, 1)) * np.array(base)
        for lx, ly, r, tone in lamps:
            d = np.hypot(x - lx, (y - ly) * (.8 if ly < FOOT else 1.9)) / r
            light += (np.floor(np.clip(1 - d, 0, 1) ** 1.4 * 10) / 10)[..., None] * np.array(tone)
        glare = a.max(2) > 232
        a = np.where(glare[..., None], a, a * light)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')


def board(sc, x, y, w, h, lines, z=8, head=None):
    """Panel de salidas de paletas: filas de texto sobre negro, con marco de latón."""
    page = Image.new('RGBA', (w * 2, h * 2), (22, 22, 32, 255))
    top = 6
    if head:
        art = letters(head, 21, (255, 214, 128), None, 1)
        page.alpha_composite(art, ((page.width - art.width) // 2, 6))
        top = 34
    for i, (text, tone) in enumerate(lines):
        page.alpha_composite(letters(text, 16, tone, None, 1), (10, top + i * 23))
    a = np.array(page)
    a[::2, :, :3] = a[::2, :, :3] * .86
    page = Image.fromarray(a)
    screen = picture(page, (x, y + h, z + .6), (.5, 0, 0), (0, -.5, 0))
    screen.lit = True
    sc.box((x - 6, x + w + 6), (y - 6, y + h + 6), (z - 10, z), flat(BRASS))
    sc.quad((x, y, z + .5), (x + w, y, z + .5), (x + w, y + h, z + .5), (x, y + h, z + .5), screen)


def plate(sc, text, x, y, size, ink, back, z=6, frame=None):
    art = letters(text, size * 2, ink, back + (255,), 8)
    w, h = art.width / 2, art.height / 2
    if frame:
        sc.box((x - 3, x + w + 3), (y - 3, y + h + 3), (z - 5, z), flat(frame))
    mat = picture(art, (x, y + h, z + .5), (.5, 0, 0), (0, -.5, 0))
    sc.quad((x, y, z + .4), (x + w, y, z + .4), (x + w, y + h, z + .4), (x, y + h, z + .4), mat)
    return w


def clock(sc, x, y, r, z=10):
    sc.tube((x, y, z - 8), (x, y, z), r + 5, flat(BRASS), sides=24)
    sc.tube((x, y, z), (x, y, z + .6), r, glow((246, 236, 206)), sides=24)
    for k in range(12):
        a = k * math.tau / 12
        sc.tube((x + (r - 4) * math.cos(a), y + (r - 4) * math.sin(a), z + 1), (x + (r - 2) * math.cos(a), y + (r - 2) * math.sin(a), z + 1), 1.2, glow((60, 44, 48)), sides=5)
    # Las 23:13, la hora del expreso que no sale en los paneles.
    for a, d in ((math.radians(90 - 346), r * .5), (math.radians(90 - 78), r * .78)):
        sc.line([(x, y, z + 1.4), (x + d * math.cos(a), y + d * math.sin(a), z + 1.4)], 1.6, glow((44, 34, 42)))


# ── Gran vestíbulo ──
def vestibulo():
    width, atrio = 2050, WORLDS / 'mission-06' / 'atrio.webp'
    wall = tiles(atrio, (32, 1122), 625, .82, width)
    ground = pavement(WORLDS / 'mission-06' / 'restaurantes.webp', (18, 1136), 522, width, .96, (.88, .92, 1.06))
    sc = Scene(width, 330, (0, FOOT), yaw=0, pitch=8, **LOOK)
    marble, wood = stone((92, 122, 116), vein=.6, seed=5), planks((132, 78, 52), 13, 0, 200, 4)
    # Taquillas de latón en el centro del segundo tramo.
    x0 = 1184
    sc.box((x0, x0 + 310), (0, 46), (-4, 26), wood)
    sc.box((x0 - 6, x0 + 316), (46, 53), (-4, 34), stone((206, 190, 162), vein=.5, seed=8))
    sc.box((x0, x0 + 310), (122, 152), (-4, 20), wood)
    sc.box((x0 - 8, x0 + 318), (150, 160), (-4, 26), flat(BRASS))
    for i in range(4):
        x = x0 + i * 103.3
        sc.box((x - 7, x + 7), (0, 152), (-4, 24), marble)
        sc.box((x - 9, x + 9), (0, 14), (-4, 27), flat(BRASS))
        if i < 3:
            sc.quad((x + 7, 53, -2), (x + 96, 53, -2), (x + 96, 122, -2), (x + 7, 122, -2), lambda p, n, c=x + 52: blend(rgb(96, 62, 44) * np.ones((len(p), 1)), rgb(255, 212, 134), np.exp(-((p[:, 0] - c) / 32) ** 2 - ((p[:, 1] - 104) / 30) ** 2)))
            for k in range(9):
                sc.tube((x + 14 + k * 9.6, 54, 12), (x + 14 + k * 9.6, 121, 12), 1.3, flat(BRASS))
            sc.line([(x + 52 + 40 * math.cos(a), 72 + 40 * math.sin(a), 13) for a in np.linspace(0, math.pi, 13)], 1.8, flat(BRASS))
            sc.box((x + 38, x + 66), (54, 66), (9, 16), flat((58, 44, 46)))
    plate(sc, 'TAQUILLAS', x0 + 108, 128, 15, (255, 224, 150), (58, 30, 36), 21, BRASS)
    # Panel de salidas colgado de la galería y reloj.
    off, on, dim = (255, 196, 96), (255, 96, 72), (150, 190, 170)
    board(sc, 742, 88, 214, 78, [('22:40  ALBANY      ANDÉN 4', dim), ('22:55  BOSTON      ANDÉN 9', dim), ('23:13  -- -- --    ANDÉN 13', on), ('23:30  CERRADO', off)], head='SALIDAS')
    clock(sc, 1339, 190, 21, 24)
    for x in (742, 956):
        sc.tube((x, 172, 4), (x, 250, 4), 1.8, flat(BRASS))
    # Tornos de acceso y flecha hacia los andenes.
    for x in (1866, 1906, 1946):
        sc.box((x - 9, x + 9), (0, 46), (6, 34), paint((150, 148, 158), 0, rust=.1, seed=4), taper=1)
        sc.box((x - 11, x + 11), (44, 49), (4, 36), flat(BRASS))
        for a in (-.4, .7, 1.8):
            sc.tube((x + 9, 36, 20), (x + 9 + 17 * math.cos(a), 36 + 13 * math.sin(a), 24), 1.8, flat((196, 200, 210)))
    plate(sc, 'ANDENES 1 - 12', 1838, 124, 13, (240, 236, 220), (28, 66, 62), 10, BRASS)
    plate(sc, '13', 1984, 120, 20, (255, 220, 140), (128, 34, 36), 10, BRASS)
    return join(wall, ground, sc)


# ── Andén 13 ──
def brick_tiles(tone, band, block=(13, 8)):
    """Azulejo biselado de metro con cenefa de mosaico."""
    bw, bh = block

    def mat(p, n):
        u, v = p[:, 0], p[:, 1]
        row = np.floor(v / bh)
        col = np.floor((u + np.mod(row, 2) * bw / 2) / bw)
        c = rgb(*tone) * (.84 + .2 * np.mod(np.sin(row * 12.7 + col * 78.2) * 437.5, 1))[:, None] * (.8 + .3 * grain(u / 50, v / 26, 3))[:, None]
        a, b = np.mod(v, bh), np.mod(u + np.mod(row, 2) * bw / 2, bw)
        c = np.where(((a < 1.1) | (b < 1.1))[:, None], c * .58, c)
        c = np.where((a > bh - 1.6)[:, None], c * 1.22, c)
        for y0, y1, colour in band:
            inside = (v > y0) & (v < y1)
            k = np.mod(np.floor(u / 5) + np.floor(v / 5), 2)
            m = np.where(k[:, None] > 0, rgb(*colour), rgb(*colour) * .7) * (.86 + .2 * noise(u / 2, v / 2, 8))[:, None]
            c = np.where(inside[:, None], m, c)
        damp = grain(u / 34, v / 60, 14) + np.clip((34 - v) / 60, 0, .5)
        return blend(c, rgb(70, 76, 62) * np.ones_like(c), (damp - .74) * 3)
    return mat


def anden():
    width = 960
    sc = Scene(width, 330, (0, FOOT), yaw=0, pitch=8, **{**LOOK, 'cool': (.42, .5, .6)})
    sc.quad((0, 0, 0), (width, 0, 0), (width, 214, 0), (0, 214, 0), brick_tiles((196, 200, 180), [(20, 25, (44, 96, 92)), (126, 131, (150, 52, 44)), (131, 146, (44, 96, 92)), (146, 151, (150, 52, 44))]))
    sc.box((0, width), (0, 18), (-2, 7), stone((96, 96, 104), seed=6))
    iron = paint((66, 104, 88), 0, rust=.55, seed=7)
    # Techo de bovedillas entre vigas.
    for i in range(6):
        x = i * 192
        sc.grid([[(x + 192 * u, 202 + 34 * math.sin(math.pi * u), 60 * v) for v in np.linspace(0, 1, 3)] for u in np.linspace(0, 1, 11)], brick_tiles((150, 140, 124), [], (9, 7)))
        sc.box((x - 8, x + 8), (194, 222), (-2, 62), iron)
        if i < 5:
            sc.box((x + 58, x + 134), (190, 196), (26, 40), flat((170, 176, 178)))
            sc.box((x + 62, x + 130), (186, 190), (28, 38), glow((224, 250, 240)))
    # Pilares remachados.
    for x in (4, 388, 772):
        for d in (-13, 13):
            sc.box((x + d - 4, x + d + 4), (0, 200), (30, 38), iron)
        sc.box((x - 11, x + 11), (0, 200), (32, 36), paint((58, 92, 80), 0, rust=.6, seed=9))
        for y in range(12, 200, 15):
            for d in (-13, 13):
                sc.ball((x + d, y, 39), 1.7, flat((132, 158, 140)))
        sc.box((x - 22, x + 22), (0, 12), (22, 46), stone((110, 106, 108), seed=8))
        plate(sc, '13', x - 11, 116, 13, (250, 240, 210), (30, 58, 60), 40)
    plate(sc, 'ANDÉN 13', 116, 78, 20, (246, 240, 220), (28, 62, 70), 5, (150, 52, 44))
    plate(sc, 'ANDÉN 13', 500, 78, 20, (246, 240, 220), (28, 62, 70), 5, (150, 52, 44))
    off, on = (150, 190, 170), (255, 96, 72)
    board(sc, 252, 62, 108, 52, [('23:13', on), ('SIN DESTINO', (255, 196, 96)), ('NO SUBAN', on)], 6)
    # Carteles de viaje, papelera y bancos de obra.
    for x, sky, land in ((640, (232, 150, 86), (70, 96, 92)), (700, (92, 138, 176), (178, 120, 74))):
        sc.box((x - 3, x + 47), (46, 116), (0, 4), flat((66, 44, 40)))

        def poster(p, n, x=x, sky=sky, land=land):
            u, v = p[:, 0] - x, p[:, 1] - 49
            hill = 24 + 9 * np.sin(u / 7) + 5 * np.sin(u / 3.1)
            c = np.where((v > hill)[:, None], rgb(*sky) * (.8 + v / 190)[:, None], rgb(*land) * (.7 + v / 90)[:, None])
            c = np.where((np.hypot(u - 31, v - 47) < 8)[:, None], rgb(252, 232, 170), c)
            c = np.where(((v < 11) & (np.mod(u, 6) < 4.4) & (v > 4))[:, None], rgb(240, 226, 196), c)
            return c * (.86 + .2 * noise(u / 3, v / 3, 6))[:, None]
        sc.quad((x, 49, 4.5), (x + 44, 49, 4.5), (x + 44, 113, 4.5), (x, 113, 4.5), poster)
    sc.box((836, 900), (0, 92), (0, 6), flat((40, 36, 46)))
    sc.box((830, 836), (0, 98), (0, 9), paint((150, 60, 48), 0, rust=.5, seed=2))
    sc.box((900, 906), (0, 98), (0, 9), paint((150, 60, 48), 0, rust=.5, seed=2))
    sc.box((830, 906), (92, 100), (0, 9), paint((150, 60, 48), 0, rust=.5, seed=2))
    sc.box((840, 896), (4, 88), (2, 5), paint((112, 116, 124), 0, rust=.7, seed=11))
    plate(sc, 'SOLO PERSONAL', 837, 104, 8, (250, 236, 200), (150, 44, 38), 6)
    for y, r, tone in ((170, 5, (168, 92, 60)), (182, 3.6, (112, 116, 128))):
        sc.tube((0, y, 9), (width, y, 9), r, paint(tone, 60, rust=.6, seed=12))
    y, x = np.mgrid[FOOT:H, 0:width].astype(float)
    v = (y - FOOT) / (H - FOOT)
    X, Z = x.ravel(), (150 * v ** .86).ravel()
    row = np.floor(Z / 30)
    c = rgb(118, 118, 122) * (.74 + .24 * grain(X / 26, Z / 9, 4) + .1 * np.mod(np.sin(row * 9 + np.floor((X + row * 40) / 96) * 5) * 77, 1))[:, None]
    c = np.where(((np.mod(Z, 30) < 1) | (np.mod(X + row * 40, 96) < 1.4))[:, None], c * .56, c)
    c = blend(c, rgb(54, 50, 56) * np.ones_like(c), (grain(X / 44, Z / 15, 21) - .6) * 3)
    c = np.where(((Z > 139) & (Z < 147))[:, None], np.where((np.hypot(np.mod(X, 7) - 3.5, np.mod(Z, 4) - 2) < 1.6)[:, None], rgb(240, 206, 96), rgb(196, 150, 54)), c)
    ground = c.reshape(H - FOOT, width, 3) * (.5 + .5 * np.clip(v * 5, 0, 1))[..., None]
    wall = Image.new('RGB', (width, FOOT), (26, 26, 34))
    lamps = [(96 + i * 192, 130, 150, (.42, .52, .5)) for i in range(5)] + [(96 + i * 192, 400, 170, (.3, .36, .36)) for i in range(5)]
    return join(wall, Image.fromarray(np.clip(ground, 0, 255).astype(np.uint8)), sc, lamps, (.72, .76, .86))


# ── Terminal de la Sierra ──
def terminal():
    width, food = 1250, WORLDS / 'mission-06' / 'restaurantes.webp'
    wall = tiles(food, (18, 1136), 518, .8, width, 1)
    ground = pavement(food, (18, 1136), 522, width, .96, (1.0, .97, .9))
    sc = Scene(width, 330, (0, FOOT), yaw=0, pitch=8, **LOOK)
    off, on = (150, 200, 180), (255, 196, 96)
    board(sc, 176, 92, 190, 66, [('05:52  EXPRESO 13  LLEGA', on), ('06:20  PRIMER TREN', off), ('TALLER  >  FONDO', off)], head='TERMINAL DE LA SIERRA')
    clock(sc, 652, 168, 19, 16)
    plate(sc, 'TALLERES', 930, 122, 14, (250, 236, 200), (30, 62, 58), 12, BRASS)
    # Topera al pie de la vía muerta y poste de pórtico.
    red = stripes((206, 60, 46), (232, 222, 200), 9)
    for x in (44, 100):
        sc.box((x - 7, x + 7), (0, 52), (4, 22), paint((92, 86, 96), 0, rust=.6, seed=3))
        sc.tube((x, 40, 22), (x, 40, 36), 9, paint((70, 66, 78), 0, rust=.5, seed=5), 11, sides=14)
    sc.box((28, 116), (30, 50), (8, 18), red)
    return join(wall, ground, sc)


# ── Vías con balasto, para el patio ──
def ballast(width, tracks, tint=(1, 1, 1), seed=3):
    y, x = np.mgrid[FOOT:H, 0:width].astype(float)
    X, Y = x.ravel(), y.ravel()
    near = (Y - FOOT) / (H - FOOT)
    fine, thick = (noise(X / s, Y / s * 1.5, seed + int(s)) * .7 + noise(X / s / 2.4, Y / s / 1.6, seed + 4) * .5 for s in (2.4, 4.6))
    k = fine * (1 - near) + thick * near
    c = rgb(116, 100, 100) * (.42 + .86 * k)[:, None] * (.78 + .34 * grain(X / 60, Y / 20, 7))[:, None]
    c = blend(c, rgb(112, 74, 52) * np.ones_like(c), (noise(X / 7, Y / 5, 12) - .74) * 3)
    c = c.reshape(H - FOOT, width, 3)
    sc = Scene(width, 260, (0, 0), yaw=0, pitch=40, **{**LOOK, 'warm': (1.16, .86, .66)})
    wood = planks((108, 80, 66), 9, 0, 80, 5)
    for foot in tracks:
        at = (foot - FOOT) / math.sin(math.radians(40))
        for i in range(-1, width // 34 + 1):
            sc.box((i * 34 + 6, i * 34 + 24), (0, 4), (at - 25, at + 25), wood)
        for d in (-15, 15):
            sc.box((0, width), (4, 7), (at + d - 4, at + d + 4), paint((112, 72, 56), 0, rust=.8, seed=6))
            sc.box((0, width), (7, 11), (at + d - 2, at + d + 2), flat((206, 196, 200)))
    top = sc.finish(120)
    page = Image.fromarray(np.clip(c * np.array(tint), 0, 255).astype(np.uint8))
    page.paste(top.convert('RGB').crop((0, 0, width, H - FOOT)), (0, 0), top.crop((0, 0, width, H - FOOT)))
    a = np.array(page).astype(float) * (.52 + .48 * np.clip((y - FOOT) / 40, 0, 1))[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# ── Patio de vías ──
def patio():
    width = 1180
    im = Image.open(WORLDS / 'distrito-quimera.png').convert('RGB').crop((4, 0, 1512, 536))
    k = width / im.width
    im = im.resize((width, round(536 * k)), Image.LANCZOS)
    wall = im.crop((0, im.height - FOOT, width, im.height))
    # Amanece: el ladrillo y el hormigón reciben luz fría arriba y naranja abajo.
    a = np.array(wall).astype(float) * np.linspace(1.12, .98, FOOT)[:, None, None] * np.array((1.04, 1.0, 1.02))
    wall = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    ground = ballast(width, (338 + 90, 402 + 90))
    sc = Scene(width, 330, (0, FOOT), yaw=0, pitch=9, **{**LOOK, 'warm': (1.18, .84, .62)})
    iron = paint((112, 116, 126), 0, rust=.5, seed=4)
    # Semáforos de brazo y tablero de agujas.
    for x, up in ((520, 1), (1150, 0)):
        sc.tube((x, 0, 6), (x, 172, 6), 4.6, iron, 3.6, sides=10)
        for y in range(18, 168, 13):
            sc.line([(x + 6, y, 10), (x + 15, y, 10)], 1.2, flat(IRON))
        sc.line([(x + 15, 6, 10), (x + 15, 166, 10)], 1.4, flat(IRON))
        a = .5 if up else 0
        sc.quad((x, 154, 11), (x - 46 * math.cos(a), 154 + 46 * math.sin(a), 11), (x - 46 * math.cos(a), 166 + 46 * math.sin(a), 11), (x, 166, 11), stripes((214, 58, 44), (240, 230, 208), 11))
        sc.ball((x + 1, 150, 12), 5, glow((255, 88, 62) if not up else (120, 255, 170)))
    plate(sc, 'PATIO · NO CRUZAR', 598, 112, 10, (250, 232, 190), (150, 46, 38), 8, DARK)
    return join(wall, ground, sc)


# ── Taller ──
def locomotive(sc, x, z):
    """Vapor en reparación, mirando a la izquierda: caldera, cúpulas, cabina con la puerta abierta y ruedas."""
    black, red, brass = paint((72, 74, 92), 46, rust=.35, seed=4), paint((150, 48, 42), 0, rust=.35, seed=6), flat((222, 172, 92))
    sc.tube((x + 40, 104, z), (x + 366, 104, z), 43, black, sides=26)
    sc.tube((x + 14, 104, z), (x + 40, 104, z), 45, paint((58, 58, 72), 0, rust=.4, seed=8), sides=26)
    sc.tube((x + 11, 104, z), (x + 14, 104, z), 34, paint((92, 92, 108), 0, rust=.3, seed=9), 36, sides=22)
    for k in (92, 176, 262, 340):
        sc.tube((x + k, 104, z), (x + k + 6, 104, z), 44.6, brass, sides=26, cap=False)
    sc.tube((x + 66, 140, z), (x + 66, 178, z), 14, black, 17, sides=16)
    sc.tube((x + 66, 178, z), (x + 66, 186, z), 21, brass, 20, sides=16)
    for k, r, tone in ((154, 21, brass), (232, 18, black)):
        sc.tube((x + k, 140, z), (x + k, 160, z), r, tone, sides=18)
        sc.ball((x + k, 160, z), r, tone)
    sc.tube((x + 300, 146, z), (x + 300, 164, z), 4, brass, sides=8)
    sc.ball((x + 300, 167, z), 5.6, brass)
    # Faro, tope y rastrillo.
    sc.box((x + 4, x + 24), (148, 170), (z - 12, z + 12), black)
    sc.tube((x + 4, 159, z), (x + 1, 159, z), 9, glow((255, 238, 180)), sides=14)
    sc.box((x + 4, x + 380), (46, 60), (z - 34, z + 44), red)
    for i in range(6):
        sc.line([(x + 6, 46, z + 42 - i * 12), (x - 20, 6, z + 46 - i * 14)], 2.8, red)
    # Pasarela, barandilla y tubería.
    sc.box((x + 24, x + 380), (74, 79), (z + 30, z + 50), brass)
    sc.line([(x + 40, 124, z + 45), (x + 366, 124, z + 45)], 1.8, brass)
    sc.line([(x + 78, 128, z + 32), (x + 150, 90, z + 45), (x + 330, 90, z + 45)], 3, flat((190, 116, 74)))
    # Ruedas motrices con radios, biela y contrapeso.
    for k, r in ((62, 17), (102, 17), (170, 34), (246, 34), (322, 34)):
        cx, cy = x + k, r + 2
        sc.ring((cx, cy, z + 48), (0, 0, 1), r - 4, 5, paint((150, 146, 158), 0, rust=.3, seed=3), steps=24, squash=1.3)
        for a in np.linspace(0, math.tau, 13 if r > 20 else 9)[:-1]:
            sc.line([(cx, cy, z + 48), (cx + (r - 5) * math.cos(a), cy + (r - 5) * math.sin(a), z + 48)], 1.9 if r > 20 else 1.4, red)
        sc.tube((cx, cy, z + 44), (cx, cy, z + 55), 6 if r > 20 else 4, brass, sides=12)
        if r > 20:
            sc.quad((cx + 8, cy - 26, z + 51), (cx + 27, cy - 12, z + 51), (cx + 22, cy + 6, z + 51), (cx + 10, cy - 8, z + 51), red)
    sc.box((x + 160, x + 334), (24, 33), (z + 56, z + 60), flat((206, 206, 218)))
    sc.box((x + 104, x + 146), (24, 54), (z + 40, z + 60), black)
    sc.box((x + 96, x + 152), (52, 58), (z + 38, z + 62), brass)
    # Cabina: hueco de puerta iluminado, ventanilla y techo.
    cab = paint((58, 88, 84), 40, rust=.35, seed=11)
    a, b = x + 376, x + 486
    sc.box((a, a + 34), (56, 176), (z - 36, z + 44), cab)
    sc.box((b - 16, b), (56, 176), (z - 36, z + 44), cab)
    sc.box((a + 34, b - 16), (152, 176), (z - 36, z + 44), cab)
    sc.quad((a + 34, 56, z - 20), (b - 16, 56, z - 20), (b - 16, 152, z - 20), (a + 34, 152, z - 20), lambda p, n: blend(rgb(70, 40, 34) * np.ones((len(p), 1)), rgb(255, 156, 66), np.exp(-((p[:, 0] - a - 58) / 26) ** 2 - ((p[:, 1] - 84) / 34) ** 2)))
    sc.box((a - 10, b + 14), (176, 184), (z - 44, z + 56), paint((66, 64, 78), 0, rust=.5, seed=7))
    sc.box((a + 6, a + 28), (108, 142), (z + 43, z + 46), glow((255, 206, 128)))
    sc.box((a - 2, b + 8), (44, 56), (z - 34, z + 48), red)
    for i in range(3):
        sc.box((a + 38, b - 20), (8 + i * 15, 12 + i * 15), (z + 46, z + 62 - i * 3), brass)
    plate(sc, '13', a + 5, 74, 15, (255, 220, 140), (124, 34, 36), z + 46, BRASS)
    # Ténder con carbón.
    sc.box((b + 18, b + 118), (40, 118), (z - 30, z + 42), cab)
    sc.box((b + 14, b + 122), (114, 121), (z - 34, z + 46), brass)
    for i in range(26):
        sc.ball((b + 28 + 80 * rand(i), 120 + 13 * math.sin(math.pi * rand(i)), z - 16 + 46 * rand(i, 4)), 7 + 5 * rand(i, 6), flat((52, 48, 60), i, .5))
    for k in (40, 92):
        sc.ring((b + k, 19, z + 44), (0, 0, 1), 14, 5, paint((140, 136, 148), 0, rust=.4, seed=3), steps=20, squash=1.3)


def taller():
    width = 1180
    sc = Scene(width, 330, (0, FOOT), yaw=0, pitch=8, **{**LOOK, 'warm': (1.14, .88, .66)})
    brick = masonry((132, 74, 62), (172, 104, 74), (15, 8), 0, 9)
    wins = [(34, 150), (196, 312), (358, 474), (520, 636), (682, 798), (844, 960), (1006, 1122)]
    C.wall_with_windows(sc, [(a, b, 92, 196) for a, b in wins], 0, 250, brick, 0, width)

    # Cristaleras con el amanecer entrando.
    def dawn(p, n):
        u, v = p[:, 0], (p[:, 1] - 92) / 104
        c = blend(rgb(255, 176, 104) * np.ones((len(p), 1)), rgb(150, 128, 176), v * 1.1)
        c = np.where((v < .3 + .09 * np.sin(u / 27) + .06 * np.sin(u / 11))[:, None], rgb(118, 78, 104) * (.8 + v)[:, None], c)
        pane = np.floor(u / 19) * 3.1 + np.floor((p[:, 1] - 92) / 26) * 7.7
        return c * (.84 + .26 * np.mod(np.sin(pane) * 43.7, 1))[:, None]
    dawn.lit = True
    frame = paint((66, 78, 86), 0, rust=.5, seed=6)
    for a, b in wins:
        sc.quad((a, 92, -8), (b, 92, -8), (b, 196, -8), (a, 196, -8), dawn)
        for k in range(1, 6):
            sc.tube((a + k * (b - a) / 6, 92, -3), (a + k * (b - a) / 6, 196, -3), 1.6, frame)
        for y in (118, 144, 170):
            sc.tube((a, y, -3), (b, y, -3), 1.6, frame)
        sc.box((a - 5, b + 5), (84, 92), (-4, 10), stone((150, 134, 122), seed=5))
        sc.box((a - 5, b + 5), (194, 204), (-4, 8), stone((140, 120, 108), seed=7))
    # Vigas de la grúa puente.
    steel = paint((206, 152, 58), 46, rust=.6, seed=8)
    sc.box((0, width), (212, 230), (20, 34), steel)
    sc.box((0, width), (208, 212), (16, 40), steel)
    for x in (173, 497, 821, 1145):
        sc.box((x - 11, x + 11), (0, 232), (0, 18), paint((86, 92, 104), 0, rust=.6, seed=12))
        sc.box((x - 15, x + 15), (0, 10), (0, 22), flat(DARK))
    # Banco, tablero de herramientas, fragua y torno a la izquierda.
    wood = planks((132, 92, 62), 10, 1, 120, 6)
    sc.box((196, 330), (34, 42), (8, 46), planks((150, 104, 70), 12, 2, 140, 3))
    for x in (206, 314):
        sc.box((x - 5, x + 5), (0, 34), (12, 42), wood)
    sc.box((202, 324), (44, 84), (2, 6), wood)
    for i in range(9):
        x, h = 212 + i * 13, 12 + 14 * rand(i, 3)
        sc.line([(x, 78, 8), (x, 78 - h, 8)], 1.5, flat((186, 188, 200)))
        sc.box((x - 3.4, x + 3.4), (74 - h, 80 - h), (6, 10), flat(((190, 60, 48), (206, 160, 66), (120, 126, 140))[i % 3]))
    sc.box((226, 262), (42, 56), (18, 34), paint((62, 92, 98), 0, rust=.4, seed=3))
    sc.tube((262, 50, 26), (292, 50, 26), 5, flat((190, 190, 204)), sides=10)
    for i, (x, y) in enumerate(((70, 12), (98, 12), (126, 12), (84, 34), (112, 34))):
        sc.ring((x, y + 4, 26), (0, 0, 1), 11, 5, paint((130, 126, 138), 0, rust=.6, seed=30 + i), steps=18, squash=1.3)
        sc.tube((x, y + 4, 24), (x, y + 4, 30), 3.6, flat((90, 84, 96)), sides=10)
    locomotive(sc, 494, 26)
    for x in (112, 330, 660, 984):
        sc.tube((x, 250, 44), (x, 206, 44), 1.4, flat(DARK))
        sc.tube((x, 206, 44), (x, 196, 44), 4, paint((70, 98, 88), 0, rust=.3, seed=2), 17, sides=16)
        sc.ball((x, 194, 44), 6.5, glow((255, 226, 160)))
    plate(sc, 'TALLER DEL EXPRESO', 352, 60, 11, (255, 226, 160), (54, 40, 46), 8, BRASS)
    # Suelo de hormigón manchado, con la vía embutida y bandas de seguridad.
    y, x = np.mgrid[FOOT:H, 0:width].astype(float)
    v = (y - FOOT) / (H - FOOT)
    X, Z = x.ravel(), (150 * v ** .86).ravel()
    c = rgb(126, 116, 114) * (.7 + .34 * grain(X / 24, Z / 8, 5) + .1 * noise(X / 3, Z / 2, 6))[:, None]
    c = np.where(((np.mod(X, 236) < 1.6) | (np.abs(Z - 75) < .6))[:, None], c * .5, c)
    crack = np.abs(noise(X / 40 + noise(X / 9, Z / 6, 4), Z / 14, 17) - .5) < .008
    c = np.where(crack[:, None], c * .55, c)
    c = blend(c, rgb(46, 38, 44) * np.ones_like(c), (grain(X / 38, Z / 11, 25) - .58) * 6)
    band = ((Z > 27) & (Z < 32))
    c = np.where((band & (grain(X / 9, Z / 3, 9) > .34))[:, None], np.where((np.mod(X + Z, 26) < 13)[:, None], rgb(206, 156, 60), rgb(64, 54, 56)), c)
    c = c.reshape(H - FOOT, width, 3) * (.5 + .5 * np.clip(v * 5, 0, 1))[..., None]
    lamps = [(a + 58 + 40, 420, 150, (.5, .3, .12)) for a, b in wins] + [(x, 150, 170, (.34, .24, .12)) for x in (112, 330, 660, 984)] + [(916, 330, 120, (.6, .3, .1))]
    return join(Image.new('RGB', (width, FOOT), (30, 24, 32)), Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)), sc, lamps, (.78, .74, .84))


WORK = dict(vestibulo=vestibulo, anden=anden, terminal=terminal, patio=patio, taller=taller)


def run(name):
    save(WORK[name](), 'tren-' + name + '.webp')


if __name__ == '__main__':
    names = sys.argv[1:] or list(WORK)
    with Pool(min(5, len(names))) as pool:
        pool.map(run, names)
