"""Tramo del puerto y torretas del Cénit (misión 10).

    python assets/sprites/build-cenit-puerto.py [carpeta de vistas previas] [piezas…]

  assets/worlds/mar-abierto.webp      agua profunda con marejada, 1024×1024 (el juego la repite en espejo)
  carguero-cenital-3.webp             portacontenedores vistos desde arriba, proa hacia arriba (3 de 140×470)
  puerto-modulo-2.webp                muelle: patio de contenedores y naves con depósitos (2 de 480×640)
  grua-cenital.webp                   grúa pórtico sobre el barco (440×130)
  duquesa-casco-2.webp                la Duquesa de Hierro, entera y vencida (2 de 220×560)
  canon-cubierta-8.webp               cañón de cubierta en ocho rumbos, entero y roto (8×2 de 64×64)
  torreta-cenit-6.webp                torreta del Cénit vista de frente: cinco puntos de mira y rota (6 de 76×64)
A 4 píxeles por unidad del juego en todo lo que se ve desde arriba.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb, paint, planks, stone, stripes  # noqa: E402

HERE = Path(__file__).parent
WORLD = HERE.parent / 'worlds'
SUNSET = dict(sun=(-.5, .5, .72), warm=(1.14, .98, .82), cool=(.4, .44, .6), rim=(1.0, .56, .36))
TOP = dict(yaw=0, pitch=74, **SUNSET)
BOXES = [(168, 62, 46), (40, 104, 118), (52, 74, 130), (206, 146, 54), (92, 112, 82), (200, 196, 186), (126, 52, 68), (84, 92, 104)]


def crate(tone, seed, along=2):
    """Contenedor: chapa ondulada, puertas y óxido."""
    skin = paint(tone, 0, False, .35, seed)

    def mat(p, n):
        c = skin(p, n)
        return np.where((np.mod(p[:, along], 3.2) < 1.1)[:, None], c * .8, c)
    return mat


def stack(sc, x, z, high, seed, w=10.4, l=25):
    rnd = np.random.default_rng(seed)
    for t in range(high):
        tone = BOXES[rnd.integers(len(BOXES))]
        sc.box((x - w / 2, x + w / 2), (t * 10, t * 10 + 9.6), (z - l / 2, z + l / 2), crate(tone, seed * 3 + t))


def shell(sc, half, bow, stern, deck, side, y=0):
    """Casco visto desde arriba: proa afilada hacia arriba (−z), popa recta."""
    ring = [(0, -bow), (half * .42, -bow + 22), (half * .8, -bow + 52), (half, -bow + 92), (half, stern - 14), (half * .88, stern), (-half * .88, stern), (-half, stern - 14), (-half, -bow + 92), (-half * .8, -bow + 52), (-half * .42, -bow + 22)]
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        sc.quad((a, y - 16, b), (c, y - 16, d), (c, y + 3, d), (a, y + 3, b), side, part=30)
        sc.tri((0, y, 40), (a, y, b), (c, y, d), (0, 1, 0), (0, 1, 0), (0, 1, 0), deck, 31)
        sc.line([(a, y + 3, b), (c, y + 3, d)], 1.5, flat((214, 204, 186)))
    sc.count = max(sc.count, 60)


def freighter(k):
    sc = Scene(140, 470, (70, 236), **TOP)
    hulls = [(122, 44, 44), (34, 62, 84), (46, 84, 66)]
    deck = paint((116, 84, 74), 18, rust=.6, seed=4 + k, axis=2)
    shell(sc, 52, 222, 214, deck, paint(hulls[k], 0, False, .5, 7))
    rnd = np.random.default_rng(40 + k)
    for bay in range(11):
        z = -136 + bay * 27
        if bay in (8,):
            continue
        if bay == 9:
            z += 24
        if bay == 10:
            z += 24
        for i in range(8):
            if rnd.random() < .07:
                continue
            stack(sc, -38.5 + i * 11, z, 1 + int(rnd.integers(1, 4)) - (abs(i - 3.5) > 3), 100 * k + bay * 11 + i)
    # Puente de mando de lado a lado, chimenea, botes y cabrestantes de proa.
    sc.box((-50, 50), (0, 34), (88, 108), paint((220, 214, 202), 9, rust=.25, seed=3))
    sc.box((-54, 54), (34, 40), (86, 100), paint((234, 228, 216), 0, False, .1, 5))
    for i in range(12):
        sc.box((-46 + i * 7.8, -41 + i * 7.8), (35, 41), (84.6, 86.4), glow((255, 214, 134)) if i % 3 else flat((44, 60, 84)))
    sc.box((-10, 10), (34, 54), (100, 116), paint(hulls[k], 0, False, .3, 6))
    sc.box((-7, 7), (54, 55), (102, 113), flat((26, 22, 28)))
    for d in (-1, 1):
        sc.box((d * 46 - 4, d * 46 + 4), (8, 15), (112, 132), flat((226, 112, 44)), taper=2)
        sc.tube((d * 14, 2, -178), (d * 14 + 8, 2, -178), 5, flat((66, 62, 70)))
    sc.line([(0, 2, -196), (0, 26, -192)], 1.5, flat((224, 214, 196)))
    sc.ball((0, 27, -192), 2.6, glow((255, 236, 186)))
    return sc.finish(150)


def concrete(tone, seed):
    base = np.array(tone, float)

    def mat(p, n):
        x, z = p[:, 0], p[:, 2]
        c = base * (.82 + .3 * grain(x / 26, z / 26, seed))[:, None]
        c = np.where(((np.mod(x + 240, 40) < 1.1) | (np.mod(z, 40) < 1.1))[:, None], c * .74, c)
        return blend(c, rgb(46, 42, 50) * np.ones((len(c), 1)), (noise(x / 17, z / 34, seed + 5) - .72) * 2.4)
    return mat


def yard(k):
    sc = Scene(480, 640, (240, 320), **TOP)
    zed = 320 / math.sin(math.radians(74)) + 4
    sc.quad((-240, 0, -zed), (240, 0, -zed), (240, 0, zed), (-240, 0, zed), concrete((112, 106, 112), 3), 1)
    # Cantil del muelle: defensa amarilla, bolardos, carriles de las grúas.
    sc.box((-240, -228), (0, 4), (-zed, zed), paint((168, 160, 150), 30, False, .3, 8, axis=2))
    sc.quad((-227, .4, -zed), (-221, .4, -zed), (-221, .4, zed), (-227, .4, zed), stripes((224, 172, 56), (54, 48, 54), 12, axis=2), 3)
    for z in range(-300, 320, 40):
        sc.tube((-234, 4, z), (-234, 11, z), 3.6, flat((58, 52, 60)), 4.6)
    for x in (-196, -128):
        for d in (-3, 3):
            sc.line([(x + d, .8, -zed), (x + d, .8, zed)], .9, flat((190, 178, 166)))
    # Vial con línea discontinua y camiones.
    sc.quad((-112, .3, -zed), (-64, .3, -zed), (-64, .3, zed), (-112, .3, zed), flat((66, 62, 74)), 4)
    for z in range(-320, 340, 40):
        sc.quad((-89, .6, z), (-87, .6, z), (-87, .6, z + 20), (-89, .6, z + 20), flat((224, 214, 190)), 5)
    sc.count = max(sc.count, 60)
    for i, (x, z) in enumerate(((-101, -210), (-76, -60), (-101, 120), (-76, 250))):
        d = 1 if x < -90 else -1
        sc.box((x - 6, x + 6), (3, 15), (z - 17, z + 17), crate(BOXES[(i * 3 + k) % 8], 60 + i))
        sc.box((x - 6, x + 6), (0, 13), (z - d * 26 - 6, z - d * 26 + 6), flat([(226, 90, 52), (232, 226, 214)][i % 2]))
        sc.box((x - 5, x + 5), (13, 14), (z - d * 27 - 2, z - d * 27 + 3), flat((40, 58, 80)))
    rnd = np.random.default_rng(7 + k)
    if k == 0:
        for bx in range(3):
            for bz in range(4):
                for i in range(6):
                    for j in range(5):
                        if rnd.random() < .1:
                            continue
                        stack(sc, -44 + bx * 98 + i * 11, -278 + bz * 158 + j * 26, 1 + int(rnd.integers(0, 4)), 1000 + bx * 97 + bz * 31 + i * 7 + j)
    else:
        for z, tone in ((-210, (124, 62, 58)), (50, (62, 92, 104))):
            for i in range(9):
                x0, x1 = -46 + i * 16, -30 + i * 16
                sc.quad((x0, 30 + 8 * (1 - abs(i - 4) / 4), z - 84), (x1, 30 + 8 * (1 - abs(i - 3) / 4), z - 84), (x1, 30 + 8 * (1 - abs(i - 3) / 4), z + 84), (x0, 30 + 8 * (1 - abs(i - 4) / 4), z + 84), paint(tone, 12, True, .5, 20 + i, axis=2), 70)
            sc.count = max(sc.count, 80)
            sc.quad((-46, 0, z + 84), (98, 0, z + 84), (98, 32, z + 84), (-46, 32, z + 84), paint(tuple(v * .8 for v in tone), 12, rust=.4, seed=9))
            for i in range(4):
                sc.box((-34 + i * 34, -20 + i * 34), (37, 42), (z - 40, z - 24), flat((176, 170, 168)))
        for i, (x, z) in enumerate(((160, -250), (160, -150), (160, -50), (160, 60), (160, 165))):
            sc.tube((x, 0, z), (x, 34, z), 40, paint((206, 200, 190), 20, rust=.4, seed=30 + i), sides=30)
            sc.ring((x, 34, z), (.001, 1, 0), 38, 1.6, flat((236, 230, 218)))
            sc.line([(x - 30, 35, z), (x + 30, 35, z)], 1.2, flat((120, 112, 118)))
        for i in range(12):
            stack(sc, -40 + i * 11.5, 220, 1 + i % 3, 700 + i)
            stack(sc, -40 + i * 11.5, 250, 1 + (i + 1) % 3, 800 + i)
    for z in (-300, -100, 100, 290):
        sc.tube((-52, 0, z), (-52, 60, z), 1.6, flat((176, 170, 170)))
        sc.box((-60, -44), (58, 62), (z - 3, z + 3), glow((255, 226, 152)))
    return sc.finish(200)


def crane(_):
    sc = Scene(440, 130, (300, 66), **TOP)
    red, dark = paint((198, 66, 48), 16, True, .35, 3), paint((132, 44, 40), 16, True, .4, 4)
    for x in (-40, 40):
        for z in (-44, 44):
            sc.box((x - 6, x + 6), (0, 62), (z - 6, z + 6), dark)
        sc.box((x - 7, x + 7), (56, 66), (-52, 52), red)
    for z in (-15, 15):
        sc.box((-286, 124), (66, 75), (z - 5, z + 5), red)
    for i in range(20):
        x = -280 + i * 21
        sc.line([(x, 75, -15), (x + 10, 75, 15), (x + 21, 75, -15)], 1.7, dark)
    sc.box((44, 118), (74, 96), (-22, 22), paint((214, 206, 192), 12, rust=.2, seed=6))
    sc.box((-150, -112), (74, 86), (-19, 19), paint((232, 178, 60), 0, False, .2, 7))
    sc.box((-140, -124), (50, 66), (-12, 12), flat((44, 62, 86)))
    for i in range(6):
        sc.ball((-270 + i * 60, 76, 16), 2.4, glow((255, 86, 66) if i % 2 else (255, 232, 170)))
    return sc.finish(110)


def duchess(k):
    """Portacontenedores blindado: proa con ariete, plataformas de cañón, silos y puente acorazado."""
    sc = Scene(220, 560, (110, 282), **TOP)
    dead = k == 1
    deck = paint((64, 58, 66) if not dead else (44, 38, 42), 22, rust=.45 + dead * .5, seed=4, axis=2)
    shell(sc, 84, 268, 256, deck, paint((112, 34, 44), 0, False, .4 + dead * .5, 7))
    red, plate, dark = paint((150, 40, 46), 16, True, .4 + dead * .5, 5), paint((116, 112, 120), 18, True, .45 + dead * .5, 6), paint((58, 54, 64), 14, True, .4, 8)
    if dead:
        for i in range(26):
            x, z = (i * 47 % 130) - 65, (i * 83 % 400) - 200
            sc.tube((x, 1, z), (x, 2.4, z), 8 + i % 4 * 4, flat((20, 17, 20)), sides=10)
    # Franja central y ariete de proa.
    sc.box((-8, 8), (2, 5), (-236, 150), red)
    sc.box((-26, 26), (0, 14), (-222, -184), plate, taper=8)
    # Plataformas redondas de los cañones: cuatro grandes y dos silos.
    for x, z in ((-42, -150), (42, -150), (-46, -20), (46, -20)):
        sc.tube((x, 0, z), (x, 7, z), 27, dark, sides=22)
        sc.ring((x, 7, z), (.001, 1, 0), 25, 1.8, flat((224, 168, 58) if not dead else (92, 72, 50)))
    for x in (-42, 42):
        sc.box((x - 22, x + 22), (0, 12), (52, 96), plate, taper=2)
        for i in range(2):
            for j in range(2):
                sc.tube((x - 10 + i * 20, 12, 64 + j * 20), (x - 10 + i * 20, 13, 64 + j * 20), 7.5, flat((26, 22, 30)), sides=16)
                sc.ring((x - 10 + i * 20, 13, 64 + j * 20), (.001, 1, 0), 7.6, 1.3, flat((206, 62, 52)))
    # Contenedores entre plataformas.
    rnd = np.random.default_rng(12)
    for z in (-96, -70, 22):
        for i in range(11):
            if rnd.random() < (.1 if not dead else .45):
                continue
            stack(sc, -55 + i * 11, z, 1 + int(rnd.integers(1, 3)), 2000 + i * 13 + int(z), l=24)
    # Puente acorazado, chimeneas y radares.
    sc.box((-74, 74), (0, 30), (132, 184), plate, taper=4)
    sc.box((-44, 44), (30, 50), (138, 176), red, taper=4)
    for i in range(9):
        sc.box((-36 + i * 8.4, -30 + i * 8.4), (40, 47), (134.6, 138), glow((255, 196, 110)) if not dead else flat((30, 26, 32)))
    sc.tube((0, 50, 158), (0, 55, 158), 16, dark, sides=20)
    sc.ball((0, 57, 158), 8, glow((206, 132, 255)) if not dead else flat((48, 40, 52)))
    for d in (-1, 1):
        sc.box((d * 56 - 9, d * 56 + 9), (30, 58), (150, 178), dark, taper=2)
        sc.box((d * 56 - 6, d * 56 + 6), (58, 59), (154, 174), flat((22, 18, 24)))
        sc.box((d * 60 - 5, d * 60 + 5), (6, 14), (204, 230), flat((226, 112, 44)), taper=2)
    if not dead:
        for z in range(-170, 240, 52):
            for d in (-1, 1):
                sc.ball((d * 77, 5, z), 2.2, glow((255, 96, 72)))
    return sc.finish(170)


def gun(job):
    kind, i = job
    sc = Scene(64, 64, (32, 34), **TOP)
    steel, dark = paint((150, 48, 52), 10, seed=6, rust=.35), paint((74, 68, 80), 9, seed=7, rust=.3)
    if kind:
        sc.tube((0, 0, 0), (0, 5, 0), 15, paint((46, 40, 46), 7, rust=1, seed=9), 12)
        sc.line([(-6, 6, -4), (8, 10, 8), (20, 4, 14)], 3, flat((60, 52, 58)))
        for k in range(6):
            a = k * 2.4 + i * .5
            sc.ball((math.cos(a) * 9, 5, math.sin(a) * 9), 1.6 + (k + i) % 2, glow((255, 150, 60) if (k + i) % 3 else (255, 214, 120)))
        return sc.finish(70)
    a = i * math.tau / 8
    f, s = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
    sc.tube((0, 0, 0), (0, 6, 0), 17, dark, 15)
    sc.tube((0, 6, 0), (0, 15, 0), 12, steel, 9)
    sc.ball((0, 15, 0), 4.6, glow((206, 132, 255)))
    for d in (-1, 1):
        o = s * d * 6.5 + np.array([0, 11, 0])
        sc.tube(tuple(o), tuple(o + f * 26), 2.9, dark, 2.6)
        sc.tube(tuple(o + f * 23), tuple(o + f * 28), 3.8, flat((44, 38, 48)), 3.8)
    return sc.finish(70)


def turret(k):
    """Torreta del Cénit vista de frente: los cañones giran hacia donde está el cazador."""
    sc = Scene(76, 64, (38, 44), yaw=0, pitch=14, **SUNSET)
    red, dark, steel = paint((168, 42, 46), 10, True, .25, 5), paint((66, 58, 70), 9, True, .3, 6), paint((128, 120, 132), 12, True, .2, 7)
    if k == 5:
        sc.tube((0, -10, 0), (0, 0, 0), 24, paint((44, 38, 44), 8, True, 1, 9), 20, sides=20)
        rows = [[(math.cos(a) * r, h + (5 if (i * 5 + j) % 3 == 0 else 0), math.sin(a) * r) for i, a in enumerate(np.linspace(0, math.tau, 13))] for j, (r, h) in enumerate(((20, 0), (16, 9), (9, 6)))]
        sc.grid(rows, paint((70, 46, 50), 7, True, 1, 10))
        sc.line([(-4, 6, 8), (12, 12, 16), (24, 2, 20)], 3.4, flat((60, 52, 60)))
        for i in range(7):
            sc.ball((math.cos(i * 2.4) * 11, 7 + i % 3 * 2, 8 + i % 2 * 4), 1.8 + i % 3 * .6, glow((255, 150, 60) if i % 3 else (255, 220, 130)))
        return sc.finish(80)
    a = (k - 2) * .42
    f, s = np.array([math.sin(a), -.06, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
    sc.tube((0, -12, 0), (0, -2, 0), 26, dark, 23, sides=22)
    sc.ring((0, -2, 0), (.001, 1, 0), 23, 1.6, flat((214, 160, 60)))
    sc.ball((0, 2, 0), 18, red)
    sc.box((-11, 11), (12, 19), (-8, 8), steel, taper=3)
    for d in (-1, 1):
        o = s * d * 11 + np.array([0, 5, 0])
        sc.tube(tuple(o + f * 8), tuple(o + f * 26), 6.4, steel, 5.4, sides=14)
        sc.tube(tuple(o + f * 26), tuple(o + f * 33), 7, dark, 7, sides=14)
        sc.tube(tuple(o + f * 33), tuple(o + f * 33.6), 4, glow((214, 140, 255)), sides=12)
    sc.ball(tuple(np.array([0, 11, 0]) + f * 15), 4.4, glow((255, 92, 70)))
    return sc.finish(90)


def sea(_):
    """Agua profunda con la misma gama del archipiélago: marejada larga, brillos y borregos."""
    n = 1024
    y, x = np.mgrid[:n, :n].astype(float)
    u, v = x.ravel(), y.ravel()
    warp = noise(u / 150, v / 150, 3) * 60
    swell = np.sin((v + u * .34 + warp) / 15) * .5 + np.sin((v * .8 - u * .22 + warp * 1.4) / 27) * .5
    deep = grain(u / 120, v / 90, 8)
    fine = noise(u / 5, v / 2.6, 12)
    k = .42 * deep + .22 * (swell * .5 + .5) + .36 * fine
    ramp = np.array([(3, 14, 52), (6, 21, 70), (9, 30, 88), (14, 43, 106), (22, 62, 126), (40, 92, 148)], float)
    idx = np.clip((k * 7.2 - 1.1 + (np.random.default_rng(2).random(n * n) - .5) * .5), 0, 4.999)
    c = ramp[idx.astype(int)]
    crest = (swell > .74) & (noise(u / 26, v / 5, 21) > .7) & (noise(u / 3, v / 2, 5) > .34)
    c[crest] = (150, 190, 204)
    c[crest & (noise(u / 4, v / 3, 9) > .62)] = (226, 238, 232)
    return Image.fromarray(c.reshape(n, n, 3).astype('uint8')).convert('RGBA')


JOBS = {'mar': (sea, [0], WORLD / 'mar-abierto.webp'), 'cargueros': (freighter, range(3), HERE / 'carguero-cenital-3.webp'), 'puerto': (yard, range(2), HERE / 'puerto-modulo-2.webp'),
        'grua': (crane, [0], HERE / 'grua-cenital.webp'), 'duquesa': (duchess, range(2), HERE / 'duquesa-casco-2.webp'),
        'canon': (gun, [(a, b) for a in (0, 1) for b in range(8)], HERE / 'canon-cubierta-8.webp'), 'torreta': (turret, range(6), HERE / 'torreta-cenit-6.webp')}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(8) as pool:
        running = [(name, pool.map_async(JOBS[name][0], JOBS[name][1], 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, path = work.get(), JOBS[name][2]
            w, h = cells[0].size
            cols = 8 if name == 'canon' else len(cells)
            page = Image.new('RGBA', (w * cols, h * math.ceil(len(cells) / cols)))
            for i, im in enumerate(cells):
                page.paste(im, (i % cols * w, i // cols * h))
            page.save(path, 'WEBP', lossless=True, quality=100, method=5)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (24, 44, 98, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'p-{name}.png')


if __name__ == '__main__':
    main()
