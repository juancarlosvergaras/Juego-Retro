"""Nave nodriza del cliente del Consorcio, vista desde fuera y de perfil.

Genera nave-nodriza-4.webp: 4 celdas de 288x112 en fila. Mismo lenguaje que el
receptor de cine-orbita-8.webp: placas moradas, garfios de cobre y un núcleo cian
que late. El casco no cambia entre celdas; solo respiran el núcleo y las luces.

Uso: python assets/sprites/build-nave-nodriza.py
"""
import math
import random
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
W, H, FRAMES = 288, 112, 4
INK = (14, 10, 22)
PLATE = [(30, 22, 44), (46, 34, 64), (68, 51, 90), (95, 74, 120), (131, 106, 154)]
METAL = [(26, 25, 34), (44, 44, 56), (70, 71, 84), (104, 104, 116)]
COPPER = [(70, 35, 20), (122, 63, 30), (176, 98, 44), (222, 146, 78)]
CYAN = [(18, 74, 88), (44, 150, 166), (110, 226, 236), (222, 255, 255)]


def pick(ramp, light):
    return ramp[max(0, min(len(ramp) - 1, int(light * len(ramp))))]


def deck(x):
    """Lomo y vientre del casco en la columna x, o None fuera de él."""
    u = (x - 144) / 128
    if abs(u) >= 1:
        return None
    body = math.sqrt(1 - abs(u) ** 2.3)
    hump = 15 * math.exp(-((u - 0.12) / 0.28) ** 2) + 6 * math.exp(-((u + 0.45) / 0.16) ** 2)
    return 60 - 17 * body - hump, 62 + 15 * body + 7 * math.exp(-(u / 0.2) ** 2)


def base():
    img = Image.new('RGBA', (W, H))
    px = img.load()
    rng = random.Random(9)

    def hook(x, y, dx, dy, length, thick):
        """Garfio de cobre que se afina y se curva hacia la proa."""
        for i in range(length):
            k = i / length
            cx, cy = x + dx * i, y + dy * i + 5 * math.sin(k * math.pi * 0.9) * (1 if dy >= 0 else -1)
            half = max(1, round(thick * (1 - k * 0.8)))
            for t in range(-half, half + 1):
                a, b = round(cx), round(cy) + t
                if 0 <= a < W and 0 <= b < H:
                    px[a, b] = pick(COPPER, 0.9 - (t + half) / (2 * half + 1) * 0.8) + (255,)

    # Garfios detrás del casco: proa a la izquierda, antenas en el lomo.
    hook(40, 55, -0.98, -0.16, 38, 4)
    hook(40, 70, -0.98, 0.2, 36, 4)
    hook(66, 79, -0.7, 0.42, 36, 3)
    hook(226, 78, 0.72, 0.36, 40, 3)
    for x, dx in ((86, -0.35), (104, -0.3), (150, -0.12)):
        hook(x, 42, dx, -0.95, 34, 2)

    # Aletas del lomo y de popa, detrás del casco y con el filo iluminado.
    for x0, y0, wide, tall in ((112, 36, 40, 26), (156, 34, 36, 30), (206, 46, 46, 28)):
        for i in range(wide):
            rise = round(tall * (i / wide) ** 0.8) if i < wide * 0.7 else round(tall * (0.7 ** 0.8) * (1 - (i / wide - 0.7) / 0.3))
            for j in range(rise):
                px[x0 + i, y0 + 6 - j] = pick(PLATE, 0.25 + 0.5 * j / max(1, tall)) + (255,)
            if rise:
                px[x0 + i, y0 + 6 - rise] = PLATE[4] + (255,)

    for x in range(W):
        edge = deck(x)
        if not edge:
            continue
        top, bottom = round(edge[0]), round(edge[1])
        for y in range(top, bottom + 1):
            v = (y - top) / max(1, bottom - top)
            # Placas solapadas: la junta se inclina hacia popa.
            lane = 0 if v < 0.36 else 1 if v < 0.62 else 2
            seam = (x + int(y * (0.8, 0, -0.8)[lane]) + lane * 9) % 26
            light = 0.98 - v * 0.95 - (0.16 if seam > 20 else 0) + (0.14 if seam == 1 else 0)
            if lane == 1:  # Faja de maquinaria a la vista entre las dos conchas.
                color = pick(METAL, 0.75 - abs(v - 0.49) * 3 + (0.2 if x % 9 < 2 else 0))
            else:
                color = pick(PLATE, light)
            if seam == 0 and lane != 1:
                color = INK
            if lane != 1 and rng.random() < 0.02:
                color = pick(PLATE, light - 0.25)
            px[x, y] = color + (255,)
        px[x, top] = PLATE[4] + (255,)

    # Remaches de cobre en las juntas mayores.
    for x in range(46, 246, 26):
        top, bottom = deck(x)
        for y in (round(top + (bottom - top) * 0.34), round(top + (bottom - top) * 0.66)):
            px[x, y] = COPPER[3] + (255,)
            px[x + 1, y] = COPPER[1] + (255,)

    # Contorno de tinta de un píxel.
    solid = [(x, y) for x in range(W) for y in range(H) if px[x, y][3]]
    for x, y in solid:
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < W and 0 <= b < H and not px[a, b][3]:
                px[a, b] = INK + (255,)
    return img


def frame(hull, i):
    img = hull.copy()
    px = img.load()
    beat = (0.35, 0.7, 1.0, 0.7)[i]
    # Núcleo: un ojo en el centro de la faja, con anillo metálico.
    cx, cy = 144, 62
    for x in range(cx - 15, cx + 16):
        for y in range(cy - 13, cy + 14):
            r = math.hypot((x - cx) / 15, (y - cy) / 13)
            if r > 1:
                continue
            if r > 0.86:
                px[x, y] = INK + (255,)
            elif r > 0.66:
                px[x, y] = pick(METAL, 0.95 - (y - cy + 13) / 26) + (255,)
            elif r > 0.58:
                px[x, y] = INK + (255,)
            else:
                px[x, y] = pick(CYAN, (1 - r) * 0.75 + beat * 0.4) + (255,)
    # Ojos de buey a lo largo de la faja; una onda de luz recorre la nave.
    for n, x in enumerate(range(34, 256, 11)):
        if abs(x - cx) < 20 or not deck(x):
            continue
        top, bottom = deck(x)
        y = round(top + (bottom - top) * 0.49)
        lit = (n + i) % 4
        for dx in range(3):
            for dy in range(2):
                px[x + dx, y + dy] = CYAN[(3, 2, 1, 1)[lit]] + (255,)
    # Emisor del vientre: por aquí baja la señal.
    for y in range(83, 91):
        for x in range(cx - (91 - y), cx + (91 - y) + 1):
            px[x, y] = (pick(COPPER, 0.8 - (x - cx + 9) / 20) if y < 87 else CYAN[1 + (i in (1, 2, 3)) + (i == 2)]) + (255,)
    return img


def main():
    hull = base()
    sheet = Image.new('RGBA', (W * FRAMES, H))
    for i in range(FRAMES):
        sheet.paste(frame(hull, i), (W * i, 0))
    sheet.save(HERE / 'nave-nodriza-4.webp', lossless=True, exact=False)
    print('nave-nodriza-4.webp', sheet.size)


if __name__ == '__main__':
    main()
