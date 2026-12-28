"""El sargento Mora, que atiende la armería de la base: cuerpo y manos de los obreros de la torre, cabeza del vecino
del bigote, y ropa de taller propia (delantal de cuero, camisa caqui y gorra de faena con su insignia).
Cuatro posturas: atento, enseñando el género, contando y señalando la pared. Uso: python build-armero.py"""
import colorsys, os
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
load = lambda n: Image.open(os.path.join(HERE, n)).convert('RGBA')
crew, folk = load('trabajadores-descanso-huida-v3.png'), load('civiles-huyendo-v2.png')
CW, CH, SIZE = 311, 315, (311, 340)


def dye(im, where, base, ref):
    a = np.array(im).astype(float); lum = a[..., :3] @ np.array([.3, .59, .11]); m = where(a)
    tone = (lum / ref)[..., None] * np.array(base, float)
    a[..., :3] = np.where(m[..., None], tone.clip(0, 255), a[..., :3]); return Image.fromarray(a.astype('uint8'))


def hsv(a):
    h = np.zeros(a.shape[:2]); mx, mn = a[..., :3].max(-1), a[..., :3].min(-1); d = np.maximum(mx - mn, 1e-6); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0), mx


def head():
    im = folk.crop((0, 512, 256, 768)); d = ImageDraw.Draw(im)
    # Boca cerrada bajo el bigote: se quita el grito de la huida.
    skin = im.getpixel((132, 84)); low = tuple(int(v * .86) for v in skin[:3]) + (255,)
    d.polygon([(101, 91), (124, 90), (125, 103), (104, 104)], fill=skin); d.rectangle((104, 100, 122, 105), fill=low)
    d.rectangle((108, 95, 119, 96), fill=(122, 62, 44, 255)); d.rectangle((101, 88, 104, 92), fill=(92, 92, 92, 255))
    mask = Image.new('L', im.size); ImageDraw.Draw(mask).polygon([(66, 14), (190, 14), (190, 80), (166, 82), (149, 88), (143, 100), (132, 113), (118, 114), (98, 112), (90, 96), (66, 80)], fill=255)
    out = Image.new('RGBA', im.size); out.paste(im, (0, 0), Image.composite(mask, Image.new('L', im.size), im.getchannel('A')))
    def cap(a):
        h, s, v = hsv(a); return (h > 28) & (h < 52) & (s > .45) & (np.indices(h.shape)[0] < 66) & (a[..., 3] > 0)
    out = dye(out, cap, (104, 112, 66), 130)
    d = ImageDraw.Draw(out)
    for r, t in ((8, (24, 22, 20)), (6, (176, 130, 52)), (3, (240, 210, 126))): d.ellipse((104 - r, 40 - r, 104 + r, 40 + r), fill=t + (255,))
    out = out.crop(out.getbbox()).transpose(Image.FLIP_LEFT_RIGHT); k = 1.18
    return out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)


def alone(im):
    """Solo la figura: fuera las motas que deja el recorte del casco."""
    a = np.array(im); todo = a[..., 3] > 0; best = []
    H, W = todo.shape
    for y0, x0 in zip(*np.nonzero(todo)):
        if not todo[y0, x0]: continue
        todo[y0, x0] = False; group = [(y0, x0)]
        for y, x in group:
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < H and 0 <= u < W and todo[v, u]: todo[v, u] = False; group.append((v, u))
        if len(group) > len(best): best = group
    keep = np.zeros((H, W), bool); keep[tuple(np.array(best).T)] = True; a[~keep] = 0
    return Image.fromarray(a)


SHIFT = [0, -18, -27, -44]   # cuánto se corre la cabeza en cada postura


def body(i):
    im = crew.crop((i * CW, CH, (i + 1) * CW, CH * 2)); q = SHIFT[i]
    # Se quita el casco con la cara; el cuello de la camisa y los hombros se quedan como estaban.
    hole = [(112, 0), (262, 0), (256, 82), (236, 86), (236, 112), (226, 122), (206, 127), (188, 123), (172, 116), (150, 108), (112, 100)]
    ImageDraw.Draw(im).polygon([(x + q, y) for x, y in hole], fill=(0, 0, 0, 0))
    a = np.array(im).astype(float); yy = np.indices(a.shape[:2])[0]; h, s, v = hsv(a); on = (a[..., 3] > 0) & (yy < 212)
    vest, band = on & (h > 4) & (h < 34) & (s > .7) & (v > 60), on & (s < .32) & (v > 120)
    grow = lambda m: m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    # Los bordes mezclados entre el naranja y la banda clara siguen a su pieza, para que no quede ni una mota naranja.
    mixed = on & grow(vest) & grow(band) & ~vest & ~band & (v > 90)
    band |= mixed
    lum = a[..., :3] @ np.array([.3, .59, .11])
    paint = lambda m, base, ref: np.where(m[..., None], np.array(base, float) * (lum / ref)[..., None], a[..., :3])
    a[..., :3] = paint(vest, (112, 72, 46), 128); a[..., :3] = paint(band, (78, 50, 34), 190)
    shirt = on & (h > 38) & (h < 75) & (s < .5) & (s > .12) & (v < 150)
    a[..., :3] = paint(shirt, (150, 134, 92), 92)
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


top, frames = head(), []
for i in range(4):
    cell = Image.new('RGBA', SIZE); b = body(i); q = SHIFT[i]; d = ImageDraw.Draw(cell)
    # Cuello, detrás del cuerpo y de la cabeza: solo asoma donde se juntan.
    d.polygon([(158 + q, 118), (226 + q, 118), (230 + q, 166), (152 + q, 160)], fill=(14, 12, 12, 255)); d.polygon([(163 + q, 120), (221 + q, 120), (224 + q, 162), (158 + q, 156)], fill=(176, 104, 66, 255))
    cell.alpha_composite(b, (0, 25)); cell.alpha_composite(top, (121 + q, [50, 48, 52, 48][i])); cell.putalpha(cell.getchannel('A').point(lambda v: 0 if v < 90 else 255)); frames.append(alone(cell))
out = Image.new('RGBA', (SIZE[0] * 4, SIZE[1]))
for i, f in enumerate(frames): out.alpha_composite(f, (i * SIZE[0], 0))
out.save(os.path.join(HERE, 'armero-base-5.webp'), quality=92, method=6, exact=True); print(out.size)
