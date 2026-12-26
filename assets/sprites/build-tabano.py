"""Piezas nuevas de Fuga del Sol: el helicóptero Tábano y la rampa de obra.

    python assets/sprites/build-tabano.py [carpeta de vistas previas] [tabano|rampa]

  assets/sprites/tabano-24.webp        de frente: 4 giros del rotor × (izquierda, recto, derecha) × (entero, dañado); 24 de 256×128 en 4 columnas
  assets/sprites/rampa-obra-2.webp     rampa vista desde el coche, con las flechas apagadas y encendidas (2 de 224×120)
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, rgb, paint, stripes, planks  # noqa: E402

HERE = Path(__file__).parent
DUSK = dict(sun=(-.4, .74, .54), warm=(1.14, .9, .86), cool=(.38, .36, .58), rim=(1.0, .5, .56))
STEEL, DARK, RED = (78, 84, 92), (44, 44, 58), (178, 44, 48)


def tabano(k):
    """+z mira a la cámara: vuela de espaldas a la marcha, encarado al coche."""
    beat, bank, hurt = k % 4, k // 4 % 3 - 1, k > 11
    sc = Scene(256, 128, (128, 74), yaw=bank * 15, pitch=-7, scale=1.16, **DUSK)
    lean = bank * .2

    def at(x, y, z):
        return x * math.cos(lean) - y * math.sin(lean), x * math.sin(lean) + y * math.cos(lean), z
    skin, dark = paint(STEEL, 15, True, .12 + .5 * hurt, 3), paint(DARK, 11, True, .1 + .4 * hurt, 5)
    red, iron = flat(rgb(*RED)), flat(rgb(34, 32, 44))
    # Cola y rotor trasero, detrás del fuselaje.
    sc.tube(at(0, 8, -20), at(0, 14, -96), 8, dark, r2=3, sides=14)
    sc.quad(at(0, 12, -84), at(0, 36, -100), at(0, 36, -92), at(0, 12, -72), red, None, [(.6, .2, .7)] * 4)
    # Fuselaje de insecto: tórax ancho, morro partido en dos cabinas.
    sc.tube(at(0, 5, -26), at(0, 3, 14), 21, skin, r2=20, sides=22)
    sc.tube(at(0, 3, 14), at(0, -4, 40), 20, skin, r2=8, sides=22)
    sc.ball(at(0, -5, 39), 8.4, dark)
    for s in (-1, 1):
        glass = glow(rgb(236, 112, 62)) if not hurt or s < 0 else flat(rgb(30, 26, 36))
        sc.ball(at(s * 10, 6, 23), 11.4, iron)
        sc.ball(at(s * 10.6, 6.6, 25.4), 10.6, glass)
        if not hurt or s < 0:
            sc.ball(at(s * 9, 11, 32), 3.4, glow(rgb(255, 214, 150)))
        # Aletas con lanzadores y luz de punta.
        sc.quad(at(s * 17, 2, -12), at(s * 58, -3, -8), at(s * 58, -3, 6), at(s * 17, 1, 10), skin, None, [(0, 1, .3)] * 4)
        sc.quad(at(s * 17, 1, 10), at(s * 58, -3, 6), at(s * 58, -5.4, 6), at(s * 17, -3, 10), red, None, [(0, 0, 1)] * 4)
        for x in (32, 50):
            sc.tube(at(s * x, -10, -12), at(s * x, -10, 13), 7, dark, sides=16)
            for a in range(6):
                u = a / 6 * math.tau
                sc.tube(at(s * x + 3.9 * math.cos(u), -10 + 3.9 * math.sin(u), 13), at(s * x + 3.9 * math.cos(u), -10 + 3.9 * math.sin(u), 13.8), 1.5, flat(rgb(14, 12, 20)), sides=8)
            sc.line([at(s * x, -4, 0), at(s * x, -6, 0)], 1.6, iron)
        sc.ball(at(s * 59, -3.6, 2), 2.4, glow(rgb(255, 84, 84) if s < 0 else rgb(110, 240, 160)))
        # Patines.
        sc.line([at(s * 11, -13, 12), at(s * 18, -25, 14)], 1.4, iron)
        sc.line([at(s * 11, -13, -12), at(s * 18, -25, -12)], 1.4, iron)
        sc.tube(at(s * 18, -25, -24), at(s * 18, -25, 26), 1.8, flat(rgb(96, 92, 104)), sides=8)
        # Tomas de motor junto al mástil.
        sc.tube(at(s * 11, 23, -16), at(s * 11, 22, 6), 7.4, dark, sides=16)
        sc.tube(at(s * 11, 22, 6), at(s * 11, 22, 7), 5.4, glow(rgb(255, 116, 60)) if hurt else flat(rgb(16, 14, 22)), sides=14)
    # Cañón de barbilla, con la cadena de munición.
    sc.ball(at(0, -16, 27), 6.4, iron)
    for x in (-2.4, 2.4):
        sc.tube(at(x, -17, 30), at(x, -19, 46), 1.6, flat(rgb(70, 68, 80)), sides=8)
    sc.box((-9, 9), (-12, -7), (16, 30), stripes((214, 158, 60), (40, 36, 48), 5))
    # Mástil y palas: cuatro posiciones por vuelta y un velo que las une.
    sc.tube(at(0, 22, -6), at(0, 37, -6), 3, iron, sides=12)
    sc.ball(at(0, 37, -6), 4.6, flat(rgb(110, 104, 116)))
    for b in range(4):
        a = b * math.pi / 2 + beat * math.pi / 8 + .2
        r, w = 92, 3.8
        x, z = math.cos(a), math.sin(a)
        p = [at(6 * x - w * z, 38, -6 + 6 * z + w * x), at(r * x - w * z, 43, -6 + r * z + w * x), at(r * x + w * z, 43, -6 + r * z - w * x), at(6 * x + w * z, 38, -6 + 6 * z - w * x)]
        sc.quad(*p, flat(rgb(58, 54, 68)), None, [(0, -.6, .8)] * 4)
        tip = [at(q * x, 43.2, -6 + q * z) for q in (82, 91)]
        sc.line(tip, 2, flat(rgb(236, 184, 70)))
    if hurt:
        for x, y, z in ((-14, 12, 14), (12, -4, 26), (30, 0, 8), (-44, -2, 7), (6, 18, 10)):
            sc.ball(at(x, y, z), 5, flat(rgb(18, 14, 20)))
            sc.ball(at(x + 1, y, z + 4), 2.2, glow(rgb(255, 150, 60)))
    return sc.finish(110, ink=(16, 12, 24))


def ramp(k):
    """Sube alejándose de la cámara: se ve el tablero con sus flechas y el bastidor de andamio."""
    sc = Scene(224, 120, (112, 100), yaw=0, pitch=17, **DUSK)
    deck = lambda x, z: (x, 3 + 40 * max(0, (44 - z) / 104) ** 1.25, z)
    rows = [44 - i * 104 / 10 for i in range(11)]
    wood = planks((176, 122, 78), 13, 0, 60, 4)
    for z0, z1 in zip(rows, rows[1:]):
        sc.quad(deck(-78, z1), deck(78, z1), deck(78, z0), deck(-78, z0), wood, None, [(0, .8, .6)] * 4)
    lit = glow(rgb(255, 216, 92)) if k else flat(rgb(232, 170, 62))
    for n, z in enumerate((26, -2, -30)):
        for s in (-1, 1):
            up = lambda x, y: tuple(v + (.9 if j == 1 else 0) for j, v in enumerate(deck(x, y)))
            sc.quad(up(0, z - 17), up(s * 40, z + 4), up(s * 40, z + 15), up(0, z - 6), lit, None, [(0, .8, .6)] * 4)
    for s in (-1, 1):
        for z0, z1 in zip(rows, rows[1:]):
            a, b = deck(s * 78, z0), deck(s * 78, z1)
            sc.quad((s * 84, b[1] + 4, z1), (s * 76, b[1] + 4, z1), (s * 76, a[1] + 4, z0), (s * 84, a[1] + 4, z0), stripes((236, 184, 64), (42, 38, 50), 8, axis=2), None, [(0, .8, .6)] * 4)
            sc.quad((s * 84, b[1] + 4, z1), (s * 84, a[1] + 4, z0), (s * 84, 0, z0), (s * 84, 0, z1), paint((150, 60, 52), 13, True, .4, 6), None, [(s, 0, .5)] * 4)
        top = deck(0, -60)[1]
        sc.tube((s * 84, 0, -58), (s * 84, top + 26, -58), 2.6, flat(rgb(110, 104, 118)), sides=10)
        sc.ball((s * 84, top + 28, -58), 5.4, glow(rgb(255, 176, 70)) if k else flat(rgb(170, 92, 40)))
    sc.box((-78, 78), (0, 3), (42, 47), stripes((236, 184, 64), (42, 38, 50), 10))
    return sc.finish(110, ink=(17, 14, 24))


def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    only = sys.argv[2:]
    with Pool(8) as pool:
        for make, count, cols, name in ((tabano, 24, 4, 'tabano-24'), (ramp, 2, 2, 'rampa-obra-2')):
            if only and make.__name__ not in only:
                continue
            cells = pool.map(make, range(count))
            w, h = cells[0].size
            page = Image.new('RGBA', (w * cols, h * (count // cols)))
            for i, im in enumerate(cells):
                page.paste(im, (i % cols * w, i // cols * h))
            page.save(HERE / (name + '.webp'), 'WEBP', lossless=True, quality=100, method=6)
            print(name, page.size)
            if shots:
                back = Image.new('RGBA', page.size, (150, 90, 130, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'f-{name}.png')


if __name__ == '__main__':
    main()
