"""Barcos que viran y gabarras amarradas de la misión 09.

    python assets/sprites/build-delta-salida.py [carpeta de vistas previas] [salida|gabarras|balsa]

  assets/sprites/barcos-salida-8.webp    los tres barcos del convoy de proa a costado: dos filas de 8 giros por barco, celdas de 300×210
  assets/sprites/gabarra-popa.webp       gabarras vistas por la popa, pegadas al muro: contenedores, draga y tolva (3 de 200×190)
  assets/sprites/balsa-suministro-2.webp aro salvavidas con tablas para los suministros (2 de 104×64, base en 52,44)

Los barcos son los mismos modelos de build-convoy-delta.py con otra cámara: no se redibuja nada.
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import modelo_pixel  # noqa: E402
from modelo_pixel import Scene, flat, glow, paint, planks, rgb, stripes, stone  # noqa: E402

HERE = Path(__file__).parent
SUNSET = dict(sun=(-.5, .58, .64), warm=(1.2, .92, .72), cool=(.4, .36, .54), rim=(1.0, .56, .34))
YAWS = tuple(86 - i * 62 / 15 for i in range(16))


def convoy():
    spec = importlib.util.spec_from_file_location('convoy', HERE / 'build-convoy-delta.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def ship(job):
    boat, yaw = job
    module = convoy()
    # El mismo barco con la cámara girada y sin la obra viva: lo que va bajo el agua no se ve.
    module.Scene = lambda w, h, origin: modelo_pixel.Scene(w, h, (150, origin[1]), yaw=yaw, pitch=13)

    def at(self, t, s, side=1, inset=0, lift=0):
        y = 3 + (self.top(t) - 3) * s
        return (-self.l / 2 + self.l * t + self.rake * s * max(0, (t - .55) / .45) ** 2, y + lift, side * max(.3, self.half(t, .25 + .75 * s) - inset))
    module.Hull.at = at
    cell = [module.trawler, module.tug, module.launch][boat](module.cast())
    return cell


def barge(k):
    """La popa mira a la cámara y el casco se aleja canal adentro, paralelo al muro."""
    sc = Scene(200, 190, (100, 158), yaw=9, pitch=15, **SUNSET)
    hull = paint([(120, 54, 50), (54, 76, 98), (84, 88, 74)][k], 24, True, .7, 3)
    dark, deck = flat(rgb(34, 30, 42)), planks((132, 104, 84), 9, 0, 60, 6)
    back = -230
    sc.quad((-58, 34, 0), (58, 34, 0), (50, -8, 4), (-50, -8, 4), hull, None, [(0, -.1, 1)] * 4)
    for s in (-1, 1):
        sc.quad((s * 58, 34, 0), (s * 58, 34, back), (s * 50, -8, back), (s * 50, -8, 4), hull, None, [(s, -.1, .1)] * 4)
    sc.quad((-58, 34, back), (58, 34, back), (58, 34, 0), (-58, 34, 0), deck, None, [(0, 1, .2)] * 4)
    sc.box((-61, 61), (30, 36), (-3, 4), stripes((226, 168, 60), (44, 38, 50), 11))
    for s in (-1, 1):
        sc.box((min(s * 56, s * 61), max(s * 56, s * 61)), (30, 38), (back, 0), planks((176, 122, 72), 40, 2, 30, 4))
        sc.ring((s * 30, 12, 7), (0, 0, 1), 9, 3.6, dark)
        sc.tube((s * 46, 36, -8), (s * 46, 46, -8), 3, flat(rgb(74, 72, 84)))
        sc.tube((s * 46, 45, -8), (s * 46, 48, -8), 4.4, flat(rgb(140, 138, 146)))
        sc.ball((s * 54, 44, -2), 3, glow(rgb(255, 92, 70) if s < 0 else rgb(110, 240, 160)))
    if k == 0:
        tones = [(182, 70, 52), (62, 112, 130), (204, 152, 66), (112, 118, 94), (158, 60, 60), (72, 96, 126)]
        for i in range(6):
            x, z = -52 + i % 2 * 54, -26 - i // 2 * 66
            sc.box((x, x + 50), (36, 66), (z - 58, z), paint(tones[i], 6, False, .5, 8 + i), front=paint(tones[i], 6, False, .5, 20 + i, 0))
        sc.box((-52, -2), (66, 96), (-84, -26), paint((150, 58, 58), 6, False, .5, 17))
    elif k == 1:
        sc.box((-28, 28), (36, 82), (-70, -22), paint((196, 184, 164), 16, True, .5, 5), taper=2)
        for x in (-20, 4):
            sc.box((x, x + 16), (56, 72), (-22, -20.4), glow(rgb(255, 206, 118)))
        sc.box((-34, 34), (82, 87), (-76, -18), flat(rgb(70, 56, 66)))
        sc.tube((14, 87, -50), (14, 112, -50), 7, paint((142, 74, 52), 0, False, .8, 4), sides=14)
        sc.line([(-18, 87, -70), (-40, 142, -110), (-6, 128, -170)], 4, paint((222, 166, 58), 0, False, .6, 7))
        for i in range(6):
            sc.ball((-34 + i * 14, 40, -100 - i % 3 * 26), 15, stone((116, 98, 80), seed=i))
    else:
        for s in (-1, 1):
            sc.quad((s * 52, 60, -14), (s * 52, 60, -200), (s * 40, 36, -190), (s * 40, 36, -22), paint((96, 100, 84), 20, True, .8, 9), None, [(-s, .4, .3)] * 4)
        sc.quad((-52, 60, -14), (52, 60, -14), (42, 36, -10), (-42, 36, -10), paint((112, 116, 96), 20, True, .8, 10), None, [(0, .2, 1)] * 4)
        for i in range(12):
            sc.ball((-34 + i * 41 % 72, 54 + i % 2 * 5, -34 - i * 13), 13, stone((150, 116, 78), seed=i + 4))
        sc.tube((-46, 60, -12), (-46, 86, -12), 1.6, flat(rgb(140, 138, 146)))
        sc.ball((-46, 88, -12), 3.4, glow(rgb(255, 214, 120)))
    return sc.finish(130, ink=(18, 14, 26))


def raft(k):
    sc = Scene(104, 64, (52, 44), yaw=k * 14, pitch=30, **SUNSET)

    def band(p, n):
        import numpy as np
        a = np.arctan2(p[:, 2], p[:, 0])
        return np.where((np.mod(a + .4, math.pi / 2) < .8)[:, None], rgb(226, 78, 50), rgb(244, 234, 212))
    sc.box((-25, 25), (1, 4), (-20, 20), planks((176, 124, 76), 8, 0, 60, 4))
    sc.ring((0, 3, 0), (.001, 1, 0), 30, 7, band, None, 40)
    sc.ring((0, 3, 0), (.001, 1, 0), 38, 1.2, flat(rgb(214, 186, 128)), None, 40)
    for a in range(4):
        x, z = 30 * math.cos(a * math.pi / 2 + .8), 30 * math.sin(a * math.pi / 2 + .8)
        sc.ball((x, 11, z), 2.4, glow(rgb(120, 255, 190) if (a + k) % 2 else rgb(50, 120, 96)))
    return sc.finish(80, ink=(18, 14, 26))


JOBS = {'salida': (ship, [(b, y) for b in range(3) for y in YAWS], 8, 'barcos-salida-8.webp'),
        'gabarras': (barge, range(3), 3, 'gabarra-popa.webp'), 'balsa': (raft, range(2), 2, 'balsa-suministro-2.webp')}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(10) as pool:
        running = [(name, pool.map_async(JOBS[name][0], list(JOBS[name][1]), 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, cols, path = work.get(), JOBS[name][2], HERE / JOBS[name][3]
            w, h = cells[0].size
            page = Image.new('RGBA', (w * cols, h * (len(cells) // cols)))
            for i, im in enumerate(cells):
                page.paste(im, (i % cols * w, i // cols * h))
            page.save(path, 'WEBP', lossless=True, quality=100, method=6)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (56, 96, 104, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f's-{name}.png')


if __name__ == '__main__':
    main()
