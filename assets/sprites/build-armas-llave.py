"""Las armas de la llave de oro (Puerto Cobalto): la superametralleta y la pistola láser.

    python assets/sprites/build-armas-llave.py

  armas-llave.webp   superametralleta en ocho giros del haz de cañones, pistola láser, un ciclo de
                     fuego de 24 cuadros para las flechas y lo que incendian, e iconos de
                     tienda (RECTS en consola; arsenal-key.js guarda los mismos recortes)
"""
import math
import numpy as np
from pathlib import Path
from PIL import Image
from modelo_pixel import Scene, paint, flat, glow, stripes

HERE = Path(__file__).parent
GOLD = paint((226, 170, 66), 22, rust=.10, seed=7)
DARK, STEEL, BRASS = flat((44, 42, 54)), flat((150, 156, 170)), flat((236, 186, 92))
GUN = paint((74, 78, 96), 16, rust=.12, seed=4)
CYAN, RED = glow((122, 240, 255)), glow((255, 104, 60))
TURNS = 8


def super_gun(turn=0):
    """Seis cañones que giran, tambor lateral con cinta, blindaje dorado y empuñadura doble."""
    def draw(sc):
        for i in range(6):
            a = i * math.tau / 6 + turn * math.tau / 6 / TURNS
            y, z = 8.6 * math.cos(a), 8.6 * math.sin(a)
            sc.tube((14, y, z), (70, y, z), 3.7, STEEL if i % 2 else GUN, sides=12)
            sc.tube((70, y, z), (72, y, z), 4.4, BRASS, sides=12)
            sc.tube((72, y, z), (72.4, y, z), 2.6, DARK, sides=10)
        for x in (24, 46, 64):
            sc.tube((x, 0, 0), (x + 3.4, 0, 0), 13.2, GOLD, sides=24)
        sc.tube((2, 0, 0), (16, 0, 0), 14.5, GUN, sides=24)
        sc.tube((10, 0, 0), (13, 0, 0), 15.4, GOLD, sides=24)
        # Cajón de mecanismos con franja y testigo.
        sc.box((-44, 4), (-13, 13), (-11, 11), GUN)
        sc.box((-40, 0), (12, 16), (-7, 7), GOLD)
        sc.box((-36, -8), (-4, 4), (11, 12.4), stripes((236, 180, 62), (44, 38, 46), 7))
        sc.box((-6, -1), (3, 9), (11, 12.6), RED)
        # Tambor de munición con la cinta que sube al cajón.
        sc.tube((-24, -22, -4), (-24, -22, 20), 15, GUN, sides=26)
        sc.tube((-24, -22, 20), (-24, -22, 21.6), 11, GOLD, sides=24)
        sc.tube((-24, -22, 21.6), (-24, -22, 22.4), 4, RED, sides=14)
        for i in range(5):
            sc.box((-12 + i * 2.4, -8 + i * 2.4), (-14 + i * 3, -11 + i * 3), (10, 17), BRASS)
        # Culata corta, asa superior y empuñadura.
        sc.box((-64, -44), (-9, 7), (-6, 6), DARK, taper=-2)
        sc.box((-68, -63), (-14, 10), (-7, 7), GOLD)
        sc.line([(-34, 16, 0), (-32, 26, 0), (-8, 26, 0), (-4, 16, 0)], 2, STEEL)
        sc.box((-48, -39), (-32, -12), (-5, 5), flat((112, 72, 46)), taper=-1)
        sc.box((20, 27), (-30, -13), (-4, 4), flat((112, 72, 46)))
    return draw


def laser(sc):
    """Celda a la vista, bobinas alrededor del cañón y lente cian."""
    sc.box((-22, 20), (2, 15), (-7, 7), paint((214, 218, 230), 14, rust=.05, seed=3), taper=1)
    sc.box((-18, 8), (14, 18), (-4, 4), GOLD)
    sc.box((-14, 6), (6, 12), (7, 8.4), CYAN)
    sc.tube((18, 9, 0), (40, 9, 0), 4.6, GUN, sides=16)
    for x in (21, 27, 33):
        sc.tube((x, 9, 0), (x + 2.4, 9, 0), 7, GOLD, sides=20)
        sc.tube((x + 2.4, 9, 0), (x + 5, 9, 0), 5.4, CYAN, sides=18)
    sc.tube((40, 9, 0), (43, 9, 0), 6.4, STEEL, sides=18)
    sc.tube((43, 9, 0), (43.6, 9, 0), 4.2, CYAN, sides=16)
    sc.box((-20, -9), (-18, 3), (-5, 5), flat((60, 56, 76)), taper=-1)
    sc.box((-18.5, -10.5), (-15, -1), (5, 6), GOLD)
    sc.line([(-8, 1, 0), (2, -1, 0), (1, -9, 0), (-9, -9, 0)], 1.5, STEEL)
    sc.box((-26, -21), (5, 13), (-4, 4), DARK)


FW, FH, FRAMES = 32, 44, 24
FIRE = [None, (92, 22, 18), (170, 40, 20), (226, 84, 22), (250, 146, 34), (255, 206, 78), (255, 246, 200)]


def flames():
    """Fuego que sube: tres capas de ruido periódico en el tiempo, así el último cuadro enlaza con el primero."""
    rng = np.random.default_rng(23)
    layers = []
    for cells, rise, weight in ((4, 2, .5), (7, 3, .32), (12, 4, .18)):
        layers.append((rng.random((cells * 2, cells)), cells, rise, weight))
    X, Y = np.meshgrid((np.arange(FW) + .5) / FW, (np.arange(FH) + .5) / FH)
    out = []
    for f in range(FRAMES):
        t = f / FRAMES
        field = np.zeros_like(X)
        for grid, cells, rise, weight in layers:
            rows = grid.shape[0]
            # El campo recorre un número entero de vueltas de la rejilla en cada ciclo.
            v = (Y * cells * 1.1 + t * rows * rise / 2) % rows
            u = (X * cells + .35 * np.sin(math.tau * (t + Y))) % cells
            a, b = np.floor(v).astype(int), np.floor(u).astype(int)
            fv, fu = v - a, u - b
            fv, fu = fv * fv * (3 - 2 * fv), fu * fu * (3 - 2 * fu)
            g = lambda i, j: grid[(a + i) % rows, (b + j) % cells]
            field += weight * ((g(0, 0) * (1 - fu) + g(0, 1) * fu) * (1 - fv) + (g(1, 0) * (1 - fu) + g(1, 1) * fu) * fv)
        up = 1 - Y
        sway = .06 * np.sin(math.tau * (t + up * .9)) * up
        half = .34 * np.sqrt(np.clip(1 - up, 0, 1)) * np.clip(up * 7 + .45, 0, 1)
        body = 1 - np.abs(X - .5 - sway) / np.maximum(half, .02)
        heat = np.clip(body, -1, 1) * .95 + (field - .5) * 2.1 + .34 - up * .95
        level = np.digitize(heat, (.02, .16, .34, .56, .80, 1.06))
        cell = np.zeros((FH, FW, 4), np.uint8)
        for i, color in enumerate(FIRE):
            if color:
                cell[level == i] = (*color, 255)
        out.append(Image.fromarray(cell))
    return out


def piece(w, h, draw, scale, yaw, pitch, at, colors=70):
    sc = Scene(w, h, at, yaw=yaw, pitch=pitch, scale=scale)
    draw(sc)
    return sc.finish(colors)


if __name__ == '__main__':
    W, H = 64, 34
    page, rects = Image.new('RGBA', (FW * FRAMES, H + 34 + FH)), {}
    for i in range(TURNS):
        page.paste(piece(W, H, super_gun(i), .42, 6, 5, (30, 15)), (i * W, 0))
    rects['super_game'] = [0, 0, W, H, 30, 15]
    for x, (name, w, h, draw, scale, yaw, pitch, at) in zip((0, 44, 88), (
            ('super_icon', 44, 34, super_gun(2), .30, 14, 10, (22, 16)), ('laser_icon', 44, 34, laser, .60, 12, 8, (17, 20)),
            ('laser_game', 30, 20, laser, .36, 5, 4, (11, 12)))):
        page.paste(piece(w, h, draw, scale, yaw, pitch, at), (x, H))
        rects[name] = [x, H, w, h, *at]
    for i, cell in enumerate(flames()):
        page.paste(cell, (i * FW, H + 34))
    rects['fire'] = [0, H + 34, FW, FH, FW // 2, FH - 2]
    page.save(HERE / 'armas-llave.webp', 'WEBP', lossless=True, quality=100, method=5)
    print(page.size, rects)
