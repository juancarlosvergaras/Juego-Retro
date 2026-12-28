"""Mundo secreto de «La obra»: sótano, túnel en rampa, pozo, cueva de los capullos, guarida y chimenea.

    python assets/worlds/build-guarida.py [tunel] [cueva] [guarida]

  guarida-tunel.webp     x 0-2640      · y 250-1390
  guarida-cueva.webp     x 2640-4300   · y 800-2340
  guarida-reina.webp     x 4300-5370   · y 850-2340
  guarida-capullo-3.webp los obreros envueltos (con su casco) y el capullo ya abierto
  guarida-nidada-6.webp  la nidada: cerrada, latiendo y abierta
Las curvas del suelo y del techo se leen de nido.js, así que el dibujo pisa donde pisa el juego. La roca se apaga hacia
dentro hasta el negro del fondo; por eso las tres láminas no necesitan cubrir el mundo entero.
"""
import math
import re
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = Path(__file__).parent
SPRITES = HERE.parent / 'sprites'
sys.path.insert(0, str(SPRITES))
from modelo_pixel import Scene, masonry, paint, planks, flat, glow, rgb, noise, grain, blend  # noqa: E402

LOOK = dict(sun=(-.2, .82, .54), warm=(1.08, .98, .84), cool=(.56, .56, .7), rim=(.6, .56, .8))
RULES = (HERE.parent.parent / 'nido.js').read_text(encoding='utf-8')
line = lambda name: np.array(eval(re.search(r'const ' + name + r'=(\[\[.*?\]\]);', RULES).group(1)), float)
TUNNEL, CAVE, VAULT, DOME = map(line, ('TUNNEL', 'CAVE', 'VAULT', 'DOME'))
HIGH, LEFT, WIDTH, HEIGHT = 1742, 4300, 5370, 2340
WELL, SHAFT = (2640, 3160), (4960, 5290)
VENT_X = [850, 1235, 1880, 2330, 3200, 3560, 4010]
INK = np.array((8, 7, 12.))
TILES = {'tunel': (0, 250, 2640, 1390), 'cueva': (2640, 800, 4300, 2340), 'reina': (4300, 850, 5370, 2340)}
# Lámparas de obra: x, largo del cable. También las usa nido-renderer.js (LAMPS).
LAMPS = [tuple(v) for v in eval(re.search(r'LAMPS=(\[\[.*?\]\])', (HERE.parent.parent / 'nido-renderer.js').read_text(encoding='utf-8')).group(1))]


def floor_at(x):
    x = np.asarray(x, float)
    return np.where(x < WELL[0], np.interp(x, TUNNEL[:, 0], TUNNEL[:, 1]), np.interp(x, CAVE[:, 0], CAVE[:, 1]))


def ceil_at(x):
    x = np.asarray(x, float)
    y = np.where(x <= WELL[1], np.interp(x, VAULT[:, 0], VAULT[:, 1]), np.interp(x, DOME[:, 0], DOME[:, 1]))
    return np.where(x >= LEFT, HIGH, y)


def distance(mask, cap=170):
    """Distancia de cada píxel macizo al hueco más cercano, a media resolución."""
    m = mask[::2, ::2]
    big = float(cap)
    d = np.where(m, 0., big)
    for a in (0, 1):
        d = np.moveaxis(d, a, 0)
        for i in range(1, len(d)):
            d[i] = np.minimum(d[i], d[i - 1] + 1)
        for i in range(len(d) - 2, -1, -1):
            d[i] = np.minimum(d[i], d[i + 1] + 1)
        d = np.moveaxis(d, 0, a)
    return np.kron(d, np.ones((2, 2)))[:mask.shape[0], :mask.shape[1]] * 2


def relief(h, k=1.0):
    """Luz rasante sobre un relieve: arriba a la izquierda claro, abajo a la derecha oscuro."""
    gy, gx = np.gradient(h)
    return np.clip(1 - (gx * .7 + gy) * k, .45, 1.6)


def stones(x, y, size, seed):
    """Bloques irregulares: distancia al centro más cercano y al segundo, para las grietas."""
    gx, gy = x / size, y / size
    ix, iy = np.floor(gx), np.floor(gy)
    best, second, who = np.full(x.shape, 9.), np.full(x.shape, 9.), np.zeros(x.shape)
    from modelo_pixel import _hash
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy
            px, py = cx + .15 + .7 * _hash(cx, cy, seed), cy + .15 + .7 * _hash(cx, cy, seed + 1)
            d = np.hypot(gx - px, (gy - py) * 1.25)
            near = d < best
            second = np.where(near, best, np.minimum(second, d))
            who = np.where(near, _hash(cx, cy, seed + 2), who)
            best = np.where(near, d, best)
    return best, second, who


def rock(x, y, tone, warm, size, seed):
    warp = 9 * (noise(x / 37, y / 31, seed + 8) - .5)
    best, second, who = stones(x + warp, y + warp * .8, size, seed)
    crack = np.clip((second - best) * 5.5, 0, 1)
    bump = -best * size * .55 + 7 * grain(x / 15, y / 11, seed + 3) + 2.6 * noise(x / 3.2, y / 2.8, seed + 4)
    shade = relief(bump, .55) * (.42 + .58 * crack) * (.8 + .42 * who)
    layer = np.clip((noise(x / 150, y / 13 + noise(x / 60, y / 60, seed + 5) * 3, seed + 6) - .55) * 3, 0, 1)
    c = np.array(tone, float)[None, None] * (1 - layer[..., None]) + np.array(warm, float)[None, None] * layer[..., None]
    return c * shade[..., None]


def bricks(x, y, tone, warm, block, seed):
    mat = masonry(tone, warm, block, seed=seed)
    p = np.column_stack([x.ravel(), 3000 - y.ravel(), np.zeros(x.size)])
    n = np.zeros_like(p)
    n[:, 2] = 1
    return mat(p, n).reshape(*x.shape, 3) * (.86 + .3 * grain(x / 22, y / 16, seed + 5))[..., None]


def mixed(a, b, k):
    return a * (1 - k[..., None]) + b * k[..., None]


def web(d, rng, cx, cy, r, a0, a1, spokes, rings, tone, sag=.07):
    pts = []
    for i in range(spokes):
        a = a0 + (a1 - a0) * i / (spokes - 1) + rng.uniform(-.03, .03)
        long = r * (1 + .09 * math.sin(i * 1.7 + cx) + rng.uniform(-.02, .02))
        pts.append((a, long))
        d.line([(cx, cy), (cx + math.cos(a) * long, cy + math.sin(a) * long)], fill=tone, width=1)
    for k in range(1, rings + 1):
        q = (k / rings) ** 1.15
        for (a, l), (b, m) in zip(pts, pts[1:]):
            x0, y0, x1, y1 = cx + math.cos(a) * l * q, cy + math.sin(a) * l * q, cx + math.cos(b) * m * q, cy + math.sin(b) * m * q
            mx, my = (x0 + x1) / 2 + (cx - (x0 + x1) / 2) * sag, (y0 + y1) / 2 + (cy - (y0 + y1) / 2) * sag
            if rng.random() > .06:
                d.line([(x0, y0), (mx, my), (x1, y1)], fill=tone, width=1)


WOOD, OLD = planks((146, 104, 68), 7, axis=0, length=60, seed=4), planks((118, 86, 62), 6, axis=1, length=52, seed=9)
IRON, RUST = paint((112, 106, 116), 0, rust=.5, seed=4), paint((146, 84, 60), 34, rust=.7, seed=8)


def spike(sc, x, y, tall, r, up, seed):
    """Estalactita o estalagmita por anillos, con el perfil irregular."""
    rng = np.random.default_rng(seed)
    rows, bend = [], rng.uniform(-.12, .12)
    for u in np.linspace(0, 1, 10):
        q = r * (1 - u) ** 1.25 * (1 + .16 * math.sin(u * 17 + seed)) + .5
        cx, cy = x + bend * tall * u * u, y + (tall * u if up else -tall * u)
        rows.append([(cx + q * math.cos(a), cy, q * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 13)])

    def mat(p, n):
        c = rgb(124, 112, 118) * (.68 + .5 * grain(p[:, 0] / 4, p[:, 1] / 9, seed))[:, None]
        ring = np.mod(p[:, 1] + 3 * noise(p[:, 0] / 6, p[:, 1] / 9, seed + 2), 11) < 1.6
        return np.where(ring[:, None], c * .66, c)
    sc.grid(rows, mat)


def props(img, box):
    """Vigas, raíles, tuberías, puntales y roca suelta: cada pieza en su escena, para que pese poco."""
    x0, y0, x1, y1 = box

    def place(cx, cy, w, h, draw, yaw=0, pitch=7):
        """Escena pequeña con origen en el punto (cx, cy) del mundo."""
        if cx + w < x0 or cx - w > x1:
            return
        sc = Scene(2 * w, 2 * h, (w, h), yaw=yaw, pitch=pitch, **LOOK)
        draw(sc)
        art = sc.finish(80, ink=(14, 11, 18))
        img.alpha_composite(art.crop((max(0, x0 - (cx - w)), max(0, y0 - (cy - h)), 2 * w, 2 * h)), (max(0, cx - w - x0), max(0, cy - h - y0)))

    if x0 < WELL[0]:
        # Sótano: tuberías con abrazaderas y pilares de hormigón.
        def pipes(sc):
            sc.tube((-320, 172, 12), (320, 172, 12), 8, RUST, sides=16)
            sc.tube((-320, 150, 9), (320, 150, 9), 4.5, IRON, sides=12)
            for x in range(-300, 320, 88):
                sc.tube((x, 172, 12), (x + 9, 172, 12), 10.6, IRON, sides=16)
            for x in (-170, 120):
                sc.box((x, x + 30), (0, 200), (0, 16), paint((140, 134, 138), 0, rust=.25, seed=6))
                sc.box((x - 5, x + 35), (0, 14), (0, 21), IRON)
                sc.box((x - 5, x + 35), (186, 200), (0, 21), IRON)
        place(300, 620, 320, 230, pipes)
        # Trastero de la obra: caldera, cuadro eléctrico, bidones, palés, sacos y herramientas.
        def boiler(sc):
            sc.tube((0, 12, 0), (0, 92, 0), 25, paint((122, 96, 84), 0, rust=.8, seed=5), sides=28)
            sc.ball((0, 92, 0), 25, paint((122, 96, 84), 0, rust=.7, seed=6))
            for y in (20, 54, 88):
                sc.tube((0, y, 0), (0, y + 4, 0), 26.4, IRON, sides=28)
            sc.tube((0, 112, 0), (0, 160, 0), 6, RUST, sides=14)
            sc.box((-13, 13), (26, 48), (22, 28), IRON)
            for k in range(4):
                sc.box((-10, 10), (29 + k * 4.4, 31 + k * 4.4), (28, 29), glow(rgb(236, 136, 58)))
            sc.tube((14, 70, 20), (14, 70, 27), 5.5, flat(rgb(222, 214, 196)), sides=16)
            for x in (-16, 16):
                sc.box((x - 3, x + 3), (0, 14), (-6, 10), IRON)
        place(232, 620, 50, 180, boiler, yaw=14, pitch=9)

        def panel(sc):
            sc.box((-20, 20), (60, 112), (0, 9), paint((112, 122, 112), 0, rust=.5, seed=12))
            sc.box((-17, 17), (63, 109), (9, 11), paint((92, 104, 96), 0, rust=.4, seed=3))
            for k in range(6):
                sc.box((-12 + k % 3 * 9, -7 + k % 3 * 9), (90 - k // 3 * 15, 99 - k // 3 * 15), (11, 13), flat(rgb(34, 34, 40)))
            for x, tone in ((-11, (240, 92, 62)), (0, (248, 200, 92)), (11, (120, 220, 120))):
                sc.ball((x, 69, 12), 2, glow(rgb(*tone)))
            for x in (-12, 0, 12):
                sc.tube((x, 112, 4), (x, 146, 4), 2, IRON, sides=8)
        place(420, 620, 40, 160, panel)

        def junk(sc):
            for k, (x, y) in enumerate(((-52, 0), (-30, 0), (-41, 30))):
                tone = ((74, 104, 124), (150, 72, 56), (128, 118, 66))[k]
                sc.tube((x, y, 0), (x, y + 29, 0), 10.5, paint(tone, 0, rust=.75, seed=k), sides=20)
                for q in (1, 14, 26):
                    sc.tube((x, y + q, 0), (x, y + q + 2, 0), 11.4, IRON, sides=20)
            for k in range(3):
                sc.box((-6, 52), (k * 8, k * 8 + 3), (-10, 14), OLD)
                for x in (-4, 20, 45):
                    sc.box((x, x + 6), (k * 8 + 3, k * 8 + 8), (-10, 14), WOOD)
            for k, (x, y) in enumerate(((2, 24), (24, 24), (13, 33))):
                sc.box((x, x + 23), (y, y + 10), (-7, 12), flat(rgb(188, 176, 156), seed=k, rough=.5), taper=2)
        place(505, 620, 70, 90, junk, yaw=10, pitch=10)
        # Entibado del túnel: dos pies derechos, tabla de techo y cuñas, cada uno con su inclinación.
        for i, x in enumerate(list(range(700, 2600, 158))):
            lo, hi = int(floor_at(x)), int(ceil_at(x))
            tall, lean = lo - hi, float(floor_at(x + 40) - floor_at(x - 40)) / 80

            def frame(sc, tall=tall, lean=lean, i=i):
                kind = (0, 1, 2, 0, 3, 1)[i % 6]
                if kind == 2:
                    # Costilla de hierro: arco atornillado en vez de madera.
                    pts = [(math.cos(a) * 60, tall - 46 + math.sin(a) * 44) for a in np.linspace(0, math.pi, 15)]
                    for a, b in zip([(60, -60 * lean), *pts], [*pts, (-60, 60 * lean)]):
                        sc.quad((a[0] * .92, a[1], 14), (b[0] * .92, b[1], 14), (b[0], b[1] + 2, 14), (a[0], a[1] + 2, 14), IRON)
                        sc.quad((a[0] * .92, a[1], 14), (b[0] * .92, b[1], 14), (b[0] * .92, b[1], 4), (a[0] * .92, a[1], 4), RUST)
                    for a in np.linspace(.2, math.pi - .2, 7):
                        sc.ball((math.cos(a) * 57, tall - 46 + math.sin(a) * 43, 15), 2, flat(rgb(70, 62, 66)))
                    return
                for dx in ((-34, 24) if kind != 3 else (-34,)):
                    foot, top = -dx * lean, tall - dx * float(lean)
                    sc.box((dx, dx + 12), (foot - 8, top), (0, 13), WOOD)
                    sc.box((dx - 3, dx + 15), (foot - 8, foot + 7), (-1, 17), OLD)
                    for yy in (tall * .3, tall * .66):
                        sc.ball((dx + 6, yy, 14), 1.8, flat(rgb(60, 50, 50)))
                for n, (a, b) in enumerate(((-62, 62), (-50, 56))):
                    y = tall - 12 - n * 11
                    sc.quad((a, y - a * lean, 18 - n * 3), (b, y - b * lean, 18 - n * 3), (b, y + 12 - b * lean, 18 - n * 3), (a, y + 12 - a * lean, 18 - n * 3), OLD)
                    sc.quad((a, y + 12 - a * lean, 18 - n * 3), (b, y + 12 - b * lean, 18 - n * 3), (b, y + 14 - b * lean, 4), (a, y + 14 - a * lean, 4), OLD)
                if kind == 3:
                    # Pie partido: el tocón, el trozo caído y la tabla vencida.
                    sc.box((24, 36), (-24 * lean - 8, 34), (0, 13), WOOD, taper=3)
                    sc.quad((40, 6 - 40 * lean, 16), (92, 20 - 92 * lean, 16), (90, 32 - 90 * lean, 16), (38, 18 - 38 * lean, 16), WOOD)
                if kind == 1:
                    sc.tube((-28, tall * .42, 10), (30, tall * .72, 10), 3.6, WOOD, sides=8)
            place(x, lo, 100, tall + 60, frame)
        # Raíles viejos con sus traviesas, pegados a la pendiente.
        d = ImageDraw.Draw(img)
        for x in range(640, 2636, 26):
            y = float(floor_at(x)) - y0
            k = float(floor_at(x + 6) - floor_at(x - 6)) / 12
            d.polygon([(x - 8, y - 3 - 8 * k), (x + 8, y - 3 + 8 * k), (x + 8, y + 3 + 8 * k), (x - 8, y + 3 - 8 * k)], fill=(74, 52, 40, 255))
            d.line([(x - 8, y - 3 - 8 * k), (x + 8, y - 3 + 8 * k)], fill=(142, 104, 72, 255))
        track = [(x, float(floor_at(x)) - y0) for x in range(640, 2638, 4)]
        for dy, tone, wide in ((-7, (24, 20, 26, 255), 5), (-7, (112, 94, 92, 255), 3), (-8, (206, 184, 166, 255), 1)):
            d.line([(x, y + dy) for x, y in track], fill=tone, width=wide)

        # Vagoneta volcada en el primer rellano, con su carga de escombro.
        def cart(sc):
            sc.box((-30, 30), (16, 46), (-16, 16), paint((150, 92, 58), 15, rust=.8, seed=3), taper=-5)
            sc.box((-34, 34), (44, 49), (-20, 20), IRON)
            for x in (-20, 20):
                sc.tube((x, 8, 14), (x, 8, 19), 9, IRON, sides=20)
                sc.tube((x, 8, 19), (x, 8, 21), 3, flat(rgb(70, 62, 66)), sides=12)
            for i, (x, y, r) in enumerate(((-16, 50, 11), (2, 53, 13), (18, 50, 10), (-4, 60, 8))):
                sc.ball((x, y, 2), r, flat(rgb(120 - i * 6, 108, 108), seed=i, rough=.5))
        place(1070, 787, 60, 80, cart, yaw=16, pitch=12)
        place(1815, 997, 60, 80, cart, yaw=-14, pitch=12)
    if x0 <= WELL[0] <= x1 and x1 > WELL[0]:
        # Pozo: aros de ladrillo, escalera de servicio rota y la reja de la calle en lo alto.
        def rungs(sc):
            for z in (0, 26):
                sc.tube((z, 60, 10), (z, 860, 10), 2.6, IRON, sides=8)
            for y in range(80, 860, 17):
                if y % 5:
                    sc.tube((0, y, 11), (26, y, 11), 1.8, IRON, sides=8)
        place(2668, 2050, 40, 900, rungs)

        def grate(sc):
            sc.box((-74, 74), (-6, 8), (-16, 16), IRON)
            for x in range(-62, 66, 14):
                sc.box((x, x + 9), (-7, 9), (-14, 17), glow(rgb(150, 176, 214)))
        place(2900, 956, 90, 40, grate, pitch=-22)
    # Estalactitas y estalagmitas donde ya manda la roca.
    rng = np.random.default_rng(77 + x0)
    for x in range(max(x0, 2700), min(x1, 4290), 34):
        x += int(rng.integers(-10, 10))
        if x < WELL[1] + 24 or x > 4270:
            continue
        tall = int(rng.integers(14, 40) if rng.random() < .7 else rng.integers(44, 74))
        if rng.random() < .3:
            continue
        place(x, int(ceil_at(x)), 24, 80, lambda sc, t=tall, s=x: spike(sc, 0, 6, t, 5 + t * .13, False, s))
        if rng.random() < .34 and all(abs(x - v) > 60 for v in (3270, 3340, 3510, 3640, 3730, 3890, 4140)):
            place(x, int(floor_at(x)), 24, 60, lambda sc, t=tall * .5, s=x + 1: spike(sc, 0, -4, t, 5 + t * .2, True, s))
    if x0 == LEFT:
        # Guarida: pilares de los cimientos de la torre, con zuncho y armadura al aire.
        def pillar(sc):
            sc.box((-24, 24), (0, 462), (0, 26), masonry((148, 134, 134), (170, 134, 112), (48, 30), seed=9))
            for y in (0, 440):
                sc.box((-32, 32), (y, y + 22), (-2, 34), paint((138, 128, 132), 0, rust=.3, seed=7))
            for y in (150, 300):
                sc.box((-27, 27), (y, y + 9), (-1, 29), IRON)
        for x in (4326, 4640, 4926, 5346):
            place(x, 2200, 60, 500, pillar)

        def slab(sc):
            # Se corta en la chimenea: ese tramo es la losa que cae.
            for a, b in ((LEFT - 10, SHAFT[0]), (SHAFT[1], WIDTH + 10)):
                sc.box((a - 4830, b - 4830), (440, 462), (0, 30), paint((132, 122, 128), 60, rust=.35, seed=11))
        place(4830, 2200, 560, 500, slab)
        ledges = eval(re.search(r'const LEDGES=(\[\[.*?\]\]);', RULES).group(1))
        for lx, ly, lw in ledges:
            def shelf(sc, lw=lw, ly=ly):
                sc.box((-lw / 2, lw / 2), (-13, 0), (2, 30), planks((168, 120, 78), 8, axis=2, length=60, seed=5))
                sc.box((-lw / 2, lw / 2), (-18, -12), (24, 30), IRON)
                for k in (-lw / 2 + 12, lw / 2 - 12):
                    # El de debajo de la chimenea se apoya en el suelo; los otros cuelgan del techo.
                    if lx > SHAFT[0]:
                        sc.box((k - 4, k + 4), (ly - 2200, -12), (10, 20), WOOD)
                    else:
                        sc.line([(k, 0, 16), (k, ly - HIGH - 14, 16)], 2, IRON)
            place(lx + lw // 2, ly, 100, 380, shelf)


def lights(box):
    """Puntos de luz horneados: x, y, radio, color y fuerza."""
    out = []
    for x, cord in LAMPS:
        y = float(ceil_at(x)) + cord
        out += [(x, y + 40, 270, (255, 196, 118), .82), (x, y + 8, 80, (255, 226, 170), .42)]
    for i in range(12):
        out.append((2900, 990 + i * 92, 250, (150, 186, 236), .42 * (1 - i / 22)))
    for x in range(3300, 4300, 250):
        out.append((x, float(floor_at(x)) - 160, 260, (118, 132, 196), .3))
    for x in (4480, 4814, 5180):
        out.append((x, 1960, 420, (196, 150, 176), .5))
    out += [(30, 560, 190, (170, 196, 230), .9), (4814, 1800, 300, (150, 150, 200), .4)]
    for i in range(10):
        out.append((5125, 1000 + i * 82, 230, (156, 190, 238), .5))
    for x in (3340, 3640, 3890):
        out.append((x, float(floor_at(x)) - 24, 130, (255, 170, 84), .7))
    return [(x, y, r, np.array(c, float) / 255, k) for x, y, r, c, k in out if x + r > box[0] and x - r < box[2] and y + r > box[1] and y - r < box[3]]


def tile(name):
    x0, y0, x1, y1 = box = TILES[name]
    w, h = x1 - x0, y1 - y0
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(float)
    rows = xx[0]
    low, high = floor_at(rows)[None], ceil_at(rows)[None]
    rough = (noise(xx / 13, yy / 13, 5) - .5) * 9 + (noise(xx / 4, yy / 4, 6) - .5) * 3
    natural = np.clip((xx - 620) / 120, 0, 1) * (xx < LEFT)
    open_ = (yy < low) & (yy > high + rough * natural)
    if name == 'reina':
        # La chimenea: detrás del techo hasta que se viene abajo; el juego la tapa con la losa.
        open_ |= (xx > SHAFT[0]) & (xx < SHAFT[1]) & (yy > 1000) & (yy <= HIGH)
    solid = ~open_
    far = distance(open_)
    # Pared del fondo.
    brick = bricks(xx, yy, (128, 112, 114), (168, 118, 94), (26, 12), 14)
    earth = rock(xx, yy, (142, 118, 104), (170, 132, 98), 44, 21)
    cave = rock(xx, yy, (112, 106, 134), (146, 124, 134), 62, 33)
    if name == 'tunel':
        k = np.clip((xx - 560 + 60 * (noise(xx / 30, yy / 24, 2) - .5) * 2) / 90, 0, 1)
        back = mixed(brick, earth, k)
    elif name == 'cueva':
        ring = bricks(xx, yy, (124, 118, 132), (150, 124, 122), (34, 17), 18)
        k = np.clip((yy - 1560 + 130 * (noise(xx / 44, yy / 40, 3) - .5) * 2) / 160, 0, 1)
        k = np.maximum(k, np.clip((xx - WELL[1] + 10) / 20, 0, 1))
        back = mixed(ring, cave, k)
    else:
        ring = bricks(xx, yy, (122, 108, 122), (150, 114, 112), (40, 20), 31)
        broken = np.clip((noise(xx / 90, yy / 80, 12) - .56) * 9, 0, 1)
        back = mixed(ring, cave * .8, broken)
    # Sombra junto al techo, las paredes y el pie.
    inside = distance(solid, 90)
    back *= .8 * (.5 + .5 * np.clip(inside / 60, 0, 1))[..., None]
    damp = np.clip((noise(xx / 24, yy / 90, 8) - .6) * 4, 0, 1)
    back = back * (1 - .3 * damp[..., None]) + np.array((52, 76, 84)) * .3 * damp[..., None]
    # Luz.
    glowmap = np.zeros((h, w, 3))
    for lx, ly, r, c, k in lights(box):
        a0, a1, b0, b1 = max(0, int(lx - r - x0)), min(w, int(lx + r - x0)), max(0, int(ly - r - y0)), min(h, int(ly + r - y0))
        if a1 <= a0 or b1 <= b0:
            continue
        q = np.hypot(xx[b0:b1, a0:a1] - lx, yy[b0:b1, a0:a1] - ly) / r
        fall = np.floor(np.clip(1 - q, 0, 1) ** 1.5 * 14 + .5) / 14
        glowmap[b0:b1, a0:a1] += (k * fall)[..., None] * c
    base = np.array((.62, .6, .72)) if name != 'tunel' else np.array((.62, .58, .62))
    lit = base + glowmap * 1.05
    # Roca maciza: se ve en el borde y se pierde hacia dentro.
    mass = rock(xx, yy, (98, 82, 84), (124, 96, 82), 34, 51)
    fade = np.clip(1 - far / 150, 0, 1) ** 1.5
    mass = mass * (np.array((.7, .66, .74)) + glowmap * .55) * fade[..., None] + INK * (1 - fade[..., None])
    a = np.where(open_[..., None], back * lit, mass)
    # Bordes: canto claro donde se pisa, tinta en el techo y las paredes.
    edge = solid & (far <= 3)
    top = solid & (yy >= low) & (yy < low + 5)
    a = np.where(edge[..., None], a * .34, a)
    grit = noise(xx / 3, yy / 2, 9)
    lip = np.array((186, 160, 138)) * (.62 + .5 * grit)[..., None] * (base + glowmap * .8)
    a = np.where(top[..., None], np.where((yy < low + 2)[..., None], lip * 1.12, lip * .66), a)
    img = Image.fromarray(a.clip(0, 255).astype('uint8')).convert('RGBA')
    rng = np.random.default_rng(23 + x0)
    d = ImageDraw.Draw(img, 'RGBA')
    # Bocas por donde bajan las arañas: agujeros en la roca con el borde de seda.
    for vx in VENT_X:
        if x0 <= vx < x1:
            vy = float(ceil_at(vx)) - y0
            d.ellipse([vx - x0 - 40, vy - 20, vx - x0 + 40, vy + 11], fill=(9, 7, 13, 255))
            web(d, rng, vx - x0, vy - 4, 42, .12, 3.02, 9, 3, (206, 210, 222, 170))
    props(img, box)
    # Las telas solo se tejen en el hueco: ninguna se mete en la roca.
    silk = Image.new('RGBA', img.size)
    webs(ImageDraw.Draw(silk), rng, box)
    s = np.array(silk)
    s[..., 3] = np.where(open_, s[..., 3], 0)
    img.alpha_composite(Image.fromarray(s))
    d = ImageDraw.Draw(img, 'RGBA')
    # Cable de las lámparas, en catenaria de una a otra.
    chain = [(x, float(ceil_at(x)) + 8) for x, _ in LAMPS if x0 - 700 < x < x1 + 700]
    for (ax, ay), (bx, by) in zip(chain, chain[1:]):
        if ax < WELL[0] < bx or ax < LEFT < bx:
            continue
        pts = []
        for u in np.linspace(0, 1, 40):
            x = ax + (bx - ax) * u
            pts.append((x - x0, max(float(ceil_at(x)) + 10 + 15 * math.sin(math.pi * ((u * 4) % 1)), 0) - y0))
        d.line([(x, y + 1) for x, y in pts], fill=(12, 10, 16, 255), width=3)
        d.line(pts, fill=(88, 78, 84, 255), width=1)
    out = img.convert('RGB')
    path = HERE / ('guarida-' + name + '.webp')
    out.save(path, quality=88, method=5)
    return name, out.size, path.stat().st_size


def webs(d, rng, box):
    x0, y0, x1, y1 = box
    off = lambda x, y: (x - x0, y - y0)
    if x0 == 0:
        for x in range(150, 2600, 118):
            k = x / 2600
            if rng.random() < .3 + .6 * k:
                right = rng.random() < .5
                cx, cy = off(x, float(ceil_at(x)) + 3)
                web(d, rng, cx, cy, 30 + 62 * k * rng.uniform(.6, 1.1), .3 if right else 1.4, 1.7 if right else 2.8, 6, 5, (206, 210, 222, int(70 + 80 * k)))
    elif x0 == WELL[0]:
        for x, y, r, a, b in ((2644, 1010, 150, -.4, 1.4), (3156, 1240, 130, 1.9, 3.6), (2644, 1480, 120, -.9, .9), (3156, 1640, 150, 2.2, 4.0), (3168, 1800, 120, .1, 1.6), (4290, 2010, 110, 1.7, 3.0)):
            web(d, rng, *off(x, y), r, a, b, 8, 8, (208, 212, 224, 140))
        for x in (3400, 3620, 3850):
            web(d, rng, *off(x, float(ceil_at(x)) + 80), 74, 0, math.tau, 17, 8, (206, 210, 222, 110))
            for a in np.linspace(.3, math.tau + .3, 8)[:-1]:
                p, q = off(x + math.cos(a) * 70, float(ceil_at(x)) + 80 + math.sin(a) * 70), off(x + math.cos(a) * 150, float(ceil_at(x)) + 80 + math.sin(a) * 190)
                if a > math.pi:
                    d.line([p, q], fill=(190, 194, 208, 90), width=1)
    else:
        web(d, rng, *off(4814, 1862), 178, 0, math.tau, 25, 13, (212, 214, 226, 165), .05)
        for a in np.linspace(.2, math.tau + .2, 11)[:-1]:
            c, s = math.cos(a), math.sin(a)
            far = min(abs(470 / c) if abs(c) > .01 else 999, abs((110 if s < 0 else 336) / s) if abs(s) > .01 else 999)
            d.line([off(4814 + c * 170, 1862 + s * 170), off(4814 + c * far, 1862 + s * far)], fill=(196, 200, 214, 120), width=1)
        for x, y, r, a, b in ((4352, 1766, 190, 0, 1.5), (5322, 1766, 190, 1.7, 3.14), (4352, 2198, 110, -1.5, 0), (5322, 2198, 110, 3.14, 4.6)):
            web(d, rng, *off(x, y), r, a, b, 8, 9, (206, 210, 222, 140))


def cocoon(i):
    """0-1: obreros envueltos, con el casco a la vista; 2: la seda ya abierta."""
    w, h, tall = 46, 74, 58
    sc = Scene(w, h, (w / 2, h - 4), yaw=14, pitch=5, **LOOK)

    def silk(p, n):
        c = rgb(214, 210, 204) * (.7 + .5 * noise(p[:, 0] / 3 + p[:, 1] / 5, p[:, 1] / 2.6 - p[:, 0] / 4, 40 + i))[:, None]
        wrap = np.abs(np.mod(p[:, 1] * .9 + p[:, 0] * .55 + 4 * noise(p[:, 0] / 9, p[:, 1] / 9, i), 9) - 4.5)
        return np.where((wrap < .9)[:, None], c * .58, c)
    rows = []
    for u in np.linspace(0, 1 if i < 2 else .42, 15):
        r = tall * .235 * math.sin(math.pi * (.06 + .9 * u)) ** .62 * (1.0 - .16 * u)
        rip = 1 if i < 2 else 1 + .1 * u
        rows.append([(r * rip * math.cos(a), u * tall + (0 if i < 2 else 5 * math.sin(a * 5) * (u / .42) ** 3) + (22 if i == 2 else 0), r * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 25)])
    sc.grid(rows, silk)
    im = sc.finish(60, ink=(16, 13, 20))
    if i == 2:
        return im.transpose(Image.FLIP_TOP_BOTTOM)
    src = Image.open(SPRITES / 'trabajadores-descanso-huida-v3.png').convert('RGBA')
    cw, ch = src.width // 4, src.height // 4
    head = src.crop((0, ch * i, cw, ch * i + round(ch * .47)))
    head = head.crop(head.getbbox())
    k = tall * .47 / head.width
    a = np.array(head.resize((round(head.width * k), round(head.height * k)), Image.LANCZOS))
    a[..., 3] = np.where(a[..., 3] > 120, 255, 0)
    face = Image.fromarray(a)
    x, y = (w - face.width) // 2, round(h - 4 - tall * .97)
    base = im.copy()
    im.alpha_composite(face, (x, y))
    im.alpha_composite(base.crop((0, y + round(face.height * .9), w, h)), (0, y + round(face.height * .9)))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(i)
    for n in range(5):
        yy = y + round(face.height * (.62 + n * .09))
        d.line([(x + 2, yy), (x + face.width - 2, yy + rng.integers(-3, 4))], fill=(226, 222, 214, 255), width=1)
    return im


def clutch(i):
    """Nidada: huevos translúcidos apilados sobre seda; 0-4 laten cada vez más, 5 vacía."""
    sc = Scene(76, 56, (38, 46), yaw=10, pitch=14, **LOOK)
    rng = np.random.default_rng(5)
    beat = [0, .25, .5, .78, 1, 0][i]
    silk = flat(rgb(196, 192, 190), rough=.4)
    for k in range(9):
        a = k / 9 * math.tau
        sc.tube((math.cos(a) * 31, -3, math.sin(a) * 14), (math.cos(a) * 14, 7, math.sin(a) * 6), 2.6, silk, 1.4, sides=8)
    spots = [(-19, 7, 2, 9), (0, 7, 6, 10), (18, 7, 1, 9), (-9, 9, -7, 9), (10, 9, -7, 9), (-10, 20, 0, 8.5), (8, 21, 0, 8.5), (0, 31, -1, 7)]
    for k, (x, y, z, r) in enumerate(spots):
        if i == 5 and k in (1, 5, 6, 7):
            continue
        r *= 1 + .1 * beat * math.sin(k * 2.1 + i * 1.9)

        def egg(p, n, k=k):
            c = rgb(222, 178, 128) * (.72 + .5 * grain(p[:, 0] / 4, p[:, 1] / 4, k))[:, None]
            core = np.exp(-(((p[:, 0] - spots[k][0]) / 5.4) ** 2 + ((p[:, 1] - spots[k][1]) / 5.4) ** 2))
            return blend(c, rgb(255, 178, 82) * np.ones_like(c), core * (.35 + .5 * beat))
        sc.ball((x, y, z), r, egg if i < 5 else silk)
        # La cría se adivina dentro.
        if i < 5:
            sc.ball((x + 1, y - 1, z + r * .82), r * .3, flat(rgb(92, 48, 36)))
    if i == 5:
        for k in range(7):
            a = k / 7 * math.tau
            sc.quad((math.cos(a) * 9, 7, 6 + math.sin(a) * 5), (math.cos(a + .7) * 9, 7, 6 + math.sin(a + .7) * 5), (math.cos(a + .5) * 13, 15 + k % 3 * 3, 6 + math.sin(a + .5) * 7), (math.cos(a + .2) * 13, 14, 6 + math.sin(a + .2) * 7), silk)
    return sc.finish(64, ink=(16, 12, 18))


def ball(_=0):
    """La bola de seda: ovillo con cascos, huesos de la obra y herramientas atrapadas."""
    sc = Scene(104, 104, (52, 52), yaw=0, pitch=0, **LOOK)

    def yarn(p, n):
        u = np.arctan2(p[:, 2], p[:, 0]) * 14
        c = rgb(212, 208, 206) * (.72 + .46 * grain(p[:, 0] / 6, p[:, 1] / 6, 3))[:, None]
        for ang, seed in ((.5, 1), (-.7, 2), (1.3, 4)):
            t = p[:, 0] * math.cos(ang) + p[:, 1] * math.sin(ang) + 3 * noise(p[:, 0] / 11, p[:, 1] / 11, seed)
            c = np.where((np.mod(t, 10.5) < 1.4)[:, None], c * .62, c)
        return c
    rows = [[(44 * (1 + .03 * math.sin(5 * v + 3 * u)) * math.sin(u) * math.cos(v), 44 * math.cos(u), 44 * math.sin(u) * math.sin(v)) for v in np.linspace(0, math.tau, 37)] for u in np.linspace(0, math.pi, 25)]
    sc.grid(rows, yarn)
    sc.ball((-17, 16, 36), 11, flat(rgb(236, 176, 44)))
    sc.tube((-29, 14, 38), (-6, 10, 42), 2.2, flat(rgb(204, 140, 34)), sides=10)
    sc.tube((10, -22, 38), (30, -4, 34), 2.6, planks((156, 108, 66), 6), sides=8)
    sc.box((26, 37), (-6, 4), (28, 37), IRON)
    sc.tube((14, 26, 33), (30, 18, 30), 2, flat(rgb(222, 214, 192)), sides=8)
    sc.ball((14, 26, 33), 3, flat(rgb(226, 218, 196)))
    return sc.finish(80, ink=(16, 13, 20))


def grate(i):
    """Boca de ventilación del sótano: marco atornillado, lamas inclinadas, óxido y seda vieja.
    0 cerrada; 1-3 forcejeo desde dentro; 4 arrancada, colgando de una bisagra; 5 hueco abierto; 6 la rejilla suelta."""
    pale, dark = paint((158, 150, 146), 0, rust=.65, seed=6), paint((112, 106, 108), 0, rust=.7, seed=9)
    sc = Scene(104, 64, (52, 22), yaw=0, pitch=-26, **LOOK)
    if i != 6:
        sc.box((-41, 41), (-1, 20), (-17, 17), flat(rgb(17, 15, 23)))
        sc.quad((-36, -1.4, -13), (36, -1.4, -13), (36, -1.4, 13), (-36, -1.4, 13), glow(rgb(9, 8, 13)))
        for z0, z1 in ((-19, -13), (13, 19)):
            sc.box((-44, 44), (-5, 3), (z0, z1), pale)
        for x0, x1 in ((-44, -36), (36, 44)):
            sc.box((x0, x1), (-5, 3), (-19, 19), pale)
        for x in (-40, 0, 40):
            for z in (-16, 16):
                if x or i < 9:
                    sc.ball((x, -5.4, z), 1.7, flat(rgb(74, 66, 66)))
        for x in range(-34, 36, 9):
            sc.tube((x, 1, -13), (x + 2, 3, -13), 1.2, dark, sides=6)
    if i in (0, 1, 2, 3, 6):
        jolt = {0: 0, 1: 1.6, 2: 4.2, 3: 7.5, 6: 2}[i]
        for k, z in enumerate(np.linspace(-11, 11, 6)):
            bow = jolt * math.sin(math.pi * (k + 1) / 7)
            pts = np.linspace(-36, 36, 9)
            for a, b in zip(pts, pts[1:]):
                ya, yb = (-3.4 - bow * math.cos(v / 36 * math.pi / 2) ** 2 * (1 if (k + i) % 3 else .4) for v in (a, b))
                sc.quad((a, ya, z - 1.9), (b, yb, z - 1.9), (b, yb - 2.6, z + 1.9), (a, ya - 2.6, z + 1.9), dark)
        for x in (-13, 13):
            sc.box((x - 1.6, x + 1.6), (-6.4 - jolt * .7, -4.4 - jolt * .5), (-13, 13), pale)
    if i == 4:
        for k in range(6):
            sc.box((30, 35), (-10 - k * 9, -5 - k * 9), (-12, 12), dark)
        for z in (-12, 10):
            sc.box((31, 34), (-62, -4), (z, z + 3), pale)
    if i < 5:
        for x, y in ((-30, 9), (22, 13), (33, 7)):
            sc.line([(x, -5, 15), (x + 1.6, -5 - y, 15)], .5, glow(rgb(196, 198, 210)))
    return sc.finish(64, ink=(12, 10, 16))


def rung(i):
    """Repisa de madera del pozo (0) y viga de hierro de la chimenea (1), con sus ménsulas."""
    sc = Scene(200, 44, (100, 12), yaw=0, pitch=12, **LOOK)
    if i == 0:
        sc.box((-94, 94), (-11, 0), (0, 26), planks((172, 122, 78), 9, axis=2, length=66, seed=5))
        for x in (-70, 60):
            sc.box((x, x + 9), (-17, -10), (-2, 28), OLD)
            sc.tube((x + 4, -14, 16), (x + 22, -28, 0), 2.8, IRON, sides=8)
    else:
        sc.box((-68, 68), (-3, 0), (0, 24), paint((168, 94, 62), 30, rust=.6, seed=3))
        sc.box((-68, 68), (-10, -3), (8, 14), paint((132, 74, 54), 30, rust=.6, seed=5))
        sc.box((-68, 68), (-13, -10), (0, 24), paint((168, 94, 62), 30, rust=.6, seed=3))
    return sc.finish(48, ink=(14, 11, 18))


SHEETS = {'guarida-capullo-3': (cocoon, 3), 'guarida-nidada-6': (clutch, 6), 'guarida-bola': (ball, 1), 'guarida-rejilla-7': (grate, 7), 'guarida-repisa-2': (rung, 2)}


def sheet(name):
    make, n = SHEETS[name]
    cells = [make(i) for i in range(n)]
    page = Image.new('RGBA', (sum(c.width for c in cells), cells[0].height))
    for i, c in enumerate(cells):
        page.paste(c, (i * c.width, 0))
    page.save(SPRITES / (name + '.webp'), lossless=True, method=5)
    return name, page.size, (SPRITES / (name + '.webp')).stat().st_size


def main():
    wanted = sys.argv[1:]
    with Pool(6) as pool:
        jobs = [pool.apply_async(tile, (n,)) for n in TILES if not wanted or n in wanted] + [pool.apply_async(sheet, (n,)) for n in SHEETS if not wanted or 'piezas' in wanted]
        for j in jobs:
            print(*j.get())


if __name__ == '__main__':
    main()
