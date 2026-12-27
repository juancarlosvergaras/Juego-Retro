"""Inés golpea la tubería: el cuadro de pie de su carrera, con el antebrazo articulado y una llave inglesa.

Genera ines-llave-8.webp (8 celdas de 280 × 300, pies en y=292). La persona no se dibuja de nuevo:
sale de ines-carrera-6.webp. Cuadros: 0 reposo, 1-3 sube el brazo, 4-5 baja, 6 golpe, 7 rebote.
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
CW, CH, FOOT = 280, 300, 292
K = 4  # la llave se dibuja en grande y se reduce sin suavizar
ELBOW = (127, 118)
ANGLES = [-6, -20, -34, -44, -20, 10, 30, 18]
LEAN = [0, -1.5, -3, -4, 0, 4, 6, 3]

base = Image.open(HERE / 'ines-carrera-6.webp').convert('RGBA').crop((196, 0, 392, 233))

# El antebrazo: piel y puño a la derecha de la vuelta de la manga.
mask = Image.new('L', base.size, 0)
ImageDraw.Draw(mask).polygon([(128, 104), (136, 104), (141, 90), (172, 90), (176, 128), (150, 133), (128, 134)], fill=255)
arm = Image.new('RGBA', base.size)
arm.paste(base, (0, 0), mask)
body = base.copy()
body.paste((0, 0, 0, 0), (0, 0), mask)
# Borde de tinta donde se cortó la manga.
cuff = ImageDraw.Draw(body)
cuff.line([(127, 105), (129, 118), (127, 133)], fill=(16, 10, 12, 255), width=4)


def wrench():
    """Llave inglesa: mango en el origen (0,0) y boca hacia arriba a 84 px."""
    im = Image.new('RGBA', (60 * K, 120 * K))
    d = ImageDraw.Draw(im)
    ink, dark, mid, light = (16, 12, 20, 255), (74, 82, 98, 255), (128, 140, 158, 255), (206, 218, 230, 255)

    def box(x0, y0, x1, y1, color):
        d.rectangle((x0 * K, y0 * K, x1 * K - 1, y1 * K - 1), fill=color)

    box(23, 26, 37, 116, ink)
    box(26, 28, 34, 113, dark)
    box(26, 28, 31, 113, mid)
    box(27, 34, 29, 104, light)
    d.polygon([(p[0] * K, p[1] * K) for p in [(12, 2), (24, 0), (24, 14), (36, 14), (36, 0), (48, 2), (50, 22), (40, 34), (20, 34), (10, 22)]], fill=ink)
    d.polygon([(p[0] * K, p[1] * K) for p in [(15, 5), (21, 3), (21, 17), (39, 17), (39, 3), (45, 5), (47, 21), (38, 31), (22, 31), (13, 21)]], fill=mid)
    d.polygon([(p[0] * K, p[1] * K) for p in [(39, 5), (45, 6), (46, 21), (38, 30), (32, 30), (39, 20)]], fill=dark)
    d.line([(16 * K, 8 * K), (15 * K, 20 * K)], fill=light, width=2 * K)
    return im.resize((60, 120), Image.BOX)


# Brazo con la llave en un lienzo amplio, centrado en el codo.
R = 150
limb = Image.new('RGBA', (2 * R, 2 * R))
tool = wrench().rotate(-52, Image.BICUBIC, expand=True, center=(30, 98))
fist = (157, 111)
# El punto de agarre (30,98) queda en el puño.
probe = Image.new('L', (60, 120))
probe.putpixel((30, 98), 255)
grip = probe.rotate(-52, Image.NEAREST, expand=True, center=(30, 98)).getbbox() or (tool.width // 2, tool.height // 2)
gx, gy = grip[0], grip[1]
limb.alpha_composite(tool, (R + fist[0] - ELBOW[0] - gx, R + fist[1] - ELBOW[1] - gy))
limb.alpha_composite(arm, (R - ELBOW[0], R - ELBOW[1]))


def crisp(im):
    a = im.getchannel('A').point(lambda v: 255 if v > 120 else 0)
    im.putalpha(a)
    return im


sheet = Image.new('RGBA', (CW * 8, CH))
for i, (angle, lean) in enumerate(zip(ANGLES, LEAN)):
    cell = Image.new('RGBA', (CW, CH))
    ox, oy = 14, FOOT - 231
    turned = limb.rotate(-angle, Image.BICUBIC)
    cell.alpha_composite(turned.crop((R - ELBOW[0] - ox if R > ELBOW[0] + ox else 0, 0, 2 * R, 2 * R)),
                         (max(0, ELBOW[0] + ox - R), max(0, ELBOW[1] + oy - R))) if ELBOW[1] + oy >= R else None
    cell.alpha_composite(body, (ox, oy))
    cell = cell.rotate(-lean, Image.BICUBIC, center=(ox + 78, FOOT))
    sheet.paste(crisp(cell), (i * CW, 0))
sheet.save(HERE / 'ines-llave-8.webp', lossless=True)
print(sheet.size)
