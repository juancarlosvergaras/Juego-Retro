"""Base militar: el sitio desde el que se sale a cada misión.

    python assets/worlds/build-base.py [piezas…]

  base-militar.webp  1810 × 330, transparente por encima de las construcciones: barracón, taller de mejoras, tablero,
                     armería, torre y pista. El suelo está en la fila 268.
  base-cielo.webp    1500 × 400: anochecer con sierra y mar, para el fondo que se mueve más despacio.
Los carteles, las fichas del tablero, las armas del mostrador, los vehículos y la gente los pinta base-renderer.js.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'sprites'))
from modelo_pixel import Scene, masonry, paint, flat, glow, rgb, noise, grain, blend, stripes  # noqa: E402

# S encoge las construcciones frente a los personajes; PAD es el centro de la pista. Igual que en base.js.
W, H, FLOOR, S, PAD = 1810, 330, 268, .8, 1550
LOOK = dict(sun=(-.42, .74, .52), warm=(1.16, .98, .78), cool=(.42, .45, .62), rim=(.85, .55, .38))
OLIVE, SAND, STEEL, WOOD = (92, 102, 68), (150, 134, 100), (104, 108, 118), (128, 88, 56)


def ribbed(base, step=9, axis=0, seed=4):
    base = np.array(base, float)

    def mat(p, n):
        k = .78 + .34 * np.abs(np.sin(p[:, axis] * math.pi / step))
        c = base * (k * (.82 + .3 * grain(p[:, 0] / 7 + p[:, 2] / 6, p[:, 1] / 6, seed)))[:, None]
        rust = np.clip((grain(p[:, 0] / 12, p[:, 1] / 22, seed + 3) - .64) * 4, 0, .7)
        return blend(c, rgb(120, 74, 46) * np.ones_like(c), rust)
    return mat


def planks(base, step=14, axis=1, seed=8):
    base = np.array(base, float)

    def mat(p, n):
        row = np.floor(p[:, axis] / step)
        other = p[:, 0] if axis == 1 else p[:, 1]
        c = base * (.76 + .3 * noise(row * 3.1, row * 1.7, seed) + .22 * grain(other / 16, row * 2, seed + 1))[:, None]
        return np.where((np.mod(p[:, axis], step) < 1.6)[:, None], c * .5, c)
    return mat


def camo(seed=5):
    tones = [np.array(t, float) for t in ((86, 98, 62), (56, 70, 48), (122, 112, 74), (44, 50, 40))]

    def mat(p, n):
        a, b = noise(p[:, 0] / 22, p[:, 2] / 14 + p[:, 1] / 20, seed), noise(p[:, 0] / 13 + 9, p[:, 2] / 11 + p[:, 1] / 15, seed + 2)
        k = np.where(a > .6, 1, np.where(b > .62, 2, np.where(a < .3, 3, 0)))
        c = np.choose(k[:, None], tones) * (.84 + .3 * grain(p[:, 0] / 3, p[:, 2] / 3 + p[:, 1] / 3, seed + 4))[:, None]
        return c
    return mat


def tin_roof(sc, x0, x1, profile, tone, seed=3, sheet=36, wave=6.4):
    """Tejado de chapas solapadas: cada una con su onda de verdad, su tono, su óxido y su remate desigual.

    `profile` son los puntos (y, z) de la cumbrera al alero."""
    rng = np.random.default_rng(seed)
    n = max(2, round((x1 - x0) / sheet))
    edges = np.linspace(x0, x1, n + 1)
    prof = np.array(profile, float)
    base = np.array(tone, float)
    for k in range(n):
        a, b, drop, lift = edges[k] - 2.4, edges[k + 1] + 2.4, rng.uniform(-3.4, 3.4), 1.3 * (k % 2)
        shade, spot = rng.uniform(.84, 1.12), rng.integers(1, 90)

        def mat(p, nrm, shade=shade, spot=int(spot), a=a, b=b):
            c = base * shade * (.8 + .34 * grain(p[:, 0] / 5, p[:, 1] / 4 + p[:, 2] / 9, spot))[:, None]
            run = np.clip((noise(p[:, 0] / 3.4, p[:, 1] / 26 + p[:, 2] / 40, spot + 2) - .56) * 3.4, 0, .85) * np.clip(1.25 - (p[:, 1] - prof[-1][0]) / 44, .15, 1)
            c = blend(c, rgb(124, 70, 42) * np.ones_like(c), run)
            seam = (p[:, 0] - a < 1.3) | (b - p[:, 0] < 1.1)
            return np.where(seam[:, None], c * .62, c)
        rows = []
        for i, (y, z) in enumerate(prof):
            end = drop if i == len(prof) - 1 else 0
            rows.append([(x, y + lift + 1.5 * math.sin(x * math.tau / wave) - end * .25, z + end) for x in np.linspace(a, b, max(12, round((b - a) / 1.15)))])
        sc.grid(rows, mat)
        # Tornillos con su cerco de óxido.
        for t in (.3, .72):
            j = t * (len(prof) - 1)
            lo = int(j)
            y, z = prof[lo] + (prof[min(lo + 1, len(prof) - 1)] - prof[lo]) * (j - lo)
            for x in (a + 6, (a + b) / 2, b - 6):
                sc.ball((x, y + lift + 2, z + 1.4), 1.1, flat(rgb(58, 48, 44)))


def gutter(sc, x0, x1, y, z, down=()):
    metal = paint((116, 112, 108), 0, rust=.5, seed=6)
    sc.tube((x0, y, z), (x1, y, z), 3.4, metal, sides=14)
    for x in np.arange(x0 + 12, x1 - 6, 46):
        sc.box((x, x + 2.4), (y - 4, y + 5), (z - 4, z + 3.6), paint(STEEL, 0))
    for x, foot in down:
        sc.tube((x, y, z), (x, foot, z - 6), 2.6, metal, sides=12)
        for yy in np.arange(foot + 16, y - 10, 34):
            sc.tube((x, yy, z - 3), (x, yy + 3, z - 3), 3.5, paint(STEEL, 0), sides=12)


def bag(sc, x, y, z, w=26):
    rows = []
    for u in np.linspace(0, 1, 7):
        r = 6.2 * math.sin(math.pi * (.12 + .76 * u)) ** .5
        rows.append([(x + (u - .5) * w, y + 6 + r * math.cos(a), z + r * 1.1 * math.sin(a)) for a in np.linspace(0, math.tau, 11)])
    sc.grid(rows, flat(SAND, seed=int(x + y) % 9, rough=.34))


def sandbags(sc, x0, x1, rows=2, z=26):
    for r in range(rows):
        x = x0 + 13 + (13 if r % 2 else 0)
        while x < x1 - 8 - (13 if r % 2 else 0):
            bag(sc, x, r * 10, z)
            x += 25


def crate(sc, x, y, z, w=34, h=24, d=24, tone=OLIVE):
    sc.box((x, x + w), (y, y + h), (z, z + d), paint(tone, 0, rust=.25, seed=int(x) % 7))
    for yy in (y + 2, y + h - 5):
        sc.box((x - 1, x + w + 1), (yy, yy + 3), (z + d, z + d + 1.5), planks(WOOD, 20))
    sc.box((x + w * .4, x + w * .6), (y + h * .42, y + h * .66), (z + d, z + d + 1.2), flat(rgb(214, 196, 130)))


def scene(w, yaw=0, pitch=7):
    return Scene(round(w * S), H, (0, FLOOR), yaw=yaw, pitch=pitch, scale=S, **LOOK)


def barracks():
    sc = scene(380)
    # Barracón de chapa curva, visto de costado, con su puerta y dos ventanas.
    sc.box((26, 330), (0, 104), (18, 28), planks((112, 116, 84), 15, seed=5))
    sc.box((22, 334), (0, 13), (26, 33), masonry((104, 98, 96), (122, 104, 88), (20, 9), seed=8))
    for x in (24, 118, 200, 326):
        sc.box((x, x + 7), (0, 106), (27, 32), planks((98, 74, 50), 30))
    # Cubierta de medio punto en chapas, con cumbrera, canalón y chimenea.
    arc = [(98 + 60 * math.sin(a), -26 + 72 * math.cos(a)) for a in np.linspace(math.radians(94), math.radians(6), 15)]
    tin_roof(sc, 12, 344, arc, (122, 130, 92), seed=5, sheet=38)
    for x in np.arange(18, 336, 26):
        sc.tube((x, 160, -27), (x + 25, 160, -27), 4, paint((98, 104, 78), 0, rust=.5, seed=int(x) % 9), sides=14)
    gutter(sc, 10, 346, 97, 50, down=((16, 4), (340, 4)))
    sc.tube((74, 142, -2), (74, 186, -2), 6.4, paint((92, 88, 92), 0, rust=.7, seed=2), sides=18)
    for y in (152, 172):
        sc.tube((74, y, -2), (74, y + 3, -2), 7.4, paint(STEEL, 0, rust=.4), sides=18)
    sc.tube((74, 190, -2), (74, 197, -2), 11, paint((82, 78, 84), 0, rust=.6), 2.4, sides=18)
    sc.box((128, 196), (0, 92), (26, 40), paint((78, 84, 62), 0, rust=.3))
    sc.box((136, 188), (0, 82), (39, 42), flat(rgb(26, 24, 30)))
    sc.box((138, 186), (0, 80), (41, 43), planks((104, 92, 62), 12, axis=0))
    sc.ball((180, 40, 44), 2.4, flat(rgb(214, 190, 110)))
    sc.box((122, 202), (92, 99), (22, 52), paint((132, 60, 48), 0, rust=.3))
    for x in (58, 232):
        sc.box((x, x + 48), (34, 74), (28, 35), paint(STEEL, 0, rust=.3))
        sc.box((x + 5, x + 43), (39, 69), (34, 36), glow(rgb(246, 186, 96)))
        sc.box((x + 22, x + 26), (39, 69), (35, 37), flat(rgb(58, 54, 50)))
    sandbags(sc, 30, 112, 2)
    sandbags(sc, 214, 318, 2)
    # Asta con su driza; la tela la mueve base-renderer.js.
    sc.tube((296, 128, 0), (296, 228, 0), 2.6, paint((150, 146, 140), 0, rust=.25), 1.8, sides=12)
    sc.ball((296, 231, 0), 4, paint((206, 168, 76), 0))
    sc.line([(299, 226, 2), (300.5, 180, 3), (299, 136, 2)], .6, flat(rgb(206, 196, 170)))
    return sc.finish(110, ink=(16, 14, 22))


def workshop():
    sc = scene(400)
    # Nave abierta: bancada de entrenamiento, saco y banco de trabajo.
    sc.box((24, 376), (0, 146), (-78, -72), ribbed((92, 90, 88), 12))
    for x in (24, 366):
        sc.box((x, x + 10), (0, 156), (-78, 30), paint((112, 84, 52), 0, rust=.5))
    for x in (24, 190, 366):
        sc.box((x, x + 9), (0, 152), (24, 33), paint((150, 112, 58), 0, rust=.4))
    tin_roof(sc, 8, 392, [(186, -70), (182, -44), (176, -18), (168, 8), (159, 30), (151, 50)], (150, 80, 54), seed=9, sheet=40)
    for x in np.arange(12, 384, 30):
        sc.tube((x, 187, -70), (x + 29, 187, -70), 4, paint((122, 66, 46), 0, rust=.4, seed=int(x) % 7), sides=14)
    gutter(sc, 6, 394, 149, 53, down=((14, 4),))
    # Remiendo clavado y una bombilla colgando.
    sc.quad((262, 160, 32), (300, 160, 32), (298, 172, 4), (264, 172, 4), paint((104, 108, 104), 0, rust=.6, seed=4))
    sc.line([(286, 146, 10), (286, 126, 10)], .8, flat(rgb(40, 36, 42)))
    sc.tube((286, 121, 10), (286, 127, 10), 6.4, paint((70, 80, 66), 0), 2.4, sides=16)
    sc.ball((286, 120, 10), 3, glow(rgb(255, 226, 150)))
    sc.box((12, 388), (146, 153), (40, 46), paint((160, 118, 60), 0, rust=.3))
    # Saco de boxeo.
    sc.line([(84, 150, -16), (84, 112, -16)], 1.4, paint(STEEL, 0))
    sc.tube((84, 60, -16), (84, 112, -16), 13, paint((142, 48, 42), 0, rust=.2), sides=18)
    for y in (68, 104):
        sc.tube((84, y, -16), (84, y + 4, -16), 13.6, flat(rgb(52, 44, 48)), sides=18)
    # Banco de pesas y barra.
    sc.box((112, 172), (16, 24), (-24, -4), paint((60, 62, 74), 0))
    for x in (118, 162):
        sc.box((x, x + 5), (0, 16), (-20, -8), paint(STEEL, 0))
    sc.box((158, 163), (16, 60), (-22, -17), paint(STEEL, 0))
    sc.tube((160, 58, -58), (160, 58, 18), 1.8, paint((170, 174, 186), 0))
    for z in (-54, -46, 8, 16):
        sc.tube((160, 58, z - 2), (160, 58, z + 2), 13, flat(rgb(46, 46, 56)), sides=18)
    # Banco de trabajo con mostrador al frente.
    sc.box((232, 352), (0, 40), (-6, 24), planks((116, 82, 54), 13))
    sc.box((226, 358), (40, 46), (-10, 30), planks((156, 112, 70), 30, axis=0))
    sc.box((240, 268), (46, 62), (-2, 14), paint((74, 96, 104), 0, rust=.2))
    sc.box((244, 264), (50, 58), (14, 15), glow(rgb(118, 226, 208)))
    sc.tube((292, 46, 6), (292, 60, 6), 5, paint((166, 60, 48), 0), sides=14)
    sc.box((308, 344), (46, 52), (0, 18), paint((184, 150, 64), 0))
    # Panel de herramientas y mochila propulsora colgada.
    sc.box((222, 360), (74, 132), (-72, -70), planks((98, 74, 52), 16))
    for i, x in enumerate((236, 252, 268, 284)):
        sc.box((x, x + 4), (88 + 4 * (i % 2), 122), (-70, -67), paint((176, 178, 188), 0))
        sc.box((x - 3, x + 7), (116, 124), (-70, -66), paint((150, 54, 46), 0))
    for x in (312, 334):
        sc.tube((x, 86, -62), (x, 118, -62), 8, paint((170, 140, 60), 0, rust=.2), sides=14)
        sc.ball((x, 119, -62), 8, paint((196, 164, 76), 0))
    crate(sc, 36, 0, -60, 34, 28, 26)
    return sc.finish(130, ink=(16, 14, 22))


def board():
    sc = scene(400)
    # Tablero de corcho enorme bajo una red de camuflaje.
    for x in (30, 360):
        sc.tube((x, 0, 0), (x, 214, 0), 5, planks(WOOD, 20))
    sc.tube((22, 210, 2), (372, 210, 2), 4, planks(WOOD, 20))
    rows = []
    for j, z in enumerate(np.linspace(-60, 56, 9)):
        rows.append([(x, 222 - 20 * ((z + 6) / 60) ** 2 - 7 * math.sin((x - 10) / 380 * math.pi) - 3 * math.sin(x / 21 + j), z) for x in np.linspace(4, 396, 34)])
    sc.grid(rows, camo())
    sc.box((40, 352), (44, 192), (-6, 2), planks((120, 84, 54), 20))
    cork = np.array((178, 134, 88), float)
    sc.box((50, 342), (54, 182), (1, 4), lambda p, n: cork * (.72 + .5 * noise(p[:, 0] / 2.4, p[:, 1] / 2.4, 5) * grain(p[:, 0] / 14, p[:, 1] / 12, 6) + .1)[:, None])
    for a, b in (((40, 352), (184, 192)), ((40, 352), (44, 53))):
        sc.box(a, b, (2, 8), planks((146, 104, 64), 40, axis=0))
    for x in (40, 344):
        sc.box((x, x + 8), (44, 192), (2, 8), planks((146, 104, 64), 24))
    # Dos lámparas sobre el corcho.
    for x in (124, 268):
        sc.line([(x, 208, 4), (x, 200, 26)], 1.6, paint(STEEL, 0))
        sc.box((x - 14, x + 14), (194, 201), (18, 34), paint((62, 72, 60), 0))
        sc.box((x - 11, x + 11), (191, 194), (20, 32), glow(rgb(255, 224, 150)))
    crate(sc, 366, 0, -10, 28, 22, 22, (112, 92, 58))
    return sc.finish(130, ink=(16, 14, 22))


def armory():
    sc = scene(420)
    # Contenedor blindado con mostrador abatible y panoplia al fondo.
    sc.box((20, 398), (0, 158), (-86, -80), flat(rgb(48, 50, 60)))
    sc.box((20, 34), (0, 158), (-86, 24), ribbed((86, 98, 74), 9))
    sc.box((384, 398), (0, 158), (-86, 24), ribbed((86, 98, 74), 9))
    sc.box((20, 398), (148, 154), (-86, 28), ribbed((94, 106, 80), 9))
    tin_roof(sc, 12, 406, [(176, -80), (173, -52), (168, -24), (162, 6), (156, 36)], (104, 116, 86), seed=14, sheet=44)
    gutter(sc, 10, 408, 154, 40, down=((402, 4),))
    # Extractor y antena sobre la cubierta.
    sc.tube((86, 166, -20), (86, 186, -20), 9, paint(STEEL, 0, rust=.5), sides=18)
    for y in (174, 180):
        sc.tube((86, y, -20), (86, y + 2, -20), 10.6, flat(rgb(52, 50, 58)), sides=18)
    sc.ball((86, 188, -20), 9.6, paint((132, 136, 142), 0, rust=.4))
    sc.tube((344, 166, -30), (344, 214, -30), 1.6, paint(STEEL, 0))
    for y, w in ((190, 15), (199, 11), (208, 7)):
        sc.tube((344 - w, y, -30), (344 + w, y, -30), 1, paint(STEEL, 0))
    sc.box((20, 398), (0, 46), (14, 26), ribbed((94, 106, 80), 9))
    sc.box((34, 384), (46, 53), (6, 40), paint((132, 124, 108), 0, rust=.35))
    sc.box((34, 384), (122, 150), (18, 25), ribbed((94, 106, 80), 9))
    sc.box((44, 374), (60, 146), (-80, -77), planks((82, 66, 54), 14))
    for x in (124, 209, 294):
        sc.box((x, x + 4), (60, 146), (-78, -73), paint(STEEL, 0))
    sc.box((44, 374), (101, 105), (-78, -72), paint(STEEL, 0))
    # Persiana levantada y rayas de aviso.
    sc.box((34, 384), (116, 123), (20, 30), stripes((214, 168, 58), (40, 38, 46), 11))
    for x, h in ((40, 26), (352, 18)):
        sc.box((x, x + 26), (53, 53 + h), (10, 30), paint((104, 84, 56), 0, rust=.2))
    crate(sc, 402 - 60, 0, 34, 40, 26, 24)
    crate(sc, 402 - 52, 26, 36, 32, 20, 20, (118, 72, 52))
    sandbags(sc, 26, 120, 2, 44)
    return sc.finish(130, ink=(16, 14, 22))


def tower():
    sc = scene(220)
    leg = planks(WOOD, 26)
    for x in (52, 158):
        for z in (-50, 10):
            sc.tube((x + (6 if x < 100 else -6), 0, z), (x, 196, z), 4.4, leg)
    for a, b in (((56, 20), (156, 100)), ((156, 20), (56, 100)), ((54, 104), (158, 184)), ((158, 104), (54, 184))):
        sc.tube((*a, 12), (*b, 12), 2.4, leg)
    sc.box((36, 174), (196, 204), (-62, 24), planks((140, 98, 60), 16, axis=0))
    sc.box((36, 174), (204, 236), (18, 23), planks((112, 90, 60), 10))
    for x in (42, 164):
        for z in (-56, 16):
            sc.tube((x, 204, z), (x, 280, z), 2.8, leg)
    tin_roof(sc, 24, 186, [(300, -30), (297, -12), (291, 8), (283, 28), (276, 42)], (112, 120, 86), seed=21, sheet=32)
    for x in np.arange(28, 180, 26):
        sc.tube((x, 301, -30), (x + 25, 301, -30), 3.6, paint((92, 98, 74), 0, rust=.5, seed=int(x) % 9), sides=14)
    for x in (42, 164):
        sc.line([(x, 262, 16), (x + (18 if x < 100 else -18), 279, 16)], 2, leg)
    sc.tube((92, 246, 26), (118, 238, 34), 11, paint((92, 96, 106), 0), 13, sides=18)
    sc.tube((118, 238, 34), (121, 237, 35), 11.5, glow(rgb(255, 240, 196)), sides=18)
    # Antena y su caseta.
    sc.box((186, 214), (0, 40), (-30, 0), paint(STEEL, 0, rust=.4))
    return sc.finish(96, ink=(16, 14, 22))


def apron():
    sc = scene(676)
    # Valla de la pista, manga de viento, bidones y cajas.
    post = paint(STEEL, 0, rust=.4)
    for x in range(8, 676, 62):
        sc.tube((x, 0, -70), (x, 84, -70), 2.2, post)
    for y in (30, 82):
        sc.tube((0, y, -70), (676, y, -70), 1.4, post)
    for x in range(0, 638, 14):
        sc.line([(x, 4, -70), (x + 40, 80, -70)], .5, flat(rgb(96, 98, 110)))
        sc.line([(x + 40, 4, -70), (x, 80, -70)], .5, flat(rgb(84, 86, 98)))
    for x, tone in ((36, (134, 66, 48)), (64, (84, 96, 66)), (50, (150, 118, 54))):
        y = 36 if x == 50 else 0
        sc.tube((x, y, -34), (x, y + 34, -34), 13, paint(tone, 0, rust=.4), sides=18)
        for yy in (10, 23):
            sc.tube((x, y + yy, -34), (x, y + yy + 2, -34), 13.6, post, sides=18)
    crate(sc, 622, 0, -40, 42, 30, 28)
    crate(sc, 628, 30, -38, 30, 22, 22, (118, 72, 52))
    sc.tube((606, 0, -44), (606, 150, -44), 2.2, post)
    sc.tube((606, 146, -44), (562, 138, -44), 10, stripes((206, 92, 48), (226, 214, 188), 9, 0), 5, sides=14)
    return sc.finish(110, ink=(16, 14, 22))


PIECES = {'barracks': (barracks, -8), 'workshop': (workshop, 276), 'board': (board, 576), 'armory': (armory, 925), 'tower': (tower, 1236), 'apron': (apron, 1270)}


def make(name):
    return name, PIECES[name][0]()


def ground():
    yy, xx = np.mgrid[FLOOR:H, 0:W].astype(float)
    c = rgb(118, 112, 106) * (.66 + .46 * grain(xx / 11, yy / 5, 5))[..., None]
    persp = (yy - FLOOR) / (H - FLOOR)
    joint = np.abs(np.mod(xx - (xx - W / 2) * persp * .06, 96) - 48) > 47
    c = np.where((joint | (np.abs(yy - FLOOR - 26) < 1))[..., None], c * .56, c)
    # Línea amarilla y pista pintada.
    line = (np.abs(yy - FLOOR - 46) < 2.4) & (np.mod(xx, 64) < 42) & (xx > PAD - 250)
    c = np.where((line & (noise(xx / 3, yy / 3, 4) > .24))[..., None], rgb(206, 164, 66), c)
    ring = ((xx - PAD) / 196) ** 2 + ((yy - FLOOR - 14) / 11) ** 2
    pad = ((ring < 1) & (ring > .78)) | ((np.abs(xx - PAD) > 38) & (np.abs(xx - PAD) < 54) & (np.abs(yy - FLOOR - 14) < 6)) | ((np.abs(xx - PAD) < 46) & (np.abs(yy - FLOOR - 14) < 1.6))
    c = np.where((pad & (noise(xx / 2.4, yy / 2.4, 9) > .2))[..., None], rgb(214, 204, 184), c)
    wet = np.clip((noise(xx / 80, yy / 13, 9) - .6) * 6, 0, 1)[..., None]
    c = c * (1 - wet * .5) + np.array((92, 84, 112)) * wet * .5
    c *= np.linspace(1.1, .44, H - FLOOR)[:, None, None]
    c[:2] *= 1.35
    return c.clip(0, 255).astype('uint8')


def sky():
    w, h = 1500, 400
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    stops = [(0, (30, 34, 66)), (.34, (74, 56, 98)), (.62, (168, 86, 96)), (.82, (238, 146, 92)), (1, (252, 200, 124))]
    u = yy / h
    c = np.zeros((h, w, 3))
    for k in range(3):
        c[..., k] = np.interp(np.floor(u * 40) / 40, [s[0] for s in stops], [s[1][k] for s in stops])
    cloud = np.clip((noise(xx / 120, yy / 15, 3) * .7 + noise(xx / 44, yy / 9, 8) * .4 - .62) * 4, 0, 1)
    c = c * (1 - .5 * cloud[..., None]) + np.array((255, 168, 122)) * (.5 * cloud * (.35 + .65 * u))[..., None]
    im = Image.fromarray(c.clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(4)
    for _ in range(90):
        x, y = rng.integers(0, w), rng.integers(0, 130)
        d.point((x, y), fill=(226, 220, 236))
    d.ellipse((1036, 262, 1094, 320), fill=(255, 232, 170))
    for base, amp, tone, seed in ((330, 74, (96, 66, 92), 3), (352, 48, (62, 50, 74), 9)):
        line = [base - amp * (float(noise(np.array([x / 130]), np.array([seed * 7.3]), seed)[0]) + .32 * float(noise(np.array([x / 34]), np.array([seed * 2.1]), seed + 1)[0])) for x in range(0, w + 6, 6)]
        d.polygon([(0, h)] + [(i * 6, y) for i, y in enumerate(line)] + [(w, h)], fill=tone)
        for i, y in enumerate(line[:-1]):
            d.line([(i * 6, y), (i * 6 + 6, line[i + 1])], fill=tuple(min(255, t + 46) for t in tone), width=2)
    return im


def main():
    wanted = sys.argv[1:] or list(PIECES)
    with Pool(6) as pool:
        done = dict(pool.map(make, wanted))
    page = Image.new('RGBA', (W, H))
    page.paste(Image.fromarray(ground()).convert('RGBA'), (0, FLOOR))
    for name in ('tower', 'apron', 'barracks', 'workshop', 'board', 'armory'):
        if name in done:
            x = PIECES[name][1]
            page.alpha_composite(done[name].crop((max(0, -x), 0, min(done[name].width, W - x), H)), (max(0, x), 0))
    page.save(HERE / 'base-militar.webp', quality=92, method=5, exact=False)
    sky().save(HERE / 'base-cielo.webp', quality=90, method=5)
    print(page.size, (HERE / 'base-militar.webp').stat().st_size, (HERE / 'base-cielo.webp').stat().st_size)


if __name__ == '__main__':
    main()
