"""Estructuras y objetos con volumen de las misiones 06, 08 y 09, modelados con modelo_pixel.py.

    python assets/sprites/build-estructuras.py [viaducto pilono letreros arco vitrina mina boyas texturas]

  viaducto-metro-4.webp  metro elevado con el tren de frente (4 cuadros de 420×644; la calle, en la fila 570)
  pilono-plaza.webp      pilono con el estandarte del Consorcio (150×644, misma calle)
  letreros-calle-2.webp  letreros de Midtown y de la plaza (112×108)
  arco-seguridad-8.webp  arco del centro comercial: fila del fondo y fila de delante (8 cuadros de 120×150)
  vitrina-lote-09.webp   la vitrina vacía del Lote 09 (4 cuadros de 96×128)
  mina-delta-8.webp      mina flotante con piloto rojo (8 cuadros de 96×104)
  boyas-delta-2.webp     boyas del canal, roja y verde (64×96, flotan en la fila 84)
  texturas-delta.webp    maderas y chapas del muelle, las rampas y las boyas (14 piezas de 128×128)

build-marea-de-hierro.py toma de aquí el gancho de la grúa y la carga de la patrullera insignia.
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, masonry, stone, picture, noise, grain, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
GREEN, GREEN_DARK = (62, 112, 94), (38, 76, 66)
STEEL, IRON, BRASS, RUBBER = (156, 164, 170), (78, 82, 94), (206, 160, 88), (46, 44, 52)
CITY = dict(sun=(-.5, .55, .67), warm=(1.08, 1.0, .9), cool=(.44, .48, .58), rim=(.55, .62, .75))
MALL = dict(sun=(-.4, .7, .6), warm=(.95, 1.0, 1.02), cool=(.44, .5, .6), rim=(.4, .7, .8))


def tool(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), HERE / f'{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    print(name, image.size)


# ── Calle bajo las juntas de los barrios ──
def crossing(im, cx, half, top):
    """Paso de peatones gastado: asfalto con grano, pintura cuarteada y borde deshecho."""
    h = im.height - top
    Y, X = np.mgrid[0:h, 0:half * 2].astype(float)
    u, v, near = X.ravel(), Y.ravel(), 1 + Y.ravel() / h
    c = rgb(50, 53, 61) * (.72 + .5 * grain(u / 3 / near, v / 2, 3))[:, None]
    c = np.where((noise(u / 1.2, v / 1.1, 8) > .88)[:, None], c * 1.35, c)
    crack = np.abs(noise(u / 13, v / 9, 12) - .5) < .022
    c = np.where(crack[:, None], c * .5, c)
    y, white = 6, np.zeros_like(v, bool)
    while y < h:
        k = 5 + round(y * .09)
        wear = 2.2 * noise(u / 4, v * 0 + y, 15)
        white |= (v >= y + wear * .5) & (v < y + k - wear * .4)
        y += k * 2 + 3
    worn = grain(u / 5, v / 3, 21)
    c = np.where((white & (worn < .66) & ~crack)[:, None], rgb(200, 202, 196) * (.8 + .3 * noise(u / 4, v / 2, 23))[:, None], c)
    edge = np.minimum(u, half * 2 - 1 - u)
    alpha = np.where(edge < 7 * noise(u * 0 + 3, v / 2.5, 31) - 1, 0, 255)
    tile = np.dstack([np.clip(c, 0, 255).reshape(h, half * 2, 3), alpha.reshape(h, half * 2)]).astype(np.uint8)
    im.alpha_composite(Image.fromarray(tile, 'RGBA'), (cx - half, top))


# ── Metro elevado ──
def train(sc, dy, z=20, back=-150):
    """Vagón de frente: caja de acero corrugado, techo curvo, puerta central y luces."""
    base, half = 414 + dy, 62
    steel = np.array((164, 172, 180), float)

    def corrugated(p, n):
        c = steel * (.82 + .22 * grain(p[:, 0] / 9 + p[:, 2] / 14, p[:, 1] / 8, 5))[:, None]
        rib = np.mod(p[:, 1] - dy, 7)
        low = p[:, 1] < base + 46
        c = np.where((low & (rib < 1.4))[:, None], c * .66, c)
        c = np.where((low & (rib >= 1.4) & (rib < 2.8))[:, None], c * 1.18, c)
        return blend(c, rgb(96, 84, 74) * np.ones((len(c), 1)), (noise(p[:, 0] / 3 + p[:, 2] / 3, p[:, 1] / 30, 9) - .72) * 3)
    prof = [(-half, 0), (-half, 60), (-half, 96)] + [(-half + 22 - 22 * math.cos(a), 96 + 22 * math.sin(a)) for a in np.linspace(.2, 1.4, 6)]
    prof += [(x, 119 + 4 * math.cos(x / 42 * 1.5)) for x in (-30, -10, 10, 30)]
    prof += [(-x, y) for x, y in prof[8::-1]]
    sc.grid([[(x, base + y, z), (x, base + y, back)] for x, y in prof], corrugated)
    face = sc.new()
    for (x0, y0), (x1, y1) in zip(prof[:9], prof[1:9]):
        sc.quad((x0, base + y0, z), (-x0, base + y0, z), (-x1, base + y1, z), (x1, base + y1, z), corrugated, face)
    sc.quad((-38, base + 117, z), (38, base + 117, z), (24, base + 121, z), (-24, base + 121, z), corrugated, face)
    # Ventanas de cabina con reflejo de la calle, goma y parabrisas de la puerta.
    def pane(x0, x1, y0, y1, lit):
        sc.box((x0 - 3, x1 + 3), (y0 - 3, y1 + 3), (z, z + 2), flat((34, 36, 44)))

        def glass(p, n):
            u, v = (p[:, 0] - x0) / (x1 - x0), (p[:, 1] - y0) / (y1 - y0)
            a, b = (rgb(206, 138, 70), rgb(255, 224, 150)) if lit else (rgb(40, 62, 82), rgb(96, 136, 160))
            c = blend(a * np.ones((len(u), 1)), b * np.ones((len(u), 1)), v)
            c = np.where((np.abs(u - .55 - v * .35 + .2) < .1)[:, None], c * 1.35 + 14, c)
            return np.where(((v < .28) & (np.abs(u - .5) < .2))[:, None], c * .35, c)
        glass.lit = True
        sc.quad((x0, y0, z + 2.4), (x1, y0, z + 2.4), (x1, y1, z + 2.4), (x0, y1, z + 2.4), glass)
    sc.box((-20, 20), (base + 4, base + 104), (z, z + 1.5), paint((142, 150, 160), 0, False, .25, 11))
    pane(-13, 13, base + 60, base + 94, True)
    for s in (-1, 1):
        pane(*sorted((s * 27, s * 54)), base + 62, base + 92, False)
        for y, r, c in ((38, 5.5, (255, 246, 206)), (22, 3.4, (255, 82, 62))):
            sc.tube((s * 42, base + y, z), (s * 42, base + y, z + 3), r + 2, flat(IRON), sides=14)
            sc.tube((s * 42, base + y, z + 3), (s * 42, base + y, z + 4), r, glow(c), sides=14)
        sc.line([(s * 23, base + 20, z + 3), (s * 23, base + 58, z + 3)], 1.2, flat(STEEL))
    sc.tube((0, base + 42, z + 1), (0, base + 42, z + 3), 11, flat((224, 96, 44)), sides=18)
    six = Image.new('RGBA', (11, 15))
    d = ImageDraw.Draw(six)
    for box in ((2, 0, 8, 2), (0, 2, 2, 12), (2, 6, 8, 8), (8, 8, 10, 12), (2, 12, 8, 14), (8, 2, 10, 4)):
        d.rectangle(box, fill=(255, 248, 226))
    sc.quad((-6, base + 34, z + 3.4), (6, base + 34, z + 3.4), (6, base + 50, z + 3.4), (-6, base + 50, z + 3.4), picture(six, (-6, base + 50, 0), (1.1, 0, 0), (0, -1.08, 0), flat((224, 96, 44))))
    sc.box((-26, 26), (base + 106, base + 116), (z, z + 2), flat((26, 26, 32)))
    for x in range(-22, 21, 6):
        sc.quad((x, base + 108, z + 2.4), (x + 4, base + 108, z + 2.4), (x + 4, base + 114, z + 2.4), (x, base + 114, z + 2.4), glow((255, 176, 72)))
    # Bajos: enganche, bogies y topes.
    sc.box((-54, 54), (base - 9, base), (back, z - 4), flat((44, 44, 52)))
    sc.box((-7, 7), (base - 9, base + 3), (z - 4, z + 12), paint(IRON, 0, False, .8, 13))
    for s in (-1, 1):
        sc.tube((s * 34 - 4, base - 6, z - 2), (s * 34 + 4, base - 6, z - 2), 9, flat((70, 66, 68)), sides=14)


def viaduct_frame(f):
    w, h = 420, 644
    im = Image.new('RGBA', (w, h))
    crossing(im, w // 2, 60, 566)
    sc = Scene(w, h, (212, 570), yaw=13, pitch=5, **CITY)
    green, dark = paint(GREEN, 26, True, .7, 21), paint(GREEN_DARK, 0, False, .6, 22)
    # Zócalo de hormigón con aviso gastado.
    sc.box((-58, 58), (-6, 24), (-34, 30), stone((150, 146, 138)), taper=3)
    sc.box((-52, 52), (8, 18), (28, 30.5), stripes((224, 168, 62), (46, 46, 54), 9))
    # Pilar compuesto: cuatro perfiles, celosía y presillas.
    for x in (-36, 36):
        sc.box((x - 9, x + 9), (24, 350), (-22, 22), paint(GREEN, 0, True, .75, 23))
        sc.box((x - 11, x + 11), (24, 42), (-24, 24), green)
        part = sc.new()
        for y in range(52, 330, 13):
            for k in (-6, 6):
                sc.tube((x + k, y, 21), (x + k, y, 23.4), 1.6, flat((112, 158, 136)), sides=6, part=part)
    sc.box((-27, 27), (24, 350), (-20, -16), dark)
    for y in range(44, 316, 40):
        sc.line([(-29, y, 12), (29, y + 40, 12)], 3.4, green)
        sc.line([(29, y, 17), (-29, y + 40, 17)], 3.4, green)
        sc.tube((0, y + 20, 14), (0, y + 20, 22), 5, green, sides=8)
    for y in (184, 318):
        sc.box((-46, 46), (y, y + 18), (-24, 25), green)
    # Cartel arrancado a la altura de la calle.
    bill = Image.new('RGBA', (34, 46), (206, 190, 156))
    d = ImageDraw.Draw(bill)
    d.rectangle((0, 0, 33, 9), fill=(150, 44, 42))
    for y, x in ((14, 26), (18, 22), (24, 28), (30, 20), (34, 25), (38, 12)):
        d.rectangle((4, y, x, y + 1), fill=(104, 90, 72))
    d.polygon([(33, 45), (33, 30), (18, 45)], fill=(0, 0, 0, 0))
    d.polygon([(0, 45), (0, 40), (5, 45)], fill=(0, 0, 0, 0))
    sc.box((-22, 20), (70, 126), (20, 23), paint((104, 108, 112), 0, True, .7, 25))
    sc.quad((-18, 75, 23.6), (16, 75, 23.6), (16, 121, 23.6), (-18, 121, 23.6), picture(bill, (-18, 121, 0), (1, 0, 0), (0, -1, 0), paint((104, 108, 112), 0, True, .7, 25)))
    # Ménsulas curvas de alma llena.
    for s in (-1, 1):
        curve = [(s * (44 + 118 * (1 - u) ** 2.1), 268 + 84 * (1 - u) ** .9) for u in np.linspace(1, 0, 14)]
        sc.grid([[(x, y, 9), (x, 352, 9)] for x, y in curve], paint(GREEN_DARK, 22, True, .7, 26))
        sc.grid([[(x, y, -17), (x, y, 17)] for x, y in curve], green)
        sc.grid([[(x, y + 5, 17), (x, y - 1, 17)] for x, y in curve], paint((92, 148, 124), 0, False, .5, 27))
    # Viga de celosía de lado a lado.
    for y in (350, 388):
        sc.box((-198, 198), (y, y + 13), (-20, 20), green)
        sc.box((-198, 198), (y + 11, y + 14), (-23, 23), paint((92, 146, 122), 0, False, .6, 28))
    for i, x in enumerate(range(-186, 180, 31)):
        sc.line([(x, 364, 6), (x + 15.5, 388, 6)], 3, green)
        sc.line([(x + 15.5, 388, 6), (x + 31, 364, 6)], 3, green)
    sc.box((-190, 190), (363, 389), (-18, -14), dark)
    for x in (-196, 196):
        sc.box((x - 7, x + 7), (344, 408), (-24, 24), green)
    # Vía: traviesas, carriles, pasarela y barandilla.
    for z in range(-140, 22, 12):
        sc.box((-82, 82), (402, 406), (z, z + 7), planks((112, 84, 64), 5, 2, 50, 29))
    for x in (-34, 34):
        sc.box((x - 2, x + 2), (406, 410), (-150, 22), flat((176, 168, 160)))
    for s in (-1, 1):
        rail = flat((92, 138, 118))
        for k in (14, 27):
            sc.line([(s * 84, 402 + k, 20), (s * 192, 402 + k, 20)], 1.2, rail)
        for x in range(84, 196, 27):
            sc.tube((s * x, 402, 20), (s * x, 430, 20), 1.5, rail, sides=6)
        sc.box((*sorted((s * 80, s * 190)),), (402, 405), (-16, 20), planks((126, 96, 72), 6, 0, 60, 30))
    train(sc, (0, 1.4, 0, .7)[f])
    for i, x in enumerate((-150, -92, 92, 150)):
        sc.tube((x, 344, 12), (x, 350, 12), 3, flat(IRON))
        sc.ball((x, 340, 12), 4, glow((255, 240, 186) if (i + f) % 4 else (206, 142, 66)))
    im.alpha_composite(sc.finish())
    return im


def viaduct():
    out = Image.new('RGBA', (420 * 4, 644))
    with Pool(4) as pool:
        for f, im in enumerate(pool.map(viaduct_frame, range(4))):
            out.paste(im, (420 * f, 0))
    save(out, 'viaducto-metro-4.webp')


# ── Pilono de la plaza ──
def pylon():
    w, h = 150, 644
    im = Image.new('RGBA', (w, h))
    crossing(im, w // 2, 60, 566)
    sc = Scene(w, h, (76, 570), yaw=13, pitch=5, **CITY)
    wall = masonry((158, 148, 134), (186, 158, 122), (30, 22), seed=71)
    sc.box((-46, 46), (40, 640), (-26, 26), wall)
    for x in (-46, 46):
        sc.box((x - 6, x + 6), (40, 640), (-31, 31), masonry((176, 166, 150), (196, 172, 138), (22, 22), seed=74))
    for y, k, t in ((-6, 60, 24), (18, 56, 16), (34, 54, 9), (598, 55, 8), (606, 58, 9)):
        sc.box((-k, k), (y, y + t), (-k + 22, k - 22), stone((172, 164, 150)), taper=1.6)
    # Estandarte negro de tela, con el rombo rojo del Consorcio.
    art = Image.new('RGBA', (68, 262))
    d = ImageDraw.Draw(art)
    d.polygon([(0, 0), (67, 0), (67, 261), (34, 242), (0, 261)], fill=(38, 34, 44))
    d.polygon([(0, 0), (5, 0), (5, 258), (0, 261)], fill=(176, 46, 46))
    d.polygon([(67, 0), (62, 0), (62, 258), (67, 261)], fill=(176, 46, 46))
    for r, c in ((26, (206, 56, 52)), (20, (38, 34, 44)), (13, (206, 56, 52)), (6, (38, 34, 44))):
        d.polygon([(34, 104 - r * 1.35), (34 + r, 104), (34, 104 + r * 1.35), (34 - r, 104)], fill=c)
    for y in (22, 198):
        d.rectangle((8, y, 59, y + 2), fill=(132, 40, 42))
    cloth = picture(art, (-34, 512, 0), (1, 0, 0), (0, -1, 0))

    def weave(p, n):
        return cloth(p, n) * (.86 + .28 * noise(p[:, 0] / 1.6, p[:, 1] / 1.6, 77))[:, None]
    # El pico del estandarte se recorta fila a fila.
    X = np.linspace(-34, 34, 24)
    sc.grid([[(x, 512 - (262 - 19 * (1 - abs(x) / 34)) * v, 34 + 3.4 * math.sin(x / 5.4 + v * 1.6) * (.25 + v)) for v in np.linspace(0, 1, 12)] for x in X], weave)
    sc.tube((-41, 514, 35), (41, 514, 35), 2.4, flat(BRASS))
    for x in (-41, 41):
        sc.ball((x, 514, 35), 4, flat(BRASS))
        sc.tube((x * .8, 514, 26), (x * .8, 514, 35), 1.6, flat(BRASS))
    # Farol de forja.
    sc.tube((0, 222, 26), (0, 222, 40), 2, flat(IRON))
    sc.box((-7, 7), (192, 216), (33, 47), glow((255, 214, 122)))
    sc.quad((-3, 194, 47.4), (3, 194, 47.4), (3, 212, 47.4), (-3, 212, 47.4), glow((255, 248, 212)))
    for x in (-7, 7):
        for z in (33, 47):
            sc.tube((x, 190, z), (x, 217, z), 1.3, flat((44, 40, 46)))
    sc.box((-10, 10), (216, 221), (30, 50), flat((52, 48, 54)), taper=3)
    sc.box((-9, 9), (188, 192), (31, 49), flat((52, 48, 54)))
    im.alpha_composite(sc.finish())
    save(im, 'pilono-plaza.webp')


# ── Letreros de calle ──
def signs():
    nyc = tool('build-nueva-york')
    out = Image.new('RGBA', (224, 108))
    for i, word in enumerate(('MIDTOWN ^', 'PLAZA ^')):
        wide = nyc.width(word, 2) + 14
        plate = Image.new('RGBA', (wide, 26), (22, 116, 76))
        d = ImageDraw.Draw(plate)
        d.rounded_rectangle((1, 1, wide - 2, 24), 3, outline=(226, 240, 228), width=1)
        nyc.text(d, word, 7, 6, '#f4fff6', 2)
        sc = Scene(112, 108, (56, 104), yaw=9, pitch=7, **CITY)
        sc.box((-10, 10), (-2, 5), (-8, 8), stone((140, 138, 132)), taper=1.5)
        for k in (-6, 6):
            sc.tube((k, 5, 5), (k, 7, 5), 1.3, flat(STEEL), sides=6)
        sc.tube((0, 4, -3), (0, 100, -3), 2.8, paint((150, 158, 164), 0, False, .55, 81))
        sc.ball((0, 101, -3), 3, flat(STEEL))
        skin = picture(plate, (-wide / 2, 94, 0), (1, 0, 0), (0, -1, 0))

        def worn(p, n, skin=skin, i=i):
            c = skin(p, n) * (.86 + .24 * grain(p[:, 0] / 9, p[:, 1] / 5, 83 + i))[:, None]
            return blend(c, rgb(104, 78, 60) * np.ones((len(c), 1)), (noise(p[:, 0] / 2, p[:, 1] / 12, 86 + i) - .84) * 4)
        sc.box((-wide / 2, wide / 2), (68, 94), (0, 3), flat((92, 104, 104)), front=flat((92, 104, 104)))
        sc.quad((-wide / 2, 68, 3.4), (wide / 2, 68, 3.4), (wide / 2, 94, 3.4), (-wide / 2, 94, 3.4), worn)
        for y in (74, 88):
            sc.box((-5, 5), (y - 1, y + 1), (-6, 0), flat(STEEL))
        out.paste(sc.finish(), (112 * i, 0))
    save(out, 'letreros-calle-2.webp')


# ── Arco de seguridad del centro comercial ──
def arch_cell(job):
    frame, front = job
    mall = tool('build-centro-comercial')
    alarm, scan = frame > 5, frame - 2 if 2 <= frame <= 5 else -1
    light = ((255, 74, 54) if frame == 6 else (138, 40, 32)) if alarm else (92, 226, 236) if scan >= 0 else ((110, 236, 156) if frame == 0 else (66, 158, 108))
    sc = Scene(120, 150, (63, 126), yaw=33, pitch=22, **MALL)
    shell, dark = paint((176, 188, 194), 0, False, .12, 91), flat((36, 44, 56))
    z = 57 if front else -57
    sc.box((-10, 10), (-3, 4), (z - 11, z + 11), paint((96, 106, 116), 0, True, .3, 92), taper=1)
    sc.box((-7, 7), (4, 92), (z - 7, z + 7), shell)
    sc.box((-3.5, 3.5), (12, 86), (z + 6, z + 7.6), dark)
    for i in range(8):
        y = 14 + i * 9
        hot = alarm or scan < 0 or i // 2 == scan
        sc.quad((-2.4, y, z + 8), (2.4, y, z + 8), (2.4, y + 6.4, z + 8), (-2.4, y + 6.4, z + 8), glow(light if hot else (36, 78, 92)))
    sc.box((7, 8), (30, 62), (z - 4, z + 4), paint((120, 134, 144), 8, False, .1, 93, 1))
    if not front:
        sc.box((-8, 8), (92, 112), (-66, 66), paint((168, 182, 190), 33, True, .12, 94, 2))
        panel = Image.new('RGBA', (60, 14), (18, 22, 30))
        d = ImageDraw.Draw(panel)
        if alarm:
            mall.text(d, '09', 22, 2, (255, 96, 70) if frame == 6 else (255, 150, 124), 2)
            for x in (6, 46):
                d.polygon([(x, 11), (x + 4, 3), (x + 8, 11)], fill=light)
        else:
            for i in range(6):
                d.rectangle((5 + i * 9, 5, 5 + i * 9 + 5, 9), fill=light if scan < 0 or i <= scan + 2 else (36, 78, 92))
        shown = picture(panel, (0, 109, 45), (0, 0, -1.5), (0, -1, 0))
        shown.lit = True
        sc.box((8, 9.4), (93.5, 110.5), (-47, 47), flat((52, 60, 72)))
        sc.quad((9.8, 95, 45), (9.8, 95, -45), (9.8, 109, -45), (9.8, 109, 45), shown)
        sc.tube((0, 112, 14), (0, 115, 14), 5, flat(IRON), sides=12)
        sc.ball((0, 117, 14), 4.4, glow(light))
    return sc.finish()


def arch():
    out = Image.new('RGBA', (960, 300))
    jobs = [(f, front) for front in (False, True) for f in range(8)]
    with Pool(4) as pool:
        for (f, front), im in zip(jobs, pool.map(arch_cell, jobs)):
            out.paste(im, (120 * f, 150 if front else 0))
    save(out, 'arco-seguridad-8.webp')


# ── La vitrina vacía ──
def showcase():
    mall = tool('build-centro-comercial')
    out = Image.new('RGBA', (384, 128))
    shape = mall.silhouette()
    for f in range(4):
        dim = f == 2
        view = dict(yaw=11, pitch=9, **MALL)
        rear, front = Scene(96, 128, (47, 125), **view), Scene(96, 128, (47, 125), **view)
        velvet = lambda p, n: rgb(46, 66, 92) * (.55 + .5 * np.clip((p[:, 1] - 26) / 90, 0, 1) + .16 * np.sin(p[:, 0] / 2.6) + .1 * noise(p[:, 0], p[:, 1] / 3, 95))[:, None]
        rear.quad((-33, 26, -14), (33, 26, -14), (33, 116, -14), (-33, 116, -14), velvet)
        rear.box((-34, 34), (24, 27), (-15, 13), stone((96, 78, 84), 1, 96))
        for x in (-34, 34):
            rear.tube((x, 26, -14), (x, 114, -14), 1.4, flat(BRASS))
        cell = rear.finish()
        cone = Image.new('RGBA', cell.size)
        ImageDraw.Draw(cone).polygon(((40, 12), (55, 12), (78, 98), (18, 98)), fill=(255, 226, 160, 26 if dim else 62))
        cell.alpha_composite(cone)
        px, left, top = shape.load(), 48 - shape.width // 2, 99 - 62
        d = ImageDraw.Draw(cell)
        for y in range(62):
            for x in range(shape.width):
                if not px[x, y]:
                    continue
                edge = any(not (0 <= x + dx < shape.width and 0 <= y + dy < 62 and px[x + dx, y + dy]) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                if edge and (x + y + f * 2) // 3 % 3:
                    d.point((left + x, top + y), fill='#b98f4e' if dim else '#ffd98a')
                elif not edge and (x + y) % 4 == 0:
                    d.point((left + x, top + y), fill='#4d6470')
        brass = paint(BRASS, 0, False, .1, 97)
        front.box((-40, 40), (0, 24), (-18, 18), stone((92, 70, 80), 1, 98))
        front.box((-42, 42), (0, 4), (-20, 20), brass)
        front.box((-42, 42), (22, 26), (-20, 20), brass, taper=1)
        front.box((-38, 38), (112, 120), (-18, 18), brass, taper=1)
        front.box((-34, 34), (119, 123), (-14, 14), stone((92, 70, 80), 1, 99), taper=2)
        for x in (-35, 35):
            front.tube((x, 26, 15), (x, 113, 15), 1.7, flat(BRASS))
        front.tube((0, 108, 0), (0, 112, 0), 5, glow((185, 143, 78) if dim else (255, 244, 204)))
        tag = Image.new('RGBA', (46, 17), (40, 30, 28))
        t = ImageDraw.Draw(tag)
        t.rectangle((1, 0, 44, 8), fill=(228, 180, 74))
        mall.text(t, 'LOTE 09', 23 - mall.width('LOTE 09') // 2, 2, '#1c140a')
        mall.text(t, 'RESERVADO', 23 - mall.width('RESERVADO') // 2, 11, '#ff7a5c' if f % 2 == 0 else '#7a3228')
        shown = picture(tag, (-23, 21, 0), (1, 0, 0), (0, -1, 0))
        shown.lit = True
        front.box((-25, 25), (3.2, 22.2), (18, 19.4), brass)
        front.quad((-23, 4, 20), (23, 4, 20), (23, 21, 20), (-23, 21, 20), shown)
        cell.alpha_composite(front.finish())
        d = ImageDraw.Draw(cell)
        for x, y, n in ((20, 22, 22), (25, 22, 13), (68, 62, 26)):
            for i in range(n):
                d.point((x + i // 3, y + n - i), fill='#bfe2e6')
        out.paste(cell, (96 * f, 0))
    save(out, 'vitrina-lote-09.webp')


# ── Mina flotante ──
FOAM = [(240, 252, 244, 255), (186, 226, 218, 255), (116, 178, 178, 255)]


def mine_cell(i):
    roll = math.sin(i * math.pi / 4) * .07
    sc = Scene(96, 104, (48, 52), yaw=0, pitch=16)
    hull = paint((176, 72, 46), 0, False, .7, 101)

    def shell(p, n):
        c = hull(p, n)
        a = np.arctan2(p[:, 0], p[:, 2])
        seam = (np.abs(np.mod(a + .26, math.pi / 3) - .26) < .035) | (np.abs(p[:, 1] - 3) < .8)
        c = np.where(seam[:, None], c * .5, c)
        bolts = (np.abs(np.abs(p[:, 1] - 3) - 3.4) < .8) & (np.mod(a, .26) < .085)
        c = np.where(bolts[:, None], c * 1.6 + 16, c)
        band = (p[:, 1] > 10) & (p[:, 1] < 15)
        return np.where(band[:, None], blend(rgb(226, 206, 168) * np.ones((len(c), 1)), c, (grain(p[:, 0] / 5, p[:, 1] / 3, 103) - .55) * 5), c)
    sc.ball((0, 0, 0), 31, shell)
    horn = lambda a, b: np.array([math.cos(b) * math.sin(a + roll), math.sin(b), math.cos(b) * math.cos(a + roll)])
    for a, b in [(k * math.tau / 6 + .5, .32) for k in range(6)] + [(k * math.tau / 4 + .2, .92) for k in range(4)]:
        v = horn(a, b)
        sc.tube(v * 29, v * 33, 5, paint((96, 92, 98), 0, False, .7, 104), sides=10)
        sc.tube(v * 33, v * 41, 2.3, flat((150, 148, 150)), sides=8)
        sc.tube(v * 40, v * 43, 3.4, flat((206, 200, 188)), sides=8)
    # Argollas y piloto enjaulado.
    sc.tube((0, 29, 0), (0, 35, 0), 7, paint((92, 92, 102), 0, False, .6, 105), sides=12)
    lit = i < 3
    sc.ball((0, 38, 0), 4.4, glow((255, 104, 66) if lit else (128, 38, 36)))
    if lit:
        sc.ball((-1.4, 40, 3.6), 1.4, glow((255, 240, 204)))
    for a in range(4):
        v = np.array([math.cos(a * math.pi / 2 + .8), 0, math.sin(a * math.pi / 2 + .8)])
        sc.line([v * 6.2 + (0, 34, 0), v * 6.2 + (0, 40, 0), v * 2 + (0, 44.5, 0)], .8, flat((190, 186, 176)))
    im = sc.finish()
    # El agua tapa la panza: línea curva de espuma con huecos y goteo.
    px = im.load()
    for x in range(96):
        side = (x - 47.5) / 36
        bow = 74 + 8 * math.sqrt(max(0, 1 - side * side)) + 1.4 * math.sin(x * .33 + i * math.pi / 4)
        for y in range(round(bow), 104):
            px[x, y] = (0, 0, 0, 0)
        if abs(side) > 1.16:
            continue
        for y in range(round(bow) - 3, round(bow) + 6):
            n = float(noise(np.array([x / 2.7 + i * 1.5]), np.array([y / 1.8]), 107)[0])
            if 0 <= y < 104 and n > .34 + abs(y - bow) * .07 + max(0, abs(side) - .9):
                px[x, y] = FOAM[0 if y < bow and n > .5 else 1 if y < bow + 3 else 2]
    return im


def mines():
    out = Image.new('RGBA', (96 * 8, 104))
    with Pool(4) as pool:
        for i, im in enumerate(pool.map(mine_cell, range(8))):
            out.paste(im, (96 * i, 0))
    save(out, 'mina-delta-8.webp')


# ── Boyas del canal ──
def buoys():
    out = Image.new('RGBA', (128, 96))
    for i, (tone, light) in enumerate((((196, 74, 52), (255, 120, 76)), ((44, 136, 112), (92, 244, 210)))):
        sc = Scene(64, 96, (32, 84), yaw=18, pitch=17)
        shell = paint(tone, 0, True, .8, 121)
        sc.tube((0, -6, 0), (0, 10, 0), 21, shell, 21, 20)
        sc.tube((0, 10, 0), (0, 16, 0), 21, shell, 12, 20)
        sc.ring((0, 6, 0), (0, 1, .001), 21.5, 2, flat(RUBBER), steps=24)
        for k in range(3):
            a = k * math.tau / 3 + .5
            sc.ring((16 * math.cos(a), 15, 16 * math.sin(a)), (math.sin(a), 0, -math.cos(a)), 2.6, .8, flat(STEEL), steps=10)
        legs = paint(tone, 0, False, .7, 122)
        foot = [np.array((11 * math.cos(k * math.pi / 2 + .6), 15, 11 * math.sin(k * math.pi / 2 + .6))) for k in range(4)]
        head = [np.array((p[0] * .42, 58, p[2] * .42)) for p in foot]
        for p, q in zip(foot, head):
            sc.tube(p, q, 1.5, legs, sides=8)
        for u, v in ((.12, .5), (.5, .86)):
            for k in range(4):
                p, q = foot[k], foot[(k + 1) % 4]
                a, b = head[k], head[(k + 1) % 4]
                sc.line([p + (a - p) * u, q + (b - q) * v], .8, legs)
        # Placa con el número del canal y linterna con visera.
        sc.box((-6, 6), (32, 44), (6, 7.4), flat((232, 220, 188)))
        sc.box((-3.4 if i else -1, 3.4 if i else 1), (34, 42), (7.4, 8), flat((52, 40, 44)))
        sc.tube((0, 57, 0), (0, 61, 0), 7, flat(IRON), sides=12)
        sc.tube((0, 61, 0), (0, 69, 0), 4.6, glow(light), sides=12)
        sc.quad((-2.4, 62, 5), (-.6, 62, 5), (-.6, 68, 5), (-2.4, 68, 5), glow((255, 250, 226)))
        sc.tube((0, 69, 0), (0, 73, 0), 6.4, flat(IRON), 1.5, 12)
        im = sc.finish()
        px = im.load()
        for x in range(64):
            side = (x - 31.5) / 23
            line = 82 + 6 * math.sqrt(max(0, 1 - side * side)) + math.sin(x * .7)
            for y in range(max(0, round(line)), 96):
                px[x, y] = (0, 0, 0, 0)
            if abs(side) < 1.14:
                for y in range(round(line) - 2, round(line) + 4):
                    if float(noise(np.array([x / 2.4]), np.array([y / 1.7 + i * 9]), 123)[0]) > .36 + max(0, abs(side) - .9):
                        px[x, y] = FOAM[0 if y < line else 1]
        out.paste(im, (64 * i, 0))
    save(out, 'boyas-delta-2.webp')


# ── Gancho de la grúa ──
def hook(i):
    a = math.sin(i * math.pi / 4) * .09
    sc = Scene(40, 40, (20, 3), yaw=24, pitch=8)
    turn = lambda x, y, z=0: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)
    hazard = stripes((236, 172, 58), (46, 42, 50), 3.4)
    for z in (-4, 4):
        sc.tube(turn(0, -6, z - 1), turn(0, -6, z + 1), 7.6, hazard, sides=16)
    sc.tube(turn(0, -6, -2.6), turn(0, -6, 2.6), 6, flat((92, 88, 92)), sides=16)
    sc.tube(turn(0, -6, 4.8), turn(0, -6, 6.4), 2.2, flat(BRASS))
    sc.tube(turn(0, -12), turn(0, -17), 2.2, flat(STEEL))
    curve = [turn(8.2 * math.sin(t), -25 + 8.2 * math.cos(t)) for t in np.linspace(.1, 4.5, 14)]
    for k, (p, q) in enumerate(zip(curve, curve[1:])):
        r = 2.9 - 1.7 * max(0, (k - 8) / 5)
        sc.tube(p, q, r, flat((164, 168, 172), 7, .3), r - .1, part=9000, sides=8)
    return sc.finish()


# ── La caja 13 y los cañones, sobre la patrullera ──
def cargo(page):
    """Pinta la carga en los dos cuadros de la patrullera (180×220 cada uno)."""
    sc = Scene(180, 220, (90, 131), yaw=0, pitch=24)
    number = Image.new('RGBA', (22, 21))
    d = ImageDraw.Draw(number)
    for box in ((3, 0, 5, 20), (0, 3, 2, 5), (0, 18, 8, 20), (12, 0, 20, 2), (19, 2, 21, 18), (14, 9, 20, 11), (12, 18, 20, 20)):
        d.rectangle(box, fill=(52, 24, 22))
    wood = planks((176, 118, 64), 9, 0, 60, 111)
    sc.box((-30, 30), (0, 41), (-12, 0), wood, top=planks((190, 132, 76), 5, 2, 60, 112))
    frame = planks((138, 88, 48), 40, 0, 60, 113)
    for y in (0, 34.5):
        sc.box((-31, 31), (y, y + 6.5), (0, 2.6), frame)
    for x in (-31, 24.5):
        sc.box((x, x + 6.5), (6, 35), (0, 2.6), frame)
    sc.quad((-11, 10, .6), (11, 10, .6), (11, 31, .6), (-11, 31, .6), picture(number, (-11, 31, 0), (1, 0, 0), (0, -1, 0), wood))
    for x in (-20, 17):
        sc.box((x, x + 3.6), (-1, 42.4), (-13, 3.6), flat((116, 122, 130)))
        sc.box((x - 1, x + 4.6), (17, 23), (3, 5.4), flat((206, 196, 172)))
    for x in (-46, 46):
        sc.box((x - 6, x + 6), (4, 22), (-10, 2), paint((108, 116, 128), 0, True, .5, 114), taper=1)
        sc.tube((x, 14, 0), (x, 11, 17), 3.6, flat((92, 98, 110)), sides=12)
        sc.tube((x, 11, 16), (x, 10.6, 20), 4.6, flat((150, 156, 160)), sides=12)
        sc.tube((x, 10.6, 20), (x, 10.6, 20.4), 2.6, flat((20, 18, 24)), sides=12)
    page.alpha_composite(sc.finish())
    return page


# ── Maderas y chapas para el muelle en 3D ──
def textures():
    S = 128
    Y, X = np.mgrid[0:S, 0:S].astype(float)
    u, v = X.ravel(), Y.ravel()
    ones = np.ones((S * S, 1))
    warm = rgb(1.08, .99, .9)

    def board(tone, seed, width=S / 3, nails=True, along=0):
        """Tablas a lo largo de la V, con veta, nudos, grietas, clavos y canto iluminado."""
        a, b = (u, v) if along == 0 else (v, u)
        row = np.floor(a / width)
        f = a - row * width
        from modelo_pixel import _hash
        wob = 5 * noise(b / 30, row * 7, seed)
        c = np.array(tone, float) * (.78 + .36 * _hash(row, row * 0 + seed, 3))[:, None]
        c = c * (.72 + .5 * noise((f + wob) / 2.1, b / 38 + row * 5, seed + 1))[:, None]
        c = c * (.9 + .2 * noise((f + wob) / 5, b / 14, seed + 2))[:, None]
        for k in range(int(S / width) + 1):
            for j in range(2):
                x0, y0 = (k + .25 + .5 * ((k * 37 + j * 61 + seed * 13) % 10) / 10) * width, (seed * 29 + k * 47 + j * 71) % S
                r = np.hypot((a - x0) * 1.6, (b - y0) * .8)
                c = np.where((r < 5)[:, None], c * (.5 + .1 * r)[:, None], c)
        c = np.where((noise((f + wob) / 1.4, b / 26, seed + 6) > .9)[:, None], c * .5, c)
        c = np.where((f < 3.2)[:, None], c * .26, c)
        c = np.where(((f >= 3.2) & (f < 6))[:, None], c * 1.32, c)
        c = np.where((f > width - 2)[:, None], c * .62, c)
        if nails:
            for y0 in (9, S - 10):
                for at in (.28, .74):
                    r = np.hypot(f - width * at, b - y0)
                    c = np.where((r < 2.6)[:, None], rgb(58, 46, 46), c)
                    c = np.where((np.hypot(f - width * at + .8, b - y0 + .8) < 1.1)[:, None], rgb(190, 176, 160), c)
        return c

    def metal(tone, seed, rust=.6):
        p = np.column_stack([u, S - v, u * 0])
        return paint(tone, 42, True, rust, seed)(p, p)

    def rounded(c, axis=u):
        k = axis / S * 2 - 1
        return c * (.42 + .78 * np.sqrt(np.clip(1 - (k + .22) ** 2 * .82, 0, 1)))[:, None]
    tiles = [board((186, 134, 86), s) for s in (3, 8, 12, 17)]
    beam = board((132, 90, 60), 21, S / 2, False, 1)                       # 4: canto de viga
    for x0 in (22, 106):
        r = np.hypot(u - x0, v - 64)
        beam = np.where((r < 9)[:, None], rgb(74, 68, 72), beam)
        beam = np.where((np.hypot(u - x0 + 2, v - 61) < 4)[:, None], rgb(158, 152, 148), beam)
    tiles.append(beam)
    pile = rounded(board((152, 106, 72), 25, S, False))                      # 5: pilote con cabo y verdín
    rope = (v > 20) & (v < 44)
    pile = np.where(rope[:, None], rounded(rgb(206, 172, 114) * (.7 + .5 * (np.mod(v + u * .35, 6) > 2))[:, None]), pile)
    tiles.append(blend(pile, rgb(52, 84, 66) * ones, (v - 84 - 14 * noise(u / 9, u * 0, 27)) * .08))
    r = np.hypot(u - 64, v - 64)                                             # 6: testa con anillos
    rings = rgb(204, 158, 106) * (.72 + .3 * np.sin(r * .62 + 3 * noise(u / 16, v / 16, 29)))[:, None]
    tiles.append(np.where((r > 58)[:, None], rgb(104, 70, 50), rings))
    crate = board((182, 124, 70), 31, S / 5, False)                          # 7: cara de caja con marco
    frame = board((146, 96, 56), 33, 18, True, 1)
    rim = np.minimum(np.minimum(u, S - 1 - u), np.minimum(v, S - 1 - v))
    brace = np.abs(u - v) < 11
    crate = np.where(brace[:, None], board((160, 106, 60), 35, 40, False), crate)
    crate = np.where((brace & (np.abs(u - v) > 8.5))[:, None], crate * .4, crate)
    crate = np.where((rim < 18)[:, None], frame, crate)
    tiles.append(np.where(((rim >= 18) & (rim < 21))[:, None], crate * .35, crate))
    hazard = np.where((np.mod(u + v, 64) < 32)[:, None], rgb(236, 172, 62), rgb(48, 44, 52))   # 8: canto de aviso
    worn = grain(u / 11, v / 7, 37)
    hazard = blend(hazard * (.8 + .3 * grain(u / 5, v / 5, 39))[:, None], board((132, 90, 60), 41, S, False, 1), (worn - .6) * 9)
    tiles.append(np.where((v < 5)[:, None], hazard * 1.3, np.where((v > 122)[:, None], hazard * .4, hazard)))
    tiles.append(rounded(metal((128, 136, 144), 43, .8)))                    # 9: poste de acero
    lamp = blend(rgb(236, 142, 62) * ones, rgb(255, 238, 178) * ones, 1.25 - np.hypot(u - 64, v - 60) / 62)      # 10: farol encendido
    bars = (np.abs(u - 64) < 4) | (rim < 9) | (np.abs(v - 64) < 3)
    tiles.append(np.where(bars[:, None], rgb(62, 52, 56), lamp))
    shade = board((92, 64, 52), 45, S / 4, False) * (1 - .55 * v / S)[:, None]  # 11: bajos del muelle con riostra
    brace = np.abs((u - v)) < 9
    shade = np.where(brace[:, None], board((120, 84, 62), 47, 30, False) * .8, shade)
    tiles.append(blend(shade, rgb(44, 78, 66) * ones, (v - 88 - 16 * noise(u / 10, u * 0, 49)) * .07))
    tread = rgb(52, 50, 58) * (.7 + .4 * grain(u / 7, v / 7, 51))[:, None]    # 12: caucho
    tread = np.where((np.mod(u + np.abs(v - 64) * .6, 18) < 5)[:, None], tread * .5, tread)
    tiles.append(rounded(tread, v))
    tiles.append(rounded(metal((206, 96, 52), 53, .8)))                      # 13: boya
    out = Image.new('RGB', (S * len(tiles), S))
    for i, c in enumerate(tiles):
        tile = Image.fromarray(np.clip(c * warm, 0, 255).reshape(S, S, 3).astype(np.uint8))
        out.paste(tile.quantize(40, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB'), (S * i, 0))
    save(out, 'texturas-delta.webp')


JOBS = {'viaducto': viaduct, 'pilono': pylon, 'letreros': signs, 'arco': arch, 'vitrina': showcase, 'mina': mines, 'boyas': buoys, 'texturas': textures}
if __name__ == '__main__':
    for job in sys.argv[1:] or JOBS:
        JOBS[job]()
