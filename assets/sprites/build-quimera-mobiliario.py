"""Mobiliario que se rompe en el Distrito Quimera, con sus tres estados, y la fauna del muelle.

    python assets/sprites/build-quimera-mobiliario.py

  quimera-mobiliario.webp   filas: barrica, pescado, hidrante, expendedora, generador, tanque, furgón
                            columnas: entero, dañado, roto
  quimera-fauna.webp        rata a la carrera (4 × 44×26) y pez dando coletazos (4 × 44×26);
                            debajo, gaviota posada y cuatro aleteos (44×34)
"""
import importlib.util
import math
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('escenario', HERE / 'build-quimera-escenario.py')
E = importlib.util.module_from_spec(spec)
spec.loader.exec_module(E)
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, noise, grain, blend, rgb, picture  # noqa: E402

NIGHT, LAB, WARM, GREEN, BLUE = E.NIGHT, E.LAB, E.WARM, E.GREEN, E.BLUE
CELLS = dict(cask=(84, 80), fish=(116, 72), hydrant=(76, 82), vending=(110, 150), generator=(136, 104), tank=(112, 160), van=(310, 170))
rand = lambda i, k=1: (math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1


def splinters(sc, n, spread, mat, seed, size=11, depth=20):
    for i in range(n):
        x, z, a = (rand(i, seed) - .5) * spread, (rand(i, seed + 1) - .5) * depth, rand(i, seed + 2) * math.pi
        d = size * (.5 + rand(i, seed + 3))
        sc.tube((x - d * math.cos(a), 2, z - d * .4 * math.sin(a)), (x + d * math.cos(a), 2 + 5 * rand(i, seed + 4), z + d * .4 * math.sin(a)), 2.6, mat, sides=5)


def glass(sc, corners, tone, cracks=0):
    """Vidrio encendido con brillo en diagonal y, si está dañado, grietas."""
    def mat(p, n):
        u, v = p[:, 0], p[:, 1]
        c = blend(rgb(*tone) * np.ones((len(p), 1)), rgb(236, 248, 255), .55 * (np.mod(u + v * .7, 46) < 7))
        if cracks:
            r = np.hypot(u - cracks[0], v - cracks[1])
            a = np.arctan2(v - cracks[1], u - cracks[0])
            line = (np.abs(np.mod(a * 9 / math.tau + .12 * np.sin(r / 4), 1) - .5) < 1.1 / np.maximum(r, 5)) | (np.abs(np.mod(r, 13) - 6) < .7)
            c = np.where((line & (r < 34))[:, None], rgb(238, 246, 250), c)
        return c
    mat.lit = True
    sc.quad(*corners, mat)


def cask(state):
    sc = Scene(84, 80, (42, 72), yaw=18, pitch=13, **NIGHT)
    wood, iron = planks((178, 112, 58), 7, 0, 90, 3), paint((112, 104, 116), 0, rust=.6, seed=4)
    if state == 2:
        for i, a in enumerate(np.linspace(-1.5, 1.5, 7)):
            sc.line([(18 * math.sin(a), 1, 14 * math.cos(a)), (31 * math.sin(a), 13 + 9 * rand(i), 20 * math.cos(a))], 3.4, wood)
        sc.ring((-3, 6, 4), (.1, 1, .15), 24, 1.8, iron)
        splinters(sc, 9, 66, wood, 5)
        return sc.finish(60)
    rows = []
    for i in range(11):
        y, ring = 54 * i / 10, []
        for a in np.linspace(0, math.tau, 21):
            r = 17 + 7.5 * math.sin(math.pi * i / 10)
            if state and abs(math.sin((a - 1.35) / 2)) < .17 and 3 < i < 9:
                r -= 4
            ring.append((r * math.cos(a), y, r * math.sin(a)))
        rows.append(ring)

    def staves(p, n):
        k = np.floor((np.arctan2(p[:, 2], p[:, 0]) + math.pi) * 14 / math.tau)
        edge = np.mod((np.arctan2(p[:, 2], p[:, 0]) + math.pi) * 14 / math.tau, 1) < .1
        return rgb(182, 114, 58) * (.78 + .3 * np.mod(np.sin(k * 7.3) * 91, 1) + .16 * grain(p[:, 0] / 3, p[:, 1] / 16, 6) - .35 * edge)[:, None] * np.where((np.hypot(p[:, 0] - 5, p[:, 1] - 32) < 10 + 4 * noise(p[:, 0] / 2, p[:, 1] / 2, 4)) & (p[:, 2] > 0) & (state == 1), .22, 1)[:, None]
    sc.grid(rows, staves)
    for y in (5, 15, 39, 49):
        sc.ring((0, y, 0), (.01, 1, 0), 17.6 + 7.5 * math.sin(math.pi * y / 54), 1.9, iron, steps=24, sides=6)
    sc.grid([[(r * math.cos(a), 52, r * math.sin(a)) for a in np.linspace(0, math.tau, 21)] for r in (17, 9, .5)], planks((196, 130, 72), 5, 0, 60, 6))
    sc.tube((0, 27, 24), (0, 27, 28), 3, flat((92, 60, 40)))
    if state:
        splinters(sc, 4, 56, wood, 9, 8)
    return sc.finish(70)


def fishy(sc, x, y, z, a, k=1.0, tone=(150, 178, 196)):
    skin = lambda p, n: rgb(*tone) * (.7 + .5 * (n[:, 1] > .1) - .22 * (np.mod(p[:, 0] * 1.4 + p[:, 1], 4) < 1.2))[:, None]
    c, s = math.cos(a), math.sin(a)
    sc.tube((x - 9 * k * c, y - 9 * k * s, z), (x, y, z), 1.2 * k, skin, 4 * k, sides=8)
    sc.tube((x, y, z), (x + 9 * k * c, y + 9 * k * s, z), 4 * k, skin, 1.6 * k, sides=8)
    sc.quad((x - 8 * k * c, y - 8 * k * s, z + 1), (x - 15 * k * c - 5 * k * s, y - 15 * k * s + 5 * k * c, z + 1), (x - 13 * k * c, y - 13 * k * s, z + 1), (x - 15 * k * c + 5 * k * s, y - 15 * k * s - 5 * k * c, z + 1), flat((112, 136, 162)))
    sc.ball((x + 6.4 * k * c, y + 6.4 * k * s + 1 * k, z + 2.6 * k), 1.1 * k, flat((20, 22, 32)))


def fish(state):
    sc = Scene(116, 72, (58, 62), yaw=16, pitch=22, **NIGHT)
    wood = planks((176, 124, 74), 8, 1, 90, 5)
    ice = lambda p, n: rgb(196, 222, 238) * (.7 + .42 * grain(p[:, 0] / 3, p[:, 2] / 3, 7))[:, None]
    if state == 2:
        for i in range(16):
            sc.ball(((rand(i) - .5) * 88, 2, (rand(i, 3) - .5) * 34), 2.4 + 3 * rand(i, 5), ice)
        splinters(sc, 8, 86, wood, 4, 13, 34)
        fishy(sc, -30, 5, 12, .1)
        fishy(sc, 26, 5, 6, 2.9)
        return sc.finish(70)
    for z in (-19, 19):
        for y in (0, 11, 22):
            if not (state and z > 0 and y == 22):
                sc.box((-42, 42), (y, y + 9), (z - 2, z + 2), wood)
    for x in (-42, 42):
        sc.box((x - 2, x + 2), (0, 31), (-20, 20), wood)
    for x in (-30, 30):
        sc.box((x - 4, x + 4), (0, 31 if not state else 20), (21, 24), planks((142, 96, 56), 4, 0, 30, 2))
    sc.grid([[(-39 + 78 * u, 24 + 6 * math.sin(math.pi * v) + 2 * math.sin(u * 19), -17 + 34 * v) for v in np.linspace(0, 1, 6)] for u in np.linspace(0, 1, 14)], ice)
    for i, (x, z, a) in enumerate(((-26, 4, .15), (-6, -5, 3.0), (12, 7, .3), (27, -4, 2.8), (2, 10, -.15))):
        fishy(sc, x, 33 + (i % 2) * 2, z, a, 1.05, ((150, 178, 196), (206, 122, 96))[i == 2])
    if state:
        fishy(sc, -20, 4, 30, .3)
        splinters(sc, 3, 70, wood, 8, 8, 50)
    return sc.finish(90)


def hydrant(state):
    sc = Scene(76, 82, (38, 74), yaw=22, pitch=12, **NIGHT)
    red, cap = paint((206, 62, 48), 0, rust=.45, seed=5), paint((222, 182, 84), 0, rust=.4, seed=6)
    sc.tube((0, 0, 0), (0, 6, 0), 17, red, 16, sides=16)
    if state == 2:
        sc.tube((0, 6, 0), (0, 21, 0), 10.5, red, 12, sides=14)
        sc.tube((0, 20.6, 0), (0, 21.4, 0), 8, flat((34, 46, 66)), sides=14)
        sc.tube((23, 5, 14), (31, 11, 17), 9, red, 5, sides=12)
        return sc.finish(60)
    t = 0 if not state else 5
    sc.tube((0, 6, 0), (t, 40, 0), 10.5, red, sides=16)
    sc.tube((t, 40, 0), (t * 1.2, 44, 0), 14, red, sides=16)
    sc.grid([[(t * 1.2 + 12 * math.cos(b) * math.cos(a), 44 + 12 * math.sin(b), 12 * math.cos(b) * math.sin(a)) for a in np.linspace(0, math.tau, 17)] for b in np.linspace(0, math.pi / 2 - .01, 6)], red)
    sc.tube((t * 1.2, 55, 0), (t * 1.3, 61, 0), 3.6, cap, sides=6)
    for d in (-1, 1):
        sc.tube((d * 9, 29, 0), (d * 19, 29, 0), 5.6, red, sides=12)
        sc.tube((d * 19, 29, 0), (d * 23, 29, 0), 7, cap, sides=8)
    sc.tube((t * .6, 27, 8), (t * .6, 27, 17), 7.5, red, sides=14)
    sc.tube((t * .6, 27, 17), (t * .6, 27, 21), 9, cap, sides=8)
    sc.line([(-19, 26, 3), (-12, 14, 12), (0, 18, 19)], 1.2, flat((126, 118, 128)))
    return sc.finish(70)


def vending(state):
    sc = Scene(110, 150, (55, 140), yaw=20, pitch=9, **NIGHT)
    shell, dark = paint((58, 104, 164), 40, rust=.4 + .2 * state, seed=6), flat((26, 28, 40))
    sc.box((-32, 32), (0, 5), (-22, 22), dark)
    sc.box((-34, 34), (5, 118), (-24, 24), shell)
    sc.box((-36, 36), (116, 124), (-26, 26), paint((206, 84, 62), 0, rust=.4, seed=7))
    board = Image.new('RGB', (44, 11), (214, 72, 58))
    ImageDraw.Draw(board).text((5, -1), 'MAREA', fill=(255, 238, 190))
    if state < 2:
        sign = picture(board, (-30, 113, 24.4), (60 / 44, 0, 0), (0, -14 / 11, 0))
        sign.lit = True
        sc.quad((-30, 99, 24.6), (30, 99, 24.6), (30, 113, 24.6), (-30, 113, 24.6), sign)
        glass(sc, [(-29, 36, 24.6), (13, 36, 24.6), (13, 95, 24.6), (-29, 95, 24.6)], (74, 150, 178), (-6, 66) if state else 0)
        for row in range(4):
            for i in range(4):
                x, y = -23 + i * 10, 41 + row * 14
                sc.tube((x, y, 26), (x, y + 8.5, 26), 3.1, glow(((236, 92, 66), (246, 196, 84), (120, 206, 128), (232, 236, 240))[(row + i) % 4]), sides=8)
    else:
        sc.quad((-29, 36, 24.6), (13, 36, 24.6), (13, 113, 24.6), (-29, 113, 24.6), dark)
        for row in range(3):
            sc.box((-28, 12), (47 + row * 17, 49 + row * 17), (20, 26), paint((126, 132, 140), 0, seed=row))
        for i, (x, y) in enumerate(((-22, 50), (4, 67), (-6, 50))):
            sc.tube((x, y, 26), (x, y + 8, 26), 3.1, flat(((214, 82, 60), (226, 180, 80), (112, 186, 118))[i]), sides=8)
        jag = [(-29, 36), (-22, 52), (-16, 38), (-6, 45), (2, 37), (9, 58), (13, 36)]
        for a, b, c in zip(jag, jag[1:], jag[2:]):
            sc.tri((a[0], a[1], 26), (b[0], b[1], 26), (c[0], c[1], 26), *[(0, 0, 1)] * 3, flat((168, 212, 224)), sc.new())
        sc.box((-30, 30), (0, 5), (24, 27), dark)
        for i in range(7):
            x = (rand(i, 2) - .5) * 84
            sc.tube((x, 3, 30 + 7 * rand(i, 5)), (x + 8, 3, 33 + 7 * rand(i, 6)), 3.1, flat(((214, 82, 60), (226, 180, 80), (112, 186, 118), (222, 226, 230))[i % 4]), sides=8)
        sc.line([(20, 90, 25), (27, 76, 31), (22, 64, 30)], 1.5, flat((230, 180, 70)))
    sc.box((17, 30), (36, 95), (24, 26), paint((38, 58, 96), 0, seed=9))
    for i in range(4):
        sc.box((20, 27), (72 - i * 7, 76 - i * 7), (26, 27.5), glow((255, 214, 120)) if state < 2 else flat((120, 108, 92)))
    sc.box((-26, 10), (12, 27), (24, 25), dark)
    im = sc.finish(130)
    return im if state == 2 else E.relight(im, [(50, 74, 92, BLUE), (50, 20, 60, WARM)], .72, 120)


def generator(state):
    sc = Scene(136, 104, (68, 92), yaw=22, pitch=14, **NIGHT)
    body, iron = paint(((222, 164, 54), (206, 148, 54), (118, 86, 60))[state], 26, rust=(.35, .7, 1)[state], seed=8), paint((92, 88, 98), 0, rust=.6, seed=3)
    for z in (-20, 20):
        sc.tube((-48, 4, z), (48, 4, z), 4, iron, sides=8)
    for x in (-42, 42):
        sc.tube((x, 0, 24), (x, 0, 30), 8, flat((34, 32, 40)), sides=14)
    sc.box((-46, 46), (7, 54), (-22, 22), body, taper=0 if state < 2 else 5)
    if state < 2:
        sc.box((-46, 46), (22, 29), (22, 23), stripes((226, 176, 62), (40, 34, 42), 6))
        for i in range(7):
            sc.box((-40 + i * 6, -37 + i * 6), (33, 49), (22, 23.4), flat((40, 38, 48)))
        sc.box((10, 40), (31, 50), (22, 24), paint((64, 72, 88), 0, seed=6))
        for i, tone in enumerate(((120, 240, 140), (255, 196, 84), (255, 96, 70))):
            sc.ball((16 + i * 9, 44, 25), 2.6, glow(tone))
        sc.tube((-22, 54, 0), (22, 54, 0), 12, paint((104, 108, 120), 0, rust=.4, seed=7), sides=16)
    else:
        for i in range(6):
            a = -1.2 + i * .5
            sc.tri((-10 + 20 * math.sin(a) - 7, 48, 8), (-10 + 20 * math.sin(a) + 7, 48, 8), (-10 + 34 * math.sin(a), 66 + 8 * rand(i), 12), *[(0, .3, 1)] * 3, body, sc.new())
        sc.box((-30, 20), (34, 50), (22, 23.5), flat((24, 20, 26)))
        splinters(sc, 6, 110, iron, 6, 7, 60)
    sc.tube((34, 54, -10), (34, 76 if state < 2 else 64, -10), 4, iron, sides=10)
    sc.line([(44, 40, 22), (56, 22, 30), (50, 3, 36), (62, 2, 40)], 2.4, flat((38, 34, 44)))
    if state:
        sc.line([(-20, 40, 24), (-28, 28, 32), (-18, 20, 34)], 1.6, flat((214, 78, 58)))
        sc.line([(-12, 40, 24), (-6, 26, 34), (-14, 14, 34)], 1.6, flat((86, 150, 214)))
    return sc.finish(80)


def tank(state):
    sc = Scene(112, 160, (56, 148), yaw=0, pitch=10, **LAB)
    base, collar = paint((106, 118, 120), 14, rust=.4, seed=6), paint((78, 90, 96), 12, rust=.4, seed=7)
    sc.tube((0, 0, 0), (0, 13, 0), 36, base, 33, sides=22)
    sc.tube((0, 13, 0), (0, 24, 0), 29, collar, sides=22)
    serum = lambda p, n: blend(rgb(40, 126, 66) * np.ones((len(p), 1)), rgb(176, 255, 152), np.clip(np.exp(-((p[:, 0] + 6) / 15) ** 2) * .8 + .35 * (grain(p[:, 0] / 6, p[:, 1] / 9, 4) > .72), 0, 1))
    serum.lit = True
    if state == 2:
        for i, a in enumerate(np.linspace(0, math.tau, 15)):
            sc.tri((26 * math.cos(a), 23, 26 * math.sin(a)), (26 * math.cos(a + .42), 23, 26 * math.sin(a + .42)), (27 * math.cos(a + .2), 32 + 26 * rand(i, 4), 27 * math.sin(a + .2)), *[(math.cos(a), 0, math.sin(a))] * 3, flat((166, 236, 192)), sc.new())
        sc.tube((0, 24, 0), (0, 26, 0), 24, serum, sides=20)
        sc.tube((-18, 4, 34), (16, 9, 40), 11, collar, 9, sides=16)
        return E.relight(sc.finish(70), [(56, 120, 90, GREEN)], .62, 70)
    sc.grid([[(26 * math.cos(a), y, 26 * math.sin(a)) for y in (24, 60, 95, 120)] for a in np.linspace(.0, math.pi, 14)], serum)
    # Embrión del lote, encogido en el suero.
    spine = [(4 + 9 * math.sin(t * 2.6), 48 + 44 * t, 27) for t in np.linspace(0, 1, 9)]
    ghost = flat((28, 78, 54))
    for i, (a, b) in enumerate(zip(spine, spine[1:])):
        sc.tube(a, b, 3 + 5 * math.sin(math.pi * (i + 1) / 9), ghost, 3 + 5 * math.sin(math.pi * (i + 2) / 9), sides=8)
    sc.ball((8, 96, 27), 8, ghost)
    sc.line([(10, 74, 28), (-4, 68, 30), (-8, 76, 30)], 2.4, ghost)
    for x, w in ((-19, 4), (-12, 1.6), (18, 2)):
        sc.quad((x, 28, 30), (x + w, 28, 30), (x + w, 116, 30), (x, 116, 30), glow((214, 255, 214)))
    if state:
        for a in range(9):
            t = a * math.tau / 9 + .3
            sc.line([(-4, 66, 36), (-4 + 13 * math.cos(t + .2), 66 + 15 * math.sin(t + .2), 36), (-4 + 24 * math.cos(t), 66 + 30 * math.sin(t), 36)], .9, glow((226, 255, 232)))
    sc.tube((0, 120, 0), (0, 132, 0), 29, collar, 32, sides=22)
    sc.tube((0, 132, 0), (0, 139, 0), 25, base, 15, sides=20)
    for d in (-1, 1):
        sc.line([(d * 31, 8, 0), (d * 31, 126, 0)], 2.6, base)
    return E.relight(sc.finish(100), [(56, 84, 100, GREEN)], .66, 90)


def van(state):
    sc = Scene(310, 170, (155, 152), yaw=14, pitch=11, **NIGHT)
    tone = ((86, 96, 112), (80, 88, 104), (62, 58, 64))[state]
    wear = paint(tone, 48, rust=(.3, .65, 1)[state], seed=12)

    def body(p, n):
        c = wear(p, n)
        c = np.where(((p[:, 1] > 44) & (p[:, 1] < 52))[:, None], rgb(214, 156, 58) * (.8 + .3 * grain(p[:, 0] / 9, p[:, 1], 3))[:, None], c)
        if state:
            for x, y, r in ((-70, 62, 20), (4, 40, 22), (74, 40, 16)):
                d = np.hypot(p[:, 0] - x, (p[:, 1] - y) * 1.2) / r
                c = np.where((d < 1)[:, None], c * (.34 + .5 * d[:, None]), c)
                c = np.where(((d > .92) & (d < 1.08) & (p[:, 1] > y))[:, None], c * 1.6, c)
        return c
    # Caja de carga, cabina y morro en una sola silueta con techo curvo.
    outline = [(-122, 20), (-124, 96), (-116, 106), (30, 108), (58, 102), (84, 68), (112, 60), (121, 48), (122, 20)]
    if state == 2:
        outline = [(-122, 14), (-126, 88), (-112, 97), (-40, 90), (24, 99), (56, 88), (80, 58), (104, 56), (119, 40), (121, 14)]
    for z in (42, -42):
        face = lambda p, n: body(p, n)
        for a, b, c in ((outline[0], outline[i], outline[i + 1]) for i in range(1, len(outline) - 1)):
            sc.tri((*a, z), (*b, z), (*c, z), *[(0, 0, 1)] * 3, face, 1 if z > 0 else 2)
    sc.count = 2
    for a, b in zip(outline, outline[1:]):
        sc.quad((*a, 42), (*b, 42), (*b, -42), (*a, -42), body)
    dark, rubber = flat((26, 28, 40)), flat((32, 30, 40))
    pane = [(36, 66), (40, 96), (54, 94), (74, 68)]
    glassy = (88, 128, 158) if state < 2 else (24, 24, 34)
    if state < 2:
        glass(sc, [(x, y, 42.6) for x, y in pane], glassy, (54, 80) if state else 0)
        sc.quad((62, 99, 36), (86, 68, 38), (86, 68, -38), (62, 99, -36), glow((108, 150, 178)))
    else:
        sc.quad(*[(x, y - 5, 42.6) for x, y in pane], dark)
    for x in (30, -28, -114):
        sc.box((x, x + 1.6), (24, 98 if state < 2 else 84), (42, 43.2), dark)
    sc.box((-20, -6), (58, 61), (42, 45), flat((150, 154, 164)))
    sign = Image.new('RGBA', (70, 22))
    d = ImageDraw.Draw(sign)
    d.ellipse((1, 1, 20, 20), outline=(224, 214, 190, 255), width=2)
    d.polygon([(10, 4), (16, 15), (4, 15)], fill=(224, 96, 62, 255))
    d.text((24, 5), 'QUIMERA', fill=(228, 220, 200, 255))
    if state < 2:
        sc.quad((-104, 62, 42.8), (-36, 62, 42.8), (-36, 90, 42.8), (-104, 90, 42.8), picture(sign, (-104, 90, 42.8), (68 / 70, 0, 0), (0, -28 / 22, 0), body))
    sc.box((112, 126), (16, 28), (-44, 44), paint((116, 116, 126), 0, rust=.6, seed=4))
    sc.box((-128, -118), (16, 26), (-44, 44), paint((116, 116, 126), 0, rust=.6, seed=5))
    sc.ball((113, 46, 38), 7, glow((255, 232, 170)) if state == 0 else flat((94, 88, 86)))
    for x in (-78, 82):
        flat_tyre = state == 2
        sc.tube((x, 15, 30), (x, 15, 44), 22, flat((20, 20, 30)), sides=20)
        if flat_tyre and x < 0:
            sc.tube((x, 9, 34), (x, 9, 46), 9, paint((128, 120, 120), 0, rust=.8, seed=3), sides=14)
            continue
        sc.tube((x, 16 - 3 * flat_tyre, 32), (x, 16 - 3 * flat_tyre, 47), 17, rubber, sides=20)
        sc.tube((x, 16 - 3 * flat_tyre, 46), (x, 16 - 3 * flat_tyre, 49), 9.5, paint((156, 156, 164), 0, rust=.5, seed=9), sides=14)
        sc.ball((x, 16 - 3 * flat_tyre, 49), 3, flat((92, 88, 98)))
    if state == 2:
        for i in range(5):
            sc.tri((70 + i * 9, 56, 26 - i * 6), (80 + i * 9, 56, 26 - i * 6), (72 + i * 8, 74 + 8 * rand(i), 18 - i * 6), *[(0, .4, 1)] * 3, wear, sc.new())
        splinters(sc, 8, 260, paint((120, 116, 126), 0, rust=.7, seed=6), 7, 9, 110)
        sc.quad((-60, 1, 54), (-16, 1, 62), (-12, 4, 80), (-58, 3, 74), wear)
    im = sc.finish(130)
    return E.relight(im, [(90, 40, 190, WARM), (230, 70, 150, WARM)], .7, 120)


def rat(i):
    sc = Scene(44, 26, (20, 21), yaw=8, pitch=8, **NIGHT)
    fur, pink = flat((116, 92, 96), 4, .3), flat((206, 142, 136))
    t = i * math.tau / 4
    arch = 1.6 * math.sin(t)
    sc.tube((-8, 6 + arch, 0), (0, 7 + arch * .4, 0), 4.6, fur, 5, sides=10)
    sc.tube((0, 7 + arch * .4, 0), (9, 7 - arch * .3, 0), 5, fur, 3.4, sides=10)
    sc.tube((9, 7, 0), (17, 5, 0), 3.4, fur, 1, sides=8)
    sc.ball((10, 11, 2), 2.1, pink)
    sc.ball((13, 8, 3), .8, flat((14, 12, 20)))
    sc.line([(-11, 6, 0), (-15, 8 + 2 * math.sin(t), 0), (-19, 6 - 2 * math.sin(t), 0)], .9, pink)
    for x, p in ((-7, 0), (-5, math.pi), (6, math.pi * .8), (8, math.pi * 1.8)):
        sc.line([(x, 4, 2), (x + 4 * math.sin(t + p), max(0, 1.6 * math.cos(t + p)), 3)], 1.2, pink)
    return sc.finish(24)


def flop(i):
    sc = Scene(44, 26, (22, 20), yaw=0, pitch=6, **NIGHT)
    bend = (0, .5, 0, -.5)[i]
    fishy(sc, 0, 6 + abs(bend) * 8, 0, bend, 1.05)
    return sc.finish(24)


def gull(i):
    sc = Scene(44, 34, (21, 24), yaw=14, pitch=8, **NIGHT)
    white, grey, beak = flat((226, 226, 232), 5, .1), flat((136, 142, 160), 6, .2), flat((236, 168, 62))
    if i == 0:       # posada
        sc.tube((-7, 8, 0), (4, 11, 0), 2, white, 4.6, sides=10)
        sc.tube((-10, 8, 2.6), (2, 12, 3.4), 1, grey, 3, sides=8)
        sc.tube((4, 11, 0), (8, 17, 0), 4, white, 2.6, sides=10)
        for z in (-1.5, 1.5):
            sc.line([(1, 7, z), (1, 0, z)], .8, beak)
    else:
        sc.tube((-10, 10, 0), (4, 11, 0), 1.4, white, 4, sides=10)
        sc.tube((4, 11, 0), (9, 13, 0), 3.8, white, 2.4, sides=10)
    head = (9, 19, 0) if i == 0 else (11, 13.5, 0)
    sc.ball(head, 3, white)
    sc.tube((head[0] + 2, head[1], 0), (head[0] + 7, head[1] - 1, 0), 1.3, beak, .5, sides=6)
    sc.ball((head[0] + 1.6, head[1] + .8, 2.4), .7, flat((14, 14, 22)))
    if i:
        lift = (0, 13, 3, -8, 2)[i]
        for z in (-1, 1):
            a, b = (3, 12, 2 * z), (-6, 11, 2 * z)
            mid, tip = (1, 12 + lift * .7, 9 * z), (-9, 12 + lift, 19 * z)
            sc.quad(a, mid, (-8, 11.5 + lift * .7, 9 * z), b, grey)
            sc.quad(mid, tip, (-13, 11 + lift, 17 * z), (-8, 11.5 + lift * .7, 9 * z), flat((74, 78, 98)) if i % 2 else grey)
    return sc.finish(28)


def job(args):
    name, state = args
    return globals()[name](state)


if __name__ == '__main__':
    with Pool() as pool:
        tasks = [(k, i) for k in CELLS for i in range(3)] + [('rat', i) for i in range(4)] + [('flop', i) for i in range(4)] + [('gull', i) for i in range(5)]
        done = pool.map(job, tasks, chunksize=1)
    width = max(w for w, _ in CELLS.values()) * 3
    # Los muebles pequeños comparten fila: dos por renglón cuando caben.
    x = y = row = 0
    spots = {}
    for n, (name, (w, h)) in enumerate(CELLS.items()):
        if x + w * 3 > width:
            x, y, row = 0, y + row, 0
        spots[name] = (x, y, w, h)
        x, row = x + w * 3, max(row, h)
    sheet = Image.new('RGBA', (width, y + row))
    for (name, state), im in zip(tasks[:21], done):
        a, b, w, _ = spots[name]
        sheet.paste(im, (a + w * state, b))
    E.save(sheet, 'quimera-mobiliario.webp')
    print(spots)
    pets = Image.new('RGBA', (220, 86))
    for i, im in enumerate(done[29:]):
        pets.paste(im, (i * 44, 52))
    for i, im in enumerate(done[21:29]):
        pets.paste(im, (i % 4 * 44, i // 4 * 26))
    E.save(pets, 'quimera-fauna.webp')
