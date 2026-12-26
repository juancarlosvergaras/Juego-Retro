"""Ventajas secretas: ocho objetos girando y los escondites donde se guardan.

    python assets/sprites/build-secretos.py

  secretos.webp              24 cuadros de 48×48 por fila (una vuelta completa):
                             corazón, munición, bombona, célula, medalla, escudo, guantelete, placa
  secretos-escondites.webp   piezas del mundo que los esconden (RECTS se imprime al terminar)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, noise, grain, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
CELL, TURN = 48, 24
GOLD, STEEL, INKY = (226, 170, 66), (178, 180, 196), (44, 42, 54)
LOOK = dict(sun=(-.42, .66, .62), warm=(1.2, 1.06, .86), cool=(.46, .5, .66), rim=(1.0, .72, .42))
KINDS = ('life', 'ammo', 'fuel', 'power', 'points', 'guard', 'damage', 'lives')


def extrude(sc, outline, z, swell, face, edge, apex=(0, 0)):
    """Pieza de canto grueso con las dos caras facetadas hacia un vértice."""
    n = len(outline)
    for side in (1, -1):
        part = sc.new()
        tip = (*apex, side * (z + swell))
        for i in range(n):
            a, b = outline[i], outline[(i + 1) % n]
            A, B = (*a, side * z), (*b, side * z)
            normal = np.cross(np.subtract(B, A), np.subtract(tip, A)).astype(float)
            normal *= side
            normal /= max(1e-9, np.linalg.norm(normal))
            if normal[2] * side < 0:
                normal = -normal
            sc.tri(A, B, tip, normal, normal, normal, face, part)
    part = sc.new()
    for i in range(n):
        a, b = outline[i], outline[(i + 1) % n]
        sc.quad((*a, -z), (*b, -z), (*b, z), (*a, z), edge, part)


def heart(sc):
    pts = []
    for t in np.linspace(0, math.tau, 23)[:-1]:
        pts.append((13 * math.sin(t) ** 3 * 1.06, 11.4 * math.cos(t) - 4.4 * math.cos(2 * t) - 1.8 * math.cos(3 * t) - .9 * math.cos(4 * t) + 1))
    extrude(sc, [(x * 1.08, y * 1.08) for x, y in pts], 2.4, 0, flat(GOLD), flat(GOLD))
    extrude(sc, [(x * .84, y * .84) for x, y in pts], 3.4, 4.4, flat((226, 44, 56), rough=.1), flat((150, 24, 44)), (0, 3))


def ammo(sc):
    olive = paint((104, 116, 66), 0, rust=.25, seed=4)
    sc.box((-13, 13), (-12, 5), (-7.5, 7.5), olive)
    sc.box((-14, 14), (4, 7), (-8.5, 8.5), paint((82, 92, 52), 0, rust=.2, seed=6))
    for z in (-7.8, 7.8):
        sc.box((-13.2, 13.2), (-4.5, -1.5), (z - .2, z + .2), flat((232, 190, 74)))
    for x in range(-10, 11, 5):
        sc.tube((x, 6, 0), (x, 12, 0), 2.1, flat((222, 158, 62)), sides=10)
        sc.tube((x, 12, 0), (x, 16, 0), 2.1, flat((206, 98, 58)), .4, sides=10)


def bottle(sc):
    sc.tube((0, -13, 0), (0, 6, 0), 8, paint((44, 150, 168), 0, rust=.12, seed=3), sides=20)
    sc.tube((0, 6, 0), (0, 11, 0), 8, paint((44, 150, 168), 0, rust=.12, seed=3), 3, sides=20)
    sc.tube((0, -5, 0), (0, -1, 0), 8.3, flat((240, 232, 210)), sides=20, cap=False)
    sc.tube((0, -14.5, 0), (0, -12.5, 0), 8.6, flat(INKY), sides=20)
    sc.tube((0, 11, 0), (0, 15, 0), 2.4, flat(GOLD), sides=10)
    sc.line([(-6, 14.6, 0), (6, 14.6, 0)], 1.5, flat((214, 74, 58)))
    sc.line([(5, 12, 0), (10, 9, 0), (10, -4, 0)], 1.2, flat(INKY))


def cell(sc):
    core = lambda p, n: blend(rgb(20, 128, 150) * np.ones((len(p), 1)), rgb(176, 255, 250), .1 + .9 * noise(p[:, 0] / 3 + p[:, 2] / 4, p[:, 1] / 3, 5) ** 1.6)
    core.lit = True
    sc.ball((0, 0, 0), 9, core)
    claw = paint((88, 66, 124), 0, rust=0, seed=8)
    for k in range(3):
        a = k * math.tau / 3
        sc.line([(12.4 * math.cos(a) * math.sin(t), -12.6 * math.cos(t), 12.4 * math.sin(a) * math.sin(t)) for t in np.linspace(.15, math.pi - .5, 8)], 1.9, claw)
    sc.tube((0, -15, 0), (0, -9, 0), 6.5, claw, 4, sides=14)
    sc.ring((0, 0, 0), (0, 1, .001), 11.6, 1.1, flat(GOLD), steps=22)


def star(r, inner, k=5, turn=math.pi / 2):
    return [((r if i % 2 == 0 else inner) * math.cos(turn + i * math.pi / k), (r if i % 2 == 0 else inner) * math.sin(turn + i * math.pi / k)) for i in range(k * 2)]


def medal(sc):
    sc.tube((0, -3, -1.8), (0, -3, 1.8), 11.6, flat(GOLD), sides=28)
    for z in (-1.9, 1.9):
        sc.ring((0, -3, z), (0, 0, 1), 10.4, 1.2, flat((250, 208, 110)), steps=26)
    sc_star = [(x, y - 3) for x, y in star(8.4, 3.6)]
    extrude(sc, sc_star, 2.2, 2.4, flat((255, 226, 140)), flat((190, 126, 46)), (0, -3))
    for s in (-1, 1):
        sc.quad((s * 2, 7, 0), (s * 8, 7, 0), (s * 10, 17, 0), (s * 3, 17, 0), stripes((178, 44, 52), (232, 220, 200), 2.4, 0))
    sc.box((-11, 11), (15.6, 18), (-1.4, 1.4), flat(GOLD))


def shield(sc):
    pts = [(-12, 12), (0, 15), (12, 12), (12.4, 0), (8, -9), (0, -15.5), (-8, -9), (-12.4, 0)]
    extrude(sc, pts, 2, 1.6, flat(GOLD), flat((170, 114, 46)))
    extrude(sc, [(x * .82, y * .82) for x, y in pts], 2.8, 3.6, paint((66, 110, 178), 0, rust=.1, seed=2), flat((40, 66, 120)))
    extrude(sc, star(5.6, 2.5), 5.2, 1.8, flat((244, 240, 226)), flat((170, 170, 184)))


def fist(sc):
    plate, leather = paint((164, 64, 52), 0, rust=.25, seed=5), flat((74, 54, 52))
    sc.tube((0, -15, 0), (0, -5, 0), 7, leather, 6, sides=16)
    for y in (-13.5, -9.5):
        sc.tube((0, y, 0), (0, y + 1.8, 0), 7.6, flat(GOLD), sides=16)
    sc.box((-9.5, 9.5), (-5, 7), (-7, 7), plate, taper=1)
    for i in range(4):
        sc.box((-9.2 + i * 4.8, -5 + i * 4.8), (6, 12), (-5, 7.6), plate, taper=.8)
        sc.ball((-7.1 + i * 4.8, 12, 2), 1.9, flat(STEEL))
        sc.ball((-7.1 + i * 4.8, 5, 7.6), 1.7, flat(STEEL))
    sc.box((8, 12.6), (-4, 5), (-1, 7.6), plate, taper=1)


def tag(sc):
    pts = [(-8, 9), (-5, 12.5), (5, 12.5), (8, 9), (8, -11), (5, -14.5), (-5, -14.5), (-8, -11)]
    extrude(sc, pts, 1.5, 0, flat(STEEL), flat((112, 112, 130)))
    for z in (-1.8, 1.8):
        sc.line([(-6.4, 8.6, z), (-4.4, 11, z), (4.4, 11, z), (6.4, 8.6, z), (6.4, -10.4, z), (4.4, -13, z), (-4.4, -13, z), (-6.4, -10.4, z), (-6.4, 8.6, z)], .7, flat((226, 228, 240)))
        for i, w in enumerate((8, 6, 8, 4)):
            sc.box((-4.4, -4.4 + w), (3 - i * 4, 4.6 - i * 4), (z - .3, z + .3), flat((74, 74, 92)))
        sc.tube((0, 8.4, z - .2), (0, 8.4, z + .2), 1.7, flat(INKY), sides=10)
    sc.line([(0, 9, 0), (-3, 15, 1), (-7, 19, 0)], .9, flat(GOLD))
    sc.line([(0, 9, 0), (3, 15, -1), (7, 19, 0)], .9, flat(GOLD))


MODELS = dict(life=heart, ammo=ammo, fuel=bottle, power=cell, points=medal, guard=shield, damage=fist, lives=tag)


def spin(job):
    kind, frame = job
    sc = Scene(CELL, CELL, (CELL // 2, CELL // 2 + 1), yaw=frame * 360 / TURN, pitch=12, **LOOK)
    MODELS[kind](sc)
    return job, sc.finish(40)


# ── Escondites ──
WOOD = dict(sun=(-.42, .7, .58), warm=(1.06, .94, .78), cool=(.44, .46, .6), rim=(1.0, .7, .4))


def andamio():
    """Cesta de limpiar fachadas, colgada de dos cables."""
    sc = Scene(84, 150, (42, 140), yaw=10, pitch=10, **WOOD)
    steel = paint((190, 134, 60), 0, rust=.55, seed=3)
    sc.box((-32, 32), (0, 4), (-10, 10), planks((142, 104, 70), 5, 2, 30, 4))
    for z in (-10, 10):
        for y in (12, 24):
            sc.line([(-32, y, z), (32, y, z)], 1.1, steel)
        for x in (-32, -11, 11, 32):
            sc.line([(x, 2, z), (x, 24, z)], 1.1, steel)
    for x in (-32, 32):
        sc.line([(x, 24, -10), (x, 24, 10)], 1.1, steel)
        sc.line([(x, 24, -10), (x, 44, 0), (x, 24, 10)], .9, steel)
        sc.tube((x, 42, 0), (x, 49, 0), 3, paint((96, 94, 108), 0, rust=.4, seed=6), sides=12)
        sc.line([(x, 48, 0), (x, 150, 0)], .7, flat((66, 64, 76)))
    return sc.finish(70)


def globo():
    """Globo cautivo de vigilancia con una cesta pequeña."""
    sc = Scene(150, 128, (75, 78), yaw=14, pitch=6, **WOOD)
    skin = paint((150, 146, 136), 15, rust=.2, seed=9)
    rows = []
    for u in np.linspace(0, 1, 17):
        r = 27 * math.sin(math.pi * u ** .8) ** .62 if 0 < u < 1 else .01
        rows.append([(-62 + 118 * u, 14 + r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, math.tau, 21)])
    sc.grid(rows, skin)
    fin = paint((168, 62, 50), 0, rust=.25, seed=5)
    for y, z in ((24, 0), (-18, 14), (-18, -14)):
        sc.quad((-34, 14 + y * .6, z), (-64, 14 + y * 1.5, z * 1.6), (-70, 14 + y * .9, z * 1.4), (-52, 14 + y * .3, z * .4), fin)
    for x in (-22, 8, 36):
        sc.line([(x, -10, 8), (4, -34, 2)], .6, flat((70, 66, 74)))
    sc.box((-9, 17), (-46, -34), (-8, 10), planks((160, 116, 72), 3, 1, 20, 2))
    sc.box((-10, 18), (-35, -33), (-9, 11), flat((110, 76, 50)))
    return sc.finish(90)


def rejilla(state):
    """Rejilla de ventilación: entera, abollada y descolgada, con el hueco iluminado."""
    sc = Scene(58, 62, (29, 52), yaw=0, pitch=5, **WOOD)
    rim, bar = paint((92, 92, 106), 0, rust=.55, seed=4), paint((122, 118, 128), 0, rust=.6, seed=7)
    inside = lambda p, n: blend(rgb(20, 18, 28) * np.ones((len(p), 1)), rgb(196, 132, 66), (.75 - np.hypot(p[:, 0] / 26, (p[:, 1] - 18) / 26)) * (1.3 if state == 2 else .25))
    inside.lit = True
    sc.quad((-22, 0, -6), (22, 0, -6), (22, 38, -6), (-22, 38, -6), inside)
    for a, b, c, d in ((-26, 26, -4, 2), (-26, 26, 37, 43), (-26, -20, -4, 43), (20, 26, -4, 43)):
        sc.box((a, b), (c, d), (-6, 3), rim)
    for x in (-23, 23):
        for y in (-1, 40):
            sc.tube((x, y, 3), (x, y, 4), 1.4, flat((176, 172, 186)), sides=8)
    if state < 2:
        for i in range(6):
            bend = 5 * math.sin(math.pi * i / 5) if state else 0
            sc.line([(-20, 5 + i * 5.8, 1), (bend * .6, 5 + i * 5.8 - bend * .5, 1 - bend), (20, 5 + i * 5.8, 1)], 1.8, bar)
    else:
        for i in range(6):
            a = .5
            x0, y0 = -20 + i * 1.6, -4 - i * 1.4
            sc.line([(x0, y0 + 4, 8), (x0 + 38 * math.cos(a), y0 + 4 - 9 * math.sin(a), 9)], 1.6, bar)
    return sc.finish(60)


def cofre():
    """Jaula de buzo cubierta de óxido y percebes."""
    sc = Scene(78, 72, (39, 62), yaw=20, pitch=14, **WOOD)
    iron = paint((112, 96, 86), 0, rust=.95, seed=5)
    sc.box((-24, 24), (0, 4), (-14, 14), iron)
    sc.box((-24, 24), (40, 44), (-14, 14), iron)
    for x in (-23, -8, 8, 23):
        for z in (-13, 13):
            sc.line([(x, 2, z), (x, 42, z)], 1.5, iron)
    for z in (-6, 6):
        for x in (-23, 23):
            sc.line([(x, 2, z), (x, 42, z)], 1.5, iron)
    sc.ring((0, 50, 0), (0, 0, 1), 5, 1.5, iron, steps=16)
    for i, (x, y) in enumerate(((-22, 6), (-18, 43), (12, 44), (21, 20), (6, 3), (-9, 28))):
        sc.ball((x, y, 14), 2.6 + i % 3, flat((166, 150, 128) if i % 2 else (120, 146, 118)))
    return sc.finish(60)


def gancho():
    """Caja de aparejos colgada de una cadena corta."""
    sc = Scene(56, 84, (28, 74), yaw=16, pitch=12, **WOOD)
    sc.box((-17, 17), (0, 22), (-12, 12), planks((150, 108, 68), 5.5, 1, 24, 6))
    for x in (-17, 14):
        sc.box((x, x + 3), (-1, 23), (-12.6, 12.6), paint((92, 90, 104), 0, rust=.5, seed=3))
    for x in (-15, 15):
        sc.line([(x, 22, 0), (0, 44, 0)], 1, flat((84, 80, 92)))
    sc.ring((0, 46, 0), (0, 0, 1), 3, 1.2, flat((196, 150, 70)), steps=14)
    sc.line([(0, 49, 0), (0, 84, 0)], 1.1, flat((84, 80, 92)))
    return sc.finish(50)


def portico():
    """Pórtico de carretera con una caja de aparejos olvidada bajo el brazo."""
    sc = Scene(190, 292, (30, 282), yaw=12, pitch=8, **WOOD)
    steel, dark = paint((112, 116, 122), 30, rust=.55, seed=3), paint((66, 66, 78), 0, rust=.4, seed=6)
    sc.box((-9, 9), (0, 7), (-9, 9), dark)
    sc.tube((0, 6, 0), (0, 264, 0), 5, steel, 3.6, sides=12)
    for y in (246, 262):
        sc.tube((0, y, 0), (146, y + 4, 0), 2.2, steel, sides=8)
    for i in range(9):
        a, b = i * 16, i * 16 + 16
        sc.line([(a, 246 + i * .4, 0), (b, 262 + i * .4, 0)] if i % 2 else [(a, 262 + i * .4, 0), (b, 246 + i * .4, 0)], 1, dark)
    sc.box((22, 84), (236, 270), (3, 5), flat((36, 92, 78)))
    for y in (262, 252, 243):
        sc.box((28, 28 + 48 - (y % 7) * 4), (y - 2.4, y), (5, 5.4), flat((224, 230, 216)))
    sc.line([(118, 250, 0), (118, 182, 0)], 1.1, dark)
    sc.ring((118, 180, 0), (0, 0, 1), 3, 1.2, flat((196, 150, 70)), steps=14)
    for x in (-15, 15):
        sc.line([(118, 178, 0), (118 + x, 156, 0)], 1, dark)
    sc.box((101, 135), (134, 156), (-12, 12), planks((150, 108, 68), 5.5, 1, 24, 6))
    for x in (101, 132):
        sc.box((x, x + 3), (133, 157), (-12.6, 12.6), paint((92, 90, 104), 0, rust=.5, seed=3))
    return sc.finish(80)


HIDES = [('andamio', andamio, ()), ('globo', globo, ()), ('rejilla0', rejilla, (0,)), ('rejilla1', rejilla, (1,)), ('rejilla2', rejilla, (2,)), ('cofre', cofre, ()), ('gancho', gancho, ()), ('portico', portico, ())]


def hide(i):
    return HIDES[i][0], HIDES[i][1](*HIDES[i][2])


if __name__ == '__main__':
    with Pool(8) as pool:
        turns = dict(pool.map(spin, [(k, f) for k in KINDS for f in range(TURN)], chunksize=4))
        hides = pool.map(hide, range(len(HIDES)))
    page = Image.new('RGBA', (CELL * TURN, CELL * len(KINDS)))
    for (kind, f), im in turns.items():
        page.paste(im, (f * CELL, KINDS.index(kind) * CELL))
    page.save(HERE / 'secretos.webp', lossless=True, quality=100, method=5)
    x, rects, sheet = 0, {}, Image.new('RGBA', (sum(im.width for _, im in hides), max(im.height for _, im in hides)))
    for name, im in hides:
        sheet.paste(im, (x, 0))
        rects[name] = [x, 0, im.width, im.height]
        x += im.width
    sheet.save(HERE / 'secretos-escondites.webp', lossless=True, quality=100, method=5)
    print(page.size, sheet.size, rects)
