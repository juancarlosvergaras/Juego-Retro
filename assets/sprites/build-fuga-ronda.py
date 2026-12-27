"""Piezas de la Ronda Vieja y la plancha de las rampas de Fuga del Sol.

  rampa-obra-tabla.webp   tablero visto desde arriba (224 × 160): fila 0, borde de salto; última fila, asfalto.
                          fuga-renderer.js lo tiende en perspectiva sobre la calzada.
  fuga-portal-ronda.webp  tercera boca de túnel (1680 × 660): «PASO RONDA», con la refinería encima del muro.
Solo usa dibujos que ya están en el nivel (fuga-portales.webp y fuga-ruta.png).
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
rng = np.random.default_rng(7)


def deck():
    W, H = 224, 160
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    tones = [(150, 104, 70), (136, 92, 62), (162, 114, 78), (128, 86, 60), (146, 98, 64)]
    rows = 10
    for r in range(rows):
        y0, y1 = r * H // rows, (r + 1) * H // rows
        cut = [0] + sorted(rng.choice(range(30, 200, 10), 2, replace=False).tolist()) + [W]
        for a, b in zip(cut, cut[1:]):
            base = np.array(tones[rng.integers(5)])
            d.rectangle((a, y0, b, y1), fill=tuple(base))
            for _ in range((b - a) // 7):
                x, y = rng.integers(a, max(a + 1, b - 12)), rng.integers(y0 + 2, y1 - 1)
                d.line((x, y, x + rng.integers(6, 22), y), fill=tuple((base * rng.choice([.82, .9, 1.12])).astype(int).clip(0, 255)))
            d.line((a, y0, a, y1), fill=(62, 40, 36))
            for x in (a + 4, b - 6):
                d.rectangle((x, y0 + 6, x + 1, y0 + 7), fill=(70, 52, 50))
        d.line((0, y0, W, y0), fill=(188, 140, 98))
        d.line((0, y1 - 1, W, y1 - 1), fill=(58, 38, 36))
        d.line((0, y1 - 2, W, y1 - 2), fill=(96, 64, 48))
    # Rodadas de goma, más gastadas en el centro de cada rueda.
    px = np.asarray(im).astype(float)
    xs = np.arange(W)
    for c in (66, 158):
        k = np.exp(-((xs - c) / 11.) ** 2) * .42
        px *= (1 - k * (.75 + .25 * rng.random((H, W))))[..., None]
    im = Image.fromarray(px.clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(im)
    # Perfiles laterales a franjas, chapa del borde de salto y chapa de entrada.
    for side in (0, W - 14):
        for y in range(-14, H, 16):
            d.rectangle((side, 0, side + 13, H), outline=(34, 28, 38))
            d.polygon([(side + 1, y + 14), (side + 12, y), (side + 12, y + 8), (side + 1, y + 22)], fill=(238, 186, 66))
        for y in range(H):
            for x in range(side + 1, side + 13):
                if im.getpixel((x, y)) != (238, 186, 66):
                    im.putpixel((x, y), (40, 34, 46))
    d.rectangle((0, 0, W, 9), fill=(196, 188, 190))
    d.rectangle((0, 0, W, 2), fill=(246, 240, 226))
    d.rectangle((0, 9, W, 10), fill=(60, 50, 58))
    d.rectangle((0, H - 12, W, H), fill=(120, 112, 122))
    d.rectangle((0, H - 13, W, H - 12), fill=(206, 196, 194))
    for x in range(20, W - 14, 26):
        d.rectangle((x, 4, x + 2, 6), fill=(92, 82, 92))
        d.rectangle((x, H - 7, x + 2, H - 5), fill=(66, 58, 68))
    im.save(HERE / 'rampa-obra-tabla.webp', lossless=True)


def portal():
    sheet = Image.open(HERE / 'fuga-portales.webp').convert('RGBA').crop((0, 0, 1680, 1320))
    old = sheet.crop((0, 660, 1680, 1320))
    top = 660
    # El muro empieza donde acaban los contenedores.
    a = np.asarray(old)[:, :, 3]
    full = [y for y in range(660) if (a[y] > 0).mean() > .95]
    top = min(full)
    wall = old.crop((0, top, 1680, 660))
    out = Image.new('RGBA', (1680, 660))
    props = Image.open(HERE.parent / 'worlds' / 'fuga-ruta.png').convert('RGBA')
    plant = props.crop((1031, 5, 1534, 491))
    plant = plant.crop(plant.getbbox())
    for x, h, flip in ((-40, 300, 0), (330, 250, 1), (640, 330, 0), (960, 260, 1), (1300, 320, 0)):
        im = plant.resize((int(plant.width * h / plant.height), h), Image.LANCZOS)
        im = im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
        # Bases a la sombra del muro.
        out.alpha_composite(im, (max(0, x), top + 26 - h), (max(0, -x), 0))
    out.paste((0, 0, 0, 0), (0, top, 1680, 660))
    out.alpha_composite(wall, (0, top))
    return sheet, out, top


if __name__ == '__main__':
    deck()
    sheet, out, top = portal()
    print('muro desde', top)
    # Letrero: mismo marco, otro rótulo.
    x0, y0, x1, y1 = 735, 476, 945, 512
    d = ImageDraw.Draw(out)
    d.rectangle((x0 + 9, y0 + 7, x1 - 9, y1 - 7), fill=(20, 28, 40, 255))
    small = Image.new('L', (150, 16))
    font = ImageFont.truetype('consolab.ttf', 14)
    g = ImageDraw.Draw(small)
    g.fontmode = '1'
    g.text((75, 8), 'PASO RONDA', fill=255, font=font, anchor='mm')
    small = small.resize((225, 24), Image.NEAREST).crop(small.resize((225, 24), Image.NEAREST).getbbox())
    ink = Image.new('RGBA', small.size, (232, 240, 236, 255))
    ink.putalpha(small)
    out.alpha_composite(ink, ((x0 + x1) // 2 + 2 - small.width // 2, (y0 + y1) // 2 - small.height // 2))
    out.save(HERE / 'fuga-portal-ronda.webp', quality=90, method=6)
