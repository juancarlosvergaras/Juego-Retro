"""Texturas pintadas de La Velada: 4 columnas de 512, todas se repiten sin costura.

    python assets/modelos/build-texturas.py

Son grises cálidos con las juntas en tinta: el color lo pone cada pieza del escenario.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE, N = Path(__file__).parent, 512
yy, xx = np.mgrid[0:N, 0:N].astype(float)


def noise(period, seed, stretch=(1, 1)):
    """Ruido suave que se cierra sobre sí mismo."""
    a, b = max(1, int(period * stretch[0])), max(1, int(period * stretch[1]))
    g = np.random.default_rng(seed).random((b, a))
    u, v = xx / N * a, yy / N * b
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - i, v - j
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    at = lambda p, q: g[q % b, p % a]
    return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv


def fbm(period, seed, stretch=(1, 1), octaves=4):
    return sum(noise(period * 2 ** k, seed + k, stretch) * .5 ** k for k in range(octaves)) / sum(.5 ** k for k in range(octaves))


def out(v, tone=(1, 1, 1)):
    v = np.asarray(v, float)
    if v.ndim == 2:
        v = v[..., None] * np.array(tone)
    return (v.clip(0, 1) * 255).astype('uint8')


def brush():
    a, b = fbm(5, 3, (1, 3)), fbm(30, 9, (3, 1))
    step = np.round(a * 5) / 5
    return out(np.stack([.35 + .5 * (.6 * step + .4 * a), .3 + .7 * b, .5 + .5 * fbm(12, 5)], -1))


def drawn(scale=2):
    im = Image.new('L', (N * scale, N * scale), 0)
    return im, ImageDraw.Draw(im)


def soft(im):
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255


def wrap_lines(d, pts, w, s=2):
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            d.line([((x + ox) * s, (y + oy) * s) for x, y in pts], fill=255, width=int(w * s), joint='curve')


def bricks(rows, cols, seed, wobble=2.2, gap=5, shift=.5, chips=.5):
    """Sillares o ladrillos: cada uno con su tono, luz arriba y sombra abajo, y juntas de tinta irregulares."""
    rng = np.random.default_rng(seed)
    w, h = N / cols, N / rows
    dx, dy = (fbm(9, seed) - .5) * wobble * 4, (fbm(9, seed + 5) - .5) * wobble * 4
    r = np.floor((yy + dy) / h).astype(int)
    x = xx + dx + (r % 2) * shift * w
    c = np.floor(x / w).astype(int)
    u, v = x - c * w, yy + dy - r * h
    tone = rng.random((rows, cols + 1))[r % rows, c % cols]
    edge = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))
    face = .62 + .24 * tone + .12 * (fbm(24, seed + 2) - .5) + .08 * (np.round(fbm(7, seed + 3) * 4) / 4 - .5)
    face += .12 * np.clip(1 - (v - gap) / 7, 0, 1) - .14 * np.clip(1 - (h - v - gap) / 9, 0, 1)
    crack = np.abs(fbm(6, seed + 11) - .5) < .006 * chips * (tone > .55)
    face = np.where(crack, face * .5, face)
    ink = np.clip((edge - gap * (.35 + .5 * fbm(20, seed + 8))) / 1.6, 0, 1)
    return face * ink + .13 * (1 - ink)


def plaster():
    f = .74 + .16 * (np.round(fbm(4, 21) * 5) / 5 - .5) + .12 * (fbm(22, 22) - .5)
    im, d = drawn()
    rng = np.random.default_rng(8)
    for _ in range(9):
        p, a, pts = rng.random(2) * N, rng.random() * 6.3, []
        for _ in range(int(6 + rng.random() * 9)):
            pts.append(tuple(p))
            a += rng.normal() * .6
            p = p + np.array([np.cos(a), np.sin(a)]) * (10 + rng.random() * 14)
        wrap_lines(d, pts, 1.6)
    f = f * (1 - .55 * soft(im))
    hole = fbm(4, 40) > .69
    b = bricks(10, 5, 6)
    edge = np.abs(fbm(4, 40) - .69) < .008
    return out(np.where(edge, .2, np.where(hole, b * .8, f)))


def planks(vertical=True, n=6, seed=4):
    a, b = (xx, yy) if vertical else (yy, xx)
    w = N / n
    i = np.floor(a / w).astype(int)
    u = a - i * w
    rng = np.random.default_rng(seed)
    tone, off = rng.random(n)[i % n], (rng.random(n) * N)[i % n]
    g = fbm(5, seed, (6, 1) if vertical else (1, 6), 3)
    rings = .5 + .5 * np.sin(g * 34 + tone * 20)
    f = .6 + .22 * tone + .16 * (np.round(rings * 3) / 3 - .5) + .1 * (fbm(30, seed + 4, (3, 1) if vertical else (1, 3)) - .5)
    end = np.abs((b + off) % N)
    f += .1 * np.clip(1 - (u - 3) / 6, 0, 1) - .12 * np.clip(1 - (w - u - 3) / 7, 0, 1)
    ink = np.clip((np.minimum(u, w - u) - 2.4) / 1.5, 0, 1) * np.clip((np.minimum(end, N - end) - 2.4) / 1.5, 0, 1)
    nail = np.hypot(u - w / 2, np.minimum(np.abs(end - 14), np.abs(end - N + 14))) < 3.2
    return out(np.where(nail, .16, f * ink + .12 * (1 - ink)))


def tiles():
    rows, cols = 7, 8
    w, h = N / cols, N / rows
    best = np.full((N, N), .14)
    for r in range(-1, rows + 2):
        for c in range(-1, cols + 2):
            cx, y0 = (c + (r % 2) * .5 + .5) * w, r * h
            u, v = (xx - cx) / (w * .5), yy - y0
            low = h * 1.28 - (np.abs(u) ** 2.4) * h * .3
            on = (np.abs(u) < .97) & (v > 0) & (v < low)
            tone = np.random.default_rng((r % rows) * 31 + (c % cols) * 7).random()
            f = .56 + .26 * tone + .2 * (1 - np.abs(u) ** 1.7) - .2 * np.clip(1 - v / 16, 0, 1) + .1 * (fbm(22, 3) - .5)
            f = np.where((low - v < 5) | (np.abs(u) > .9), .14, np.where(low - v < 11, f * 1.25, f))
            best = np.where(on, f, best)
    return out(best)


def cobbles(n=78, seed=5, gap=3.4):
    rng = np.random.default_rng(seed)
    pts = []
    side = int(np.sqrt(n))
    for i in range(side):
        for j in range(side):
            pts.append(((i + .5 + rng.uniform(-.3, .3)) * N / side, (j + .5 * (i % 2) + .5 + rng.uniform(-.26, .26)) * N / side))
    d1, d2, idx = np.full((N, N), 1e9), np.full((N, N), 1e9), np.zeros((N, N), int)
    for k, (px, py) in enumerate(pts):
        dx, dy = np.abs(xx - px % N), np.abs(yy - py % N)
        d = np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy) * 1.08)
        near = d < d1
        d2 = np.where(near, d1, np.minimum(d2, d))
        idx = np.where(near, k, idx)
        d1 = np.where(near, d, d1)
    edge = d2 - d1
    tone = rng.random(len(pts))[idx]
    f = .5 + .3 * tone + .18 * np.clip(edge / 26, 0, 1) + .1 * (fbm(26, seed + 1) - .5)
    ink = np.clip((edge - gap) / 2.4, 0, 1)
    return out(f * ink + .13 * (1 - ink))


def soil():
    f = .5 + .3 * (np.round(fbm(6, 61) * 5) / 5 - .5) + .3 * (fbm(28, 62) - .5)
    im, d = drawn()
    rng = np.random.default_rng(3)
    for _ in range(420):
        x, y, a = rng.random() * N, rng.random() * N, rng.normal() * .5
        ln = 8 + rng.random() * 16
        wrap_lines(d, [(x, y), (x + np.sin(a) * ln * .4, y - ln * .6), (x + np.sin(a) * ln, y - ln)], 1.8)
    s = soft(im)
    return out(f * (1 - s) + s * (.8 * np.roll(f, 9, 0) + .3))


def grille():
    u, v = (xx % 16) - 8, ((yy + (np.floor(xx / 16) % 2) * 8) % 16) - 8
    r = np.hypot(u, v)
    return out(np.where(r < 4.6, .16, .62 + .25 * np.clip((-u - v) / 12, 0, 1)) * (.85 + .3 * fbm(5, 71)))


def bark():
    g = fbm(7, 81, (3, 1))
    ridge = np.abs(np.sin(g * 26 + xx / N * 2 * np.pi * 7))
    return out(np.where(ridge < .2, .16, .4 + .42 * ridge + .16 * (fbm(24, 83) - .5)))


def rock():
    a, b = fbm(3, 91, (1, 2)), fbm(7, 92, (1, 2))
    step = np.round(a * 6) / 6
    lines = np.abs(a * 6 - np.floor(a * 6) - .5) > .465
    f = .42 + .5 * step + .2 * (b - .5) + .1 * (fbm(30, 93) - .5)
    return out(np.where(lines, .2, f))


def metal():
    f = .6 + .12 * (np.round(fbm(5, 101) * 4) / 4 - .5) + .1 * (fbm(40, 102, (1, 6)) - .5)
    u, v = xx % 128, yy % 128
    edge = np.minimum(np.minimum(u, 128 - u), np.minimum(v, 128 - v))
    f += .2 * np.clip(1 - np.abs(v - 6) / 4, 0, 1)
    rivet = np.hypot(np.minimum(u, 128 - u) - 15, np.minimum(v, 128 - v) - 15)
    f = np.where(rivet < 5, .86 - .06 * rivet, np.where(rivet < 7, .2, f))
    return out(f * np.clip((edge - 1.6) / 1.4, 0, 1) + .14 * (1 - np.clip((edge - 1.6) / 1.4, 0, 1)))


def floor():
    u, v = xx % 128, yy % 128
    edge = np.minimum(np.minimum(u, 128 - u), np.minimum(v, 128 - v))
    tone = np.random.default_rng(12).random((4, 4))[(yy // 128).astype(int), (xx // 128).astype(int)]
    f = .58 + .3 * tone + .14 * np.clip((u - v) / 128, -.5, .5) + .08 * (fbm(18, 5) - .5)
    ink = np.clip((edge - 3) / 1.8, 0, 1)
    return out(f * ink + .1 * (1 - ink))


def window():
    glow = 1 - np.hypot(xx - 256, yy - 300) / 520
    f = np.stack([.92 + .1 * glow, .56 + .34 * glow, .2 + .32 * glow], -1)
    shade = np.where((xx < 86) | (xx > 426), .62, 1) * (1 - .3 * np.clip((yy - 380) / 130, 0, 1))
    f = f * shade[..., None]
    bars = (np.abs(xx - 256) < 15) | (np.abs(yy - 180) < 12) | (np.abs(yy - 350) < 12) | (xx < 22) | (xx > 490) | (yy < 22) | (yy > 490)
    return out(np.where(bars[..., None], np.array([.2, .1, .12]), f))


def hawaii():
    """Camisa de playa: hojas anchas y flores de cinco pétalos sobre violeta."""
    s = 2
    base = np.array([92, 52, 156]) * (.82 + .3 * np.round(fbm(5, 7) * 4)[..., None] / 4)
    im = Image.fromarray(base.clip(0, 255).astype('uint8')).resize((N * s, N * s), Image.BICUBIC)
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(14)

    def spots(n, gap):
        pts = []
        for _ in range(4000):
            p = rng.random(2) * N
            if all(np.hypot(*(np.minimum(np.abs(p - q), N - np.abs(p - q)))) > gap for q in pts):
                pts.append(p)
            if len(pts) == n:
                break
        return pts

    def stamp(fn):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                fn(ox, oy)
    for k, (px, py) in enumerate(spots(17, 92)):
        a, col = rng.random() * 6.3, [(58, 34, 112), (128, 82, 190), (70, 108, 172)][k % 3]

        def leaf(ox, oy):
            for i in range(-3, 4):
                b = a + i * .36
                ln = (74 - abs(i) * 9)
                c0 = np.array([px + ox, py + oy])
                tip = c0 + np.array([np.cos(b), np.sin(b)]) * ln
                m = c0 + np.array([np.cos(b), np.sin(b)]) * ln * .5
                n = np.array([-np.sin(b), np.cos(b)]) * 9
                d.polygon([tuple(v * s) for v in (c0, m + n, tip, m - n)], fill=col)
        stamp(leaf)
    for k, (px, py) in enumerate(spots(12, 118)):
        size, a = 38 + rng.random() * 14, rng.random() * 6.3
        main, dark, light = [((255, 104, 138), (206, 58, 112), (255, 168, 176)), ((255, 138, 112), (214, 78, 84), (255, 196, 160)), ((238, 92, 188), (176, 48, 140), (255, 160, 222))][k % 3]

        def flower(ox, oy):
            c0 = np.array([px + ox, py + oy])
            for grow, tone in ((1.12, (44, 22, 78)), (1, main)):
                for i in range(5):
                    b = a + i * 2 * np.pi / 5
                    u, n = np.array([np.cos(b), np.sin(b)]), np.array([-np.sin(b), np.cos(b)])
                    pts = [c0 + (u * x + n * y) * size * grow for x, y in ((.05, 0), (.42, .3), (.8, .36), (1.0, .16), (.93, 0), (1.0, -.16), (.8, -.36), (.42, -.3))]
                    d.polygon([tuple(v * s) for v in pts], fill=tone)
            for i in range(5):
                b = a + i * 2 * np.pi / 5
                u, n = np.array([np.cos(b), np.sin(b)]), np.array([-np.sin(b), np.cos(b)])
                d.polygon([tuple((c0 + (u * x + n * y) * size) * s) for x, y in ((.1, .02), (.55, .2), (.86, .2), (.62, .06))], fill=light)
                d.line([tuple((c0 + u * size * .1) * s), tuple((c0 + u * size * .72) * s)], fill=dark, width=5)
            r = size * .17
            d.ellipse([*((c0 - r) * s), *((c0 + r) * s)], fill=(255, 226, 130), outline=(150, 70, 60), width=4)
        stamp(flower)
    return np.asarray(im.resize((N, N), Image.LANCZOS))


ORDER = [brush, hawaii, lambda: out(bricks(12, 6, 2)), plaster, lambda: planks(True), tiles, cobbles, lambda: out(bricks(6, 4, 9, 3, 6, .5, 1.6)), soil, grille, bark, rock, metal, floor, window, lambda: planks(False, 5, 9)]
if __name__ == '__main__':
    page = Image.new('RGB', (N * 4, N * 4))
    for i, fn in enumerate(ORDER):
        a = fn()
        page.paste(Image.fromarray(a if a.ndim == 3 else np.repeat(a[..., None], 3, -1)), (i % 4 * N, i // 4 * N))
    page.save(HERE / 'velada-texturas.webp', quality=88, method=5)
    print((HERE / 'velada-texturas.webp').stat().st_size // 1024, 'KB')
