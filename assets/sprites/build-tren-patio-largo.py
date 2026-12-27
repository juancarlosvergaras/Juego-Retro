"""Patio de trenes del Expreso 13: vagones apartados al amanecer, entre el patio de vías y el taller.

    python assets/sprites/build-tren-patio-largo.py

  assets/worlds/tren-apartadero.webp  2360 × 540, con el pie de los vagones en y=305 y las mismas vías que tren-patio.webp.
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, rgb, grain  # noqa: E402
spec = importlib.util.spec_from_file_location('estaciones', Path(__file__).parent / 'build-tren-estaciones.py')
E = importlib.util.module_from_spec(spec)
spec.loader.exec_module(E)

W, H, FOOT = 2360, 540, 305
HERE = Path(__file__).parent
WORLDS = HERE.parent / 'worlds'
DAWN = {**E.LOOK, 'warm': (1.2, .86, .64), 'cool': (.46, .44, .62)}
IRON = paint((84, 82, 96), 0, rust=.45, seed=4)
DARK = flat(rgb(34, 32, 44))


def bogie(sc, x):
    for k in (-24, 24):
        E.spoked(sc, x + k, 17, 27, 17, 8)
    sc.box((x - 40, x + 40), (16, 24), (30, 35), IRON)
    sc.box((x - 12, x + 12), (10, 30), (30, 36), IRON)


def frame(sc, x, w):
    """Bastidor, topes y dos carretones: lo común a todos los vagones."""
    sc.box((x, x + w), (32, 42), (-24, 28), IRON)
    for side, d in ((x, -1), (x + w, 1)):
        for z in (-14, 18):
            sc.tube((side, 38, z), (side + d * 9, 38, z), 3.4, IRON, sides=10)
            sc.tube((side + d * 9, 38, z), (side + d * 12, 38, z), 7, flat(rgb(170, 166, 180)), sides=16)
    bogie(sc, x + 48)
    bogie(sc, x + w - 48)


def boxcar(sc, x, w, tone, text, seed, ajar=False):
    frame(sc, x, w)
    wall = paint(tone, 24, rust=.55, seed=seed)
    sc.box((x + 4, x + w - 4), (42, 136), (-24, 26), wall)
    # Techo curvo de chapa y pasarela.
    arc = [(-28, 134), (-24, 143), (-10, 150), (4, 151), (20, 146), (30, 136)]
    roof = paint((96, 92, 108), 30, rust=.4, seed=seed + 3)
    sc.grid([[(a, h, z) for z, h in arc] for a in np.linspace(x, x + w, 9)], roof)
    for k in np.arange(x + 14, x + w - 8, 27):
        sc.box((k, k + 3.4), (44, 134), (26, 29), wall)
    # Puerta corredera con su carril; entreabierta deja ver el interior.
    c = x + w / 2
    slide = 26 if ajar else 0
    sc.quad((c - 30, 46, 29.4), (c + 30, 46, 29.4), (c + 30, 128, 29.4), (c - 30, 128, 29.4), flat(rgb(16, 14, 24)))
    sc.box((c - 30 + slide, c + 30 + slide), (45, 129), (30, 33), planks((min(255, tone[0] + 24), tone[1] + 16, tone[2] + 12), 9, 0, 60, seed))
    sc.line([(c - 28 + slide, 48, 34), (c + 28 + slide, 126, 34)], 1.8, IRON)
    sc.box((c - 64, c + 66), (129, 133), (29, 35), IRON)
    sc.box((c - 66, c + 66), (40, 43), (29, 35), IRON)
    E.plate(sc, text, x + 16, 84, 11, (238, 222, 184), tuple(int(v * .72) for v in tone), 31, None)
    for y in range(48, 132, 13):
        sc.line([(x + w - 22, y, 32), (x + w - 10, y, 32)], 1.3, flat(rgb(190, 184, 196)))


def tanker(sc, x, w, seed):
    frame(sc, x, w)
    skin = E.steel((196, 176, 140), (x + 60, x + w / 2, x + w - 60), seed=seed, y0=88, y1=40)
    sc.tube((x + 14, 88, 2), (x + w - 14, 88, 2), 40, skin, sides=40)
    for side, d in ((x + 14, -1), (x + w - 14, 1)):
        sc.tube((side, 88, 2), (side + d * 9, 88, 2), 40, skin, 24, sides=40)
    # Banda de aviso, cúpula con pasarela y escalera.
    sc.tube((x + w / 2 - 26, 88, 2), (x + w / 2 + 26, 88, 2), 40.8, paint((176, 54, 44), 0, rust=.4, seed=seed), sides=40)
    sc.tube((x + w / 2, 122, 2), (x + w / 2, 144, 2), 15, IRON, 14, sides=24)
    sc.tube((x + w / 2, 144, 2), (x + w / 2, 149, 2), 17, flat(rgb(150, 144, 160)), 10, sides=24)
    for k in (x + 40, x + w - 40):
        sc.box((k - 6, k + 6), (42, 60), (-20, 26), IRON)
    for y in range(46, 128, 12):
        sc.line([(x + w / 2 + 44, y, 43 - abs(y - 88) * .28), (x + w / 2 + 58, y, 43 - abs(y - 88) * .28)], 1.4, flat(rgb(196, 190, 204)))
    E.plate(sc, 'INFLAMABLE', x + 34, 80, 10, (250, 232, 190), (150, 46, 38), 44, None)


def hopper(sc, x, w, tone, seed):
    frame(sc, x, w)
    wall = paint(tone, 30, rust=.7, seed=seed)
    sc.box((x + 6, x + w - 6), (42, 112), (-24, 28), wall)
    for k in np.arange(x + 16, x + w - 10, 30):
        sc.box((k, k + 5), (44, 112), (28, 32), wall)
    sc.box((x + 2, x + w - 2), (112, 117), (-27, 32), IRON)
    rng = np.random.default_rng(seed)
    for _ in range(150):
        a = rng.random()
        top = 116 + 20 * math.sin(math.pi * a) ** .7 * rng.uniform(.4, 1)
        sc.ball((x + 14 + a * (w - 28), top, rng.uniform(-14, 22)), rng.uniform(5, 9), flat(tuple(rng.integers(34, 62) * np.array((1, .96, 1.14)))))


def tower(sc, x):
    """Aguada: depósito de madera con aros sobre una torre de vigas."""
    wood = planks((132, 86, 60), 9, 1, 80, 8)
    for dx in (-34, 34):
        for z in (-26, 12):
            sc.box((x + dx - 4, x + dx + 4), (0, 150), (z - 4, z + 4), IRON)
    for y in (50, 104):
        sc.box((x - 38, x + 38), (y, y + 6), (12, 17), IRON)
    sc.line([(x - 34, 4, 18), (x + 34, 104, 18)], 2, IRON)
    sc.line([(x + 34, 4, 18), (x - 34, 104, 18)], 2, IRON)
    sc.box((x - 50, x + 50), (150, 157), (-40, 30), IRON)
    sc.tube((x, 157, -6), (x, 236, -6), 44, wood, 42, sides=34)
    for y in (166, 190, 214, 232):
        sc.tube((x, y, -6), (x, y + 4, -6), 45.4, IRON, sides=34)
    sc.tube((x, 236, -6), (x, 262, -6), 48, paint((110, 60, 52), 0, rust=.6, seed=5), 3, sides=34)
    sc.tube((x + 44, 168, 8), (x + 86, 150, 16), 5, IRON, sides=12)
    sc.tube((x + 86, 150, 16), (x + 88, 118, 16), 6.4, flat(rgb(52, 50, 62)), 8, sides=12)


def mast(sc, x, h=236):
    """Torre de focos del patio."""
    sc.box((x - 11, x + 11), (0, 12), (-8, 14), paint((150, 146, 156), 0, rust=.3, seed=3))
    sc.tube((x, 10, 2), (x, h, 2), 5, IRON, 3.4, sides=10)
    sc.box((x - 28, x + 28), (h, h + 5), (-4, 8), IRON)
    for k in (-19, 0, 19):
        sc.box((x + k - 7, x + k + 7), (h + 5, h + 18), (0, 8), DARK)
        sc.quad((x + k - 5, h + 7, 8.6), (x + k + 5, h + 7, 8.6), (x + k + 5, h + 16, 8.6), (x + k - 5, h + 16, 8.6), glow((255, 236, 184)))


def gantry(sc, x, w):
    """Pórtico de señales sobre las vías de apartado."""
    for k in (x, x + w):
        sc.box((k - 5, k + 5), (0, 206), (-6, 6), IRON)
        for y in range(10, 200, 24):
            sc.line([(k - 5, y, 7), (k + 5, y + 24, 7)], 1.4, flat(rgb(140, 134, 150)))
    for y in (188, 210):
        sc.box((x, x + w), (y, y + 5), (-4, 5), IRON)
    for k in np.arange(x, x + w - 8, 26):
        sc.line([(k, 190, 5), (k + 13, 212, 5), (k + 26, 190, 5)], 1.6, IRON)
    for i, k in enumerate(np.linspace(x + 40, x + w - 40, 3)):
        sc.box((k - 9, k + 9), (146, 188), (4, 12), DARK)
        for j, tone in enumerate(((255, 84, 62), (255, 190, 84), (110, 255, 168))):
            on = j == (0, 2, 0)[i]
            sc.ball((k, 180 - j * 13, 12), 4.6, glow(tone) if on else flat(tuple(v * .28 for v in tone)))


def piece(job):
    """Cada pieza se modela en su propio lienzo: así se reparten entre los núcleos."""
    name, x, *rest = job
    wide = {'mast': 80, 'tower': 170, 'gantry': 400}.get(name, 400)
    left = 60 if name != 'mast' else 40
    sc = Scene(wide, 330, (0, FOOT), yaw=0, pitch=8, **DAWN)
    globals()[name](sc, left, *rest)
    return x - left, sc.finish(90, ink=(15, 13, 24))


def siding(items, pool):
    page = Image.new('RGBA', (W, 330))
    rail = np.zeros((330, W, 4), 'uint8')
    rail[FOOT - 5:FOOT - 3] = (214, 206, 214, 255)
    rail[FOOT - 3:FOOT + 1] = (92, 76, 84, 255)
    page.alpha_composite(Image.fromarray(rail))
    for x, im in pool.map(piece, items):
        page.alpha_composite(im.crop((max(0, -x), 0, min(im.width, W - x), 330)), (max(0, x), 0))
    return page


def main():
    pool = Pool(8)
    land = Image.open(WORLDS / 'tren-paisaje.webp').convert('RGB').crop((0, 640, 1440, 960))
    page = Image.new('RGB', (W, FOOT))
    big = land.resize((1656, 368), Image.LANCZOS)
    for x in (-420, 1236):
        page.paste(big, (x, FOOT - 368 + 26))
    # Segunda fila de vagones, lejos y a contraluz.
    back = siding([('hopper', 40, 250, (96, 78, 84), 21), ('boxcar', 330, 270, (104, 70, 76), 'SIERRA', 22), ('boxcar', 640, 270, (84, 78, 96), 'CARGA', 23), ('tanker', 950, 260, 24), ('hopper', 1250, 250, (92, 74, 80), 25),
                   ('boxcar', 1540, 270, (100, 74, 78), 'CORREO', 26), ('tanker', 1850, 260, 27), ('boxcar', 2140, 270, (88, 74, 90), 'SIERRA', 28)], pool)
    small = back.resize((round(W * .62), round(330 * .62)), Image.LANCZOS)
    a = np.asarray(small).astype(float)
    a[..., :3] = a[..., :3] * .46 + np.array((86, 58, 78)) * .42
    a[..., 3] = np.where(a[..., 3] > 120, 255, 0)
    small = Image.fromarray(a.clip(0, 255).astype('uint8'))
    page = page.convert('RGBA')
    for x in (-180, round(W * .62) - 180):
        page.alpha_composite(small.crop((max(0, -x), 0, min(small.width, W - x), small.height)), (max(0, x), FOOT - round(FOOT * .62) - 16))
    # Bruma baja del amanecer entre las dos filas.
    haze = np.zeros((FOOT, W, 4))
    haze[..., :3] = (232, 150, 112)
    haze[..., 3] = (np.clip((np.arange(FOOT) - 150) / 150, 0, 1) ** 1.6 * 74)[:, None]
    page.alpha_composite(Image.fromarray(haze.astype('uint8')))
    ground = E.ballast(W, (338 + 90, 402 + 90), seed=11)
    front = siding([('mast', 26), ('boxcar', 70, 286, (132, 62, 48), 'EXPRESO 13', 2), ('tanker', 390, 274, 3), ('tower', 742), ('hopper', 850, 270, (74, 92, 100), 4), ('mast', 1150),
                    ('boxcar', 1188, 286, (62, 92, 82), 'SIERRA · 7', 6, True), ('gantry', 1500, 330), ('boxcar', 1524, 286, (150, 104, 56), 'CORREO', 7), ('mast', 1868), ('tanker', 1906, 274, 8), ('hopper', 2210, 270, (112, 66, 56), 9)], pool)
    pic = np.asarray(front).copy()
    pic[..., 3] = np.where(pic[..., 3] > 110, 255, 0)
    page.alpha_composite(Image.fromarray(pic).crop((0, 0, W, FOOT)), (0, 0))
    out = Image.new('RGB', (W, H))
    g = ground.convert('RGB')
    out.paste(g, (0, H - g.height))
    out.paste(page.convert('RGB'), (0, 0))
    # Sombra de los vagones sobre el balasto y luz de los focos.
    a = np.asarray(out).astype(float)
    ys = np.arange(H)
    a *= (1 - .55 * np.exp(-np.clip(ys - FOOT, 0, None) / 16.) * (ys >= FOOT))[:, None, None]
    yy, xx = np.mgrid[FOOT:H, 0:W]
    for x in (26, 1150, 1868):
        k = np.exp(-((xx - x) / 150.) ** 2 - ((yy - 400) / 80.) ** 2)[..., None]
        a[FOOT:] += k * np.array((64, 44, 20))
    out = Image.fromarray(a.clip(0, 255).astype('uint8'))
    out.save(WORLDS / 'tren-apartadero.webp', 'WEBP', quality=93, method=5)
    print(out.size, (WORLDS / 'tren-apartadero.webp').stat().st_size)


if __name__ == '__main__':
    main()
