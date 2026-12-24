"""Escenario y efectos de la misión 10, modelados con modelo_pixel.py o pintados con ruido.

    python assets/sprites/build-cenit.py [pista base antena bateria efectos]

  pista-cenit.webp        pista, calle de rodaje y plataforma vistas desde arriba (512×1024, 4,4 px por unidad)
  base-cenit.webp         hangar abierto, torre con radomo, palmeras y balizas (celdas de 400×264)
  antena-cenit-8.webp     antena repetidora sobre su plataforma: girando y destruida (8 cuadros de 128×136)
  bateria-cenit-8.webp    batería antiaérea en ocho rumbos y destruida (8 cuadros de 104×104)
  humo-cenit-8.webp       bocanada de humo negro (8 cuadros de 96×96)
  explosion-cenit-8.webp  explosión grande (8 cuadros de 192×192)
  llama-interceptor-8.webp  chorro de las toberas visto de lado (fila 0) y de frente (fila 1), 8 cuadros de 48×96
  columna-mar-8.webp      columna de agua al caer la fortaleza (8 cuadros de 256×256)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, stone, noise, grain, blend, rgb, _hash  # noqa: E402

HERE = Path(__file__).parent
SUNSET = dict(sun=(-.5, .66, .56), warm=(1.16, .98, .8), cool=(.4, .42, .56), rim=(1.0, .56, .36))
INK = (17, 15, 26)


def save(image, name, colors=None):
    if colors:
        a = image.getchannel('A')
        image = image.convert('RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
        image.putalpha(a)
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (HERE / name).stat().st_size)


def strip(cells, name):
    w, h = cells[0].size
    out = Image.new('RGBA', (w * len(cells), h))
    for i, cell in enumerate(cells):
        out.paste(cell, (i * w, 0))
    save(out, name)


# ── Pista: la fila 1023 es el arranque y la 0 el final ──
def runway():
    W, H, K = 512, 1024, 4.4
    Y, X = np.mgrid[0:H, 0:W].astype(float)
    u, v = X.ravel(), Y.ravel()
    x, z = (u - W / 2) / K, (H - 1 - v) / K        # unidades: lateral y avance
    # Hierba y tierra con matas.
    tone = grain(u / 26, v / 26, 3)
    c = blend(rgb(96, 108, 52) * np.ones((len(u), 1)), rgb(58, 82, 44), (tone - .42) * 5)
    c = blend(c, rgb(156, 126, 76), (grain(u / 34, v / 30, 11) - .6) * 9)
    c *= (.78 + .44 * grain(u / 3, v / 3, 5))[:, None]
    bush = noise(u / 7, v / 7, 17) > .8
    c = np.where((bush & (np.abs(x) > 17))[:, None], c * .62 + rgb(4, 14, 4), c)
    c = np.where((np.roll(bush, W) & ~bush)[:, None], c * 1.18, c)

    def concrete(c, inside, tint, slab, seed):
        g = rgb(*tint) * (.82 + .32 * grain(u / 9, v / 9, seed))[:, None] * (.93 + .14 * _hash(np.floor(u / slab), np.floor(v / slab), seed))[:, None]
        g = np.where(((np.mod(u, slab) < 1.2) | (np.mod(v, slab) < 1.2))[:, None], g * .74, g)
        crack = np.abs(noise(u / 17, v / 21, seed + 2) - .5) < .012
        g = np.where(crack[:, None], g * .62, g)
        return np.where(inside[:, None], g, c)

    wob = 1.3 * (noise(u * 0 + 2, v / 5, 9) - .5)
    # Plataforma del hangar a la izquierda, calle de rodaje y curva hasta la cabecera.
    apron = (x < -17 + wob) & (x > -50 - wob) & (z > 4 + wob) & (z < 58 + wob)
    taxi = (x < 0) & (x > -30) & (np.abs(z - 16) < 7 + wob)
    c = concrete(c, apron | taxi, (150, 134, 118), 31, 21)
    line = taxi & (np.abs(z - 16) < .45) & (x > -40) | apron & (np.abs(x + 30) < .4) & (z > 16) & (z < 50)
    c = np.where((line & (noise(u / 3, v / 3, 6) < .8))[:, None], rgb(226, 172, 62), c)
    # Asfalto de la pista con arcén, manchas de goma y pintura gastada.
    shoulder = np.abs(x) < 15.2 + wob
    c = concrete(c, shoulder, (134, 120, 108), 26, 31)
    strip_ = np.abs(x) < 12.6
    asphalt = rgb(74, 71, 82) * (.76 + .44 * grain(u / 4, v / 7, 41))[:, None]
    asphalt = np.where((noise(u / 1.4, v / 1.4, 43) > .87)[:, None], asphalt * 1.32, asphalt)
    seam = (np.abs(np.mod(v, 88) - 44) < .7) | (np.abs(np.abs(x) - 6.3) < .13)
    asphalt = np.where(seam[:, None], asphalt * .7, asphalt)
    rubber = np.exp(-((np.abs(x) - 2.1) / .8) ** 2) * np.exp(-((z - 46) / 44) ** 2) * (.5 + .7 * noise(u / 2, v / 60, 45))
    asphalt = blend(asphalt, rgb(30, 28, 36), rubber)
    patch = _hash(np.floor(u / 23), np.floor(v / 47), 47) > .9
    asphalt = np.where(patch[:, None], asphalt * .84, asphalt)
    c = np.where(strip_[:, None], asphalt, c)
    worn = grain(u / 3, v / 5, 51) < .64
    keys = (np.abs(np.mod(np.abs(x) - 1.7, 2.6) - 1.3) < .72) & (np.abs(x) > 1.7) & (np.abs(x) < 12)
    marks = keys & ((np.abs(z - 9) < 5) | (np.abs(z - 222) < 5))
    marks |= (np.abs(x) < .42) & (np.mod(z, 18) < 10) & (z > 32) & (z < 206)
    marks |= (np.abs(np.abs(x) - 11.7) < .28)
    marks |= (np.abs(np.abs(x) - 5.2) < .9) & (np.abs(z - 44) < 6)
    # Rumbo de pista «10»: el número del contrato.
    n1 = (np.abs(x + 2.1) < .55) & (np.abs(z - 24) < 5)
    n0 = (np.maximum(np.abs(x - 1.8) / 2.0, np.abs(z - 24) / 5) < 1) & ~((np.abs(x - 1.8) < .95) & (np.abs(z - 24) < 3.7))
    marks |= n1 | n0
    c = np.where((marks & strip_ & worn)[:, None], rgb(226, 220, 200) * (.86 + .22 * noise(u / 2, v / 2, 53))[:, None], c)
    # Sombra del hangar, en la hora dorada.
    shade = (x > -45) & (x < -13) & (z > 58 - (x + 45) * .1) & (z < 66)
    c = np.where(shade[:, None], c * .7, c)
    # El borde se deshace en la isla de la textura general.
    edge = np.minimum.reduce([u, W - 1 - u, v * 1.4, (H - 1 - v) * 1.4]) / 60
    keep = edge > noise(u / 6, v / 6, 61) * .7 + noise(u / 1.5, v / 1.5, 62) * .3
    keep |= shoulder & (z > 3) & (z < 229)
    img = np.dstack([np.clip(c, 0, 255).reshape(H, W, 3), (keep * 255).reshape(H, W)]).astype(np.uint8)
    save(Image.fromarray(img, 'RGBA'), 'pista-cenit.webp', 96)


# ── Edificios de la base ──
def corrugated(base, seed=4, axis=2, rust=.7):
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, axis], p[:, 1] + p[:, 0] * .4
        c = base * (.8 + .28 * np.abs(np.mod(u, 5) / 2.5 - 1))[:, None] * (.86 + .28 * grain(u / 9, v / 9, seed))[:, None]
        streak = noise(u / 3, v / 28, seed + 2) * .7 + noise(u / 11, v / 16, seed + 3) * .5
        return blend(c, rgb(140, 74, 40) * (.8 + .4 * grain(u / 3, v / 3, seed))[:, None], (streak - (1.0 - .3 * rust)) * 6)
    return mat


def hangar():
    """Hangar de bóveda con las puertas corridas y las luces encendidas. La boca mira a quien mira."""
    sc = Scene(400, 264, (176, 250), yaw=17, pitch=9, scale=.96, **SUNSET)
    R, D, S = 150, 230, 26
    roof = corrugated((176, 112, 74), 5)
    arc = [(math.cos(a) * R, S + math.sin(a) * R * .92) for a in np.linspace(math.pi, 0, 19)]
    sc.grid([[(x, y, z) for z in np.linspace(0, -D, 9)] for x, y in arc], roof)
    for z in (0, -58, -116, -174):
        sc.line([(x * 1.012, y + 2, z) for x, y in arc], 3.4, flat((104, 68, 54)))
    for d in (-1, 1):
        sc.box((d * R - 5, d * R + 5), (0, S + 4), (-D, 4), paint((150, 128, 104), 26, seed=8))
    # Interior: fondo con luz cálida, cerchas, focos y estantes.
    def inside(p, n):
        lamp = np.exp(-((p[:, 0] / 95) ** 2 + ((p[:, 1] - 74) / 74) ** 2))
        c = blend(rgb(58, 42, 46) * np.ones((len(p), 1)), rgb(226, 156, 82), lamp * .9)
        c = np.where((np.mod(p[:, 0] + 200, 27) < 2.2)[:, None], c * .72, c)
        return np.where((np.mod(p[:, 1], 33) < 1.8)[:, None], c * .78, c)
    inside.lit = True
    for i in range(len(arc) - 1):
        (a, b), (c, d) = arc[i], arc[i + 1]
        sc.quad((a, 0, -118), (c, 0, -118), (c, d, -118), (a, b, -118), inside, part=900)
    sc.count = 901
    sc.quad((-R, .2, -118), (R, .2, -118), (R, .2, 0), (-R, .2, 0), lambda p, n: rgb(150, 112, 78) * (.8 + .3 * grain(p[:, 0] / 9, p[:, 2] / 9, 2))[:, None])
    for z in (-34, -78):
        sc.line([(-R * .92, S + 46, z), (0, S + 92, z), (R * .92, S + 46, z)], 2.2, flat((92, 72, 70)))
        sc.line([(-R * .92, S + 46, z), (R * .92, S + 46, z)], 1.8, flat((92, 72, 70)))
        for x in (-70, 0, 70):
            sc.tube((x, S + 45, z), (x, S + 36, z), 7, flat((60, 54, 62)), 9)
            sc.ball((x, S + 35, z), 5, glow((255, 232, 168)))
    for x, h in ((-112, 34), (-96, 52), (108, 44)):
        sc.box((x - 13, x + 13), (0, h), (-104, -80), paint((84, 104, 96), 13, seed=int(h)))
    for x in (88, 104, 120):
        sc.tube((x, 0, -58), (x, 24, -58), 8, paint((176, 74, 44), 0, rust=.7, seed=x))
    # Frontón: chapa pintada sobre la boca, con el rótulo de la pista y puertas corridas a los lados.
    face = paint((196, 176, 140), 30, rust=.55, seed=12)
    top = 112
    for i in range(len(arc) - 1):
        (a, b), (c, d) = arc[i], arc[i + 1]
        if max(b, d) > top:
            sc.quad((a, min(top, b), 2), (c, min(top, d), 2), (c, d, 2), (a, b, 2), face, part=950)
    sc.count = 951
    sc.box((-R + 2, R - 2), (top - 5, top + 4), (0, 9), stripes((214, 158, 52), (44, 38, 44), 9))
    for d in (-1, 1):
        for k in (0, 1):
            x0, x1 = sorted((d * (R - 4 - k * 9), d * (R - 42 - k * 13)))
            sc.box((x0, x1), (0, top - 5), (5 - k * 4, 8 - k * 4), paint((166, 150, 124), 12, rust=.7, seed=20 + k))
        sc.ball((d * (R - 12), top + 12, 10), 4.4, glow((255, 92, 66)))
    sign = lambda p, n: np.where(((np.abs(np.mod(p[:, 0] + 34, 17) - 8.5) < 5.4) & (np.abs(p[:, 1] - 134) < 6.5))[:, None], rgb(236, 206, 130), rgb(40, 58, 66)) * (.86 + .2 * grain(p[:, 0] / 5, p[:, 1] / 5, 6))[:, None]
    sc.box((-42, 42), (122, 146), (3, 7), sign)
    for x, s in ((-168, 15), (166, 13), (182, 10)):
        sc.box((x - s, x + s), (0, s * 1.5), (8, 8 + s * 2), planks((158, 114, 70), 6, 1, 40, 3))
    return sc.finish()


def tower():
    """Torre de control con radomo y antena de rejilla."""
    sc = Scene(400, 264, (150, 250), yaw=24, pitch=9, scale=.92, **SUNSET)
    wall = stone((188, 170, 142), seed=7)
    sc.box((-54, 54), (0, 44), (-44, 44), wall, top=flat((112, 98, 92)))
    for x in (-40, -20, 0, 20, 40):
        sc.box((x - 6, x + 6), (16, 32), (44, 45.5), glow((255, 206, 122)) if x in (-20, 40) else flat((52, 66, 80)))
    sc.box((-30, 30), (44, 168), (-28, 28), wall, taper=5)
    for y in (70, 100, 130):
        sc.box((-6, 6), (y, y + 13), (24, 28.5), flat((52, 66, 80)))
    sc.box((-40, 40), (168, 175), (-38, 38), paint((122, 112, 110), 14, seed=3))
    def cabin(p, n):
        u = np.where(np.abs(n[:, 0]) > .7, p[:, 2], p[:, 0])
        c = blend(rgb(52, 92, 108) * np.ones((len(p), 1)), rgb(255, 196, 118), (p[:, 1] - 178) / 26 + .3 * noise(u / 9, p[:, 1] / 6, 4) - .3)
        return np.where((np.mod(u + 40, 14) < 2)[:, None], rgb(60, 52, 58), c)
    sc.box((-34, 34), (175, 200), (-32, 32), cabin, taper=-4)
    sc.box((-42, 42), (200, 208), (-40, 40), paint((176, 96, 58), 14, seed=5), taper=6)
    sc.line([(-10, 208, 0), (-10, 246, 0)], 1.4, flat((92, 88, 96)))
    sc.ball((-10, 247, 0), 3, glow((255, 92, 66)))
    # Radomo sobre su caseta.
    sc.box((104, 176), (0, 52), (-36, 36), wall, top=flat((112, 98, 92)))
    sc.box((132, 148), (0, 26), (36, 37.5), flat((70, 54, 50)))
    def dome(p, n):
        a, b = np.arctan2(p[:, 2], p[:, 0] - 140) * 4, (p[:, 1] - 84) / 11
        c = rgb(222, 212, 190) * (.9 + .16 * grain(a * 2, b * 2, 5))[:, None]
        cell = np.minimum(np.abs(np.mod(a + b * .5, 1) - .5), np.abs(np.mod(b, 1) - .5))
        return np.where((np.abs(np.mod(a + b * .5, 1)) < .1)[:, None] | (np.abs(np.mod(b, 1)) < .1)[:, None], c * .74, c) + 0 * cell[:, None]
    sc.ball((140, 84, 0), 42, dome)
    # Torre de rejilla.
    steel = flat((150, 70, 52))
    base, high = 20, 220
    for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        sc.line([(224 + a * base, 0, b * base), (224 + a * 4, high, b * 4)], 1.8, steel)
    for k in range(7):
        y0, y1 = high * k / 7, high * (k + 1) / 7
        w0, w1 = base - 16 * k / 7, base - 16 * (k + 1) / 7
        sc.line([(224 - w0, y0, w0), (224 + w1, y1, w1)], 1.1, steel)
        sc.line([(224 + w0, y0, w0), (224 - w1, y1, w1)], 1.1, steel)
        sc.line([(224 - w1, y1, w1), (224 + w1, y1, w1), (224 + w1, y1, -w1)], 1.2, steel)
    sc.ball((224, high + 3, 0), 3.4, glow((255, 92, 66)))
    return sc.finish()


def palms():
    sc = Scene(400, 264, (200, 246), yaw=10, pitch=12, scale=1.0, **SUNSET)
    bark = planks((138, 100, 70), 9, 1, 30, 8)
    leaf = lambda p, n: blend(rgb(52, 98, 50) * np.ones((len(p), 1)), rgb(168, 172, 72), grain(p[:, 0] / 9, p[:, 2] / 9, 4) * 1.5 - .5)
    rng = np.random.default_rng(4)
    for x, z, h, lean in ((-120, -10, 150, 26), (-70, 20, 118, -20), (60, -14, 164, -30), (118, 16, 126, 24), (0, 0, 96, 12)):
        trunk = [(x + lean * (t ** 1.7), h * t, z) for t in np.linspace(0, 1, 8)]
        part = sc.new()
        for i in range(7):
            sc.tube(trunk[i], trunk[i + 1], 6.5 - i * .45, bark, 6 - i * .45, 8, part, cap=False)
        tx, ty, tz = trunk[-1]
        for k in range(11):
            a = k * math.tau / 11 + rng.random() * .4
            length, rise = 46 + rng.random() * 18, 14 + rng.random() * 16
            rib = [(tx + math.cos(a) * length * t, ty + rise * math.sin(t * 2.2) - 34 * t * t, tz + math.sin(a) * length * t) for t in np.linspace(0, 1, 6)]
            side = (-math.sin(a), 0, math.cos(a))
            rows = [[tuple(np.array(p) + np.array(side) * w * s + np.array([0, -abs(s) * w * .5, 0])) for s in (-1, 0, 1)] for p, w in zip(rib, (2, 9, 11, 10, 6, .6))]
            sc.grid(rows, leaf)
        for k in range(3):
            sc.ball((tx + k * 5 - 5, ty - 4, tz + 5), 4, flat((116, 72, 44)))
    bush = lambda p, n: blend(rgb(44, 78, 42) * np.ones((len(p), 1)), rgb(136, 146, 64), noise(p[:, 0] / 5, p[:, 1] / 5, 6) * 1.6 - .6)
    for x, r in ((-150, 22), (-96, 17), (-30, 24), (34, 19), (90, 25), (146, 18)):
        sc.ball((x, r * .5, 26), r, bush)
        sc.ball((x + r * .8, r * .35, 32), r * .7, bush)
    return sc.finish()


def lamp():
    """Baliza de pista y manga de viento."""
    sc = Scene(400, 264, (90, 250), yaw=20, pitch=10, scale=1.6, **SUNSET)
    sc.tube((0, 0, 0), (0, 8, 0), 6, paint((214, 158, 52), 0, seed=2), 5)
    sc.ball((0, 13, 0), 6, glow((255, 226, 150)))
    sc.tube((110, 0, 0), (110, 118, 0), 2.4, flat((186, 178, 170)))
    rows = []
    for i, x in enumerate(np.linspace(0, 58, 8)):
        r = 11 - i * .85
        rows.append([(110 + x, 112 - x * .12 + math.sin(i * .9) * 2 + r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, math.tau, 11)])
    sc.grid(rows, lambda p, n: np.where((np.mod(p[:, 0] - 110, 18) < 9)[:, None], rgb(232, 104, 48), rgb(238, 226, 204)) * (.85 + .2 * grain(p[:, 0] / 4, p[:, 1] / 4, 2))[:, None])
    return sc.finish()


# ── Blancos de superficie: se ven casi desde arriba ──
def platform(sc, r=52, seed=1):
    deck = lambda p, n: np.where((np.mod(p[:, 0], 13) < 1.1)[:, None], .6, 1) * paint((112, 106, 112), 0, rust=.75, seed=seed)(p, n)
    ring = [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(0, math.tau, 9) + math.pi / 8]
    side = stripes((210, 150, 48), (46, 40, 48), 8)
    for (a, b), (c, d) in zip(ring, ring[1:]):
        sc.quad((a, -14, b), (c, -14, d), (c, 0, d), (a, 0, b), side, part=40)
        sc.quad((a * .8, -34, b * .8), (c * .8, -34, d * .8), (c, -14, d), (a, -14, b), flat((52, 48, 58)), part=41)
        sc.tri((0, 0, 0), (a, 0, b), (c, 0, d), (0, 1, 0), (0, 1, 0), (0, 1, 0), deck, 42)
        sc.line([(a * .95, 0, b * .95), (a * .95, 9, b * .95)], 1.2, flat((196, 190, 180)))
        sc.line([(a * .95, 9, b * .95), (c * .95, 9, d * .95)], .9, flat((196, 190, 180)))
    sc.count = max(sc.count, 60)


def antenna_cell(job):
    kind, i = job
    sc = Scene(128, 136, (64, 88), yaw=8, pitch=52, scale=1, **SUNSET)
    platform(sc, seed=3)
    dark, metal = paint((74, 60, 82), 16, seed=5, rust=.3), paint((136, 52, 60), 18, seed=6, rust=.3)
    if kind:                       # restos: base rota, plato caído y brasas
        sc.tube((0, 0, 0), (0, 16, 0), 20, paint((52, 44, 50), 9, rust=1, seed=9), 14)
        sc.line([(0, 14, 0), (12, 34, 6), (30, 26, 16)], 3.4, flat((60, 50, 56)))
        rows = [[(26 + math.cos(a) * r * .9, 6 + r * .3 + (3 if (k * 7 + j) % 5 == 0 else 0), 20 + math.sin(a) * r * .7) for k, a in enumerate(np.linspace(0, 5.1, 12))] for j, r in enumerate((3, 12, 24))]
        sc.grid(rows, paint((92, 74, 78), 7, rust=1, seed=10))
        for k in range(12):
            a, r = k * 2.4 + i * .1, 10 + (k * 7) % 30
            sc.ball((math.cos(a) * r, 2, math.sin(a) * r), 1.6 + (k + i) % 3, glow((255, 150, 60) if (k + i) % 3 else (255, 214, 120)))
        return sc.finish(90)
    a = i * math.tau / 8
    sc.box((-24, 24), (0, 14), (-24, 24), dark, taper=4)
    sc.tube((0, 14, 0), (0, 30, 0), 13, metal, 9)
    for d in (-1, 1):
        sc.box((d * 34 - 6, d * 34 + 6), (0, 12), (-8, 8), metal, taper=1)
        sc.ball((d * 34, 14, 0), 2.6, glow((206, 132, 255) if (i + d) % 4 < 2 else (120, 70, 170)))
    # Plato parabólico inclinado que da la vuelta completa.
    f = np.array([math.cos(a) * .82, .57, math.sin(a) * .82])
    side = np.array([-math.sin(a), 0, math.cos(a)])
    up = np.cross(side, f)
    c = np.array([0, 38, 0])
    rows = [[c + f * (r * r / 60) + (side * math.cos(t) + up * math.sin(t)) * r for t in np.linspace(0, math.tau, 17)] for r in (1, 9, 18, 27, 33)]
    dish = lambda p, n: np.where((np.mod(np.linalg.norm(p - c, axis=1), 11) < 1.5)[:, None], .7, 1) * (rgb(206, 196, 190) * (.86 + .2 * grain(p[:, 0] / 6, p[:, 2] / 6, 4))[:, None])
    sc.grid(rows, dish)
    sc.line([tuple(c + f * 18 + side * 31), tuple(c + f * 34), tuple(c + f * 18 - side * 31)], 1.2, flat((90, 82, 96)))
    sc.ball(c + f * 34, 5, glow((214, 140, 255)))
    return sc.finish(90)


def antenna():
    jobs = [(k, i) for k in (0, 1) for i in range(8)]
    with Pool(8) as pool:
        cells = pool.map(antenna_cell, jobs)
    out = Image.new('RGBA', (128 * 8, 136 * 2))
    for (k, i), cell in zip(jobs, cells):
        out.paste(cell, (i * 128, k * 136))
    save(out, 'antena-cenit-8.webp')


def battery_cell(job):
    kind, i = job
    sc = Scene(104, 104, (52, 66), yaw=0, pitch=52, scale=1, **SUNSET)
    platform(sc, 42, 13)
    metal, dark = paint((122, 48, 56), 14, seed=6, rust=.35), paint((66, 58, 78), 12, seed=7, rust=.3)
    if kind:
        sc.tube((0, 0, 0), (0, 10, 0), 20, paint((50, 44, 50), 8, rust=1, seed=9), 15)
        sc.line([(-4, 10, 0), (14, 20, 10), (34, 8, 18)], 3.6, flat((58, 50, 56)))
        for k in range(10):
            a, r = k * 2.4 + i * .1, 8 + (k * 7) % 24
            sc.ball((math.cos(a) * r, 2, math.sin(a) * r), 1.5 + (k + i) % 3, glow((255, 150, 60) if (k + i) % 3 else (255, 214, 120)))
        return sc.finish(90)
    a = i * math.tau / 8                # rumbo 0: hacia abajo en pantalla; gira hacia la derecha
    f, s = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
    sc.tube((0, 0, 0), (0, 9, 0), 24, dark, 22)
    sc.tube((0, 9, 0), (0, 24, 0), 18, metal, 12)
    sc.ball((0, 24, 0), 8, glow((206, 132, 255)))
    for d in (-1, 1):
        o = s * d * 12 + np.array([0, 17, 0])
        sc.tube(tuple(o - f * 12), tuple(o + f * 10), 7, metal, 6)
        sc.tube(tuple(o + f * 10), tuple(o + f * 36 + np.array([0, 9, 0])), 3.6, dark, 3)
        sc.tube(tuple(o + f * 33 + np.array([0, 8, 0])), tuple(o + f * 39 + np.array([0, 10, 0])), 4.8, flat((44, 38, 48)), 4.8)
    return sc.finish(90)


def battery():
    jobs = [(k, i) for k in (0, 1) for i in range(8)]
    with Pool(8) as pool:
        cells = pool.map(battery_cell, jobs)
    out = Image.new('RGBA', (104 * 8, 104 * 2))
    for (k, i), cell in zip(jobs, cells):
        out.paste(cell, (i * 104, k * 104))
    save(out, 'bateria-cenit-8.webp')


# ── Efectos: masas de nubes con bandas de color y borde de tinta ──
def bands(value, stops):
    out = np.zeros(value.shape + (3,))
    for limit, tone in stops:
        out = np.where((value >= limit)[..., None], np.array(tone, float), out)
    return out


def inked(color, alpha):
    ring = np.zeros_like(alpha)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        ring |= np.roll(alpha, (dy, dx), (0, 1))
    ring &= ~alpha
    ring[[0, -1]] = False
    ring[:, [0, -1]] = False
    out = np.where(alpha[..., None], color, np.array(INK, float))
    return Image.fromarray(np.dstack([np.clip(out, 0, 255), (alpha | ring) * 255]).astype(np.uint8), 'RGBA')


def puffs(size, blobs, seed):
    """Campo de bolas con textura: devuelve densidad, luz y color de cada píxel."""
    Y, X = np.mgrid[0:size, 0:size].astype(float)
    field, light = np.full((size, size), -9.0), np.zeros((size, size))
    for x, y, r in blobs:
        dx, dy = (X - x) / r, (Y - y) / r
        d = 1 - np.hypot(dx, dy) + .34 * (grain((X.ravel() + seed * 9) / (r * .5), (Y.ravel() + seed * 5) / (r * .5), seed).reshape(size, size) - .5)
        high = np.sqrt(np.clip(d, 0, 1))
        lum = high * .5 + np.clip(-dx * .45 - dy * .62, -1, 1) * .6
        light = np.where(d > field, lum, light)
        field = np.maximum(field, d)
    return field, light


def smoke():
    cells = []
    for f in range(8):
        rng = np.random.default_rng(5)
        t = f / 7
        blobs = [(48 + math.cos(k * 2.4) * (4 + 24 * t) * (.4 + rng.random()), 50 - 10 * t + math.sin(k * 2.4) * (4 + 20 * t) * (.4 + rng.random()), (9 + 13 * t) * (.7 + .5 * rng.random())) for k in range(8)]
        field, light = puffs(96, blobs, 3)
        color = bands(light, [(-9, (30, 26, 38)), (.02, (48, 42, 54)), (.24, (70, 62, 72)), (.46, (98, 86, 92)), (.7, (134, 116, 112))])
        hole = grain(*[a.ravel() / 9 for a in np.mgrid[0:96, 0:96].astype(float)], 21).reshape(96, 96)
        cells.append(inked(color, (field > .1) & (hole > t * 1.15 - .52)))
    strip(cells, 'humo-cenit-8.webp')


def flame():
    cells = []
    Y, X = np.mgrid[0:96, 0:48].astype(float)
    for f in range(8):
        flick = 1 + .12 * math.sin(f * math.tau / 8 * 3) + .06 * math.sin(f * math.tau / 8 * 5 + 1)
        v = Y / (88 * flick)
        wide = 13 * np.sqrt(np.clip(1 - v, 0, 1)) * (1 + .16 * np.sin(v * 17 - f * math.tau / 8 * 2)) * np.clip(v * 9 + .62, 0, 1)
        k = 1 - np.abs(X - 23.5) / np.maximum(.1, wide)
        heat = np.clip(k * 1.05 + .25 - v * .55, 0, 2)
        color = bands(heat, [(-9, (204, 72, 36)), (.3, (246, 132, 48)), (.52, (255, 200, 92)), (.76, (255, 246, 206)), (1.0, (206, 240, 255))])
        color = np.where(((v < .3) & (k < .4))[..., None], np.array((92, 166, 232), float), color)
        side = np.dstack([np.clip(color, 0, 255), ((k > 0) & (v < 1)) * 255]).astype(np.uint8)
        r = np.hypot(X - 23.5, Y - 47.5) / (21 * (.9 + .1 * flick))
        a = np.arctan2(Y - 47.5, X - 23.5)
        r = r * (1 + .07 * np.sin(a * 6 + f * math.tau / 8 * 2))
        color = bands(1 - r, [(-9, (190, 66, 38)), (.2, (246, 132, 48)), (.4, (255, 200, 92)), (.62, (255, 248, 214))])
        front = np.dstack([color, (r < 1) * 255]).astype(np.uint8)
        cells.append(Image.fromarray(np.vstack([side, front]), 'RGBA'))
    strip(cells, 'llama-interceptor-8.webp')


def explosion():
    size, cells = 192, []
    for f in range(8):
        rng = np.random.default_rng(8)
        t = f / 7
        grow = 1 - (1 - t) ** 2.6
        blobs = []
        for k in range(15):
            a, far = k * 2.399, (.25 + .75 * rng.random()) * (12 + 54 * grow)
            blobs.append((96 + math.cos(a) * far, 98 + math.sin(a) * far * .92 - 14 * t, (12 + 26 * math.sin(min(1, t * 1.25 + .16) * math.pi * .62)) * (.65 + .6 * rng.random())))
        field, light = puffs(size, blobs, 7)
        heat = np.clip(field * 1.05 + light * .42 + .62 - t * 1.16, 0, 1.4)
        fire = bands(heat, [(-9, (44, 34, 44)), (.16, (84, 48, 46)), (.34, (160, 52, 34)), (.52, (228, 98, 36)), (.72, (255, 168, 58)), (.92, (255, 226, 134)), (1.1, (255, 250, 224))])
        soot = bands(light, [(-9, (34, 28, 40)), (.1, (56, 48, 58)), (.4, (88, 76, 80)), (.68, (122, 104, 100))])
        color = np.where((heat < .2)[..., None], soot, fire)
        hole = grain(*[a.ravel() / 15 for a in np.mgrid[0:size, 0:size].astype(float)], 31).reshape(size, size)
        alpha = (field > .06) & (hole > (t - .5) * 1.5)
        # Chispas que salen despedidas.
        for k in range(26):
            a, reach = k * 2.4 + .4, (22 + 74 * grow) * (.6 + .5 * rng.random())
            x, y = int(96 + math.cos(a) * reach), int(96 + math.sin(a) * reach + 26 * t * t)
            n = 3 if t < .5 else 2
            if t < .9 and 4 < x < size - 6 and 4 < y < size - 6:
                alpha[y:y + n, x:x + n] = True
                color[y:y + n, x:x + n] = (255, 224, 130) if k % 3 else (255, 150, 60)
        cells.append(inked(color, alpha))
    strip(cells, 'explosion-cenit-8.webp')


def splash():
    """Cada chorro es una gota que deja estela: sube, se abre y cae. De atrás (verde agua) hacia delante (espuma)."""
    size, cells = 256, []
    rng = np.random.default_rng(12)
    jets = []
    for k in range(230):
        depth = k / 229
        lean = (rng.random() - .5) * 2
        jets.append((depth, lean * abs(lean) ** .35, (.42 + .58 * rng.random()) * (1 - .62 * abs(lean) ** 1.3), rng.random() * .16, .6 + .7 * rng.random()))
    tones = [(46, 98, 124), (78, 138, 158), (120, 180, 188), (170, 214, 212), (222, 240, 230), (255, 248, 232)]
    for f in range(8):
        t = (f + .75) / 8
        im = Image.new('RGBA', (size, size))
        d = ImageDraw.Draw(im)
        for depth, lean, power, late, thick in jets:
            tone = tones[min(5, int(depth * 4.2 + (1 - abs(lean)) * 1.9))]
            if lean > .25 and depth > .5:
                tone = tuple(int(a * .6 + b * .4) for a, b in zip(tone, (255, 188, 142)))
            for j in range(15):
                u = t - late - j * .017 * (1 + 2.2 * (1 - t))
                if u <= 0:
                    break
                x = 128 + lean * (14 + 116 * u) + lean * 10
                y = 240 - (power * 880 * u - 940 * u * u) * .98
                if y > 243:
                    continue
                r = max(.8, thick * (6.6 - j * .3) * (1 - .55 * u) * (1 - .25 * abs(lean)))
                d.ellipse([x - r, y - r * 1.5, x + r, y + r * 1.5], fill=(*tone, 255))
        # Corona de espuma que se abre sobre el mar.
        wide = 26 + 96 * t ** .7
        for k in range(90):
            a = rng.random() * math.tau
            x, y = 128 + math.cos(a) * wide * (.7 + .3 * rng.random()), 240 + math.sin(a) * 7
            r = (6.5 - 4.6 * t) * (.5 + .8 * rng.random())
            d.ellipse([x - r * 1.7, y - r, x + r * 1.7, y + r], fill=(*tones[2 + k % 4], 255))
        a = np.array(im).astype(float)
        streak = noise(np.tile(np.arange(size), size) / 1.7, np.repeat(np.arange(size), size) / 15, 9).reshape(size, size)
        color = a[..., :3] * (.84 + .3 * streak)[..., None]
        cells.append(inked(color, (a[..., 3] > 127) & (streak > (t - .62) * 1.3)))
    strip(cells, 'columna-mar-8.webp')


def base():
    cells = [hangar(), tower(), palms(), lamp()]
    strip(cells, 'base-cenit.webp')


PARTS = {'pista': runway, 'base': base, 'antena': antenna, 'bateria': battery, 'humo': smoke, 'explosion': explosion, 'llama': flame, 'mar': splash}
if __name__ == '__main__':
    for name in sys.argv[1:] or PARTS:
        PARTS[name]()
