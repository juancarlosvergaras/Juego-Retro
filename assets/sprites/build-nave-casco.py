"""Piezas nuevas de la misión 07: el casco abierto, sus defensas y las incubadoras de la galería.

    python assets/sprites/build-nave-casco.py [carpeta de vistas previas] [piezas…]

  assets/worlds/mission-07/orbita.webp       la Tierra de noche vista desde el casco (1240×480)
  assets/worlds/mission-07/costilla.webp     costilla de la nave que cubre la unión de dos tramos (2 de 220×480)
  assets/worlds/mission-07/agujas.webp       tres antenas del casco para la distancia media (3 de 110×300)
  assets/sprites/pasarela-nave.webp          pasarelas con patas, de 100, 155 y 127 de alto (3 de 290×200)
  assets/sprites/bateria-nave.webp           batería del casco: reposo, carga, disparo y rota (10 de 170×150)
  assets/sprites/celda-plasma.webp           celda de plasma que estalla (4 de 44×60)
  assets/sprites/incubadora.webp             incubadora: 4 cuadros viva, agrietada y rota (6 de 110×150)
  assets/sprites/cria-soberano.webp          la cría: carrera, salto y caída (12×3 de 76×58)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
WORLD = HERE.parent / 'worlds' / 'mission-07'
VOID = dict(sun=(-.42, .78, .46), warm=(.92, .84, 1.08), cool=(.46, .42, .62), rim=(.42, .86, 1.0))
CYAN, TEAL, PINK, IRON = rgb(96, 236, 246), rgb(30, 116, 134), rgb(226, 92, 236), rgb(52, 46, 72)


def shell(base, seed=1, plate=19):
    """Quitina metálica: placas irregulares, grietas y brillo violeta en los cantos."""
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, 0] + p[:, 2] * .8, p[:, 1]
        bend = v + 5 * noise(u / 12, v / 12, seed + 4)
        a, row = np.mod(bend, plate), np.floor(bend / plate)
        c = base * (.72 + .44 * grain(u / 7, v / 6, seed))[:, None] * (.86 + .28 * noise(row * 3.3, u / 40, seed + 2))[:, None]
        c = np.where((a < 1.6)[:, None], c * .46, c)
        c = np.where(((a >= 1.6) & (a < 3.1))[:, None], c * 1.36 + 10, c)
        crack = np.abs(noise(u / 9, v / 15, seed + 6) - .5)
        return np.where((crack < .018)[:, None], c * .55, c)
    return mat


BODY, DARK, PALE = (96, 80, 128), (58, 48, 84), (142, 124, 178)


def blob(sc, at, size, mat, turn=0, steps=(12, 9)):
    """Elipsoide girado en el plano de la pantalla."""
    c, s = math.cos(turn), math.sin(turn)
    rows = []
    for a in np.linspace(.01, math.pi - .01, steps[1]):
        row = []
        for b in np.linspace(0, math.tau, steps[0] + 1):
            x, y, z = size[0] * math.sin(a) * math.cos(b), size[1] * math.cos(a), size[2] * math.sin(a) * math.sin(b)
            row.append((at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + z))
        rows.append(row)
    return sc.grid(rows, mat)


def orbit(_):
    w, h = 620, 240
    y, x = np.mgrid[0:h, 0:w].astype(float)
    cx, cy, r = 390, 452, 318
    d = np.hypot(x - cx, y - cy)
    u, v = x.ravel(), y.ravel()
    haze = grain(u / 70, v / 44, 5).reshape(h, w)
    sky = np.stack([13 + 22 * np.clip(haze - .42, 0, 1) * 2.4, 13 + 9 * haze, 34 + 34 * haze], -1)
    star = np.random.default_rng(7)
    for _ in range(420):
        sx, sy, k = star.integers(0, w), star.integers(0, h), star.random()
        sky[sy, sx] = (150 + 100 * k, 160 + 90 * k, 220 + 35 * k) if k > .55 else (92, 96, 142)
        if k > .965:
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                sky[min(h - 1, max(0, sy + oy)), min(w - 1, max(0, sx + ox))] = (120, 132, 200)
    # Globo: día a la izquierda, noche a la derecha con ciudades encendidas.
    nx, ny = (x - cx) / r, (y - cy) / r
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
    lon, lat = np.arctan2(nx, nz + .15) * 74, ny * 96
    land = grain((lon / 17).ravel(), (lat / 13).ravel(), 21).reshape(h, w)
    cloud = grain((lon / 11 + lat / 30).ravel(), (lat / 4.4).ravel(), 33).reshape(h, w)
    day = np.clip((-nx * .8 - ny * .5 + nz * .22) * 1.5, .1, 1.15)[..., None]
    sea, soil = np.array([34, 84, 158.]), np.array([92, 112, 104.])
    globe = np.where((land > .55)[..., None], soil * (.8 + .5 * land[..., None]), sea * (.8 + .4 * land[..., None]))
    globe = globe * (1 - np.clip((cloud - .5) * 3.4, 0, .85)[..., None]) + np.array([206, 220, 240.]) * np.clip((cloud - .5) * 3.4, 0, .85)[..., None]
    globe = globe * day + np.array([8, 12, 34.]) * (1 - np.clip(day, 0, 1))
    town = noise((lon / 1.1).ravel(), (lat / 1.1).ravel(), 51).reshape(h, w)
    lamps = (land > .55) & (town > .84) & (day[..., 0] < .5)
    globe[lamps] = (255, 198, 112)
    rim = np.clip(1 - (r - d) / 26, 0, 1)[..., None] ** 2
    globe = globe * (1 - rim * .75) + np.array([112, 196, 255.]) * rim * .75 * np.clip(day + .25, 0, 1)
    air = np.clip(1 - (d - r) / 34, 0, 1)[..., None] ** 2.4 * np.clip(.35 + day, 0, 1)
    out = np.where((d <= r)[..., None], globe, sky * (1 - air * .8) + np.array([96, 176, 255.]) * air * .8)
    # Trama ordenada para que los degradados se vean dibujados.
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47
    out = np.clip(np.round((out + np.tile(bayer, (h // 4, w // 4))[..., None] * 15) / 13) * 13, 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGB').resize((1240, 480), Image.NEAREST).convert('RGBA')


def rib(side):
    sc = Scene(220, 480, (110, 472), yaw=0 if side == 0 else 0, pitch=0, **VOID)
    lean = 1 if side == 0 else -1
    spine = lambda y: lean * (26 * math.sin(y / 480 * 2.4) - 8)
    # Vértebras: cajas que giran y se estrechan hacia arriba.
    for i in range(13):
        y0, y1 = i * 38 - 2, i * 38 + 34
        a, b, half = spine(y0), spine(y1), 46 - i * .9 + (5 if i % 2 else 0)
        front, back = 24 + (4 if i % 2 else 0), -18
        mat = shell(BODY if i % 2 else DARK, 7 + i)
        part = sc.new()
        for (za, zb) in ((front, front),):
            sc.quad((a - half, y0, za), (a + half, y0, za), (b + half - 4, y1, zb), (b - half + 4, y1, zb), mat, part, [(-.55, .1, .8), (.55, .1, .8), (.55, .1, .8), (-.55, .1, .8)])
        sc.quad((b - half + 4, y1, front), (b + half - 4, y1, front), (b + half + 2, y1 + 5, back), (b - half - 2, y1 + 5, back), shell(PALE, 40 + i), None, [(0, 1, .3)] * 4)
        if i % 2 == 0:
            for q in range(3):
                sc.box((a - 9, a + 9), (y0 + 8 + q * 9, y0 + 14 + q * 9), (front, front + 3), glow(CYAN if (i // 2 + q) % 3 else TEAL * 1.3))
            sc.box((a - 13, a + 13), (y0 + 4, y0 + 38), (front - 2, front + 1), flat(rgb(24, 22, 40)))
        else:
            for s in (-1, 1):
                sc.tube((a + s * half * .7, y0 + 16, front), (a + s * (half + 26), y0 + 30, front + 8), 7, shell(PALE, 60 + i), r2=1.4, sides=10)
    # Mangueras trenzadas a los lados.
    for s, seed in ((-1, 0), (1, 2)):
        pts = [(spine(y) + s * (50 + 7 * math.sin(y / 31 + seed)), y, 12 + 8 * math.cos(y / 31 + seed)) for y in range(0, 484, 9)]
        sc.line(pts, 6.4, lambda p, n: np.where((np.mod(p[:, 1], 9) < 2.2)[:, None], rgb(44, 26, 66), rgb(126, 70, 158)) * (.8 + .3 * noise(p[:, 0], p[:, 1] / 3, 3))[:, None])
    # Pie: garras que se clavan en la cubierta.
    for k in range(5):
        x = -60 + k * 30
        sc.tube((spine(0) + x * .7, 30, 20), (spine(0) + x * 1.22, -4, 34), 13, shell(BODY, 80 + k), r2=6, sides=12)
    sc.box((-66 + spine(0), 66 + spine(0)), (-4, 10), (10, 40), shell(DARK, 90), taper=5)
    return sc.finish(150, ink=(9, 8, 18))


def spire(kind):
    sc = Scene(110, 300, (55, 296), yaw=18, pitch=0, **{**VOID, 'warm': (.6, .56, .78), 'cool': (.4, .38, .58)})
    top = (270, 210, 160)[kind]
    pts = lambda u: ((-14, 10, -4)[kind] * u * u, top * u, 0)
    for i in range(7):
        a, b = pts(i / 7), pts((i + 1) / 7)
        sc.tube(a, b, 17 * (1 - i / 7) + 2.5, shell(DARK, 20 + i + kind, 13), r2=17 * (1 - (i + 1) / 7) + 1.4, sides=12)
        if i in (1, 3):
            sc.ring(a, (.001, 1, 0), 19 - i * 2.4, 3, shell(PALE, 30 + i))
    for s in (-1, 1):
        for y, long in ((.18, 34), (.4, 24)):
            x = pts(y)
            sc.tube(x, (x[0] + s * long, x[1] + long * .9, 0), 6, shell(BODY, 44), r2=1, sides=8)
    sc.ball(pts(1), 3.6, glow(rgb(255, 92, 84)))
    for i in range(5):
        a = pts(.12 + i * .1)
        sc.box((a[0] - 2, a[0] + 2), (a[1], a[1] + 9), (14 - i * 2.3, 17 - i * 2.3), glow(CYAN if i % 2 else TEAL * 1.4))
    sc.box((-26, 26), (-4, 12), (-16, 18), shell(DARK, 50), taper=4)
    return sc.finish(90, ink=(9, 8, 20))


def walkway(job):
    high, wide = job
    sc = Scene(290, 200, (30, 22 + 8), yaw=0, pitch=7, **VOID)
    deck = shell(PALE, 5, 30)
    sc.box((0, wide), (-9, 0), (-17, 17), deck, top=lambda p, n: np.where((np.mod(p[:, 0], 38) < 1.6)[:, None], rgb(56, 48, 78), rgb(150, 136, 182)) * (.82 + .3 * grain(p[:, 0] / 7, p[:, 2] / 5, 8))[:, None])
    sc.box((-4, wide + 4), (-14, -9), (-19, 19), shell(DARK, 6))
    for i in range(wide // 37):
        sc.box((12 + i * 36, 32 + i * 36), (-8, -4), (17, 18.6), glow(CYAN if i % 2 else rgb(60, 176, 196)))
    # Patas curvas hasta la cubierta, con ménsula y zapata.
    for x, s in ((34, -1), (wide - 34, 1)):
        pts = [(x + s * 15 * math.sin(u * math.pi) * (high / 155), -12 - u * (high - 16), 2) for u in np.linspace(0, 1, 9)]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            sc.tube(a, b, 9 - i * .35, shell(BODY if i % 2 else DARK, 9 + i, 11), sides=12)
        sc.box((x - 17, x + 17), (-high, -high + 9), (-12, 16), shell(PALE, 12), taper=5)
        sc.tube((x - s * 4, -14 - high * .34, 2), (x - s * 40, -13, 2), 4.6, shell(BODY, 13), sides=8)
        sc.tube((x + s * 4, -14 - high * .3, 2), (x + s * 30, -13, 2), 4.2, shell(BODY, 14), sides=8)
        sc.ball((x + s * 12 * (high / 155), -high * .5, 11), 3.4, glow(PINK))
    # Cables colgando entre las patas.
    sag = [(46 + (wide - 92) * u, -20 - 24 * math.sin(u * math.pi), 6) for u in np.linspace(0, 1, 14)]
    sc.line(sag, 2.4, flat(rgb(110, 58, 140)))
    return sc.finish(120, ink=(9, 8, 18))


def battery(k):
    sc = Scene(170, 150, (92, 142), yaw=16, pitch=9, **VOID)
    charge, fired, dead = max(0, min(1, (k - 1) / 5)), k in (7, 8), k == 9
    tone = [(DARK, BODY, PALE), ((40, 38, 46), (56, 52, 62), (84, 78, 92))][dead]
    core = rgb(28, 26, 36) if dead else CYAN * (1 - charge) + rgb(255, 120, 224) * charge
    sc.tube((0, 0, 0), (0, 10, 0), 48, shell(tone[0], 3), r2=44, sides=20)
    sc.tube((0, 10, 0), (0, 34, 0), 38, shell(tone[1], 4), r2=30, sides=18)
    sc.ring((0, 11, 0), (.001, 1, 0), 44, 3.4, shell(tone[2], 5))
    for i in range(9):
        a = math.pi * (i + .5) / 9
        x, z = 45 * math.cos(a), 45 * math.sin(a)
        sc.box((x - 3, x + 3), (3, 8), (z - 1, z + 3), flat(rgb(30, 30, 40)) if dead else glow(CYAN if i % 2 else TEAL * 1.4))
    # Rótula, núcleo y dos quijadas que se abren al cargar.
    back = 9 if k == 7 else 5 if k == 8 else 0
    a = math.radians(118 if dead else 138)
    ux, uy = math.cos(a), math.sin(a)
    base = np.array([4 - ux * back, 50 - uy * back - (8 if dead else 0), 0])
    blob(sc, base, (30, 26, 25), shell(tone[1], 6), a)
    mouth = base + np.array([ux, uy, 0]) * 30
    sc.ball(tuple(mouth), 9 + 7 * charge + (3 if fired else 0), glow(core) if not dead else flat(core))
    spread = .2 + .22 * charge + (.12 if fired else 0)
    for s in (-1, 1):
        b, c = a + s * spread, a + s * spread * .45
        if dead and s > 0:
            b, c = a + 1.1, a + 1.5
        p0 = base + np.array([math.cos(b), math.sin(b), 0]) * 22 + np.array([-uy, ux, 0]) * s * 11
        p1 = p0 + np.array([math.cos(b), math.sin(b), 0]) * 32
        p2 = p1 + np.array([math.cos(c), math.sin(c), 0]) * 28
        sc.tube(p0, p1, 11, shell(tone[2], 8 + s, 9), r2=9, sides=12)
        sc.tube(p1, p2, 9, shell(tone[1], 10 + s, 9), r2=2.2, sides=12)
        if not dead:
            for q in (.25, .55, .85):
                m = p0 + (p1 - p0) * q
                sc.ball((m[0], m[1], 10), 2.4, glow(core if charge > q * .8 else TEAL * 1.3))
    for s in (-1, 1):
        sc.line([(s * 30, 14, 26), (s * 34, 34, 24), (s * 20 + 4, 44, 20)], 4, flat(rgb(112, 60, 144) if not dead else rgb(50, 44, 56)))
    return sc.finish(110, ink=(9, 8, 18))


def cell(k):
    sc = Scene(44, 60, (22, 54), yaw=20, pitch=10, **VOID)
    beat = .5 + .5 * math.sin(k / 4 * math.tau)
    sc.tube((0, 0, 0), (0, 8, 0), 15, shell(DARK, 2, 8), r2=13.5, sides=16)
    sc.tube((0, 8, 0), (0, 36, 0), 10.5, glow(CYAN * (.62 + .34 * beat)), sides=16)
    sc.tube((0, 11 + k * 5, 0), (0, 14 + k * 5, 0), 10.9, glow(rgb(222, 255, 255)), sides=16)
    for a in (.35, 1.57, 2.8):
        x, z = 12 * math.cos(a), 12 * math.sin(a)
        sc.tube((x, 7, z), (x, 38, z), 2.3, shell(PALE, 5, 8), sides=8)
    sc.tube((0, 36, 0), (0, 44, 0), 13.5, shell(BODY, 6, 8), r2=11, sides=16)
    sc.ring((0, 47, 0), (0, 0, 1), 5, 1.8, shell(PALE, 7))
    return sc.finish(60, ink=(9, 8, 18))


def larva(sc, at, k=1.0, phase=0, mood='run', turn=0.0, dim=None):
    """La cría: lomo de placas, seis patas, cola con luz y ojos encendidos. Mira a la derecha."""
    x0, y0 = at
    c, s = math.cos(turn), math.sin(turn)
    P = lambda x, y, z=0: (x0 + (x * c - y * s) * k, y0 + (x * s + y * c) * k, z * k)
    tint = (lambda m: m) if dim is None else (lambda m: flat(dim))
    lamp = (lambda m: glow(m)) if dim is None else (lambda m: flat(np.array(dim) * 1.5))
    bob = 1.2 * math.sin(phase * 2)
    belly = 11 + bob
    for i, x in enumerate((-9, 0, 9)):
        for side in (-1, 1):
            a = phase + i * 2.1 + (0 if side > 0 else math.pi)
            if mood == 'run':
                foot = (x + 7 * math.cos(a), max(0, 4 * math.sin(a)))
            elif mood == 'leap':
                foot = (x - 9 + i * 5, belly - 13 - 2 * i)
            else:
                foot = (x + side * 6, belly + 13 + 2 * math.sin(phase + i))
            knee = ((x + foot[0]) / 2 + 2, belly + (5 if mood != 'dead' else 9))
            z = side * 9
            sc.line([P(x, belly, side * 5), P(knee[0], knee[1], z + side * 4), P(foot[0], foot[1], z + side * 3)], 2.3 * k, tint(shell(DARK if side < 0 else PALE, 3, 7)))
    for i, (x, r) in enumerate(((-13, 6.4), (-6, 8.6), (2, 9.2), (9, 7.6))):
        blob(sc, P(x, belly + 2 + i * .4), (r * k, (r * .82) * k, r * .9 * k), tint(shell(BODY if i % 2 else (118, 92, 150), 8 + i, 6)), turn + .1)
        sc.tube(P(x - 1, belly + r * .7), P(x - 6, belly + r * .7 + 7), 2.8 * k, tint(shell(PALE, 5, 5)), r2=.5, sides=8)
    # Cola arqueada con la bolsa de plasma.
    lift = 5 * math.sin(phase + 1)
    tail = [P(-16, belly + 2), P(-24, belly + 8 + lift * .3), P(-26, belly + 17 + lift * .6), P(-19, belly + 24 + lift)]
    sc.line(tail, 3 * k, tint(shell(DARK, 12, 5)))
    sc.ball(tail[-1], 4 * k, lamp(PINK))
    # Cabeza, ojos y mandíbulas.
    gape = {'run': 2 + 1.5 * math.sin(phase * 2), 'leap': 6, 'dead': 4}[mood]
    blob(sc, P(17, belly + 3), (7.6 * k, 6 * k, 6.6 * k), tint(shell((132, 104, 164), 14, 6)), turn)
    for z in (-3.4, 3.6):
        sc.ball(P(20.5, belly + 5, z + 2.4), 2.1 * k, lamp(CYAN))
    for q in (-1, 1):
        sc.tube(P(21, belly + 1.4, q * 3), P(28, belly + 1 + q * gape * .6, q), 2 * k, tint(shell(PALE, 16, 4)), r2=.5, sides=8)


def brood(job):
    row, col = job
    sc = Scene(76, 58, (38, 53), yaw=16, pitch=6, **{**VOID, 'warm': (1.16, 1.02, 1.3), 'cool': (.56, .5, .74)})
    u = col / 12
    if row == 0:
        larva(sc, (0, 0), 1.06, u * math.tau, 'run')
    elif row == 1:
        larva(sc, (0, 3), 1.06, u * 3, 'leap', .42 - u * .85)
    else:
        larva(sc, (0, 2 - 2 * u), 1.06, u * 5, 'dead' if col > 3 else 'leap', -.3 * min(1, u * 4) if col <= 3 else 0)
    im = sc.finish(70, ink=(9, 8, 18))
    if row == 2 and col > 3:
        im = im.transpose(Image.FLIP_TOP_BOTTOM)
        low = im.getbbox()
        out = Image.new('RGBA', im.size)
        out.alpha_composite(im.crop(low), (low[0], 53 - (low[3] - low[1])))
        im = out
    return im


def incubator(k):
    sc = Scene(110, 150, (52, 142), yaw=14, pitch=7, **VOID)
    live, broken = k < 4, k == 5
    for y, r, t, m in ((0, 40, 9, DARK), (9, 34, 9, BODY), (18, 37, 5, PALE)):
        sc.tube((0, y, 0), (0, y + t, 0), r, shell(m, 3 + y, 8), sides=20)
    for i in range(7):
        a = math.pi * (i + .5) / 7
        sc.box((37 * math.cos(a) - 2.6, 37 * math.cos(a) + 2.6), (10, 15), (35 * math.sin(a) - 1, 35 * math.sin(a) + 2), glow(CYAN if (i + k) % 3 else TEAL * 1.4) if not broken else flat(IRON))
    if not broken:
        # La cría duerme enroscada; el vidrio se pinta detrás, a los lados y en brillos sueltos.
        sc.tube((0, 23, -30), (0, 108, -30), 28, glow(rgb(24, 96, 104) * (.92 + .08 * math.sin(k * 1.57)) if live else rgb(74, 40, 92)), r2=26, sides=18)
        larva(sc, (3, 46 + 2.4 * math.sin(k / 4 * math.tau)), 1.05, k * .5, 'leap', -.5, dim=(16, 44, 58) if live else (46, 20, 58))
        for i in range(9):
            y = 28 + (i * 19 + k * 9) % 76
            sc.ball((-19 + (i * 13) % 39, y, 26), 1.3 + i % 3 * .5, glow(rgb(176, 255, 250) if live else rgb(255, 170, 240)))
        for x in (-25, -21, 23):
            sc.box((x - 1, x + 1), (28, 100), (27, 28), glow(rgb(122, 232, 236) if live else rgb(232, 130, 226)))
        if not live:
            pts = [(-14, 92, 29), (-4, 80, 29), (-9, 68, 29), (6, 56, 29), (0, 42, 29)]
            sc.line(pts, 1.2, glow(rgb(236, 255, 255)))
            for i, (x, y, z) in enumerate(pts[1:4]):
                sc.line([(x, y, z), (x + (13 if i % 2 else -12), y + 7, z)], 1, glow(rgb(236, 255, 255)))
    else:
        sc.tube((0, 23, -34), (0, 104, -34), 25, flat(rgb(20, 18, 34)), r2=23, sides=18)
        for i in range(11):
            a = math.tau * i / 11
            x, z = 27 * math.cos(a), 27 * math.sin(a)
            high = 12 + (i * 37) % 26
            sc.tube((x, 22, z), (x * .96, 22 + high, z * .96), 5.4, glow(rgb(70, 168, 178)), r2=.5, sides=4)
            sc.tube((x, 110, z), (x * .97, 110 - high * .7, z * .97), 5, glow(rgb(56, 140, 152)), r2=.5, sides=4)
        for i in range(6):
            sc.ball((-34 + i * 14, 1.5, 40), 3, glow(rgb(90, 214, 206)))
    # Tapa con garras y mangueras.
    for y, r, t, m in ((106, 35, 6, PALE), (112, 38, 10, BODY), (122, 26, 9, DARK)):
        sc.tube((0, y, 0), (0, y + t, 0), r, shell(m, 9 + y, 8), sides=20)
    for a in (.5, 1.57, 2.64):
        x, z = 34 * math.cos(a), 34 * math.sin(a)
        sc.tube((x, 116, z), (x * .94, 92, z * .98), 4.6, shell(PALE, 11, 6), r2=1, sides=8)
        sc.tube((x, 18, z), (x * .94, 40, z * .98), 4.6, shell(PALE, 12, 6), r2=1, sides=8)
    for s in (-1, 1):
        sc.line([(s * 14, 128, 6), (s * 24, 138, 4), (s * 38, 126, 2), (s * 42, 104, 0)], 3.6, flat(rgb(120, 64, 152)))
    return sc.finish(120, ink=(9, 8, 18))


JOBS = {
    'orbita': (orbit, [0], WORLD / 'orbita.webp', 1), 'costilla': (rib, [0, 1], WORLD / 'costilla.webp', 2),
    'agujas': (spire, [0, 1, 2], WORLD / 'agujas.webp', 3), 'pasarela': (walkway, [(100, 230), (155, 230), (127, 160)], HERE / 'pasarela-nave.webp', 3),
    'bateria': (battery, list(range(10)), HERE / 'bateria-nave.webp', 10), 'celda': (cell, list(range(4)), HERE / 'celda-plasma.webp', 4),
    'incubadora': (incubator, list(range(6)), HERE / 'incubadora.webp', 6),
    'cria': (brood, [(r, c) for r in range(3) for c in range(12)], HERE / 'cria-soberano.webp', 12)}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(8) as pool:
        running = [(name, pool.map_async(JOBS[name][0], JOBS[name][1], 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, path, cols = work.get(), JOBS[name][2], JOBS[name][3]
            w, h = cells[0].size
            page = Image.new('RGBA', (w * cols, h * math.ceil(len(cells) / cols)))
            for i, im in enumerate(cells):
                page.paste(im, (i % cols * w, i // cols * h))
            page.save(path, 'WEBP', lossless=True, quality=100, method=6)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (52, 46, 74, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'n-{name}.png')


if __name__ == '__main__':
    main()
