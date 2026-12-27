"""Lancha de la base: lancha-base-2.webp, 2 celdas de 300 × 130 mirando a la derecha.

    python assets/sprites/build-lancha.py

La celda 0 es lo que queda detrás de quien la lleva (parabrisas, consola y motores); la 1, el casco, que va por delante.
La cubierta está 46 px por encima del borde inferior y el puesto de mando, en x=128. La línea de agua, a 14 px del borde.
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, paint, flat, glow, rgb, stripes  # noqa: E402
LOOK = dict(sun=(-.35, .8, .5), warm=(1.14, .98, .8), cool=(.42, .47, .62), rim=(.85, .6, .42))
OLIVE, DARK, STEEL = paint((94, 108, 78), 30, rust=.22, seed=4), paint((52, 58, 56), 0, seed=6), paint((126, 130, 142), 0, rust=.2)


def scene():
    return Scene(300, 130, (0, 116), yaw=0, pitch=8, scale=1, **LOOK)


def back():
    sc = scene()
    for z in (-18, -4):
        sc.box((10, 40), (26, 58), (z, z + 11), DARK)
        sc.box((8, 42), (54, 64), (z - 1, z + 12), paint((150, 58, 46), 0, rust=.1))
    sc.box((140, 176), (30, 62), (-18, 2), OLIVE)
    sc.box((144, 172), (58, 62), (0, 4), glow(rgb(122, 220, 206)))
    sc.quad((166, 62, -20), (166, 62, 6), (184, 92, 6), (184, 92, -20), flat(rgb(136, 176, 190)))
    for z in (-20, 6):
        sc.tube((166, 62, z), (186, 94, z), 1.8, STEEL)
    sc.tube((186, 94, -20), (186, 94, 6), 1.8, STEEL)
    sc.tube((70, 34, -14), (70, 108, -14), 2.2, STEEL)
    sc.tube((104, 34, -14), (104, 108, -14), 2.2, STEEL)
    sc.box((62, 118), (106, 112), (-26, 0), OLIVE)
    sc.ball((90, 118, -12), 4, glow(rgb(255, 116, 78)))
    return sc.finish(80, ink=(14, 14, 22))


def hull():
    sc = scene()
    rows = []
    for u in np.linspace(0, 1, 40):
        x, keel = 6 + u * 282, 34 * max(0, (u - .62) / .38) ** 2
        top = 32 + 12 * max(0, (u - .55) / .45) ** 1.6
        w = 24 * (1 - max(0, (u - .5) / .5) ** 2.2)
        rows.append([(x, top, w), (x, top - 5, w + 2.4), (x, (top + keel) * .52, w * .96 + 1), (x, keel, w * .5 + .4)])
    sc.grid(rows, paint((86, 100, 74), 42, rust=.3, seed=3))
    low = [[(p[0], q, r * 1.02 + .3) for p, q, r in ((row[0], row[0][1] - 1, row[0][2]), (row[0], row[0][1] - 5, row[1][2] + .6))] for row in rows]
    sc.grid(low, flat(rgb(206, 178, 92)))
    for x in (54, 72, 90):
        sc.quad((x, 12, 26), (x + 9, 12, 26), (x + 17, 26, 27), (x + 8, 26, 27), flat(rgb(214, 204, 180)))
    for x in (30, 150, 214):
        sc.ring((x, 18, 27), (0, 0, 1), 7, 2.8, flat(rgb(40, 38, 46)), steps=16, sides=6)
    for x in np.linspace(190, 262, 5):
        sc.tube((x, 36 + (x - 190) * .1, 14 - (x - 190) * .12), (x, 50 + (x - 190) * .1, 14 - (x - 190) * .12), 1.1, STEEL)
    sc.line([(190, 50, 14), (262, 57, 5)], 1.1, STEEL)
    return sc.finish(90, ink=(14, 14, 22))


page = Image.new('RGBA', (600, 130))
page.paste(back(), (0, 0))
page.paste(hull(), (300, 0))
page.save(HERE / 'lancha-base-2.webp', lossless=True, method=5)
print(page.size, (HERE / 'lancha-base-2.webp').stat().st_size)
