"""Lo que lanza y levanta la Viuda (nivel secreto de «La obra»).

    python assets/sprites/build-viuda-ataques.py

  viuda-seda-8.webp     8 × 40 × 40   madeja de seda girando, con hebras sueltas
  viuda-veneno-8.webp   8 × 40 × 40   gota de veneno espesa que se deforma
  viuda-charco-8.webp   8 × 84 × 34, dos filas: tela estrellada en el suelo (se despliega y tiembla) y veneno que burbujea
  viuda-onda-8.webp     8 × 84 × 64   losa que revienta: sube, se quiebra y cae
  viuda-golpe-6.webp    6 × 120 × 84  esquirlas y polvo del aguijonazo
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, rgb, noise, grain, blend, masonry  # noqa: E402

HERE = Path(__file__).parent
LOOK = dict(yaw=0, pitch=0, sun=(-.45, .7, .55), warm=(1.08, 1.0, .92), cool=(.5, .5, .66), rim=(.7, .7, .9))
INK = (14, 11, 20)


def turn(i, n=8):
    a = i / n * math.tau
    return lambda x, y, z: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)


def silk(i):
    sc, at = Scene(40, 40, (20, 20), **LOOK), turn(i)
    a0 = i / 8 * math.tau

    def yarn(p, n):
        x = p[:, 0] * math.cos(-a0) - p[:, 1] * math.sin(-a0)
        y = p[:, 0] * math.sin(-a0) + p[:, 1] * math.cos(-a0)
        c = rgb(226, 226, 236) * (.7 + .5 * grain(x / 3, y / 3, 4))[:, None]
        for ang, s in ((.4, 1), (1.7, 2), (-.8, 3)):
            t = x * math.cos(ang) + y * math.sin(ang) + 2 * noise(x / 5, y / 5, s)
            c = np.where((np.mod(t, 4.6) < .95)[:, None], c * .6, c)
        return c
    rows = [[(9.6 * (1 + .1 * math.sin(4 * v + a0)) * math.sin(u) * math.cos(v), 9.6 * (1 + .08 * math.sin(3 * u + a0)) * math.cos(u), 9.6 * math.sin(u) * math.sin(v)) for v in np.linspace(0, math.tau, 25)] for u in np.linspace(0, math.pi, 15)]
    sc.grid(rows, yarn)
    thread = flat(rgb(206, 208, 224), rough=.3)
    for k in range(7):
        b = k / 7 * math.tau + .3 * (k % 2)
        wave = math.sin(a0 * 2 + k * 1.7) * 2.6
        pts = [at(8.6 * math.cos(b), 8.6 * math.sin(b), 2), at(12.5 * math.cos(b + .22), 12.5 * math.sin(b + .22) + wave * .4, 1), at((15 + k % 3) * math.cos(b + .5), (15 + k % 3) * math.sin(b + .5) + wave, 0)]
        sc.tube(pts[0], pts[1], .95, thread, .7, sides=6)
        sc.tube(pts[1], pts[2], .7, thread, .35, sides=6)
    return sc.finish(48, ink=INK)


def slime(shade=1.0):
    def mat(p, n):
        c = rgb(112, 190, 52) * (.74 + .4 * grain(p[:, 0] / 4, p[:, 1] / 4, 8))[:, None] * shade
        core = np.clip(n[:, 2] - .35, 0, 1) * (.5 + .5 * noise(p[:, 0] / 3, p[:, 1] / 3, 5))
        return blend(c, rgb(214, 255, 120) * np.ones_like(c), core * .7)
    return mat


def venom(i):
    sc = Scene(40, 40, (20, 20), **LOOK)
    t = i / 8 * math.tau
    sx, sy = 1 + .16 * math.sin(t), 1 - .16 * math.sin(t)
    rows = [[(9 * sx * (1 + .12 * math.sin(3 * v + t)) * math.sin(u) * math.cos(v), 9 * sy * (1 + .1 * math.sin(2 * u + t)) * math.cos(u), 9 * math.sin(u) * math.sin(v)) for v in np.linspace(0, math.tau, 25)] for u in np.linspace(0, math.pi, 15)]
    sc.grid(rows, slime())
    for k in range(5):
        u = (i / 8 + k / 5) % 1
        b = k * 2.4 + 1
        sc.ball((math.cos(b) * (9 + 7 * u), math.sin(b) * (9 + 7 * u), 3), 2.7 * (1 - u) + .7, slime(.94))
    for x, y, r in ((-3, 3.4, 1.9), (2.6, -1, 1.3), (3.4, 4.4, 1)):
        sc.ball((x * sx, y * sy, 8.4), r, flat(rgb(236, 255, 176)))
    return sc.finish(48, ink=(16, 30, 12))


def splat(i):
    """Tela estrellada: gruesa en el centro, anclada con goterones en las puntas."""
    k = min(1, .45 + i * .2)
    big = Image.new('RGBA', (84 * 4, 34 * 4))
    d = ImageDraw.Draw(big)
    rng = np.random.default_rng(12)
    cx, cy, ends = 42 * 4, 25 * 4, []
    for a in np.linspace(math.pi * 1.02, math.pi * 1.98, 9):
        far = rng.uniform(.78, 1.04)
        ends.append((cx + math.cos(a) * 156 * far * k, cy + math.sin(a) * 74 * far * k + 4 * math.sin(i * 1.6 + a * 5)))
    ends = [(cx - 160 * k, cy + 14), *ends, (cx + 160 * k, cy + 14)]
    for w, tone in ((17, (*INK, 255)), (7, (182, 186, 208, 255)), (3, (250, 250, 255, 255))):
        for x, y in ends:
            d.line([(cx, cy), (x, y)], fill=tone, width=w)
        for q in (.42, .74):
            ring = [(cx + (x - cx) * q, cy + (y - cy) * q) for x, y in ends]
            for (ax, ay), (bx, by) in zip(ring, ring[1:]):
                d.line([(ax, ay), ((ax + bx) / 2 * .95 + cx * .05, (ay + by) / 2 * .93 + cy * .07), (bx, by)], fill=tone, width=max(2, w - 3), joint='curve')
        for n, (x, y) in enumerate(ends):
            r = (5 + n % 3 * 2) + w / 2.4
            d.ellipse([x - r, y - r * .8, x + r, y + r * .8], fill=tone)
        r = 17 + w / 2
        d.ellipse([cx - r * 1.8, cy - r, cx + r * 1.8, cy + r * .9], fill=tone if w > 3 else (222, 224, 240, 255))
    return snap(big)


def snap(big):
    a = np.array(big.resize((big.width // 4, big.height // 4), Image.BOX))
    a[..., 3] = np.where(a[..., 3] > 96, 255, 0)
    return Image.fromarray(a)


def puddle(i):
    sc = Scene(84, 34, (42, 24), **{**LOOK, 'pitch': 24})
    t = i / 8 * math.tau
    rows = []
    for r in np.linspace(0, 1, 8):
        rows.append([(37 * r * (1 + .09 * math.sin(5 * v + 1) + .02 * math.sin(3 * v + t)) * math.cos(v), 3.4 * (1 - r ** 3) + .5 * math.sin(r * 9 - t), 15 * r * (1 + .08 * math.sin(4 * v)) * math.sin(v)) for v in np.linspace(0, math.tau, 37)])
    sc.grid(rows, slime(.92))
    for k in range(6):
        u = (i / 8 + k * .37) % 1
        b, q = k * 2.4, .3 + .55 * ((k * 7) % 5) / 5
        x, z = 34 * q * math.cos(b), 13 * q * math.sin(b)
        if u < .72:
            sc.ball((x, 2.6 + 1.6 * u, z), 1 + 3.6 * u, slime(1.12))
        else:
            for s in (-1, 1):
                sc.ball((x + s * (3 + 9 * (u - .72)), 5 + 14 * (u - .72), z), 1, slime(1.2))
    return sc.finish(48, ink=(16, 30, 12))


def crest(i):
    sc = Scene(84, 64, (42, 54), **{**LOOK, 'yaw': 12, 'pitch': 16})
    u = i / 7
    rise = math.sin(math.pi * min(1, u * 1.12)) ** .8
    rng = np.random.default_rng(4)
    stone = masonry((152, 138, 134), (170, 138, 112), (17, 12), seed=7)
    for k in range(6):
        x, w = -31 + k * 12.4, 6.4
        lift = max(0, rise - .16 * abs(k - 2.4 - u)) * (27 + 9 * rng.random())
        lean = (rng.random() - .5) * .9 * rise + .28 * (k - 2.5) * rise * .3
        c, s = math.cos(lean), math.sin(lean)
        q = lambda a, b, z: (x + a * c - b * s, lift - 12 + a * s + b * c, z)
        top = 14 + rng.uniform(-2, 3)
        for A, B, C, D in (((-w, -40, 9), (w, -40, 9), (w, top, 9), (-w, top, 9)), ((-w, top, 9), (w, top, 9), (w, top, -7), (-w, top, -7)), ((w, -40, 9), (w, -40, -7), (w, top, -7), (w, top, 9))):
            sc.quad(q(*A), q(*B), q(*C), q(*D), stone)
    for k in range(13):
        v = (u * 1.05 + rng.random() * .25) % 1.3
        x, h = rng.uniform(-34, 34) * (1 + v * .3), 46 * v - 52 * v * v + 6
        if h > 0 and u > .06:
            sc.ball((x, h, 10), rng.uniform(1.2, 2.8), flat(rgb(140, 124, 118)))
    for k in range(9):
        sc.ball((-34 + k * 8.5, 1 + 5 * rise * rng.random(), 12), 2 + 4 * rise * rng.random(), flat(rgb(176, 160, 146), rough=.5))
    im = sc.finish(56, ink=INK)
    a = np.array(im)
    a[56:, :, 3] = 0
    return Image.fromarray(a)


def burst(i):
    sc = Scene(120, 84, (60, 72), **{**LOOK, 'pitch': 10})
    u = (i + .6) / 6
    rng = np.random.default_rng(31)
    for k in range(18):
        a, v, r = rng.uniform(.25, math.pi - .25), rng.uniform(36, 72), rng.uniform(1.5, 4.6)
        x, y = math.cos(a) * v * u * 1.05, math.sin(a) * v * u * 1.5 - 58 * u * u
        if y > -2:
            q = r * (1 - .35 * u)
            t = k + u * 7
            c, s = math.cos(t) * q, math.sin(t) * q
            sc.quad((x - c, y - s, 5), (x + s, y - c, 5), (x + c, y + s, 5), (x - s, y + c, 5), masonry((158, 142, 136), (176, 144, 118), (30, 30), seed=k))
    # Polvo: bocanadas sueltas de tamaños distintos que se separan y se deshacen.
    for k in range(34):
        a, far, born = rng.uniform(.05, math.pi - .05), rng.uniform(.25, 1), rng.uniform(.0, .22)
        v = (u - born) / .8
        size = rng.uniform(2.2, 7.6) * math.sin(math.pi * min(1, max(0, v))) ** .7
        if size > 1:
            sc.ball((math.cos(a) * 46 * far * (.35 + .8 * v), 1 + math.sin(a) * 26 * far * v, rng.uniform(-4, 4)), size, flat(rgb(*(np.array((188, 172, 158)) * rng.uniform(.78, 1.08))), seed=k, rough=.5))
    return sc.finish(48, ink=INK)


SHEETS = {'viuda-seda-8': [(silk, 8)], 'viuda-veneno-8': [(venom, 8)], 'viuda-charco-8': [(splat, 8), (puddle, 8)], 'viuda-onda-8': [(crest, 8)], 'viuda-golpe-6': [(burst, 6)]}


def main():
    with Pool(8) as pool:
        for name, rows in SHEETS.items():
            cells = [pool.map(f, range(n)) for f, n in rows]
            w, h = cells[0][0].size
            page = Image.new('RGBA', (w * len(cells[0]), h * len(cells)))
            for r, row in enumerate(cells):
                for i, im in enumerate(row):
                    page.paste(im, (i * w, r * h))
            page.save(HERE / (name + '.webp'), lossless=True, method=5)
            print(name, page.size, (HERE / (name + '.webp')).stat().st_size)


if __name__ == '__main__':
    main()
