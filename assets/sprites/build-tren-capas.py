"""Paisaje en marcha, puertas de acceso y primer plano del Expreso 13.

    python assets/sprites/build-tren-capas.py [paisaje via accesos frente]

  assets/worlds/tren-paisaje.webp   1440×960: ciudad de noche, sierra antes del alba y sierra al amanecer (320 cada una)
  tren-via.webp       vía contigua y balasto, 1200×96 nítidos y barridos por la velocidad; debajo, talud y túnel
  tren-accesos.webp   puertas del andén, la terminal y el taller: marco iluminado (320×232) y persiana debajo
  tren-frente.webp    piezas que pasan por delante de la cámara (RECTS)
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('estaciones', HERE / 'build-tren-estaciones.py')
E = importlib.util.module_from_spec(spec)
spec.loader.exec_module(E)
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, masonry, stone, noise, grain, blend, rgb  # noqa: E402
WORLDS, BRASS, IRON, DARK, LOOK = E.WORLDS, E.BRASS, E.IRON, E.DARK, E.LOOK
RECTS = dict(columna=(0, 0, 150, 460), farola=(152, 0, 150, 300), maletas=(304, 0, 380, 170), asientos=(686, 0, 420, 170),
             ruedas=(0, 462, 380, 200), senal=(382, 172, 130, 490), cadena=(514, 172, 110, 420), sacas=(626, 172, 380, 190))


def quant(im, n=220):
    return im.convert('RGB').quantize(n, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')


def mirrored(im):
    page = Image.new('RGB', (im.width * 2, im.height))
    page.paste(im, (0, 0))
    page.paste(im.transpose(Image.FLIP_LEFT_RIGHT), (im.width, 0))
    return page


def grade(im, low, high, sky=0):
    """Etalonado: sombras y luces hacia dos tonos, conservando las ventanas encendidas."""
    a = np.array(im).astype(float) / 255
    luma = (a @ np.array((.3, .59, .11)))[..., None]
    warm = np.clip((a[..., :1] - a[..., 2:]) * 2.2 - .5, 0, 1) * (luma > .42)
    warm[:sky] *= .16
    base = a * (np.array(low) * (1 - luma) + np.array(high) * luma)
    return Image.fromarray(np.clip((base * (1 - warm) + a * warm) * 255, 0, 255).astype(np.uint8))


def paisaje():
    page = Image.new('RGB', (1440, 960))
    city = Image.open(WORLDS / 'mission-06' / 'ciudad.webp').convert('RGB').resize((720, 480), Image.LANCZOS).crop((0, 56, 720, 376))
    page.paste(quant(mirrored(grade(city, (.72, .8, 1.12), (.36, .42, .84), 196))), (0, 0))
    # La sierra del desierto sin carretera: antes del alba y con el sol fuera.
    land = Image.open(WORLDS / 'mission-04' / 'carretera-atardecer-v1.png').convert('RGB').crop((0, 0, 1080, 334)).resize((720, 223), Image.LANCZOS)
    tall = Image.new('RGB', (720, 320))
    top = np.array(land)[:3].mean((0, 1))
    tall.paste(tuple(int(v) for v in top), (0, 0, 720, 100))
    tall.paste(land, (0, 97))
    a = np.array(tall).astype(float)
    rise = np.linspace(.62, 1, 100)[:, None, None]
    a[:100] = a[:100] * rise
    tall = Image.fromarray(a.astype(np.uint8))
    page.paste(quant(mirrored(grade(tall, (.7, .66, 1.2), (.56, .46, .86)))), (0, 320))
    page.paste(quant(mirrored(grade(tall, (.96, .78, .98), (1.12, .92, .86)))), (0, 640))
    page.save(WORLDS / 'tren-paisaje.webp', 'WEBP', lossless=True, quality=100, method=5)
    print('tren-paisaje', page.size, (WORLDS / 'tren-paisaje.webp').stat().st_size)


def via():
    page = Image.new('RGBA', (1200, 540))
    # Vía contigua vista desde la ventanilla.
    y, x = np.mgrid[0:96, 0:1200].astype(float)
    k = noise(np.mod(x.ravel(), 600) / 2.6, y.ravel() / 1.6, 5) * .7 + noise(np.mod(x.ravel(), 600) / 6, y.ravel() / 4, 8) * .5
    c = (rgb(122, 104, 104) * (.4 + .86 * k)[:, None]).reshape(96, 1200, 3) * (.62 + .38 * y / 96)[..., None]
    sc = Scene(1200, 96, (0, 0), yaw=0, pitch=22, sun=(-.3, .74, .6), warm=(1.1, .9, .74), cool=(.5, .5, .7), rim=(1, .7, .45))
    wood = planks((112, 84, 70), 9, 0, 80, 5)
    at = 46 / math.sin(math.radians(22))
    for i in range(-1, 41):
        sc.box((i * 30 + 6, i * 30 + 21), (0, 4), (at - 30, at + 30), wood)
    for d in (-17, 17):
        sc.box((0, 1200), (4, 8), (at + d - 4, at + d + 4), paint((112, 72, 56), 0, rust=.8, seed=6))
        sc.box((0, 1200), (8, 12), (at + d - 2, at + d + 2), flat((206, 196, 200)))
    top = sc.finish(120)
    strip = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
    strip.paste(top.convert('RGB'), (0, 0), top)
    page.paste(strip, (0, 0))
    a = np.array(strip).astype(float)
    swept = np.mean([np.roll(a, d, 1) for d in range(-22, 23)], 0)
    page.paste(Image.fromarray(swept.astype(np.uint8)), (0, 96))
    # Talud con matorral: la cresta de la sierra, para el plano medio.
    ridge = Image.open(WORLDS / 'mission-04' / 'carretera-atardecer-v1.png').convert('RGB').crop((0, 282, 1200, 338))
    ra = np.array(ridge.convert('RGBA'))
    h = 14 + 9 * np.sin(np.arange(1200) / 61) + 6 * np.sin(np.arange(1200) / 23 + 1)
    edge = np.minimum(np.arange(1200), 1199 - np.arange(1200)) / 60
    h = h * np.clip(edge, 0, 1) + 14 * (1 - np.clip(edge, 0, 1))
    for i in range(1200):
        ra[:int(max(0, h[i])), i, 3] = 0
    page.paste(Image.fromarray(ra), (0, 192))
    # Pared del túnel: la de las autopistas, a escala del andén.
    tunnel = Image.open(HERE / 'fuga-tunel.webp').convert('RGB').crop((0, 0, 512, 205))
    wall = tunnel.resize((691, 277), Image.NEAREST).crop((0, 0, 691, 277))
    b = np.array(wall).astype(float)
    b = np.mean([np.roll(b, d, 1) for d in range(-9, 10)], 0) * np.array((.74, .72, .92))
    page.paste(Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)), (0, 250))
    # Boca de túnel (sillería) y poste de catenaria.
    sc = Scene(300, 280, (150, 262), yaw=16, pitch=5, **LOOK)
    sc.box((-40, 40), (0, 250), (-30, 30), masonry((120, 108, 112), (88, 80, 92), (26, 15), 10, 6))
    sc.box((-48, 48), (196, 214), (-36, 36), stone((150, 136, 134), seed=5))
    sc.box((-46, 46), (0, 16), (-34, 34), stone((120, 110, 116), seed=8))
    page.paste(sc.finish(90), (692, 250))
    sc = Scene(200, 280, (60, 262), yaw=10, pitch=5, **LOOK)
    iron = paint((92, 104, 112), 0, rust=.5, seed=4)
    for d in (-5, 5):
        sc.tube((d, 0, 0), (d * .7, 240, 0), 2.2, iron, sides=8)
    for i in range(12):
        sc.line([(-5, i * 20, 0), (5, i * 20 + 20, 0)], 1.1, iron)
    sc.tube((0, 214, 0), (110, 222, 0), 2.6, iron, sides=8)
    sc.line([(0, 240, 0), (106, 224, 0)], 1.4, iron)
    for px in (58, 104):
        sc.tube((px, 208, 0), (px, 219, 0), 3.4, flat((158, 94, 72)), sides=10)
    page.paste(sc.finish(50), (994, 250))
    page.save(HERE / 'tren-via.webp', 'WEBP', lossless=True, quality=100, method=5)
    print('tren-via', page.size, (HERE / 'tren-via.webp').stat().st_size)


# ── Puertas por las que irrumpen los refuerzos ──
def acceso(skin):
    look = {**LOOK, 'warm': (1.1, .9, .72)}
    base, shutter = Scene(320, 232, (160, 218), yaw=0, pitch=7, **look), Scene(320, 232, (160, 218), yaw=0, pitch=7, **look)
    tone = [(150, 60, 48), (52, 92, 82), (96, 92, 104)][skin]
    trim = [paint(tone, 0, rust=.5, seed=2), stone(tone, vein=.6, seed=4), paint(tone, 0, rust=.6, seed=6)][skin]
    back = [(120, 142, 150), (232, 168, 96), (244, 158, 84)][skin]
    base.quad((-56, 0, 0), (56, 0, 0), (56, 98, 0), (-56, 98, 0), lambda p, n: blend(rgb(38, 32, 42) * np.ones((len(p), 1)), rgb(*back), .85 * np.exp(-(p[:, 0] / 40) ** 2 - ((p[:, 1] - 62) / 46) ** 2)))
    for x in (-34, 30):
        base.box((x, x + 5), (0, 80), (.4, 1), flat((30, 26, 36)))
    base.box((-38, 38), (56, 59), (.6, 1.2), flat((30, 26, 36)))
    for d in (-1, 1):
        base.box(tuple(sorted((d * 54, d * 70))), (0, 112), (0, 16), trim)
        base.box(tuple(sorted((d * 52, d * 73))), (0, 11), (0, 19), flat(BRASS if skin == 1 else DARK))
    base.box((-74, 74), (97, 118), (0, 20), trim)
    base.box((-78, 78), (117, 123), (0, 24), flat(BRASS) if skin == 1 else paint((112, 108, 118), 0, rust=.4, seed=9))
    E.plate(base, ('SOLO PERSONAL', 'COCHERAS', 'FOSO 13')[skin], (-46, -31, -28)[skin], 101, (8, 9, 10)[skin], (255, 230, 170), ((122, 34, 34), (30, 62, 58), (54, 40, 46))[skin], 21)
    for d in (-1, 1):
        base.tube((d * 62, 88, 16), (d * 62, 88, 22), 5, flat(DARK), sides=10)
        base.ball((d * 62, 86, 23), 4, glow(((190, 240, 236), (255, 220, 150), (255, 200, 120))[skin]))
    slat = [(120, 126, 134), (92, 110, 104), (150, 96, 62)][skin]

    def chapa(p, n):
        k = np.mod(p[:, 1], 7)
        c = rgb(*slat) * (.74 + .3 * grain(p[:, 0] / 20, p[:, 1] / 6, 5 + skin))[:, None] * np.where(k < 1.4, .5, np.where(k > 5.6, 1.25, 1))[:, None]
        c = blend(c, rgb(140, 78, 46) * np.ones_like(c), (grain(p[:, 0] / 9, p[:, 1] / 22, 31) - .66) * 5)
        return np.where((p[:, 1] < 7)[:, None], np.where((np.mod(p[:, 0] + p[:, 1], 14) < 7)[:, None], rgb(214, 164, 60), rgb(46, 40, 48)), c)
    shutter.quad((-55, 0, 3), (55, 0, 3), (55, 97, 3), (-55, 97, 3), chapa)
    for x in (-14, 10):
        shutter.box((x, x + 5), (9, 12), (3, 7), flat(DARK))
    return base.finish(110), shutter.finish(70)


def accesos():
    page = Image.new('RGBA', (960, 464))
    for i in range(3):
        a, b = acceso(i)
        page.paste(a, (i * 320, 0))
        page.paste(b, (i * 320, 232))
    page.save(HERE / 'tren-accesos.webp', 'WEBP', lossless=True, quality=100, method=5)
    print('tren-accesos', page.size, (HERE / 'tren-accesos.webp').stat().st_size)


# ── Primer plano ──
def frente():
    spec = importlib.util.spec_from_file_location('mueble', HERE / 'build-tren-mobiliario.py')
    M = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(M)
    page = Image.new('RGBA', (1106, 664))

    def put(name, draw, anchor, yaw=12, pitch=6, colors=80):
        x, y, w, h = RECTS[name]
        sc = Scene(w, h, anchor, yaw=yaw, pitch=pitch, **LOOK)
        draw(sc)
        page.paste(sc.finish(colors), (x, y))
    iron = paint((66, 104, 92), 0, rust=.45, seed=7)

    def columna(sc):
        sc.box((-44, 44), (0, 34), (-34, 34), stone((116, 110, 114), seed=4))
        sc.box((-34, 34), (34, 48), (-26, 26), iron)
        for d in (-22, 22):
            sc.box((d - 7, d + 7), (48, 470), (-10, 10), iron)
        sc.box((-18, 18), (48, 470), (-4, 4), paint((54, 86, 78), 0, rust=.5, seed=9))
        for y in range(64, 460, 24):
            for d in (-22, 22):
                sc.ball((d, y, 11), 3, flat((140, 166, 150)))
        sc.box((-32, 32), (300, 316), (-16, 16), flat(BRASS))
    put('columna', columna, (75, 448))

    def farola(sc):
        # Pantalla esmaltada con campana torneada, aro de latón, bombilla con filamento y reja.
        sc.tube((0, 300, 0), (0, 112, 0), 3, flat(DARK), sides=12)
        for y in range(120, 300, 9):
            sc.tube((0, y, 0), (0, y + 3, 0), 3.8, flat((66, 58, 66)), sides=12)
        sc.tube((0, 114, 0), (0, 98, 0), 9, flat(BRASS), 12, sides=30)
        shell = [(98, 12), (95, 20), (88, 27), (80, 33), (73, 41), (68, 50), (64, 55)]
        enamel = lambda q, n: rgb(52, 108, 96) * (.86 + .22 * grain(q[:, 0] / 4, q[:, 1] / 9, 21))[:, None] * np.where(noise(q[:, 0] / 5, q[:, 1] / 5, 8) > .93, .75, 1)[:, None]
        sc.grid([[(r * math.cos(t), y, r * math.sin(t)) for t in np.linspace(0, math.tau, 49)] for y, r in shell], enamel)
        sc.ring((0, 63, 0), (.001, 1, 0), 55, 2.6, flat(BRASS), steps=60)
        sc.ball((0, 56, 0), 15, glow((255, 240, 190)))
        sc.ball((0, 54, 9), 7, glow((255, 255, 236)))
        for t in np.linspace(0, math.pi, 6)[:-1]:
            arc = [(27 * math.cos(u) * math.cos(t), 62 - 34 * math.sin(u), 27 * math.cos(u) * math.sin(t)) for u in np.linspace(0, math.pi, 13)]
            sc.line(arc, 1.3, flat((92, 82, 84)))
        sc.ring((0, 44, 0), (.001, 1, 0), 22, 1.3, flat((92, 82, 84)), steps=30)
    put('farola', farola, (75, 296), 0, 4)

    def maletas(sc):
        for i, (x, y, w, h, tone) in enumerate(((-170, 0, 96, 60, 0), (-60, 0, 80, 84, 1), (36, 0, 110, 54, 2), (-150, 60, 74, 44, 3), (46, 54, 84, 42, 4), (-40, 84, 56, 34, 5))):
            M.bag(sc, x, y, -20, w, h, 40, M.LUGGAGE[tone], i + 3)
    put('maletas', maletas, (190, 160))

    def asientos(sc):
        # Respaldos del metro vistos por detrás: cáscara curva, tapizado rojo y asa de acero.
        shell = lambda q, n: rgb(196, 182, 168) * (.8 + .26 * grain(q[:, 0] / 9, q[:, 1] / 14, 12))[:, None] * np.where(noise(q[:, 0] / 6, q[:, 1] / 6, 4) > .95, .8, 1)[:, None]
        red = lambda q, n: rgb(178, 42, 48) * (.76 + .34 * grain(q[:, 0] / 8, q[:, 1] / 11, 5))[:, None]
        steel = paint((150, 148, 160), 0, rust=.35, seed=8)
        for x in (-198, -58, 82):
            half = lambda v: 60 - 13 * max(0, (v - .72) / .28) ** 2
            back = lambda u, v, d: (x + 62 + half(v) * u, 122 * v - 6, 12 - 22 * u * u + d * math.sqrt(max(0, 1 - u ** 4)))
            sc.grid([[back(u, v, 16) for u in np.linspace(-1, 1, 21)] for v in np.linspace(0, 1, 15)], shell)
            sc.grid([[(x + 62 + half(1) * u * w, 116 + 11 * math.sin(math.pi * w / 2 + math.pi / 2) , 6 + 20 * math.cos(math.pi * u / 2) * w) for u in np.linspace(-1, 1, 21)] for w in np.linspace(1, 0, 6)], red)
            sc.line([back(u, .94, 20) for u in np.linspace(-.92, .92, 15)], 5, red)
            sc.line([(x + 62 + 34 * math.cos(t), 112 + 26 * math.sin(t), 4) for t in np.linspace(0, math.pi, 15)], 4.4, steel)
            for u in (-.7, .7):
                for v in (.14, .74):
                    sc.ball(back(u, v, 17), 2.8, flat((120, 108, 110)))
            sc.line([back(u, .44, 17.4) for u in np.linspace(-.8, .8, 13)], 1.6, flat((132, 118, 112)))
    put('asientos', asientos, (210, 164), 0)

    def ruedas(sc):
        steel = paint((132, 126, 140), 0, rust=.6, seed=5)
        for x, y, r in ((-120, 66, 62), (10, 66, 62), (128, 54, 50), (-54, 158, 40)):
            sc.ring((x, y, 0), (0, 0, 1), r - 9, 10, steel, steps=38, squash=1.6)
            for a in np.linspace(0, math.tau, 9)[:-1]:
                sc.line([(x, y, 2), (x + (r - 12) * math.cos(a), y + (r - 12) * math.sin(a), 2)], 5, paint((132, 50, 42), 0, rust=.5, seed=4))
            sc.tube((x, y, -4), (x, y, 14), 13, flat(BRASS), sides=16)
    put('ruedas', ruedas, (190, 194))

    def senal(sc):
        sc.box((-24, 24), (0, 22), (-20, 20), stone((112, 106, 112), seed=4))
        sc.tube((0, 22, 0), (0, 470, 0), 7, paint((112, 114, 124), 0, rust=.5, seed=3), sides=12)
        sc.box((-26, 26), (300, 420), (-10, 14), flat(DARK))
        for y, tone in ((394, (92, 34, 32)), (360, (110, 84, 32)), (326, (128, 255, 172))):
            sc.tube((0, y, 14), (0, y, 17), 13, flat((30, 26, 34)), sides=18)
            (sc.ball((0, y, 15), 10, glow(tone)) if tone[1] > 200 else sc.ball((0, y, 15), 10, flat(tone)))
    put('senal', senal, (60, 480))

    def cadena(sc):
        steel = flat((150, 146, 160))
        for i in range(17):
            sc.ring((0, 400 - i * 19, 0), (1, 0, .2) if i % 2 else (0, 0, 1), 7, 2.8, steel, steps=14, squash=1.4)
        yellow = paint((206, 156, 62), 0, rust=.5, seed=5)
        sc.box((-20, 20), (58, 88), (-14, 14), yellow)
        sc.line([(0, 58, 0), (0, 40, 0)] + [(2 - 24 * math.sin(a), 18 + 22 * math.cos(a), 0) for a in np.linspace(.1, 4.2, 13)], 7, paint((150, 146, 160), 0, rust=.5, seed=6))
    put('cadena', cadena, (55, 408))

    def sacas(sc):
        for i, (x, r) in enumerate(((-140, 52), (-46, 60), (56, 54), (146, 46))):
            rows = [[(x + rr * math.cos(a), y * r / 40, rr * .7 * math.sin(a)) for a in np.linspace(0, math.tau, 19)] for y, rr in ((0, r * .86), (20, r), (50, r * .92), (72, r * .5), (82, r * .24), (96, r * .42))]
            sc.grid(rows, E.C.tarp_sack(i))
            sc.tube((x - r * .2, 82 * r / 40, r * .2), (x + r * .24, 82 * r / 40, r * .2), 4, flat((96, 60, 48)))
    put('sacas', sacas, (190, 184))
    page.save(HERE / 'tren-frente.webp', 'WEBP', lossless=True, quality=100, method=5)
    print('tren-frente', page.size, (HERE / 'tren-frente.webp').stat().st_size)


def fauna():
    """Las gaviotas del muelle, teñidas de paloma de estación."""
    im = Image.open(HERE / 'quimera-fauna.webp').convert('RGBA')
    a = np.array(im).astype(float)
    birds = a[52:]
    luma = birds[..., :3].mean(-1)
    pale = (birds[..., 3] > 0) & (np.ptp(birds[..., :3], axis=-1) < 46) & (luma > 60)
    y = np.mgrid[0:birds.shape[0], 0:birds.shape[1]][0]
    slate = np.array((116, 124, 148)) * (luma / 200)[..., None] * 1.12
    neck = np.array((88, 148, 136)) * (luma / 200)[..., None] * 1.1
    birds[pale, :3] = np.where((y < 12)[..., None], neck, slate)[pale]
    a[52:] = birds
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(HERE / 'tren-fauna.webp', 'WEBP', lossless=True, quality=100, method=5)


WORK = dict(fauna=fauna, paisaje=paisaje, via=via, accesos=accesos, frente=frente)


def run(name):
    WORK[name]()


if __name__ == '__main__':
    names = sys.argv[1:] or list(WORK)
    with Pool(min(4, len(names))) as pool:
        pool.map(run, names)
