"""Base militar de Cap Dollar.

    python assets/worlds/build-base.py [exterior] [sala] [fondo] [barcos]

  base-militar.webp   2440 × 400   puerto, cuartel, armería y pista (transparente donde se ve el cielo)
  base-cuartel.webp    900 × 400   la sala del cuartel, con el tablero
  base-cielo.webp     1400 × 400   atardecer cubierto · base-lejos.webp 1900 × 300  ciudad en ruinas
  base-barcos.webp     patrullera, remolcador y lancha neumática (recortes en base-renderer.js)
Las medidas (W, H, FLOOR, PAD…) son las de base.js. La gente pisa en FLOOR; los edificios se apoyan en BACK, un poco más
atrás, para que se vea que se camina por delante de ellos.
"""
import importlib.util
import math
import re
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'sprites'))
from modelo_pixel import Scene, masonry, paint, planks, flat, glow, rgb, noise, grain, blend  # noqa: E402


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


G = module('guarida', HERE / 'build-guarida.py')
L = module('letra', HERE.parent / 'fonts' / 'build-letra.py')
W, H, FLOOR, BACK, PAD, ROOM = 2440, 400, 318, 306, 2060, 900
QUAY, HQ, ARM, TOWER = 640, 960, 1440, 1762
LOOK = dict(sun=(-.42, .66, .6), warm=(1.16, 1.0, .82), cool=(.5, .5, .62), rim=(1.0, .66, .42))
INK = (15, 12, 18)
IRON, RUST = paint((104, 100, 108), 0, rust=.5, seed=4), paint((132, 78, 56), 30, rust=.8, seed=8)
OLIVE, DARKO = paint((96, 104, 72), 0, rust=.45, seed=5), paint((66, 72, 52), 0, rust=.4, seed=9)
WOOD, OLD, DARKW = planks((134, 98, 66), 8, axis=0, length=70, seed=4), planks((108, 80, 58), 7, axis=1, length=58, seed=9), planks((72, 54, 44), 9, axis=1, length=66, seed=12)
LOG = planks((92, 68, 50), 5, axis=1, length=90, seed=15)
CONCRETE = paint((136, 130, 126), 44, rust=.2, seed=11)


def text(im, x, y, s, tone, size=1, shade=None):
    """Letras de la interfaz pintadas a mano sobre una pieza."""
    d = ImageDraw.Draw(im)
    for ch in s:
        if ch == ' ':
            x += 4 * size
            continue
        on, w = L.cells(ch)
        for cx, cy in on:
            for off, c in ((1, shade), (0, tone)):
                if c:
                    d.rectangle([x + cx * size + off, y + cy * size + off, x + cx * size + size - 1 + off, y + cy * size + size - 1 + off], fill=c)
        x += (w + 1) * size
    return x


def width_of(s, size=1):
    return sum(4 if c == ' ' else L.cells(c)[1] + 1 for c in s) * size


class Page:
    def __init__(self, w, h=H):
        self.im = Image.new('RGBA', (w, h))

    def put(self, cx, cy, w, h, draw, yaw=0, pitch=7, after=None, colors=96, scale=1):
        sc = Scene(2 * w, h + 40, (w, h), yaw=yaw, pitch=pitch, scale=scale, **LOOK)
        draw(sc)
        art = sc.finish(colors, ink=INK)
        if after:
            after(art, w, h)
        x, y = cx - w, cy - h
        a, b = max(0, -x), max(0, -y)
        self.im.alpha_composite(art.crop((a, b, art.width, art.height)), (x + a, y + b))


# ── Piezas ──
def bag(sc, x, y, z, w=22, tone=(150, 134, 104), seed=0):
    rows = []
    for u in np.linspace(0, math.pi, 9):
        rows.append([(x + math.cos(u) * w * .56, y + 5 + 5.4 * math.sin(u) ** .6 * math.cos(v), z + 7.5 * math.sin(u) ** .6 * math.sin(v)) for v in np.linspace(0, math.tau, 13)])
    base = flat(rgb(*tone), seed=seed, rough=.45)

    def mat(p, n):
        c = base(p, n)
        return np.where((np.abs(np.mod(p[:, 0] - x + 40, 5) - 2.5) < .5)[:, None], c * .86, c)
    sc.grid(rows, mat)


def bags(sc, x0, x1, rows, z=8, y=0, seed=0, step=20):
    for r in range(rows):
        inset = r * 8
        for k, x in enumerate(np.arange(x0 + inset + (r % 2) * step / 2, x1 - inset, step)):
            bag(sc, x + 8, y + r * 8.6, z + (k % 2) * 1.2, 24, (150 - 9 * ((k * 7 + r + seed) % 4), 134 - 8 * ((k * 7 + r + seed) % 4), 104), k + r * 9 + seed)


def coil(sc, x, y, z, r, t):
    rows = [[(x + (r + t * math.cos(v)) * math.cos(u), y + t * math.sin(v), z + (r + t * math.cos(v)) * math.sin(u)) for v in np.linspace(0, math.tau, 8)] for u in np.linspace(0, math.tau, 23)]
    sc.grid(rows, flat(rgb(188, 164, 116), rough=.4))


def coil_tyre(sc, x, y, z, r=11, t=3.8):
    rows = [[(x + (r + t * math.cos(v)) * math.cos(u), y + t * math.sin(v), z + (r + t * math.cos(v)) * math.sin(u)) for v in np.linspace(0, math.tau, 9)] for u in np.linspace(0, math.tau, 25)]
    sc.grid(rows, flat(rgb(50, 48, 54), rough=.5))


def crate(sc, x, y, z, w, h, d, tone=None, band=True):
    m = tone or planks((132, 98, 64), 7, axis=1, length=40, seed=int(x) % 9)
    sc.box((x, x + w), (y, y + h), (z, z + d), m)
    if band:
        for a in (x, x + w - 3.4):
            sc.box((a, a + 3.4), (y, y + h), (z + d, z + d + 1.4), OLD)
        for b in (y, y + h - 3.4):
            sc.box((x, x + w), (b, b + 3.4), (z + d, z + d + 1.6), OLD)


def ammo_box(sc, x, y, z, w, h, d, seed=1):
    m = paint((88, 100, 66), 0, rust=.4, seed=seed)
    sc.box((x, x + w), (y, y + h), (z, z + d), m)
    sc.box((x - 1, x + w + 1), (y + h - 5, y + h), (z - 1, z + d + 1), paint((104, 116, 78), 0, rust=.3, seed=seed + 1))
    for a in (x + w * .2, x + w * .7):
        sc.box((a, a + 4), (y + h - 8, y + h - 3), (z + d, z + d + 2), IRON)
    for a in np.arange(x + 6, x + w - 8, 4):
        sc.box((a, a + 2), (y + 5, y + 8), (z + d, z + d + .6), flat(rgb(206, 194, 140)))


def drum(sc, x, y=0, z=0, tone=(96, 84, 60), r=9.5, h=27, seed=1):
    m = paint(tone, 0, rust=.75, seed=seed)
    sc.tube((x, y, z), (x, y + h, z), r, m, sides=22)
    for q in (0, .34, .67, .94):
        sc.tube((x, y + h * q, z), (x, y + h * q + 1.8, z), r + .9, IRON, sides=22)


def lamp(sc, x, y, z=10, r=5):
    sc.tube((x, y + 7, z), (x, y + 11, z), 1.6, IRON, sides=8)
    sc.tube((x, y + 5, z), (x, y + 8, z), r, IRON, r * .5, sides=14)
    sc.tube((x, y - 4, z), (x, y + 5, z), r * .72, glow(rgb(255, 214, 128)), sides=12)
    for a in np.linspace(0, math.tau, 5)[:-1]:
        q = (x + math.cos(a) * r * .84, z + math.sin(a) * r * .84)
        sc.tube((q[0], y - 5, q[1]), (q[0], y + 6, q[1]), .6, IRON, sides=5)
    sc.tube((x, y - 6, z), (x, y - 4, z), r * .9, IRON, sides=14)


def tin(sc, x0, x1, prof, tone, seed=3, sheet=30, wave=6.2):
    """Chapas onduladas solapadas, cada una con su tono, su óxido y su borde."""
    rng = np.random.default_rng(seed)
    n = max(1, round((x1 - x0) / sheet))
    edges = np.linspace(x0, x1, n + 1)
    prof = np.array(prof, float)
    for k in range(n):
        a, b, drop, shade, spot = edges[k] - 2, edges[k + 1] + 2, rng.uniform(-3, 3), rng.uniform(.82, 1.12), int(rng.integers(1, 90))

        def mat(p, nrm, a=a, b=b, shade=shade, spot=spot):
            c = np.array(tone, float) * shade * (.8 + .34 * grain(p[:, 0] / 5, p[:, 1] / 4 + p[:, 2] / 9, spot))[:, None]
            run = np.clip((noise(p[:, 0] / 3.4, p[:, 1] / 26 + p[:, 2] / 40, spot + 2) - .5) * 3.6, 0, .9)
            c = blend(c, rgb(124, 70, 42) * np.ones_like(c), run)
            return np.where(((p[:, 0] - a < 1.2) | (b - p[:, 0] < 1))[:, None], c * .6, c)
        rows = [[(x, y + 1.2 * (k % 2) + 1.4 * math.sin(x * math.tau / wave) - (drop * .3 if i == len(prof) - 1 else 0), z + (drop if i == len(prof) - 1 else 0)) for x in np.linspace(a, b, max(10, round((b - a) / 1.2)))] for i, (y, z) in enumerate(prof)]
        sc.grid(rows, mat)


def ruined(tone, brick, seed, cover=.5):
    """Revoque que se cae y deja ver el ladrillo."""
    wall = masonry(brick, tuple(v * 1.18 for v in brick), (13, 7), seed=seed)

    def mat(p, n):
        b = wall(p, n)
        c = np.array(tone, float) * (.78 + .4 * grain(p[:, 0] / 7, p[:, 1] / 6, seed))[:, None]
        drip = np.clip((noise(p[:, 0] / 3, p[:, 1] / 40, seed + 4) - .6) * 3, 0, .5)
        c = c * (1 - drip)[:, None]
        q = noise(p[:, 0] / 26, p[:, 1] / 19, seed + 2) * .72 + noise(p[:, 0] / 7, p[:, 1] / 6, seed + 3) * .28
        edge = np.abs(q - cover) < .02
        return np.where(edge[:, None], c * .5, np.where((q > cover)[:, None], c, b * .92))
    return mat


def window(sc, x, y, w=36, h=42, z=0, lit=True, boards=False):
    sc.box((x - 4, x + w + 4), (y - 5, y), (z - 2, z + 6), CONCRETE)
    sc.box((x - 4, x + w + 4), (y + h, y + h + 6), (z - 2, z + 5), CONCRETE)
    sc.box((x, x + w), (y, y + h), (z - 1, z + .6), glow(rgb(236, 168, 88)) if lit else flat(rgb(38, 40, 54)))
    if lit:
        sc.box((x + 3, x + w * .42), (y + 3, y + h * .6), (z + .6, z + .8), glow(rgb(252, 208, 132)))
        sc.box((x + w * .62, x + w - 5), (y, y + h * .34), (z + .6, z + .9), glow(rgb(150, 92, 58)))
    for a in (x - 1, x + w / 2 - 1.5, x + w - 2):
        sc.box((a, a + 3), (y, y + h), (z + .5, z + 3), OLD)
    sc.box((x, x + w), (y + h * .52, y + h * .52 + 2.6), (z + .5, z + 3), OLD)
    if boards:
        for k, t in enumerate((.12, .42, .7)):
            sc.quad((x - 7, y + h * t, z + 5), (x + w + 7, y + h * t + (5 if k % 2 else -4), z + 5), (x + w + 7, y + h * t + 9 + (5 if k % 2 else -4), z + 5), (x - 7, y + h * t + 9, z + 5), WOOD)


def hq(sc):
    stone = masonry((116, 112, 110), (142, 122, 100), (25, 14), moss=.8, seed=41)
    big = masonry((92, 90, 94), (116, 100, 86), (34, 17), moss=1, seed=17)
    sc.box((-212, 212), (0, 150), (-60, 0), stone)
    sc.box((-220, 220), (0, 18), (-60, 8), big, taper=2)
    for x in (-214, -74, 62, 200):
        sc.box((x, x + 15), (16, 150), (-10, 7), masonry((132, 124, 116), (150, 128, 104), (15, 16), seed=int(x) % 30 + 5))
    sc.box((-150, 206), (152, 224), (-60, -8), ruined((146, 134, 112), (112, 74, 62), 23, .46))
    sc.box((-222, 224), (147, 158), (-62, 13), CONCRETE)
    sc.box((-158, 214), (222, 233), (-62, 2), CONCRETE)
    bags(sc, -150, 214, 1, z=-8, y=232, seed=4)
    # Puerta de acero, escalones, farol y rótulo.
    sc.box((-38, 38), (0, 106), (-6, 9), CONCRETE)
    sc.box((-30, 30), (4, 98), (8, 11), paint((80, 90, 70), 15, rust=.7, seed=7))
    for y in (22, 52, 82):
        sc.box((-30, 30), (y, y + 4), (11, 13), IRON)
    sc.box((-13, 13), (66, 76), (11, 13.6), IRON)
    sc.box((-10, 10), (69, 73), (13.6, 14), glow(rgb(255, 198, 110)))
    sc.ring((17, 44, 14), (0, 0, 1), 6.4, 1.3, RUST, steps=18, sides=6)
    for k in range(3):
        sc.box((-46 + k * 4, 46 - k * 4), (k * 2.6, k * 2.6 + 2.6), (8, 28 - k * 6), CONCRETE)
    sc.box((-52, 52), (110, 136), (0, 10), planks((86, 68, 52), 11, axis=1, length=90, seed=3))
    for x in (-56, 56):
        sc.tube((x, 104, 2), (x, 112, 14), 1.6, IRON, sides=8)
        lamp(sc, x, 94, 14, 6)
    window(sc, -186, 58)
    window(sc, -126, 58)
    window(sc, 92, 58)
    window(sc, 150, 58, lit=False, boards=True)
    for x in (-186, -126, 92):
        for k in range(5):
            sc.tube((x + 3 + k * 7.5, 56, 6), (x + 3 + k * 7.5, 102, 6), 1.1, IRON, sides=6)
    for i, x in enumerate((-126, -64, 72, 134)):
        window(sc, x, 172, 32, 34, z=-8, lit=i in (1, 2), boards=i == 3)
    # Balcón con baranda y mástil.
    sc.box((-34, 58), (156, 160), (-8, 22), WOOD)
    for x in np.arange(-32, 60, 11):
        sc.tube((x, 160, 20), (x, 180, 20), 1, IRON, sides=6)
    sc.tube((-34, 180, 20), (58, 180, 20), 1.5, IRON, sides=8)
    for x in (-26, 50):
        sc.line([(x, 156, 18), (x, 142, 2)], 2, IRON)
    # Terraza: depósito de agua, sacos y foco.
    bags(sc, -220, -152, 2, z=4, y=157, seed=8)
    for x in (-204, -172):
        sc.box((x, x + 4), (158, 184), (-30, -26), OLD)
    sc.tube((-186, 184, -30), (-186, 216, -30), 21, planks((112, 84, 62), 6, axis=0, length=50, seed=6), sides=26)
    for y in (187, 200, 212):
        sc.tube((-186, y, -30), (-186, y + 2.4, -30), 21.8, IRON, sides=26)
    sc.tube((-186, 216, -30), (-186, 226, -30), 23, RUST, 3, sides=26)
    # Azotea: antena de celosía, parabólica, chimenea y cables.
    for x in (150, 162):
        sc.tube((x, 232, -30), (156, 296, -30), 1.6, RUST, 1, sides=6)
    for k in range(6):
        y, q = 236 + k * 10, 6 * (1 - k / 7)
        sc.line([(156 - q, y, -29), (156 + q * .8, y + 10, -29)], .8, IRON)
        sc.line([(156 + q, y, -29), (156 - q * .8, y + 10, -29)], .8, IRON)
    for y, w in ((280, 16), (287, 11)):
        sc.tube((156 - w, y, -30), (156 + w, y, -30), .9, IRON, sides=6)
    rows = [[(92 + 15 * u * math.cos(v) * .82, 250 + 15 * u * math.sin(v), -20 + 7 * u * u + 7 * u * math.cos(v)) for v in np.linspace(0, math.tau, 21)] for u in np.linspace(0, 1, 6)]
    sc.grid(rows, paint((150, 146, 140), 0, rust=.5, seed=2))
    sc.tube((92, 232, -24), (92, 250, -21), 2.2, IRON, sides=8)
    sc.tube((92, 250, -20), (99, 252, -4), 1, IRON, sides=6)
    sc.tube((-104, 230, -30), (-104, 256, -30), 6, RUST, sides=14)
    sc.tube((-104, 258, -30), (-104, 263, -30), 9.6, IRON, 2, sides=14)
    for x in (-218, 74):
        sc.tube((x, 20, 9), (x, 146, 9), 3, RUST, sides=10)
        for y in (40, 84, 126):
            sc.tube((x, y, 9), (x, y + 3, 9), 4, IRON, sides=10)
    bags(sc, -124, -50, 3, z=18, seed=2)
    bags(sc, 52, 126, 3, z=18, seed=5)
    sc.quad((112, 20, 9.4), (136, 21, 9.4), (135, 52, 9.4), (111, 51, 9.4), flat(rgb(190, 176, 146), rough=.4))
    for y in (28, 34, 40):
        sc.box((115, 131), (y, y + 1.6), (9.4, 9.8), flat(rgb(86, 70, 60)))


def armory(sc):
    plinth = masonry((104, 100, 100), (124, 108, 92), (24, 9), moss=1, seed=23)
    sc.box((-204, 204), (0, 11), (-56, 15), plinth, taper=1)
    sc.box((-194, 194), (11, 158), (-56, -50), DARKW)
    # Panel perforado con las armas (las pinta el juego) y estantes.
    def peg(p, n):
        c = rgb(112, 84, 60) * (.8 + .34 * grain(p[:, 0] / 8, p[:, 1] / 6, 6))[:, None]
        hole = (np.mod(p[:, 0], 6) < 1.3) & (np.mod(p[:, 1], 6) < 1.3)
        return np.where(hole[:, None], c * .45, c)
    sc.box((-70, 134), (44, 146), (-50, -46), peg)
    sc.box((-74, 138), (40, 45), (-50, -43), WOOD)
    sc.box((-74, 138), (145, 150), (-50, -43), WOOD)
    for y in (62, 94, 124):
        sc.box((-190, -80), (y, y + 4), (-48, -22), WOOD)
    helmet = paint((86, 94, 64), 0, rust=.3, seed=3)
    for x in (-170, -136):
        rows = [[(x + 13 * math.sin(u) * math.cos(v), 128 + 13 * math.cos(u), -34 + 11 * math.sin(u) * math.sin(v)) for v in np.linspace(0, math.tau, 17)] for u in np.linspace(0, math.pi / 2, 8)]
        sc.grid(rows, helmet)
        sc.tube((x, 127, -34), (x, 129.6, -34), 14.6, DARKO, sides=20)
    for k, (x, h, t) in enumerate(((-112, 16, (128, 62, 46)), (-100, 12, (96, 104, 74)), (-90, 18, (150, 124, 70)))):
        sc.tube((x, 128, -34), (x, 128 + h, -34), 4.6, paint(t, 0, rust=.4, seed=k), sides=14)
    for k, x in enumerate((-184, -160, -132, -106)):
        ammo_box(sc, x, 98, -44, 20 if k % 2 else 22, 14 + k % 3 * 3, 16, k)
    for k, x in enumerate((-186, -150, -114)):
        crate(sc, x, 66, -44, 30, 20 + k % 2 * 4, 18)
    ammo_box(sc, -192, 11, -16, 62, 24, 26, 3)
    ammo_box(sc, -184, 35, -14, 48, 20, 22, 6)
    ammo_box(sc, -124, 11, -14, 44, 21, 24, 8)
    # Mostrador.
    sc.box((-72, 132), (11, 41), (-8, 14), planks((98, 72, 52), 11, axis=1, length=74, seed=21))
    for x in (-72, -6, 60, 126):
        sc.box((x, x + 7), (11, 41), (14, 17), OLD)
    sc.box((-78, 138), (41, 46), (-12, 21), WOOD)
    sc.box((-62, -34), (46, 60), (-4, 12), paint((112, 104, 92), 0, rust=.5, seed=6))
    sc.box((-58, -40), (50, 57), (12, 12.6), glow(rgb(190, 206, 160)))
    for k, (x, t) in enumerate(((-24, (160, 60, 44)), (118, (164, 60, 44)), (127, (94, 104, 72)), (-14, (132, 124, 100)))):
        sc.tube((x, 46, 4), (x, 58 + k % 2 * 3, 4), 4, paint(t, 0, rust=.3, seed=k), sides=14)
    for i in range(6):
        sc.tube((4 + i * 4, 46, 9), (4 + i * 4, 54, 9), 1.4, flat(rgb(214, 170, 84)), .4, sides=8)
    # Armario verde blindado.
    sc.box((144, 188), (11, 96), (-34, 0), paint((78, 98, 70), 0, rust=.6, seed=14))
    sc.box((148, 184), (15, 92), (0, 2), paint((92, 112, 80), 0, rust=.5, seed=4))
    sc.ring((166, 52, 4), (0, 0, 1), 8, 1.6, IRON, steps=20, sides=6)
    for a in range(3):
        sc.line([(166, 52, 4), (166 + 8 * math.cos(a * 2.1 + .5), 52 + 8 * math.sin(a * 2.1 + .5), 4)], 1.1, IRON)
    # Estructura de troncos y cubierta.
    for x in (-200, -76, 138, 192):
        front = x in (-200, 192)
        sc.box((x, x + (13 if front else 8)), (8, 160), (4 if front else -46, 17 if front else -38), LOG)
    for a, b in (((-188, 128), (-156, 158)), ((194, 128), (162, 158))):
        sc.line([(*a, 10), (*b, 10)], 4, LOG)
    sc.box((-214, 214), (156, 167), (2, 18), LOG)
    sc.box((-214, 214), (164, 172), (-58, -48), LOG)
    prof = [(206, -58), (196, -34), (184, -10), (173, 12), (167, 26)]
    tin(sc, -216, -118, prof, (112, 110, 106), 5)
    rows = [[(x, y + 2 * math.sin(x / 9 + i), z) for x in np.linspace(-122, 128, 60)] for i, (y, z) in enumerate(prof)]
    sc.grid(rows, planks((96, 76, 58), 9, axis=0, length=60, seed=31))
    tin(sc, 122, 218, prof, (128, 92, 74), 8)
    for x, w in ((-84, 34), (24, 50)):
        rows = [[(a, y + 3 + 1.6 * math.sin(a / 4), z) for a in np.linspace(x, x + w, 20)] for y, z in prof[1:4]]
        sc.grid(rows, flat(rgb(74, 78, 58), rough=.5, seed=int(w)))
    crate(sc, -60, 198, -40, 40, 22, 20)
    crate(sc, -14, 196, -40, 28, 15, 18, OLIVE)
    sc.tube((60, 203, -26), (118, 200, -26), 8, flat(rgb(96, 104, 72), rough=.5), sides=16)
    for x in (72, 104):
        sc.tube((x, 202, -26), (x + 3, 202, -26), 8.8, OLD, sides=16)
    for x in (-160, 150):
        sc.tube((x, 170, -30), (x, 224, -30), 2.6, LOG, sides=8)
    # Lona del rótulo: cuelga combada de las cuerdas y está rasgada abajo.
    rng = np.random.default_rng(6)
    cols = np.linspace(-104, 112, 73)
    hem = 154 + 2.6 * np.sin(cols / 17) + rng.uniform(-2.2, 2.2, 73) + 3 * (np.abs(cols - 4) / 108) ** 2
    rows = [[(x, (208 - 9 * math.sin(math.pi * (x + 104) / 216)) * (1 - q) + h * q, 27 + 3 * math.sin(x / 13 + q * 3)) for x, h in zip(cols, hem)] for q in np.linspace(0, 1, 9)]

    def canvas(p, n):
        c = rgb(76, 62, 50) * (.74 + .5 * grain(p[:, 0] / 9, p[:, 1] / 7, 13))[:, None]
        c = np.where((np.mod(p[:, 0] + p[:, 1], 3) < 1)[:, None], c * .93, c)
        return blend(c, rgb(128, 112, 88) * np.ones_like(c), np.clip((noise(p[:, 0] / 19, p[:, 1] / 13, 8) - .62) * 4, 0, .7))
    sc.grid(rows, canvas)
    for x, y in ((-104, 208), (112, 208)):
        sc.line([(x, y, 28), (x * 1.5, 226, -20)], .8, flat(rgb(170, 150, 112)))
    lamp(sc, 30, 122, 4, 7)
    sc.line([(30, 133, 4), (30, 158, 4)], .8, flat(rgb(30, 26, 30)))
    bags(sc, 146, 204, 2, z=20, seed=3)
    drum(sc, -208, 0, 22, (92, 96, 66), seed=5)


def armory_words(im, ox, oy):
    s = 'ARMERÍA'
    w = width_of(s, 2)
    text(im, ox + 4 - w // 2, oy - 145, s, (232, 216, 180, 255), 2, (44, 34, 30, 255))
    s = 'COMPRO · VENDO · ARREGLO'
    # Sobre una franja casi negra, para que la luz del farol no se lo coma.
    w = width_of(s)
    d = ImageDraw.Draw(im)
    d.rectangle([ox - w // 2 + 1, oy - 128, ox + w // 2 + 7, oy - 116], fill=(26, 18, 18, 255))
    d.rectangle([ox - w // 2 + 1, oy - 128, ox + w // 2 + 7, oy - 128], fill=(112, 82, 48, 255))
    text(im, ox + 4 - w // 2, oy - 125, s, (255, 232, 168, 255))


def chalk(sc):
    for s in (-1, 1):
        sc.quad((s * 24, 0, 9), (s * 24 + 5 * -s, 0, 9), (s * 18 + 4 * -s, 66, -1), (s * 18, 66, -1), WOOD)
        sc.line([(s * 20, 0, -14), (s * 16, 62, -3)], 2, OLD)
    sc.quad((-20, 11, 8), (20, 11, 8), (16.5, 62, 0), (-16.5, 62, 0), flat(rgb(44, 48, 46), rough=.4))
    sc.quad((-23, 8, 9), (23, 8, 9), (22, 13, 9), (-22, 13, 9), WOOD)
    sc.quad((-19, 60, 1), (19, 60, 1), (18.6, 65, .5), (-18.6, 65, .5), WOOD)


def chalk_words(im, ox, oy):
    for k, (s, t) in enumerate((('BALAS', (214, 208, 190, 255)), ('ARMAS', (232, 190, 110, 255)))):
        text(im, ox - width_of(s) // 2, oy - 45 + k * 13, s, t)


def tower(sc):
    leg = LOG
    for x, z in ((-46, 6), (46, 6), (-38, -50), (38, -50)):
        q = .74
        sc.line([(x, 0, z), (x * q, 196, z * q - 6)], 4, leg)
    for k in range(3):
        a, b = 8 + k * 58, 62 + k * 58
        s, t = 1 - .26 * a / 196, 1 - .26 * b / 196
        for d in (1, -1):
            sc.line([(-46 * s * d, a, 8), (46 * t * d, b, 5)], 2.2, OLD)
        sc.line([(-46 * t, b, 6), (46 * t, b, 6)], 2.8, leg)
    sc.box((-48, 48), (194, 202), (-62, 16), WOOD)
    sc.box((-48, 48), (202, 230), (10, 16), planks((108, 80, 56), 7, axis=1, length=48, seed=33))
    for s in (-1, 1):
        sc.box((s * 45 - 3, s * 45 + 3), (202, 266), (8, 15), leg)
        sc.box((s * 45 - 3, s * 45 + 3), (202, 266), (-58, -52), leg)
    bags(sc, -46, 50, 1, z=12, y=230, seed=9)
    tin(sc, -62, 62, [(292, -26), (284, -6), (274, 12), (264, 28)], (108, 104, 96), 12, 24)
    for y in range(8, 196, 11):
        sc.box((-9, 9), (y, y + 2.4), (14, 17), OLD)
    for x in (-9, 8):
        sc.box((x, x + 2.6), (0, 200), (13, 17), OLD)


def truss(sc, a, b, wide, deep, bays, chord=1.7, web=.9, mat=None):
    """Celosía de cuatro largueros entre dos puntos, más estrecha en la punta: `wide` y `deep` son sus medios cantos al inicio y al final."""
    a, b, mat = np.array(a, float), np.array(b, float), mat or RUST
    d = (b - a) / np.linalg.norm(b - a)
    up = np.array((-d[1], d[0], 0)) if abs(d[2]) < .5 else np.array((0, 1, 0))
    side = np.array((0, 0, 1.0))
    at = lambda t, u, v: a + (b - a) * t + up * u * (wide[0] + (wide[1] - wide[0]) * t) + side * v * (deep[0] + (deep[1] - deep[0]) * t)
    for v in (-1, 1):
        for u in (-1, 1):
            sc.line([at(0, u, v), at(1, u, v)], chord, mat)
    for k in range(bays):
        t0, t1 = k / bays, (k + 1) / bays
        for v in (-1, 1):
            s0 = 1 if k % 2 else -1
            sc.line([at(t0, s0, v), at(t1, -s0, v)], web, IRON)
            sc.line([at(t1, -1, v), at(t1, 1, v)], web, mat)
        sc.line([at(t1, 1, -1), at(t1, 1, 1)], web, mat)
        sc.line([at(t0, 1, -1), at(t1, 1, 1)], web * .8, IRON)


def crane(sc):
    """Grúa de puerto: pórtico sobre raíles, corona giratoria, casa de máquinas, cabina, pluma de celosía y gancho con su carga."""
    yellow, dark = paint((170, 120, 56), 18, rust=.85, seed=4), paint((74, 70, 78), 0, rust=.4, seed=6)
    # Raíles clavados a la cubierta y cuatro patas sobre bogies de ruedas.
    for z in (-34, 14):
        sc.box((-58, 58), (0, 2.6), (z - 3, z + 3), IRON)
    for x in (-34, 34):
        for z in (-34, 14):
            sc.box((x - 13, x + 13), (5, 13), (z - 5, z + 5), dark)
            for w in (-8, 0, 8):
                sc.tube((x + w, 5.4, z - 5.6), (x + w, 5.4, z + 5.6), 3.4, IRON, sides=12)
            q = .56
            sc.quad((x - 6, 12, z + 4), (x + 6, 12, z + 4), (x * q + 6, 84, z * .62 + 5), (x * q - 6, 84, z * .62 + 5), yellow)
            sc.quad((x + 6, 12, z + 4), (x + 6, 12, z - 4), (x * q + 6, 84, z * .62 - 5), (x * q + 6, 84, z * .62 + 5), yellow)
            sc.quad((x - 6, 12, z - 4), (x - 6, 12, z + 4), (x * q - 6, 84, z * .62 + 5), (x * q - 6, 84, z * .62 - 5), yellow)
    for z in (-28, 13):
        sc.box((-27, 27), (42, 48), (z - 2, z + 2), yellow)
        sc.line([(-29, 14, z), (22, 44, z)], 1.6, RUST)
        sc.line([(29, 14, z), (-22, 44, z)], 1.6, RUST)
    # Plataforma con barandilla, corona y escalera de gato.
    sc.box((-36, 36), (82, 88), (-30, 18), dark)
    for x in np.linspace(-35, 35, 8):
        sc.line([(x, 88, 17), (x, 98, 17)], .7, IRON)
    sc.line([(-35, 98, 17), (35, 98, 17)], .8, IRON)
    sc.line([(-35, 93, 17), (35, 93, 17)], .6, IRON)
    for y in range(10, 84, 6):
        sc.box((24, 31), (y, y + 1.4), (18, 19.4), IRON)
    for x in (24, 30):
        sc.box((x, x + 1.4), (4, 88), (18, 20), IRON)
    sc.tube((0, 88, -6), (0, 95, -6), 19, IRON, sides=26)
    # Casa de máquinas con su techo, rejillas y ventana, y la cabina de cristal delante.
    sc.box((-16, 44), (95, 126), (-24, 10), yellow)
    sc.box((-19, 47), (126, 130), (-27, 13), dark)
    for y in (102, 106, 110, 114):
        sc.box((20, 38), (y, y + 1.8), (10, 11.2), IRON)
    sc.box((0, 13), (104, 118), (10, 11), glow(rgb(226, 178, 102)))
    sc.box((5.6, 7), (104, 118), (11, 11.8), IRON)
    sc.box((-36, -16), (92, 118), (-12, 12), yellow)
    sc.box((-34, -19), (101, 115), (12, 13), glow(rgb(240, 196, 118)))
    sc.quad((-36.6, 100, -10), (-36.6, 100, 10), (-36.6, 115, 10), (-36.6, 115, -10), glow(rgb(214, 170, 104)))
    sc.box((-27.4, -26), (100, 116), (12.6, 13.6), IRON)
    sc.box((-39, -14), (118, 121), (-14, 14), dark)
    # Contrapeso, bastidor en A y pluma.
    sc.box((44, 60), (92, 120), (-20, 8), CONCRETE)
    for z in (-18, 4):
        sc.line([(34, 128, z), (14, 186, -7)], 2.6, RUST)
        sc.line([(-8, 128, z), (14, 186, -7)], 2.2, RUST)
    sc.tube((14, 186, -13), (14, 186, -1), 4.6, IRON, sides=14)
    tip = (-164, 218, -7)
    truss(sc, (-10, 124, -7), tip, (8, 3.4), (8, 3.4), 11)
    sc.tube((tip[0], tip[1], -12), (tip[0], tip[1], -2), 5, IRON, sides=14)
    for z in (-10, -4):
        sc.line([(14, 190, z), (-152, 217, z)], .7, IRON)
        sc.line([(14, 188, z), (52, 120, z)], .8, IRON)
        sc.line([(tip[0] - 3 + (z + 7), 214, z), (tip[0] - 3 + (z + 7) * .5, 132, z)], .55, IRON)
    # Motón y gancho, con una red de carga vacía recogida.
    sc.box((-173, -161), (120, 133), (-11, -3), yellow)
    sc.tube((-167, 126, -12), (-167, 126, -2), 4, IRON, sides=12)
    sc.line([(-167, 120, -7), (-167, 114, -7), (-162, 110, -7), (-163, 105, -7), (-168, 104, -7), (-171, 108, -7)], 1.5, IRON)


def container(sc, x, y, w, h, tone, seed):
    def mat(p, n):
        c = paint(tone, 0, rust=.75, seed=seed)(p, n)
        rib = np.mod(p[:, 0], 7)
        return np.where((rib < 2.4)[:, None], c * .66, np.where((rib > 6)[:, None], c * 1.24, c))
    sc.box((x, x + w), (y, y + h), (-24, 8), mat)
    for a in (x, x + w - 4):
        sc.box((a, a + 4), (y, y + h), (8, 10), IRON)
    for b in (y, y + h - 4):
        sc.box((x, x + w), (b, b + 4), (8, 10.4), IRON)


def pole(sc, h=196):
    sc.tube((0, 0, 0), (0, h, 0), 3.4, LOG, 2.6, sides=10)
    for y, w in ((h - 14, 26), (h - 30, 20)):
        sc.box((-w, w), (y, y + 5), (-3, 3), OLD)
        for x in (-w + 3, -w / 2, w / 2, w - 3):
            sc.tube((x, y + 5, 0), (x, y + 11, 0), 1.7, flat(rgb(156, 168, 160)), sides=8)


def pier(sc, w):
    """Muelle de tablones sobre pilotes con bitas, neumáticos y maromas."""
    for x in np.arange(-w + 14, w, 58):
        sc.tube((x, -80, 6), (x, 2, 6), 6.4, LOG, sides=14)
        sc.tube((x, -40, 6), (x, -36, 6), 7.2, IRON, sides=14)
        sc.line([(x, -50, 8), (x + 34, -8, 8)], 2.4, OLD)
    sc.box((-w, w), (-8, 0), (-92, 18), planks((128, 98, 70), 9, axis=0, length=300, seed=8))
    sc.box((-w, w), (-12, -7), (16, 20), WOOD)
    for x in np.arange(-w + 42, w - 20, 116):
        rows = [[(x + (8.4 + 3 * math.cos(v)) * math.cos(u), -22 + (8.4 + 3 * math.cos(v)) * math.sin(u), 20 + 3 * math.sin(v)) for v in np.linspace(0, math.tau, 9)] for u in np.linspace(0, math.tau, 21)]
        sc.grid(rows, flat(rgb(44, 42, 48), rough=.5))
        sc.line([(x, -12, 21), (x, -2, 19)], .9, flat(rgb(176, 156, 112)))


def soil(im, x0, x1, seed=3):
    """Suelo de la base: sendero de tierra, losas y, debajo, un muro de roca viva con hierba en las juntas."""
    a = np.array(im)
    yy, xx = np.mgrid[0:H, x0:x1].astype(float)
    stone = G.rock(xx, yy, (112, 108, 112), (128, 110, 92), 31, seed)
    small = G.rock(xx, yy * 1.5, (122, 114, 108), (138, 116, 94), 13, seed + 4)
    earth = np.array((118, 96, 74)) * (.68 + .5 * grain(xx / 8, yy / 3, seed + 1))[..., None]
    peb = noise(xx / 2.6, yy / 1.9, seed + 2) > .83
    earth = np.where(peb[..., None], earth * 1.34, earth)
    slab = noise(xx / 70, yy / 40, seed + 9)
    path = np.where((slab > .56)[..., None], small * 1.05, earth)
    lip = 331 + np.round(3 * noise(xx[0] / 9, xx[0] * 0, seed + 5)).astype(int)
    top = 303 + np.round(2 * noise(xx[0] / 6, xx[0] * 0, seed + 6)).astype(int)
    depth = np.clip((yy - 334) / 66, 0, 1)
    c = np.where((yy < lip)[..., None], path * (.72 + .32 * np.clip((yy - 302) / 26, 0, 1))[..., None], stone * (1.06 - .72 * depth)[..., None])
    seam = (yy >= lip) & (yy < lip + 3)
    c = np.where(seam[..., None], c * .4, c)
    c = np.where(((yy >= lip - 2) & (yy < lip))[..., None], c * 1.3, c)
    moss = np.clip((noise(xx / 11, yy / 8, seed + 7) - .64) * 5, 0, .8) * (yy > lip)
    c = c * (1 - moss[..., None]) + np.array((84, 96, 58)) * (.6 + .5 * noise(xx / 2, yy / 2, 4))[..., None] * moss[..., None]
    on = yy >= top
    part = a[:, x0:x1]
    part[..., :3] = np.where(on[..., None], c.clip(0, 255), part[..., :3])
    part[..., 3] = np.where(on, 255, part[..., 3])
    out = Image.fromarray(a)
    d = ImageDraw.Draw(out)
    rng = np.random.default_rng(seed)
    for _ in range((x1 - x0) // 9):
        x, back = int(rng.integers(x0, x1)), rng.random() < .45
        y = 305 if back else int(lip[min(len(lip) - 1, x - x0)]) + 1
        for k in range(int(rng.integers(3, 8))):
            t = int(rng.integers(3, 9))
            lean = int(rng.integers(-3, 4))
            g = rng.uniform(.62, 1.15)
            d.line([(x + k * 2 - 5, y), (x + k * 2 - 5 + lean, y - t)], fill=(int(116 * g), int(122 * g), int(66 * g), 255))
    return out


def shore(im, x1):
    """Orilla del puerto: la roca baja en escalones irregulares y se mete en el agua; nada acaba en línea recta."""
    a = np.array(im)
    yy = np.arange(H)
    cut = QUAY + 2 - np.clip(yy - 331, 0, 80) * .52 + 9 * (noise(yy / 11, yy * 0, 5) - .5) + 5 * (noise(yy / 4, yy * 0, 9) - .5)
    cut = np.where(yy < 331, QUAY - 4, cut).astype(int)
    for y in range(H):
        c = cut[y]
        a[y, :c, 3] = 0
        if y > 333:
            a[y, c:c + 2, :3] = INK
            a[y, c + 2:c + 4, :3] = np.minimum(255, a[y, c + 2:c + 4, :3] * 1.5)
            wet = np.clip(1 - np.arange(26) / 26, 0, 1)[:, None] * .45
            a[y, c + 4:c + 30, :3] = a[y, c + 4:c + 30, :3] * (1 - wet) + np.array((34, 40, 58)) * wet
    out = Image.fromarray(a)
    rng = np.random.default_rng(4)
    d = ImageDraw.Draw(out)
    # Peñas sueltas al pie, con su canto iluminado y su verdín.
    for x, y, r in ((612, 372, 11), (590, 388, 15), (626, 350, 8), (560, 398, 10), (604, 398, 9)):
        pts = [(x + r * (1 + .22 * rng.uniform(-1, 1)) * math.cos(t), y + r * .72 * (1 + .2 * rng.uniform(-1, 1)) * math.sin(t)) for t in np.linspace(0, math.tau, 11)[:-1]]
        d.polygon(pts, fill=(92, 86, 94, 255), outline=INK)
        d.polygon([(x + (p[0] - x) * .72 - 1, y + (p[1] - y) * .62 - 2) for p in pts], fill=(126, 116, 118, 255))
        d.polygon([(x + (p[0] - x) * .42 - 2, y + (p[1] - y) * .3 - 4) for p in pts], fill=(164, 146, 138, 255))
        for k in range(5):
            px = x + int(rng.integers(-r, r) * .7)
            d.rectangle([px, y - int(r * .3), px + 2, y - int(r * .3) + 1], fill=(92, 104, 62, 255))
    return out


def lights(im, points, base):
    """Luz horneada: oscurece todo al atardecer y calienta lo que hay cerca de cada farol."""
    a = np.array(im).astype(float)
    h, w = a.shape[:2]
    m = np.tile(np.array(base, float), (h, w, 1))
    for x, y, r, tone, k in points:
        x0, x1, y0, y1 = max(0, int(x - r)), min(w, int(x + r)), max(0, int(y - r)), min(h, int(y + r))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1]
        q = np.floor(np.clip(1 - np.hypot(xx - x, yy - y) / r, 0, 1) ** 1.5 * 12 + .5) / 12
        m[y0:y1, x0:x1] += (k * q)[..., None] * np.array(tone, float) / 255
    a[..., :3] = (a[..., :3] * m).clip(0, 255)
    return Image.fromarray(a.astype('uint8'))


WARM = (255, 178, 96)
LAMPS = [(HQ - 56, 212, 120), (HQ + 56, 212, 120), (ARM + 22, 218, 150), (456, 178, 130), (210, 178, 130), (1236, 160, 120), (TOWER, 60, 90)]


def exterior():
    pg = Page(W)
    pg.im = shore(soil(pg.im, QUAY - 56, W), W)
    # Puerto.
    pg.put(330, FLOOR + 2, 322, 24, lambda sc: pier(sc, 318), pitch=12)
    # Sombras de apoyo sobre los tablones: nada parece suspendido.
    feet = Image.new('RGBA', pg.im.size)
    fd = ImageDraw.Draw(feet)
    for x, y, rx in ((538, 316, 24), (606, 316, 24), (538, 307, 22), (606, 307, 22), (196, 312, 13), (560 - 118, 312, 13), (210, 311, 18), (246, 311, 18), (290, 311, 16), (376, 311, 22), (440, 313, 11), (160, 313, 11)):
        fd.ellipse([x - rx, y - 3, x + rx, y + 3], fill=(14, 10, 18, 130))
    pg.im.alpha_composite(feet)
    pg.put(572, 311, 230, 262, crane, yaw=9, pitch=11, colors=140)

    def cargo(sc):
        container(sc, -62, 0, 108, 44, (128, 66, 48), 3)
        container(sc, -54, 45, 92, 42, (66, 92, 104), 7)
        for k in range(3):
            drum(sc, 62 + k * 20, 0, 6 - k % 2 * 8, ((96, 84, 60), (126, 60, 44), (76, 92, 84))[k], seed=k)
        crate(sc, -52, 88, -14, 34, 20, 18)
    pg.put(724, 306, 130, 130, cargo)

    def dock(sc):
        # Nasas, cuerdas y cajas de pescado sobre el muelle.
        for x in (-120, -84):
            rows = [[(x + 13 * math.cos(v), 1 + q, 13 * math.sin(v) - 8) for v in np.linspace(0, math.tau, 13)] for q in (0, 8, 16, 21)]
            sc.grid(rows, planks((128, 108, 74), 4, axis=1, length=8, seed=3))
        for k in range(4):
            coil(sc, -40, 2 + k * 3, -8, 11 - k * .6, 1.8)
        crate(sc, 30, 0, -18, 32, 16, 18)
        crate(sc, 36, 16, -18, 24, 13, 16)
        for x in (110, -170):
            sc.tube((x, 0, 4), (x, 13, 4), 5, IRON, sides=14)
            sc.tube((x, 13, 4), (x, 16, 4), 7.4, IRON, sides=14)
    pg.put(330, 312, 220, 60, dock)
    for x in (196, 442):
        def post(sc):
            # Zapata atornillada, fuste con anillos y brazo en curva con su tirante.
            sc.box((-9, 9), (0, 4), (-9, 9), CONCRETE)
            sc.tube((0, 4, 0), (0, 9, 0), 6.4, IRON, 5, sides=14)
            for a in (-6, 6):
                sc.tube((a, 4, 6), (a, 6, 6), 1.3, RUST, sides=6)
            sc.tube((0, 9, 0), (0, 40, 0), 4.2, IRON, 3.6, sides=14)
            sc.tube((0, 40, 0), (0, 134, 0), 3.1, IRON, 2.4, sides=14)
            for y in (22, 40, 88, 130):
                sc.tube((0, y, 0), (0, y + 2.4, 0), 4.6 if y < 50 else 3.6, RUST, sides=14)
            sc.line([(0, 134, 0), (2, 140, 0), (7, 144, 0), (14, 143, 0)], 1.7, IRON)
            sc.line([(0, 124, 0), (12, 142, 0)], .8, IRON)
            lamp(sc, 14, 132, 0, 7)
        pg.put(x, 310, 40, 170, post)
    # Valla y postes al fondo, entre edificios.
    def fence(sc, w=70):
        for x in range(-w, w + 1, 35):
            sc.tube((x, 0, -20), (x, 72, -20), 2, IRON, sides=8)
        sc.tube((-w, 70, -20), (w, 70, -20), 1.6, IRON, sides=8)
        for k in range(-w - 60, w, 9):
            for s in (0, 1):
                a, b = (k, 4), (k + 60, 66)
                if s:
                    a, b = (k + 60, 4), (k, 66)
                x0, x1 = max(-w, min(w, a[0])), max(-w, min(w, b[0]))
                f = lambda x: a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
                if x0 != x1:
                    sc.line([(x0, f(x0), -20), (x1, f(x1), -20)], .45, IRON)
        for k in range(12):
            x = -w + k * 2 * w / 11
            sc.line([(x, 72, -20), (x + 6, 79, -20)], .6, IRON)
        sc.line([(-w, 78, -20), (w, 78, -20)], .5, IRON)
    pg.put(1204, 306, 90, 90, fence)
    pg.put(1896, 306, 90, 90, lambda sc: fence(sc, 80))
    pg.put(2052, 306, 90, 90, lambda sc: fence(sc, 80))
    pg.put(2208, 306, 90, 90, lambda sc: fence(sc, 80))
    pg.put(2364, 306, 90, 90, lambda sc: fence(sc, 80))
    pg.put(1236, 306, 60, 230, pole)
    pg.put(1886, 306, 60, 230, pole)
    pg.put(HQ, BACK, 240, 306, hq, pitch=8, colors=140)
    d = ImageDraw.Draw(pg.im)
    text(pg.im, HQ - width_of('CUARTEL', 2) // 2, BACK - 131, 'CUARTEL', (232, 212, 166, 255), 2, (34, 26, 24, 255))
    pg.put(1290, 306, 90, 90, lambda sc: fence(sc, 60))
    pg.put(1664, 306, 90, 90, lambda sc: fence(sc, 80))

    def yard(sc):
        # Entre la armería y la torre: cajas, bidones y neumáticos del taller.
        crate(sc, -52, 0, -14, 34, 26, 22)
        crate(sc, -46, 26, -12, 25, 17, 18)
        for k in range(4):
            coil_tyre(sc, 4, 4 + k * 7.4, -4)
        drum(sc, 34, 0, -2, (126, 60, 44), seed=6)
        drum(sc, 52, 0, 6, (92, 96, 66), seed=8)
    pg.put(1690, 309, 80, 80, yard)
    # La armería, a la medida de la gente: el mostrador le llega al pecho a Cap (ARMORY en base.js).
    pg.put(ARM, BACK, 200, 200, armory, pitch=8, after=armory_words, colors=140, scale=.74)
    pg.put(ARM + 186, 312, 40, 90, chalk, pitch=9, after=chalk_words, scale=.86)
    pg.put(TOWER + 44, 306, 80, 304, tower, pitch=6)

    # Pista: losas de hormigón con la H, bidones, cajas, manga y luces.
    yy, xx = np.mgrid[304:333, 1846:2300].astype(float)
    slab = np.array((128, 122, 120)) * (.7 + .42 * grain(xx / 9, yy / 4, 6))[..., None]
    slab[np.mod(xx - (yy - 318) * .9, 64) < 1.4] *= .5
    slab[(np.mod(yy, 14) < 1)] *= .62
    ring = np.abs(np.hypot((xx - PAD) / 1.0, (yy - 319) * 9.6) - 118) < 6
    paint_ = ring & (noise(xx / 3, yy / 2, 8) > .32)
    slab = np.where(paint_[..., None], np.array((196, 176, 118)) * (.8 + .3 * noise(xx / 2, yy / 2, 3))[..., None], slab)
    slab[0:1] *= 1.3
    slab[-2:] *= .45
    im = np.array(pg.im)
    im[304:333, 1846:2300, :3] = slab.clip(0, 255)
    im[304:333, 1846:2300, 3] = 255
    pg.im = Image.fromarray(im)

    def gear(sc):
        for k in range(4):
            drum(sc, -40 + k * 21 - (10 if k > 2 else 0), 27 if k > 2 else 0, 0, ((92, 96, 66), (126, 60, 44), (92, 96, 66), (84, 88, 92))[k], seed=k + 3)
        crate(sc, 34, 0, -8, 36, 26, 20)
        ammo_box(sc, 38, 26, -6, 28, 15, 16, 4)
    pg.put(2360, 306, 80, 70, gear)

    def sock(sc):
        sc.tube((0, 0, 0), (0, 128, 0), 2.4, IRON, sides=8)
        for k in range(5):
            a, b = k / 5, (k + 1) / 5
            sc.tube((3 + 46 * a, 124 - 7 * a, 0), (3 + 46 * b, 124 - 7 * b, 0), 8 - 3.6 * a, flat(rgb(206, 92, 52) if k % 2 == 0 else rgb(222, 208, 176), rough=.3), 8 - 3.6 * b, sides=14)
    pg.put(2290, 306, 70, 150, sock)

    def camp(sc):
        bags(sc, -44, 44, 3, z=6, seed=11)
    pg.put(1756, 311, 70, 50, camp)
    # Cables de la luz, entre postes y edificios.
    d = ImageDraw.Draw(pg.im)
    for (ax, ay), (bx, by) in (((HQ + 214, 92), (1210, 124)), ((1262, 124), (ARM - 118, 142)), ((ARM + 111, 142), (TOWER, 100)), ((TOWER + 90, 90), (1860, 124)), ((1912, 124), (2440, 150))):
        for off in (0, 8):
            pts = [(ax + (bx - ax) * u, ay + off + (by - ay) * u + min(26, (bx - ax) * .13) * math.sin(math.pi * u)) for u in np.linspace(0, 1, 34)]
            d.line(pts, fill=(22, 18, 24, 255), width=1)
    pts = [(x, y, r, WARM, .8) for x, y, r in LAMPS] + [(HQ - 150, 226, 80, WARM, .5), (HQ - 108, 226, 80, WARM, .5), (HQ + 110, 226, 80, WARM, .5), (HQ - 48, 118, 60, WARM, .4), (HQ + 88, 118, 60, WARM, .4), (ARM + 22, 262, 130, WARM, .5), (PAD, 200, 340, (255, 190, 150), .3)]
    out = lights(pg.im, pts, (.74, .69, .76))
    out.save(HERE / 'base-militar.webp', quality=90, method=5, exact=True)
    return 'exterior', out.size, (HERE / 'base-militar.webp').stat().st_size


# ── Fondo ──
def sky():
    w, h = 1400, H
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    v = yy / h
    stops = [(0, (52, 50, 74)), (.3, (92, 78, 98)), (.55, (156, 112, 106)), (.74, (214, 152, 112)), (1, (236, 184, 132))]
    c = np.stack([np.interp(v, [s[0] for s in stops], [s[1][k] for s in stops]) for k in range(3)], -1)
    # Tres capas de nubes, de lejos a cerca, con el canto encendido por abajo.
    for k, (sx, sy, cut, tone, lit, soft) in enumerate(((120, 26, .53, (120, 98, 112), (226, 160, 122), 5), (84, 21, .57, (94, 80, 100), (206, 138, 108), 7), (150, 34, .6, (70, 62, 86), (158, 110, 104), 6))):
        n = lambda a, b: (noise(a / sx, b / sy, 11 + k) * .56 + noise(a / (sx / 2.6), b / (sy / 2.3), 21 + k) * .28 + noise(a / (sx / 7), b / (sy / 5), 31 + k) * .16)
        u = xx / w
        d = lambda oy: n(xx + 400, yy + oy + 200) * (1 - u) + n(xx - w + 400, yy + oy + 200) * u
        here, below = d(0), d(5)
        k0 = np.clip((here - cut - .1 * np.abs(v - (.34 + .13 * k))) * soft * 2, 0, 1)
        k0 = np.floor(k0 * 5) / 5
        rim = np.clip((here - below) * 16, 0, 1) * k0
        c = c * (1 - .92 * k0[..., None]) + np.array(tone) * .92 * k0[..., None]
        c = c * (1 - .7 * rim[..., None]) + np.array(lit) * .7 * rim[..., None]
    c = np.floor(c / 5 + .5) * 5
    im = Image.fromarray(c.clip(0, 255).astype('uint8'))
    im = im.resize((w // 2, h // 2), Image.BOX).resize((w, h), Image.NEAREST)
    im.save(HERE / 'base-cielo.webp', quality=90, method=5)
    return 'cielo', im.size, (HERE / 'base-cielo.webp').stat().st_size


def ruins():
    """Ciudad bombardeada en tres planos de bruma, con ventanas rotas, grúas y torres de agua."""
    w, h = 1900, 300
    im = Image.new('RGBA', (w, h))
    rng = np.random.default_rng(14)
    for plane, (tone, low, high, step) in enumerate((((150, 118, 124), 90, 190, 74), ((112, 92, 108), 70, 160, 96), ((76, 66, 86), 40, 112, 120))):
        x = -30
        while x < w:
            bw, bh = int(rng.integers(step * .6, step * 1.4)), int(rng.integers(low, high))
            base = np.array(tone) * rng.uniform(.92, 1.06)
            a = np.zeros((h, bw, 4))
            yy, xx = np.mgrid[0:h, 0:bw].astype(float)
            crown = h - bh + 13 * noise(xx[0] / 7, xx[0] * 0, int(x) + 5) + 34 * np.clip(noise(xx[0] / 19, xx[0] * 0, int(x) + 9) - .5, 0, 1)
            body = yy > crown
            c = base * (.9 + .16 * grain(xx / 9, yy / 8, int(x) % 50))[..., None]
            c[xx < 3] *= 1.12
            c[xx > bw - 5] *= .86
            wx, wy = np.mod(xx - 5, 15), np.mod(yy - (h - bh), 21)
            win = (wx > 3) & (wx < 11) & (wy > 6) & (wy < 17) & (yy > crown + 9) & (xx < bw - 6)
            cid = np.floor((xx - 5) / 15) * 7 + np.floor((yy - h + bh) / 21) * 13
            pick = noise(cid * 1.37, cid * .77, int(x) % 40)
            hole = win & (pick > .72)
            c[win] *= .74
            c[win & (pick < .045)] = (236, 168, 98)
            alpha = np.where(body & ~(hole & (plane < 2)), 255, 0)
            a[..., :3], a[..., 3] = c, alpha
            tile = Image.fromarray(a.clip(0, 255).astype('uint8'))
            im.alpha_composite(tile, (max(0, x), 0), (max(0, -x), 0))
            x += bw + int(rng.integers(-14, 26))
        d = ImageDraw.Draw(im)
        t = tuple(int(v * .94) for v in tone) + (255,)
        for _ in range(3):
            q, y = int(rng.integers(60, w - 80)), h - int(rng.integers(low, high)) - 26
            kind = rng.integers(0, 2)
            if kind:
                d.line([(q, h), (q, y)], fill=t, width=3)
                d.line([(q - 56, y + 4), (q + 24, y + 2)], fill=t, width=3)
                d.line([(q, y - 14), (q - 50, y + 3)], fill=t)
                d.line([(q, y - 14), (q + 22, y + 2)], fill=t)
                d.line([(q - 48, y + 4), (q - 48, y + 40)], fill=t)
            else:
                for s in (-9, 9):
                    d.line([(q + s, h), (q + s * .7, y + 26)], fill=t, width=2)
                d.rectangle([q - 13, y, q + 13, y + 26], fill=t)
                d.polygon([(q - 15, y), (q + 15, y), (q, y - 12)], fill=t)
        # Bruma entre planos.
        fog = Image.new('RGBA', (w, h))
        f = np.zeros((h, w, 4))
        f[..., :3] = ((206, 150, 122), (170, 124, 118), (110, 88, 100))[plane]
        f[..., 3] = np.clip((np.arange(h)[:, None] - 150) / 150, 0, 1) * (150, 120, 90)[plane]
        fog = Image.fromarray(f.astype('uint8'))
        im.alpha_composite(fog)
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] > 110, 255, a[..., 3])
    im = Image.fromarray(a)
    im.save(HERE / 'base-lejos.webp', quality=88, method=5)
    return 'lejos', im.size, (HERE / 'base-lejos.webp').stat().st_size


# ── Barcos ──
def hull(sc, length, beam, high, mat, sheer=.5, stern=.8):
    rows = []
    for q in np.linspace(0, 1, 9):
        row = []
        for u in np.linspace(0, 1, 40):
            wide = beam * min(1, stern + u * 1.5) * (1 - max(0, u - .55) ** 1.7 * 3.4 * (1 + .5 * q))
            deck = high * (1 + sheer * max(0, u - .35) ** 2 * 1.9)
            y = deck * (1 - q) ** 1.0
            x = -length / 2 + length * u - (max(0, u - .6) * 26 * q)
            row.append((x, y, max(0, wide) * (1 - .55 * q ** 2)))
        rows.append(row)
    sc.grid(rows, mat)
    return lambda u: (-length / 2 + length * u, high * (1 + sheer * max(0, u - .35) ** 2 * 1.9))


def painted(side, bottom, line, level, seed):
    top, low = paint(side, 26, rust=.7, seed=seed), paint(bottom, 0, rust=.6, seed=seed + 1)

    def mat(p, n):
        c = np.where((p[:, 1] < level)[:, None], low(p, n), top(p, n))
        return np.where((np.abs(p[:, 1] - level - 1.5) < 1.5)[:, None], np.array(line) * (.8 + .3 * grain(p[:, 0] / 5, p[:, 1], 3))[:, None], c)
    return mat


def patrol(sc):
    at = hull(sc, 268, 26, 34, painted((104, 112, 104), (112, 52, 42), (214, 204, 176), 9, 4), .7)
    sc.box((-126, 60), (31, 34), (-20, 22), planks((118, 104, 84), 6, axis=0, length=60, seed=4))
    sc.box((-44, 40), (34, 62), (-16, 16), paint((118, 126, 114), 20, rust=.5, seed=6))
    sc.box((-30, 34), (62, 84), (-14, 14), paint((126, 132, 118), 16, rust=.4, seed=7), taper=2)
    sc.box((-34, 38), (84, 88), (-17, 18), IRON)
    for x in (-24, -4, 16):
        sc.box((x, x + 14), (67, 79), (14, 15), glow(rgb(236, 180, 104)) if x != -4 else flat(rgb(46, 58, 72)))
    for x in (-34, -12, 10):
        sc.ring((x + 6, 48, 17), (0, 0, 1), 4.4, 1.1, IRON, steps=16, sides=6)
        sc.ball((x + 6, 48, 16), 3.2, flat(rgb(48, 60, 74)))
    sc.tube((-14, 88, 0), (-14, 126, 0), 1.8, IRON, 1, sides=8)
    sc.tube((-28, 116, 0), (0, 116, 0), 1, IRON, sides=6)
    sc.box((-22, -6), (104, 110), (-4, 4), IRON)
    sc.tube((8, 88, 0), (8, 98, 0), 6, paint((150, 146, 136), 0, rust=.3, seed=2), 7, sides=16)
    # Cañón de proa con escudo.
    sc.tube((78, 38, 0), (78, 46, 0), 9, IRON, sides=18)
    sc.box((68, 88), (46, 62), (-9, 9), paint((92, 100, 92), 0, rust=.5, seed=8), taper=2)
    sc.tube((86, 55, -3), (122, 60, -3), 2.2, IRON, sides=10)
    sc.tube((86, 55, 4), (122, 60, 4), 2.2, IRON, sides=10)
    for u in np.linspace(.02, .96, 14):
        x, y = at(u)
        sc.tube((x, y, 18 * (1 - max(0, u - .6) * 2.2)), (x, y + 13, 18 * (1 - max(0, u - .6) * 2.2)), .8, IRON, sides=5)
    pts = [(*np.add(at(u), (0, 13)), 18 * (1 - max(0, u - .6) * 2.2)) for u in np.linspace(.02, .96, 14)]
    sc.line(pts, .8, IRON)
    sc.box((-122, -84), (34, 50), (-13, 13), paint((92, 100, 78), 0, rust=.5, seed=9))
    drum(sc, -66, 34, 6, (120, 58, 44), 7, 18, 3)
    for x in (-60, 20):
        rows = [[(x + (7 + 2.4 * math.cos(v)) * math.cos(u), 20 + (7 + 2.4 * math.cos(v)) * math.sin(u), 27 + 2.4 * math.sin(v)) for v in np.linspace(0, math.tau, 9)] for u in np.linspace(0, math.tau, 19)]
        sc.grid(rows, flat(rgb(40, 38, 44), rough=.5))


def patrol_words(im, ox, oy):
    text(im, ox - 104, oy - 27, 'P-17', (222, 212, 184, 255), 1, (50, 48, 46, 255))


def tug(sc):
    at = hull(sc, 186, 24, 32, painted((58, 78, 88), (118, 56, 44), (212, 176, 92), 8, 11), .9, .7)
    sc.box((-84, 40), (29, 32), (-18, 20), planks((126, 104, 78), 6, axis=0, length=60, seed=5))
    sc.box((-34, 34), (32, 60), (-14, 14), paint((178, 164, 134), 14, rust=.7, seed=12))
    sc.box((-20, 32), (60, 84), (-13, 13), paint((150, 74, 52), 13, rust=.6, seed=13), taper=1)
    sc.box((-26, 38), (84, 88), (-16, 17), paint((196, 182, 150), 0, rust=.5, seed=3))
    for x in (-14, 2, 18):
        sc.box((x, x + 12), (67, 79), (13, 14), glow(rgb(240, 186, 110)))
    sc.box((-26, -12), (34, 56), (14, 15), DARKO)
    for x in (2, 18):
        sc.ball((x + 4, 46, 14), 4.4, glow(rgb(230, 174, 100)))
        sc.ring((x + 4, 46, 15), (0, 0, 1), 5, 1.2, flat(rgb(196, 150, 72)), steps=16, sides=6)
    sc.tube((-46, 32, 0), (-46, 78, 0), 8, paint((146, 66, 48), 0, rust=.7, seed=15), 7, sides=18)
    sc.tube((-46, 66, 0), (-46, 74, 0), 8.6, flat(rgb(214, 196, 150)), sides=18)
    sc.tube((8, 88, 0), (8, 118, 0), 1.6, IRON, 1, sides=8)
    sc.line([(8, 114, 0), (80, 52, 0)], .6, IRON)
    sc.line([(8, 114, 0), (-86, 36, 0)], .6, IRON)
    for k in range(6):
        coil(sc, -72, 34 + k * 2.4, 4, 10 - k * .4, 1.6)
    for x in np.linspace(-80, 76, 9):
        y = 22 + (9 if x > 50 else 0)
        rows = [[(x + (6.4 + 2.4 * math.cos(v)) * math.cos(u), y + (6.4 + 2.4 * math.cos(v)) * math.sin(u), (25 if x < 40 else 25 - (x - 40) * .42) + 2.4 * math.sin(v)) for v in np.linspace(0, math.tau, 9)] for u in np.linspace(0, math.tau, 17)]
        sc.grid(rows, flat(rgb(42, 40, 46), rough=.5))


def tug_words(im, ox, oy):
    text(im, ox - 30, oy - 13, 'LA TERCA', (224, 200, 140, 255))


def dinghy(sc):
    tube_ = paint((70, 76, 72), 24, rust=0, seed=3)
    for z in (-13, 13):
        pts = [(x, 9 + 9 * max(0, (x - 16) / 40) ** 2, z * (1 - max(0, (x - 14) / 46) ** 2 * .9)) for x in np.linspace(-54, 58, 16)]
        for a, b in zip(pts, pts[1:]):
            sc.tube(a, b, 8, tube_, sides=14)
    sc.box((-50, 30), (6, 9), (-10, 10), DARKO)
    sc.box((-62, -52), (4, 30), (-6, 6), paint((52, 56, 60), 0, rust=.2, seed=5))
    sc.box((-64, -50), (24, 36), (-7, 7), paint((156, 70, 50), 0, rust=.2, seed=6), taper=1)
    sc.line([(-52, 30, 0), (-34, 34, 4)], 1.4, IRON)
    sc.box((-4, 12), (9, 27), (-6, 6), paint((96, 104, 74), 0, rust=.3, seed=7))
    sc.quad((-2, 27, 6), (12, 27, 6), (15, 38, 4), (1, 38, 4), flat(rgb(120, 146, 160)))
    ammo_box(sc, -34, 9, -6, 22, 11, 12, 5)
    sc.line([(-50, 18, 20), (-10, 19, 21), (30, 21, 19)], .9, flat(rgb(206, 192, 150)))


BOATS = (('patrullera', patrol, 300, 160, patrol_words), ('remolcador', tug, 220, 150, tug_words), ('neumatica', dinghy, 150, 60, None))


def boat(i):
    name, draw, w, h, after = BOATS[i]
    sc = Scene(w, h, (w / 2, h - 14), yaw=0, pitch=9, **LOOK)
    draw(sc)
    im = sc.finish(110, ink=INK)
    if after:
        after(im, w // 2, h - 14)
    return lights(im, [(w / 2, h * .5, w * .4, WARM, .25)], (.84, .78, .84))


def boats():
    cells = [boat(i) for i in range(3)]
    page = Image.new('RGBA', (sum(c.width for c in cells), max(c.height for c in cells)))
    x = 0
    for c in cells:
        page.paste(c, (x, page.height - c.height))
        x += c.width
    page.save(HERE.parent / 'sprites' / 'base-barcos.webp', lossless=True, method=5)
    return 'barcos', page.size, (HERE.parent / 'sprites' / 'base-barcos.webp').stat().st_size


# ── La sala del cuartel ──
BOARD = 452


def room():
    pg = Page(ROOM)
    yy, xx = np.mgrid[0:H, 0:ROOM].astype(float)
    wall = G.bricks(xx, yy, (118, 104, 98), (146, 112, 88), (22, 11), 19)
    plaster = np.array((150, 134, 108)) * (.74 + .4 * grain(xx / 12, yy / 9, 5))[..., None]
    q = noise(xx / 46, yy / 34, 7) * .7 + noise(xx / 12, yy / 10, 8) * .3
    a = np.where((q > .5)[..., None], plaster, wall * .92)
    a[np.abs(q - .5) < .012] *= .5
    # Zócalo de tablas, viga del techo y suelo de tablones.
    zoc = (yy > 236) & (yy < 300)
    boards = np.array((104, 78, 56)) * (.72 + .4 * noise(xx / 1.8, yy / 22, 4))[..., None] * (.86 + .24 * noise(np.floor(xx / 15), xx * 0, 3))[..., None]
    boards[np.mod(xx, 15) < 1.4] *= .45
    a = np.where(zoc[..., None], boards, a)
    a[(yy >= 233) & (yy < 238)] = np.array((138, 104, 72))
    a[(yy >= 238) & (yy < 241)] *= .5
    a[yy < 300] *= np.clip(.5 + (yy[yy < 300] - 30) / 190, .4, 1)[:, None]
    row = np.floor((yy - 300) / 9)
    fl = np.array((126, 94, 64)) * (.7 + .36 * noise(xx / 26 + row * 5, yy * .9, 11))[..., None] * (.84 + .2 * noise(row * 3.1, np.floor((xx + row * 41) / 120), 5))[..., None]
    fl[np.mod(yy - 300, 9) < 1] *= .5
    fl[np.mod(xx + row * 41, 120) < 1.4] *= .55
    fl *= np.clip(.72 + (yy - 300) / 60, .7, 1.1)[..., None]
    a = np.where((yy >= 300)[..., None], fl, a)
    under = yy >= 346
    a = np.where(under[..., None], G.rock(xx, yy, (96, 90, 92), (114, 96, 80), 30, 6) * np.clip(1.0 - (yy - 346) / 70, .2, 1)[..., None], a)
    a[(yy >= 343) & (yy < 347)] = (34, 26, 24)
    pg.im = Image.fromarray(np.dstack([a.clip(0, 255), np.full((H, ROOM), 255)]).astype('uint8'))

    def beams(sc):
        sc.box((-460, 460), (268, 286), (-4, 16), LOG)
        for x in range(-420, 460, 120):
            sc.box((x, x + 16), (256, 300), (4, 34), planks((104, 78, 56), 8, axis=1, length=60, seed=x % 9))
        for x in (-452, 436):
            sc.box((x, x + 18), (0, 290), (0, 18), LOG)
        for y, r, m in ((252, 4, RUST), (243, 2.6, IRON)):
            sc.tube((-460, y, 6), (460, y, 6), r, m, sides=12)
    pg.put(450, 302, 460, 300, beams)

    def door(sc):
        sc.box((-34, 34), (0, 106), (-4, 7), CONCRETE)
        sc.box((-27, 27), (0, 98), (6, 9), paint((80, 90, 70), 15, rust=.6, seed=7))
        for y in (20, 50, 80):
            sc.box((-27, 27), (y, y + 4), (9, 11), IRON)
        sc.ring((15, 44, 12), (0, 0, 1), 6, 1.3, RUST, steps=18, sides=6)
        sc.box((-12, 12), (112, 122), (4, 8), glow(rgb(230, 92, 58)))
    pg.put(74, 304, 60, 150, door)

    def win(sc):
        sc.box((-33, 33), (-4, 62), (-2, 5), OLD)
        sc.box((-28, 28), (0, 57), (4, 5), glow(rgb(204, 138, 112)))
        sc.box((-28, 28), (0, 17), (5, 5.4), glow(rgb(118, 90, 104)))
        for x in (-20, -6, 11):
            sc.box((x, x + 9), (0, 20 + x % 7 * 2), (5.4, 5.8), glow(rgb(96, 76, 92)))
        for x in (-29, -1.5, 26):
            sc.box((x, x + 3), (0, 58), (6, 9), WOOD)
        sc.box((-28, 28), (28, 31), (6, 9), WOOD)
        for x in range(-24, 28, 9):
            sc.tube((x, 0, 10), (x, 58, 10), .9, IRON, sides=6)
    for x in (206, 700):
        pg.put(x, 168, 50, 80, win)

    # El gran tablero de corcho.
    def board(sc):
        def cork(p, n):
            c = rgb(168, 122, 78) * (.72 + .5 * grain(p[:, 0] / 3, p[:, 1] / 3, 5))[:, None]
            return np.where((noise(p[:, 0] / 1.6, p[:, 1] / 1.6, 9) > .82)[:, None], c * .7, c)
        sc.box((-128, 128), (0, 120), (0, 5), cork)
        for y in (-8, 119):
            sc.box((-136, 136), (y, y + 9), (0, 10), WOOD)
        for x in (-136, 127):
            sc.box((x, x + 9), (-8, 128), (0, 10), OLD)
        for x in (-131, 131):
            for y in (-3, 123):
                sc.ball((x, y, 11), 1.8, IRON)
        sc.box((-60, 60), (-16, -9), (0, 18), WOOD)
        for x in (-46, -34, 20):
            sc.tube((x, -7.5, 12), (x + 9, -7.5, 13), 1.4, flat(rgb(196, 62, 48) if x != 20 else rgb(226, 214, 180)), sides=8)
    pg.put(BOARD, 246, 150, 150, board)

    def lamps(sc):
        for x in (-86, 86):
            sc.line([(x, 60, 14), (x, 30, 14)], 1.2, IRON)
            sc.tube((x, 18, 14), (x, 30, 14), 14, paint((70, 82, 62), 0, rust=.4, seed=4), 4, sides=22)
            sc.ball((x, 17, 14), 5, glow(rgb(255, 224, 146)))
    pg.put(BOARD, 122, 130, 70, lamps)

    def bunk(sc):
        for x in (-46, 44):
            for z in (-20, 14):
                sc.tube((x, 0, z), (x, 98, z), 2.4, IRON, sides=10)
        for y, t in ((18, (92, 100, 72)), (62, (112, 92, 68))):
            sc.box((-46, 46), (y, y + 4), (-20, 14), IRON)
            sc.box((-44, 44), (y + 4, y + 11), (-18, 14), flat(rgb(178, 166, 140), rough=.3))
            sc.box((-20, 45), (y + 8, y + 14), (-18, 16), flat(rgb(*t), rough=.5))
            sc.box((-43, -23), (y + 10, y + 17), (-14, 11), flat(rgb(206, 196, 170), rough=.3), taper=2)
        for y in range(28, 60, 8):
            sc.tube((38, y, 17), (46, y, 17), 1, IRON, sides=6)
        ammo_box(sc, -40, 0, -10, 40, 14, 22, 4)
        for x in (12, 26):
            sc.box((x, x + 9), (0, 13), (0, 12), flat(rgb(76, 54, 42), rough=.4))
    pg.put(206, 306, 70, 130, bunk)

    def lockers(sc):
        for k in range(3):
            x = -36 + k * 24
            sc.box((x, x + 23), (0, 92), (-16, 8), paint((92, 106, 96), 0, rust=.6, seed=k + 5))
            sc.box((x + 2, x + 21), (3, 89), (8, 9.4), paint((104, 118, 104), 0, rust=.5, seed=k + 9))
            for y in (72, 76, 80):
                sc.box((x + 6, x + 17), (y, y + 1.6), (9.4, 10), flat(rgb(36, 40, 42)))
            sc.box((x + 17, x + 19), (42, 50), (9.4, 11), IRON)
        sc.box((-12, 14), (92, 104), (-10, 6), planks((120, 90, 62), 6, axis=1, length=30))
        rows = [[(24 + 11 * math.sin(u) * math.cos(v), 92 + 11 * math.cos(u), -2 + 10 * math.sin(u) * math.sin(v)) for v in np.linspace(0, math.tau, 17)] for u in np.linspace(0, math.pi / 2, 7)]
        sc.grid(rows, OLIVE)
    pg.put(296, 304, 60, 130, lockers)

    def table(sc):
        # Mesa de mapas: plano extendido, fichas, taza y flexo.
        for x in (-58, 54):
            sc.box((x, x + 6), (0, 42), (-10, 12), OLD)
        sc.line([(-54, 8, 10), (56, 36, 10)], 2, OLD)
        sc.box((-66, 66), (42, 47), (-20, 20), WOOD)

        def chart(p, n):
            c = rgb(206, 190, 148) * (.82 + .26 * grain(p[:, 0] / 6, p[:, 2] / 6, 4))[:, None]
            f = noise(p[:, 0] / 13, p[:, 2] / 9, 12)
            c = np.where((f > .58)[:, None], rgb(124, 150, 152) * (.9 + .2 * f)[:, None], c)
            c = np.where((np.abs(f - .58) < .02)[:, None], c * .5, c)
            return np.where(((np.mod(p[:, 0], 12) < .8) | (np.mod(p[:, 2], 9) < .8))[:, None], c * .82, c)
        sc.box((-46, 42), (47, 47.8), (-17, 18), chart)
        for x, z, t in ((-26, 4, (196, 60, 46)), (-6, -6, (60, 92, 130)), (12, 6, (196, 60, 46)), (28, -4, (60, 92, 130))):
            sc.tube((x, 48, z), (x, 54, z), 2.6, flat(rgb(*t)), 1, sides=10)
        sc.tube((54, 47, 8), (54, 55, 8), 4, flat(rgb(214, 206, 188)), sides=14)
        sc.line([(-56, 47, -6), (-60, 72, -6), (-42, 84, 0)], 1.6, IRON)
        sc.tube((-42, 74, 0), (-40, 84, 0), 9, paint((74, 92, 66), 0, rust=.3, seed=3), 3, sides=18)
        sc.ball((-42, 74, 0), 4, glow(rgb(255, 222, 140)))
        sc.box((66, 92), (0, 28), (-8, 14), planks((116, 86, 58), 6, axis=1, length=30))
    pg.put(660, 308, 110, 120, table, pitch=13)

    def radio(sc):
        sc.box((-40, 40), (0, 44), (-18, 12), DARKW)
        sc.box((-44, 44), (44, 49), (-20, 16), WOOD)
        sc.box((-36, 34), (49, 96), (-14, 8), paint((78, 88, 72), 0, rust=.4, seed=6))
        for k in range(3):
            sc.box((-32 + k * 22, -14 + k * 22), (74, 92), (8, 9), flat(rgb(34, 38, 36)))
            sc.ball((-23 + k * 22, 83, 9), 5.4, glow(rgb(232, 178, 92) if k != 1 else rgb(150, 214, 140)))
        for k in range(8):
            sc.tube((-30 + k * 8, 62, 8), (-30 + k * 8, 62, 11), 2.2, IRON, sides=10)
            sc.box((-32 + k * 8, -29 + k * 8), (53, 55), (8, 9), glow(rgb(240, 90, 60) if k % 3 == 0 else rgb(120, 200, 120)))
        sc.tube((28, 96, -4), (34, 150, -4), 1, IRON, .5, sides=6)
        sc.ring((-10, 53, 14), (0, .4, 1), 7, 1.6, flat(rgb(36, 34, 40)), steps=18, sides=6)
        sc.box((8, 30), (49, 52), (4, 14), flat(rgb(220, 210, 180), rough=.3))
        ammo_box(sc, -34, 0, 12, 30, 16, 14, 7)
        drum(sc, 26, 0, 20, (120, 60, 44), 8, 20, 4)
    pg.put(800, 306, 80, 170, radio)

    def stove(sc):
        sc.tube((0, 10, 0), (0, 46, 0), 15, paint((62, 60, 64), 0, rust=.6, seed=8), 13, sides=24)
        for a in (-10, 10):
            sc.box((a - 2, a + 2), (0, 11), (-2, 8), IRON)
        sc.box((-8, 8), (18, 32), (13, 16), IRON)
        for k in range(3):
            sc.box((-6, 6), (20 + k * 4, 22 + k * 4), (16, 16.6), glow(rgb(255, 150, 62)))
        sc.tube((0, 46, 0), (0, 50, 0), 16, IRON, sides=24)
        sc.tube((0, 50, -4), (0, 236, -4), 5, RUST, sides=14)
        for y in (90, 150, 210):
            sc.tube((0, y, -4), (0, y + 3, -4), 6.2, IRON, sides=14)
        sc.tube((6, 50, 6), (6, 58, 6), 5, paint((120, 132, 138), 0, rust=.4, seed=4), sides=14)
    pg.put(132, 306, 40, 250, stove)

    def flagcloth(sc):
        sc.tube((-32, 0, 4), (34, 0, 4), 1.8, OLD, sides=8)
        rows = [[(x, -4 - 62 * q, 5 + 2.6 * math.sin(x / 6 + q)) for x in np.linspace(-28, 30, 30)] for q in np.linspace(0, 1, 8)]

        def cloth(p, n):
            c = rgb(86, 100, 60) * (.8 + .3 * grain(p[:, 0] / 6, p[:, 1] / 6, 3))[:, None]
            return np.where((np.abs(p[:, 1] + 54) < 4)[:, None], rgb(196, 148, 66) * np.ones_like(c), c)
        sc.grid(rows, cloth)
    pg.put(628, 128, 50, 40, flagcloth)
    d = ImageDraw.Draw(pg.im)
    pts = []
    for k in range(10):
        r = 13 if k % 2 == 0 else 5.4
        a_ = -math.pi / 2 + k * math.pi / 5
        pts.append((629 + math.cos(a_) * r, 154 + math.sin(a_) * r))
    d.polygon(pts, fill=(228, 214, 176, 255))
    pts = [(BOARD - 86, 150, 190, WARM, .72), (BOARD + 86, 150, 190, WARM, .72), (616, 240, 130, WARM, .62), (132, 284, 110, (255, 130, 60), .7), (800, 226, 90, (220, 200, 120), .4), (206, 146, 120, (230, 150, 130), .4), (700, 146, 120, (230, 150, 130), .4), (450, 330, 420, WARM, .22)]
    out = lights(pg.im, pts, (.6, .55, .6)).convert('RGB')
    out.save(HERE / 'base-cuartel.webp', quality=90, method=5)
    return 'sala', out.size, (HERE / 'base-cuartel.webp').stat().st_size


JOBS = {'exterior': (exterior,), 'sala': (room,), 'fondo': (sky, ruins), 'barcos': (boats,)}


def main():
    wanted = sys.argv[1:] or list(JOBS)
    with Pool(5) as pool:
        for r in [pool.apply_async(f) for n in wanted for f in JOBS[n]]:
            print(*r.get())


if __name__ == '__main__':
    main()
