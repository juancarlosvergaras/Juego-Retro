"""Piezas sueltas del nivel secreto de «La obra».

    python assets/sprites/build-guarida-piezas.py

  guarida-puerta-8.webp    8 celdas de 168 × 122: el vano de la planta baja con su persiana, de cerrada (0) a
                           abierta (7). El umbral está 6 px por encima del borde inferior y el hueco, centrado en x=60.
  lanzador-telarana-8.webp 8 celdas de 48 × 48: el lanzador de telaraña, girando.
  guarida-pata.webp        118 × 56: la pata que pierde la Viuda al herirse.
  guarida-velo-6.webp      6 celdas de 90 × 212: la tela que cierra la guarida, tejiéndose.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, masonry, paint, flat, glow, rgb  # noqa: E402
LOOK = dict(sun=(-.3, .8, .55), warm=(.96, .92, .84), cool=(.46, .47, .54), rim=(.7, .55, .5))


def door(i):
    k = i / 7
    sc = Scene(168, 122, (60, 116), yaw=0, pitch=5, **LOOK)
    wall = masonry((126, 124, 118), (136, 128, 116), (40, 28), seed=12)
    iron, rust = paint((104, 100, 112), 0, rust=.45, seed=3), paint((136, 92, 58), 20, rust=.6, seed=7)
    # Fondo del pasillo: negro con una tubería y una lámpara lejana.
    sc.box((-34, 34), (0, 72), (-34, -32), flat(rgb(22, 19, 30)))
    sc.box((-34, -30), (0, 72), (-34, 0), masonry((62, 56, 66), (76, 60, 60), (16, 12), seed=5))
    sc.box((30, 34), (0, 72), (-34, 0), masonry((62, 56, 66), (76, 60, 60), (16, 12), seed=6))
    sc.tube((-30, 60, -22), (30, 60, -22), 3, rust, sides=10)
    sc.ball((-12, 50, -28), 2.6, glow(rgb(222, 120, 66)))
    sc.box((-34, 34), (-2, 0), (-34, 6), flat(rgb(74, 66, 66)))
    # Muro y marco de hierro.
    sc.box((-59, -34), (0, 112), (-6, 0), wall)
    sc.box((34, 107), (0, 112), (-6, 0), wall)
    sc.box((-59, 107), (72, 112), (-6, 0), wall)
    for x in (-39, 33):
        sc.box((x, x + 6), (0, 76), (0, 5), iron)
    sc.box((-42, 42), (70, 81), (0, 9), rust)
    for x in (-30, -10, 10, 30):
        sc.ball((x, 75.5, 9.5), 1.5, iron)
    # Persiana: láminas que suben y se enrollan en la caja.
    low = 68 * k
    y = low
    while y < 70:
        top = min(70, y + 7)
        sc.box((-33, 33), (y, top - 1.2), (-2, 1), iron)
        y += 7
    if k < 1:
        sc.box((-33, 33), (low, low + 4), (-1, 3), rust)
    im = sc.finish(90, ink=(14, 12, 18))
    d = ImageDraw.Draw(im, 'RGBA')
    # Hebras en las esquinas: la única pista de lo que hay dentro.
    for cx, a0, a1 in ((27, .05, 1.5), (93, 1.64, 3.1)):
        pts = [(cx + math.cos(a) * r, 47 + math.sin(a) * r) for a, r in zip(np.linspace(a0, a1, 6), (24, 21, 26, 20, 25, 22))]
        for p in pts:
            d.line([(cx, 47), p], fill=(206, 208, 218, 190))
        for q in (.36, .66, .94):
            d.line([(cx + (x - cx) * q, 47 + (y - 47) * q) for x, y in pts], fill=(206, 208, 218, 150))
    return im


def launcher(i):
    a = i / 8 * math.tau
    sc = Scene(48, 48, (24, 25), yaw=0, pitch=16, scale=1.4, **LOOK)
    turn = lambda x, y, z: (x * math.cos(a) + z * math.sin(a), y, -x * math.sin(a) + z * math.cos(a))
    steel, dark, silk = paint((132, 138, 156), 0, seed=4), paint((70, 66, 84), 14, seed=6), flat(rgb(232, 234, 240))
    # Muñequera con carrete de seda y dos boquillas.
    sc.tube(turn(-11, -5, 0), turn(9, -5, 0), 5.4, dark, 6.2, sides=16)
    for x in (-9, -1, 7):
        sc.ring(turn(x, -5, 0), turn(1, 0, 0), 6, 1.3, steel, steps=16, sides=6)
    sc.tube(turn(-6, 4, -5), turn(-6, 4, 5), 6.4, silk, sides=18)
    for z in (-5.6, 5.6):
        sc.tube(turn(-6, 4, z), turn(-6, 4, z * 1.18), 7.6, steel, sides=18)
    for z in (-3, 3):
        sc.tube(turn(4, 1.5, z), turn(17, 2.5, z), 2.1, steel, 1.5, sides=10)
        sc.ball(turn(17.5, 2.5, z), 1.8, silk)
    sc.ball(turn(2, 5.4, 0), 2.5, glow(rgb(236, 64, 48)))
    return sc.finish(48, ink=(12, 10, 18))


def veil(i):
    rng, k = np.random.default_rng(9), (i + 1) / 6
    im = Image.new('RGBA', (90, 212))
    d = ImageDraw.Draw(im)
    cx, cy, ends = 44, 104, []
    for a in np.linspace(0, math.tau, 22)[:-1]:
        c, s = math.cos(a), math.sin(a)
        far = min(abs(43 / c) if abs(c) > .01 else 999, abs(103 / s) if abs(s) > .01 else 999)
        ends.append((cx + c * far, cy + s * far))
    for n, (x, y) in enumerate(ends):
        if n / len(ends) < k * 1.6:
            for w, tone in ((3, (24, 22, 34, 200)), (1, (226, 230, 240, 255))):
                d.line([(cx, cy), (x, y)], fill=tone, width=w)
    rings = 13
    for r in range(1, round(rings * k) + 1):
        q = (r / rings) ** .9
        loop = [(cx + (x - cx) * q * .97, cy + (y - cy) * q * .97) for x, y in ends]
        for p, o in zip(loop, loop[1:] + loop[:1]):
            m = ((p[0] + o[0]) / 2 * .93 + cx * .07, (p[1] + o[1]) / 2 * .93 + cy * .07)
            d.line([p, m, o], fill=(204, 210, 226, 235), width=1)
    if i == 5:
        for _ in range(26):
            x, y = rng.integers(8, 82), rng.integers(8, 204)
            d.rectangle([x, y, x + 1, y + 1], fill=(244, 246, 250, 255))
    return im


def leg():
    import importlib.util
    spec = importlib.util.spec_from_file_location('aranas', HERE / 'build-aranas.py')
    A = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(A)
    look = A.KINDS['reina'][4]
    sc = Scene(118, 56, (59, 40), yaw=20, pitch=12, **A.LOOK)
    A.limb(sc, [(-46, 0, 0), (-8, 24, 4), (26, 8, 6), (50, -4, 8)], (10.5, 8, 5.6, 1.4), A.hide(tuple(v * 1.16 for v in look['skin']), look['mark'], 11), flat(rgb(*look['joint'])))
    sc.ball((-48, -1, 1), 8.4, glow(rgb(150, 236, 88)))
    return sc.finish(48, ink=(12, 8, 16))


def sheet(name, cells):
    w, h = cells[0].size
    page = Image.new('RGBA', (w * len(cells), h))
    for i, im in enumerate(cells):
        page.paste(im, (i * w, 0))
    page.save(HERE / name, lossless=True, method=5)
    print(name, page.size, (HERE / name).stat().st_size)


def main():
    with Pool(8) as pool:
        doors, guns = pool.map_async(door, range(8)), pool.map_async(launcher, range(8))
        sheet('guarida-puerta-8.webp', doors.get())
        sheet('lanzador-telarana-8.webp', guns.get())
    sheet('guarida-velo-6.webp', [veil(i) for i in range(6)])
    sheet('guarida-pata.webp', [leg()])


if __name__ == '__main__':
    main()
