"""Utilería de las escenas de historia: todo lo que antes eran rectángulos dibujados por código.

    python assets/sprites/build-utileria-historia.py

Escribe `utileria-historia.webp` (papeles, libros, vitrina, consola, teléfono, palancas, luna…),
`mesa-historia.webp` (tablero de madera visto desde arriba), `planeta-orbita.webp` y `story-props.js`,
que lleva el rectángulo de cada pieza. Un píxel de estas hojas son dos unidades del escenario.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, noise, grain, _hash  # noqa: E402

HERE = Path(__file__).parent
ROOT = HERE.parents[1]


def mesh(w, h):
    return np.mgrid[0:h, 0:w].astype(float)


def image(rgb, alpha=None):
    a = np.full(rgb.shape[:2], 255.) if alpha is None else alpha
    return Image.fromarray(np.clip(np.dstack([rgb, a]), 0, 255).astype(np.uint8), 'RGBA')


def short(im, colors):
    a = im.getchannel('A')
    im = im.convert('RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    im.putalpha(a)
    return im


# ── Papel ──
def sheet(w, h, base=(226, 208, 168), seed=1, folds=(), torn=1.6, stain=.5, corner=True, wear=1.):
    """Hoja gastada: fibra, dobleces con su luz, manchas, canto roído, esquina levantada y sombra."""
    pad = 7
    yy, xx = mesh(w + pad * 2, h + pad * 2)
    x, y = xx - pad, yy - pad
    edge = lambda u, s: torn * (noise(u / 3.1, u * 0 + s, seed + s) - .3) + torn * .8 * (noise(u / 17, u * 0 + s, seed + 5 + s) - .4)
    inside = (x > edge(y, 1)) & (x < w - 1 - edge(y, 2)) & (y > edge(x, 3)) & (y < h - 1 - edge(x, 4))
    if corner:
        inside &= ~((w - x) + (h - y) < 15)
    base = np.array(base, float)
    k = .93 + .12 * grain(x / 26, y / 22, seed) + .07 * (noise(x / 1.4, y / 1.1, seed + 2) - .5) + .05 * (noise(x / 9, y / .9, seed + 3) - .5)
    # Arrugas: valle oscuro con cresta clara al lado.
    for a, b, c, deep in folds:
        d = (x * a + y * b - c) / math.hypot(a, b) + 1.3 * (noise(x / 15, y / 15, seed + int(c) % 50) - .5)
        k += np.where((d > -1) & (d <= 0), -.2 * deep, 0) + np.where((d > 0) & (d <= 1.2), .13 * deep, 0) + .05 * deep * np.exp(-np.abs(d) / 9) * np.sign(d)
    c = base * k[..., None]
    # Cerco de café y humedad en los bordes.
    border = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y))
    c = c * (1 - .26 * wear * np.clip(1 - border / 11 - .5 * (noise(x / 8, y / 8, seed + 8) - .4), 0, 1))[..., None]
    if stain:
        cx, cy, r = w * (.2 + .6 * _hash(np.array(seed), np.array(3), 1)), h * .78, min(w, h) * .15
        d = np.hypot(x - cx, (y - cy) * 1.05) + 2 * (noise(x / 6, y / 6, seed + 11) - .5)
        c = np.where((np.abs(d - r) < 1.1)[..., None], c * (1 - .28 * stain) , np.where((d < r)[..., None], c * (1 - .08 * stain), c))
    spot = noise(x / 2.3, y / 2.3, seed + 17)
    c = np.where((spot > .94)[..., None], c * .82, c)
    # Canto iluminado arriba y a la izquierda; sombra en los otros dos.
    for dy, dx, gain in ((1, 0, 1.14), (0, 1, 1.09), (-1, 0, .68), (0, -1, .74)):
        rim = inside & ~np.roll(inside, (dy, dx), (0, 1))
        c[rim] = c[rim] * gain
    if corner:
        flap = ((w - x) + (h - y) < 26) & ((w - x) + (h - y) >= 15) & (w - x > 1) & (h - y > 1)
        s = (w - x) + (h - y) - 15
        c = np.where(flap[..., None], base * (1.1 - .035 * s)[..., None], c)
        c = np.where((((w - x) + (h - y) >= 26) & ((w - x) + (h - y) < 29) & inside)[..., None], c * .74, c)
    alpha = np.where(inside, 255., 0)
    shadow = np.roll(inside, (4, 3), (0, 1)) & ~inside
    alpha = np.where(shadow, 120., alpha)
    c = np.where(shadow[..., None], np.array((8, 6, 12.)), c)
    return image(c, alpha)


def tape(im, at, size=(34, 11), angle=-8):
    yy, xx = mesh(*size)
    t = Image.new('RGBA', size)
    c = np.array((206, 190, 128.)) * (.9 + .2 * noise(xx / 2, yy / 5, 4))[..., None]
    c[:, ::4] *= .92
    t = image(c, np.full((size[1], size[0]), 215.)).rotate(angle, expand=True)
    im.alpha_composite(t, at)
    return im


def clip(im, cx, top):
    """Pinza de acero que sujeta la hoja."""
    s = Scene(56, 30, (28, 17), yaw=0, pitch=24)
    steel = paint((150, 156, 168), 0, False, .25, 5)
    s.box((-22, 22), (-7, 4), (0, 6), steel)
    s.box((-9, 9), (4, 10), (0, 5), steel)
    s.tube((-15, -1, 6), (-15, -1, 8), 1.7, flat((70, 74, 84)))
    s.tube((15, -1, 6), (15, -1, 8), 1.7, flat((70, 74, 84)))
    im.alpha_composite(s.finish(24), (cx - 28, top))
    return im


def hoja():
    im = sheet(172, 188, seed=3, folds=((0, 1, 62, 1), (0, 1, 126, .9), (1, .16, 96, .5), (-.7, 1, 40, .35)))
    return clip(im, 93, 0)


def acta():
    im = sheet(212, 186, seed=27, folds=((0, 1, 62, .8), (0, 1, 124, .8), (1, .05, 106, .9)))
    return clip(im, 113, 0)


def carta():
    return sheet(118, 158, seed=9, folds=((0, 1, 54, .9), (0, 1, 107, .9), (1, -.3, 30, .5)), stain=0)


def ficha():
    im = sheet(62, 86, (214, 196, 156), seed=15, folds=((.4, 1, 60, .4),), torn=.8, stain=0, corner=False)
    d = ImageDraw.Draw(im)
    d.rectangle((9, 10, 66, 15), fill=(134, 40, 40, 255))
    d.line((9, 10, 66, 10), fill=(182, 66, 58, 255))
    d.rectangle((17, 19, 52, 54), fill=(58, 46, 40, 255))
    for i, w in enumerate((36, 28, 32)):
        for x in range(w):
            if (x * 7 + i * 3) % 9 < 7:
                d.point((16 + x, 62 + i * 6), fill=(112, 94, 70, 255))
                d.point((16 + x, 63 + i * 6), fill=(140, 120, 90, 255))
    return im


def carton(w, h, seed, base=(206, 160, 88)):
    return sheet(w, h, base, seed, folds=((1, .1, w * .33, .3), (.05, 1, h * .6, .35)), torn=1.1, stain=.35, wear=1.3)


def plano():
    """Plano del núcleo: papel azul con la sección de la fortaleza trazada a regla."""
    w, h = 236, 180
    im = sheet(w, h, (38, 78, 122), seed=21, folds=((1, 0, 78, 1.1), (1, 0, 157, 1.1), (0, 1, 60, .9), (0, 1, 120, .9)), torn=1.4, stain=.4)
    a = np.array(im)
    d = ImageDraw.Draw(im)
    X = lambda x, y: (x + 7, y + 7)
    grid, soft, line = (70, 116, 160, 255), (120, 170, 206, 255), (212, 236, 250, 255)
    for x in range(12, w - 4, 12):
        for y in range(6, h - 6, 2):
            d.point(X(x, y), fill=grid)
    for y in range(12, h - 4, 12):
        for x in range(6, w - 6, 2):
            d.point(X(x, y), fill=grid)
    d.rectangle((*X(6, 6), *X(w - 8, h - 8)), outline=soft)
    cx, cy = 114, 98
    hull = [(20, 107), (60, 91), (88, 61), (101, 35), (114, 22), (127, 35), (140, 61), (168, 91), (208, 107), (165, 119), (114, 152), (63, 119)]
    d.line([X(*p) for p in hull + hull[:1]], fill=line, width=1)
    d.line([X(x + (2 if x < cx else -2 if x > cx else 0), y + (3 if y < 100 else -3)) for x, y in hull + hull[:1]], fill=soft, width=1)
    for x, y0, y1 in ((60, 92, 118), (76, 76, 128), (152, 76, 128), (168, 92, 118)):
        d.line((*X(x, y0), *X(x, y1)), fill=soft)
    for i in range(6):
        d.line((*X(24 + i * 6, 107), *X(30 + i * 6, 101 - i * 1.6)), fill=soft)
        d.line((*X(204 - i * 6, 107), *X(198 - i * 6, 101 - i * 1.6)), fill=soft)
    for r, col in ((46, line), (42, soft), (30, line)):
        d.ellipse((*X(cx - r, cy - r), *X(cx + r, cy + r)), outline=col)
    for i in range(24):
        q = i * math.tau / 24
        d.line((*X(cx + math.cos(q) * 31, cy + math.sin(q) * 31), *X(cx + math.cos(q) * (41 if i % 2 else 36), cy + math.sin(q) * (41 if i % 2 else 36))), fill=soft)
    # El asiento del piloto, con su apoyacabezas, brazos y correas.
    d.rectangle((*X(cx - 6, cy - 27), *X(cx + 5, cy - 20)), outline=line)
    d.polygon([X(cx - 10, cy - 19), X(cx + 8, cy - 19), X(cx + 11, cy + 6), X(cx - 13, cy + 6)], outline=line)
    d.rectangle((*X(cx - 16, cy + 6), *X(cx + 13, cy + 13)), outline=line)
    d.rectangle((*X(cx - 20, cy - 4), *X(cx - 14, cy + 8)), outline=line)
    d.rectangle((*X(cx + 12, cy - 4), *X(cx + 18, cy + 8)), outline=line)
    d.rectangle((*X(cx - 4, cy + 13), *X(cx + 1, cy + 21)), outline=line)
    d.line((*X(cx - 13, cy + 22), *X(cx + 10, cy + 22)), fill=line)
    for q in (0, 1):
        d.line((*X(cx - 8 + q, cy - 18), *X(cx + 8 + q, cy + 5)), fill=(240, 176, 92, 255))
        d.line((*X(cx + 6 + q, cy - 18), *X(cx - 10 + q, cy + 5)), fill=(240, 176, 92, 255))
    # Cotas y cajetín.
    d.line((*X(20, 166), *X(208, 166)), fill=soft)
    for x in (20, 114, 208):
        d.line((*X(x, 163), *X(x, 169)), fill=soft)
    d.rectangle((*X(178, 148), *X(226, 160)), outline=soft)
    for i in range(3):
        d.line((*X(181, 151 + i * 3), *X(196 + i * 9, 151 + i * 3)), fill=soft)
    # Los trazos se desgastan donde el papel está doblado.
    b = np.array(im).astype(float)
    yy, xx = mesh(im.width, im.height)
    worn = noise(xx / 2.2, yy / 2.2, 77) > .8
    b[worn, :3] = b[worn, :3] * .55 + a[worn, :3] * .45
    im = Image.fromarray(b.astype(np.uint8), 'RGBA')
    tape(im, (4, 0), angle=38)
    return tape(im, (206, 2), angle=-40)


def libro(torn=False):
    """Libro de cuentas abierto: tapa de cuero, canto de hojas y dos páginas combadas hacia el lomo."""
    w, h = 344, 184
    yy, xx = mesh(w, h)
    cover = np.array((86, 44, 34.)) * (.74 + .5 * grain(xx / 5, yy / 5, 31))[..., None]
    pore = noise(xx / 1.6, yy / 1.6, 33)
    cover = np.where((pore > .8)[..., None], cover * .7, cover)
    alpha = np.zeros((h, w))
    alpha[2:h - 6, 2:w - 6] = 255
    for cx, cy in ((2, 2), (w - 7, 2), (2, h - 7), (w - 7, h - 7)):
        alpha[cy, cx] = 0
    cover[2:4] = cover[2:4] * 1.6
    cover[h - 10:h - 6] *= .5
    # Cantoneras de latón.
    for sx in (0, 1):
        for sy in (0, 1):
            d = (xx if not sx else w - 8 - xx) + (yy if not sy else h - 8 - yy)
            brass = (d < 22) & (alpha > 0)
            cover = np.where(brass[..., None], np.array((176, 130, 58.)) * (.7 + .5 * noise(xx / 3, yy / 3, 5) + .25 * (d < 6))[..., None], cover)
            cover = np.where(((d >= 21) & (d < 22) & (alpha > 0))[..., None], np.array((66, 40, 18.)), cover)
    page = np.zeros((h, w), bool)
    page[9:h - 14, 10:w - 14] = True
    mid = (w - 4) / 2
    u = np.abs(xx - mid) / (mid - 10)
    # Canto con las hojas apiladas.
    c = cover.copy()
    stack = np.zeros_like(page)
    stack[11:h - 10, 12:w - 11] = True
    c = np.where(stack[..., None], np.array((172, 152, 112.)) * (.72 + .3 * ((yy + xx) % 2))[..., None], c)
    k = .95 + .1 * grain(xx / 24, yy / 20, 41) + .06 * (noise(xx / 1.4, yy / 1.2, 43) - .5)
    k += -.5 * np.exp(-u * 17) + .1 * np.exp(-((u - .28) / .13) ** 2) - .12 * np.clip(u - .82, 0, 1) * 5
    k -= .1 * np.clip((yy - h * .72) / (h * .3), 0, 1)
    paper = np.array((228, 212, 174.)) * k[..., None]
    rule = page & ((yy - 26) % 13 == 0) & (yy > 24) & (u > .08) & (u < .93)
    paper = np.where((rule & ((xx * 3 + yy) % 11 < 9))[..., None], paper * np.array((.72, .76, .84)), paper)
    paper = np.where((page & (np.abs(u - .8) * (mid - 10) < .6) & (xx < mid))[..., None], paper * np.array((1., .7, .66)), paper)
    spot = noise(xx / 2.6, yy / 2.6, 47)
    paper = np.where((spot > .93)[..., None], paper * .84, paper)
    c = np.where(page[..., None], paper, c)
    if torn:
        # Falta una hoja: asoma su tira rota junto al lomo y debajo queda sombra.
        edge = mid + 13 + 9 * noise(yy / 4, yy * 0 + 2, 51) + 4 * noise(yy / 1.5, yy * 0 + 6, 52)
        dark = page & (xx > mid + 1) & (xx < edge + 6)
        c = np.where(dark[..., None], c * .52, c)
        tira = page & (xx > mid + 1) & (xx < edge)
        c = np.where(tira[..., None], np.array((240, 228, 196.)) * (.82 + .2 * noise(xx / 2, yy / 5, 54) - .3 * np.exp(-(xx - mid) / 4))[..., None], c)
        c = np.where((tira & (xx > edge - 1.5))[..., None], np.array((255, 250, 232.)), c)
    # Punto de lectura rojo.
    ribbon = (np.abs(xx - mid - 22 - 3 * np.sin(yy / 19)) < 2.2) & (yy < h - 2) & (yy > 9)
    if not torn:
        c = np.where(ribbon[..., None], np.array((150, 34, 34.)) * (.8 + .3 * noise(xx, yy / 6, 3))[..., None], c)
        alpha = np.where(ribbon & (yy < h - 1), 255, alpha)
    pad = Image.new('RGBA', (w + 8, h + 10))
    shade = Image.new('RGBA', (w, h), (6, 4, 8, 0))
    shade.putalpha(Image.fromarray((alpha * .5).astype(np.uint8)))
    pad.alpha_composite(shade, (6, 8))
    pad.alpha_composite(image(c, alpha), (0, 0))
    return pad


# ── Rótulos de caja ──
def etiquetas():
    """Cartón de la caja 13, entero y en sus dos mitades rasgadas."""
    full = carton(132, 68, 61, (222, 200, 150))
    d = ImageDraw.Draw(full)
    d.ellipse((14, 14, 23, 23), fill=(70, 46, 26, 255))
    d.ellipse((16, 16, 21, 21), fill=(20, 12, 10, 255))
    w, h = full.size
    a = np.array(full)
    yy, xx = mesh(w, h)
    cut = w / 2 + 4 * (np.abs((yy / 6) % 2 - 1) * 2 - 1) + 2 * (noise(yy / 2, yy * 0, 8) - .5)
    out = []
    for side in (-1, 1):
        b = a.copy()
        keep = xx < cut if side < 0 else xx >= cut
        b[~keep] = 0
        rim = keep & (np.abs(xx - cut) < 1.6) & (b[..., 3] == 255)
        b[rim, :3] = (246, 236, 206)
        out.append(Image.fromarray(b, 'RGBA'))
    return out


def chapa09():
    im = carton(58, 32, 71, (222, 196, 140))
    d = ImageDraw.Draw(im)
    d.ellipse((57, 19, 63, 25), fill=(66, 44, 24, 255))
    for x0, rows in ((18, '1111 1001 1001 1001 1001 1001 1111'), (32, '1111 1001 1001 1111 0001 0001 1111')):
        for r, row in enumerate(rows.split()):
            for q, on in enumerate(row):
                if on == '1':
                    d.rectangle((x0 + q * 3, 12 + r * 3, x0 + q * 3 + 2, 14 + r * 3), fill=(74, 48, 26, 255))
    return im


# ── Objetos con volumen ──
def vitrina(i):
    """La vitrina del lote 09: zócalo de mármol, montantes de latón y un hueco con forma de persona."""
    s = Scene(150, 196, (72, 186), yaw=20, pitch=9, scale=1, sun=(-.5, .66, .56), warm=(1.14, 1.02, .84), cool=(.34, .36, .5), rim=(1., .7, .4))
    brass, dark = paint((190, 142, 64), 0, False, .22, 7), paint((70, 62, 78), 26, True, .2, 9)
    marble = lambda p, n: np.array((86, 78, 98.)) * (.76 + .36 * grain(p[:, 0] / 6 + p[:, 2] / 6, p[:, 1] / 5, 9))[:, None] + 46 * (np.abs(noise(p[:, 0] / 13 + p[:, 2] / 9, p[:, 1] / 8, 12) - .5) < .03)[:, None]
    s.box((-54, 54), (0, 9), (-26, 26), marble)
    s.box((-50, 50), (9, 30), (-22, 22), dark)
    s.box((-54, 54), (30, 36), (-26, 26), brass)
    # Fondo tapizado, con la silueta hundida de quien falta.
    velvet = lambda p, n: np.array((66, 34, 70.)) * (.7 + .5 * grain(p[:, 0] / 5, p[:, 1] / 7, 21))[:, None] * (.7 + .5 * np.clip((p[:, 1] - 36) / 120, 0, 1))[:, None]
    s.box((-46, 46), (36, 160), (-22, -19), velvet)
    s.box((-46, 46), (36, 38), (-22, 22), flat((54, 40, 58)))
    beat = (1, .92, 1, .55, 1, .96)[i]
    # Foco del techo y charco de luz en la base.
    s.tube((0, 160, 0), (0, 153, 0), 9, brass, r2=12)
    s.tube((0, 153.4, 0), (0, 152, 0), 10, glow((255 * beat, 232 * beat, 176 * beat)))
    for x in (-48, 48):
        for z in (-20, 21):
            s.tube((x, 36, z), (x, 160, z), 2.6, brass)
            s.ball((x, 37, z), 3.6, brass)
            s.ball((x, 159, z), 3.6, brass)
    s.box((-54, 54), (160, 167), (-26, 26), brass)
    s.box((-46, 46), (167, 173), (-19, 19), dark, taper=4)
    s.box((-18, 18), (173, 180), (-3, 3), brass)
    # Placa del zócalo.
    s.box((-32, 32), (12, 27), (22, 24), brass)
    page = s.finish(110)
    a = np.array(page).astype(float)
    yy, xx = mesh(*page.size)
    # Luz del foco dentro de la vitrina y hueco recortado en el tapizado.
    fig = Image.open(HERE / 'soldado-v2.png').convert('RGBA').crop((62, 29, 145, 174))
    fig = fig.resize((58, 101), Image.Resampling.LANCZOS)
    mask = np.zeros(yy.shape, bool)
    fx, fy = 44, 46
    m = np.array(fig)[..., 3] > 120
    mask[fy:fy + 101, fx:fx + 58] = m
    inside = (xx > 27) & (xx < 119) & (yy > 30) & (yy < 150)
    cone = inside * np.clip(1 - np.abs(xx - 73) / (14 + (yy - 30) * .33), 0, 1) * beat
    a[..., :3] += (np.floor(cone * 5) / 5)[..., None] * np.array((78, 66, 40.)) * (~mask)[..., None]
    a[mask, :3] = np.array((20, 11, 26)) + 10 * noise(xx, yy / 3, 3)[mask][:, None]
    lip = mask & ~np.roll(mask, (1, 0), (0, 1))
    a[lip, :3] = (8, 4, 12)
    low = ~mask & np.roll(mask, (1, 0), (0, 1)) | ~mask & np.roll(mask, (0, 1), (0, 1))
    a[low, :3] = np.array((250, 206, 128.)) * (.6 + .4 * beat)
    # Reflejo diagonal del cristal, por delante de todo el hueco.
    g = (xx + yy * .5) % 200
    shine = inside & (((g > 78) & (g < 86)) | ((g > 90) & (g < 92)))
    a[shine, :3] = a[shine, :3] * .72 + np.array((190, 220, 232.)) * .28
    page = image(a[..., :3], a[..., 3])
    d = ImageDraw.Draw(page)
    word(d, 'LOTE 09', 48, 164, (52, 30, 16))
    return page


FONT = {'L': '100 100 100 100 111', 'O': '111 101 101 101 111', 'T': '111 010 010 010 010', 'E': '111 100 110 100 111', '0': '111 101 101 101 111', '9': '111 101 111 001 111', ' ': '000 000 000 000 000'}


def word(d, text, x, y, color, k=1):
    for i, ch in enumerate(text):
        for r, row in enumerate(FONT[ch].split()):
            for q, on in enumerate(row):
                if on == '1':
                    d.rectangle((x + (i * 5 + q) * k, y + r * k, x + (i * 5 + q + 1) * k - 1, y + (r + 1) * k - 1), fill=color)


def consola():
    """Pupitre con pantalla de tubo: marco atornillado, rejillas, teclas y pilotos."""
    s = Scene(300, 226, (148, 206), yaw=0, pitch=12, scale=1, sun=(-.4, .7, .6), warm=(1.1, .98, .9), cool=(.36, .38, .5), rim=(1., .4, .3))
    steel, dark = paint((92, 102, 112), 42, True, .55, 15), paint((48, 52, 62), 0, False, .4, 17)
    s.box((-142, 142), (0, 14), (-20, 34), dark)
    s.box((-138, 138), (14, 196), (-22, 6), steel, taper=3)
    s.quad((-138, 14, 34), (138, 14, 34), (138, 30, 6), (-138, 30, 6), paint((74, 82, 92), 46, True, .5, 18))
    # Bisel hundido de la pantalla.
    for x0, x1, y0, y1 in ((-122, 122, 184, 190), (-122, 122, 40, 46), (-122, -115, 46, 184), (115, 122, 46, 184)):
        s.box((x0, x1), (y0, y1), (4, 13), dark)
    s.box((-115, 115), (46, 184), (4, 6), glow((26, 9, 13)))
    for x in range(-96, 100, 12):
        for r, z in enumerate((27, 19)):
            if r == 0 or abs(x) < 80:
                hot = (x * 7 + r * 5) % 11 == 0
                y = 14 + (34 - z) * .571
                s.box((x - 4, x + 4), (y, y + 4), (z - 3, z + 3), flat((176, 66, 50) if hot else (126, 122, 118)), taper=1)
    for x in (-129, 129):
        for y in (22, 188):
            s.tube((x, y + 8 if y < 100 else y, 3), (x, y + 8 if y < 100 else y, 8), 2.6, flat((150, 154, 160)))
        for k in range(6):
            s.box((x - 5, x + 5), (92 + k * 9, 95 + k * 9), (4, 7), flat((22, 22, 30)))
    for x, col in ((108, (255, 82, 58)), (98, (255, 190, 90))):
        s.ball((x, 193, 2), 2.6, glow(col))
    page = s.finish(90)
    a = np.array(page).astype(float)
    yy, xx = mesh(*page.size)
    # Fósforo curvo: más claro hacia el centro, con líneas de barrido y reflejo arriba.
    scr = (np.abs(a[..., 0] - 26) < 7) & (np.abs(a[..., 1] - 9) < 7) & (np.abs(a[..., 2] - 13) < 7)
    r = np.hypot((xx - 148) / 120, (yy - 92) / 74)
    tube = np.array((66, 20, 24.)) * np.clip(1.15 - r * .8, .3, 1.2)[..., None] * (.86 + .14 * (yy % 2))[..., None]
    tube += np.clip(1 - np.hypot((xx - 96) / 60, (yy - 40) / 14), 0, 1)[..., None] * 34
    a[..., :3] = np.where(scr[..., None], tube, a[..., :3])
    return image(a[..., :3], a[..., 3])


def bascula():
    s = Scene(104, 78, (51, 70), yaw=-8, pitch=10, sun=(-.4, .7, .6))
    steel, dark = paint((104, 114, 118), 0, True, .5, 25), paint((44, 48, 56), 0, False, .3, 26)
    s.box((-44, 44), (0, 60), (-8, 8), steel, taper=2)
    for x0, x1, y0, y1 in ((-37, 37, 50, 54), (-37, 37, 17, 21), (-37, -33, 21, 50), (33, 37, 21, 50)):
        s.box((x0, x1), (y0, y1), (7, 11), dark)
    s.box((-33, 33), (21, 50), (7, 8), glow((30, 13, 8)))
    s.box((-30, 30), (5, 14), (7, 9), flat((214, 200, 160)))
    for x in (-39, 39):
        for y in (8, 55):
            s.ball((x, y, 8), 1.7, flat((168, 172, 176)))
    return s.finish(46)


def mesa():
    """Mesa de caballetes de la obra, con lápiz, casco y planos enrollados."""
    s = Scene(188, 84, (92, 74), yaw=-14, pitch=17, sun=(-.5, .66, .56))
    wood, leg = planks((158, 106, 66), 11, 2, 80, 4), planks((116, 76, 48), 7, 0, 30, 6)
    for x in (-62, 58):
        for z in (-18, 20):
            s.line([(x - 9, 0, z), (x + 5, 47, z)], 2.6, leg)
            s.line([(x + 9, 0, z), (x - 5, 47, z)], 2.6, leg)
        s.line([(x, 19, -18), (x, 19, 20)], 1.8, leg)
        s.box((x - 5, x + 5), (44, 48), (-22, 24), leg)
    s.box((-84, 84), (48, 53), (-26, 28), wood)
    s.tube((-74, 56, -14), (-34, 56, -18), 3.4, flat((214, 204, 178)))
    s.tube((-73.8, 56, -14), (-74.6, 56, -14), 1.6, flat((58, 84, 118)))
    s.tube((-70, 55, 0), (-44, 55, 6), 1, flat((212, 158, 58)))
    s.ball((60, 54, -12), 10, flat((226, 170, 60)))
    s.tube((60, 53.4, -12), (60, 54.6, -12), 13, flat((206, 146, 46)))
    return s.finish(70)


def telefono(i):
    """Teléfono de obra: el auricular salta en la horquilla mientras suena."""
    hop = (0, 2.6, 4.4, 3.2, 1.4, 3.8)[i]
    tilt = (0, .8, -1.1, 1.3, -.8, .6)[i]
    s = Scene(64, 56, (32, 46), yaw=-12, pitch=20, sun=(-.5, .7, .5))
    red, deep = paint((178, 48, 42), 0, False, .12, 31), flat((96, 26, 28))
    s.box((-22, 22), (0, 4), (-14, 15), deep)
    s.quad((-21, 4, 14), (21, 4, 14), (15, 19, -4), (-15, 19, -4), red)
    s.quad((21, 4, 14), (21, 4, -13), (15, 19, -11), (15, 19, -4), red)
    s.quad((-21, 4, -13), (-21, 4, 14), (-15, 19, -4), (-15, 19, -11), red)
    s.quad((-15, 19, -4), (15, 19, -4), (15, 19, -11), (-15, 19, -11), red)
    # Disco con sus agujeros sobre la cara inclinada.
    n = np.array((0, .77, .64))
    c0 = np.array((0, 11.4, 5.6))
    s.tube(c0, c0 + n * 1.6, 8.6, flat((226, 214, 184)), sides=18)
    for k in range(9):
        q = k * math.tau / 10 + .5
        p = c0 + n * 1.8 + 6 * (math.cos(q) * np.array((1, 0, 0)) + math.sin(q) * np.array((0, .64, -.77)))
        s.ball(p, 1.25, flat((40, 26, 30)))
    s.tube(c0 + n * 1.6, c0 + n * 2.6, 2.7, red, sides=12)
    for x in (-11, 11):
        s.box((x - 2, x + 2), (19, 24), (-10, -5), deep)
    y = 26 + hop
    s.line([(-15, y - tilt, -7.5), (-7, y + 2.6 - tilt * .4, -7.5), (7, y + 2.6 + tilt * .4, -7.5), (15, y + tilt, -7.5)], 2.8, red)
    s.tube((-17, y + 1 - tilt, -7.5), (-18, y - 5 - tilt, -7.5), 4.6, red, r2=5.6)
    s.tube((17, y + 1 + tilt, -7.5), (18, y - 5 + tilt, -7.5), 4.6, red, r2=5.6)
    s.line([(-21, 3 + math.sin(k * 1.9) * .9, 8 + k * 1.1) if k % 2 else (-23, 3, 8 + k * 1.1) for k in range(7)], .8, deep)
    return s.finish(46)


def palanca(i):
    """Una palanca del bastidor de agujas, de inclinada (0) a tirada (11)."""
    q = -.36 + .72 * i / 11
    s = Scene(96, 108, (48, 96), yaw=0, pitch=14, sun=(-.5, .68, .5), warm=(1.14, 1., .84), cool=(.32, .36, .52), rim=(1., .74, .44))
    steel, brass = paint((138, 146, 160), 0, False, .35, 35), paint((186, 138, 60), 0, False, .2, 36)
    s.box((-11, 11), (-6, 5), (-9, 9), paint((62, 66, 80), 0, False, .4, 38))
    s.box((-3, 3), (4.6, 5.6), (-9, 9), flat((16, 15, 22)))
    tip = np.array((math.sin(q) * 78, math.cos(q) * 78, 0))
    s.tube((0, 0, 0), tip * .8, 3.1, steel, r2=2.4)
    s.tube(tip * .8, tip, 4, brass, r2=4.6)
    s.ball(tip, 5, brass)
    side = np.array((math.cos(q), -math.sin(q), 0))
    s.line([tip * .56 + side * 6, tip * .9 + side * 7, tip * .98 + side * 5], 1.3, steel)
    s.tube(tip * .54 + side * 6.4, tip * .57 + side * 2, 1.6, steel)
    return s.finish(40)


def bastidor():
    """Frente de la consola de palancas: chapa roblonada, placas numeradas y pilotos."""
    s = Scene(720, 72, (360, 60), yaw=0, pitch=22, sun=(-.4, .7, .6), warm=(1.12, 1., .86), cool=(.3, .34, .5), rim=(1., .74, .44))
    s.box((-370, 370), (-20, 38), (-10, 22), paint((72, 78, 96), 58, True, .55, 41), top=paint((96, 102, 120), 58, True, .5, 42))
    s.box((-370, 370), (30, 35), (22, 25), paint((168, 124, 58), 0, False, .25, 43))
    for k in range(-6, 7):
        s.box((k * 56 - 12, k * 56 + 12), (10, 22), (22, 24), flat((206, 190, 146)))
        s.box((k * 56 - 8, k * 56 + 7), (15, 17), (24, 24.6), flat((58, 42, 34)))
        s.ball((k * 56 + 24, 16, 23), 2.8, glow((104, 232, 140) if k % 3 else (250, 96, 70)))
    return s.finish(90)


def ventana():
    """Montante de la ventana de la torre: madera pintada con herrajes."""
    s = Scene(30, 290, (15, 282), yaw=16, pitch=4)
    s.box((-8, 8), (-10, 300), (-6, 6), planks((86, 74, 78), 6, 0, 90, 45))
    for y in (40, 140, 240):
        s.box((-9, 9), (y, y + 9), (-7, 8), paint((120, 124, 138), 0, True, .6, 46))
    return s.finish(46)


def dintel():
    s = Scene(720, 34, (360, 26), yaw=0, pitch=-10)
    s.box((-370, 370), (-3, 30), (-6, 6), planks((86, 74, 78), 9, 1, 120, 47))
    s.box((-370, 370), (-6, -2), (-8, 9), planks((112, 96, 96), 9, 2, 120, 48))
    return s.finish(46)


def neon(i):
    """Rótulo del Consorcio en lo alto de la torre: celosía y tubo hexagonal."""
    lit = (1, .94, 1, .45, 1, .9)[i]
    s = Scene(92, 104, (46, 92), yaw=-16, pitch=6, sun=(-.4, .7, .6), rim=(1., .4, .34))
    steel = paint((74, 78, 96), 0, False, .5, 51)
    for x in (-24, 24):
        s.line([(x, 0, -4), (x * .7, 78, -4)], 1.8, steel)
    for y in (6, 20, 34):
        s.line([(-24, y, -4), (24, y + 12, -4)], 1.2, steel)
        s.line([(24, y, -4), (-24, y + 12, -4)], 1.2, steel)
    hexa = lambda r, z: [(math.sin(k * math.tau / 6) * r, 52 + math.cos(k * math.tau / 6) * r, z) for k in range(7)]
    s.grid([[(0, 52, -1)] * 7, hexa(34, -1)], paint((40, 36, 52), 0, False, .4, 52))
    s.line(hexa(35, 0), 2.6, steel)
    tube = glow((255 * lit, 96 * lit + 20, 78 * lit + 20))
    s.line(hexa(28, 4), 1.9, tube)
    arc = [(math.cos(q) * 14, 52 + math.sin(q) * 14, 4) for q in np.linspace(.75, math.tau - .75, 14)]
    s.line(arc, 2.2, tube)
    return s.finish(52)


def luna():
    """Luna llena: mares, cráteres con su borde y limbo en penumbra."""
    n = 60
    yy, xx = mesh(n, n)
    x, y = (xx - n / 2 + .5) / 27, (yy - n / 2 + .5) / 27
    r = np.hypot(x, y)
    z = np.sqrt(np.clip(1 - r * r, 0, 1))
    k = .82 + .26 * grain(x * 5 + 9, y * 5 + 4, 61)
    k -= .3 * np.clip((noise(x * 1.9 + 3.2, y * 1.9 + 7.4, 62) - .48) * 5, 0, 1)
    for cx, cy, cr in ((-.42, -.3, .16), (.3, -.48, .1), (.46, .1, .13), (-.1, .5, .2), (-.56, .28, .09), (.12, -.08, .08), (.22, .66, .07), (-.2, -.66, .07)):
        d = np.hypot(x - cx, y - cy) / cr
        shade = (x - cx + y - cy) / cr
        k = np.where(d < .82, k * (.8 - .12 * shade), k)
        k = np.where((d >= .82) & (d < 1.12), k * (1.05 + .2 * shade), k)
    k *= np.clip(.42 + .66 * (z * .7 - x * .32 - y * .42 + .1), .2, 1.08)
    k = np.floor(np.clip(k, 0, 1.15) * 11 + .5) / 11
    return image(np.array((214, 222, 240.)) * k[..., None], np.where(r <= 1, 255., 0))




# ── Fondos ──
def tablero():
    """Mesa de despacho desde arriba: tablones con veta, cercos de taza, cortes y luz de lámpara."""
    w, h = 660, 270
    yy, xx = mesh(w, h)
    row = np.floor((yy + 9) / 34)
    joint = np.floor((xx + _hash(row, row * 0, 3) * 300) / 236)
    local = (xx + _hash(row, row * 0, 3) * 300) % 236
    tone = .72 + .42 * _hash(row, joint, 5)
    warp = yy + 3.6 * (noise(xx / 60, row * 3.7, 7) - .5) * 2
    vein = noise(xx / 52, warp * .75, 9) * .6 + noise(xx / 19, warp * 1.7, 11) * .4
    c = np.array((112, 72, 46.)) * tone[..., None] * (.74 + .5 * vein)[..., None]
    c = np.where((np.abs(np.sin(warp * .52 + vein * 9)) < .16)[..., None], c * .78, c)
    # Nudos, juntas, clavos y arañazos.
    for i in range(16):
        kx, ky = _hash(np.array(i), np.array(1), 21) * w, _hash(np.array(i), np.array(2), 22) * h
        d = np.hypot((xx - kx) / 2.1, yy - ky)
        c = np.where((d < 2.6)[..., None], c * .42, np.where(((d < 6.4) & (np.floor(d) % 2 == 0))[..., None], c * .74, c))
    gap = (yy + 9) % 34
    c = np.where((gap < 1.5)[..., None], c * .28, np.where((gap < 2.6)[..., None], c * 1.3, c))
    c = np.where((local < 1.3)[..., None], c * .3, c)
    for off in (6, 228):
        for g in (8, 26):
            nail = np.hypot(local - off, gap - g) < 1.5
            c = np.where(nail[..., None], np.array((40, 32, 34.)), c)
    for cx, cy, r in ((96, 58, 17), (560, 206, 15), (126, 66, 17)):
        d = np.hypot(xx - cx, yy - cy) + 1.2 * (noise(xx / 5, yy / 5, 31) - .5)
        c = np.where(((np.abs(d - r) < 1) & (noise(xx / 7, yy / 7, 33) > .32))[..., None], c * .62, c)
    for i in range(26):
        x0, y0, a = _hash(np.array(i), np.array(4), 5) * w, _hash(np.array(i), np.array(5), 6) * h, _hash(np.array(i), np.array(6), 7) * 3
        d = np.abs((xx - x0) * math.sin(a) - (yy - y0) * math.cos(a))
        c = np.where(((d < .6) & (np.hypot(xx - x0, yy - y0) < 14))[..., None], c * 1.28, c)
    lamp = np.clip(1.22 - np.hypot((xx - w / 2) / 330, (yy - 96) / 190), .2, 1.2)
    lamp = np.floor(lamp * 14 + noise(xx * 1.1, yy * 1.1, 2) * .9) / 14
    return image(c * lamp[..., None] * np.array((1.08, 1., .92)))


PLANET = (760, 220, 750, 30)  # ancho, alto, radio y margen de atmósfera


def planeta():
    """Casquete del planeta: océano, continentes, nubes, ciudades en la noche y aire encendido."""
    w, h, R, top = PLANET
    yy, xx = mesh(w, h)
    dx, dy = xx - w / 2, yy - top - R
    d = np.hypot(dx, dy)
    ang = np.arctan2(dx, -dy) * R
    depth = R - d
    # Cerca del borde la superficie se ve de canto: la latitud se comprime.
    lat = np.sqrt(np.clip(depth, 0, None) * 2 * 150) * 1.15
    land = grain(ang / 74 + 5, lat / 56, 71) + .3 * (noise(ang / 21, lat / 15, 73) - .5)
    sea = np.array((22, 66, 118.)) * (.7 + .5 * noise(ang / 30, lat / 12, 75))[..., None]
    green = np.where((noise(ang / 34, lat / 26, 77) > .52)[..., None], np.array((94, 104, 66.)), np.array((54, 96, 74.))) * (.7 + .6 * grain(ang / 9, lat / 7, 79))[..., None]
    c = np.where((land > .56)[..., None], green, sea)
    c = np.where(((land > .53) & (land <= .56))[..., None], np.array((56, 128, 156.)), c)
    cloud = grain(ang / 46 + lat / 80, lat / 13, 81) + .22 * (noise(ang / 9, lat / 5, 83) - .5)
    c = np.where((np.roll(cloud, 3, 0) > .62)[..., None], c * .66, c)
    c = np.where((cloud > .57)[..., None], c * .4 + np.array((172, 206, 232.)) * .6, c)
    c = np.where((cloud > .65)[..., None], np.array((228, 240, 250.)), c)
    # La noche avanza hacia abajo; en ella se encienden las ciudades.
    day = np.clip(1.12 - lat / 150 + .1 * (noise(ang / 60, lat / 40, 85) - .5), .1, 1)
    day = np.floor(day * 12) / 12
    c = c * day[..., None] + np.array((6, 10, 30.)) * (1 - day)[..., None]
    city = (land > .57) & (cloud < .57) & (day < .55) & (noise(ang / 1.7, lat / 1.7, 87) > .8) & (noise(ang / 16, lat / 12, 89) > .5)
    c = np.where(city[..., None], np.array((255, 208, 126.)), c)
    rim = np.clip(1 - depth / 9, 0, 1) * (depth >= 0)
    c = c + (np.floor(rim * 5) / 5)[..., None] * np.array((92, 150, 176.))
    alpha = np.where(depth >= 0, 255., 0)
    air = np.clip(1 + depth / 26, 0, 1) ** 2.2 * (depth < 0)
    air = np.floor(air * 9) / 9
    c = np.where((depth < 0)[..., None], np.array((116, 196, 250.)), c)
    return image(c, np.where(depth < 0, air * 210, alpha))


# ── Montaje ──
def piece(job):
    name, i = job
    make = globals()[name]
    return make(i) if name in FRAMES else make()


FRAMES = {'vitrina': 6, 'telefono': 6, 'palanca': 12, 'neon': 6}
SINGLE = ['hoja', 'acta', 'carta', 'ficha', 'plano', 'libro', 'cuaderno', 'etiquetas', 'tarjeta', 'cartel', 'chapa09', 'consola', 'bascula', 'mesa', 'bastidor', 'ventana', 'dintel', 'luna']


def cuaderno():
    return libro(True)


def tarjeta():
    return carton(132, 60, 91, (224, 204, 156))


def cartel():
    return carton(272, 156, 95, (208, 158, 74))


def main():
    jobs = [(n, 0) for n in SINGLE] + [(n, i) for n, k in FRAMES.items() for i in range(k)] + [('tablero', 0), ('planeta', 0)]
    with Pool() as pool:
        done = dict(zip(jobs, pool.map(piece, jobs, chunksize=1)))
    short(done.pop(('tablero', 0)), 90).convert('RGB').save(HERE / 'mesa-historia.webp', 'WEBP', lossless=True, quality=100, method=6)
    short(done.pop(('planeta', 0)), 90).save(HERE / 'planeta-orbita.webp', 'WEBP', lossless=True, quality=100, method=6)
    parts = {}
    for (name, i), im in done.items():
        if name == 'etiquetas':
            strip = Image.new('RGBA', (im[0].width * 2, im[0].height))
            strip.paste(im[0], (0, 0))
            strip.paste(im[1], (im[0].width, 0))
            parts['etiqueta13'] = (strip, 2)
        elif name in FRAMES:
            if i == 0:
                parts[name] = (Image.new('RGBA', (im.width * FRAMES[name], im.height)), FRAMES[name])
            parts[name][0].paste(im, (im.width * i, 0))
        else:
            parts[name] = (im, 1)
    # Estantes: de la pieza más alta a la más baja.
    width, x, y, tall, rects = 1200, 0, 0, 0, {}
    for name, (im, n) in sorted(parts.items(), key=lambda q: -q[1][0].height):
        if x + im.width > width:
            x, y, tall = 0, y + tall, 0
        rects[name] = [x, y, im.width // n, im.height, n]
        x, tall = x + im.width, max(tall, im.height)
    out = Image.new('RGBA', (width, y + tall))
    for name, (im, n) in parts.items():
        out.paste(short(im, 128), tuple(rects[name][:2]))
    out.save(HERE / 'utileria-historia.webp', 'WEBP', lossless=True, quality=100, method=6)
    lines = ',\n'.join('    ' + n + ':[' + ','.join(map(str, r)) + ']' for n, r in sorted(rects.items()))
    (ROOT / 'story-props.js').write_text(CODE.replace('@RECTS', lines).replace('@PLANET', ','.join(map(str, PLANET))), encoding='utf8', newline='\n')
    print(out.size, (HERE / 'utileria-historia.webp').stat().st_size, sorted(rects))


CODE = '''(function(root){
  'use strict';
  // Utilería de las escenas de historia (assets/sprites/build-utileria-historia.py escribe este archivo).
  // Cada pieza es [x, y, ancho, alto, cuadros]; un píxel de la hoja son dos unidades del escenario.
  const files={props:'assets/sprites/utileria-historia.webp',desk:'assets/sprites/mesa-historia.webp',planet:'assets/sprites/planeta-orbita.webp'};
  const rects={
@RECTS
  };
  const planet=[@PLANET];
  const api={files,rects,planet};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeStoryProps=api;
})(typeof window!=='undefined'?window:globalThis);
'''

if __name__ == '__main__':
    main()
