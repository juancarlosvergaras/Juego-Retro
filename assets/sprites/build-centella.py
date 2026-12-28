"""Centella Azul con las proporciones del reparto: centella-3.webp, 12 cuadros por 2 filas (cuerpo de pie en el aire y cuerpo tendido) y, en la tercera, la cabeza suelta,
que el juego gira sobre el cuello hacia donde disparan los ojos (heroHead en advanced-forms.js).

    python assets/sprites/build-centella.py

La cabeza es la de Cap (luchador-soldado-v3) con antifaz; el traje y la capa salen de quimera-mutacion-claves, con el cuerpo
más corto y ancho. Contorno grueso de tinta y píxel marcado, como el soldado, el lobo o el luchador.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = Path(__file__).parent
CELL, N, INK = (280, 236), 12, (15, 13, 20)
load = lambda n: Image.open(HERE / n).convert('RGBA')


def hard(im, cut=150):
    im = im.copy()
    im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= cut else 0))
    return im


def head():
    """Cabeza de Cap mirando a la derecha: sin cinta de tela, con el antifaz azul de Centella."""
    im = hard(load('luchador-soldado-v3.png').crop((0, 0, 256, 275)), 120)
    mask = Image.new('L', im.size)
    ImageDraw.Draw(mask).polygon([(106, 62), (120, 44), (150, 38), (190, 46), (206, 62), (206, 92), (196, 112), (190, 124), (178, 131), (160, 130), (148, 124), (138, 121), (124, 118), (110, 104)], fill=255)
    a = np.array(im).astype(float)
    a[..., 3] = np.minimum(a[..., 3], np.array(mask))
    yy, xx = np.indices(a.shape[:2])
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = (r > 90) & (r > g * 2.1) & (r > b * 2.1) & (yy < 104)
    lum = a[..., :3].max(-1) / 215
    # La cinta pasa a ser el borde alto del antifaz.
    a[..., :3] = np.where(red[..., None], np.array((52, 104, 206)) * lum[..., None] + np.array((6, 10, 26)), a[..., :3])
    # Y el antifaz baja alrededor del ojo; el blanco y la pupila se quedan como en el resto del reparto.
    zone = Image.new('L', im.size)
    ImageDraw.Draw(zone).polygon([(149, 92), (190, 92), (189, 103), (182, 111), (172, 112), (163, 108), (149, 101)], fill=255)
    skin = (np.array(zone) > 0) & (r > 120) & (r > b * 1.5) & (a[..., 3] > 0)
    a[..., :3] = np.where(skin[..., None], np.array((44, 90, 190)) * (a[..., :3].max(-1) / 235)[..., None], a[..., :3])
    out = Image.fromarray(a.clip(0, 255).astype('uint8'))
    return out.crop(out.getbbox())


def body(box, erase, size):
    im = hard(load('quimera-mutacion-claves.png').crop(box), 165)
    ImageDraw.Draw(im).polygon(erase, fill=(0, 0, 0, 0))
    im = im.resize(size, Image.Resampling.LANCZOS)
    # El traje era casi negro: se aclara para que el cuerpo se lea junto al contorno.
    a = np.array(im).astype(float)
    dark = (a[..., 2] >= a[..., 0]) & (a[..., :3].max(-1) < 150)
    a[..., :3] = np.where(dark[..., None], a[..., :3] * (1.16, 1.18, 1.26) + (2, 4, 10), a[..., :3])
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


def sway(im, root, phase, reach, lift):
    """La capa ondea: cuanto más lejos del broche, más se mueve; el cuerpo apenas."""
    a = np.array(im)
    h, w = a.shape[:2]
    yy, xx = np.indices((h, w)).astype(float)
    far = np.clip((root[0] - xx) / reach, 0, 1) ** 1.35
    dy = far * lift * np.sin(phase - far * 4.6) + 0
    dx = far * lift * .45 * np.cos(phase - far * 3.4)
    sy, sx = np.clip(np.rint(yy - dy), 0, h - 1).astype(int), np.clip(np.rint(xx - dx), 0, w - 1).astype(int)
    return Image.fromarray(a[sy, sx])


def ink(im, px):
    a = im.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    wide = a
    for _ in range(px):
        wide = wide.filter(ImageFilter.MaxFilter(3))
    out = Image.new('RGBA', im.size)
    out.paste(INK + (255,), (0, 0), wide)
    top = im.copy()
    top.putalpha(a)
    out.alpha_composite(top)
    return out


def pixel(im):
    """Píxel de dos por dos y paleta corta."""
    small = im.resize((im.width // 2, im.height // 2), Image.Resampling.BOX)
    al = small.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    flat = Image.new('RGB', small.size, INK)
    flat.paste(small.convert('RGB'), (0, 0), al)
    c = np.array(flat).astype(float)
    c = ((c - 118) * 1.12 + 122).clip(0, 255).astype('uint8')
    out = Image.fromarray(c).quantize(64, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(al)
    return out.resize((small.width * 2, small.height * 2), Image.Resampling.NEAREST)


FACE = head()


def upright(k):
    t = k / N * math.tau
    cell = Image.new('RGBA', CELL)
    b = body((736, 790, 1026, 1050), [(120, 0), (232, 0), (222, 12), (180, 24), (136, 12)], (260, 150))
    b = sway(b, (112, 0), t, 120, 10)
    cell.alpha_composite(b, (10, 80))
    return pixel(ink(cell, 3))


def prone(k):
    t = k / N * math.tau
    cell = Image.new('RGBA', CELL)
    b = body((352, 796, 716, 980), [(196, 0), (300, 0), (296, 66), (282, 92), (262, 92), (238, 62), (214, 48), (196, 40)], (262, 142))
    b = sway(b, (138, 0), t, 138, 10)
    cell.alpha_composite(b, (8, 78))
    return pixel(ink(cell, 3))


def skull():
    """La cabeza en su celda, con el cuello en (62, 100)."""
    cell = Image.new('RGBA', CELL)
    f = FACE.resize((round(FACE.width * 1.06), round(FACE.height * 1.06)), Image.Resampling.LANCZOS)
    cell.alpha_composite(f, (10, 8))
    return pixel(ink(cell, 3))


# Moto y caídas: centro de la cabeza en cada viñeta de caidas-moto-v4, giro en grados y si va del revés (rodando de espaldas).
FALLS = [(121, 76, 4), (117, 76, 4), (118, 88, -90, 1), (118, 87, -100, 1), (115, 86, -75, 1), (117, 89, -95, 1), (121, 76, -14), (122, 78, -8), (129, 80, -4), (128, 78, -4), (119, 69, -12), (122, 67, -8), (120, 62, -5), (117, 59, 0),
         (111, 53, 0), (107, 50, 0), (105, 47, 0), (103, 50, 0), (116, 74, 4), (120, 74, 4), (121, 74, 4)]
RIDES = [(91, 22, 0), (105, 32, -6), (91, 22, 0), (94, 23, 6)]


def small(width):
    return ink(FACE.resize((width, round(width * FACE.height / FACE.width)), Image.Resampling.LANCZOS), 1)


def road():
    page = load('caidas-moto-v4.webp')
    for row, spots, width in ((5, FALLS, 33), (7, RIDES, 38)):
        for k, (x, y, turn, *back) in enumerate(spots):
            f = Image.new('RGBA', (64, 64))
            g = small(width)
            f.alpha_composite(g, ((64 - g.width) // 2, (64 - g.height) // 2))
            if back:
                f = f.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            f = hard(f.rotate(turn, Image.Resampling.BICUBIC), 128)
            cell = page.crop((k * 192, row * 112, (k + 1) * 192, (row + 1) * 112))
            layer = Image.new('RGBA', cell.size)
            layer.paste(f, (x - 32, y - 32))
            cell.alpha_composite(layer)
            page.paste(cell, (k * 192, row * 112))
    page.save(HERE / 'caidas-moto-v5.webp', lossless=True, method=5, exact=True)
    print('moto', page.size, (HERE / 'caidas-moto-v5.webp').stat().st_size)


if __name__ == '__main__':
    road()
    page = Image.new('RGBA', (CELL[0] * N, CELL[1] * 3))
    for r, draw in enumerate((upright, prone)):
        for k in range(N):
            page.paste(draw(k), (k * CELL[0], r * CELL[1]))
    page.paste(skull(), (0, 2 * CELL[1]))
    # Retrato entero para la rueda de formas y las transformaciones.
    whole = page.crop((0, 0, *CELL))
    whole.alpha_composite(page.crop((0, 2 * CELL[1], CELL[0], 3 * CELL[1])), (122, -1 + 1))
    page.paste(whole, (CELL[0], 2 * CELL[1]))
    page.save(HERE / 'centella-3.webp', lossless=True, method=5, exact=True)
    print(page.size, (HERE / 'centella-3.webp').stat().st_size, [page.crop((0, r * CELL[1], CELL[0], (r + 1) * CELL[1])).getbbox() for r in range(3)])
