"""Munición del suelo y cadenas de la obra.

    python assets/sprites/build-municion.py

  municion-7.webp   7 celdas de 52 × 44, una por arma con cargador (3 a 9): lata, cartuchera, cajón, carcaj o caja de
                    granadas abiertos, con la carga a la vista. Nunca el arma.
  cadena-obra.webp  eslabones de acero (14 × 96, se repite cada 24), grillete de techo y grillete de tabla (22 × 20).
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, rgb  # noqa: E402

HERE = Path(__file__).parent
LOOK = dict(yaw=24, pitch=20, sun=(-.4, .75, .55), warm=(1.14, 1.02, .86), cool=(.46, .48, .6), rim=(.8, .6, .4))
OLIVE, DARK, BRASS = paint((112, 122, 78), 0, rust=.35, seed=3), paint((74, 82, 56), 0, rust=.4, seed=5), flat(rgb(222, 176, 84), rough=.3)
STEEL, WOOD, BLACK = paint((132, 134, 142), 0, rust=.3, seed=8), planks((158, 114, 72), 6, axis=1, length=30, seed=4), flat(rgb(26, 26, 32))
RED, COPPER, CREAM = flat(rgb(196, 62, 46)), flat(rgb(204, 122, 74)), flat(rgb(228, 214, 180))


def can(sc, w=15, h=17, d=8, mat=OLIVE):
    """Lata militar con la tapa abatida hacia atrás, cierre y refuerzos."""
    sc.box((-w, w), (0, h), (-d, d), mat)
    sc.box((-w + 1.5, w - 1.5), (h - .2, h + .4), (-d + 1.5, d - 1.5), BLACK)
    sc.quad((-w, h, -d), (w, h, -d), (w, h + 11, -d - 4), (-w, h + 11, -d - 4), DARK)
    sc.box((-w - .8, w + .8), (h - 3, h - 1.2), (-d - .8, d + .8), DARK)
    sc.box((-w - .8, w + .8), (0, 2), (-d - .8, d + .8), DARK)
    sc.box((-3, 3), (h - 8, h - 3), (d, d + 1.8), STEEL)
    for x in (-w + 4, w - 5):
        sc.box((x, x + 1.4), (3, h - 4), (d, d + .8), DARK)


def crate(sc, w=18, h=13, d=9):
    sc.box((-w, w), (0, h), (-d, d), WOOD)
    sc.box((-w + 1.6, w - 1.6), (h - .2, h + .3), (-d + 1.6, d - 1.6), BLACK)
    for x in (-w, w - 3):
        sc.box((x, x + 3), (0, h + .8), (-d - .8, d + .8), planks((126, 88, 56), 9, axis=1))
    for x in (-w + 1.4, w - 1.6):
        for y in (3, h - 3):
            sc.ball((x, y, d + 1), .9, STEEL)


def round_(sc, x, y, z, tall, r, tip=COPPER, shell=BRASS):
    sc.tube((x, y, z), (x, y + tall * .68, z), r, shell, sides=12)
    sc.tube((x, y + tall * .68, z), (x, y + tall, z), r * .82, tip, r * .16, sides=12)


def pistol(sc):
    can(sc, 13, 14, 7)
    for i in range(6):
        for k in range(2):
            round_(sc, -9.5 + i * 3.8, 12.5, -2.6 + k * 5, 7, 1.7)


def shells(sc):
    can(sc, 14, 13, 8, paint((132, 84, 58), 0, rust=.3, seed=6))
    for i in range(5):
        for k in range(2):
            x, z = -9.6 + i * 4.8, -3.2 + k * 6
            sc.tube((x, 11, z), (x, 14, z), 2.2, BRASS, sides=12)
            sc.tube((x, 14, z), (x, 20, z), 2, RED, sides=12)


def rifle(sc):
    can(sc, 16, 17, 8)
    # Cinta que cuelga por fuera de la lata.
    for i in range(9):
        a = i / 8
        x, y, z = -11 + 19 * a, 19 + 3.4 * math.sin(a * 2.4) - 11 * max(0, a - .7) / .3, 3 + 7.6 * min(1, a * 1.5)
        sc.tube((x, y - 3.4, z), (x, y + 2.4, z), 1.35, BRASS, sides=10)
        sc.tube((x, y + 2.4, z), (x, y + 5.4, z), 1.1, COPPER, .2, sides=10)
        sc.box((x - 1.6, x + 1.6), (y - 1.4, y), (z - 1.6, z + 1.6), BLACK)


def rockets(sc):
    crate(sc, 21, 10, 10)
    for i, (x, z) in enumerate(((-9, -4), (3, -4), (-4, 4), (8, 4))):
        sc.tube((x - 10, 12 + (z > 0), z), (x + 5, 14 + (z > 0), z), 3, paint((98, 110, 74), 0, seed=i), sides=14)
        sc.tube((x + 5, 14 + (z > 0), z), (x + 12, 15 + (z > 0), z), 3.6, RED, .5, sides=14)
        sc.tube((x - 8, 12.3 + (z > 0), z), (x - 6, 12.5 + (z > 0), z), 3.4, flat(rgb(228, 186, 66)), sides=14)


def quiver(sc, bolts=False):
    lean, tall = 5, 15 if bolts else 22
    sc.tube((-4, 0, 0), (-4 + lean, tall, 0), 6.4, paint((128, 82, 50), 0, rust=.2, seed=9), 7.6, sides=18)
    for y in (3, tall - 3):
        q = y / tall
        sc.tube((-4 + lean * q, y, 0), (-4 + lean * (q + .08), y + 2, 0), 7 + q * 1.2, flat(rgb(76, 48, 34)), sides=18)
    for i, (x, z) in enumerate(((-3.4, -2), (0, 2.6), (3.2, -1), (-1, -4), (2, 3.4))):
        a, b = (x - 4 + lean, tall - 2, z), (x - 1 + lean, tall + 12 + i % 3 * 2 - (4 if bolts else 0), z)
        sc.tube(a, b, .9, flat(rgb(186, 146, 96)), sides=8)
        for s in (-1, 1):
            sc.quad((b[0] - 1.4, b[1] - 7, z), (b[0] + s * 3 - 1, b[1] - 6, z + .5), (b[0] + s * 3, b[1] - 1, z + .5), (b[0], b[1], z), RED if bolts else CREAM)
    if bolts:
        sc.box((8, 20), (0, 8), (-6, 6), WOOD)
        for k in range(3):
            sc.tube((9 + k * 4, 8, 0), (9 + k * 4, 13, 0), 1, STEEL, .2, sides=8)


def grenades(sc):
    crate(sc, 18, 10, 9)
    for i, (x, z) in enumerate(((-10, -3), (0, -4), (10, -3), (-5, 4), (6, 4))):
        sc.ball((x, 12, z), 4.4, paint((92, 112, 62), 0, seed=i))
        sc.tube((x, 15.5, z), (x, 18.4, z), 1.7, STEEL, sides=10)
        sc.tube((x, 18, z), (x + 4, 15, z + 1), .8, STEEL, sides=8)
        sc.ring((x - 2.4, 18, z), (0, 0, 1), 1.7, .5, BRASS, steps=12, sides=6)


KINDS = [pistol, shells, rifle, rockets, quiver, lambda sc: quiver(sc, True), grenades]


def ammo(i):
    sc = Scene(52, 44, (25, 37), scale=1.02, **LOOK)
    KINDS[i](sc)
    return sc.finish(64, ink=(14, 12, 18))


def chain():
    look = {**LOOK, 'yaw': 0, 'pitch': 0}
    steel = paint((150, 146, 140), 0, rust=.55, seed=4)
    sc = Scene(14, 96, (7, 96), **look)
    for n in range(-1, 9):
        y = n * 12 + 6
        if n % 2:
            # De canto: solo se ve el grueso de la varilla.
            sc.tube((0, y - 8, 0), (0, y + 8, 0), 1.9, steel, sides=12)
        else:
            pts = [(3.6 * math.cos(a), y + (4.6 if math.sin(a) > 0 else -4.6) + 3.4 * math.sin(a), 0) for a in np.linspace(0, math.tau, 21)]
            for a, b in zip(pts, pts[1:]):
                sc.tube(a, b, 1.7, steel, sides=9)
    links = sc.finish(48, ink=(12, 11, 16))
    out = Image.new('RGBA', (58, 96))
    out.paste(links, (0, 0))
    for i in range(2):
        s = Scene(22, 20, (11, 10), **look)
        up = 1 if i == 0 else -1
        s.box((-9, 9), (up * 6 - 2.4, up * 6 + 2.4), (-4, 5), paint((128, 120, 112), 0, rust=.6, seed=6))
        for x in (-6, 6):
            s.ball((x, up * 6, 5.4), 1.4, flat(rgb(84, 78, 80)))
        pts = [(4.2 * math.cos(a), up * (3 - 7 * math.sin(a)), 1) for a in np.linspace(0, math.pi, 13)]
        for a, b in zip(pts, pts[1:]):
            s.tube(a, b, 1.7, steel, sides=9)
        out.paste(s.finish(40, ink=(12, 11, 16)), (14 + i * 22, 0))
    return out


def main():
    page = Image.new('RGBA', (52 * 7, 44))
    for i in range(7):
        page.paste(ammo(i), (i * 52, 0))
    page.save(HERE / 'municion-7.webp', lossless=True, method=5)
    chain().save(HERE / 'cadena-obra.webp', lossless=True, method=5)


if __name__ == '__main__':
    main()
