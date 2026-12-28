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
    out = out.crop(out.getbbox()).transpose(Image.FLIP_LEFT_RIGHT); k = 1.34
    return out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)


def body(i):
    im = crew.crop((i * CW, CH, (i + 1) * CW, CH * 2)); a = np.array(im); yy, xx = np.indices(a.shape[:2])
    cx = [178, 170, 160, 160][i]   # eje del cuello en cada postura
    keep = ~((yy < 104) | ((yy < 134) & (np.abs(xx - cx - 22) < 44) & (yy < 104 + np.clip((xx - cx + 24) * .9, 0, 30))))
    a[..., 3] = np.where(keep, a[..., 3], 0); im = Image.fromarray(a)
    vest = lambda a: ((lambda h, s, v: (h > 5) & (h < 26) & (s > .78) & (v > 120))(*hsv(a))) & (np.indices(a.shape[:2])[0] < 212)
    band = lambda a: ((lambda h, s, v: (s < .3) & (v > 150))(*hsv(a))) & (np.indices(a.shape[:2])[0] > 108) & (np.indices(a.shape[:2])[0] < 212)
    im = dye(im, band, (176, 128, 58), 200); im = dye(im, vest, (124, 78, 48), 130)
    im = dye(im, lambda a: (lambda h, s, v: (h > 38) & (h < 75) & (s < .5) & (s > .12) & (v < 150))(*hsv(a)) & (np.indices(a.shape[:2])[0] < 205), (150, 134, 92), 92)
    return im


top, frames = head(), []
for i in range(4):
    cell = Image.new('RGBA', SIZE); b = body(i); x = [112, 104, 96, 96][i]
    # Cuello de la camisa, entre la nuca y el delantal.
    d = ImageDraw.Draw(cell); d.polygon([(x + 16, 106), (x + 78, 106), (x + 92, 172), (x + 6, 150)], fill=(14, 12, 12, 255)); d.polygon([(x + 21, 112), (x + 72, 112), (x + 84, 166), (x + 14, 146)], fill=(120, 106, 72, 255)); d.polygon([(x + 21, 112), (x + 46, 112), (x + 34, 150), (x + 14, 146)], fill=(150, 134, 92, 255))
    cell.alpha_composite(b, (0, 25)); cell.alpha_composite(top, (x, [33, 31, 35, 31][i])); cell.putalpha(cell.getchannel('A').point(lambda v: 0 if v < 90 else v)); frames.append(cell)
out = Image.new('RGBA', (SIZE[0] * 4, SIZE[1]))
for i, f in enumerate(frames): out.alpha_composite(f, (i * SIZE[0], 0))
out.save(os.path.join(HERE, 'armero-base-4.webp'), quality=92, method=6, exact=True); print(out.size)
