"""Piezas nuevas de la misión 10: el bombardero Ala Negra, sus minas aéreas y las cápsulas de suministro.

    python assets/sprites/build-ala-negra.py [carpeta de vistas previas]

  assets/sprites/ala-negra.webp        bombardero visto por detrás: dos cuadros enteros y dos dañados (4 de 340×150)
  assets/sprites/mina-aerea-4.webp     mina con globo y luz (4 de 64×96)
  assets/sprites/capsula-cenit.webp    cápsula de suministro: casco y turbo, de lado y desde arriba (4 de 72×96)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, rgb, paint, stripes  # noqa: E402

HERE = Path(__file__).parent
DUSK = dict(sun=(-.4, .74, .54), warm=(1.14, .9, .86), cool=(.38, .36, .58), rim=(1.0, .5, .56))
STEEL, DARK, RED = (74, 74, 92), (46, 44, 62), (166, 44, 52)


def wing(k):
    """Se ve la cola: +z mira hacia quien persigue."""
    hurt, beat = k > 1, k % 2
    sc = Scene(340, 150, (170, 84), yaw=0, pitch=13, **DUSK)
    skin, dark = paint(STEEL, 17, True, .1 + .5 * hurt, 3), paint(DARK, 13, True, .1 + .4 * hurt, 5)
    # Ala volante en dientes de sierra, más gruesa en el centro.
    prof = [(0, 0, 15), (34, 1, 13), (78, 4, 8), (122, 9, 5), (156, 15, 1.4)]
    for s in (-1, 1):
        for (x0, y0, t0), (x1, y1, t1) in zip(prof, prof[1:]):
            a, b = s * x0, s * x1
            back0, back1 = 34 - x0 * .16, 34 - x1 * .16
            front0, front1 = -62 + x0 * .42, -62 + x1 * .42
            sc.quad((a, y0 + t0, front0 * .4), (b, y1 + t1, front1 * .4), (b, y1 + t1 * .5, back1), (a, y0 + t0 * .5, back0), skin, None, [(s * .05, 1, .25)] * 4)
            sc.quad((a, y0 + t0 * .5, back0), (b, y1 + t1 * .5, back1), (b, y1 - t1 * .5, back1), (a, y0 - t0 * .5, back0), dark, None, [(0, .1, 1)] * 4)
            sc.quad((a, y0 - t0 * .5, back0), (b, y1 - t1 * .5, back1), (b, y1 - t1, front1 * .4), (a, y0 - t0, front0 * .4), flat(rgb(30, 28, 44)), None, [(0, -1, .2)] * 4)
        sc.box((min(s * 40, s * 116), max(s * 40, s * 116)), (3, 6), (30, 34), flat(rgb(*RED)))
        # Derivas, motores con tobera y luces de punta.
        sc.quad((s * 50, 9, 22), (s * 66, 42, 34), (s * 71, 42, 38), (s * 58, 9, 34), skin)
        sc.quad((s * 58, 9, 34), (s * 71, 42, 38), (s * 69, 42, 40), (s * 54, 9, 37), flat(rgb(*RED)))
        for x in (26, 62):
            y = 2 + x * .06
            sc.tube((s * x, y, -10), (s * x, y, 34), 11, dark, sides=18)
            sc.tube((s * x, y, 34), (s * x, y, 41), 10, flat(rgb(88, 84, 96)), r2=8.4, sides=18)
            lit = not (hurt and s > 0 and x == 62)
            sc.tube((s * x, y, 41), (s * x, y, 42), 7.2, glow(rgb(190, 120, 255)) if lit else flat(rgb(26, 20, 30)), sides=18)
            if lit:
                sc.tube((s * x, y, 42), (s * x, y, 43), 4 + beat, glow(rgb(240, 220, 255)), sides=14)
        sc.ball((s * 155, 16, 10), 3, glow(rgb(255, 84, 84) if s < 0 else rgb(110, 240, 160)))
    # Joroba, torreta de cola y bodega de minas.
    sc.tube((0, 13, -26), (0, 13, 26), 17, skin, r2=13, sides=20)
    sc.box((-9, 9), (24, 30), (-14, 16), glow(rgb(255, 120, 96)) if beat else flat(rgb(150, 60, 56)))
    sc.ball((0, 9, 32), 9.4, paint((98, 94, 108), 0, False, .2, 7))
    for x in (-3.4, 3.4):
        sc.tube((x, 9, 38), (x, 8, 56), 2, flat(rgb(36, 34, 46)), sides=8)
    sc.box((-17, 17), (-17, -9), (0, 30), stripes((214, 158, 60), (40, 36, 48), 6))
    sc.box((-12, 12), (-16, -11), (30, 31.4), flat(rgb(14, 12, 20)))
    if hurt:
        for x, y in ((62, 7), (-22, 10), (-96, 8), (104, 8), (12, 16)):
            sc.ball((x, y, 35), 7, flat(rgb(18, 14, 20)))
            sc.ball((x + 1, y, 40), 3, glow(rgb(255, 150, 60)))
    return sc.finish(120, ink=(16, 12, 24))


def mine(k):
    sc = Scene(64, 96, (32, 72), yaw=k * 10, pitch=8, **DUSK)
    for i in range(7):
        a, b = i / 7 * math.pi, (i + 1) / 7 * math.pi
        sc.tube((0, 34 + 18 * -math.cos(a), 0), (0, 34 + 18 * -math.cos(b), 0), 16 * math.sin(a) + .4, paint((150, 60, 72) if i % 2 else (196, 178, 168), 0, False, .1, i), r2=16 * math.sin(b) + .4, sides=18)
    for a in range(4):
        x, z = 7 * math.cos(a * 1.57), 7 * math.sin(a * 1.57)
        sc.line([(x * 1.5, 22, z * 1.5), (x * .6, 8, z * .6)], .8, flat(rgb(60, 52, 60)))
    sc.ball((0, -2, 0), 10, paint((82, 78, 96), 0, False, .3, 4))
    for i in range(8):
        a = i / 8 * math.tau
        sc.tube((8 * math.cos(a), -2 + 8 * math.sin(a), 3), (14 * math.cos(a), -2 + 14 * math.sin(a), 4), 2, flat(rgb(196, 160, 84)), r2=1, sides=8)
    sc.ball((0, -2, 9), 4, glow(rgb(255, 96, 70) if k % 2 == 0 else rgb(120, 40, 44)))
    return sc.finish(80, ink=(16, 12, 24))


def capsule(k):
    turbo, top = k % 2, k > 1
    tone, sign = ((58, 104, 138), (255, 208, 96)) if turbo else ((222, 218, 206), (206, 54, 50))
    cloth = ((236, 170, 74), (240, 232, 214)) if turbo else ((92, 182, 130), (240, 236, 222))
    sc = Scene(72, 96, (36, 78 if not top else 48), yaw=20, pitch=8 if not top else 88, **DUSK)
    for i in range(12):
        a, b = i / 12 * math.tau, (i + 1) / 12 * math.tau
        for (r0, y0), (r1, y1) in (((0, 60), (16, 56)), ((16, 56), (28, 44))):
            sc.quad((r0 * math.cos(a), y0, r0 * math.sin(a)), (r0 * math.cos(b), y0, r0 * math.sin(b)), (r1 * math.cos(b), y1, r1 * math.sin(b)), (r1 * math.cos(a), y1, r1 * math.sin(a)), flat(rgb(*cloth[i % 2])), None, [(math.cos(a) * .5, 1, math.sin(a) * .5)] * 4)
    if not top:
        for i in range(6):
            a = i / 6 * math.tau
            sc.line([(27 * math.cos(a), 44, 27 * math.sin(a)), (6 * math.cos(a), 16, 6 * math.sin(a))], .7, flat(rgb(70, 60, 66)))
        sc.box((-11, 11), (-8, 14), (-10, 10), paint(tone, 11, True, .15, 3), taper=1)
        if turbo:
            for a, b, c in (((3, 12), (-6, 2), (1, 2)), ((-2, -6), (6, 5), (-1, 5))):
                sc.quad((*a, 11), (*b, 11), (*c, 11), (*c, 11), glow(rgb(*sign)), None, [(0, 0, 1)] * 4)
        else:
            sc.box((-2.4, 2.4), (-5, 11), (10, 11.4), flat(rgb(*sign)))
            sc.box((-8, 8), (.6, 5.4), (10, 11.4), flat(rgb(*sign)))
        sc.ball((0, -10, 0), 3, glow(rgb(120, 250, 180)))
    else:
        if turbo:
            sc.box((-3, 3), (61, 62), (-12, 12), glow(rgb(80, 120, 150)))
        else:
            sc.box((-3, 3), (61, 62), (-12, 12), glow(rgb(*sign)))
            sc.box((-12, 12), (61, 62), (-3, 3), glow(rgb(*sign)))
    return sc.finish(80, ink=(16, 12, 24))


def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    with Pool(8) as pool:
        for make, count, name in ((wing, 4, 'ala-negra'), (mine, 4, 'mina-aerea-4'), (capsule, 4, 'capsula-cenit')):
            cells = pool.map(make, range(count))
            w, h = cells[0].size
            page = Image.new('RGBA', (w * count, h))
            for i, im in enumerate(cells):
                page.paste(im, (i * w, 0))
            page.save(HERE / (name + '.webp'), 'WEBP', lossless=True, quality=100, method=6)
            print(name, page.size)
            if shots:
                back = Image.new('RGBA', page.size, (70, 84, 130, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'a-{name}.png')


if __name__ == '__main__':
    main()
