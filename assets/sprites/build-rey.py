"""Piezas de los ataques del rey del mausoleo y sus dos tiras sin corona.

    python assets/sprites/build-rey.py

  rey-ataques-v1.webp            espada suelta, corona girando (12 cuadros), losa del suelo y tres matas de huesos
  rey-zombi-marcha-calvo-v1.png  la marcha del Rey Putrefacto mientras su corona vuela
  rey-zombi-garras-calvo-v1.png  el zarpazo con el que la lanza y la recoge
La espada y la corona salen de los propios cuadros del rey: son exactamente las que lleva puestas.
"""
import json
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, masonry, flat, rgb, noise, grain  # noqa: E402
INK = (14, 12, 16)


def outline(a, ink=INK):
    on = a[..., 3] > 120
    ring = np.zeros_like(on)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        ring |= np.roll(on, (dy, dx), (0, 1))
    ring &= ~on
    a[ring] = (*ink, 255)
    return a


def sword():
    """Hoja recta de la primera pose, con el puño y el pomo que allí tapan las manos."""
    src = np.array(Image.open(HERE / 'rey-piedra-v2.png').convert('RGBA'))
    out = np.zeros((130, 50, 4), 'uint8')
    ox, oy = 104, 152
    for y in range(174, 281):
        for x in range(106, 153):
            inside = 122 <= x <= 137 and y >= 182 and (y < 268 or abs(x - 129.5) < (280 - y) * .72)
            guard = 174 <= y <= 184 and 107 <= x <= 151
            if guard:
                c = src[y, x, :3].astype(int)
                guard = c.sum() > 150 and c[0] >= c[2] + 12
            if inside or guard:
                out[y - oy, x - ox] = (*src[y, x, :3], 255)
    for y in range(4, 24):
        for x in range(21, 30):
            r = abs(x - 25.2)
            if y < 11 and math.hypot(x - 25.2, y - 7.5) < 4:
                k = 1.2 - .13 * (x - 21) - .05 * (y - 4)
                out[y, x] = (*(np.array((206, 168, 84)) * k).clip(0, 255).astype(int), 255)
            elif y >= 11 and r < 2.9:
                k = (1.15 - .16 * (x - 22)) * (.72 if y % 3 == 0 else 1)
                out[y, x] = (*(np.array((122, 88, 58)) * k).clip(0, 255).astype(int), 255)
    return Image.fromarray(outline(out))


def gold(a):
    r, g, b = (a[..., i].astype(int) for i in range(3))
    return (a[..., 3] > 150) & (r > g + 6) & (g > b + 14) & (r > 62)


def crown_box(a, x0, x1):
    """Caja de la corona dentro de una pose: lo dorado que queda en lo más alto de la silueta."""
    on = a[:, x0:x1, 3] > 150
    top = np.nonzero(on.any(1))[0][0]
    g = gold(a[:, x0:x1])
    best = top
    for t in range(top, top + 110):
        if g[t].sum() >= 24:
            best = t
            break
    band = g[best:best + 46]
    cols = np.nonzero(g[best:best + 24].sum(0) > 2)[0]
    runs = np.split(cols, np.flatnonzero(np.diff(cols) > 13) + 1)
    cols = max(runs, key=len)
    # La corona es un bloque seguido de columnas; las hombreras doradas quedan más abajo.
    rows = np.nonzero(band.sum(1) >= 12)[0]
    last = rows[0]
    for r in rows:
        if r - last > 4:
            break
        last = r
    return x0 + cols[0], x0 + cols[-1], best, best + last


def crown_art():
    a = np.array(Image.open(HERE / 'rey-zombi-marcha-v4.png').convert('RGBA'))
    crop = a[176:240, 238:326].copy()
    keep = crop[..., 3] > 120
    yy, xx = np.mgrid[0:crop.shape[0], 0:crop.shape[1]]
    keep &= yy <= 49
    keep &= ~((yy > 44) & ((xx < 7) | (xx > 82)))
    crop[~keep] = 0
    ys, xs = np.nonzero(crop[..., 3])
    crop = crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray(crop)


def crown(k, art, count=12):
    """Giro sobre su eje: se estrecha, enseña el interior oscuro y vuelve."""
    a = 2 * math.pi * k / count
    w = max(.22, abs(math.cos(a)))
    im = art.resize((max(6, round(art.width * w)), art.height), Image.NEAREST)
    if math.cos(a) < 0:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    px = np.array(im).astype(float)
    x = np.linspace(-1, 1, px.shape[1])[None]
    px[..., :3] *= (.78 + .5 * np.clip(1 - np.abs(x - math.sin(a) * .8) * 1.5, 0, 1))[..., None]
    cell = Image.new('RGBA', (84, 60))
    cell.alpha_composite(Image.fromarray(px.clip(0, 255).astype('uint8')), ((84 - im.width) // 2, 2))
    return cell


def bald(name, out, pivots, shift):
    a = np.array(Image.open(HERE / name).convert('RGBA'))
    spans = [(p + shift - 62, p + shift + 64) for p in pivots]
    boxes = []
    for s, e in spans:
        x0, x1, t, b = crown_box(a, s, e)
        boxes.append((x0, x1, t, b))
        w, mid = x1 - x0 + 1, (x0 + x1) / 2
        brim = b + 1
        skin = a[brim + 1:brim + 8, x0:x1 + 1].copy()
        a[t - 8:brim, x0 - 1:x1 + 4] = 0
        side = a[t - 8:brim, x0 - 8:x0 - 1]
        side[gold(side)] = 0
        h = round(w * .36)
        dome = np.zeros((h + 1, w, 4), 'uint8')
        for y in range(h + 1):
            for x in range(w):
                u, v = (x - (w - 1) / 2) / (w / 2 - 2), (h - y) / h
                if u * u * .96 + v * v > 1:
                    continue
                c = skin[(y * 3 + x) % 7, x, :3].astype(float)
                if skin[(y * 3 + x) % 7, x, 3] < 150 or c.sum() < 120:
                    c = np.array((116, 122, 78.))
                light = .78 + .55 * v + .22 * u
                mottled = .8 + .4 * noise(np.array([x / 5.]), np.array([y / 4.]), 9)[0]
                bone = np.array((176, 168, 132.)) * light * mottled
                k = .35 + .5 * np.clip((u + .25) * 1.2, 0, 1)
                c = (c * light * mottled) * (1 - k) + bone * k
                # Una grieta larga que baja del cráneo, piel podrida a manchas y pelo pegado en la nuca.
                rift = .12 + .09 * math.sin(y * .9) + .05 * math.sin(y * 2.3)
                if abs(u - rift) < .035:
                    c *= .42
                elif noise(np.array([x / 7. + 3]), np.array([y / 6.]), 21)[0] > .66:
                    c = c * .55 + np.array((70, 92, 44.)) * .45 * light
                if u < -.38 - .2 * v + .16 * noise(np.array([x / 3.]), np.array([y / 9.]), 5)[0]:
                    c = np.array((66, 88, 42.)) * (.5 + .6 * noise(np.array([x / 1.6]), np.array([y / 6.]), 12)[0] + .3 * v)
                dome[y, x] = (*c.clip(0, 255).astype(int), 255)
        big = np.zeros((h + 5, w + 4, 4), 'uint8')
        big[2:h + 3, 2:w + 2] = dome
        big = outline(big)[:-2]
        spot = a[brim - h - 1:brim - h - 1 + big.shape[0], x0 - 2:x0 - 2 + big.shape[1]]
        m = big[..., 3] > 0
        spot[m] = big[m]
    Image.fromarray(a).save(HERE / out, optimize=True)
    return boxes


def slab():
    """Losa de sillares arrancada del suelo: canto roto, musgo y tierra colgando."""
    sc = Scene(92, 126, (44, 121), yaw=26, pitch=9, scale=.74, sun=(-.45, .62, .6), warm=(1.1, .98, .82), cool=(.5, .52, .62), rim=(.9, .74, .5))
    stone = masonry((124, 122, 104), (140, 128, 98), (26, 18), moss=.9, seed=31)
    rng = np.random.default_rng(4)
    tops = [138, 150, 146, 152, 141]
    for i, h in enumerate(tops):
        x = -42 + i * 17
        sc.box((x, x + 17.3), (0, h), (-13, 13), stone)
        sc.box((x + 3, x + 13), (h - 1, h + 3 + 5 * rng.random()), (-9, 8), stone)
    band = flat(rgb(150, 146, 118), rough=.35, seed=8)
    for y in (22, 112):
        sc.box((-44, 45), (y, y + 8), (12, 17), band)
    sc.ring((1, 68, 14), (0, 0, 1), 25, 4, band, steps=22, sides=8)
    for q in range(4):
        t = q * math.pi / 2
        sc.box((1 + math.cos(t) * 13 - 6, 1 + math.cos(t) * 13 + 6), (68 + math.sin(t) * 13 - 6, 68 + math.sin(t) * 13 + 6), (12, 17), band)
    for i in range(26):
        x = -46 + 94 * rng.random()
        sc.ball((x, 1 + 7 * rng.random(), 4 + 16 * rng.random()), 3 + 5 * rng.random(), flat(rgb(92, 82, 64), rough=.5, seed=i))
    return sc.finish(120, ink=(15, 13, 18))


def bones(seed):
    """Colmillos y costillas de los enterrados: curvos, con nudillos, rotos en la punta y manchados de tierra."""
    sc = Scene(92, 108, (46, 101), yaw=10, pitch=8, scale=.62, sun=(-.45, .62, .6), warm=(1.14, 1.02, .84), cool=(.42, .4, .46), rim=(1.0, .82, .56))
    rng = np.random.default_rng(seed)

    def bone(i, top):
        def mat(p, n):
            v = np.clip(p[:, 1] / top, 0, 1)[:, None]
            c = rgb(222, 206, 166) * (.55 + .5 * grain(p[:, 0] / 5 + i, p[:, 1] / 19, 5 + i))[:, None] + 18
            c = c * (.38 + .62 * np.clip(v * 2.4, 0, 1)) + (1 - np.clip(v * 2.4, 0, 1)) * rgb(38, 20, 12)
            return np.where(noise(p[:, 0] / 3, p[:, 1] / 7, 60 + i)[:, None] > .8, c * .62, c)
        return mat
    plan = [(-30, 1, 104, 9), (27, -1, 122, 10), (-52, 1, 62, 7), (50, -1, 70, 7), (-4, .35, 84, 8), (8, -.6, 52, 6)]
    for i, (x, bend, h, r) in enumerate(plan):
        h *= .88 + .24 * rng.random()
        sweep = bend * h * (.34 + .16 * rng.random())
        pts = [(x - sweep * .42 * math.sin(math.pi * k / 9) + sweep * (k / 9) ** 2, h * math.sin(k / 9 * 1.45) / math.sin(1.45), 12 * math.sin(i * 2.3)) for k in range(10)]
        mat = bone(i, h)
        for k in range(9):
            w = lambda q: r * (1 - (q / 9) ** 1.7) + .7
            sc.tube(pts[k], pts[k + 1], w(k), mat, w(k + 1), sides=12, part=i + 3)
        for k in (2, 5):
            sc.ball(pts[k], r * (1 - (k / 9) ** 1.7) + 1.5, mat, part=i + 3)
    for i in range(30):
        x, w = -62 + 124 * rng.random(), 5 + 9 * rng.random()
        z = 6 + 16 * rng.random()
        tone = [(104, 96, 82), (78, 72, 64), (128, 118, 98)][i % 3]
        sc.box((x, x + w), (-3, 2 + 9 * rng.random()), (z, z + 5), flat(rgb(*tone), rough=.45, seed=i))
    return sc.finish(110, ink=(15, 13, 16))


if __name__ == '__main__':
    page, rects = Image.new('RGBA', (1024, 256)), {}

    def put(name, im, x, y):
        page.alpha_composite(im, (x, y))
        rects[name] = [x, y, im.width, im.height]
    put('sword', sword(), 0, 0)
    put('slab', slab(), 52, 0)
    for i in range(3):
        put('bones%d' % i, bones(11 + i * 5), 148 + i * 94, 0)
    art = crown_art()
    for i in range(12):
        put('crown%d' % i, crown(i, art), i * 85, 134)
    page.crop((0, 0, 1024, 196)).save(HERE / 'rey-ataques-v1.webp', lossless=True, method=6)
    print(json.dumps(rects))
    print(bald('rey-zombi-marcha-v4.png', 'rey-zombi-marcha-calvo-v1.png', [250, 606, 958, 1310, 1662, 2035], 28))
    print(bald('rey-zombi-garras-v4.png', 'rey-zombi-garras-calvo-v1.png', [224, 558, 913, 1280, 1680, 2050], 8))
