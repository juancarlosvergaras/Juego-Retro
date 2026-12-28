"""Saco grande de munición del nivel secreto: petate de lona abierto, cargadores asomando, una canana de latón que
cuelga por delante y cartuchos sueltos. Ocho cuadros: un destello recorre el latón. Uso: python build-saco.py"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from modelo_pixel import Scene, paint, flat, rgb, grain, noise, blend  # noqa: E402

W, H, N = 92, 72, 8
LOOK = dict(sun=(-.42, .66, .6), warm=(1.16, 1.0, .82), cool=(.5, .5, .62), rim=(1.0, .66, .42))
IRON = paint((92, 92, 100), 0, rust=.25, seed=4)


def canvas(tone):
    def mat(p, n):
        c = np.array(tone, float) * (.78 + .42 * grain(p[:, 0] / 6, p[:, 1] / 5, 3))[:, None]
        fold = np.sin(p[:, 0] / 3.1 + 2.4 * np.sin(p[:, 1] / 6))
        c = c * (1 + .13 * fold)[:, None]
        c = np.where((np.mod(p[:, 0] + p[:, 1], 2) < .7)[:, None], c * .95, c)
        dirt = np.clip((noise(p[:, 0] / 8, p[:, 1] / 5, 9) - .62) * 4, 0, .6) * (p[:, 1] < 12)
        return blend(c, rgb(84, 62, 44) * np.ones_like(c), dirt)
    return mat


def brass(shine):
    def mat(p, n):
        c = rgb(196, 144, 58) * (.82 + .3 * grain(p[:, 0] / 2, p[:, 1] / 2, 5))[:, None]
        k = np.clip(1 - np.abs(p[:, 0] - shine) / 5, 0, 1)
        return blend(c, rgb(255, 244, 200) * np.ones_like(c), k * .8)
    return mat


def cartridge(sc, x, y, z, a, long, shine):
    c, s = math.cos(a), math.sin(a)
    sc.tube((x, y, z), (x + c * long * .68, y + s * long * .68, z), 1.7, brass(shine), sides=10)
    sc.tube((x + c * long * .68, y + s * long * .68, z), (x + c * long, y + s * long, z), 1.6, flat(rgb(176, 88, 52), rough=.3), .3, sides=10)


def sack(sc, shine):
    lona, clara = canvas((104, 110, 72)), canvas((128, 132, 88))
    # Cuerpo del petate: panzudo, hundido en el medio y aplastado contra el suelo.
    rows = []
    for u in np.linspace(-1, 1, 25):
        r = 17 * (1 - abs(u) ** 3.4 * .42) * (1 - .1 * math.exp(-(u * 3) ** 2)) + .7 * math.sin(u * 19)
        rows.append([(u * 33, max(0, 14 + r * .94 * math.sin(v)) + (.6 * math.sin(u * 13 + v * 2)), r * 1.05 * math.cos(v)) for v in np.linspace(0, math.tau, 25)])
    sc.grid(rows, lona)
    for s in (-1, 1):
        sc.ring((s * 32, 14, 0), (1, 0, 0), 10, 2.2, clara, steps=20, sides=8)
        for k in range(5):                                                         # correas con su hebilla
            pass
    for x in (-19, 19):
        sc.grid([[(x + d, 14 + 17.6 * math.sin(v), 18.2 * math.cos(v)) for v in np.linspace(-.7, math.pi + .3, 19)] for d in (-2.6, 2.6)], flat(rgb(92, 62, 40), rough=.5))
        sc.box((x - 3.4, x + 3.4), (15, 21), (17.6, 20), IRON)
        sc.box((x - 1.7, x + 1.7), (16.6, 19.4), (19.8, 20.6), flat(rgb(40, 30, 26)))
    # Boca abierta, con el borde vuelto, y lo que asoma.
    sc.grid([[(x * (1 + .1 * q), 28 + 5 * q + 1.2 * math.sin(x / 2.4 + q), 9 * math.cos(math.pi * (x + 15) / 30 - math.pi / 2) * (1.15 if q else 1)) for x in np.linspace(-15, 15, 17)] for q in (0, .5, 1)], clara)
    for x, h, lean in ((-9, 15, -.12), (-1, 18, .05), (8, 14, .16)):               # cargadores
        pts = [(x + lean * h * t, 26 + h * t) for t in (0, 1)]
        sc.tube((pts[0][0], pts[0][1], 2), (pts[1][0], pts[1][1], 2), 3.4, IRON, 3.4, sides=8)
        sc.tube((pts[1][0], pts[1][1] - 1, 2), (pts[1][0], pts[1][1] + 1, 2), 3.9, flat(rgb(60, 62, 70), rough=.4), sides=8)
        cartridge(sc, pts[1][0] - 3, pts[1][1] + 2.4, 3, .06, 7, shine)
    # Canana: cruza la panza en curva y cae hasta el suelo.
    for i in range(17):
        t = i / 16; x = -27 + 56 * t; y = 25 - 17 * math.sin(math.pi * t) * .9 - 5 * t; z = 17.6 + 2.4 * math.sin(math.pi * t)
        sc.tube((x, y - 5, z), (x, y + 3, z), 1.55, brass(shine), sides=10)
        sc.tube((x, y + 3, z), (x, y + 6.4, z), 1.45, flat(rgb(176, 88, 52), rough=.3), .3, sides=10)
        sc.box((x - 1.8, x + 1.8), (y - 2.6, y - .8), (z + .9, z + 2), IRON)
    for x, a in ((-38, .1), (-33, -.2), (37, 2.9), (32, .3)):
        cartridge(sc, x, 1.8, 14, a, 8, shine)


out = Image.new('RGBA', (W * N, H))
for f in range(N):
    sc = Scene(W, H, (W // 2, H - 9), yaw=-8, pitch=12, **LOOK); sack(sc, -40 + f * 13); out.alpha_composite(sc.finish(80, ink=(15, 12, 18)), (f * W, 0))
out.save(os.path.join(HERE, 'saco-municion-8.webp'), lossless=True, method=6); print(out.size)
