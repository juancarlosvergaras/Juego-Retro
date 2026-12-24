"""Corrige el regreso a la presa: junto a Cap aterriza el caza azul de Vega.

La lámina original (historia-cenit-regreso-8.webp) mostraba en los cuadros 5 a 8 la
fortaleza Cénit, que acaba de hundirse. Aquí se tapa con el fondo de los cuadros
que la dejan libre y se coloca el mismo caza de Cap con los colores de Vega.
Uso: python assets/sprites/build-cenit-regreso.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
W, H = 512, 216
sheet = Image.open(HERE / 'historia-cenit-regreso-8.webp').convert('RGB')
frames = [sheet.crop((i % 4 * W, i // 4 * H, i % 4 * W + W, i // 4 * H + H)) for i in range(8)]

# Silueta del caza en el primer cuadro, medida sobre un recorte que empieza en (104, 48).
JET = (104, 48, 314, 128)
OUTLINE = [
    [(7, 47), (10, 43), (30, 36), (31, 32), (41, 29), (30, 10), (51, 8), (56, 9), (80, 20), (93, 19), (109, 15),
     (125, 12), (142, 13), (153, 18), (160, 22), (184, 26), (201, 31), (202, 34), (184, 39), (166, 42),
     (156, 47), (149, 47), (143, 51), (133, 50), (124, 53), (104, 57), (87, 58), (72, 58), (56, 57), (50, 53),
     (34, 53), (30, 49), (10, 49)],
    [(75, 55), (85, 55), (82, 62), (84, 69), (80, 73), (76, 72), (73, 67), (76, 61)],
    [(124, 50), (132, 50), (129, 61), (130, 68), (126, 72), (121, 70), (120, 64), (124, 60)],
]


def jet():
    piece = np.asarray(frames[0].crop(JET)).astype(np.float32)
    mask = Image.new('L', (JET[2] - JET[0], JET[3] - JET[1]))
    draw = ImageDraw.Draw(mask)
    for shape in OUTLINE:
        draw.polygon(shape, fill=255)
    light = piece.mean(-1, keepdims=True)
    warm = piece[..., :1] - piece[..., 2:]
    keep = (warm > 105) & (light > 80)      # las franjas naranjas siguen siendo del escuadrón
    blue = np.concatenate([light * .40 + 6, light * .58 + 10, light * .98 + 26], -1)
    paint = np.where(keep, piece, np.clip(blue, 0, 255)).astype(np.uint8)
    return Image.fromarray(np.dstack([paint, np.asarray(mask)]), 'RGBA')


def patch(target, source, box, at=None):
    target.paste(frames[source].crop(box), at or box[:2])


def clear(index):
    """Fondo sin fortaleza: cada zona sale de un cuadro que la tiene despejada."""
    frame = frames[index].copy()
    if index == 4:
        patch(frame, 3, (60, 28, 200, 104))
        return frame
    patch(frame, 3, (40, 40, 250, 104))                     # presa y ladera
    patch(frame, 3, (40, 104, 134, 146))                    # orilla
    patch(frame, 4, (134, 104, 176, 146))
    edge = [0, 0, 0, 0, 0, 234, 250, 258][index]           # donde empieza el caza de Cap
    patch(frame, 0, (176, 124, edge, 146))                  # agua y barandilla
    for x in range(176, edge, 12):
        patch(frame, 5, (222, 104, 222 + min(12, edge - x), 124), (x, 104))
    fade = Image.new('L', (edge - 40, 38), 255)             # pista, con el borde fundido
    for x in range(30):
        ImageDraw.Draw(fade).line((edge - 41 - x, 0, edge - 41 - x, 38), fill=x * 8)
    frame.paste(frames[0].crop((40, 146, edge, 184)), (40, 146), fade)
    return frame


if __name__ == '__main__':
    vega = jet()
    out = Image.new('RGB', (W * 4, H * 2))
    path = [(8, 92, .62), (22, 128, .74), (36, 160, .86), (48, 162, .88)]   # x, ruedas, escala
    for i in range(8):
        frame = frames[i]
        if i >= 4:
            frame = clear(i)
            x, base, scale = path[i - 4]
            size = (round(vega.width * scale), round(vega.height * scale))
            small = vega.resize(size, Image.LANCZOS)
            alpha = small.getchannel('A').point(lambda a: 255 if a > 127 else 0)
            if i >= 6:      # sombra de contacto en la pista mojada
                shade = Image.new('L', (W, H))
                ImageDraw.Draw(shade).ellipse((x + 22, base - 4, x + size[0] - 22, base + 4), fill=110)
                frame.paste((24, 20, 44), (0, 0), shade)
            frame.paste(small.convert('RGB'), (x, base - round(73 * scale)), alpha)
        out.paste(frame, (i % 4 * W, i // 4 * H))
    out.save(HERE / 'historia-cenit-regreso-v2-8.webp', quality=92, method=6)
