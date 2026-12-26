"""Piezas del delta (misión 09): lo que hay en el río además de las lanchas, y los objetos de la torre.

    python assets/sprites/build-delta-trafico.py [carpeta de vistas previas] [piezas…]

  assets/sprites/puente-delta.webp        puente levadizo visto de frente (1 de 760×330)
  assets/sprites/vigia-delta.webp         torre de vigía: quieta, disparando y rota (3 de 130×210)
  assets/sprites/flotantes-delta.webp     balsa de combustible (2), caja de casco y caja de turbo (4 de 104×96)
  assets/sprites/gabarra-delta.webp       gabarras amarradas: contenedores y draga (2 de 320×170)
  assets/sprites/torre-objetos.webp       barril, válvula abierta y cerrada, armario cerrado y abierto (5 de 64×72)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, rgb, paint, planks, stone, picture, stripes  # noqa: E402

HERE = Path(__file__).parent
SUNSET = dict(sun=(-.5, .58, .64), warm=(1.2, .92, .72), cool=(.4, .36, .54), rim=(1.0, .56, .34))
RUST, STEEL, DARK, YELLOW = (142, 74, 52), (118, 112, 122), (62, 56, 72), (222, 166, 58)


def bridge(_):
    sc = Scene(760, 330, (380, 300), yaw=0, pitch=0, **SUNSET)
    iron, beam = paint(RUST, 26, True, .6, 4), paint((96, 84, 104), 20, True, .5, 7)
    for s in (-1, 1):
        # Torres de piedra con garita y contrapeso; el vano libre queda en medio.
        x = s * 262
        sc.box((x - 44, x + 44), (-30, 96), (-30, 30), stone((112, 98, 112), seed=5 + s), taper=5)
        sc.box((x - 50, x + 50), (-30, -6), (-36, 36), stone((74, 70, 88), seed=9))
        sc.box((x - 38, x + 38), (96, 232), (-22, 22), iron, taper=6)
        for y in range(104, 226, 40):
            sc.line([(x - 34, y, 23), (x + 34, y + 38, 23)], 3, beam)
            sc.line([(x + 34, y, 23), (x - 34, y + 38, 23)], 3, beam)
            sc.box((x - 39, x + 39), (y - 3, y + 3), (20, 26), beam)
        sc.box((x - 46, x + 46), (228, 240), (-28, 28), beam)
        sc.box((x - 26, x + 26), (240, 266), (-18, 18), paint((156, 72, 54), 13, True, .4, 3))
        for q in (-14, 2):
            sc.box((x + q, x + q + 12), (246, 258), (18, 19.5), glow(rgb(255, 208, 116)))
        sc.box((x - 30, x + 30), (266, 271), (-22, 22), beam)
        sc.tube((x, 271, 0), (x, 290, 0), 2, flat(STEEL), sides=6)
        sc.ball((x, 292, 0), 4.6, glow(rgb(255, 92, 72)))
        sc.box((x - 20, x + 20), (22, 62), (30, 33), stripes(YELLOW, (44, 40, 52), 9))
        for k in range(3):
            sc.box((x - 30 + k * 24, x - 18 + k * 24), (70, 84), (29, 31), glow(rgb(255, 196, 104)) if k != 1 else flat(rgb(40, 34, 48)))
        # Tramo de carretera hacia la orilla.
        a, b = (x + s * 40, s * 400)
        sc.box((min(a, b), max(a, b)), (120, 138), (-20, 20), beam)
        for q in range(5):
            u = x + s * (52 + q * 24)
            sc.line([(u, 138, 18), (u + s * 12, 164, 18), (u + s * 24, 138, 18)], 2.4, iron)
        sc.box((min(a, b), max(a, b)), (162, 167), (16, 20), iron)
    # Tablero levantado: celosía entre las torres, con luces y señal.
    sc.box((-226, 226), (168, 186), (-18, 18), beam)
    sc.box((-226, 226), (218, 225), (-16, 16), iron)
    for k in range(12):
        x = -220 + k * 36.7
        sc.line([(x, 186, 15), (x + 18.3, 218, 15), (x + 36.7, 186, 15)], 3.2, iron)
        sc.ball((x + 18, 166, 16), 2.8, glow(rgb(255, 206, 120)))
    for s in (-1, 1):
        for q in (0, 10):
            sc.line([(s * (226 + q), 214, -4), (s * (236 + q * .4), 236, -4)], 1.6, flat((40, 36, 48)))
    sc.box((-62, 62), (172, 210), (18, 22), stripes(YELLOW, (44, 40, 52), 11))
    for s in (-1, 1):
        sc.tube((s * 34, 191, 22), (s * 34, 191, 26), 11, flat((34, 30, 42)), sides=18)
        sc.tube((s * 34, 191, 26), (s * 34, 191, 27), 7.6, glow(rgb(120, 240, 170)), sides=18)
    return sc.finish(170, ink=(18, 14, 26))


def lookout(k):
    sc = Scene(130, 210, (65, 200), yaw=14, pitch=4, **SUNSET)
    wreck = k == 2
    iron = paint((86, 78, 92) if not wreck else (60, 54, 62), 0, False, .7, 3)
    cab = paint((132, 52, 50) if not wreck else (70, 50, 50), 16, True, .5, 5)
    sc.box((-34, 34), (-8, 6), (-28, 28), stone((96, 86, 100), seed=6))
    for x in (-26, 26):
        for z in (-20, 20):
            sc.tube((x, 0, z), (x * .72, 112 if not wreck else 74, z * .72), 3.6, iron, sides=8)
    for y in (18, 58) if not wreck else (18,):
        for z in (20, -20):
            sc.line([(-25, y, z), (22, y + 38, z * .85)], 2, iron)
            sc.line([(25, y, z), (-22, y + 38, z * .85)], 2, iron)
        sc.box((-24, 24), (y + 37, y + 41), (-19, 19), iron)
    if not wreck:
        sc.box((-32, 32), (112, 118), (-28, 28), iron)
        sc.box((-26, 26), (118, 158), (-22, 22), cab)
        sc.box((-22, 22), (134, 150), (22, 23.6), flat(rgb(26, 24, 36)))
        sc.box((-32, 32), (158, 164), (-28, 28), paint((92, 40, 42), 8, False, .4, 6), taper=8)
        sc.tube((0, 130, 20), (0, 126, 48), 5.4, flat((44, 40, 52)), sides=12)
        sc.tube((0, 126, 48), (0, 125.4, 52), 4, glow(rgb(255, 214, 130) if k == 1 else rgb(150, 60, 44)), sides=12)
        sc.box((-15, 15), (119, 131), (22, 30), stripes(YELLOW, (44, 40, 52), 6))
        sc.tube((18, 164, 0), (18, 178, 0), 1.6, iron, sides=6)
        sc.ball((18, 181, 0), 5, glow(rgb(255, 86, 66)))
        for x in (-30, 30):
            sc.line([(x, 118, 26), (x, 129, 26)], 1.4, iron)
        if k == 1:
            for i in range(9):
                a = i / 9 * math.tau
                sc.tube((0, 125, 52), (14 * math.cos(a), 125 + 14 * math.sin(a), 56), 3, glow(rgb(255, 190, 90)), r2=.5, sides=6)
    else:
        sc.box((-24, 20), (70, 92), (-18, 16), cab)
        sc.box((-30, 8), (92, 97), (-20, 18), iron)
        for x, y in ((-8, 82), (10, 76)):
            sc.ball((x, y, 18), 8, flat(rgb(18, 15, 20)))
        sc.line([(20, 74, 10), (34, 40, 16), (30, 8, 18)], 2.4, iron)
    return sc.finish(110, ink=(18, 14, 26))


def floater(k):
    sc = Scene(104, 96, (52, 76), yaw=24, pitch=14, **SUNSET)
    wood = planks((152, 108, 68), 7, 2, 40, 5)
    for z in (-18, 0, 18):
        sc.tube((-34, 0, z), (34, 0, z), 6.4, flat((92, 66, 50)), sides=12)
    sc.box((-34, 34), (5, 9), (-25, 25), wood)
    if k < 2:
        for i, (x, z) in enumerate(((-17, -9), (9, -11), (-6, 11), (20, 9))):
            tone = [(196, 58, 44), (206, 72, 48), (188, 52, 42), (214, 142, 50)][i]
            sc.tube((x, 9, z), (x, 40, z), 10.5, paint(tone, 0, False, .45, 4 + i), sides=18)
            for y in (18, 30):
                sc.ring((x, y, z), (.001, 1, 0), 10.6, 1.3, flat((72, 30, 32)))
            sc.tube((x, 40, z), (x, 41, z), 9, flat((86, 40, 38)), sides=18)
        sc.quad((-15, 14, 22), (-6, 23, 22), (-15, 32, 22), (-24, 23, 22), flat(rgb(246, 198, 62)))
        sc.ball((9, 46, -11), 4.2, glow(rgb(255, 98, 66) if k == 0 else rgb(120, 40, 36)))
    else:
        tone, sign = ((226, 220, 204), (208, 52, 46)) if k == 2 else ((52, 96, 128), (255, 206, 92))
        sc.box((-23, 23), (9, 44), (-17, 17), paint(tone, 15, True, .25, 3), taper=1)
        sc.box((-24, 24), (22, 27), (16.4, 18.4), flat(DARK))
        for x in (-23.4, 23.4):
            sc.box((x - 2, x + 2), (9, 45), (-18, 18), flat(STEEL))
        if k == 2:
            sc.box((-4.5, 4.5), (14, 40), (17.4, 19), flat(rgb(*sign)))
            sc.box((-13, 13), (22.5, 31.5), (17.4, 19), flat(rgb(*sign)))
        else:
            for a, b, c in (((4, 41), (-9, 25), (1, 25)), ((-3, 14), (9, 30), (-1, 30))):
                sc.quad((*a, 19), (*b, 19), (*c, 19), (*c, 19), glow(rgb(*sign)), None, [(0, 0, 1)] * 4)
        sc.ball((0, 49, 0), 4.6, glow(rgb(120, 250, 180)))
    return sc.finish(100, ink=(18, 14, 26))


def barge(k):
    sc = Scene(320, 170, (160, 140), yaw=12, pitch=8, **SUNSET)
    hull = paint((92, 46, 48) if k == 0 else (50, 66, 84), 26, True, .8, 3)
    for z, n in ((34, 1), (-34, -1)):
        sc.quad((-126, -8, z), (126, -8, z), (138, 30, z), (-138, 30, z), hull, None, [(0, -.1, n)] * 4)
    sc.quad((126, -8, -34), (126, -8, 34), (138, 30, 34), (138, 30, -34), hull)
    sc.quad((-138, 30, 34), (138, 30, 34), (138, 30, -34), (-138, 30, -34), planks((112, 92, 80), 9, 2, 60, 6))
    sc.box((-139, 139), (24, 29), (34, 36), flat(YELLOW))
    for x in range(-110, 120, 44):
        sc.ring((x, 12, 36), (0, 0, 1), 8, 3.4, flat((34, 32, 42)))
    if k == 0:
        tones = [(172, 74, 50), (60, 104, 122), (196, 146, 62), (112, 116, 92), (150, 58, 58)]
        for i in range(5):
            x = -104 + i % 4 * 52
            y = 30 + (28 if i == 4 else 0)
            sc.box((x, x + 48), (y, y + 27), (-22, 24), paint(tones[i], 6, False, .5, 8 + i))
        write_box = Image.new('RGBA', (30, 14), (0, 0, 0, 0))
        d = ImageDraw.Draw(write_box)
        for i, word in enumerate(('111101101101111', '111101111001111')):
            for n, bit in enumerate(word):
                if bit == '1':
                    d.rectangle((6 + (i * 4 + n % 3) * 2, 2 + n // 3 * 2, 7 + (i * 4 + n % 3) * 2, 3 + n // 3 * 2), fill=(240, 226, 196))
        sc.quad((-46, 37, 24.6), (-16, 37, 24.6), (-16, 51, 24.6), (-46, 51, 24.6), picture(write_box, (-46, 51, 24.6), (1, 0, 0), (0, -1, 0), paint(tones[1], 6, False, .5, 9)))
    else:
        sc.box((64, 116), (30, 72), (-22, 22), paint((170, 156, 140), 18, True, .5, 5), taper=2)
        for q in range(3):
            sc.box((69 + q * 15, 79 + q * 15), (52, 63), (22, 23.4), glow(rgb(255, 206, 118)))
        sc.box((62, 118), (72, 76), (-25, 25), flat(DARK))
        sc.tube((96, 76, -6), (96, 100, -6), 6, paint(RUST, 0, False, .8, 4), sides=12)
        sc.box((-34, 4), (30, 54), (-18, 18), paint(YELLOW, 12, True, .6, 6), taper=3)
        sc.line([(-20, 52, 0), (-74, 112, 0), (-114, 92, 0)], 5, paint(YELLOW, 0, False, .6, 7))
        sc.line([(-114, 92, 0), (-114, 58, 0)], 1.4, flat((40, 36, 46)))
        sc.box((-124, -104), (42, 58), (-9, 9), flat(STEEL), taper=4)
        for i in range(5):
            sc.ball((-86 + i * 13, 32, -4 + i % 2 * 10), 11, stone((110, 92, 74), seed=i))
    return sc.finish(130, ink=(18, 14, 26))


def rig_prop(k):
    sc = Scene(64, 72, (32, 66), yaw=20, pitch=8, **SUNSET)
    if k == 0:
        sc.tube((0, 0, 0), (0, 32, 0), 11.5, paint((198, 52, 42), 0, False, .45, 4), sides=20)
        for y in (1, 11, 21, 31):
            sc.ring((0, y, 0), (.001, 1, 0), 11.6, 1.3, flat((96, 30, 32)))
        sc.quad((-1, 10, 13), (7, 18, 13), (-1, 26, 13), (-9, 18, 13), flat(rgb(248, 200, 62)))
        sc.box((-2.2, .2), (15, 22), (13, 14), flat(rgb(32, 24, 28)))
        sc.box((-2.2, .2), (12.4, 14), (13, 14), flat(rgb(32, 24, 28)))
    elif k in (1, 2):
        pipe = paint((150, 128, 112), 0, False, .7, 5)
        sc.tube((-6, 0, -8), (-6, 46, -8), 6, pipe, sides=14)
        sc.tube((-6, 24, -8), (-6, 24, 6), 4.6, pipe, sides=12)
        wheel = (214, 54, 44) if k == 1 else (92, 170, 110)
        sc.ring((-6, 24, 9), (0, 0, 1), 10, 2.3, flat(rgb(*wheel)))
        for i in range(4):
            a = i * math.pi / 4 + (0 if k == 1 else .4)
            sc.line([(-6 - 10 * math.cos(a), 24 - 10 * math.sin(a), 9), (-6 + 10 * math.cos(a), 24 + 10 * math.sin(a), 9)], 1.3, flat(rgb(*wheel)))
        sc.ball((-6, 24, 11), 2.6, flat(STEEL))
        sc.box((-13, 1), (44, 50), (-15, -1), flat(DARK))
        sc.ball((-6, 54, -8), 3.4, glow(rgb(255, 84, 60) if k == 1 else rgb(110, 240, 150)))
    else:
        body = paint((196, 60, 50), 0, True, .4, 6)
        sc.box((-17, 17), (0, 44), (-9, 9), body, taper=1)
        if k == 3:
            sc.box((-15, 15), (3, 41), (9, 10.6), paint((222, 214, 198), 0, False, .25, 7))
            sc.box((-3.6, 3.6), (13, 33), (10.6, 12), flat(rgb(208, 44, 40)))
            sc.box((-10, 10), (19.4, 26.6), (10.6, 12), flat(rgb(208, 44, 40)))
        else:
            sc.box((-14, 14), (3, 41), (8, 9.6), flat(rgb(34, 28, 36)))
            for y in (15, 28):
                sc.box((-14, 14), (y, y + 2), (4, 10), flat(STEEL))
            sc.box((-31, -15), (3, 41), (8, 10), paint((222, 214, 198), 0, False, .25, 7))
        sc.ball((0, 48, 0), 3, glow(rgb(120, 250, 180)) if k == 3 else flat(DARK))
    return sc.finish(90, ink=(18, 14, 26))


JOBS = {'puente': (bridge, [0], 'puente-delta.webp'), 'vigia': (lookout, range(3), 'vigia-delta.webp'), 'flotantes': (floater, range(4), 'flotantes-delta.webp'),
        'gabarra': (barge, range(2), 'gabarra-delta.webp'), 'objetos': (rig_prop, range(5), 'torre-objetos.webp')}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(8) as pool:
        running = [(name, pool.map_async(JOBS[name][0], list(JOBS[name][1]), 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, path = work.get(), HERE / JOBS[name][2]
            w, h = cells[0].size
            page = Image.new('RGBA', (w * len(cells), h))
            for i, im in enumerate(cells):
                page.paste(im, (i * w, 0))
            page.save(path, 'WEBP', lossless=True, quality=100, method=6)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (110, 92, 112, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'd-{name}.png')


if __name__ == '__main__':
    main()
