"""La puerta de La Velada: el portón gótico del fondo del mausoleo.

    python assets/sprites/build-velada.py

  puerta-velada.webp   8 celdas de 430 × 480 (4 por fila), de cerrada a abierta
"""
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, masonry, paint, stone, flat, glow, rgb, noise, grain  # noqa: E402
W, H, FEET = 430, 480, 470
LOOK = dict(sun=(-.42, .62, .62), warm=(1.14, .92, .7), cool=(.44, .43, .6), rim=(1.0, .6, .36))
IRON = paint((86, 84, 98), 0, rust=.5, seed=4)
GOLD = flat(rgb(196, 144, 66), rough=.3, seed=8)
HOLE = flat(rgb(26, 20, 34), rough=.2)
HALF, SPRING = 94, 214          # media luz de la puerta y altura donde nace el arco
CARVED = stone((150, 134, 122), .25, 61)
PALE = stone((176, 160, 140), .2, 63)


def ogive(r, t):
    """Punto del arco apuntado de media luz r; t va de 0 (izquierda) a 1 (derecha) y pasa por la clave en .5."""
    k = t * 2 if t < .5 else (1 - t) * 2
    a = k * math.pi / 3
    x = r - 2 * r * math.cos(a)
    return (x if t < .5 else -x), SPRING + 2 * r * math.sin(a) * .8


def king(sc, s):
    """Rey de piedra que guarda el portón, con las manos sobre la espada."""
    x = s * 180
    sc.box((x - 31, x + 31), (0, 14), (8, 62), CARVED)
    sc.box((x - 26, x + 26), (14, 46), (12, 56), masonry((140, 126, 118), (156, 130, 104), (17, 11), seed=33))
    sc.box((x - 30, x + 30), (46, 54), (8, 60), CARVED)
    # Túnica con pliegues: un cuerpo que se estrecha hacia los hombros.
    rows = []
    for i in range(15):
        u = i / 14
        r = 23 - 7 * math.sin(u * 1.5) + 5 * max(0, u - .62) / .38
        if u > .93:
            r *= 1 - (u - .93) * 6
        rows.append([(x + math.cos(a) * r * (1 + .07 * math.sin(a * 9) * (1 - u)), 54 + u * 104, 34 + math.sin(a) * r * .72 * (1 + .09 * math.sin(a * 9) * (1 - u))) for a in np.linspace(0, math.tau, 45)])
    sc.grid(rows, PALE)
    for e in (-1, 1):
        sc.ball((x + e * 15, 148, 35), 10.5, PALE)
        sc.tube((x + e * 17, 146, 37), (x + e * 19, 122, 46), 7, PALE, 6)
        sc.tube((x + e * 19, 122, 46), (x + e * 3, 113, 55), 5.6, PALE, 4)
        sc.ball((x + e * 3, 113, 56), 4.8, PALE)
    sc.box((x - 3.2, x + 3.2), (56, 108), (53, 56), IRON)
    sc.box((x - 12, x + 12), (106, 111), (52, 58), GOLD)
    sc.tube((x, 111, 55), (x, 122, 55), 2.2, IRON)
    sc.ball((x, 124, 55), 3.6, GOLD)
    # Capucha, calavera y corona.
    sc.ball((x, 170, 32), 15, PALE)
    sc.ball((x, 169, 39), 11.6, stone((204, 192, 168), .12, 64))
    sc.box((x - 6, x + 6), (155, 163), (42, 49), stone((204, 192, 168), .12, 64), taper=1)
    for e in (-1, 1):
        sc.ball((x + e * 4.6, 170, 49), 3.3, HOLE)
    sc.quad((x - 1.8, 162, 51.5), (x + 1.8, 162, 51.5), (x, 167, 51.5), (x, 167, 51.5), HOLE)
    for q in (-4, -1.4, 1.4, 4):
        sc.line([(x + q, 155.5, 49.6), (x + q, 160, 49.6)], .5, HOLE)
    sc.tube((x, 178, 36), (x, 184, 36), 13, GOLD, 13.6, sides=14)
    for i in range(9):
        a = i / 9 * math.tau
        sc.tube((x + math.cos(a) * 12.6, 184, 36 + math.sin(a) * 12.6), (x + math.cos(a) * 13.8, 194 if i % 2 else 190, 36 + math.sin(a) * 13.8), 2.2, GOLD, .4, sides=6)


def door(k):
    """k de 0 (cerrada) a 1 (abierta hacia dentro)."""
    sc = Scene(W, H, (W // 2, FEET), yaw=0, pitch=7, scale=1.0, **LOOK)
    wall = masonry((118, 108, 110), (140, 116, 98), (26, 16), moss=.55, seed=23)
    # Muro y contrafuertes con pináculo.
    for s in (-1, 1):
        x0, x1 = sorted((s * 150, s * 206))
        sc.box((x0, x1), (0, 330), (-20, 6), wall)
        sc.box((x0 - 3, x1 + 3), (0, 20), (-20, 12), CARVED)
        sc.box((x0 - 4, x1 + 4), (326, 338), (-20, 12), CARVED)
        m = s * 178
        sc.box((m - 17, m + 17), (338, 366), (-18, 8), wall)
        sc.box((m - 20, m + 20), (364, 371), (-20, 10), CARVED)
        sc.tube((m, 371, -4), (m, 424, -4), 16, CARVED, 1.6, sides=8)
        sc.ball((m, 427, -4), 5, CARVED)
        for y in (384, 398, 411):
            r = 16 * (1 - (y - 371) / 56) + 2
            for a in np.linspace(.2, math.pi - .2, 4):
                sc.ball((m + math.cos(a) * r, y, -4 + math.sin(a) * r), 2.6, CARVED)
    # Tres arquivoltas de dovelas, cada una un paso más afuera.
    for ring, (r0, r1, z, n) in enumerate(((HALF, HALF + 17, 4, 20), (HALF + 17, HALF + 35, 13, 24), (HALF + 35, HALF + 54, 22, 26))):
        for i in range(n):
            a, b = i / n + .002, (i + 1) / n - .002
            P = lambda r, t, zz: (*ogive(r, t), zz)
            tone = flat(rgb(*(np.array((156, 142, 130) if ring != 1 else (132, 118, 122)) * (.84 + .24 * ((i * 7 + ring) % 4) / 3))), rough=.45, seed=i + ring * 40)
            sc.quad(P(r0, a, z), P(r1, a, z), P(r1, b, z), P(r0, b, z), tone)
            sc.quad(P(r0, a, z), P(r0, b, z), P(r0, b, z - 12), P(r0, a, z - 12), tone)
            sc.quad(P(r1, a, z), P(r1, a, z - 22), P(r1, b, z - 22), P(r1, b, z), tone)
            if ring == 1 and i % 2 == 0:
                x, y = ogive((r0 + r1) / 2, (a + b) / 2)
                sc.ball((x, y, z + 1), 4.6, PALE)
        for j in range(3):
            pts = [(*ogive(r0 + 1.5 + j * 0, t), z + 1) for t in np.linspace(0, 1, 40)]
        sc.line(pts, 2.3, PALE)
    # Clave con calavera coronada.
    x, y = ogive(HALF + 26, .5)
    sc.box((-19, 19), (y - 20, y + 26), (16, 34), CARVED, taper=1)
    sc.ball((0, y + 2, 36), 13, stone((204, 192, 168), .12, 64))
    sc.box((-7, 7), (y - 15, y - 5), (36, 46), stone((204, 192, 168), .12, 64), taper=1)
    for e in (-1, 1):
        sc.ball((e * 5.2, y + 2, 47), 3.9, HOLE)
    sc.quad((-2, y - 6, 49.4), (2, y - 6, 49.4), (0, y - 1, 49.4), (0, y - 1, 49.4), HOLE)
    for q in (-4.6, -1.5, 1.5, 4.6):
        sc.line([(q, y - 14, 46.4), (q, y - 9, 46.4)], .6, HOLE)
    sc.tube((0, y + 12, 36), (0, y + 18, 36), 13, GOLD, 14, sides=14)
    for i in range(7):
        a = i / 6 * math.pi
        sc.tube((math.cos(a) * 13, y + 18, 36 + math.sin(a) * 13), (math.cos(a) * 15, y + (30 if i % 2 else 25), 36 + math.sin(a) * 15), 2.6, GOLD, .5, sides=6)
    # Haz de columnas a cada lado.
    for s in (-1, 1):
        for i, (r, z, w) in enumerate(((HALF + 8, 2, 8.5), (HALF + 26, 11, 9.5), (HALF + 45, 20, 10.5))):
            m = s * r
            sc.box((m - w - 2, m + w + 2), (0, 16), (z - 12, z + 12), CARVED)
            sc.tube((m, 16, z), (m, 22, z), w + 2.4, PALE, w + .6, sides=14)
            sc.tube((m, 20, z), (m, SPRING - 22, z), w * .8, stone((158, 142, 130) if i != 1 else (134, 120, 124), .3, 70 + i), sides=14)
            sc.tube((m, 108, z), (m, 113, z), w * .8 + 2, PALE, sides=14)
            sc.tube((m, SPRING - 22, z), (m, SPRING - 8, z), w * .8, PALE, w + 3, sides=12)
            for a in np.linspace(.3, math.pi - .3, 4):
                sc.ball((m + math.cos(a) * (w + 1), SPRING - 13, z + math.sin(a) * (w + 1)), 2.7, PALE)
            sc.box((m - w - 3, m + w + 3), (SPRING - 8, SPRING + 1), (z - 13, z + 13), CARVED)
    # Detrás: un corredor de arcos que se pierde, con luz al fondo.
    def depths(p, n):
        x, y = p[:, 0], p[:, 1] - 84
        q = np.maximum(np.maximum(np.abs(x) / HALF, y / (SPRING - 100)), -y / 84)   # 1 en la boca, 0 al fondo
        d = 1 / np.clip(q, .09, 1)
        floor = (-y / 84 >= q - 1e-6)
        side = np.where(np.abs(x) / HALF >= q - 1e-6, y / 26 / np.clip(q, .09, 1), x / 30 / np.clip(q, .09, 1))
        rib = (d * .9) % 1 < .3
        brick = ((side % 1 < .1) | ((d * 3 + np.floor(side) * .5) % 1 < .1)) & ~rib
        tone = np.where(rib[:, None], (128, 108, 140), np.where(floor[:, None], (104, 84, 112), (92, 76, 112))) * np.where(brick, .62, 1.0)[:, None]
        torch = np.exp(-(((d * .9) % 1 - .62) / .16) ** 2) * np.exp(-((np.abs(y - 16 * q)) / (26 * q + 4)) ** 2) * (np.abs(x) / HALF >= q - 1e-6)
        haze = np.clip(1.25 - q * 1.5, 0, 1)[:, None] ** 1.4
        out = tone * (.2 + .5 * k * (1 - q)[:, None] + .16 * k) + np.array((255, 150, 66)) * (torch * (.35 + .4 * k))[:, None]
        out = out * (1 - haze) + np.array((214, 104, 196)) * haze * (.3 + .7 * k)
        return np.floor(out / 9) * 9
    depths.lit = True
    sc.quad((-HALF, 0, -60), (HALF, 0, -60), (HALF, SPRING, -60), (-HALF, SPRING, -60), depths)
    # Dintel con los tres huecos en forma de estrella.
    sc.box((-HALF, HALF), (SPRING - 30, SPRING + 2), (-14, 5), CARVED)
    for y0 in (SPRING - 31, SPRING + 1):
        sc.box((-HALF, HALF), (y0, y0 + 3.4), (-14, 8), PALE)
    for x in (-52, 0, 52):
        sc.ring((x, SPRING - 13, 5.4), (0, 0, 1), 13.5, 1.9, GOLD, steps=22, sides=6)
        c = [(x + math.sin(i * math.pi / 5) * (11 if i % 2 == 0 else 4.9), SPRING - 13 + math.cos(i * math.pi / 5) * (11 if i % 2 == 0 else 4.9), 5.9) for i in range(10)]
        part = sc.new()
        for i in range(10):
            sc.quad((x, SPRING - 13, 5.9), c[i], c[(i + 1) % 10], (x, SPRING - 13, 5.9), HOLE, part)
    # Tímpano: tracería sobre piedra oscura.
    back = masonry((92, 84, 96), (112, 92, 90), (20, 13), seed=44)
    ts = np.linspace(.0, 1, 25)
    for a, b in zip(ts, ts[1:]):
        A, B = ogive(HALF, a), ogive(HALF, b)
        sc.quad((A[0], SPRING, -8), (B[0], SPRING, -8), (*B, -8), (*A, -8), back)
    for s in (-1, 1):
        pts = [(s * 46 + math.cos(t) * 34, SPRING + 38 + math.sin(t) * 34, -4) for t in np.linspace(0, math.tau, 25)]
        sc.line(pts, 3.4, PALE)
        for i in range(4):
            a = i * math.pi / 2 + math.pi / 4
            sc.ring((s * 46 + math.cos(a) * 14, SPRING + 38 + math.sin(a) * 14, -4), (0, 0, 1), 11, 2.2, PALE, steps=14, sides=6)
        sc.ball((s * 46, SPRING + 38, -4), 4.4, GOLD)
    sc.ring((0, SPRING + 94, -4), (0, 0, 1), 25, 3.6, PALE, steps=24, sides=6)
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6
        sc.ring((math.cos(a) * 13, SPRING + 94 + math.sin(a) * 13, -4), (0, 0, 1), 7.4, 1.9, PALE, steps=12, sides=6)
    # Dos hojas de roble con herrajes: giran hacia dentro.
    top = SPRING - 31
    for s in (-1, 1):
        t = k * 1.24
        c, si = math.cos(t), math.sin(t)
        at = lambda u, y, z=0: (s * (HALF - 1 - u * c - z * si), y, -4 - u * si + z * c)   # u: distancia al gozne
        edges = np.linspace(0, HALF - 2, 7)
        for i, (a, b) in enumerate(zip(edges, edges[1:])):
            tone = rgb(132, 82, 50) * (.8 + .3 * ((i * 5 + (s > 0)) % 4) / 3)
            wood = lambda p, n, tone=tone, i=i: tone * (.74 + .3 * grain(p[:, 0] / 3 + i * 9, p[:, 1] / 26, 5) + .16 * (noise(p[:, 0] / 5, p[:, 1] / 30, 7 + i) > .62))[:, None]
            sc.quad(at(a + .9, 2), at(b - .9, 2), at(b - .9, top), at(a + .9, top), wood)
            sc.quad(at(b - .9, 2, 0), at(b + .9, 2, -1.6), at(b + .9, top, -1.6), at(b - .9, top, 0), HOLE)
        for y in (10, 62, 118, 168):
            part = sc.quad(at(0, y, 2.6), at(76, y + 1.5, 2.6), at(76, y + 8.5, 2.6), at(0, y + 11, 2.6), IRON)
            for u in (8, 24, 40, 56, 70):
                sc.ball(at(u, y + 5.4, 3), 2.7, IRON)
            for e in (-1, 1):
                sc.line([at(74 + 9 * math.sin(q), y + 5 + e * (9 - 9 * math.cos(q)), 3) for q in np.linspace(0, 2.6, 9)], 1.7, IRON)
            sc.tube(at(1, y - 3, 4), at(1, y + 14, 4), 3.6, IRON)
        # Aldaba grande.
        sc.ball(at(76, 101, 4), 7, IRON)
        sc.ring(at(76, 90, 7), (s * si, 0, c), 11, 2.3, GOLD, steps=20, sides=7)
        if k < .35:
            sc.box(tuple(sorted((s * .6, s * 5))), (2, top), (-3, 0), IRON)
    for s in (-1, 1):
        king(sc, s)
        # Farol colgado del contrafuerte, encima del rey.
        m = s * 180
        sc.tube((m, 262, 6), (m, 262, 34), 2, IRON)
        sc.line([(m, 262, 32), (m, 252, 32)], 1.2, IRON)
        sc.tube((m, 252, 32), (m, 244, 32), 2, IRON, 13, sides=6)
        sc.tube((m, 243, 32), (m, 216, 32), 10, glow(rgb(255, 176, 84)), 7.4, sides=6)
        for a in np.linspace(0, math.tau, 7)[:-1]:
            sc.line([(m + math.cos(a) * 10.6, 243, 32 + math.sin(a) * 10.6), (m + math.cos(a) * 8, 216, 32 + math.sin(a) * 8)], 1.1, IRON)
        sc.tube((m, 217, 32), (m, 212, 32), 9.5, IRON, 5, sides=6)
    # Losas del umbral, gastadas por el centro.
    sc.box((-HALF - 4, HALF + 4), (0, 4), (-10, 30), PALE)
    return sc.finish(150, ink=(15, 12, 20))


def cell(i):
    return door((i / 7) ** 1.15)


if __name__ == '__main__':
    page = Image.new('RGBA', (W * 4, H * 2))
    with ProcessPoolExecutor(4) as pool:
        for i, im in enumerate(pool.map(cell, range(8))):
            page.paste(im, (i % 4 * W, i // 4 * H))
    page.save(HERE / 'puerta-velada.webp', lossless=True, method=6)
    print((HERE / 'puerta-velada.webp').stat().st_size)
