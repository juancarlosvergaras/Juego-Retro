"""Arañas del nivel secreto de «La obra».

    python assets/sprites/build-aranas.py [arana] [tejedora] [colgada] [reina]

  arana-obra-16.webp       16 celdas de 64 × 44  · 0-7 marcha · 8-9 agazapada · 10-12 salto · 13-15 muerte
  arana-tejedora-16.webp   igual, en 92 × 62
  arana-colgada-20.webp    20 celdas de 78 × 86 · 0-7 balanceo cabeza abajo · 8-11 abre las patas · 12-14 dispara ·
                           15-16 trepa · 17-19 muerte. Cuelga del punto (39, 8), donde nace su hilo.
  arana-reina-44.webp      44 celdas de 400 × 250 en 11 columnas; las 22 primeras, fase 1; las otras, fase 2 (sin dos patas y
                           con el abdomen abierto): 0-7 marcha · 8-9 alza las patas · 10-11 clava · 12-13 escupe · 14 encogida ·
                           15-16 en el aire · 17 aplastada al caer · 18-19 rugido · 20-21 derrotada
Todas miran a la derecha y apoyan las patas en la misma línea (`pie`, 8 px por encima del borde).
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, rgb, noise, grain, blend  # noqa: E402

HERE = Path(__file__).parent
LOOK = dict(sun=(-.35, .8, .5), warm=(1.12, .98, .86), cool=(.42, .4, .58), rim=(.7, .5, .9))


def hide(base, mark, seed, bands=0, split=0):
    """Piel con vello: motas, franjas claras y, en la fase 2, grietas por las que asoma el veneno."""
    base, mark = np.array(base, float), np.array(mark, float)

    def mat(p, n):
        u, v, w = p[:, 0], p[:, 1], p[:, 2]
        c = base * (.72 + .56 * grain(u / 4.2 + w / 5, v / 3.4, seed))[:, None]
        hair = noise(u / 1.3 + w, v / 6 + w / 3, seed + 4)
        c = c * (.8 + .42 * hair)[:, None]
        if bands:
            k = np.clip((np.sin(u / bands + np.sin(v / 7) * .8) - .55) * 3, 0, 1) * np.clip((n[:, 1] + .35) * 1.6, 0, 1)
            c = blend(c, mark * np.ones_like(c) * (.8 + .4 * hair)[:, None], k)
        if split:
            crack = np.abs(noise(u / 15, v / 13 + w / 21, seed + 9) - .5)
            k = np.clip((.055 - crack) * 30, 0, 1)
            c = blend(c, np.array((176, 255, 92.)) * np.ones_like(c) * 1.25, k)
        return c
    return mat


def limb(sc, points, radii, mat, joint):
    part = sc.new()
    for (a, b), (r0, r1) in zip(zip(points, points[1:]), zip(radii, radii[1:])):
        sc.tube(a, b, r0, mat, r1, sides=9, part=part)
    for p, r in zip(points[1:-1], radii[1:-1]):
        sc.ball(p, r * 1.25, joint, part=part)


def spider(sc, k, pose, look, legs_off=(), split=False):
    """k: tamaño. pose: dict con marcha, altura, cabeceo y patas delanteras."""
    skin, mark, joint = look['skin'], look['mark'], look['joint']
    lift, tilt = pose.get('lift', 0) * k, pose.get('tilt', 0)
    h = (pose.get('height', 24)) * k + lift
    ca, sa = math.cos(tilt), math.sin(tilt)
    at = lambda x, y, z: (x * k * ca - y * k * sa, h + x * k * sa + y * k * ca, z * k)
    body, back = hide(skin, mark, 3, 0), hide(skin, mark, 7, 5.2 * k, split)
    leg = hide(tuple(v * 1.16 for v in skin), mark, 11)
    knot = flat(rgb(*joint))
    phase = pose.get('gait', 0) * math.tau
    curl = pose.get('curl', 0)
    front = pose.get('front')
    # Cuatro pares: [cadera x, pie x, pie z, altura de rodilla]
    pairs = [(13, 54, 22, 19), (7, 33, 40, 25), (-3, -20, 42, 26), (-10, -54, 24, 23)]
    for side in (-1, 1):
        for i, (hx, fx, fz, knee) in enumerate(pairs):
            if (side, i) in legs_off:
                hip = at(hx, 2, side * 8)
                limb(sc, [hip, at(hx + (4 if fx > 0 else -4), 9, side * 14)], (3.4 * k, 2.6 * k), leg, knot)
                sc.ball(at(hx + (4 if fx > 0 else -4), 9.5, side * 14.5), 2.8 * k, glow(rgb(150, 236, 88)))
                continue
            if pose.get('hang') is not None:
                # Cabeza abajo: el cuerpo entero gira y las patas de atrás se cogen al hilo.
                q, wide = pose['hang'], pose.get('open', 0)
                bend = 3.2 * math.sin(math.tau * (q + i * .17 + side * .09))
                hip = at(hx, 1.5, side * 8)
                if i == 3:
                    foot, knee_at = at(-66 - side * 4, 4 + bend * .4, side * 2), at(-34, 14 + bend, side * 24)
                else:
                    reach = (fx * .82 + 12 * wide * (i == 0), 8 + 20 * wide - bend * .6 - 10 * (i == 1), side * (fz * .92 + 13 * wide + bend))
                    foot, knee_at = at(*reach), at(hx + (reach[0] - hx) * .5, 13 + 9 * wide + bend, side * (fz * .78 + 11 + 5 * wide))
                ankle = tuple(a + (b - a) * .6 for a, b in zip(knee_at, foot))
                limb(sc, [hip, knee_at, ankle, foot], (3.8 * k, 2.9 * k, 2.1 * k, .5 * k), leg, knot)
                continue
            t = phase + (0 if (i + (side > 0)) % 2 else math.pi)
            swing, up = math.sin(t) * 9 * pose.get('stride', 1), max(0, math.cos(t)) * 9 * pose.get('stride', 1)
            hip = at(hx, 1.5, side * 8)
            foot = ((fx + swing) * k * (1 - .55 * curl), max(0, up) * k + (lift * .55 if lift else 0) + curl * 16 * k, side * fz * k * (1 - .5 * curl))
            if lift and pose.get('spread'):
                foot = ((fx + 16 * (1 if fx > 0 else -1)) * k, lift * .35 + 4 * k, side * fz * 1.1 * k)
            if i == 0 and front:
                rise, reach = front
                foot = ((36 + reach) * k, rise * k, side * (15 - rise * .06) * k)
                knee_at = ((22 + reach * .42) * k, h + (22 + rise * .32) * k, side * 21 * k)
            else:
                m = .44
                knee_at = (hip[0] + (foot[0] - hip[0]) * m, max(hip[1], foot[1]) + knee * k * (1 - .5 * curl), hip[2] + (foot[2] - hip[2]) * m)
            ankle = (knee_at[0] + (foot[0] - knee_at[0]) * .62, knee_at[1] + (foot[1] - knee_at[1]) * .56, knee_at[2] + (foot[2] - knee_at[2]) * .72)
            limb(sc, [hip, knee_at, ankle, foot], (3.8 * k, 2.9 * k, 2.1 * k, .5 * k), leg, knot)
    # Abdomen, cintura y cabeza.
    swell = pose.get('swell', 1)
    part = sc.new()
    ab = at(-29, 8 + pose.get('abdomen', 0), 0)
    sphere(sc, ab, (21 * k * swell, 17.5 * k * swell, 17 * k * swell), back, tilt + .22, part)
    sc.tube(at(-14, 3, 0), at(-6, 2, 0), 4.6 * k, body, 6 * k, sides=12)
    sphere(sc, at(3, 2.5, 0), (13.5 * k, 9.6 * k, 11.5 * k), body, tilt, sc.new())
    sphere(sc, at(14, 1.5, 0), (7.8 * k, 7.4 * k, 9 * k), body, tilt, sc.new())
    if split:
        for a, b, r in ((-36, 21, 4), (-22, 24, 5), (-29, 14, 4.4), (-42, 12, 3.4)):
            sc.ball(at(a, b - 2 + pose.get('abdomen', 0), 11), r * k * .62, glow(rgb(186, 255, 110)))
    else:
        # Reloj de arena.
        red = glow(rgb(*look['hour']))
        for d in (-1, 1):
            sc.quad(at(-29 + d * 6, 12, 17.2), at(-29 + d * 6, 3, 17.2), at(-29, 7.2, 17.8), at(-29, 7.8, 17.8), red)
    # Quelíceros, colmillos y palpos.
    bite = pose.get('bite', 0)
    for s in (-1, 1):
        a, b = at(18, -2, s * 3.6), at(23 + 2 * bite, -9 + 3 * bite, s * (3.8 + 2.4 * bite))
        sc.tube(a, b, 3.4 * k, body, 2.5 * k, sides=10)
        sc.tube(b, at(20 + 5 * bite, -16 + 5 * bite, s * (2 + 3.2 * bite)), 1.7 * k, flat(rgb(226, 214, 186)), .3 * k, sides=8)
        limb(sc, [at(17, 0, s * 6), at(25, 4 + 3 * bite, s * 9), at(30, -5 + 4 * bite, s * 7)], (1.7 * k, 1.4 * k, .6 * k), leg, knot)
    eyes = glow(rgb(*look['eyes']))
    for y, z, r in ((6.2, 2.4, 2.1), (6.4, 6, 1.7), (2.4, 3.4, 2.7), (2.6, 7.4, 1.6)):
        for s in (-1, 1):
            sc.ball(at(20.4 - abs(z) * .36, y, s * z), r * k, eyes)


def sphere(sc, c, r, mat, tilt, part):
    ca, sa = math.cos(tilt), math.sin(tilt)
    rows = []
    for u in np.linspace(0, math.pi, 13):
        row = []
        for v in np.linspace(0, math.tau, 19):
            x, y, z = r[0] * math.cos(u), r[1] * math.sin(u) * math.cos(v), r[2] * math.sin(u) * math.sin(v)
            row.append((c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, c[2] + z))
        rows.append(row)
    sc.grid(rows, mat, part)


SMALL = [dict(gait=i / 8) for i in range(8)] + [dict(height=15, stride=0, tilt=-.06), dict(height=12, stride=0, tilt=.1, bite=.6),
         dict(height=20, lift=4, tilt=.2, stride=0, spread=1, bite=1), dict(height=20, lift=6, tilt=0, stride=0, spread=1, bite=1), dict(height=20, lift=3, tilt=-.2, stride=0, spread=1, bite=.7),
         dict(height=16, stride=0, curl=.35, tilt=.15), dict(height=11, stride=0, curl=.75, tilt=.05), dict(height=9, stride=0, curl=1.05)]
QUEEN = [dict(gait=i / 8, bite=.15) for i in range(8)] + [
    dict(stride=0, height=27, tilt=.13, front=(44, 2), bite=.5), dict(stride=0, height=30, tilt=.26, front=(58, 6), bite=.9),
    dict(stride=0, height=21, tilt=-.1, front=(0, 38), bite=1), dict(stride=0, height=22, tilt=-.06, front=(3, 32), bite=.5),
    dict(stride=0, height=22, tilt=-.12, abdomen=16, swell=1.1), dict(stride=0, height=23, tilt=-.2, abdomen=22, swell=.93, bite=.7),
    dict(stride=0, height=13, tilt=.05), dict(height=22, lift=5, tilt=.2, stride=0, spread=1, bite=1), dict(height=22, lift=3, tilt=-.14, stride=0, spread=1, bite=1),
    dict(stride=0, height=11, tilt=-.03, swell=1.06, bite=.7), dict(stride=0, height=30, tilt=.3, front=(56, -4), bite=1), dict(stride=0, height=31, tilt=.33, front=(64, 6), bite=1.2),
    dict(height=14, stride=0, curl=.45, tilt=.12), dict(height=8.5, stride=0, curl=.95)]
DOWN = -math.pi / 2
HANG = [dict(hang=i / 8, tilt=DOWN + .07 * math.sin(i / 8 * math.tau)) for i in range(8)] + [
    dict(hang=.1, open=o, tilt=DOWN + t, bite=b, abdomen=a) for o, t, b, a in ((.25, .06, .2, 2), (.55, .14, .5, 5), (.85, .2, .8, 8), (1, .24, 1, 10), (.9, -.05, 1.3, -3), (.6, -.12, .9, -5), (.3, -.04, .4, -1))] + [
    dict(hang=.3, open=-.25, tilt=DOWN - .05), dict(hang=.8, open=-.3, tilt=DOWN + .05)] + [
    dict(height=16, stride=0, curl=.35, tilt=-.9), dict(height=11, stride=0, curl=.75, tilt=-.3), dict(height=9, stride=0, curl=1.05)]
KINDS = {
    'arana': (SMALL, 64, 44, .46, dict(skin=(112, 76, 66), mark=(214, 150, 88), joint=(66, 44, 46), hour=(214, 62, 46), eyes=(255, 74, 52)), 8),
    'tejedora': (SMALL, 92, 62, .72, dict(skin=(122, 116, 118), mark=(226, 216, 196), joint=(78, 70, 80), hour=(232, 178, 76), eyes=(255, 196, 82)), 8),
    'colgada': (HANG, 78, 86, .66, dict(skin=(116, 94, 122), mark=(228, 198, 140), joint=(58, 44, 66), hour=(244, 178, 62), eyes=(255, 190, 84)), 10),
    'reina': (QUEEN, 420, 280, 2.9, dict(skin=(58, 40, 54), mark=(168, 58, 52), joint=(30, 20, 32), hour=(236, 58, 44), eyes=(255, 62, 46)), 11),
}
NAMES = {'arana': 'arana-obra-16', 'tejedora': 'arana-tejedora-16', 'colgada': 'arana-colgada-20', 'reina': 'arana-reina-44'}


def cell(job):
    kind, i, second = job
    poses, w, h, k, look, _ = KINDS[kind]
    # La colgada gira alrededor del centro de la celda; muerta, ya está en el suelo como las demás.
    air = 'hang' in poses[i]
    sc = Scene(w, h, (w * .5, h * .56 + 24.4 * k) if air else (w * .5, h - 8 - 11 * k * .35), yaw=look.get('yaw', 34), pitch=10, scale=1, **LOOK)
    spider(sc, k, poses[i], look, legs_off={(1, 1), (-1, 2)} if second else (), split=second)
    return sc.finish(96, ink=(12, 8, 16))


def main():
    wanted = sys.argv[1:] or list(KINDS)
    with Pool(8) as pool:
        for kind in wanted:
            poses, w, h, k, look, cols = KINDS[kind]
            jobs = [(kind, i, False) for i in range(len(poses))] + ([(kind, i, True) for i in range(len(poses))] if kind == 'reina' else [])
            cells = pool.map(cell, jobs)
            rows = math.ceil(len(cells) / cols)
            page = Image.new('RGBA', (w * cols, h * rows))
            for i, im in enumerate(cells):
                page.paste(im, (i % cols * w, i // cols * h))
            page.save(HERE / (NAMES[kind] + '.webp'), lossless=True, method=5)
            print(NAMES[kind], page.size, (HERE / (NAMES[kind] + '.webp')).stat().st_size)


if __name__ == '__main__':
    main()
