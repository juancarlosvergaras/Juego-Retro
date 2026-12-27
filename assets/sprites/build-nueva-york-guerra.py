"""Piezas de guerra para Nueva York (misión 08): lo que tapa las uniones, lo que se rompe y lo que ataca.

    python assets/sprites/build-nueva-york-guerra.py [carpeta de vistas previas] [piezas…]

  assets/worlds/mission-08/andamio.webp    andamio de obra que cubre la unión de dos tramos (2 de 200×720)
  assets/sprites/calle-objetos.webp        boca de riego entera y rota, bombonas, carrito entero y roto (5 de 100×120)
  assets/sprites/dron-asalto.webp          dron de asalto: 8 giros de hélice (8 de 92×56)
  assets/sprites/blindado.webp             blindado del Consorcio: 4 de marcha y la chatarra (5 de 270×150)
  assets/sprites/blindado-torre.webp       su torreta, suelta para poder apuntar (1 de 130×44)
  assets/sprites/escombros-calle.webp      escombros y cráter (3 de 170×46)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb, paint, planks, stone, picture, stripes  # noqa: E402

HERE = Path(__file__).parent
WORLD = HERE.parent / 'worlds' / 'mission-08'
DUSK = dict(sun=(-.46, .66, .6), warm=(1.12, .94, .74), cool=(.38, .38, .52), rim=(1.0, .62, .36))
RED, STEEL, DARK, BRASS = (158, 44, 40), (112, 110, 116), (58, 56, 64), (196, 150, 76)
FONT = {'0': '111101101101111', '9': '111101111001111', 'L': '100100100100111', 'O': '111101101101111', 'T': '111010010010010',
        'E': '111100110100111', 'V': '101101101101010', 'I': '111010010010111', 'S': '111100111001111', 'B': '110101110101110',
        'U': '101101101101111', 'C': '111100100100111', 'A': '010101111101101', ' ': '000000000000000', 'H': '101101111101101'}


def write(d, word, x, y, color, k=1):
    for i, ch in enumerate(word):
        for n, bit in enumerate(FONT[ch]):
            if bit == '1':
                px, py = x + (i * 4 + n % 3) * k, y + n // 3 * k
                d.rectangle((px, py, px + k - 1, py + k - 1), fill=color)


def net(seed, tone):
    """Malla de obra: trama, pliegues y rotos por donde se ve la fachada oscura."""
    tone = np.array(tone, float)

    def mat(p, n):
        u, v = p[:, 0], p[:, 1]
        fold = .74 + .34 * noise(u / 9 + v / 60, v / 70, seed)
        c = tone * fold[:, None]
        c = np.where(((np.mod(u + v, 5) < 1) | (np.mod(u - v, 5) < 1))[:, None], c * .74, c)
        hole = grain(u / 24, v / 30, seed + 5) > .74
        c = np.where(hole[:, None], rgb(34, 28, 36) * (.8 + .5 * noise(u / 3, v / 3, seed))[:, None], c)
        return c
    return mat


def scaffold(k):
    sc = Scene(200, 720, (100, 712), yaw=0, pitch=0, **DUSK)
    pipe, half = paint((150, 146, 140), 0, False, .55, 3), 74
    tone = ((40, 92, 98), (138, 66, 44))[k]
    for level in range(6):
        y0, y1 = 104 + level * 104, 104 + (level + 1) * 104
        if level != 1:
            sc.quad((-half + 4, y0 + 6, -6), (half - 4, y0 + 6, -6), (half - 4, y1 - 3, -6), (-half + 4, y1 - 3, -6), net(7 + level + k * 9, tone))
        else:
            sc.quad((-half + 4, y0, -8), (half - 4, y0, -8), (half - 4, y1, -8), (-half + 4, y1, -8), stone((74, 56, 52), seed=12 + k))
            for q in range(3):
                sc.box((-52 + q * 38, -30 + q * 38), (y0 + 24, y0 + 74), (-8, -6), glow(rgb(236, 176, 92)) if (q + k) % 2 else flat(rgb(30, 28, 40)))
        # Plataforma de tablones con rodapié.
        sc.box((-half - 6, half + 6), (y0 - 5, y0), (-8, 16), planks((216, 166, 100) if level < 2 else (158, 116, 72), 6, 1, 40, 5 + level))
        sc.box((-half - 6, half + 6), (y0, y0 + 8), (14, 16), stripes((232, 182, 62), (46, 42, 46), 10, 1) if level < 2 else planks((132, 92, 58), 8, 1, 52, 9 + level))
        for s in (-1, 1):
            a = (-half * s, y0 + 4, 12)
            sc.tube(a, (half * s * (.2 if level % 2 else 1), y1 - 6, 12), 1.7, pipe, sides=8)
        sc.tube((-half, y0 + 46, 13), (half, y0 + 46, 13), 1.6, pipe, sides=8)
    for x in (-half, -2, half):
        sc.tube((x, 0, 13), (x, 728, 13), 2.8, pipe, sides=10)
        for level in range(7):
            sc.box((x - 4, x + 4), (100 + level * 104, 107 + level * 104), (10, 18), flat(rgb(92, 84, 82)))
        sc.box((x - 9, x + 9), (0, 4), (6, 20), planks((120, 84, 54), 5, 0, 30, 4))
    # Valla de madera al pie, con carteles, y una guirnalda de bombillas.
    page = Image.new('RGBA', (148, 92), (*[(54, 88, 96), (96, 70, 52)][k], 255))
    d = ImageDraw.Draw(page)
    for x in range(0, 148, 24):
        d.line((x, 0, x, 92), fill=(28, 44, 50))
    # Los carteles van entre los postes, que si no les tapan las letras.
    for i, (x, c, lines) in enumerate(((6, (214, 200, 168), ('SE', 'BUSCA')), (84, (188, 56, 46), ('LOTE', '09')))):
        d.rectangle((x, 16 + i % 2 * 5, x + 36, 72 + i % 2 * 5), fill=c, outline=(30, 26, 30))
        ink = (40, 30, 34) if i != 1 else (250, 232, 196)
        write(d, lines[0], x + 5, 24 + i % 2 * 5, ink, 2)
        write(d, lines[1], x + (3 if len(lines[1]) > 4 else 9), 40 + i % 2 * 5, ink, 1 if len(lines[1]) > 4 else 2)
        d.polygon(((x + 28, 72 + i % 2 * 5), (x + 36, 62 + i % 2 * 5), (x + 36, 72 + i % 2 * 5)), fill=(54, 88, 96))
    wood = picture(page, (-74, 94, 9), (1, 0, 0), (0, -1, 0))
    sc.quad((-74, 3, 9), (74, 3, 9), (74, 94, 9), (-74, 94, 9), wood)
    sc.box((-80, 80), (94, 99), (0, 22), planks((168, 124, 78), 6, 1, 40, 21))
    for i in range(9):
        x = -70 + i * 17.5
        sc.ball((x, 88 - 4 * math.sin((i % 3) / 2 * math.pi), 20), 2.6, glow(rgb(255, 214, 130)))
    return sc.finish(170, ink=(16, 13, 20))


def prop(k):
    sc = Scene(100, 120, (50, 112), yaw=22, pitch=9, **DUSK)
    if k in (0, 1):
        red = paint((196, 62, 44), 0, False, .4, 5)
        sc.tube((0, 0, 0), (0, 5, 0), 12, red, sides=18)
        sc.tube((0, 5, 0), (0, 26 if k == 0 else 15, 0), 8, red, sides=18)
        if k == 0:
            sc.tube((0, 26, 0), (0, 30, 0), 10, red, sides=18)
            sc.ball((0, 31, 0), 8, red)
            sc.tube((0, 38, 0), (0, 42, 0), 3, flat(BRASS), sides=6)
            for z, x in ((0, 10), (0, -10), (10, 0)):
                a = (x * .6, 20, z * .6)
                sc.tube(a, (x * 1.35, 20, z * 1.35), 4.4, red, sides=12)
                sc.tube((x * 1.35, 20, z * 1.35), (x * 1.55, 20, z * 1.55), 5.2, flat(BRASS), sides=8)
        else:
            for i in range(7):
                a = math.tau * i / 7
                sc.tube((7 * math.cos(a), 14, 7 * math.sin(a)), (9 * math.cos(a), 19 + i % 3 * 3, 9 * math.sin(a)), 3, red, r2=.6, sides=6)
            sc.ball((26, 6, 6), 7, red)
    elif k == 2:
        # Jaula con tres bombonas de gas y rombo de aviso.
        for i, (x, z) in enumerate(((-15, -4), (2, 6), (18, -4))):
            body = paint([(206, 118, 40), (224, 220, 210), (206, 118, 40)][i], 0, False, .35, 7 + i)
            sc.tube((x, 2, z), (x, 34, z), 9.6, body, sides=18)
            sc.ball((x, 34, z), 9.4, body)
            sc.tube((x, 42, z), (x, 47, z), 3.6, flat(DARK), sides=10)
            sc.ring((x, 47, z), (.001, 1, 0), 5, 1.5, flat(STEEL))
        for x in (-28, 30):
            for z in (-16, 18):
                sc.tube((x, 0, z), (x, 54, z), 1.8, flat(STEEL), sides=8)
        for y in (3, 28, 53):
            sc.line([(-28, y, 18), (30, y, 18), (30, y, -16)], 1.4, flat(STEEL))
        sc.quad((-4, 16, 19), (8, 28, 19), (-4, 40, 19), (-16, 28, 19), flat(rgb(244, 196, 60)))
        sc.box((-5.4, -2.6), (25, 35), (19, 20), flat(rgb(30, 24, 26)))
        sc.box((-5.4, -2.6), (20.5, 23), (19, 20), flat(rgb(30, 24, 26)))
    else:
        live = k == 3
        body = paint((214, 206, 190), 15, True, .3, 8) if live else paint((112, 100, 94), 15, True, .8, 8)
        lift = 0 if live else -4
        sc.box((-32, 32), (12 + lift, 44 + lift), (-14, 14), body, top=flat(rgb(170, 172, 176)))
        sc.box((-33, 33), (30 + lift, 36 + lift), (13, 15.4), flat(rgb(*RED)) if live else flat(rgb(70, 44, 42)))
        for x in (-20, 20):
            sc.ring((x, 9, 15), (0, 0, 1), 8, 2.4, flat(rgb(40, 38, 44)))
            sc.tube((x, 9, 13), (x, 9, 17), 2.4, flat(STEEL), sides=8)
        if live:
            sc.tube((0, 44, 0), (0, 82, 0), 1.7, flat(STEEL), sides=8)
            for i in range(10):
                a, b = math.tau * i / 10, math.tau * (i + 1) / 10
                m = flat(rgb(*RED) if i % 2 else rgb(240, 226, 196))
                sc.quad((40 * math.cos(a), 78, 30 * math.sin(a)), (40 * math.cos(b), 78, 30 * math.sin(b)), (0, 97, 0), (0, 97, 0), m)
            for i in range(5):
                sc.tube((-22 + i * 9, 45, 2), (-22 + i * 9, 55, 2), 2.6, flat(rgb(222, 58, 44) if i % 2 else rgb(236, 190, 60)), r2=1.8, sides=10)
            sc.box((14, 28), (44, 56), (-6, 8), flat(STEEL))
        else:
            sc.tube((-6, 38, 0), (-34, 52, 8), 1.7, flat(STEEL), sides=8)
            for i in range(5):
                a, b = .5 + i * .5, 1 + i * .5
                sc.quad((-34 + 30 * math.cos(a), 30 + 26 * math.sin(a), 14), (-34 + 30 * math.cos(b), 30 + 26 * math.sin(b), 14), (-36, 46, 10), (-36, 46, 10), flat(rgb(122, 40, 38) if i % 2 else rgb(150, 138, 122)))
    return sc.finish(110, ink=(16, 13, 20))


def drone(k):
    sc = Scene(92, 56, (46, 32), yaw=26, pitch=10, **DUSK)
    # Casco claro: tiene que leerse contra una ciudad al anochecer.
    hull = paint((214, 216, 220), 14, True, .1, 4)
    sc.box((-15, 15), (-6, 5), (-10, 10), hull, taper=3)
    sc.box((-11, 11), (5, 8), (-7, 7), paint((226, 58, 46), 0, False, .1, 5), taper=2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tip = (sx * 30, 5, sz * 17)
            sc.tube((sx * 11, 1, sz * 7), tip, 2.8, flat(rgb(150, 152, 160)), sides=8)
            sc.tube((tip[0], 2, tip[2]), (tip[0], 9, tip[2]), 3.8, flat(rgb(226, 58, 46)), sides=10)
            a = k / 8 * math.pi + (sx + sz) * .6
            for q in (0, math.pi / 2):
                dx, dz = 12 * math.cos(a + q), 12 * math.sin(a + q) * .8
                sc.line([(tip[0] - dx, 10, tip[2] - dz), (tip[0] + dx, 10, tip[2] + dz)], 1.1, flat(rgb(236, 240, 246)))
    # Ojo, cañón ventral y patines.
    sc.tube((13, -1, 0), (17, -1, 0), 4.6, flat(rgb(24, 22, 30)), sides=12)
    sc.tube((17, -1, 0), (18, -1, 0), 3, glow(rgb(255, 74, 52)), sides=12)
    sc.ball((18, 0, 1), 1.2, glow(rgb(255, 226, 200)))
    sc.tube((-4, -9, 0), (24, -10, 0), 2.8, flat(rgb(96, 96, 106)), sides=10)
    for z in (-9, 9):
        sc.line([(-12, -6, z), (-14, -15, z), (12, -15, z), (10, -6, z)], 1.3, flat(rgb(150, 150, 158)))
    sc.ball((-14, 4, 8), 1.6, glow(rgb(255, 90, 70) if k % 4 < 2 else rgb(120, 40, 40)))
    return sc.finish(70, ink=(14, 12, 18))


def armoured(k):
    """Mira a la izquierda: el morro va hacia -x."""
    wreck = k == 4
    sc = Scene(270, 150, (138, 138), yaw=-16, pitch=9, **DUSK)
    tone = (78, 72, 72) if wreck else (104, 102, 104)
    hull, slab = paint(tone, 22, True, .9 if wreck else .45, 3), paint(tuple(int(v * .8) for v in tone), 30, True, .5, 6)
    y = 0 if wreck else 6
    # Faldón, casco en cuña y techo.
    sc.box((-104, 108), (12 + y, 30 + y), (-34, 34), slab)
    prof = [(-112, 30 + y), (-96, 58 + y), (-58, 82 + y), (96, 82 + y), (112, 58 + y), (112, 30 + y)]
    for z, n in ((36, 1), (-36, -1)):
        part = sc.new()
        for a, b in zip(prof, prof[1:]):
            sc.quad((a[0], 30 + y, z), (b[0], 30 + y, z), (b[0], b[1], z), (a[0], a[1], z), hull, part, [(0, .1, n)] * 4)
    for a, b in zip(prof, prof[1:]):
        sc.quad((a[0], a[1], -36), (b[0], b[1], -36), (b[0], b[1], 36), (a[0], a[1], 36), slab if b[1] != a[1] else hull)
    # Planchas añadidas, franja roja y escudo del lote.
    for x0, x1 in ((-50, -8), (-2, 40), (46, 90)):
        sc.box((x0, x1), (38 + y, 70 + y), (36, 39), paint(tuple(min(255, int(v * 1.12)) for v in tone), 0, True, .6, int(x1)))
        for bx in (x0 + 4, x1 - 4):
            for by in (42, 66):
                sc.ball((bx, by + y, 39.5), 1.5, flat(rgb(168, 164, 162)))
    sc.box((-98, 110), (31 + y, 36 + y), (36.2, 38), flat(rgb(*RED)) if not wreck else flat(rgb(74, 40, 38)))
    mark = Image.new('RGBA', (34, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(mark)
    write(d, '09', 8, 5, (236, 222, 196), 3 - 1)
    sc.quad((0, 40 + y, 39.4), (34, 40 + y, 39.4), (34, 64 + y, 39.4), (0, 64 + y, 39.4), picture(mark, (0, 64 + y, 39.4), (1, 0, 0), (0, -1, 0), paint(tuple(min(255, int(v * 1.12)) for v in tone), 0, True, .6, 40)))
    # Mirillas, faros, espolón y lanzamorteros trasero.
    for x in (-84, -72):
        sc.box((x, x + 8), (62 + y - (x + 84) * -.3, 67 + y - (x + 84) * -.3), (35, 37.4), glow(rgb(255, 92, 60)) if not wreck else flat(rgb(20, 18, 22)))
    for z in (-22, 22):
        sc.tube((-105, 44 + y, z), (-109, 44 + y, z), 6, flat(rgb(60, 58, 62)), sides=12)
        sc.tube((-109, 44 + y, z), (-110, 44 + y, z), 4.4, glow(rgb(255, 232, 176)) if not wreck else flat(rgb(30, 28, 32)), sides=12)
    sc.quad((-106, 12 + y, -38), (-106, 12 + y, 38), (-128, 26 + y, 34), (-128, 26 + y, -34), stripes((220, 178, 60), (40, 36, 40), 8, 0, 2))
    sc.quad((-128, 26 + y, -34), (-128, 26 + y, 34), (-112, 40 + y, 36), (-112, 40 + y, -36), slab)
    sc.box((40, 88), (82 + y, 90 + y), (-22, 22), slab)
    for i in range(3):
        for z in (-12, 10):
            x = 48 + i * 15
            sc.tube((x + 4, 88 + y, z), (x - 6, 112 + y - (14 if wreck else 0), z), 6.4, paint((88, 84, 88), 0, False, .4, 9 + i), sides=14)
            sc.tube((x - 6, 112 + y - (14 if wreck else 0), z), (x - 6.6, 113.4 + y - (14 if wreck else 0), z), 4.4, flat(rgb(22, 20, 26)), sides=14)
    sc.tube((-22, 82 + y, 0), (-22, 88 + y, 0), 22, flat(rgb(70, 68, 74)), sides=20)
    sc.tube((100, 60 + y, 26), (100, 98 + y, 26), 3.6, paint((92, 80, 74), 0, False, .9, 5), sides=10)
    if wreck:
        for x, h in ((-60, 60), (14, 66), (72, 54)):
            sc.ball((x, h, 38), 9, flat(rgb(20, 17, 20)))
    # Ruedas con llanta girando.
    for i, x in enumerate((-76, -26, 30, 80)):
        r = 19
        cy = r - (8 if wreck and i % 2 else 0)
        sc.tube((x, cy, 28), (x, cy, 41), r, flat(rgb(38, 36, 42)), sides=22)
        sc.tube((x, cy, 41), (x, cy, 42.4), r * .56, flat(rgb(120, 116, 118)), sides=16)
        for q in range(5):
            a = q / 5 * math.tau - k * math.tau / 20
            sc.ball((x + 7 * math.cos(a), cy + 7 * math.sin(a), 43), 1.7, flat(rgb(48, 44, 50)))
        for q in range(12):
            a = q / 12 * math.tau - k * math.tau / 48
            sc.box((x + (r - .5) * math.cos(a) - 1.8, x + (r - .5) * math.cos(a) + 1.8), (cy + (r - .5) * math.sin(a) - 1.8, cy + (r - .5) * math.sin(a) + 1.8), (29, 41.5), flat(rgb(30, 28, 34)))
    return sc.finish(150, ink=(14, 12, 18))


def turret(_):
    """Apunta a la izquierda; gira sobre (96, 24)."""
    sc = Scene(130, 44, (96, 24), yaw=-10, pitch=6, **DUSK)
    sc.box((-18, 22), (-9, 10), (-14, 14), paint((112, 108, 110), 16, True, .4, 4), taper=3)
    for z in (-6, 6):
        sc.tube((-16, 1, z), (-70, 1, z), 3.4, paint((74, 72, 78), 0, False, .2, 5), sides=12)
        sc.tube((-70, 1, z), (-82, 1, z), 5, flat(rgb(56, 54, 60)), sides=12)
        for x in (-34, -48):
            sc.tube((x, 1, z), (x - 4, 1, z), 4.6, flat(rgb(96, 92, 96)), sides=12)
    sc.box((2, 14), (10, 15), (-5, 5), flat(rgb(*RED)))
    return sc.finish(70, ink=(14, 12, 18))


def rubble(k):
    sc = Scene(170, 46, (85, 38), yaw=12, pitch=16, **DUSK)
    rnd = np.random.default_rng(20 + k)
    if k == 2:
        ring = []
        for i in range(26):
            a = i / 26 * math.tau
            r = 1 + .12 * math.sin(i * 2.7)
            ring.append((58 * r * math.cos(a), 26 * r * math.sin(a)))
        for i in range(26):
            (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % 26]
            sc.quad((x0, 5, z0), (x1, 5, z1), (x1 * .62, -5, z1 * .62), (x0 * .62, -5, z0 * .62), stone((58, 54, 62), seed=4 + i), 1)
            sc.quad((x0 * 1.22, 0, z0 * 1.22), (x1 * 1.22, 0, z1 * 1.22), (x1, 5, z1), (x0, 5, z0), stone((92, 86, 90), seed=30 + i), 2)
        sc.count = 2
        sc.quad((-40, -5, -18), (40, -5, -18), (40, -5, 18), (-40, -5, 18), flat(rgb(26, 23, 28)))
    for i in range(34 if k < 2 else 14):
        x, z = rnd.uniform(-66, 66), rnd.uniform(-12, 20)
        size = rnd.uniform(3, 9) * (1.3 - abs(x) / 80)
        if k == 2 and abs(x) < 50:
            continue
        h = max(0, 12 - abs(x) / 5) * rnd.random()
        tone = [(150, 82, 62), (134, 126, 124), (98, 92, 98), (170, 96, 70)][i % 4]
        sc.box((x - size, x + size), (h, h + size * 1.1), (z - size * .7, z + size * .7), stone(tone, seed=i), taper=size * .25)
    if k == 1:
        for x0, x1, y in ((-52, -18, 24), (10, 52, 20)):
            sc.line([(x0, 3, 6), ((x0 + x1) / 2, y, 2), (x1, 9, 8)], 1.4, paint((130, 84, 60), 0, False, .9, 3))
    return sc.finish(80, ink=(16, 13, 20))


JOBS = {'andamio': (scaffold, [0, 1], WORLD / 'andamio.webp'), 'objetos': (prop, range(5), HERE / 'calle-objetos.webp'),
        'dron': (drone, range(8), HERE / 'dron-asalto.webp'), 'blindado': (armoured, range(5), HERE / 'blindado.webp'),
        'torre': (turret, [0], HERE / 'blindado-torre.webp'), 'escombros': (rubble, range(3), HERE / 'escombros-calle.webp')}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(8) as pool:
        running = [(name, pool.map_async(JOBS[name][0], JOBS[name][1], 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, path = work.get(), JOBS[name][2]
            w, h = cells[0].size
            page = Image.new('RGBA', (w * len(cells), h))
            for i, im in enumerate(cells):
                page.paste(im, (i * w, 0))
            page.save(path, 'WEBP', lossless=True, quality=100, method=6)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (96, 92, 112, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'y-{name}.png')


if __name__ == '__main__':
    main()
