"""El Coloso agrietado (misión 06): la misma hoja, con las grietas encendidas.

    python assets/sprites/build-coloso-agrietado.py

Genera coloso-agrietado.webp a partir de coloso-exterior.webp. No dibuja nada nuevo: enciende
los surcos oscuros que ya separan la piedra del cuerpo, así que cada grieta sigue a su músculo
en todos los cuadros. El chaleco, el cinturón y el contorno exterior no cambian.
"""
import colorsys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent


def build():
    image = Image.open(HERE / 'coloso-exterior.webp').convert('RGBA')
    w, h = image.size
    src = image.load()
    out = image.copy()
    dst = out.load()
    skin = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if a < 200:
                continue
            hue, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if sat < .3 and (hue > .55 or sat < .1):
                skin[x, y] = val
    marks = []
    for (x, y), val in skin.items():
        if val > .37:
            continue
        # Un surco tiene piedra clara a los dos lados; el contorno y el chaleco, no.
        for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1)):
            a = max(skin.get((x + dx * k, y + dy * k), 0) for k in (2, 3, 4, 5))
            b = max(skin.get((x - dx * k, y - dy * k), 0) for k in (2, 3, 4, 5))
            if min(a, b) > .43 and min(a, b) - val > .13:
                marks.append((x, y, val))
                break
    for x, y, val in marks:
        dst[x, y] = (255, 196, 96, 255) if val < .24 else (244, 112, 38, 255) if val < .31 else (158, 58, 40, 255)
    out.save(HERE / 'coloso-agrietado.webp', quality=92, method=6, exact=True)
    print(out.size, len(marks))


if __name__ == '__main__':
    build()
