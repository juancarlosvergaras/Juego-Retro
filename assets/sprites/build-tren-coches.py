"""Los cuatro coches del Expreso 13 vistos en corte, con las ventanas transparentes.

    python assets/sprites/build-tren-coches.py [pasajeros restaurante plataforma correo piezas]

  tren-pasajeros.webp, tren-restaurante.webp, tren-plataforma.webp, tren-correo.webp   1200×540 cada uno
  tren-piezas.webp   testero (180×330), fuelle entre coches (120×330) y lona (220×150)
El pie de la pared cae en y=305, como en las demás calles del combate; por debajo va el suelo.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, noise, grain, blend, rgb, picture  # noqa: E402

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
def floor(kind, width=W, lights=()):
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
    lip = np.minimum(x, width - 1 - x)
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


def suitcase(sc, x, y, w, h, z, tone, seed=1):
    sc.box((x, x + w), (y, y + h), (z, z + 16), paint(tone, 0, rust=.25, seed=seed))
    for k in (.24, .76):
        sc.box((x + w * k - 2, x + w * k + 2), (y - .4, y + h + .4), (z - .4, z + 17), flat((70, 48, 38)))
    sc.line([(x + w * .42, y + h, z + 8), (x + w * .42, y + h + 4, z + 8), (x + w * .58, y + h + 4, z + 8), (x + w * .58, y + h, z + 8)], 1.2, flat((60, 42, 36)))


# ── Coche de pasajeros ──
def pasajeros():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **LOOK)
    wood = planks((148, 84, 54), 11, 0, 200, 4)
    cream = paint((206, 190, 152), 150, rust=.18, seed=6)
    bays = [92 + i * 146 for i in range(7)]
    holes = [(x, x + 104, 76, 148) for x in bays]
    wall_with_windows(sc, holes, 60, 186, cream)
    sc.box((0, W), (0, 58), (-2, 4), wood)
    sc.box((0, W), (56, 63), (-2, 9), flat(BRASS))
    sc.box((0, W), (0, 8), (-2, 8), flat((58, 38, 36)))
    ceiling(sc, (192, 178, 146))
    for i, x in enumerate(bays):
        rounded(sc, x, x + 104, 76, 148, 11, 3.6, flat((168, 168, 178)))
        sc.box((x - 5, x + 109), (69, 75), (0, 12), flat(BRASS))
        sc.line([(x + 52, 77, 3), (x + 52, 147, 3)], 1.5, flat((126, 124, 134)))
        # Cortinillas a distinta altura.
        low = (20, 0, 34, 12, 0, 26, 8)[i]
        if low:
            sc.quad((x + 5, 146 - low, 5), (x + 99, 146 - low, 5), (x + 99, 146, 5), (x + 5, 146, 5), planks((96, 120, 92), 6, 1, 300, 3 + i))
            sc.tube((x + 4, 146 - low, 6), (x + 100, 146 - low, 6), 1.8, flat(BRASS))
            sc.line([(x + 52, 145 - low, 7), (x + 52, 138 - low, 7)], 1, flat((230, 214, 176)))
    # Portaequipajes de latón con maletas.
    for z in (10, 26):
        sc.tube((30, 160, z), (W - 30, 160, z), 1.8, flat(BRASS))
    for x in range(40, W, 73):
        sc.line([(x, 170, 2), (x, 159, 28), (x, 166, 30)], 1.7, flat(BRASS))
    for i, (x, w, h, tone) in enumerate(((66, 44, 20, (142, 88, 52)), (118, 34, 15, (76, 96, 112)), (250, 52, 22, (120, 60, 54)), (398, 40, 17, (156, 128, 78)), (444, 38, 24, (84, 72, 96)), (610, 46, 19, (92, 112, 84)),
                                         (664, 36, 14, (150, 92, 56)), (812, 54, 23, (72, 82, 108)), (985, 42, 18, (160, 118, 66)), (1034, 36, 22, (126, 58, 58)))):
        suitcase(sc, x, 162, w, h, 9, tone, i + 2)
    # Asientos de cuero enfrentados, de perfil contra la ventana.
    leather = lambda p, n: rgb(62, 98, 84) * (.78 + .34 * grain(p[:, 0] / 7, p[:, 1] / 7, 12))[:, None] * np.where((np.mod(p[:, 1] - 26, 12) < 1.2) & (p[:, 1] > 27), .66, 1)[:, None]
    for i in range(8):
        base = 38 + i * 146
        for d in (-1, 1):
            x = base + d * 24
            sc.box(tuple(sorted((x, x + d * 34))), (17, 27), (4, 44), leather)
            sc.box(tuple(sorted((x + d * 2, x + d * 30))), (0, 17), (8, 40), flat((70, 66, 76)))
            sc.box(tuple(sorted((x - d * 9, x + d * 2))), (17, 66), (4, 44), leather, taper=2)
            sc.box(tuple(sorted((x - d * 9, x + d * 1))), (62, 68), (3, 45), flat((222, 208, 178)))
            sc.tube((x + d * 4, 38, 45), (x + d * 28, 38, 45), 2.4, flat(BRASS))
    for x in (146, 438, 730, 1022):
        lamp(sc, x)
    # Freno de alarma y rótulos.
    sc.box((566, 584), (152, 166), (0, 5), flat((196, 46, 40)))
    sc.line([(575, 152, 6), (575, 140, 6)], 1.6, flat((230, 220, 200)))
    for text, x, y, size, ink, back in (('NO ASOMARSE', 209, 66, 0, 0, 0), ('COCHE 1', 26, 150, 0, 0, 0)):
        art = letters(text, 11, (250, 238, 206), (52, 44, 52, 255), 3)
        sc.quad((x, y - 14, 1.5), (x + art.width, y - 14, 1.5), (x + art.width, y, 1.5), (x, y, 1.5), picture(art, (x, y, 1.5), (1, 0, 0), (0, -14 / art.height, 0)))
    doorway(sc, 10, 1, wood)
    doorway(sc, W - 10, -1, wood)
    ground = floor('lino', lights=[(x + 52, 60, (1.0, .9, .72), .35) for x in bays])
    return compose(sc, ground)


# ── Coche restaurante ──
def restaurante():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **LOOK)
    teal = paint((58, 104, 110), 60, rust=.12, seed=8, rivets=False)
    wood = planks((134, 72, 48), 60, 0, 300, 7)
    # La barra queda en el centro; a los lados, ventanales con cortina.
    bays = [44, 196, 812, 964]
    holes = [(x, x + 128, 66, 156) for x in bays]
    wall_with_windows(sc, holes, 46, 186, teal)
    sc.box((0, W), (0, 46), (-2, 5), wood)
    sc.box((0, W), (44, 50), (-2, 9), flat(BRASS))
    sc.box((0, W), (164, 170), (-2, 8), flat(BRASS))
    ceiling(sc, (212, 196, 164), 150)
    velvet = lambda seed: (lambda p, n: rgb(156, 38, 46) * (.62 + .5 * np.abs(np.mod(p[:, 0] + 4 * np.sin(p[:, 1] / 17 + seed), 11) / 5.5 - 1))[:, None])
    for i, x in enumerate(bays):
        rounded(sc, x, x + 128, 66, 156, 8, 3.8, flat(BRASS))
        sc.line([(x + 64, 67, 3), (x + 64, 155, 3)], 1.8, flat(BRASS))
        for d, e in ((1, x - 6), (-1, x + 134)):
            # Cortina recogida: ancha arriba, ceñida a media altura.
            rows = [[(e + d * (4 + w * u), y, 8 + 3 * math.sin(u * 9)) for u in np.linspace(0, 1, 7)] for y, w in ((160, 44), (140, 36), (118, 25), (100, 13), (92, 15), (72, 19), (54, 21))]
            sc.grid(rows, velvet(i))
            sc.tube((e + d * 2, 100, 12), (e + d * 19, 100, 13), 2.6, flat(BRASS))
        sc.tube((x - 10, 162, 9), (x + 138, 162, 9), 2.4, flat(BRASS))
    # Barra con espejo, estanterías y botellas.
    sc.quad((388, 58, 1), (772, 58, 1), (772, 158, 1), (388, 158, 1), lambda p, n: blend(rgb(66, 58, 66) * np.ones((len(p), 1)), rgb(214, 168, 112), .5 * np.exp(-((np.mod(p[:, 0], 128) - 64) / 34) ** 2 - ((p[:, 1] - 146) / 40) ** 2)) * np.where(np.mod(p[:, 0] + p[:, 1] * .8, 88) < 9, 1.35, 1)[:, None])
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
    for x in (108, 260, 452, 580, 708, 876, 1028, 1150):
        lamp(sc, x, 202, (255, 214, 142))
    for x in (182, 342, 798, 950, 1108):
        sc.box((x - 3, x + 3), (112, 128), (0, 8), flat(BRASS))
        sc.tube((x, 126, 12), (x, 142, 12), 5, glow((255, 222, 150)), 8, sides=12)
    doorway(sc, 10, 1, wood)
    doorway(sc, W - 10, -1, wood)
    ground = floor('carpet', lights=[(x + 64, 74, (1.0, .84, .62), .4) for x in bays] + [(580, 190, (1.0, .82, .56), .34)])
    return compose(sc, ground)


# ── Vagón plataforma ──
def plataforma():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=15, **{**LOOK, 'warm': (1.1, .94, .84)})
    iron, wood = paint((120, 96, 88), 60, rust=.9, seed=3), planks((150, 112, 78), 9, 1, 130, 5)
    # Teleros de madera y cadenas: solo a media altura, para que se vea el paisaje.
    for x in range(20, W, 116):
        sc.box((x - 5, x + 5), (0, 62), (-6, 4), iron)
        sc.box((x - 7, x + 7), (0, 9), (-7, 7), flat(DARK))
        if x + 116 < W:
            sc.line([(x + 5, 54 - 9 * 4 * t * (1 - t), 0) for t in (0,)] + [(x + 116 * t, 54 - 36 * t * (1 - t), 1) for t in np.linspace(.04, .96, 9)], 1.8, flat((96, 92, 104)))
    for y in (8, 21):
        sc.box((20, W - 20), (y, y + 10), (-5, 0), wood)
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
    ground = floor('boards')
    return compose(sc, ground)


# ── Furgón de correo ──
def correo():
    sc = Scene(W, 330, (0, FOOT), yaw=0, pitch=9, **{**LOOK, 'warm': (1.08, .9, .74)})
    steel = paint((112, 92, 88), 58, rust=.62, seed=14)
    bays = [58, 262, 648, 1034]
    holes = [(x, x + 92, 112, 154) for x in bays]
    wall_with_windows(sc, holes, 0, 190, steel)
    ceiling(sc, (120, 104, 100), 58)
    for x in (0, 156, 250, 364, 622, 752, 1012, 1140, W):
        sc.box((x - 5, x + 5), (0, 196), (-2, 10), paint((92, 78, 80), 0, rust=.7, seed=5))
    for x in bays:
        rounded(sc, x, x + 92, 112, 154, 5, 3.2, flat((140, 128, 126)))
        for k in range(1, 6):
            sc.tube((x + k * 15.3, 112, 5), (x + k * 15.3, 154, 5), 1.7, flat((82, 76, 88)))
    # Casilleros de clasificación llenos de sobres.
    paper = ((232, 220, 190), (206, 186, 146), (214, 196, 170), (176, 196, 206), (222, 176, 150))
    for x0, cols in ((168, 5), (378, 13), (766, 13)):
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
    for i, (x, r, z) in enumerate(((66, 20, 22), (104, 17, 30), (308, 19, 20), (338, 16, 32), (690, 21, 22), (726, 17, 30), (1052, 20, 24), (1088, 18, 18), (1122, 20, 30))):
        rows = [[(x + rr * math.cos(a), y, z + rr * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 15)] for y, rr in ((0, r * .86), (9, r), (22, r * .92), (32, r * .5), (36, r * .22), (42, r * .42))]
        sc.grid(rows, tarp_sack(i))
    for x in (216, 496, 612, 890, 988):
        sc.tube((x, 206, 26), (x, 196, 26), 3, flat(DARK), 11, sides=12)
        sc.ball((x, 192, 26), 5.5, glow((255, 206, 128)))
    art = letters('CORREO · SACAS SIN DESTINO', 12, (244, 226, 186), (60, 40, 42, 255), 4)
    sc.quad((398, 172, 12), (398 + art.width, 172, 12), (398 + art.width, 188, 12), (398, 188, 12), picture(art, (398, 188, 12), (1, 0, 0), (0, -16 / art.height, 0)))
    ground = floor('plate', lights=[(x, 90, (1.0, .8, .54), .3) for x in (216, 496, 612, 890)])
    return compose(sc, ground)


def tarp_sack(seed):
    return lambda p, n: rgb(178, 156, 116) * (.66 + .5 * grain(p[:, 0] / 6, p[:, 1] / 8, 40 + seed))[:, None] * np.where(np.abs(p[:, 1] - 16) < 2.2, .62, 1)[:, None]


# ── Testero, fuelle y lona ──
def piezas():
    page = Image.new('RGBA', (520, 330))
    sc = Scene(180, 330, (90, FOOT), yaw=24, pitch=9, **LOOK)
    red = paint((146, 48, 48), 40, rust=.5, seed=2)
    # Testero abierto: marco grueso, techo curvo, farolillos rojos y placa.
    for x in (-58, 42):
        sc.box((x, x + 16), (0, 176), (-24, 20), red)
    sc.grid([[(-62 + 124 * u, 176 + 34 * math.sin(math.pi * (.12 + .76 * u)), z) for u in np.linspace(0, 1, 11)] for z in (-30, 26)], paint((92, 88, 100), 30, rust=.5, seed=6))
    sc.box((-58, 58), (168, 184), (-24, 20), red)
    for x in (-50, 50):
        sc.tube((x, 150, 22), (x, 150, 32), 8, flat(DARK), sides=12)
        sc.ball((x, 150, 33), 6.5, glow((255, 84, 62)))
    art = letters('13', 26, (250, 214, 132), None, 1)
    sc.quad((-18, 172, 22), (18, 172, 22), (18, 198, 22), (-18, 198, 22), picture(art, (-14, 198, 22), (1, 0, 0), (0, -1, 0), flat((52, 40, 48))))
    page.paste(sc.finish(120), (0, 0))
    sc = Scene(120, 330, (60, FOOT), yaw=0, pitch=9, **LOOK)
    rubber = lambda p, n: rgb(70, 66, 78) * (.5 + .7 * np.abs(np.mod(p[:, 0], 9) / 4.5 - 1))[:, None]
    for i in range(6):
        x = -30 + i * 12
        sc.box((x - 5, x + 5), (0, 200), (-10, -2 + (i % 2) * 6), rubber)
    for x in (-42, 42):
        sc.box((x - 8, x + 8), (0, 210), (-8, 24), paint((108, 100, 106), 0, rust=.6, seed=4))
    sc.box((-52, 52), (0, 5), (-4, 40), paint((132, 128, 138), 0, rust=.5, seed=9))
    page.paste(sc.finish(90), (180, 0))
    sc = Scene(220, 150, (110, 140), yaw=10, pitch=16, **LOOK)
    canvas = lambda p, n: rgb(104, 116, 86) * (.62 + .55 * grain(p[:, 0] / 13 + p[:, 1] / 10, p[:, 1] / 15 + p[:, 2] / 9, 7))[:, None]
    rows = [[(r * math.cos(a) * (1.5 if r > 20 else 1.2), y + 4 * math.sin(a * 5) * (y < 50), r * .62 * math.sin(a)) for a in np.linspace(0, math.tau, 25)] for r, y in ((60, 0), (56, 26), (47, 56), (35, 82), (16, 97), (1, 101))]
    sc.grid(rows, canvas)
    page.paste(sc.finish(60), (300, 0))
    # Hoja corredera del testero, con ventanilla.
    sc = Scene(100, 200, (50, 186), yaw=0, pitch=6, **LOOK)
    sc.box((-44, 44), (0, 168), (-3, 3), paint((132, 44, 46), 30, rust=.4, seed=12))
    sc.box((-40, 40), (92, 150), (3, 4), flat(DARK))
    sc.box((-34, 34), (97, 145), (4, 4.6), glow((255, 214, 140)))
    for x in (-1.6, 0):
        sc.box((x, x + 1.6), (97, 145), (4.6, 5.4), flat(DARK))
    sc.box((-44, 44), (24, 34), (3, 4), stripes((226, 176, 62), (44, 38, 46), 9))
    sc.box((28, 34), (64, 82), (3, 7), flat(BRASS))
    out = Image.new('RGBA', (620, 330))
    out.paste(page, (0, 0))
    out.paste(sc.finish(60), (520, 0))
    return out


WORK = dict(pasajeros=pasajeros, restaurante=restaurante, plataforma=plataforma, correo=correo, piezas=piezas)


def run(name):
    save(WORK[name](), 'tren-' + name + '.webp')


if __name__ == '__main__':
    names = sys.argv[1:] or list(WORK)
    with Pool(min(5, len(names))) as pool:
        pool.map(run, names)
