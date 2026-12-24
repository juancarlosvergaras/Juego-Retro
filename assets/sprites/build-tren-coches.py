"""Los cuatro coches del Expreso 13 por dentro, con las ventanas y las puertas laterales transparentes.

    python assets/sprites/build-tren-coches.py [pasajeros restaurante carga correo piezas fachada puertas extremo lona]

  tren-pasajeros.webp, tren-restaurante.webp, tren-carga.webp, tren-correo.webp   1200×540 cada uno
  tren-fachada.webp  costado exterior de un coche (1200×330), con dos huecos de puerta
  tren-puertas.webp  hojas de puerta por fuera y por dentro (50×126)
  tren-extremo.webp  pared que cierra el tren, en perspectiva (210×540): interior de coche y furgón
  tren-piezas.webp   fuelle entre coches (120×330) y lámpara colgante (70×80)
  tren-lona.webp     lona del artillero: 16 cuadros temblando y 16 del tirón (300×230)
El pie de la pared cae en y=305, como en las demás calles del combate; por debajo va el suelo.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import SS, Scene, paint, planks, flat, glow, stripes, noise, grain, blend, rgb, picture  # noqa: E402

HERE = Path(__file__).parent
W, H, FOOT = 1200, 540, 305
LOOK = dict(sun=(-.3, .74, .6), warm=(1.12, .96, .78), cool=(.46, .46, .58), rim=(1.0, .72, .42))
BRASS, IRON, DARK = (214, 164, 82), (104, 102, 116), (44, 38, 48)
rand = lambda i, k=1: (math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1


def quantize(rgb_, alpha, colors=200):
    out = Image.fromarray(np.clip(rgb_, 0, 255).astype(np.uint8), 'RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    return out


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (HERE / name).stat().st_size)


def letters(text, size, ink, back=None, pad=4, bold=True):
    font = ImageFont.truetype('consolab.ttf' if bold else 'consola.ttf', size)
    box = font.getbbox(text)
    im = Image.new('RGBA', (box[2] - box[0] + pad * 2, box[3] - box[1] + pad * 2), back or (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - box[0], pad - box[1]), text, fill=ink, font=font)
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
    return Image.fromarray(a)


# ── Suelos ──
def floor(kind, width=W, lights=(), joints=(True, True)):
    """Suelo desde el pie de la pared hasta el borde del coche; se ensancha hacia quien mira."""
    y, x = np.mgrid[FOOT:H, 0:width].astype(float)
    v = (y - FOOT) / (H - FOOT)
    z = 150 * v ** .86
    X, Z = x.ravel(), z.ravel()
    wear = grain(X / 60, Z / 16, 9)
    if kind == 'lino':
        k = np.mod(np.floor(X / 30) + np.floor(Z / 15), 2)
        c = np.where(k[:, None] > 0, rgb(170, 152, 122), rgb(74, 88, 84)) * (.82 + .3 * wear)[:, None]
        seam = (np.mod(X, 30) < 1.1) | (np.mod(Z, 15) < .7)
        c = np.where(seam[:, None], c * .72, c)
        c = blend(c, rgb(128, 116, 98) * np.ones_like(c), np.exp(-((Z - 74) / 34) ** 2) * (.25 + .4 * wear))
    elif kind == 'metro':
        c = rgb(158, 124, 92) * (.8 + .3 * wear)[:, None]
        c = np.where((noise(X * .9, Z * 1.4, 21) > .84)[:, None], c * .8, c)
        # Estera central de listones, con su marco de chapa.
        mat = (Z > 50) & (Z < 104)
        slat = np.mod(Z - 50, 6.8)
        ribs = rgb(134, 96, 66) * (.82 + .3 * noise(X / 30, np.floor((Z - 50) / 6.8) * 3.1, 6))[:, None]
        ribs = np.where((slat < 1.9)[:, None], rgb(48, 36, 38), ribs)
        ribs = np.where(((slat >= 1.9) & (slat < 2.8))[:, None], ribs * 1.28, ribs)
        c = np.where(mat[:, None], ribs, c)
        c = np.where(((np.abs(Z - 49) < 1.6) | (np.abs(Z - 105) < 1.6))[:, None], rgb(122, 118, 126), c)
        c = blend(c, rgb(66, 50, 48) * np.ones_like(c), (grain(X / 34, Z / 11, 17) - .6) * 3)
    elif kind == 'carpet':
        row = np.floor(X / 13)
        c = rgb(122, 76, 48) * (.76 + .4 * np.mod(np.sin(row * 7.7) * 91, 1))[:, None] * (.86 + .26 * noise(X * 1.3, Z / 9, 5))[:, None]
        c = np.where((np.mod(X, 13) < 1)[:, None], c * .6, c)
        inside, edge = (Z > 34) & (Z < 122), (np.abs(Z - 38) < 1.7) | (np.abs(Z - 118) < 1.7)
        rug = rgb(112, 36, 44) * (.72 + .3 * noise(X / 1.7, Z / 1.2, 7) + .16 * noise(X / 40, Z / 14, 8))[:, None]
        rug = np.where((np.abs(np.mod(X + Z * 1.4, 29) - 14.5) + np.abs(np.mod(X - Z * 1.4, 29) - 14.5) < 5)[:, None], rgb(86, 40, 56), rug)
        d = np.abs(np.mod(X, 58) - 29) / 29 + np.abs(Z - 78) / 26
        rug = np.where((np.abs(d - .8) < .045)[:, None], rgb(168, 116, 66), rug)
        rug = np.where((d < .2)[:, None], rgb(178, 128, 74), rug)
        c = np.where(inside[:, None], rug, c)
        c = np.where(edge[:, None], rgb(176, 128, 70), c)
        c = blend(c, rgb(66, 44, 40) * np.ones_like(c), (wear - .5) * 1.6)
    elif kind == 'boards':
        row = np.floor(Z / 12)
        shift = np.mod(np.sin(row * 12.9) * 437.5, 1) * 210
        board = np.floor((X + shift) / 210)
        c = rgb(146, 108, 74) * (.74 + .4 * np.mod(np.sin(row * 3.3 + board * 9.1) * 51, 1))[:, None] * (.8 + .4 * noise(X / 26, Z * 1.1, 4))[:, None]
        c = np.where((np.mod(Z, 12) < 1.1)[:, None], c * .34, c)
        c = np.where((np.mod(X + shift, 210) < 1.6)[:, None], c * .5, c)
        nail = (np.abs(np.mod(X + shift, 210) - 7) < 1.3) & (np.abs(np.mod(Z, 12) - 6) < 1.1)
        c = np.where(nail[:, None], rgb(64, 58, 66), c)
        c = blend(c, rgb(70, 58, 52) * np.ones_like(c), (wear - .56) * 2.4)
    else:
        c = rgb(112, 112, 124) * (.8 + .34 * wear)[:, None]
        a, b = np.mod(X + Z * 1.6, 22), np.mod(X - Z * 1.6, 22)
        stud = ((a < 2.6) & (np.mod(b, 11) < 7)) | ((b < 2.6) & (np.mod(a, 11) < 7) & (np.mod(np.floor(X / 11), 2) > 0))
        c = np.where(stud[:, None], c * 1.36 + 10, c)
        c = np.where((np.mod(X, 200) < 2)[:, None], c * .42, c)
        c = blend(c, rgb(136, 82, 48) * (.7 + .5 * noise(X / 3, Z / 3, 3))[:, None], (grain(X / 26, Z / 9, 31) - .62) * 5)
    c = c.reshape(H - FOOT, width, 3)
    # Oscuro contra la pared y charcos de luz bajo ventanas o lámparas.
    c *= (.52 + .48 * np.clip(v * 5, 0, 1))[..., None]
    for lx, half, tone, power in lights:
        d = np.abs(x - lx - v * 26) / (half * (1 + v * .5))
        c = c * (1 + np.floor(np.clip(1.15 - d, 0, 1) * 4) / 4 * (1 - .8 * v) * power)[..., None] ** np.array(tone)
    # Chapa de paso en los dos extremos, para que la junta entre coches se vea de una pieza.
    lip = np.minimum(x if joints[0] else 99, width - 1 - x if joints[1] else 99) + 0 * x
    plate = rgb(118, 116, 128) * (.74 + .3 * noise(X / 6, Z / 4, 15)).reshape(x.shape)[..., None]
    a, b = np.mod(x + v * 60, 14), np.mod(x - v * 60, 14)
    plate = np.where(((a < 2) | (b < 2))[..., None], plate * 1.3, plate) * (.6 + .4 * np.clip(v * 5, 0, 1))[..., None]
    c = np.where((lip < 26)[..., None], plate, c)
    c = np.where(((lip >= 24) & (lip < 28))[..., None], c * .4, c)
    # Canto del coche: perfil de acero remachado y la sombra de la vía.
    edge = y >= H - 15
    steel = rgb(96, 92, 104) * (.8 + .3 * noise(X / 7, Z / 3, 8)).reshape(x.shape)[..., None]
    steel = np.where((np.mod(x, 24) < 2.4)[..., None] & (np.abs(y - (H - 8)) < 1.6)[..., None], steel * 1.5, steel)
    c = np.where(edge[..., None], steel * np.where(y < H - 13, 1.4, .8)[..., None], c)
    return np.clip(c, 0, 255)


def compose(scene, ground, colors=210, tune=None):
    top = scene.finish(230)
    a = np.array(top).astype(float)
    if tune is not None:
        a[..., :3] = tune(a[..., :3])
    page, alpha = np.zeros((H, ground.shape[1], 3)), np.zeros((H, ground.shape[1]))
    page[FOOT:], alpha[FOOT:] = ground, 255
    keep = a[..., 3] > 127
    h = a.shape[0]
    page[:h][keep], alpha[:h][keep] = a[..., :3][keep], 255
    return quantize(page, alpha, colors)


def rounded(sc, x0, x1, y0, y1, r, thick, mat, z=(0, 7)):
    """Marco de ventana con esquinas redondeadas, en relieve."""
    pts = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        for k in range(5):
            a = math.radians(a0 + k * 22.5)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z[1]))
    pts.append(pts[0])
    sc.line(pts, thick, mat)


def wall_with_windows(sc, holes, y0, y1, mat, x0=0, x1=W, z=0):
    """Pared plana con huecos rectangulares: tiras verticales entre ventanas y dinteles."""
    part, at = sc.new(), x0
    for a, b, lo, hi in sorted(holes):
        if a > at:
            sc.quad((at, y0, z), (a, y0, z), (a, y1, z), (at, y1, z), mat, part)
        if lo > y0:
            sc.quad((a, y0, z), (b, y0, z), (b, lo, z), (a, lo, z), mat, part)
        if hi < y1:
            sc.quad((a, hi, z), (b, hi, z), (b, y1, z), (a, y1, z), mat, part)
        at = b
    if at < x1:
        sc.quad((at, y0, z), (x1, y0, z), (x1, y1, z), (at, y1, z), mat, part)


def ceiling(sc, tone, ribs=100, x0=0, x1=W):
    """Bóveda del techo, con costillas y rejilla de aire."""
    skin = lambda p, n: rgb(*tone) * (.78 + .3 * grain(p[:, 0] / 40, p[:, 1] / 9, 4))[:, None] * np.where(np.mod(p[:, 0], ribs) < 5, .62, 1)[:, None]
    sc.grid([[(x, 186 + 70 * math.sin(t), 96 * (1 - math.cos(t))) for t in np.linspace(0, 1.5, 6)] for x in np.linspace(x0, x1, 13)], skin)


def lamp(sc, x, y=206, tone=(255, 226, 160)):
    sc.tube((x, y + 14, 26), (x, y + 6, 26), 13, flat(BRASS), 15, sides=16)
    sc.tube((x, y + 6, 26), (x, y - 2, 26), 13, glow(tone), 8, sides=16)


def doorway(sc, x, face, tone, deep=26):
    """Mamparo de paso al coche vecino, de perfil: jamba gruesa con zócalo y tirador."""
    sc.box((x - 9, x + 9), (0, 214), (-4, deep), tone)
    sc.box((x - 11, x + 11), (0, 12), (-4, deep + 2), flat(DARK))
    sc.tube((x + face * 11, 82, deep - 4), (x + face * 11, 116, deep - 4), 2.4, flat(BRASS))


DOOR, TALL = 50, 122


def side_door(sc, x, tone):
    """Marco de una puerta lateral del coche, con dintel, piloto y barra de apoyo a cada lado."""
    for d in (-1, 1):
        sc.box(tuple(sorted((x + d * DOOR, x + d * (DOOR + 9)))), (0, TALL + 9), (-3, 9), paint(tone, 0, rust=.25, seed=3))
        sc.tube((x + d * (DOOR + 15), 24, 14), (x + d * (DOOR + 15), 104, 14), 2.2, flat(BRASS))
    sc.box((x - DOOR - 9, x + DOOR + 9), (TALL, TALL + 13), (-3, 11), paint(tone, 0, rust=.25, seed=4))
    sc.box((x - 24, x + 24), (TALL + 3, TALL + 10), (11, 12), stripes((226, 176, 62), (44, 38, 46), 8))
    for d in (-1, 1):
        sc.ball((x + d * 38, TALL + 6.5, 12), 3.6, glow((255, 150, 74)))


def suitcase(sc, x, y, w, h, z, tone, seed=1):
    sc.box((x, x + w), (y, y + h), (z, z + 16), paint(tone, 0, rust=.25, seed=seed))
    for k in (.24, .76):
        sc.box((x + w * k - 2, x + w * k + 2), (y - .4, y + h + .4), (z - .4, z + 17), flat((70, 48, 38)))
    sc.line([(x + w * .42, y + h, z + 8), (x + w * .42, y + h + 4, z + 8), (x + w * .58, y + h + 4, z + 8), (x + w * .58, y + h, z + 8)], 1.2, flat((60, 42, 36)))


# ── Coche de pasajeros ──
def seat(sc, x, tone, seed):
    """Asiento de cara al pasillo: carcasa clara con respaldo y cojín acolchados."""
    shell = paint((206, 190, 160), 0, rust=.12, seed=seed)
    hide = lambda p, n: rgb(*tone) * (.74 + .4 * grain(p[:, 0] / 7, p[:, 1] / 6 + p[:, 2] / 6, 12 + seed))[:, None]
    seam = lambda p, n: hide(p, n) * np.where(np.abs(np.mod(p[:, 0] - x, 14) - 7) < .8, .66, 1)[:, None]
    sc.box((x - 23, x + 23), (24, 88), (4, 14), shell, taper=3)
    sc.box((x - 17, x + 17), (36, 82), (14, 18), seam, taper=2)
    sc.box((x - 23, x + 23), (17, 25), (6, 56), shell)
    sc.box((x - 18, x + 18), (25, 31), (14, 54), seam)
    for d in (-1, 1):
        sc.box(tuple(sorted((x + d * 21, x + d * 24))), (24, 44), (8, 42), flat((112, 108, 120)))


def pasajeros():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=11, **LOOK)
    olive, cream = paint((112, 118, 96), 0, rust=.2, seed=6), paint((198, 184, 148), 150, rust=.2, seed=6)
    wood = planks((132, 74, 50), 11, 0, 200, 4)
    bays = [168, 500, 990]
    wide = [152, 264, 164]
    doors = (400, 874)
    holes = [(x, x + w, 80, 152) for x, w in zip(bays, wide)] + [(x - DOOR, x + DOOR, 0, TALL) for x in doors]
    wall_with_windows(sc, holes, 0, 186, olive)
    for x0, x1 in ((0, 400 - DOOR), (400 + DOOR, 874 - DOOR), (874 + DOOR, W)):
        sc.box((x0, x1), (0, 58), (-2, 4), wood)
        sc.box((x0, x1), (56, 62), (-2, 8), flat((166, 162, 172)))
        sc.box((x0, x1), (0, 8), (-2, 8), flat((52, 42, 46)))
    sc.box((0, W), (160, 172), (-2, 6), cream)
    ceiling(sc, (186, 176, 150))
    for x in doors:
        side_door(sc, x, (150, 150, 162))
    for i, (x, w) in enumerate(zip(bays, wide)):
        # Ventana de metro: junta de goma gruesa, marco de aluminio y ventanilla abatible.
        rounded(sc, x, x + w, 80, 152, 15, 7, flat((40, 36, 46)))
        rounded(sc, x + 5, x + w - 5, 85, 147, 11, 2.6, flat((184, 184, 194)), (0, 11))
        sc.tube((x + 6, 126, 9), (x + w - 6, 126, 9), 2.2, flat((184, 184, 194)))
        sc.box((x + w / 2 - 9, x + w / 2 + 9), (128, 132), (9, 13), flat((60, 56, 66)))
        many = 5 if w > 200 else 3
        for k in range(many):
            seat(sc, x + w / 2 + (k - (many - 1) / 2) * 50, ((164, 40, 44), (150, 36, 44), (172, 46, 44))[(i + k) % 3], i * 3 + k)
        sc.box((x + w / 2 - many * 25 + 2, x + w / 2 + many * 25 - 2), (10, 17), (12, 44), flat((74, 70, 80)))
        for d in (-1, 1):
            sc.box((x + w / 2 + d * (many * 25 - 23) - 6, x + w / 2 + d * (many * 25 - 23) + 6), (0, 10), (16, 38), flat((58, 54, 64)))
    # Portaequipajes con maletas y barra de asideros.
    for z in (10, 26):
        sc.tube((8, 163, z), (W - 8, 163, z), 1.8, flat((190, 190, 200)))
    for i, (x, w, h, tone) in enumerate(((186, 44, 18, (142, 88, 52)), (238, 34, 14, (76, 96, 112)), (498, 40, 16, (156, 128, 78)), (544, 38, 20, (84, 72, 96)), (644, 52, 19, (120, 60, 54)), (716, 46, 17, (92, 112, 96)), (1016, 42, 17, (160, 118, 66)), (1066, 36, 20, (126, 58, 58)))):
        suitcase(sc, x, 165, w, h, 9, tone, i + 2)
    # Barras de acero del suelo al techo, con la de los asideros a lo largo.
    steel, poles = flat((182, 186, 198)), (332, 468, 632, 806, 942)
    sc.tube((20, 172, 62), (W - 20, 172, 62), 2.6, steel)
    for x in poles:
        sc.tube((x, 0, 62), (x, 214, 62), 3, steel)
        sc.tube((x, 0, 62), (x, 3, 62), 6, flat((110, 108, 120)), sides=12)
        sc.tube((x, 168, 62), (x, 176, 62), 5, flat((130, 128, 140)), sides=10)
    for x in range(50, W, 48):
        if min(abs(x - q) for q in poles) > 12:
            sc.line([(x, 172, 62), (x, 160, 62)], 1.4, flat((92, 60, 48)))
            sc.ring((x, 153, 62), (0, 0, 1), 6, 1.6, flat((214, 200, 168)), steps=12)
    for x in (244, 560, 726, 1072):
        lamp(sc, x)
    for text, x, y, size in (('NO ASOMARSE', 96, 158, 11), ('COCHE 1', 700, 158, 11), ('CONSORCIO DE LA SIERRA', 500, 158, 11), ('CUIDE SU MALETA', 1030, 158, 11)):
        art = letters(text, size, (250, 238, 206), (60, 48, 54, 255), 3)
        sc.quad((x, y - 2, 7.5), (x + art.width, y - 2, 7.5), (x + art.width, y + 12, 7.5), (x, y + 12, 7.5), picture(art, (x, y + 12, 7.5), (1, 0, 0), (0, -14 / art.height, 0)))
    ground = floor('metro', lights=[(x + w / 2, 76, (1.0, .9, .74), .34) for x, w in zip(bays, wide)] + [(x, 54, (1.0, .92, .8), .2) for x in doors], joints=(False, True))
    return compose(sc, ground)


# ── Coche restaurante ──
def restaurante():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **LOOK)
    dark = planks((104, 48, 42), 64, 0, 300, 8)
    wood = planks((134, 70, 48), 60, 0, 300, 7)
    # La barra queda en el centro; a los lados, ventanales con cortina y mesas puestas.
    bays = [44, 212, 812, 980]
    holes = [(x, x + 128, 74, 152) for x in bays]
    wall_with_windows(sc, holes, 0, 186, dark)
    sc.box((0, W), (0, 50), (-2, 5), wood)
    # Zócalo de cuarterones con greca de latón.
    for x in range(10, W, 58):
        sc.box((x, x + 48), (12, 40), (5, 7), planks((116, 58, 44), 48, 0, 300, 9))
        sc.box((x + 7, x + 41), (18, 34), (7, 8), planks((146, 78, 54), 40, 0, 300, 5))
    sc.box((0, W), (48, 54), (-2, 9), flat(BRASS))
    sc.box((0, W), (166, 172), (-2, 8), flat(BRASS))
    ceiling(sc, (150, 92, 72), 150)
    velvet = lambda seed: (lambda p, n: rgb(150, 34, 58) * (.62 + .5 * np.abs(np.mod(p[:, 0] + 4 * np.sin(p[:, 1] / 17 + seed), 11) / 5.5 - 1))[:, None])
    for i, x in enumerate(bays):
        rounded(sc, x, x + 128, 74, 152, 6, 5, flat(BRASS))
        rounded(sc, x + 6, x + 122, 80, 146, 4, 1.8, flat((60, 48, 54)), (0, 8))
        sc.tube((x + 6, 126, 6), (x + 122, 126, 6), 1.8, flat((196, 188, 184)))
        sc.box((x + 50, x + 78), (148, 160), (4, 11), flat((236, 190, 96)), taper=3)
        sc.ball((x + 64, 160, 9), 6, flat((246, 206, 116)))
        for d, e in ((1, x - 10), (-1, x + 138)):
            # Cortina recogida: ancha arriba, ceñida a media altura.
            rows = [[(e + d * (4 + w * u), y, 9 + 3 * math.sin(u * 9)) for u in np.linspace(0, 1, 7)] for y, w in ((163, 40), (142, 32), (120, 22), (102, 11), (94, 13), (74, 16), (56, 18))]
            sc.grid(rows, velvet(i))
            sc.tube((e + d * 2, 101, 13), (e + d * 17, 101, 14), 2.6, flat(BRASS))
        sc.tube((x - 14, 164, 10), (x + 142, 164, 10), 2.4, flat(BRASS))
        # Mesa puesta: mantel con caída, lámpara rosa, cubitera y dos sillas verdes.
        cx = x + 64
        cloth = lambda p, n: rgb(214, 214, 226) * (.7 + .3 * np.clip(p[:, 1] / 38, 0, 1) + .1 * np.sin(p[:, 0] / 3.4 + np.sin(p[:, 1] / 9)))[:, None]
        for d in (-1, 1):
            sx = cx + d * 50
            sc.box((sx - 14, sx + 14), (18, 24), (12, 40), flat((54, 104, 80)))
            sc.box(tuple(sorted((sx + d * 9, sx + d * 15))), (22, 74), (12, 38), planks((122, 66, 44), 30, 1, 200, 4), taper=1)
            sc.box(tuple(sorted((sx + d * 6, sx + d * 9))), (32, 68), (15, 35), flat((62, 118, 88)))
            for q in (14, 36):
                sc.line([(sx + d * 12, 18, q), (sx + d * 15, 0, q)], 2, flat((104, 56, 40)))
                sc.line([(sx - d * 12, 18, q), (sx - d * 13, 0, q)], 2, flat((104, 56, 40)))
        sc.grid([[(cx + w * u, y + (3 * math.sin(u * 7 + i) if y == 12 else 0), 42) for u in np.linspace(-1, 1, 15)] for y, w in ((38, 34), (26, 35), (12, 37))], cloth)
        sc.box((cx - 35, cx + 35), (38, 41), (10, 43), cloth)
        for q in (-26, 26):
            sc.box((cx + q - 2, cx + q + 2), (0, 14), (18, 22), flat((92, 50, 38)))
        sc.tube((cx - 8, 41, 26), (cx - 8, 50, 26), 2, flat(BRASS))
        sc.tube((cx - 8, 50, 26), (cx - 8, 64, 26), 8, glow((255, 148, 150)), 4, sides=12)
        sc.tube((cx + 17, 41, 26), (cx + 17, 51, 26), 6, flat((184, 188, 202)), 7, sides=12)
        sc.tube((cx + 18, 50, 26), (cx + 21, 66, 26), 2.8, flat((74, 122, 74)), 1.2, sides=8)
        sc.tube((cx + 5, 41, 34), (cx + 5, 48, 34), 2.6, flat((222, 226, 236)), 3.4, sides=8)
    # Barra con espejo, estanterías y botellas.
    sc.quad((388, 58, 1), (772, 58, 1), (772, 158, 1), (388, 158, 1), lambda p, n: blend(rgb(66, 58, 66) * np.ones((len(p), 1)), rgb(214, 168, 112), .5 * np.exp(-((np.mod(p[:, 0], 128) - 64) / 34) ** 2 - ((p[:, 1] - 120) / 40) ** 2)))
    for y in (72, 104, 134):
        sc.box((392, 768), (y, y + 3), (1, 14), wood)
        for i in range(30):
            if rand(i, y) < .16:
                continue
            x, tone = 402 + i * 12.4, ((86, 140, 88), (164, 92, 44), (196, 160, 80), (120, 44, 52), (150, 178, 186))[int(rand(i, y + 3) * 5)]
            h = 12 + 6 * rand(i, y + 5)
            sc.tube((x, y + 3, 8), (x, y + 3 + h, 8), 3.4, flat(tone), sides=8)
            sc.tube((x, y + 3 + h, 8), (x, y + 8 + h, 8), 1.4, flat(tone), sides=6)
    for x in (386, 774):
        sc.box((x - 7, x + 7), (46, 172), (0, 12), wood)
        sc.box((x - 9, x + 9), (166, 176), (0, 14), flat(BRASS))
    sc.box((396, 764), (0, 48), (18, 46), planks((150, 84, 52), 46, 0, 400, 9))
    sc.box((388, 772), (48, 54), (14, 52), paint((196, 188, 178), 0, rust=0, seed=4))
    sc.tube((398, 11, 50), (762, 11, 50), 2.6, flat(BRASS))
    for i in range(6):
        x = 432 + i * 60
        sc.tube((x, 0, 62), (x, 34, 62), 2.6, flat(IRON))
        sc.tube((x, 0, 62), (x, 3, 62), 9, flat(IRON), sides=12)
        sc.tube((x, 34, 62), (x, 41, 62), 11, paint((158, 44, 46), 0, rust=0), 12, sides=14)
    # Cafetera, vasos y campana de tartas sobre la barra.
    sc.box((470, 512), (54, 82), (22, 42), paint((190, 190, 200), 0, rust=.1, seed=2))
    sc.tube((491, 82, 32), (491, 90, 32), 9, flat(BRASS), 4, sides=12)
    for i in range(5):
        sc.tube((560 + i * 12, 54, 40), (560 + i * 12, 63, 40), 3.6, flat((206, 220, 226)), 4.4, sides=8)
    sc.tube((676, 54, 34), (676, 59, 34), 17, flat((222, 212, 190)), sides=16)
    sc.ball((676, 64, 34), 12, flat((196, 126, 76)))
    for x in (108, 276, 452, 580, 708, 876, 1044):
        lamp(sc, x, 202, (255, 214, 142))
    # Apliques encendidos sobre pilastras talladas.
    for x in (18, 192, 360, 792, 960, 1128):
        sc.box((x - 8, x + 8), (50, 170), (0, 7), planks((128, 64, 46), 16, 0, 300, 3))
        sc.box((x - 6, x + 6), (104, 112), (7, 14), flat(BRASS), taper=1)
        sc.tube((x, 112, 13), (x, 128, 13), 5, glow((255, 226, 150)), 8, sides=12)
    ground = floor('carpet', lights=[(x + 64, 74, (1.0, .84, .62), .4) for x in bays] + [(580, 190, (1.0, .82, .56), .34)])
    return compose(sc, ground)


# ── Vagón de carga ──
def carga():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **{**LOOK, 'warm': (1.1, .94, .8)})
    steel, wood = paint((104, 104, 92), 46, rust=.62, seed=23), planks((150, 112, 78), 9, 1, 130, 5)
    bays = [44, 262, 480, 890, 1026]
    wide = [150, 150, 150, 116, 124]
    holes = [(x, x + w, 98, 158) for x, w in zip(bays, wide)]
    wall_with_windows(sc, holes, 0, 190, steel)
    ceiling(sc, (112, 110, 104), 76)
    # Listones a media altura, cuadernas y ventanales enrejados.
    for y in (30, 54):
        sc.box((0, W), (y, y + 9), (0, 5), wood)
    for x in (0, 228, 446, 668, 856, 1018, W):
        sc.box((x - 6, x + 6), (0, 196), (-2, 12), paint((92, 78, 76), 0, rust=.7, seed=5))
    for x, w in zip(bays, wide):
        rounded(sc, x, x + w, 98, 158, 5, 3.6, flat((146, 132, 124)))
        sc.tube((x, 128, 4), (x + w, 128, 4), 1.8, flat((86, 80, 90)))
        for k in range(1, 5):
            sc.tube((x + k * w / 5, 98, 4), (x + k * w / 5, 158, 4), 1.8, flat((86, 80, 90)))
    # Portón corredizo de mercancías, cerrado con su barra.
    sc.box((688, 838), (0, 150), (2, 8), paint((132, 62, 48), 25, rust=.5, seed=31))
    sc.box((680, 846), (150, 158), (0, 14), flat(IRON))
    for y in (4, 70, 138):
        sc.box((690, 836), (y, y + 7), (8, 11), flat((92, 52, 46)))
    sc.line([(692, 12, 12), (834, 72, 12)], 2.6, flat((92, 52, 46)))
    sc.line([(692, 138, 12), (834, 78, 12)], 2.6, flat((92, 52, 46)))
    sc.box((752, 774), (30, 112), (11, 16), flat(IRON))
    tarp = lambda tone, seed: (lambda p, n: rgb(*tone) * (.68 + .46 * grain(p[:, 0] / 12 + p[:, 1] / 9, p[:, 1] / 14 + p[:, 2] / 10, seed))[:, None])
    # Cargas atadas contra los teleros: cajones bajo lona, bobinas y tubos.
    def lashed(x, w, h, tone, seed):
        rows = []
        for t in np.linspace(0, 1, 11):
            a = math.pi * t
            out = 1 - abs(math.cos(a)) ** 5
            rows.append([(x + w * u, (h * min(1, math.sin(a) * 1.7) - 3 * math.sin(u * 14 + seed) * out), -4 + 46 * (1 - math.cos(a)) / 2) for u in np.linspace(0, 1, 15)])
        sc.grid(rows, tarp(tone, seed))
        for u in (.2, .5, .8):
            sc.line([(x + w * u, h * min(1, math.sin(math.pi * t) * 1.7) + 1.6, -4 + 46 * (1 - math.cos(math.pi * t)) / 2 + 1) for t in np.linspace(0, 1, 11)], 1.6, flat((196, 172, 120)))
    lashed(64, 190, 78, (96, 112, 82), 3)
    lashed(842, 164, 92, (92, 96, 120), 8)
    for i, (x, y) in enumerate(((330, 14), (358, 14), (386, 14), (414, 14), (344, 38), (372, 38), (400, 38), (358, 62), (386, 62))):
        sc.tube((x, y, -4), (x, y, 40), 13.5, paint((134, 104, 96), 0, rust=.8, seed=20 + i), sides=14)
        sc.tube((x, y, 40), (x, y, 40.6), 9.5, flat((34, 28, 38)), sides=14)
    for x in (318, 426):
        sc.box((x - 5, x + 5), (0, 40), (0, 34), wood)
    for x in (548, 640):
        sc.ring((x, 38, 18), (0, 0, 1), 27, 12, lambda p, n: rgb(126, 128, 142) * (.7 + .4 * (np.mod(np.hypot(p[:, 1] - 38, p[:, 0] - x) * 1.0, 3) < 1.6))[:, None], steps=26, squash=1.7)
        sc.box((x - 34, x + 34), (0, 7), (0, 40), wood)
    for i, (x, y, w, h) in enumerate(((1050, 0, 62, 50), (1116, 0, 50, 42), (1062, 50, 44, 36))):
        sc.box((x, x + w), (y, y + h), (2, 40), planks((172, 124, 76), 8, 1, 90, 30 + i))
        for a in (0, w - 6):
            sc.box((x + a, x + a + 6), (y, y + h), (40, 43), planks((134, 92, 56), 5, 0, 90, 12))
    ground = floor('boards', lights=[(x, 90, (1.0, .84, .6), .32) for x in (155, 336, 554, 762, 948, 1086)])
    return compose(sc, ground)


# ── Furgón de correo ──
def correo():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **{**LOOK, 'warm': (1.08, .9, .74)})
    steel = paint((112, 92, 88), 58, rust=.62, seed=14)
    bays = [58, 262, 648]
    holes = [(x, x + 92, 112, 154) for x in bays] + [(960 - DOOR, 960 + DOOR, 0, TALL)]
    wall_with_windows(sc, holes, 0, 190, steel)
    ceiling(sc, (120, 104, 100), 58)
    for x in (0, 156, 250, 364, 622, 752, 888, 1034, W):
        sc.box((x - 5, x + 5), (0, 196), (-2, 10), paint((92, 78, 80), 0, rust=.7, seed=5))
    for x in bays:
        rounded(sc, x, x + 92, 112, 154, 5, 3.2, flat((140, 128, 126)))
        for k in range(1, 6):
            sc.tube((x + k * 15.3, 112, 5), (x + k * 15.3, 154, 5), 1.7, flat((82, 76, 88)))
    side_door(sc, 960, (132, 112, 106))
    # Casilleros de clasificación llenos de sobres.
    paper = ((232, 220, 190), (206, 186, 146), (214, 196, 170), (176, 196, 206), (222, 176, 150))
    for x0, cols in ((168, 5), (378, 13), (766, 6)):
        w = cols * 18
        sc.box((x0 - 5, x0 + w + 5), (44, 166), (0, 6), flat((66, 44, 36)))
        for c in range(cols + 1):
            sc.box((x0 + c * 18 - 1.5, x0 + c * 18 + 1.5), (44, 166), (4, 26), planks((146, 96, 60), 30, 0, 200, 3))
        for r in range(8):
            sc.box((x0 - 3, x0 + w + 3), (44 + r * 17, 47 + r * 17), (4, 26), planks((160, 108, 68), 30, 2, 200, 6))
            for c in range(cols if r < 7 else 0):
                k = r * 31 + c + x0
                if rand(k) < .2:
                    continue
                for m in range(1 + int(rand(k, 4) * 3)):
                    sc.box((x0 + c * 18 + 3 + m * 4, x0 + c * 18 + 6 + m * 4), (47 + r * 17, 55 + r * 17 + 4 * rand(k, m)), (8, 23), flat(paper[int(rand(k, m + 7) * 5)]))
        sc.box((x0 - 8, x0 + w + 8), (30, 44), (0, 44), planks((168, 112, 70), 12, 2, 200, 9))
        for x in (x0, x0 + w):
            sc.box((x - 4, x + 4), (0, 30), (6, 40), planks((120, 78, 52), 8, 1, 60, 4))
    # Sacas de lona al pie.
    for i, (x, r, z) in enumerate(((66, 20, 22), (104, 17, 30), (308, 19, 20), (338, 16, 32), (690, 21, 22), (726, 17, 30))):
        rows = [[(x + rr * math.cos(a), y, z + rr * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 15)] for y, rr in ((0, r * .86), (9, r), (22, r * .92), (32, r * .5), (36, r * .22), (42, r * .42))]
        sc.grid(rows, tarp_sack(i))
    art = letters('CORREO · SACAS SIN DESTINO', 12, (244, 226, 186), (60, 40, 42, 255), 4)
    sc.quad((398, 172, 12), (398 + art.width, 172, 12), (398 + art.width, 188, 12), (398, 188, 12), picture(art, (398, 188, 12), (1, 0, 0), (0, -16 / art.height, 0)))
    ground = floor('plate', lights=[(x, 90, (1.0, .8, .54), .3) for x in (216, 496, 612, 890)], joints=(True, False))
    return compose(sc, ground)


def tarp_sack(seed):
    return lambda p, n: rgb(178, 156, 116) * (.66 + .5 * grain(p[:, 0] / 6, p[:, 1] / 8, 40 + seed))[:, None] * np.where(np.abs(p[:, 1] - 16) < 2.2, .62, 1)[:, None]


# ── Lona del artillero ──
LONA, LW, LH = 16, 300, 230


def cloth(job):
    """Un cuadro de la lona: 0 a 15 tiembla sobre el cañón, 16 a 31 la arrancan de un tirón."""
    turn = job % LONA / LONA * math.tau
    pull = 0 if job < LONA else (job - LONA + 1) / LONA
    sc = Scene(LW, LH, (150, 206), yaw=8, pitch=17, **LOOK)
    u, v = np.meshgrid(np.linspace(-1, 1, 49), np.linspace(-1, 1, 27), indexing='ij')
    x, z = u * 100, v * 56
    # Debajo hay un hombre agachado y el tubo del cañón hacia la izquierda.
    man = np.clip(1.32 - np.hypot((x - 12) / 48, z / 36), 0, 1)
    gun = np.clip(1.5 - np.abs(z - 4) / 15, 0, 1) * np.clip((x + 92) / 16, 0, 1) * (x < 20)
    smooth = lambda t: t * t * (3 - 2 * t)
    y = np.maximum(98 * smooth(man), 50 * smooth(gun)) + 2.4 * np.sin(turn + x / 17) * man
    ang = np.arctan2(z / .6, x)
    hem = np.clip(1 - y / 46, 0, 1)
    y += hem * (4.5 + 4.5 * np.sin(ang * 13 + np.sin(turn) * .5 + 1.4 * np.sin(ang * 5)))
    x = x + hem * 5 * np.sin(ang * 13 + turn)
    z = z + hem * 4 * np.cos(ang * 11 + turn)
    y += (1 - hem) * 3.2 * np.sin(x / 9 + z / 12 + .6 * np.sin(turn))
    if pull:
        # El tirón entra por la esquina derecha y recorre la tela como una ola.
        q = smooth(np.clip((pull * 1.75 - (1 - (u + 1) / 2) * .62 - (v + 1) * .07), 0, 1))
        wave = pull * 8
        fx = 34 + u * (92 - 26 * pull) + 14 * np.sin(v * 3 + wave)
        fy = 118 + 26 * u + 22 * np.sin(u * 4.2 - wave) + 13 * np.sin(u * 8 + v * 3 - wave * 1.4) + 24 * v
        fz = v * 46 + 16 * np.cos(u * 4.2 - wave)
        x, y, z = x + (fx - x) * q, y + (fy - y) * q, z + (fz - z) * q
    # El dibujo de la tela va pegado a ella: cada trozo lleva sus coordenadas de tejido.
    pts = np.stack([x, y, z], axis=2)
    du, dv = np.gradient(pts, axis=0), np.gradient(pts, axis=1)
    normal = np.cross(du, dv)
    normal /= np.maximum(1e-9, np.linalg.norm(normal, axis=2))[:, :, None]
    part = sc.new()
    for i in range(48):
        for j in range(26):
            cu, cv = (i + .5) / 48, (j + .5) / 26
            c = rgb(112, 122, 88) * (.80 + .16 * float(noise(np.array([cu * 9]), np.array([cv * 7]), 5)[0]) + .12 * ((i * 7 + j * 3) % 5 == 0))
            if j in (0, 25) or i in (0, 47):
                c = rgb(74, 78, 62)
            if i % 16 == 8:
                c = c * .72
            if abs(cv - .5) < .06 and i % 6 < 3:
                c = rgb(206, 166, 74)
            if i in (3, 44) and j in (3, 13, 22):
                c = rgb(198, 170, 104)
            if 27 < i < 35 and 4 < j < 10:
                c = rgb(94, 98, 80) if (i + j) % 6 else rgb(150, 148, 116)
            mat = (lambda k: lambda p, n: k * np.ones((len(p), 1)) * (.93 + .14 * noise(p[:, 0] / 1.7, p[:, 1] / 1.7 + p[:, 2] / 2, 9))[:, None])(c)
            sc.quad(pts[i, j], pts[i, j + 1], pts[i + 1, j + 1], pts[i + 1, j], mat, part, [normal[i, j], normal[i, j + 1], normal[i + 1, j + 1], normal[i + 1, j]])
    return sc.finish(70)


def lona():
    page = Image.new('RGBA', (LW * 8, LH * 4))
    for job in range(LONA * 2):
        page.paste(cloth(job), (job % 8 * LW, job // 8 * LH))
    return page


# ── Lámpara colgante de carga ──
def lampara(sc, x, y):
    """Cuelga de su cable; el dibujante la balancea con la marcha y le pone el haz de luz."""
    sc.tube((x, y, 0), (x, y - 26, 0), 1.6, flat(DARK), sides=8)
    sc.tube((x, y - 24, 0), (x, y - 32, 0), 6, flat((126, 118, 126)), sides=16)
    sc.tube((x, y - 30, 0), (x, y - 46, 0), 7, paint((70, 112, 98), 0, rust=.35, seed=4), 24, sides=26)
    sc.tube((x, y - 46, 0), (x, y - 49, 0), 25, flat((176, 170, 170)), sides=26)
    sc.ball((x, y - 51, 0), 9, glow((255, 236, 176)))
    for a in np.linspace(0, math.pi, 4)[:-1]:
        sc.line([(x + 11 * math.cos(a), y - 47, 11 * math.sin(a)), (x + 8 * math.cos(a), y - 60, 8 * math.sin(a)), (x, y - 64, 0), (x - 8 * math.cos(a), y - 60, -8 * math.sin(a)), (x - 11 * math.cos(a), y - 47, -11 * math.sin(a))], 1, flat((84, 78, 88)))


# ── Fuelle y lámpara ──
def piezas():
    page = Image.new('RGBA', (192, 330))
    sc = Scene(120, 330, (60, FOOT), yaw=0, pitch=9, **LOOK)
    rubber = lambda p, n: rgb(70, 66, 78) * (.5 + .7 * np.abs(np.mod(p[:, 0], 9) / 4.5 - 1))[:, None]
    for i in range(6):
        x = -30 + i * 12
        sc.box((x - 5, x + 5), (0, 200), (-10, -2 + (i % 2) * 6), rubber)
    for x in (-42, 42):
        sc.box((x - 8, x + 8), (0, 210), (-8, 24), paint((108, 100, 106), 0, rust=.6, seed=4))
    sc.box((-52, 52), (0, 5), (-4, 40), paint((132, 128, 138), 0, rust=.5, seed=9))
    page.paste(sc.finish(90), (0, 0))
    sc = Scene(70, 80, (35, 4), yaw=0, pitch=-10, **LOOK)
    lampara(sc, 0, 0)
    page.paste(sc.finish(50), (120, 0))
    return page


# ── Costado exterior ──
def glass(seed):
    """Ventanilla encendida: respaldos a contraluz, techo claro y un reflejo en diagonal."""
    def mat(p, n):
        x, y = p[:, 0], p[:, 1]
        c = rgb(250, 204, 128) * (.74 + .3 * noise(x / 9, y / 16, seed) + .004 * (y - 90))[:, None]
        seat = (np.abs(np.mod(x + seed * 17, 40) - 20) < 11) & (y < 88 + 3 * np.sin(x))
        c = np.where(seat[:, None], rgb(70, 74, 62), c)
        c = np.where(((y > 116) & (y < 119))[:, None], rgb(150, 104, 58), c)
        return np.where((np.mod(x + y * .8 + seed * 31, 92) < 11)[:, None], c * .8 + 62, c)
    mat.glow = True
    return mat


def fachada():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **{**LOOK, 'warm': (1.04, .96, .9)})
    red, cream = paint((150, 50, 48), 75, rust=.42, seed=2), paint((206, 188, 148), 75, rust=.3, seed=9)
    doors = (300, 900)
    bays = [44, 134, 400, 498, 604, 702, 1000, 1092]
    gaps = [(x - DOOR, x + DOOR, 0, TALL) for x in doors]
    # Faldón rojo, franja crema de ventanillas y cornisa roja, abiertos en las puertas.
    for y0, y1, mat, extra in ((0, 62, red, []), (62, 128, cream, [(x, x + 66, 72, 118) for x in bays]), (128, 160, red, [])):
        wall_with_windows(sc, [(a, b, max(lo, y0), min(hi, y1)) for a, b, lo, hi in gaps + extra if hi > y0 and lo < y1], y0, y1, mat)
    for y, r in ((61, 2.4), (129, 2.4), (8, 1.8)):
        for a, b in ((0, doors[0] - DOOR - 9), (doors[0] + DOOR + 9, doors[1] - DOOR - 9), (doors[1] + DOOR + 9, W)):
            sc.tube((a, y, 3), (b, y, 3), r, flat(BRASS))
    skin = lambda p, n: rgb(98, 92, 106) * (.72 + .36 * grain(p[:, 0] / 40, p[:, 1] / 9, 4))[:, None] * np.where(np.mod(p[:, 0], 100) < 4, .62, 1)[:, None]
    sc.grid([[(x, 158 + 52 * math.sin(t), 8 - 70 * (1 - math.cos(t))) for t in np.linspace(0, 1.5, 6)] for x in np.linspace(0, W, 13)], skin)
    sc.box((0, W), (156, 163), (0, 13), flat((84, 40, 44)))
    for i, x in enumerate(bays):
        sc.quad((x, 72, -3), (x + 66, 72, -3), (x + 66, 118, -3), (x, 118, -3), glass(i))
        rounded(sc, x, x + 66, 72, 118, 7, 3, flat((164, 160, 170)))
        sc.line([(x + 33, 73, 1), (x + 33, 117, 1)], 1.4, flat((120, 112, 122)))
    for x in doors:
        side_door(sc, x, (128, 122, 134))
        sc.box((x - DOOR - 4, x + DOOR + 4), (-4, 2), (-2, 16), stripes((226, 176, 62), (44, 38, 46), 9))
    # Bogies y cajas de los bajos apenas asoman tras el borde del andén.
    for x in (12, W - 12):
        sc.box((x - 6, x + 6), (0, 156), (-4, 6), paint((96, 88, 98), 0, rust=.6, seed=4))
    for text, x, y, size in (('EXPRESO', 470, 32, 24), ('13', 598, 32, 24), ('CENTRAL · SIERRA', 80, 28, 13), ('COCHE 1', 1040, 28, 13)):
        art = letters(text, size, (246, 214, 138), None, 1)
        sc.quad((x, y - 10, .8), (x + art.width, y - 10, .8), (x + art.width, y - 10 + art.height, .8), (x, y - 10 + art.height, .8), picture(art, (x, y - 10 + art.height, .8), (1, 0, 0), (0, -1, 0), red))
    return sc.finish(220)


# ── Hojas de puerta ──
def puertas():
    page = Image.new('RGBA', (104, 126))
    for k, (tone, lit) in enumerate((((150, 50, 48), True), ((150, 148, 158), False))):
        sc = Scene(50, 126, (0, 125), yaw=0, pitch=4, **LOOK)
        skin = paint(tone, 0, rust=.3, seed=12 + k)
        wall_with_windows(sc, [(9, 41, 58, 106)], 0, TALL, skin, 0, 50)
        sc.box((0, 3), (0, TALL), (-1, 2), flat((58, 50, 60)))
        sc.box((47, 50), (0, TALL), (-1, 2), flat((58, 50, 60)))
        rounded(sc, 9, 41, 58, 106, 5, 2.4, flat((170, 166, 176)))
        if lit:
            sc.quad((9, 58, -2), (41, 58, -2), (41, 106, -2), (9, 106, -2), glass(5))
        sc.box((3, 47), (14, 24), (1, 2), stripes((226, 176, 62), (44, 38, 46), 8))
        sc.box((38, 42), (34, 50), (1, 4), flat(BRASS))
        page.paste(sc.finish(60), (k * 52, 0))
    return page


# ── Pared que cierra el tren ──
class Corredor(Scene):
    """Testero visto desde el pasillo: x sale de la pared, y sube y z viene hacia quien mira.

    La pared arranca en la esquina del fondo (x=150, pie en 305) y se agranda hasta salir por el
    borde de la pantalla, así los asientos y las sacas tienen su propio volumen en perspectiva.
    """
    FAR = 420

    def __init__(self, width):
        super().__init__(width, H, (0, 0), yaw=18, pitch=4, **{**LOOK, 'sun': (.5, .62, .6)})

    def project(self, p):
        p = np.asarray(p, float)
        s = self.FAR / (self.FAR - np.minimum(p[:, 2], 330))
        return np.column_stack([(244 + (p[:, 0] - 94) * s) * SS, (150.6 + (154.4 - p[:, 1]) * s) * SS, p[:, 2] + p[:, 0] * .02])

    def quad(self, a, b, c, d, mat, part=None, normals=None):
        """Las caras largas se trocean: la perspectiva solo es exacta en los vértices."""
        part = part or self.new()
        q = [np.array(k, float) for k in (a, b, c, d)]
        n = max(1, int(max(abs(q[0][2] - q[1][2]), abs(q[3][2] - q[2][2])) // 10))
        m = max(1, int(max(abs(q[0][2] - q[3][2]), abs(q[1][2] - q[2][2])) // 10))
        at = lambda u, v: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[3] * (1 - u) + q[2] * u) * v
        if n * m == 1:
            return super().quad(a, b, c, d, mat, part, normals)
        for i in range(n):
            for j in range(m):
                super().quad(at(i / n, j / m), at((i + 1) / n, j / m), at((i + 1) / n, (j + 1) / m), at(i / n, (j + 1) / m), mat, part, None)
        return part


def extremo():
    """Izquierda del primer coche y derecha del furgón."""
    wide, page = 210, Image.new('RGBA', (424, H))
    for k in range(2):
        sc = Corredor(wide)
        skin = paint((112, 118, 96), 0, rust=.2, seed=6, axis=2) if k == 0 else paint((112, 92, 88), 58, rust=.62, seed=14, axis=2)
        low = (lambda p, n: planks((132, 74, 50), 11, 0, 200, 4)(p[:, [2, 1, 0]], n)) if k == 0 else paint((92, 78, 80), 40, rust=.7, seed=5, axis=2)
        end = 300
        sc.box((-6, 0), (0, 250), (0, end), skin)
        sc.box((0, 4), (0, 56), (0, end), low)
        sc.box((0, 8), (56, 62), (0, end), flat((166, 162, 172)))
        sc.box((0, 7), (0, 8), (0, end), flat((52, 42, 46)))
        sc.box((0, 9), (0, 250), (0, 7), flat((84, 78, 86)))
        # Puerta de paso, cerrada: marco, hoja con ventanilla a oscuras, tirador y cartel.
        sc.box((0, 9), (0, 138), (22, 32), paint((150, 150, 162), 0, rust=.3, seed=3))
        sc.box((0, 9), (0, 138), (112, 122), paint((150, 150, 162), 0, rust=.3, seed=3))
        sc.box((0, 9), (128, 138), (22, 122), paint((150, 150, 162), 0, rust=.3, seed=4))
        sc.box((0, 4), (2, 128), (32, 112), paint((136, 44, 46) if k == 0 else (98, 88, 94), 0, rust=.4, seed=12, axis=2))
        dark = lambda p, n: rgb(40, 46, 74) * (.8 + .8 * (np.mod(p[:, 2] + p[:, 1] * .7, 46) < 9))[:, None]
        frame = lambda z0, z1, y0, y1, r, mat, x: sc.line([(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0), (x, y0, z0)], r, mat)
        sc.box((4, 4.6), (64, 116), (48, 96), dark)
        frame(48, 96, 64, 116, 3.4, flat((40, 36, 46)), 6)
        sc.box((4, 5), (16, 26), (34, 110), lambda p, n: stripes((226, 176, 62), (44, 38, 46), 8)(p[:, [2, 1, 0]], n))
        sc.box((5, 11), (44, 62), (36, 41), flat(BRASS))
        art = letters('CERRADO' if k == 0 else 'FIN DEL TREN', 13, (250, 226, 170), (120, 34, 36, 255), 4)
        if k:
            art = art.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        z1 = 72 + art.width / 2
        sc.quad((5, 144, z1), (5, 144, z1 - art.width), (5, 144 + art.height, z1 - art.width), (5, 144 + art.height, z1), picture(art, (5, 144 + art.height, z1), (0, 0, -1), (0, -1, 0)))
        if k == 0:
            # Ventana del testero y dos asientos que salen de la pared hacia el pasillo.
            sc.box((0, 1), (92, 150), (150, 262), dark)
            frame(150, 262, 90, 152, 5, flat((40, 36, 46)), 4)
            frame(155, 257, 95, 147, 2, flat((184, 184, 194)), 8)
            shell = paint((206, 190, 160), 0, rust=.12, seed=3)
            for i, z in enumerate((164, 216, 268)):
                hide = lambda p, n: rgb(166, 40, 44) * (.74 + .4 * grain(p[:, 2] / 7, p[:, 1] / 6 + p[:, 0] / 6, 12 + i))[:, None]
                sc.box((6, 17), (24, 88), (z - 23, z + 23), shell, taper=2.5)
                sc.box((17, 22), (36, 82), (z - 17, z + 17), hide, taper=2)
                sc.box((6, 58), (17, 25), (z - 23, z + 23), shell)
                sc.box((18, 55), (25, 32), (z - 18, z + 18), hide, taper=2)
                for d in (-1, 1):
                    sc.box((10, 44), (24, 45), tuple(sorted((z + d * 21, z + d * 24))), flat((112, 108, 120)))
                sc.box((20, 42), (0, 17), (z - 7, z + 7), flat((62, 58, 68)))
            sc.tube((70, 0, 138), (70, 250, 138), 3, flat((182, 186, 198)))
            sc.tube((70, 0, 138), (70, 3, 138), 6, flat((110, 108, 120)), sides=12)
        else:
            # Sacas apiladas contra la pared, un extintor y la barra de cierre.
            for i, (x, y, z, r) in enumerate(((26, 0, 156, 22), (30, 0, 200, 24), (28, 0, 248, 25), (24, 34, 178, 20), (26, 36, 226, 21))):
                rows = [[(x + rr * math.cos(a), y + h, z + rr * .9 * math.sin(a)) for a in np.linspace(0, math.tau, 15)] for h, rr in ((0, r * .86), (9, r), (22, r * .92), (32, r * .5), (36, r * .22), (42, r * .42))]
                sc.grid(rows, tarp_sack(i))
            sc.tube((14, 76, 136), (14, 104, 136), 7, paint((190, 44, 40), 0, rust=.1, seed=2), sides=14)
            sc.tube((14, 104, 136), (14, 111, 136), 3, flat(DARK), sides=10)
            sc.box((4, 12), (62, 68), (30, 114), flat(IRON))
        near = np.array(sc.finish(190)).astype(float)
        # Sombra hacia la esquina y hacia quien mira: el testero no compite con la pelea.
        near[..., :3] *= (.70 + .30 * np.sin(np.pi * np.clip(np.arange(wide) / 150, 0, 1)) ** .7)[None, :, None]
        near = quantize(near[..., :3], near[..., 3], 170)
        page.paste(near if k == 0 else near.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (k * 214, 0))
    return page


WORK = dict(pasajeros=pasajeros, restaurante=restaurante, carga=carga, correo=correo, piezas=piezas, fachada=fachada, puertas=puertas, extremo=extremo, lona=lona)


def run(name):
    save(WORK[name](), 'tren-' + name + '.webp')


if __name__ == '__main__':
    names = sys.argv[1:] or list(WORK)
    with Pool(min(5, len(names))) as pool:
        pool.map(run, names)
