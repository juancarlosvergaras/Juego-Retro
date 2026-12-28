"""Lancha de la base, de perfil y a doble resolución: lancha-base-3.webp, 2 celdas de 640 × 340 mirando a la derecha.

    python assets/sprites/build-lancha.py

La celda 0 es lo que queda detrás de quien la lleva (borda del otro lado, consola, toldo y motores); la 1, el casco y la
borda de este lado, que van por delante y le tapan las botas: así se ve que va dentro. Cada poste nace en la cubierta y cada
candelero en la regala. La línea de agua está a 40 px del borde inferior y el puesto de mando, en x = 262.
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, paint, planks, flat, glow, rgb, noise, blend  # noqa: E402
LOOK = dict(sun=(-.35, .8, .5), warm=(1.14, .98, .8), cool=(.46, .5, .64), rim=(.85, .6, .42))
CELL, INK = (640, 340), (14, 14, 22)
OLIVE, DARK, STEEL = paint((104, 116, 84), 26, rust=.22, seed=4), paint((58, 62, 64), 0, rust=.15, seed=6), paint((140, 142, 150), 0, rust=.2)
CANVAS, SEAT = flat(rgb(96, 106, 70), rough=.4, seed=8), flat(rgb(74, 62, 54), rough=.5, seed=9)
DECK = 12


def scene():
    return Scene(*CELL, (22, 300), yaw=0, pitch=11, scale=2, **LOOK)


def section(u):
    """Medidas del casco a lo largo de la eslora: x, altura de la regala, quilla y media manga."""
    x = u * 290
    rise = max(0, (u - .45) / .55)
    return x, 27 + 20 * rise ** 1.7, 30 * max(0, (u - .66) / .34) ** 1.8 - 6, 27 * (1 - rise ** 2.4) + .8


def rail(sc, side):
    """Barandilla de proa: candeleros sobre la regala y dos tubos."""
    top, low = [], []
    for u in np.linspace(.62, .965, 7):
        x, y, _, w = section(u)
        z = side * (w - 1.5)
        sc.tube((x, y - 2, z), (x, y + 15, z), 1.1, STEEL, sides=8)
        sc.tube((x, y, z), (x, y + 1.6, z), 2, STEEL, sides=8)
        top.append((x, y + 15, z)), low.append((x, y + 8, z))
    sc.line(top, 1.2, STEEL)
    sc.line(low, .8, STEEL)


def side(sc, s):
    rows = []
    for u in np.linspace(0, 1, 60):
        x, top, keel, w = section(u)
        rows.append([(x, top, s * w), (x, top - 3, s * (w + 1.6)), (x, top - 6, s * (w + 1)), (x, (top + keel) * .5, s * (w * .93)), (x, keel + 2, s * w * .55), (x, keel, s * .4)])

    def coat(p, n):
        c = paint((116, 134, 98), 46, rust=.32, seed=3)(p, n)
        # Obra viva granate, línea de flotación clara y franjas de la base.
        c = np.where((p[:, 1] < 7)[:, None], rgb(150, 60, 50) * (.8 + .3 * noise(p[:, 0] / 9, p[:, 1] / 4, 5))[:, None], c)
        c = np.where(((p[:, 1] >= 7) & (p[:, 1] < 9))[:, None], rgb(214, 204, 178), c)
        k = np.mod(p[:, 0] - p[:, 1] * .7, 15) < 7
        return np.where((k & (p[:, 0] > 70) & (p[:, 0] < 122) & (p[:, 1] > 11) & (p[:, 1] < 23))[:, None], rgb(216, 206, 180), c)
    sc.grid(rows, coat)
    # Regala con su cintón de goma.
    lip = [[(section(u)[0], section(u)[1] + a, s * (section(u)[3] + b)) for a, b in ((1.6, -3.4), (2.4, -1), (1.4, 1.8), (-1.6, 2.2))] for u in np.linspace(0, 1, 60)]
    sc.grid(lip, flat(rgb(196, 158, 78), rough=.4, seed=2))


def back():
    sc = scene()
    side(sc, -1)
    floor = [[(section(u)[0], DECK + max(0, u - .62) * 34, v * section(u)[3] * .96) for v in (-1, 0, 1)] for u in np.linspace(0, .93, 30)]
    sc.grid(floor, planks((122, 104, 78), 7, axis=2, length=60, seed=5))
    # Espejo de popa y dos fueraborda sujetos a él por su soporte.
    sc.box((-1, 4), (0, 28), (-26, 26), OLIVE)
    for z in (-13, 9):
        sc.box((-9, 2), (17, 25), (z - 3, z + 3), STEEL)
        sc.box((-14, -7), (-8, 26), (z - 3, z + 3), DARK)
        sc.box((-19, 1), (25, 42), (z - 6, z + 6), DARK, taper=1.6)
        sc.box((-19.4, 1.4), (31, 34), (z - 6.4, z + 6.4), paint((168, 62, 46), 0, rust=.1))
        sc.box((-15, -3), (42, 45), (z - 4, z + 4), DARK, taper=1)
    # Banco de popa con su respaldo, caja de munición y bidón trincado.
    sc.box((18, 46), (DECK, 24), (-20, 16), OLIVE)
    sc.box((17, 47), (24, 28), (-21, 17), SEAT)
    sc.box((52, 72), (DECK, 26), (-22, -6), paint((92, 104, 70), 0, rust=.4, seed=3))
    sc.box((51, 73), (23, 27), (-23, -5), paint((108, 120, 82), 0, rust=.3, seed=4))
    # Consola: cuerpo, cuadro con luces, timón, palanca, parabrisas con marco y asidero.
    sc.box((138, 172), (DECK, 46), (-15, 11), OLIVE, taper=1)
    sc.box((134, 170), (44, 48), (-16, 12), DARK)
    sc.quad((134, 48, 11), (150, 55, 11), (150, 55, -15), (134, 48, -15), DARK)
    for k, z in enumerate((-10, -3, 4)):
        sc.box((137, 141), (50, 52), (z, z + 3), glow((rgb(120, 226, 200), rgb(255, 196, 96), rgb(255, 120, 86))[k]))
    sc.ring((131, 46, -2), (1, .35, 0), 7, 1.2, DARK, steps=20, sides=6)
    sc.line([(131, 46, -2), (138, 43, -2)], 1.4, STEEL)
    glass = flat(rgb(146, 186, 198), rough=.3)
    sc.quad((152, 48, 11), (152, 48, -15), (165, 68, -13), (165, 68, 9), glass)
    for z in (-15, 11):
        sc.line([(151, 47, z), (165, 69, z * .86)], 1.2, STEEL)
    sc.line([(165, 69, -13), (165, 69, 9.5)], 1.2, STEEL)
    # Asiento del piloto, detrás de Cap.
    sc.tube((92, DECK, -2), (92, 26, -2), 3, STEEL, sides=10)
    sc.box((82, 102), (26, 30), (-10, 8), SEAT)
    sc.box((80, 85), (28, 46), (-10, 8), SEAT)
    # Toldo: cuatro patas desde la cubierta, tirantes en cruz, bastidor y lona con caída.
    for z in (-19, 17):
        for a, b in ((76, 72), (156, 164)):
            sc.tube((a, DECK, z), (b, 92, z), 1.6, STEEL, sides=10)
            sc.tube((a, DECK, z), (a, DECK + 3, z), 3, STEEL, sides=10)
        sc.line([(73, 78, z), (90, 92, z)], 1, STEEL)
        sc.line([(163, 78, z), (146, 92, z)], 1, STEEL)
        sc.line([(68, 92, z), (170, 92, z)], 1.4, STEEL)
    roof = [[(x, 93 + 4.5 * math.sin(math.pi * (x - 62) / 114) + 2.6 * math.cos(v * 1.5) - .7 * abs(math.sin((x - 62) / 114 * math.pi * 4)), v * 22) for v in np.linspace(-1, 1, 9)] for x in np.linspace(62, 176, 30)]
    sc.grid(roof, CANVAS)
    hem = [[(x, 93.4 + 4.5 * math.sin(math.pi * (x - 62) / 114) - .7 * abs(math.sin((x - 62) / 114 * math.pi * 4)) - d * (5 + 1.4 * math.sin(x / 3.2)), 22.4) for d in (0, 1)] for x in np.linspace(62, 176, 58)]
    sc.grid(hem, CANVAS)
    # Sobre el toldo: foco y antena.
    sc.tube((150, 97, 4), (150, 102, 4), 1.6, STEEL, sides=8)
    sc.tube((146, 104, 4), (156, 104, 4), 4.2, DARK, sides=14)
    sc.tube((156, 104, 4), (157, 104, 4), 3.4, glow(rgb(255, 232, 170)), sides=14)
    sc.tube((82, 97, -8), (78, 134, -8), .8, STEEL, .5, sides=6)
    rail(sc, -1)
    # Arcón y cabo en la cubierta de proa.
    sc.box((196, 222), (16, 34), (-12, 10), OLIVE)
    sc.box((195, 223), (32, 36), (-13, 11), DARK)
    return sc.finish(150, ink=INK)


def front():
    sc = scene()
    side(sc, 1)
    # Defensas colgadas de la regala con su cabo.
    for u in (.12, .5, .7):
        x, y, _, w = section(u)
        sc.ring((x, y - 13, w + 3), (0, 0, 1), 6.4, 2.7, flat(rgb(46, 44, 52), rough=.5), steps=20, sides=8)
        sc.line([(x, y - 5, w + 4), (x, y + 2, w)], .8, flat(rgb(196, 176, 130)))
    rail(sc, 1)
    for u in (.05, .4):
        x, y, _, w = section(u)
        sc.box((x - 3, x + 3), (y + 2, y + 4.6), (w - 3, w), STEEL)
    return sc.finish(120, ink=INK)


def thick(im):
    """Contorno del grueso que llevan los personajes."""
    a = im.getchannel('A')
    out = Image.new('RGBA', im.size)
    out.paste(INK + (255,), (0, 0), a.filter(ImageFilter.MaxFilter(3)))
    out.alpha_composite(im)
    return out


if __name__ == '__main__':
    page = Image.new('RGBA', (CELL[0] * 2, CELL[1]))
    page.paste(thick(back()), (0, 0))
    page.paste(thick(front()), (CELL[0], 0))
    page.save(HERE / 'lancha-base-3.webp', lossless=True, method=5)
    print(page.size, (HERE / 'lancha-base-3.webp').stat().st_size)
