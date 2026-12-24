"""Piezas del Distrito Quimera modeladas con modelo_pixel.py: accesos, pilares, varadero, primer
plano, objetos que se rompen y la cámara del laboratorio.

    python assets/sprites/build-quimera-escenario.py [accesos pilares casco frente objetos camara]

  quimera-accesos.webp    lonja, dique y laboratorio (columnas de 320×232): caseta con su interior y persiana
  quimera-pilares.webp    pata de grúa, contrafuerte y pórtico (celdas de 200×330) que cubren las uniones
  quimera-casco.webp      pesquero en reparación sobre su cuna (820×310)
  quimera-frente.webp     farol, cadenas, redes, tubería, carga y baranda del primer plano
  quimera-objetos.webp    bidón entero, abollado y reventado, rejilla, contenedor colgante y gancho
  quimera-camara.webp     compuerta (marco y dos hojas) y cápsula del traje
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, stone, masonry, noise, grain, blend, rgb, picture  # noqa: E402

HERE = Path(__file__).parent
NIGHT = dict(sun=(-.42, .7, .58), warm=(1.0, .84, .7), cool=(.46, .42, .6), rim=(1.0, .62, .4))
LAB = dict(sun=(-.42, .7, .58), warm=(.82, 1.06, .8), cool=(.36, .48, .5), rim=(.5, 1.0, .5))
STEEL, DARK = (118, 112, 120), (62, 56, 66)


def relight(im, lamps, floor=.46, colors=150, tint=(.96, .9, 1.12)):
    """Noche con faroles: baja la luz general y enciende un charco alrededor de cada lámpara."""
    a = np.array(im).astype(float)
    y, x = np.mgrid[0:im.height, 0:im.width].astype(float)
    light = np.ones((im.height, im.width, 1)) * np.array(tint) * floor
    for lx, ly, r, tone in lamps:
        d = np.hypot(x - lx, (y - ly) * .82) / r
        d += .07 * (noise(x.ravel() / 3, y.ravel() / 3, 5).reshape(x.shape) - .5)
        light += (np.floor(np.clip(1 - d, 0, 1) ** 1.5 * 9) / 9)[..., None] * np.array(tone)
    glare = a[..., :3].max(2) > 226          # lo que ya emite luz no se apaga
    out = np.where(glare[..., None], a[..., :3], a[..., :3] * light)
    flat_ = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    flat_.putalpha(im.getchannel('A'))
    return flat_


WARM, GREEN, BLUE = (1.05, .82, .5), (.55, 1.0, .6), (.5, .9, 1.1)


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (HERE / name).stat().st_size)


def corrugated(base, seed=4, axis=0, rust=.7, pitch=5):
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, axis], p[:, 1] + p[:, 2] * .4
        c = base * (.76 + .34 * np.abs(np.mod(u, pitch) / (pitch / 2) - 1))[:, None] * (.86 + .28 * grain(u / 9, v / 9, seed))[:, None]
        streak = noise(u / 3, v / 28, seed + 2) * .7 + noise(u / 11, v / 16, seed + 3) * .5
        return blend(c, rgb(140, 74, 40) * (.8 + .4 * grain(u / 3, v / 3, seed))[:, None], (streak - (1.0 - .3 * rust)) * 6)
    return mat


def room(tone, light, at=(0, 74)):
    """Pared interior bañada por su lámpara."""
    def mat(p, n):
        lamp = np.exp(-(((p[:, 0] - at[0]) / 46) ** 2 + ((p[:, 1] - at[1]) / 52) ** 2) - np.abs(p[:, 2] + 40) / 190)
        c = blend(rgb(*tone) * (.8 + .3 * grain(p[:, 0] / 7 + p[:, 2] / 7, p[:, 1] / 7, 5))[:, None], rgb(*light), lamp * .82)
        return np.where((np.mod(p[:, 0] + p[:, 2] + 300, 19) < 1.3)[:, None], c * .72, c)
    mat.lit = True
    return mat


def cable(sc, a, b, sag, r=1.3, tone=(44, 38, 46), steps=9):
    a, b = np.array(a, float), np.array(b, float)
    sc.line([tuple(a + (b - a) * t - np.array([0, sag * 4 * t * (1 - t), 0])) for t in np.linspace(0, 1, steps)], r, flat(tone))


def lamp(sc, x, y, z, color=(255, 216, 132)):
    sc.tube((x, y + 15, z - 9), (x, y + 9, z), 1.4, flat(DARK))
    sc.tube((x, y + 9, z), (x, y + 1, z), 3, flat((122, 92, 60)), 10, sides=12)
    sc.ball((x, y - 1, z), 5, glow(color))


# ── Accesos: caseta con el hueco abierto, el interior iluminado y la persiana aparte ──
DOOR = 54, 94


def access(job):
    skin, part = job
    look = LAB if skin == 2 else NIGHT
    sc = Scene(320, 232, (160, 218), yaw=9, pitch=9, **look)
    w, h = DOOR
    if part:
        slat = paint(((150, 122, 86), (142, 134, 136), (96, 132, 118))[skin], 0, rust=.75, seed=30 + skin)
        for k in range(16):
            y = h * k / 16
            sc.grid([[(-w - 2, y + h / 16 * t, -4 + 3 * math.sin(math.pi * t)), (w + 2, y + h / 16 * t, -4 + 3 * math.sin(math.pi * t))] for t in (0, .3, .6, .95)], slat)
        sc.box((-w - 2, w + 2), (0, 5), (-6, 1), stripes((206, 152, 54), (48, 40, 46), 8))
        sc.box((-9, 9), (9, 13), (-2, 2), flat(DARK))
        return relight(sc.finish(110), [(80, 124, 120, WARM if skin < 2 else GREEN), (240, 124, 120, WARM if skin < 2 else GREEN)], .5, 90)
    walls = (planks((132, 92, 62), 9, 0, 60, 4), stone((142, 128, 130), seed=8), paint((92, 116, 112), 26, rust=.5, seed=9))[skin]
    frame = (planks((104, 70, 48), 7, 1, 40, 6), paint((176, 128, 52), 0, rust=.7, seed=3), stripes((214, 172, 58), (40, 44, 46), 9))[skin]
    out, deep = 104, -84
    # Muros con grosor, fondo, suelo y techo del cuarto.
    for d in (-1, 1):
        sc.box(tuple(sorted((d * w, d * out))), (0, 124), (deep, 0), walls)
        sc.box(tuple(sorted((d * w, d * (w + 9)))), (0, h + 8), (-3, 5), frame)
    sc.box((-w, w), (h, 124), (-16, 0), walls)
    sc.box((-w - 9, w + 9), (h, h + 11), (-3, 6), frame)
    tone, light = (((66, 44, 40), (244, 170, 86)), ((58, 54, 66), (240, 188, 104)), ((30, 58, 54), (120, 236, 142)))[skin]
    wall = room(tone, light)
    sc.quad((-w, 0, -76), (w, 0, -76), (w, h, -76), (-w, h, -76), wall)
    for d in (-1, 1):
        sc.quad((d * w, 0, -76), (d * w, 0, -1), (d * w, h, -1), (d * w, h, -76), wall)
    floor = lambda p, n: rgb(*light) * (.3 + .3 * np.exp(-((p[:, 0] / 40) ** 2 + ((p[:, 2] + 40) / 30) ** 2)) + .1 * grain(p[:, 0] / 6, p[:, 2] / 6, 3))[:, None] * np.where((np.mod(p[:, 0] + 99, 18) < 1.2) | (np.mod(p[:, 2] + 99, 18) < 1.2), .7, 1)[:, None]
    floor.lit = True
    sc.quad((-w, .2, -76), (w, .2, -76), (w, .2, 4), (-w, .2, 4), floor)
    sc.tube((0, h, -46), (0, 80, -46), 1, flat(DARK))
    sc.tube((0, 81, -46), (0, 75, -46), 2, flat((104, 78, 56)), 9, sides=12)
    sc.ball((0, 73, -46), 4.4, glow(tuple(min(255, c + 40) for c in light)))
    # Lo que se guarda dentro: estantes, cajas o tubos.
    if skin == 0:
        for x, s in ((-38, 13), (-38, 10), (35, 15)):
            y = 26 if s == 10 else 0
            sc.box((x - s, x + s), (y, y + s * 1.9), (-74, -52), planks((150, 104, 62), 5, 1, 30, int(s)))
        for x in (-6, 6, 18):
            sc.line([(x, 72, -72), (x + 1, 52, -72)], 3, paint((150, 162, 176), 0, rust=0, seed=x + 20))
    elif skin == 1:
        for x in (-40, -28, 34):
            sc.tube((x, 0, -66), (x, h, -66), 5, paint((150, 62, 50), 20, rust=.5, seed=x + 60))
        sc.ring((34, 48, -58), (0, 0, 1), 9, 2.2, flat((206, 92, 60)))
    else:
        for x in (-36, 36):
            sc.tube((x, 0, -60), (x, 14, -60), 13, paint((86, 96, 102), 8, seed=x + 50), sides=14)
            sc.tube((x, 14, -60), (x, 62, -60), 11, glow((112, 226, 128)), sides=14)
            sc.tube((x, 62, -60), (x, 74, -60), 13, paint((86, 96, 102), 8, seed=x + 51), sides=14)
    # Cubierta, alero, rótulo y faroles.
    if skin == 0:
        roof = corrugated((168, 96, 66), 5, rust=.6)
        sc.grid([[(x, 128 + 26 * (1 - t), -2 - 84 * (1 - t) + 16 * t) for x in np.linspace(-out - 9, out + 9, 12)] for t in (0, .5, 1)], roof)
        sc.box((-out - 9, out + 9), (122, 127), (9, 14), planks((112, 76, 50), 5, 1, 50, 3))
        for d in (-1, 1):
            sc.line([(d * (w + 24), 96, 0), (d * (w + 24), 121, 13)], 2.4, planks((104, 70, 48), 4))
    else:
        sc.box((-out - 6, out + 6), (124, 134), (deep - 4, 9), walls if skin == 1 else paint((70, 84, 88), 20, rust=.6, seed=5))
        for x in (-78, 40):
            sc.box((x, x + 34), (134, 150), (-60, -26), paint((104, 98, 104), 9, rust=.6, seed=x + 90))
            sc.tube((x + 17, 150, -43), (x + 17, 164, -43), 5, paint((150, 72, 56), 0, rust=.7, seed=x + 91))
    board = Image.new('RGB', (64, 14), ((60, 42, 40), (184, 132, 46), (28, 64, 60))[skin])
    d = ImageDraw.Draw(board)
    ink = ((240, 206, 132), (40, 30, 30), (152, 246, 160))[skin]
    d.rectangle((0, 0, 63, 13), outline=ink)
    d.text((5, 1), ('LONJA 3', 'BOMBAS 2', 'SALA 11')[skin], fill=ink)
    sc.box((-34, 34), (108, 122), (6, 9), flat((40, 34, 40)), front=flat(DARK))
    sc.quad((-33, 109, 9.2), (33, 109, 9.2), (33, 121.5, 9.2), (-33, 121.5, 9.2), picture(board, (-33, 121.5, 9), (66 / 64, 0, 0), (0, -12.5 / 14, 0)))
    for x in (-w - 27, w + 27):
        lamp(sc, x, 88, 16, (255, 216, 132) if skin < 2 else (168, 255, 170))
    # Bultos a los pies: rompen la planta recta de la caseta.
    if skin == 0:
        for x, s in ((-88, 13), (92, 11), (84, 8)):
            y = 22 if s == 8 else 0
            sc.box((x - s, x + s), (y, y + s * 1.6), (6, 6 + s * 1.6), planks((160, 112, 66), 5, 1, 30, int(s) + 2))
        sc.ring((-80, 62, 5), (0, 0, 1), 11, 3.4, stripes((206, 70, 52), (232, 214, 184), 7, 1))
    elif skin == 1:
        sc.line([(92, 0, 8), (92, 112, 8), (92, 128, -8)], 5, paint((146, 64, 50), 24, rust=.6, seed=71))
        sc.ring((92, 48, 16), (0, 0, 1), 9, 2.2, flat((214, 104, 60)))
        sc.box((-96, -70), (0, 18), (4, 24), masonry())
    else:
        for x in (-92, -84, 90):
            sc.line([(x, 0, 6), (x, 118, 6)], 3, paint((84, 150, 104), 16, rust=.3, seed=x + 100))
        sc.box((76, 98), (30, 62), (0, 10), paint((70, 78, 88), 9, seed=61))
        sc.box((81, 93), (44, 56), (10, 11), glow((110, 246, 140)))
    tone = WARM if skin < 2 else GREEN
    return relight(sc.finish(170), [(78, 134, 92, tone), (238, 134, 92, tone), (160, 150, 84, tone)], .5, 170)


def accesos(pool):
    out = Image.new('RGBA', (960, 464))
    jobs = [(s, p) for p in (0, 1) for s in range(3)]
    for (s, p), im in zip(jobs, pool.map(access, jobs)):
        out.paste(im, (s * 320, p * 232))
    save(out, 'quimera-accesos.webp')


# ── Pilares ──
def pillar(kind):
    sc = Scene(200, 330, (100, 316), yaw=22, pitch=8, **NIGHT)
    if kind == 0:
        red = paint((160, 66, 50), 17, rust=.7, seed=4)
        for a in (-1, 1):
            for b in (-1, 1):
                sc.box((a * 38 - 6, a * 38 + 6), (30, 330), (b * 26 - 6, b * 26 + 6), red)
        for k in range(4):
            y = 40 + k * 74
            for z in (-26, 26):
                sc.line([(-38, y, z), (38, y + 70, z)], 3, red)
                sc.line([(38, y, z), (-38, y + 70, z)], 3, red)
            sc.box((-44, 44), (y + 68, y + 76), (-32, 32), red)
        sc.box((-56, 56), (18, 34), (-34, 34), paint((176, 128, 52), 20, rust=.8, seed=6), front=stripes((206, 152, 54), (48, 40, 46), 8))
        for x in (-36, 0, 36):
            sc.tube((x, 11, 24), (x, 11, 38), 12, paint((84, 78, 88), 0, rust=.8, seed=x + 60), sides=16)
            sc.tube((x, 11, 38), (x, 11, 41), 4, flat((168, 150, 128)))
        sc.box((-70, 70), (-3, 2), (22, 40), paint((92, 84, 92), 12, rust=.9, seed=9))
        for y in range(40, 330, 11):
            sc.line([(46, y, 34), (58, y, 34)], 1.3, flat((206, 160, 74)))
        for x in (46, 58):
            sc.line([(x, 34, 34), (x, 330, 34)], 1.6, flat((206, 160, 74)))
        lamp(sc, -12, 176, 44)
        spots = [(98, 146, 130, WARM)]
    elif kind == 1:
        sc.box((-62, 62), (0, 26), (-40, 44), stone((128, 116, 122), seed=3), taper=4)
        sc.box((-50, 50), (26, 330), (-34, 32), stone((146, 132, 134), seed=8))
        for y in (92, 176, 260):
            sc.box((-54, 54), (y, y + 9), (-37, 36), stone((166, 150, 146), seed=y))
        sc.line([(-26, 0, 42), (-26, 330, 42)], 9, paint((150, 62, 50), 30, rust=.6, seed=21))
        for y in (44, 120, 208, 292):
            sc.tube((-26, y, 42), (-26, y + 8, 42), 12.5, paint((120, 52, 46), 0, rust=.8, seed=y))
        sc.line([(-26, 150, 52), (14, 150, 52), (14, 60, 52), (14, 0, 46)], 5, paint((164, 122, 54), 18, rust=.5, seed=23))
        sc.ring((14, 104, 60), (0, 0, 1), 13, 2.6, flat((214, 88, 58)))
        for a in (0, 1, 2):
            t = a * math.pi / 3
            sc.line([(14 - 12 * math.cos(t), 104 - 12 * math.sin(t), 60), (14 + 12 * math.cos(t), 104 + 12 * math.sin(t), 60)], 1.4, flat((214, 88, 58)))
        sc.tube((24, 214, 32), (24, 214, 40), 13, flat((176, 150, 104)), sides=18)
        sc.tube((24, 214, 40), (24, 214, 41), 10.5, flat((228, 218, 190)), sides=18)
        sc.line([(24, 214, 42), (31, 220, 42)], 1.2, flat((206, 60, 44)))
        lamp(sc, 26, 164, 44)
        sc.box((-46, 46), (32, 44), (32, 33.5), stripes((206, 152, 54), (48, 40, 46), 9))
        spots = [(132, 160, 130, WARM)]
    else:
        body = paint((84, 104, 104), 22, rust=.55, seed=14)
        sc.box((-54, 54), (0, 20), (-36, 42), stone((104, 104, 108), seed=5), taper=3)
        sc.box((-44, 44), (20, 330), (-30, 30), body)
        for d in (-1, 1):
            sc.box((d * 40 - 7, d * 40 + 7), (20, 330), (26, 38), paint((70, 84, 86), 16, rust=.6, seed=17 + d))
        sc.box((-33, 33), (26, 70), (30, 33), stripes((214, 172, 58), (40, 44, 46), 10))
        for x, tone in ((-18, (206, 92, 52)), (-10, (84, 170, 110)), (-2, (92, 116, 190))):
            sc.line([(x - 12, 78, 36), (x - 12, 210, 36), (x - 22, 226, 40), (x - 22, 330, 40)], 2.6, paint(tone, 0, rust=.2, seed=x + 40))
        sc.box((8, 32), (96, 142), (30, 40), paint((112, 116, 120), 8, seed=31))
        sc.box((12, 28), (122, 136), (40, 41), glow((116, 246, 144)))
        for x in (14, 21, 27):
            sc.ball((x, 108, 41), 2.4, glow((255, 120, 76)))
        sc.box((-36, 36), (236, 262), (30, 34), flat((30, 40, 42)))
        board = Image.new('RGB', (66, 20), (26, 40, 42))
        d = ImageDraw.Draw(board)
        d.rectangle((0, 0, 65, 19), outline=(132, 240, 150))
        d.text((8, 4), 'QUIMERA', fill=(150, 250, 164))
        sc.quad((-35, 238, 34.3), (35, 238, 34.3), (35, 261, 34.3), (-35, 261, 34.3), picture(board, (-35, 261, 34), (70 / 66, 0, 0), (0, -23 / 20, 0)))
        lamp(sc, 14, 212, 48, (168, 255, 170))
        spots = [(132, 112, 120, GREEN)]
    return relight(sc.finish(150), spots, .48, 130)


def pilares(pool):
    out = Image.new('RGBA', (600, 330))
    for i, im in enumerate(pool.map(pillar, range(3))):
        out.paste(im, (i * 200, 0))
    save(out, 'quimera-pilares.webp')


# ── Varadero: pesquero en seco, visto por la amura ──
def ship():
    sc = Scene(820, 310, (404, 298), yaw=15, pitch=7, **NIGHT)
    L = 330

    def half(u, v):
        """Semimanga del casco en la eslora u (−1 popa, 1 proa) y la altura v (0 quilla, 1 borda)."""
        fore = max(0., 1 - max(0., (u - .25) / .75) ** (1.7 + 1.5 * v))
        aft = 1 - .42 * max(0., (-u - .5) / .5) ** 2
        return 74 * fore * aft * min(1., .1 + (v * 1.5) ** .6)
    keel = lambda u: 44 + 26 * max(0., (u - .6) / .4) ** 2 + 12 * max(0., (-u - .7) / .3)
    rail = lambda u: 166 + 34 * max(0., (u - .1) / .9) ** 1.8 + 10 * max(0., (-u - .4) / .6)

    def hull(p, n):
        x, y = p[:, 0], p[:, 1]
        c = paint((62, 98, 120), 34, rust=.8, seed=6)(p, n)
        c = np.where((y < 104 + 2 * noise(x / 9, y * 0, 3))[:, None], paint((156, 60, 46), 34, rust=.9, seed=7)(p, n), c)
        c = np.where(((y >= 104) & (y < 110))[:, None], rgb(214, 196, 164) * (.8 + .3 * grain(x / 6, y, 8))[:, None], c)
        patch = (np.abs(x - 40) < 46) & (np.abs(y - 128) < 15)
        c = np.where(patch[:, None], rgb(150, 124, 110) * (.8 + .35 * grain(x / 4, y / 4, 9))[:, None], c)
        return np.where((patch & ((np.mod(x + 6, 15) < 1.6) | (np.abs(np.abs(y - 128) - 14) < 1)))[:, None], c * .5, c)
    us = np.linspace(-1, 1, 34)
    for side in (1, -1):
        sc.grid([[(u * L + (36 * v if u > .96 else 0), keel(u) + (rail(u) - keel(u)) * v, side * half(u, v)) for v in np.linspace(0, 1, 11)] for u in us], hull)
    sc.grid([[(u * L, rail(u) - 7, z * half(u, 1) * .97) for z in (-1, 0, 1)] for u in us], planks((150, 112, 76), 7, 2, 60, 5))
    sc.line([(u * L + (36 if u > .96 else 0), rail(u), half(u, 1)) for u in us], 3.4, flat((214, 190, 150)))
    # Caseta, puente, chimenea y arboladura.
    white = paint((214, 200, 178), 28, rust=.75, seed=11)
    sc.box((-250, -70), (160, 206), (-42, 42), white)
    sc.box((-190, -96), (206, 246), (-36, 36), white, taper=3)
    for x in range(-180, -100, 20):
        sc.box((x, x + 13), (220, 236), (34, 35.6), glow((255, 206, 122)) if x in (-160, -120) else flat((52, 66, 86)))
    for x in range(-236, -80, 26):
        sc.tube((x, 184, 41), (x, 184, 43.4), 6, flat((196, 150, 92)), sides=14)
        sc.tube((x, 184, 43.4), (x, 184, 44), 4, glow((255, 196, 110)) if x % 4 else flat((44, 56, 74)), sides=14)
    sc.box((-198, -88), (246, 251), (-42, 42), paint((150, 62, 50), 20, seed=12))
    sc.tube((-224, 206, 0), (-224, 262, 0), 15, paint((60, 88, 112), 0, rust=.7, seed=13), sides=16)
    sc.tube((-224, 250, 0), (-224, 262, 0), 16, flat((52, 44, 50)), sides=16)
    sc.line([(110, 170, 0), (110, 312, 0)], 4.4, planks((150, 104, 66), 4))
    sc.line([(110, 190, 0), (214, 286, 0)], 3, planks((150, 104, 66), 4))
    cable(sc, (110, 308, 0), (326, 204, 0), -2)
    cable(sc, (110, 308, 0), (-92, 250, 0), 4)
    cable(sc, (214, 286, 0), (214, 206, 0), 0)
    sc.box((60, 96), (166, 184), (-20, 26), paint((176, 128, 52), 12, rust=.7, seed=15))
    # Hélice y timón, a la vista en el dique seco.
    sc.box((-340, -322), (52, 150), (-3, 3), paint((156, 60, 46), 0, rust=.8, seed=16))
    for a in range(4):
        t = a * math.pi / 2 + .5
        sc.quad((-318, 74, 0), (-316, 74 + 26 * math.sin(t - .3), 26 * math.cos(t - .3)), (-314, 74 + 30 * math.sin(t), 30 * math.cos(t)), (-316, 74 + 26 * math.sin(t + .3), 26 * math.cos(t + .3)), flat((206, 152, 70)))
    sc.ball((-314, 74, 0), 6, flat((222, 170, 84)))
    # Cuna de maderos, puntales y andamio con tablones, escalera y faroles.
    beam = planks((146, 98, 60), 8, 1, 60, 8)
    for x in (-250, -130, -10, 110, 220):
        sc.box((x - 13, x + 13), (0, 42), (-60, 66), beam)
        sc.line([(x + 6, 4, 112), (x, 108, 72)], 5, beam)
        sc.box((x - 4, x + 17), (0, 7), (100, 124), beam)
    pole = flat((190, 146, 84))
    for x in (-60, 10, 80, 150):
        for z in (92, 120):
            sc.line([(x, 0, z), (x, 176, z)], 2.2, pole)
    for y in (84, 150):
        sc.box((-70, 160), (y, y + 4), (90, 122), planks((178, 128, 76), 6, 2, 54, y))
        sc.line([(-70, y + 24, 121), (160, y + 24, 121)], 1.6, pole)
    for x in (-60, 80):
        sc.line([(x, 88, 121), (x + 70, 150, 121)], 1.6, pole)
        sc.line([(x, 0, 121), (x + 70, 84, 121)], 1.6, pole)
    for y in range(6, 150, 11):
        sc.line([(164, y, 116), (178, y, 116)], 1.4, pole)
    for x in (164, 178):
        sc.line([(x, 0, 116), (x, 158, 116)], 1.8, pole)
    for x in (-34, 118):
        lamp(sc, x, 132, 112)
    sc.box((20, 46), (88, 104), (96, 116), paint((66, 108, 148), 9, rust=.4, seed=41))
    return relight(sc.finish(210), [(272, 170, 150, WARM), (420, 178, 150, WARM), (180, 90, 110, WARM)], .5, 180)


def casco(pool):
    save(ship(), 'quimera-casco.webp')


# ── Primer plano: oscuro, con el canto encendido por los faroles ──
FRONT = dict(sun=(-.5, .78, .36), warm=(.62, .44, .34), cool=(.3, .24, .4), rim=(1.0, .56, .3))


def front(kind):
    if kind == 0:    # Farol del muelle
        sc = Scene(150, 460, (62, 452), yaw=24, pitch=6, **FRONT)
        sc.box((-24, 24), (0, 30), (-24, 24), stone((128, 116, 122), seed=3), taper=5)
        sc.tube((0, 30, 0), (0, 60, 0), 13, paint((96, 84, 96), 0, rust=.8, seed=5), 8, sides=14)
        sc.tube((0, 60, 0), (0, 420, 0), 7, paint((96, 84, 96), 40, rust=.7, seed=6), 5.5, sides=12)
        for y in (120, 260, 380):
            sc.tube((0, y, 0), (0, y + 8, 0), 10, flat((132, 104, 84)), sides=12)
        sc.line([(0, 410, 0), (18, 432, 0), (46, 436, 0), (58, 424, 0)], 4, paint((96, 84, 96), 0, seed=7))
        sc.tube((58, 424, 0), (58, 408, 0), 5, flat((140, 100, 66)), 22, sides=16)
        sc.ball((58, 403, 0), 10, glow((255, 226, 150)))
        sc.box((-15, 15), (190, 226), (8, 11), paint((206, 160, 74), 0, rust=.8, seed=9))
        cable(sc, (0, 372, 0), (-70, 420, 0), 10, 1.6)
    elif kind == 1:  # Cadenas con gancho
        sc = Scene(150, 300, (76, 296), yaw=16, pitch=2, **FRONT)
        steel = paint((134, 116, 116), 0, rust=.6, seed=4)
        for x, low in ((-40, 120), (10, 70)):
            for i, y in enumerate(range(low, 306, 13)):
                sc.ring((x, y, 0), (1, 0, .2) if i % 2 else (.2, 0, 1), 7, 2.2, steel, steps=12, sides=6)
        sc.box((-4, 24), (40, 66), (-9, 9), paint((206, 152, 54), 9, rust=.7, seed=8))
        sc.line([(10 + 17 * math.sin(t), 18 + 17 * math.cos(t), 0) for t in np.linspace(-.2, 4.3, 14)], 5, steel)
        sc.line([(10, 36, 0), (10, 44, 0)], 5, steel)
    elif kind == 2:  # Redes, boyas y noray
        sc = Scene(380, 150, (186, 138), yaw=12, pitch=12, **FRONT)
        for i in range(9):
            x = -120 + i * 24
            sc.ring((x, 13 + 9 * math.sin(i * 1.7), 6 * math.cos(i * 2.1)), (.3, 1, .2 * math.sin(i)), 26, 5 + i % 3, planks((166, 116, 66), 3, 0, 6, i), steps=20)
        net = lambda p, n: np.where(((np.mod(p[:, 0] + p[:, 1], 9) < 2) | (np.mod(p[:, 0] - p[:, 1] + 900, 9) < 2))[:, None], rgb(196, 150, 92), rgb(74, 52, 56))
        sc.grid([[(-90 + 160 * u, 52 * math.sin(math.pi * v) * (.65 + .35 * math.sin(3 + u * 7)) + 5, -40 + 66 * v) for v in np.linspace(0, 1, 8)] for u in np.linspace(0, 1, 16)], net)
        for x, y, r, tone in ((-96, 32, 15, (214, 92, 52)), (-34, 40, 12, (222, 176, 78)), (42, 44, 14, (214, 92, 52)), (74, 22, 12, (206, 196, 172))):
            sc.ball((x, y, 22), r, paint(tone, 0, rust=.4, seed=int(x) + 120))
        sc.tube((142, 0, 0), (142, 38, 0), 18, paint((104, 88, 96), 0, rust=.8, seed=9), 15, sides=16)
        sc.tube((142, 38, 0), (142, 52, 0), 26, paint((124, 104, 106), 0, rust=.7, seed=10), 22, sides=18)
        for y in (8, 14):
            sc.ring((142, y, 0), (.01, 1, 0), 21, 4, planks((178, 132, 78), 3, 0, 5, y))
    elif kind == 3:  # Tubería del dique con válvula y manómetro
        sc = Scene(420, 170, (210, 158), yaw=10, pitch=10, **FRONT)
        red = paint((168, 68, 52), 40, rust=.7, seed=4)
        sc.line([(-230, 42, 0), (230, 42, 0)], 24, red)
        for x in (-150, -34, 36, 150):
            sc.tube((x - 6, 42, 0), (x + 6, 42, 0), 31, paint((132, 56, 48), 0, rust=.8, seed=x + 200), sides=18)
            for a in range(8):
                t = a * math.pi / 4
                sc.ball((x + 7, 42 + 26 * math.sin(t), 26 * math.cos(t)), 2.6, flat((206, 160, 110)))
        sc.tube((0, 60, 0), (0, 104, 0), 9, paint((150, 128, 104), 0, seed=6), sides=12)
        sc.ring((0, 112, 0), (0, .5, 1), 27, 4.4, paint((214, 160, 60), 0, rust=.4, seed=8))
        for a in range(3):
            t = a * math.pi / 3
            sc.line([(-26 * math.cos(t), 112 - 24 * math.sin(t), 10 * math.sin(t)), (26 * math.cos(t), 112 + 24 * math.sin(t), -10 * math.sin(t))], 2.4, flat((214, 160, 60)))
        for x in (-96, 96):
            sc.box((x - 14, x + 14), (0, 20), (-26, 26), stone((126, 114, 120), seed=x + 100))
    elif kind == 4:  # Carga apilada con lona
        sc = Scene(320, 230, (160, 218), yaw=20, pitch=10, **FRONT)
        for i, (x, y, s) in enumerate(((-92, 0, 44), (4, 0, 48), (96, 0, 38), (-50, 88, 36))):
            wood = planks((176, 120, 66), 11, 1, 90, i + 2)
            sc.box((x - s, x + s), (y, y + s * 1.84), (-s * .8, s * .8), wood)
            for d in (-1, 1):
                sc.box((x + d * (s - 5) - 5, x + d * (s - 5) + 5), (y, y + s * 1.86), (s * .8, s * .8 + 4), planks((146, 96, 54), 4, 0, 40, i))
            sc.line([(x - s + 8, y + 6, s * .8 + 3), (x + s - 8, y + s * 1.8, s * .8 + 3)], 4.4, planks((146, 96, 54), 4))
        cloth = lambda p, n: rgb(74, 106, 122) * (.76 + .4 * grain(p[:, 0] / 12, p[:, 1] / 7, 4))[:, None]
        sc.grid([[(-6 + 104 * u, 93 + 9 * math.sin(u * 9) * (1 - v) - 46 * max(0, v - .5) * 2, -44 + 88 * min(1, v * 2) + 5 * math.sin(u * 11) * v) for v in np.linspace(0, 1, 8)] for u in np.linspace(0, 1, 14)], cloth)
    else:            # Baranda y mando del laboratorio
        sc = Scene(420, 170, (210, 160), yaw=8, pitch=8, sun=(-.5, .78, .36), warm=(.36, .56, .42), cool=(.2, .32, .32), rim=(.5, 1.0, .5))
        bar = paint((146, 160, 156), 30, rust=.4, seed=5)
        for y in (54, 104):
            sc.line([(-230, y, 0), (230, y, 0)], 6 if y > 90 else 4, bar)
        for x in (-170, -70, 30, 130):
            sc.tube((x, 0, 0), (x, 106, 0), 6, bar, sides=10)
            sc.ball((x, 108, 0), 8, bar)
        sc.box((52, 112), (0, 74), (6, 42), paint((86, 100, 106), 16, rust=.4, seed=9), taper=3)
        sc.box((60, 104), (44, 68), (40, 43), glow((90, 214, 124)))
        for x in (66, 78, 90, 100):
            sc.ball((x, 32, 43), 3, glow((255, 148, 74) if x % 4 else (120, 240, 150)))
    im = sc.finish(110)
    return relight(im, [(118, 60, 190, WARM)] if kind == 0 else [(im.width * .3, 0, im.width * .8, WARM if kind < 5 else GREEN)], .6, 90)


def pack(images, width, name):
    """Hoja sin celdas fijas: devuelve los recortes para copiarlos en el dibujo."""
    x = y = row = 0
    spots = []
    for im in images:
        if x + im.width > width:
            x, y, row = 0, y + row + 2, 0
        spots.append((x, y, im.width, im.height))
        x, row = x + im.width + 2, max(row, im.height)
    out = Image.new('RGBA', (width, y + row))
    for im, (a, b, _, _) in zip(images, spots):
        out.paste(im, (a, b))
    save(out, name)
    print('  ', spots)


def frente(pool):
    pack(pool.map(front, range(6)), 1160, 'quimera-frente.webp')


# ── Objetos ──
def thing(kind):
    if kind < 3:
        sc = Scene(76, 84, (38, 76), yaw=20, pitch=13, **NIGHT)
        body = paint(((196, 66, 46), (170, 58, 44), (70, 56, 58))[kind], 0, rust=(.35, .7, 1)[kind], seed=5)
        band = stripes((226, 176, 62), (44, 36, 42), 6)
        R, T = 21, 60
        rows = []
        for i in range(9 if kind < 2 else 6):
            y = T * i / 8
            ring = []
            for a in np.linspace(0, math.tau, 19):
                r = R + (1.6 if i in (3, 6) else 0)
                if kind == 1:
                    r -= 7 * math.exp(-((y - 34) / 12) ** 2 - ((math.sin((a - 1.2) / 2)) / .32) ** 2)
                if kind == 2 and i > 3:
                    r += 6 * math.sin(a * 5) + (i - 3) * 3
                ring.append((r * math.cos(a), y + (6 * math.sin(a * 7) if kind == 2 and i == 5 else 0), r * math.sin(a)))
            rows.append(ring)
        sc.grid(rows, lambda p, n: np.where((np.abs(p[:, 1] - 34) < 9)[:, None], band(p, n), body(p, n)) if kind < 2 else body(p, n))
        if kind < 2:
            lid = [[(r * math.cos(a), T + (0 if r > 17 else -2), r * math.sin(a)) for a in np.linspace(0, math.tau, 19)] for r in (R, 18, 17, .5)]
            sc.grid(lid, body)
            sc.tube((8, T - 2, 5), (8, T + 2, 5), 4, flat((176, 160, 140)))
        for y in (0, 22.5, 45):
            if kind < 2:
                sc.ring((0, y + 1, 0), (.01, 1, 0), R, 1.7, body, steps=22, sides=6)
        return sc.finish(80)
    if kind == 3:    # Rejilla de vapor
        sc = Scene(150, 46, (75, 30), yaw=0, pitch=32, **NIGHT)
        sc.box((-62, 62), (-6, 0), (-26, 26), flat((28, 24, 32)))
        rim = paint((92, 82, 90), 14, rust=.8, seed=4)
        for z in (-27, 27):
            sc.box((-66, 66), (-5, 4), (z - 4, z + 4), rim)
        for x in (-64, 64):
            sc.box((x - 4, x + 4), (-5, 4), (-31, 31), rim)
        for x in range(-52, 56, 13):
            sc.box((x - 2.6, x + 2.6), (-4, 2), (-26, 26), rim)
        return sc.finish(60)
    if kind == 4:    # Contenedor colgante
        sc = Scene(260, 250, (130, 238), yaw=17, pitch=6, **NIGHT)
        side = corrugated((184, 92, 48), 6, 0, .7, 9)
        sc.box((-92, 92), (0, 88), (-38, 38), side, front=corrugated((184, 92, 48), 6, 2, .7, 9), top=flat((132, 70, 46)))
        edge = paint((150, 72, 44), 0, rust=.8, seed=8)
        for x in (-92, 92):
            for z in (-38, 38):
                sc.box((x - 4, x + 4), (-2, 91), (z - 4, z + 4), edge)
        for y in (0, 88):
            for z in (-38, 38):
                sc.box((-92, 92), (y - 4, y + 4), (z - 3, z + 3), edge)
        board = Image.new('RGB', (60, 16), (184, 92, 48))
        ImageDraw.Draw(board).text((3, 2), 'LOTE 12', fill=(240, 214, 160))
        sc.quad((-34, 34, 38.6), (40, 34, 38.6), (40, 56, 38.6), (-34, 56, 38.6), picture(board, (-34, 56, 38), (74 / 60, 0, 0), (0, -22 / 16, 0)))
        for x in (-88, 88):
            for z in (-36, 36):
                sc.line([(x, 90, z), (0, 176, 0)], 1.8, flat((150, 132, 120)))
        sc.box((-11, 11), (176, 200), (-8, 8), paint((206, 152, 54), 9, rust=.7, seed=9))
        for x in (-5, 5):
            sc.line([(x, 200, 0), (x, 262, 0)], 1.6, flat((120, 108, 112)))
        return relight(sc.finish(120), [(90, 150, 190, WARM)], .56, 100)
    # Tapa y sombra de la boca de alcantarilla: aro con escalera que baja a la luz.
    sc = Scene(176, 62, (62, 34), yaw=0, pitch=24, **NIGHT)
    rim = paint((112, 96, 96), 12, rust=.8, seed=4)
    ring = [(math.cos(a), math.sin(a)) for a in np.linspace(0, math.tau, 25)]
    disc = lambda p, n: blend(rgb(74, 44, 38) * np.ones((len(p), 1)), rgb(236, 158, 78), (-p[:, 2] - 4) / 40 - .1 * noise(p[:, 0] / 4, p[:, 2] / 3, 5)) * np.where(p[:, 2] > 16, .5, 1)[:, None]
    disc.lit = True
    sc.grid([[(r * a, -1, r * .87 * b) for a, b in ring] for r in (44, 24, .5)], disc)
    for x in (-10, 10):
        sc.line([(x, 0, -12), (x, 7, -36)], 2, flat((206, 160, 74)))
    for z in (-15, -22, -29):
        sc.line([(-10, 1, z), (10, 1, z)], 1.6, flat((206, 160, 74)))
    sc.grid([[(r * a, h, r * .87 * b) for a, b in ring] for r, h in ((44, 0), (45, 5), (52, 5), (54, -1))], rim)
    sc.tube((78, 5, 22), (78, 10, 22), 34, paint((104, 92, 94), 9, rust=.8, seed=7), sides=22)
    return sc.finish(70)


def objetos(pool):
    pack(pool.map(thing, range(6)), 560, 'quimera-objetos.webp')


# ── Cámara del laboratorio ──
def chamber(kind):
    if kind < 3:     # Marco de la compuerta y sus dos hojas
        sc = Scene(420, 330, (210, 312), yaw=0, pitch=7, **LAB)
        w, h = 96, 190
        if kind:
            d = -1 if kind == 1 else 1
            x0, x1 = sorted((0, d * w))
            sc.box((x0, x1), (0, h), (-20, -8), paint((116, 128, 126), 24, rust=.5, seed=40 + kind))
            for y in (18, 82, 146):
                sc.box((x0 + 6, x1 - 6), (y, y + 12), (-8, -2), paint((88, 100, 102), 12, rust=.5, seed=y))
            sc.line([(d * 10, 34, -4), (d * 84, 140, -4)], 5, paint((88, 100, 102), 12, seed=3))
            sc.box(tuple(sorted((0, d * 11))), (0, h), (-9, -3), stripes((222, 178, 58), (36, 42, 44), 10))
            return relight(sc.finish(110), [(210, 90, 210, GREEN)], .56, 100)
        wall = stone((96, 110, 110), seed=6)
        for d in (-1, 1):
            sc.box(tuple(sorted((d * w, d * 190))), (0, 330), (-60, 0), wall)
            sc.box(tuple(sorted((d * w, d * (w + 20)))), (0, h + 16), (-6, 12), stripes((214, 172, 58), (40, 44, 46), 12, axis=0))
            sc.line([(d * 150, 0, 14), (d * 150, 330, 14)], 10, paint((84, 150, 104), 26, rust=.4, seed=20 + d))
            for y in (60, 150, 240):
                sc.tube((d * 150, y, 14), (d * 150, y + 9, 14), 14, paint((62, 104, 80), 0, rust=.6, seed=y + d))
            sc.box(tuple(sorted((d * 122, d * 138))), (84, 124), (0, 8), paint((74, 84, 92), 8, seed=30))
            sc.ball((d * 130, 112, 10), 4.4, glow((255, 92, 66)))
        sc.box((-w, w), (h, 330), (-60, 0), wall)
        sc.box((-w - 20, w + 20), (h, h + 22), (-6, 14), paint((70, 84, 88), 20, rust=.5, seed=9))
        for x in (-60, 0, 60):
            sc.tube((x, h + 22, 8), (x, h + 40, 8), 8, paint((120, 124, 128), 0, seed=x + 90))
        board = Image.new('RGB', (118, 18), (24, 38, 42))
        d = ImageDraw.Draw(board)
        d.rectangle((0, 0, 117, 17), outline=(240, 180, 76))
        d.text((10, 3), 'COMPUERTA  SALIDA', fill=(255, 206, 110))
        sc.box((-66, 66), (h + 46, h + 72), (0, 5), flat((24, 32, 36)))
        sc.quad((-64, h + 48, 5.3), (64, h + 48, 5.3), (64, h + 70, 5.3), (-64, h + 70, 5.3), picture(board, (-64, h + 70, 5), (128 / 118, 0, 0), (0, -22 / 18, 0)))
        # Túnel al otro lado: suelo, paredes y luz de salida al muelle.
        tunnel = lambda p, n: blend(rgb(46, 58, 70) * np.ones((len(p), 1)), rgb(255, 178, 104), np.exp(-((p[:, 2] + 200) / 70) ** 2)) * (.82 + .25 * grain(p[:, 0] / 9 + p[:, 2] / 9, p[:, 1] / 9, 3))[:, None]
        tunnel.lit = True
        for d in (-1, 1):
            sc.quad((d * w, 0, -200), (d * w, 0, -20), (d * w, h, -20), (d * w, h, -200), tunnel)
        sc.quad((-w, 0, -200), (w, 0, -200), (w, 0, 0), (-w, 0, 0), tunnel)
        sc.quad((-w, h, -200), (w, h, -200), (w, h, -20), (-w, h, -20), tunnel)
        out = lambda p, n: blend(rgb(255, 170, 110) * np.ones((len(p), 1)), rgb(120, 58, 150), p[:, 1] / 150)
        out.lit = True
        sc.quad((-w, 0, -200), (w, 0, -200), (w, h, -200), (-w, h, -200), out)
        return relight(sc.finish(170), [(80, 210, 130, GREEN), (340, 210, 130, GREEN), (210, 260, 150, WARM)], .5, 160)
    # Cápsula del traje: fondo (3) y cristal con reflejos (4)
    sc = Scene(190, 250, (95, 234), yaw=0, pitch=8, **LAB)
    if kind == 4:
        glass = Image.new('RGBA', (190, 250))
        d = ImageDraw.Draw(glass)
        d.rectangle((48, 50, 141, 200), fill=(120, 232, 255, 46))
        for x, w, a in ((56, 7, 120), (68, 3, 90), (128, 5, 80)):
            d.rectangle((x, 58, x + w, 192), fill=(214, 252, 255, a))
        for x in (48, 140):
            d.rectangle((x, 50, x + 1, 200), fill=(196, 246, 255, 190))
        return glass
    base = paint((96, 108, 116), 15, rust=.35, seed=5)
    sc.tube((0, 0, 0), (0, 16, 0), 66, base, 60, sides=26)
    sc.tube((0, 16, 0), (0, 32, 0), 54, paint((70, 82, 92), 12, seed=6), sides=26)
    sc.tube((0, 186, 0), (0, 206, 0), 54, paint((70, 82, 92), 12, seed=7), 60, sides=26)
    sc.tube((0, 206, 0), (0, 222, 0), 44, base, 30, sides=22)
    glowback = lambda p, n: blend(rgb(24, 58, 92) * np.ones((len(p), 1)), rgb(120, 226, 255), np.exp(-((p[:, 0] / 26) ** 2 + ((p[:, 1] - 96) / 60) ** 2)))
    glowback.lit = True
    sc.grid([[(47 * math.cos(a), y, 47 * math.sin(a)) for y in (32, 80, 130, 186)] for a in np.linspace(math.pi, math.tau, 12)], glowback)
    for d in (-1, 1):
        sc.line([(d * 58, 10, 0), (d * 58, 208, 0)], 5, paint((150, 156, 160), 24, seed=12 + d))
        sc.line([(d * 58, 204, 0), (d * 84, 212, 0), (d * 84, 10, -10)], 4, paint((84, 120, 190), 14, seed=14 + d))
    for x in (-30, 0, 30):
        sc.ball((x, 9, 60), 4, glow((110, 226, 255)))
    return relight(sc.finish(120), [(95, 130, 120, BLUE)], .6, 110)


def camara(pool):
    pack(pool.map(chamber, range(5)), 1268, 'quimera-camara.webp')


if __name__ == '__main__':
    jobs = dict(accesos=accesos, pilares=pilares, casco=casco, frente=frente, objetos=objetos, camara=camara)
    with Pool() as pool:
        for name in sys.argv[1:] or jobs:
            jobs[name](pool)
