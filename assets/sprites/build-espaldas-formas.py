"""Espaldas de las formas que trepan: zombi, robot y luchador.

Todas parten de la espalda del soldado (base-soldado-12.webp), porque comparten casco y
mochila. El luchador recibe su propia cabeza: la mitad trasera de su perfil, reflejada.
Los brazos y las piernas no van aquí: los dibuja pixel-stride.js peldaño a peldaño.

Uso: python assets/sprites/build-espaldas-formas.py
"""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
CELL = (56, 72)  # Ancho y alto de cada espalda, al doble del tamaño de juego.
SCALE = {'zombie': 1.18, 'robot': 1.06, 'fighter': 1.06}


def load(name):
    return Image.open(HERE / name).convert('RGBA')


def soldier_back():
    return load('base-soldado-12.webp').crop((4 * 256 + 112, 6 * 192 + 70, 4 * 256 + 144, 6 * 192 + 132))


def tint(image, change):
    out = image.copy()
    pixels = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = pixels[x, y]
            if a:
                pixels[x, y] = (*(max(0, min(255, round(v))) for v in change(x, y, r, g, b)), a)
    return out


def zombie_back(back):
    # Tela podrida: menos color y manchas oscuras en grupos, nunca píxeles sueltos.
    stains = [(9, 8, 4), (22, 14, 3), (13, 38, 4), (23, 47, 4), (5, 44, 3), (17, 56, 3)]

    def rot(x, y, r, g, b):
        gray = (r + g + b) / 3
        r, g, b = (v * .78 + gray * .18 for v in (r, g, b))
        if any((x - sx) ** 2 + (y - sy) ** 2 * 1.6 < sr * sr for sx, sy, sr in stains):
            r, g, b = r * .62 + 8, g * .58, b * .6
        return r, g, b
    return tint(back, rot)


def fighter_back(back):
    side = load('base-luchador-12.webp')
    half = side.crop((117, 54, 138, 79))
    out = Image.new('RGBA', (56, 72))
    body = back.crop((0, 24, 32, 62))
    out.alpha_composite(body, (12, 33))
    # Nuca: pelo que se estrecha hacia el cuello.
    pixels = out.load()
    hair = [(28, 17, 12), (52, 29, 19), (74, 41, 26), (60, 34, 22)]
    for y in range(25, 37):
        reach = 18 - max(0, y - 29)
        for x in range(28 - reach, 28 + reach):
            edge = x in (28 - reach, 27 + reach) or y == 36
            pixels[x, y] = (*(hair[0] if edge else hair[1 + (x // 3 + y // 5) % 3]), 255)
    out.alpha_composite(half, (7, 0))
    out.alpha_composite(half.transpose(Image.FLIP_LEFT_RIGHT), (28, 0))
    # Nudo de la cinta y sus dos cabos sobre la espalda.
    dark, mid, red, lit = (74, 10, 12, 255), (138, 20, 22, 255), (186, 28, 28, 255), (226, 52, 40, 255)

    def rect(x, y, w, h, color):
        out.paste(color, (x, y, x + w, y + h))
    for side_x, tail in ((25, [0, -1, -2, -3, -3, -4, -4, -5, -5, -4]), (28, [0, 1, 1, 2, 3, 3, 4, 4])):
        for i, shift in enumerate(tail):
            rect(side_x + shift - 1, 24 + i * 2, 6, 2, dark)
            rect(side_x + shift, 24 + i * 2, 4, 2, red if i % 3 else mid)
    rect(24, 17, 9, 9, dark)
    rect(25, 18, 7, 7, red)
    rect(26, 19, 3, 2, lit)
    return out


def main():
    back = soldier_back()
    cells = {'zombie': zombie_back(back), 'robot': back, 'fighter': fighter_back(back)}
    sheet = Image.new('RGBA', (CELL[0] * len(cells), CELL[1]))
    for i, (name, art) in enumerate(cells.items()):
        k = SCALE[name] if name != 'fighter' else 1
        art = art.resize((round(art.width * k), round(art.height * k)), Image.NEAREST)
        # Base común: el borde inferior de la espalda descansa en el fondo de la celda.
        box = art.getbbox()
        sheet.alpha_composite(art.crop(box), (i * CELL[0] + (CELL[0] - (box[2] - box[0])) // 2, CELL[1] - (box[3] - box[1])))
    sheet.save(HERE / 'espaldas-formas-v1.webp', lossless=True, quality=100, method=6)
    print('espaldas-formas-v1.webp', sheet.size)


if __name__ == '__main__':
    main()
