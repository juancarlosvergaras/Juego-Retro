"""Mobiliario rompible, vehículos y objetos arrojados del Expreso 13.

    python assets/sprites/build-tren-mobiliario.py

  tren-mobiliario.webp   filas: carro, banco, quiosco, cuadro, mesa, jaula, estantería, caldera
                         columnas: entero, dañado, roto (CELLS y ANCHORS dan el recorte y el apoyo)
  tren-vehiculos.webp    tractor de equipajes entero y volcado; debajo, locomotora de maniobras
  tren-objetos.webp      llave, bidón, rueda, engranaje, yunque, pistón, caja de herramientas,
                         maleta, gancho y eje montado de la grúa
"""
import importlib.util
import math
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('mobiliario', HERE / 'build-quimera-mobiliario.py')
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, noise, grain, blend, rgb, picture, stone  # noqa: E402
spec = importlib.util.spec_from_file_location('coches', HERE / 'build-tren-coches.py')
C = importlib.util.module_from_spec(spec)
spec.loader.exec_module(C)
NIGHT, rand, splinters, glass, letters = M.NIGHT, M.rand, M.splinters, M.glass, C.letters
BRASS, IRON, DARK = (214, 164, 82), (104, 102, 116), (40, 36, 46)
CELLS = dict(trolley=(150, 122), bench=(150, 84), kiosk=(260, 196), panel=(112, 146), table=(140, 96), cage=(126, 136), rack=(152, 156), boiler=(140, 168))
ANCHORS = {k: (w // 2, h - (18 if k == 'kiosk' else 12)) for k, (w, h) in CELLS.items()}
LUGGAGE = ((142, 88, 52), (76, 96, 112), (120, 60, 54), (156, 128, 78), (84, 72, 96), (92, 112, 84))


def scene(kind, yaw=18, pitch=13, **look):
    w, h = CELLS[kind]
    return Scene(w, h, ANCHORS[kind], yaw=yaw, pitch=pitch, **{**NIGHT, **look})


def bag(sc, x, y, z, w, h, d, tone, seed=1, lean=0):
    mat = paint(tone, 0, rust=.25, seed=seed)
    sc.box((x, x + w), (y, y + h), (z, z + d), mat)
    for k in (.22, .78):
        sc.box((x + w * k - 1.6, x + w * k + 1.6), (y - .4, y + h + .6), (z - .4, z + d + .8), flat((66, 46, 36)))
    for a in (0, w - 5):
        for b in (0, h - 5):
            sc.box((x + a, x + a + 5), (y + b, y + b + 5), (z + d, z + d + 1), flat(BRASS))
    sc.line([(x + w * .4, y + h, z + d / 2), (x + w * .42, y + h + 4, z + d / 2), (x + w * .58, y + h + 4, z + d / 2), (x + w * .6, y + h, z + d / 2)], 1.3, flat((56, 40, 34)))


def trolley(state):
    sc = scene('trolley')
    iron, wood = paint((132, 60, 50), 0, rust=.4, seed=3), planks((150, 106, 68), 9, 0, 120, 5)
    if state == 2:
        sc.box((-46, 40), (6, 11), (-20, 20), wood)
        sc.tube((52, 11, 10), (56, 13, 14), 11, flat(DARK), sides=16)
        bag(sc, -58, 0, 18, 32, 14, 9, LUGGAGE[0], 2)
        sc.quad((-10, 1, 24), (30, 1, 26), (28, 17, 14), (-8, 17, 12), paint(LUGGAGE[1], 0, rust=.3, seed=4))
        for i in range(8):
            x, z = -30 + 74 * rand(i, 3), 22 + 12 * rand(i, 4)
            sc.quad((x, 1.5, z), (x + 12, 2, z + 2), (x + 10, 3, z + 9), (x - 2, 2, z + 7), flat(((222, 214, 196), (176, 72, 62), (96, 130, 158), (212, 172, 92))[i % 4]))
        splinters(sc, 7, 110, wood, 5)
        return sc.finish(90)
    sc.box((-48, 48), (15, 20), (-20, 20), wood)
    sc.box((-50, 50), (12, 16), (-21, 21), iron)
    for x in (-32, 32):
        for z in (-19, 21):
            sc.tube((x, 11, z), (x, 11, z + 4), 11, flat((44, 40, 50)), sides=18)
            sc.tube((x, 11, z + 4), (x, 11, z + 5), 5, flat((168, 164, 172)), sides=12)
    for z in (-18, 18):
        sc.line([(-49, 18, z), (-55, 60, z), (-58, 82, z)], 2.6, iron)
    for y in (42, 80):
        sc.line([(-52 - (y - 42) * .13, y, -18), (-52 - (y - 42) * .13, y, 18)], 2.6, iron)
    bag(sc, -44, 20, -14, 46, 20, 28, LUGGAGE[0], 2)
    bag(sc, 4, 20, -13, 40, 26, 26, LUGGAGE[4], 5)
    bag(sc, -38, 41, -11, 36, 17, 22, LUGGAGE[3], 7)
    if not state:
        bag(sc, 2, 47, -10, 34, 15, 20, LUGGAGE[2], 9)
        bag(sc, -32, 59, -9, 27, 13, 18, LUGGAGE[5], 11)
    else:
        bag(sc, 26, 0, 26, 30, 13, 8, LUGGAGE[2], 9)
        splinters(sc, 4, 90, wood, 9, 8, 60)
    return sc.finish(110)


def bench(state):
    sc = scene('bench', 16, 15)
    wood, iron = planks((164, 102, 60), 5, 0, 130, 4), paint((70, 92, 82), 0, rust=.5, seed=4)
    if state == 2:
        for d, t in ((-1, .35), (1, -.28)):
            sc.quad((d * 4, 5, -10), (d * 56, 5 + 34 * abs(t), -10), (d * 56, 9 + 34 * abs(t), 12), (d * 4, 9, 12), wood)
            sc.line([(d * 50, 0, -8), (d * 54, 16, -10), (d * 52, 32, -16)], 3, iron)
        splinters(sc, 10, 110, wood, 7, 13, 34)
        return sc.finish(70)
    sag = 5 if state else 0
    for i, z in enumerate((-9, -3, 3, 9)):
        if state and i == 3:
            continue
        sc.quad((-55, 21, z - 2.4), (55, 21 - sag, z - 2.4), (55, 21 - sag, z + 2.4), (-55, 21, z + 2.4), wood)
        sc.quad((-55, 17.6, z + 2.4), (55, 17.6 - sag, z + 2.4), (55, 21 - sag, z + 2.4), (-55, 21, z + 2.4), wood)
    for i, y in enumerate((29, 37, 45)):
        if state and i == 1:
            continue
        sc.box((-55, 55), (y, y + 5.4), (-15 - i * 1.6, -12 - i * 1.6), wood)
    for x in (-50, 0, 50):
        sc.line([(x, 0, 12), (x, 17, 11), (x, 18, -10), (x, 52, -18)], 2.7, iron)
        sc.line([(x, 0, -14), (x, 18, -10)], 2.7, iron)
    for x in (-50, 50):
        sc.line([(x, 18, 11), (x, 31, 10), (x, 32, -11)], 2.4, iron)
    if state:
        splinters(sc, 4, 90, wood, 6, 9, 40)
    return sc.finish(80)


def kiosk(state):
    sc = scene('kiosk', 13, 10)
    green, trim = paint((44, 92, 80), 34, rust=.2 + .3 * state, seed=6), flat(BRASS)
    covers = ((206, 72, 58), (72, 126, 176), (232, 192, 92), (118, 168, 104), (222, 214, 198), (150, 84, 140))
    if state == 2:
        sc.box((-86, 86), (0, 34), (-34, 30), green)
        sc.box((-88, 88), (33, 38), (-36, 32), trim)
        sc.quad((-100, 30, 34), (70, 74, 30), (78, 92, -30), (-96, 48, -30), stripes((186, 60, 52), (232, 220, 196), 13))
        for x, y in ((-80, 74), (80, 96)):
            sc.line([(x, 34, -28), (x + 6, y, -26)], 4, green)
        for i in range(24):
            x, z = (rand(i) - .5) * 200, 34 + 22 * rand(i, 4)
            sc.quad((x, 1 + rand(i, 2), z), (x + 13, 2, z + 2), (x + 11, 3 + 3 * rand(i, 5), z + 9), (x - 2, 2, z + 7), flat(covers[i % 6]))
        splinters(sc, 9, 190, planks((160, 110, 70), 6, 0, 90, 4), 8, 13, 70)
        return sc.finish(130)
    sc.box((-88, 88), (0, 44), (-36, 30), green)
    sc.box((-92, 92), (43, 49), (-38, 38), trim)
    sc.box((-88, 88), (49, 132), (-36, -30), planks((132, 84, 54), 10, 0, 180, 4))
    for x in (-86, 86):
        sc.box((x - 5, x + 5), (49, 134), (-34, 28), green)
    sc.box((-94, 94), (132, 150), (-40, 34), green)
    sc.box((-98, 98), (149, 154), (-44, 38), trim)
    art = letters('PRENSA', 26, (255, 226, 150), None, 1)
    sign = picture(art, (-38, 150, 34.6), (76 / art.width, 0, 0), (0, -17 / art.height, 0), green)
    sc.quad((-38, 133, 34.6), (38, 133, 34.6), (38, 150, 34.6), (-38, 150, 34.6), sign)
    # Revistas en el fondo, prensa apilada y toldo.
    for r in range(3):
        sc.box((-80, 80), (58 + r * 23, 61 + r * 23), (-30, -14), planks((160, 110, 70), 12, 0, 180, 7))
        for i in range(12):
            if state and rand(i, r + 8) < .45:
                continue
            x, tone = -76 + i * 12.8, covers[int(rand(i, r) * 6)]
            sc.box((x, x + 10), (61 + r * 23, 77 + r * 23), (-24, -21), flat(tone, i, .4))
            sc.box((x + 1.5, x + 8.5), (72 + r * 23, 75 + r * 23), (-21, -20.4), flat((246, 238, 216)))
    for i in range(6):
        x = -78 + i * 27
        for k in range(1 + int(3 * rand(i, 2))):
            sc.box((x, x + 21), (49 + k * 4, 52.4 + k * 4), (4, 28), flat((222 - 16 * (k % 2), 214 - 14 * (k % 2), 196)))
    drop = (0, 13)[state]
    sc.quad((-96, 131, 32), (96, 131, 32), (96, 111 - drop, 62), (-96, 111, 62), stripes((186, 60, 52), (232, 220, 196), 13))
    sc.quad((-96, 111, 62), (96, 111 - drop, 62), (96, 104 - drop, 63), (-96, 104, 63), stripes((150, 44, 44), (206, 192, 170), 13))
    for x in (-52, 52):
        sc.ball((x, 124, 6), 5, glow((255, 226, 160)))
    if state:
        for i in range(7):
            x, z = (rand(i) - .5) * 170, 42 + 14 * rand(i, 4)
            sc.quad((x, 1, z), (x + 12, 2, z + 2), (x + 10, 2.4, z + 9), (x - 2, 2, z + 7), flat(covers[i % 6]))
        splinters(sc, 4, 170, green, 5, 9, 90)
    return M.E.relight(sc.finish(150), [(84, 78, 110, M.WARM), (176, 78, 110, M.WARM)], .78, 150)


def panel(state):
    sc = scene('panel', 20, 9)
    body = paint(((112, 124, 122), (104, 112, 108), (74, 66, 68))[state], 30, rust=(.35, .7, 1)[state], seed=8)
    sc.box((-32, 32), (0, 7), (-14, 14), flat(DARK))
    if state == 2:
        sc.box((-31, 31), (7, 72), (-13, 13), body)
        sc.box((-25, 25), (13, 68), (13, 14), flat((22, 18, 24)))
        for i in range(5):
            a = rand(i, 3) * 3
            sc.line([(-18 + i * 9, 56 - 7 * i % 20, 14), (-20 + i * 10, 40, 22), (-14 + i * 8 + 5 * math.sin(a), 26, 24)], 1.4, flat(((214, 78, 58), (86, 150, 214), (226, 180, 80))[i % 3]))
        sc.quad((20, 1, 22), (44, 2, 26), (40, 5, 46), (14, 3, 40), body)
        splinters(sc, 6, 84, body, 4, 8, 40)
        return sc.finish(80)
    sc.box((-31, 31), (7, 112), (-13, 13), body)
    sc.box((-34, 34), (110, 116), (-16, 16), paint((86, 92, 98), 0, rust=.5, seed=4))
    sc.box((-26, 26), (62, 106), (13, 14.4), flat((34, 40, 48)))
    for r in range(2):
        for i in range(3):
            sc.tube((-16 + i * 16, 95 - r * 20, 14), (-16 + i * 16, 95 - r * 20, 16), 6.6, flat((206, 198, 176)), sides=14)
            a = .6 + rand(i, r) * 2
            sc.line([(-16 + i * 16, 95 - r * 20, 17), (-16 + i * 16 + 5 * math.cos(a), 95 - r * 20 + 5 * math.sin(a), 17)], .9, flat((190, 44, 36)))
    sc.box((-26, 26), (16, 56), (13, 14.6), stripes((226, 176, 62), (44, 38, 44), 8) if not state else body)
    sc.box((-9, 9), (24, 48), (14.6, 16), flat((236, 216, 120)))
    sc.line([(2, 46, 17), (-4, 36, 17), (3, 36, 17), (-2, 26, 17)], 1.6, flat((40, 32, 36)))
    sc.line([(31, 60, 8), (40, 66, 10), (40, 82, 10)], 2.6, flat((196, 58, 46)))
    for i, tone in enumerate(((120, 240, 140), (255, 96, 70))):
        sc.ball((-20 + i * 9, 109, 15), 2.6, glow(tone))
    for x in (-18, 0, 18):
        sc.tube((x, 116, 0), (x, 134, -4), 3.4, paint((92, 88, 98), 0, rust=.6, seed=3), sides=8)
    if state:
        sc.line([(-14, 60, 15), (-22, 46, 24), (-12, 34, 25)], 1.5, flat((214, 78, 58)))
        sc.line([(8, 60, 15), (15, 46, 25), (7, 30, 25)], 1.5, flat((86, 150, 214)))
        glass(sc, [(-26, 62, 17.5), (-1, 62, 17.5), (-1, 84, 17.5), (-26, 84, 17.5)], (60, 74, 82), (-14, 74))
    return sc.finish(100)


def table(state):
    sc = scene('table', 14, 22)
    wood = planks((140, 82, 52), 8, 0, 120, 4)
    cloth = lambda p, n: rgb(236, 226, 206) * (.72 + .34 * np.abs(np.mod(p[:, 0] * .16 + np.where(p[:, 1] < 28, p[:, 0] * .1, 0), 1) - .5) * np.where(p[:, 1] < 28, 2, .7))[:, None]
    if state == 2:
        sc.quad((-46, 3, 14), (8, 26, 10), (16, 32, -14), (-42, 9, -14), wood)
        sc.quad((-34, 2, 20), (34, 3, 26), (44, 1, 8), (-20, 10, 4), cloth)
        for i in range(8):
            x, z = (rand(i, 3) - .5) * 100, 14 + 18 * rand(i, 4)
            sc.tri((x, 2, z), (x + 8, 3, z + 2), (x + 3, 4, z + 7), *[(0, 1, .2)] * 3, flat((236, 236, 240)), sc.new())
        sc.tube((30, 4, 18), (44, 5, 21), 3.6, flat((70, 116, 78)), 2, sides=10)
        splinters(sc, 9, 100, wood, 6, 13, 34)
        return sc.finish(80)
    for x in (-38, 38):
        for z in (-15, 15):
            sc.box((x - 2.6, x + 2.6), (0, 32), (z - 2.6, z + 2.6), wood)
    sc.box((-48, 48), (32, 36), (-20, 20), wood)
    sc.quad((-49, 36.6, -21), (49, 36.6, -21), (49, 36.6, 21), (-49, 36.6, 21), cloth)
    hem = [(x, 20 + 3 * math.sin(x / 7) - (5 if state and x > 0 else 0), 22.5 + 1.4 * math.sin(x / 5)) for x in np.linspace(-49, 49, 21)]
    sc.grid([[(x, 36.6, 21.4) for x, _, _ in hem], hem], cloth)
    silver = flat((206, 210, 222))
    for x in (-27, 27):
        sc.tube((x, 37, 6), (x, 38.4, 6), 10, flat((240, 238, 234)), sides=18)
        sc.tube((x, 38.4, 6), (x, 41, 6), 6, flat(((196, 112, 62), (112, 150, 84))[x > 0]), 4, sides=12)
        sc.tube((x + 13, 37, -4), (x + 13, 46, -4), 2.2, flat((176, 206, 216)), 3.4, sides=10)
    if not state:
        sc.tube((-2, 37, -6), (-2, 50, -6), 4.4, flat((56, 96, 66)), sides=12)
        sc.tube((-2, 50, -6), (-2, 58, -6), 4.4, flat((56, 96, 66)), 1.6, sides=12)
        sc.box((-6, 2), (41, 47), (-2, -1), flat((232, 220, 190)))
        sc.tube((12, 37, -8), (12, 45, -8), 2, flat(BRASS), sides=8)
        sc.box((8, 16), (45, 54), (-12, -4), glow((255, 214, 140)), taper=2)
    else:
        sc.tube((-6, 40, -6), (8, 40, -2), 4.2, flat((56, 96, 66)), 1.8, sides=12)
        splinters(sc, 4, 90, wood, 6, 9, 60)
    return M.E.relight(sc.finish(100), [(82, 42, 70, M.WARM)], .8, 100)


def cage(state):
    sc = scene('cage', 18, 12)
    steel, sack = paint((140, 146, 158), 0, rust=.4, seed=5), (178, 156, 116)
    def lump(x, y, z, r, i):
        rows = [[(x + rr * math.cos(a), y + yy, z + rr * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 13)] for yy, rr in ((0, r * .8), (8, r), (19, r * .85), (27, r * .4), (30, r * .2), (35, r * .4))]
        sc.grid(rows, C.tarp_sack(i))
    if state == 2:
        lump(-26, 0, 14, 17, 1), lump(8, 0, 20, 18, 2), lump(36, 0, 6, 14, 3)
        for i in range(5):
            x = -46 + i * 22
            sc.line([(x, 1, 26), (x + 8 * rand(i), 30 + 22 * rand(i, 2), -8), (x + 16, 40 * rand(i, 3), -16)], 1.8, steel)
        for i in range(16):
            x, z = (rand(i) - .5) * 104, 20 + 16 * rand(i, 4)
            sc.quad((x, 1, z), (x + 9, 1.6, z + 1), (x + 8, 2, z + 7), (x - 1, 1.6, z + 6), flat(((236, 226, 200), (206, 190, 156), (186, 204, 214))[i % 3]))
        return sc.finish(90)
    sc.box((-42, 42), (8, 13), (-22, 22), steel)
    for x in (-34, 34):
        for z in (-18, 18):
            sc.tube((x, 5, z - 2), (x, 5, z + 2), 5, flat(DARK), sides=12)
    lump(-22, 13, -4, 17, 1), lump(14, 13, -2, 18, 2), lump(-6, 34, -4, 17, 4), lump(24, 40, -6, 14, 5)
    lump(-26, 46, -6, 14, 6)
    bend = 7 if state else 0
    for i in range(9):
        x = -42 + i * 10.5
        gap = bend * math.exp(-((x - 4) / 12) ** 2) * (1 if x > 4 else -1)
        sc.line([(x, 13, 22), (x + gap, 56, 23 + abs(gap)), (x, 104, 22)], 1.3, steel)
        sc.line([(x, 13, -22), (x, 104, -22)], 1.1, steel)
    for y in (13, 44, 74, 104):
        sc.line([(-42, y, 22), (42, y, 22), (42, y, -22), (-42, y, -22), (-42, y, 22)], 2 if y in (13, 104) else 1.3, steel)
    for x in (-42, 42):
        for z in (-22, 22):
            sc.tube((x, 8, z), (x, 106, z), 2.4, steel, sides=8)
    art = letters('CORREO', 15, (250, 236, 200), (56, 74, 104, 255), 4)
    sc.quad((-20, 86, 24), (20, 86, 24), (20, 100, 24), (-20, 100, 24), picture(art, (-20, 100, 24), (40 / art.width, 0, 0), (0, -14 / art.height, 0)))
    if state:
        for i in range(6):
            x, z = (rand(i) - .5) * 90, 28 + 9 * rand(i, 4)
            sc.quad((x, 1, z), (x + 9, 1.6, z + 1), (x + 8, 2, z + 7), (x - 1, 1.6, z + 6), flat((232, 222, 196)))
    return sc.finish(110)


def rack(state):
    sc = scene('rack', 15, 10)
    steel, wood = paint((64, 88, 104), 0, rust=.5, seed=5), planks((146, 104, 66), 10, 0, 130, 4)
    if state == 2:
        sc.quad((-58, 3, 18), (44, 34, 10), (50, 40, -16), (-54, 9, -16), wood)
        for a, b in (((-56, 0, -14), (-44, 62, -18)), ((52, 0, 12), (38, 48, 4)), ((-20, 2, 22), (36, 8, 28))):
            sc.tube(a, b, 3, steel, sides=8)
        for i in range(6):
            x, z = (rand(i, 7) - .5) * 104, 14 + 18 * rand(i, 4)
            sc.ring((x, 5, z), (.3, 1, .2), 7 + 4 * rand(i, 2), 2.6, flat((126, 124, 136), i, .3), steps=14)
        splinters(sc, 8, 120, wood, 6, 12, 44)
        return sc.finish(90)
    for x in (-54, 54):
        for z in (-15, 15):
            sc.tube((x, 0, z), (x + (4 if state and x > 0 else 0), 124, z), 2.8, steel, sides=8)
        sc.line([(x, 10, -15), (x, 60, 15), (x, 118, -15)], 1.5, steel)
    for i, y in enumerate((14, 50, 86, 120)):
        tilt = 8 if state and i == 2 else 0
        sc.quad((-55, y + 3, -16), (55, y + 3 - tilt, -16), (55, y + 3 - tilt, 16), (-55, y + 3, 16), wood)
        sc.quad((-55, y - 1, 16), (55, y - 1 - tilt, 16), (55, y + 3 - tilt, 16), (-55, y + 3, 16), steel)
    red = paint((176, 56, 46), 0, rust=.35, seed=3)
    sc.box((-48, -16), (17, 36), (-10, 12), red)
    sc.box((-36, -28), (36, 40), (-1, 3), flat(DARK))
    for i in range(3):
        sc.ring((8 + i * 15, 27, 2), (.25, 0, 1), 9, 4, flat((132, 130, 144), i, .3), steps=18)
    for i in range(4):
        sc.tube((-46 + i * 13, 53, 0), (-46 + i * 13, 66, 0), 5, flat(((206, 160, 66), (96, 132, 112), (150, 70, 60), (120, 126, 140))[i]), sides=12)
    if not state:
        sc.tube((12, 58, -8), (12, 58, 12), 8, paint((140, 128, 126), 0, rust=.6, seed=4), sides=16)
        sc.tube((32, 58, -8), (32, 58, 12), 8, paint((140, 128, 126), 0, rust=.6, seed=6), sides=16)
        sc.box((-46, -10), (89, 104), (-10, 10), planks((170, 122, 76), 7, 1, 60, 3))
        sc.ring((22, 98, 0), (.2, 0, 1), 8, 3.6, flat((196, 150, 78)), steps=18)
    else:
        splinters(sc, 5, 110, wood, 6, 9, 60)
        sc.ring((40, 8, 26), (.2, 1, .2), 9, 3.4, flat((132, 130, 144)), steps=16)
    for i in range(5):
        sc.line([(-44 + i * 16, 123, -2), (-30 + i * 16, 128, 4)], 2, flat((170, 172, 184)))
    return M.E.relight(sc.finish(120), [(76, 60, 110, M.WARM)], .8, 120)


def boiler(state):
    sc = scene('boiler', 12, 10)
    iron, red = paint((112, 84, 78), 22, rust=.5 + .25 * state, seed=6), paint((160, 58, 46), 0, rust=.4, seed=7)
    for x in (-24, 24):
        sc.box((x - 6, x + 6), (0, 16), (-14, 14), flat(DARK))
    if state == 2:
        sc.tube((0, 14, 0), (0, 52, 0), 34, iron, 36, sides=24)
        sc.tube((0, 52, 0), (0, 52.6, 0), 33, flat((28, 22, 26)), sides=22)
        for i, a in enumerate(np.linspace(0, math.tau, 13)[:-1]):
            sc.tri((36 * math.cos(a), 50, 36 * math.sin(a)), (36 * math.cos(a + .5), 50, 36 * math.sin(a + .5)), (45 * math.cos(a + .2), 62 + 20 * rand(i, 4), 45 * math.sin(a + .2)), *[(math.cos(a), .2, math.sin(a))] * 3, iron, sc.new())
        sc.tube((30, 7, 30), (56, 12, 34), 9, iron, 7, sides=14)
        return sc.finish(100)
    sc.tube((0, 14, 0), (0, 104, 0), 34, iron, sides=26)
    sc.grid([[(34 * math.cos(b) * math.cos(a), 104 + 20 * math.sin(b), 34 * math.cos(b) * math.sin(a)) for a in np.linspace(0, math.tau, 25)] for b in np.linspace(0, math.pi / 2 - .01, 6)], iron)
    for y in (20, 60, 100):
        sc.tube((0, y, 0), (0, y + 5, 0), 35.6, flat(BRASS), sides=26, cap=False)
    sc.tube((0, 122, 0), (0, 138, 0), 6, red, sides=12)
    sc.ring((0, 140, 0), (.2, 1, .1), 10, 2, red, steps=18)
    fire = (255, 172, 82)
    sc.box((-15, 15), (30, 52), (32, 37), flat(DARK))
    for i in range(4):
        sc.box((-12 + i * 6.4, -8 + i * 6.4), (33, 49), (37, 37.8), glow(fire))
    for x, tone in ((-13, (236, 230, 210)), (13, (236, 230, 210))):
        sc.tube((x, 78, 30), (x, 78, 36), 8.6, flat(BRASS), sides=16)
        sc.tube((x, 78, 36), (x, 78, 36.6), 6.8, flat(tone), sides=16)
        a = 2.4 if not state else -.5
        sc.line([(x, 78, 37.4), (x + 5 * math.cos(a), 78 + 5 * math.sin(a), 37.4)], 1.1, flat((196, 40, 34)))
    sc.line([(34, 30, 0), (48, 30, 6), (48, 112, 6), (26, 116, 0)], 4, flat((190, 116, 74)))
    sc.ring((48, 70, 12), (0, 0, 1), 7, 1.8, red, steps=16)
    if state:
        for i in range(3):
            sc.tri((-22 + i * 15, 88, 32), (-16 + i * 15, 86, 33), (-20 + i * 15, 62 - 7 * i, 36), *[(0, 0, 1)] * 3, flat((30, 24, 28)), sc.new())
    return M.E.relight(sc.finish(110), [(70, 116, 80, M.WARM)], .78, 110)


# ── Vehículos ──
def cart(state):
    sc = Scene(300, 140, (150, 124), yaw=14, pitch=12, **NIGHT)
    body, dark = paint((216, 162, 56), 40, rust=.35, seed=6), flat(DARK)
    k = -1 if state else 1
    # Tractor delante (derecha) con cabina abierta y remolque cargado.
    sc.box((34, 118), (14, 34), (-26, 26), body)
    sc.box((78, 116), (34, 52), (-24, 24), body, taper=3)
    sc.box((116, 122), (12, 24), (-27, 27), paint((96, 92, 104), 0, rust=.5, seed=4))
    sc.box((80, 114), (38, 44), (24, 25.4), stripes((226, 176, 62), (40, 34, 42), 7))
    for z in (-17, 17):
        sc.ball((118, 42, z), 4.6, glow((255, 236, 176)) if not state else dark)
    sc.box((40, 58), (34, 44), (-16, 16), flat((62, 46, 46)))
    sc.box((36, 42), (40, 62), (-16, 16), flat((62, 46, 46)))
    for x in (38, 78):
        for z in (-23, 23):
            sc.tube((x, 34, z), (x + 2, 88 - 14 * bool(state), z), 2.2, dark, sides=8)
    sc.box((32, 86), (88 - 14 * bool(state), 93 - 14 * bool(state)), (-27, 27), body)
    sc.tube((74, 46, 0), (66, 62, 0), 1.6, dark, sides=6)
    sc.ring((65, 63, 0), (-.6, .8, 0), 8, 1.6, dark, steps=16)
    sc.tube((22, 15, 0), (36, 15, 0), 2.6, dark, sides=8)
    wood = planks((150, 106, 68), 9, 0, 120, 5)
    sc.box((-124, 22), (16, 22), (-26, 26), wood)
    sc.box((-126, 24), (12, 17), (-27, 27), paint((132, 60, 50), 0, rust=.5, seed=3))
    for x in (-126, 20):
        for z in (-24, 24):
            sc.tube((x + 3, 20, z), (x + 3, 62, z), 2, dark, sides=6)
    load = ((-116, 22, 44, 22, 0), (-70, 22, 38, 27, 4), (-30, 22, 42, 20, 2), (-108, 45, 34, 18, 3), (-66, 50, 34, 16, 5), (-26, 43, 32, 19, 1), (-88, 64, 32, 14, 2))
    for i, (x, y, w, h, tone) in enumerate(load[:3 if state else 7]):
        bag(sc, x, y, -16, w, h, 32, LUGGAGE[tone], i + 3)
    for x in (52, 100, -104, -8):
        for z in (-26, 24):
            sc.tube((x, 11, z), (x, 11, z + 6), 12, flat((40, 38, 48)), sides=18)
            sc.tube((x, 11, z + 6), (x, 11, z + 7), 6, flat((172, 168, 176)), sides=12)
    if state:
        splinters(sc, 9, 250, wood, 6, 11, 70)
    im = sc.finish(140)
    return M.E.relight(im, [(150, 60, 190, M.WARM)], .8, 140)


def loco():
    """Locomotora diésel de maniobras mirando a la derecha: capó con rejillas, cabina y dos bogies de verdad."""
    w, h = 460, 210
    sc = Scene(w, h, (230, 188), yaw=11, pitch=10, **NIGHT)
    hull, iron, dark = paint((176, 88, 46), 56, rust=.55, seed=8), paint((74, 72, 86), 0, rust=.45, seed=4), paint((48, 46, 58), 0, rust=.4, seed=5)
    bright, rail = flat((178, 174, 188)), flat((206, 176, 104))

    def body(p, n):
        c = hull(p, n)
        band = (p[:, 1] > 60) & (p[:, 1] < 69)
        c = np.where(band[:, None], np.where((np.mod(p[:, 0] + p[:, 1], 22) < 11)[:, None], rgb(222, 184, 84), rgb(48, 40, 50)) * (.8 + .3 * noise(p[:, 0] / 5, p[:, 1] / 4, 9))[:, None], c)
        side = np.abs(n[:, 2]) > .6
        # Puertas de registro del motor: junta, bisagras y rejilla de lamas en cada hoja.
        u = np.mod(p[:, 0] + 34, 34)
        on = side & (p[:, 0] > -34) & (p[:, 0] < 136) & (p[:, 1] > 73) & (p[:, 1] < 118)
        c = np.where((on & ((u < 1.3) | (np.abs(p[:, 1] - 74) < .8) | (np.abs(p[:, 1] - 117) < .8)))[:, None], c * .42, c)
        c = np.where((on & (u > 1.3) & (u < 4) & ((np.abs(p[:, 1] - 82) < 1.6) | (np.abs(p[:, 1] - 109) < 1.6)))[:, None], rgb(196, 188, 190), c)
        slot = on & (u > 7) & (u < 29) & (p[:, 1] > 84) & (p[:, 1] < 112)
        lam = np.mod(p[:, 1], 4)
        c = np.where((slot & (lam < 2.2))[:, None], rgb(36, 30, 40), np.where((slot & (lam > 3.1))[:, None], c * 1.3, c))
        return c
    # Bastidor con depósito de combustible y placas de los extremos.
    sc.box((-190, 196), (34, 46), (-42, 42), iron)
    sc.box((-36, 30), (12, 34), (-36, 38), dark, taper=2)
    sc.tube((-28, 24, 39), (22, 24, 39), 7, iron, sides=18)
    # Capó largo achaflanado, cabina y capó corto.
    prow = [(32, 46), (32, 110), (25, 121), (0, 125), (-25, 121), (-32, 110), (-32, 46)]
    part = sc.grid([[(x, y, z) for z, y in prow] for x in (-40, 40, 110, 178)], body)
    for (z0, y0), (z1, y1) in zip(prow, prow[1:]):
        sc.quad((178, y0, z0), (178, y1, z1), (178, 46, 0), (178, 46, 0), body, part)
    sc.box((-160, -40), (46, 152), (-37, 37), body)
    sc.box((-188, -160), (46, 92), (-29, 29), body, taper=3)
    sc.grid([[(x, 151 + 13 * math.cos(a * math.pi / 2), 44 * a) for a in np.linspace(-1, 1, 9)] for x in (-168, -130, -92, -32)], paint((78, 74, 90), 34, rust=.5, seed=4))
    sc.box((-168, -32), (148, 152), (38, 45), dark)
    # Ventanillas con marco, luz dentro y la silueta de los mandos.
    for x0, x1 in ((-152, -122), (-114, -84), (-72, -50)):
        door = x0 == -72
        if door:
            sc.line([(-76, 48, 37.6), (-76, 146, 37.6), (-46, 146, 37.6), (-46, 48, 37.6)], 1.2, dark)
        inside = lambda p, n, x0=x0: blend(rgb(82, 52, 44) * np.ones((len(p), 1)), rgb(255, 198, 112), 1.05 - np.hypot((p[:, 0] + 108) / 58, (p[:, 1] - 142) / 34))
        inside.lit = True
        sc.quad((x0, 108, 37.8), (x1, 108, 37.8), (x1, 140, 37.8), (x0, 140, 37.8), inside)
        sc.line([(x0, 108, 38.4), (x1, 108, 38.4), (x1, 140, 38.4), (x0, 140, 38.4), (x0, 108, 38.4)], 1.7, bright)
        sc.line([(x0 + 5, 126, 38.2), (x0 + 13, 138, 38.2)], .8, glow((255, 236, 196)))
    sc.box((-128, -120), (108, 122), (37.4, 38), dark)
    sc.quad((-39.4, 128, 28), (-39.4, 128, -28), (-39.4, 146, -28), (-39.4, 146, 28), glow((214, 170, 104)))
    for k in (-80, -42):
        sc.line([(k, 50, 40), (k, 92, 40)], 1.3, rail)
    # Escape, ventilador, bocina y foco.
    for x, r, tall in ((4, 5, 14), (150, 5, 14)):
        sc.tube((x, 120, 0), (x, 122 + tall, 0), r, dark, sides=14)
        sc.tube((x, 122 + tall, 0), (x, 125 + tall, 0), r + 2, iron, sides=14)
    sc.tube((78, 122, 0), (78, 129, 0), 24, iron, 22, sides=26)
    sc.tube((78, 129, 0), (78, 130, 0), 19, dark, sides=26)
    for z in (-5, 5):
        sc.tube((-58, 168, z), (-40, 168, z), 2, flat(BRASS), 4, sides=10)
    sc.tube((178, 106, 0), (184, 106, 0), 12, bright, sides=22)
    sc.tube((184, 106, 0), (185, 106, 0), 9.6, glow((255, 240, 196)), sides=22)
    for z in (-22, 22):
        sc.tube((178, 78, z), (182, 78, z), 5.4, bright, sides=14)
        sc.tube((182, 78, z), (183, 78, z), 4, glow((255, 92, 66)), sides=14)
    # Topes, enganche, faldón rayado y peldaños.
    for z in (-26, 26):
        sc.tube((196, 40, z), (206, 40, z), 5, iron, sides=14)
        sc.tube((206, 40, z), (210, 40, z), 10, bright, 9, sides=20)
    for x0, x1 in ((192, 199), (-199, -190)):
        sc.box((x0, x1), (14, 46), (-42, 42), stripes((214, 166, 62), (44, 38, 46), 8))
    for x in (-182, 176):
        for y in (12, 24):
            sc.box((x - 9, x + 9), (y, y + 2.4), (36, 46), iron)
        for d in (-9, 9):
            sc.line([(x + d, 12, 45), (x + d, 36, 43)], 1.2, iron)
    sc.line([(-34, 80, 43), (186, 80, 43)], 1.4, rail)
    for x in range(-28, 190, 53):
        sc.line([(x, 46, 43), (x, 80, 43)], 1.2, rail)
    # Bogies: ruedas macizas con llanta pulida, larguero, cajas de grasa, ballestas y arenero.
    for mid in (-108, 92):
        for d in (-32, 32):
            x = mid + d
            sc.tube((x, 20, 30), (x, 20, 35), 21, iron, sides=30)
            sc.tube((x, 20, 35), (x, 20, 41), 19, bright, sides=30)
            sc.tube((x, 20, 41), (x, 20, 41.6), 15.6, paint((96, 62, 54), 0, rust=.7, seed=3), sides=28)
            sc.tube((x, 20, 41), (x, 20, 43), 5, iron, sides=14)
        sc.box((mid - 52, mid + 52), (25, 33), (43, 47), iron)
        sc.box((mid - 12, mid + 12), (12, 33), (43, 48), iron, taper=1)
        for d in (-32, 32):
            sc.box((mid + d - 7, mid + d + 7), (13, 28), (44, 50), iron)
            sc.tube((mid + d, 20, 50), (mid + d, 20, 51.4), 3.4, flat(BRASS), sides=12)
        for j in range(4):
            sc.box((mid - 9 + j, mid + 9 - j), (14 + j * 4, 16.4 + j * 4), (48, 51), bright)
    art = letters('M-13', 20, (246, 214, 138), None, 1)
    sc.quad((140, 88, 33), (174, 88, 33), (174, 88 + 34 * art.height / art.width, 33), (140, 88 + 34 * art.height / art.width, 33), picture(art, (140, 88 + 34 * art.height / art.width, 33), (34 / art.width, 0, 0), (0, -34 / art.width, 0), body))
    im = sc.finish(170)
    return M.E.relight(im, [(110, 70, 200, M.WARM), (400, 100, 150, M.WARM), (260, 60, 190, M.WARM)], .74, 170)


# ── Lo que vuela ──
def piece(w, h, draw, yaw=16, pitch=16, anchor=None, colors=60):
    sc = Scene(w, h, anchor or (w // 2, h // 2), yaw=yaw, pitch=pitch, **{**NIGHT, 'warm': (1.22, 1.0, .8)})
    draw(sc)
    return sc.finish(colors)


STEEL, RUSTY = paint((176, 180, 194), 0, rust=.25, seed=3), paint((146, 116, 104), 0, rust=.8, seed=5)


def wrench(sc):
    sc.box((-20, 14), (-3.4, 3.4), (-2.6, 2.6), STEEL)
    sc.box((-20, 10), (-1.2, 1.2), (2.6, 3.2), flat((110, 112, 128)))
    for d in (-1, 1):
        sc.line([(13, d * 3, 0), (18, d * 9, 0), (27, d * 7, 0)], 3.4, STEEL)
    sc.ring((-25, 0, 0), (0, 0, 1), 6, 2.8, STEEL, steps=18)


def drum(sc):
    red = paint((196, 60, 44), 0, rust=.5, seed=6)
    sc.tube((0, -25, 0), (0, 23, 0), 18, red, sides=22)
    for y in (-25, -9, 7, 22):
        sc.tube((0, y, 0), (0, y + 2.6, 0), 19.4, red, sides=22, cap=False)
    sc.tube((0, 23, 0), (0, 23.6, 0), 15, flat((30, 24, 30)), sides=20)
    sc.quad((-9, -5, 18.6), (0, 5, 18.8), (9, -5, 18.6), (0, -15, 18.8), flat((246, 214, 96)))


def wheel(sc):
    sc.ring((0, 0, 0), (0, 0, 1), 28, 5.4, lambda p, n: rgb(150, 146, 160) * (.72 + .3 * grain(p[:, 0] / 5, p[:, 1] / 5, 4))[:, None] * np.where((np.hypot(p[:, 0], p[:, 1]) > 31)[:, None], 1.35, 1), steps=36, sides=10, squash=1.5)
    sc.ring((0, 0, -5), (0, 0, 1), 32, 2.6, RUSTY, steps=36, sides=8)
    for a in np.linspace(0, math.tau, 9)[:-1]:
        sc.line([(0, 0, 1), (13 * math.cos(a + .16), 13 * math.sin(a + .16), 3), (25 * math.cos(a), 25 * math.sin(a), 1)], 2.7, paint((166, 58, 46), 0, rust=.4, seed=4))
    sc.tube((0, 0, -4), (0, 0, 9), 7.4, flat(BRASS), 6, sides=16)
    sc.tube((0, 0, 9), (0, 0, 9.6), 3, flat((60, 48, 48)), sides=12)
    sc.ball((14, -20, 3), 4, flat((96, 92, 104)))


def gear(sc):
    sc.ring((0, 0, 0), (.1, .3, 1), 13, 4.6, RUSTY, steps=26)
    for a in np.linspace(0, math.tau, 11)[:-1]:
        x, y = 19 * math.cos(a), 19 * math.sin(a)
        sc.box((x - 3.4, x + 3.4), (y - 3.4, y + 3.4), (-4, 4), RUSTY)
    for a in np.linspace(0, math.tau, 5)[:-1]:
        sc.line([(0, 0, 0), (12 * math.cos(a), 12 * math.sin(a), 0)], 2.4, RUSTY)
    sc.tube((0, 0, -4), (0, 0, 5), 5, flat(BRASS), sides=12)


def anvil(sc):
    iron = paint((92, 92, 110), 0, rust=.3, seed=4)
    sc.box((-15, 15), (-20, -13), (-10, 10), iron)
    sc.box((-8, 8), (-13, 0), (-7, 7), iron)
    sc.box((-17, 17), (0, 13), (-9, 9), iron)
    sc.tube((17, 7, 0), (32, 9, 0), 6.4, iron, 1, sides=12)
    sc.box((-17, 17), (13, 14), (-9, 9), flat((186, 188, 204)))


def piston(sc):
    sc.tube((0, 4, 0), (0, 23, 0), 12, STEEL, sides=20)
    for y in (12, 17):
        sc.tube((0, y, 0), (0, y + 1.6, 0), 12.8, flat(DARK), sides=20, cap=False)
    sc.box((-4, 4), (-20, 6), (-3, 3), RUSTY)
    sc.ring((0, -22, 0), (0, 0, 1), 7, 3, RUSTY, steps=16)


def toolbox(sc):
    red = paint((190, 54, 44), 0, rust=.35, seed=6)
    sc.box((-24, 24), (-15, 7), (-11, 11), red)
    sc.box((-25, 25), (6, 13), (-12, 12), red, taper=3)
    sc.box((-6, 6), (0, 8), (11, 13), flat(BRASS))
    sc.line([(-12, 13, 0), (-10, 20, 0), (10, 20, 0), (12, 13, 0)], 2, flat(DARK))


def case(sc):
    bag(sc, -20, -13, -7, 40, 25, 14, LUGGAGE[0], 3)


def hook(sc):
    iron = paint((196, 164, 84), 0, rust=.5, seed=4)
    sc.ring((0, 17, 0), (0, 0, 1), 5, 2.4, STEEL, steps=16)
    sc.box((-6, 6), (2, 13), (-5, 5), iron)
    sc.line([(0, 3, 0), (0, -4, 0)] + [(1 - 11 * math.sin(a), -13 + 11 * math.cos(a) - 2, 0) for a in np.linspace(.1, 4.2, 12)], 4, iron)


def axle(sc):
    """Eje montado con sus dos ruedas, colgado de una viga: la carga de la grúa del taller."""
    sc.tube((-52, 0, 0), (52, 0, 0), 7, RUSTY, sides=14)
    for x in (-38, 38):
        sc.tube((x - 6, 0, 0), (x + 6, 0, 0), 46, paint((132, 126, 140), 0, rust=.5, seed=5), sides=30)
        d = 1 if x > 0 else -1
        sc.tube((x + d * 6, 0, 0), (x + d * 11, 0, 0), 51, paint((156, 152, 166), 0, rust=.4, seed=6), sides=30)
        sc.tube((x + d * 11, 0, 0), (x + d * 12, 0, 0), 34, paint((120, 58, 50), 0, rust=.6, seed=7), sides=26)
        sc.tube((x + d * 12, 0, 0), (x + d * 17, 0, 0), 12, flat(BRASS), sides=16)
    yellow = stripes((226, 176, 62), (44, 38, 46), 10)
    sc.box((-62, 62), (74, 86), (-7, 7), yellow)
    for x in (-22, 22):
        for z in (-6, 6):
            sc.line([(x, 74, z), (x, 0, z * 1.6), (x, -8, z * 1.6)], 2, flat((120, 118, 132)))
    sc.line([(-40, 86, 0), (0, 116, 0), (40, 86, 0)], 2.6, flat((120, 118, 132)))
    sc.ring((0, 119, 0), (0, 0, 1), 5, 2.4, STEEL, steps=14)


OBJECTS = dict(wrench=(72, 32, wrench, 8, 10), drum=(56, 72, drum, 10, 16), wheel=(80, 80, wheel, 14, 6), gear=(56, 56, gear, 12, 14), anvil=(72, 52, anvil, 20, 16),
               piston=(40, 64, piston, 14, 14), toolbox=(64, 52, toolbox, 18, 16), case=(56, 44, case, 14, 16), hook=(40, 52, hook, 10, 8), axle=(190, 206, axle, 24, 10))


def run(job):
    kind, state = job
    if kind in CELLS:
        return job, globals()[kind](state)
    if kind == 'cart':
        return job, cart(state)
    if kind == 'loco':
        return job, loco()
    w, h, draw, yaw, pitch = OBJECTS[kind]
    return job, piece(w, h, draw, yaw, pitch, (w // 2, 136) if kind == 'axle' else None, 90 if kind == 'axle' else 60)


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (HERE / name).stat().st_size)


if __name__ == '__main__':
    jobs = [(k, s) for k in CELLS for s in range(3)] + [('cart', 0), ('cart', 1), ('loco', 0)] + [(k, 0) for k in OBJECTS]
    with Pool(8) as pool:
        art = dict(pool.map(run, jobs, chunksize=1))
    # Dos columnas de muebles: cada una apila sus filas de tres estados.
    rows, y = [('trolley', 'bench'), ('kiosk',), ('panel', 'table'), ('cage', 'rack'), ('boiler',)], 0
    spots = {}
    for row in rows:
        x = 0
        for k in row:
            spots[k] = (x, y, *CELLS[k], *ANCHORS[k])
            x += CELLS[k][0] * 3
        y += max(CELLS[k][1] for k in row)
    page = Image.new('RGBA', (max(s[0] + s[2] * 3 for s in spots.values()), y))
    for k, (x, y, w, h, _, _) in spots.items():
        for s in range(3):
            page.paste(art[k, s], (x + s * w, y))
    save(page, 'tren-mobiliario.webp')
    page = Image.new('RGBA', (600, 350))
    page.paste(art['cart', 0], (0, 0)), page.paste(art['cart', 1], (300, 0)), page.paste(art['loco', 0], (0, 140))
    save(page, 'tren-vehiculos.webp')
    x, y, tall, page = 0, 0, 0, Image.new('RGBA', (480, 340))
    for k, (w, h, *_) in OBJECTS.items():
        if x + w > 480:
            x, y, tall = 0, y + tall, 0
        page.paste(art[k, 0], (x, y))
        spots[k] = (x, y, w, h)
        x, tall = x + w, max(tall, h)
    save(page.crop((0, 0, 480, y + tall)), 'tren-objetos.webp')
    print({k: v for k, v in spots.items()})
