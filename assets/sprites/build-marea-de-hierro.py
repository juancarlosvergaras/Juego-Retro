"""Pixel art de la misión 09 (Marea de hierro), en la paleta del delta y de la torre.

    python assets/sprites/build-marea-de-hierro.py

Genera:
  patrullera-insignia-2.webp  la patrullera que huye con la caja 13: entera y averiada (180×220)
  torre-peligros-8.webp       filas de 40×40: barril rodando, llave girando, onda del pisotón y gancho
  vapor-torre-8.webp          columna de vapor de las válvulas (8 cuadros de 48×132)

Los barcos del convoy, la compuerta y el mando salen de build-convoy-delta.py, y la mina,
de build-estructuras.py.
"""
import colorsys
import importlib.util
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
INK = (14, 16, 24, 255)
FOAM = [(233, 250, 240, 255), (174, 222, 214, 255), (104, 168, 170, 255)]
STEEL = [(32, 36, 48, 255), (58, 66, 80, 255), (94, 106, 120, 255), (142, 156, 164, 255), (206, 214, 210, 255)]
RUST = [(58, 26, 24, 255), (112, 42, 30, 255), (166, 64, 40, 255), (214, 104, 60, 255), (246, 170, 112, 255)]
GOLD = [(72, 44, 24, 255), (140, 88, 34, 255), (206, 144, 48, 255), (246, 202, 96, 255), (255, 240, 178, 255)]


def sheet(name):
    image = Image.open(HERE / name).convert('RGBA')
    image.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return image


def save(image, name):
    image.save(HERE / name, lossless=True, quality=100, method=6)
    print(name, image.size)


def outline(image, color=INK):
    """Contorno oscuro de un píxel, como el del resto de sprites."""
    src, out = image.load(), image.copy()
    px = out.load()
    for y in range(image.height):
        for x in range(image.width):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = x + dx, y + dy
                if 0 <= a < image.width and 0 <= b < image.height and src[a, b][3]:
                    px[x, y] = color
                    break
    return out


# ── Patrullera insignia ──
def build(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), HERE / f'{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def flagship():
    rear = sheet('delta-patrulleras.webp').crop((180, 0, 360, 220))
    px = rear.load()
    for y in range(rear.height):
        for x in range(rear.width):
            r, g, b, a = px[x, y]
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if a and s > .6 and (h < .05 or h > .94):
                # El rojo de la flota pasa a negro naval, con una banda dorada a la altura de la regala.
                band = 146 <= y <= 153
                nh, ns, nv = (.115, .72, min(1, v * 1.45)) if band else (.61, .34, v * .62)
                px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(nh, ns, nv)) + (a,)
    # La caja 13 y los dos cañones de popa, modelados con volumen.
    rear = build('build-estructuras').cargo(rear)
    page = Image.new('RGBA', (360, 220))
    page.paste(rear, (0, 0))
    # Averiada: chapa ennegrecida, agujeros y brasas.
    hurt, rng = rear.copy(), random.Random(13)
    hp, d = hurt.load(), ImageDraw.Draw(hurt)
    for _ in range(26):
        cx, cy, r = rng.randint(24, 156), rng.randint(60, 190), rng.randint(3, 8)
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if 0 <= x < 180 and 0 <= y < 220 and hp[x, y][3] and (x - cx) ** 2 + (y - cy) ** 2 <= r * r - rng.randint(0, r * 2):
                    q = hp[x, y]
                    hp[x, y] = (q[0] * 2 // 5, q[1] * 2 // 5, q[2] * 2 // 5, 255)
    for cx, cy in ((46, 160), (126, 150), (98, 178), (70, 74), (140, 118)):
        if hp[cx, cy][3]:
            d.ellipse((cx - 5, cy - 4, cx + 5, cy + 4), fill=INK)
            d.ellipse((cx - 3, cy - 2, cx + 3, cy + 2), fill=RUST[2])
            d.rectangle((cx - 1, cy, cx + 1, cy + 1), fill=GOLD[3])
    page.paste(hurt, (180, 0))
    save(page, 'patrullera-insignia-2.webp')


# ── Peligros del Contramaestre ──
CELL = 40


def barrel(i):
    """Barril visto por la tapa: el borde queda quieto y giran el tapón, la marca y los golpes."""
    image = Image.new('RGBA', (CELL, CELL))
    px, d, turn = image.load(), ImageDraw.Draw(image), i * math.pi / 4
    for y in range(CELL):
        for x in range(CELL):
            dx, dy = x - 19.5, y - 19.5
            r = math.hypot(dx, dy)
            if r > 15:
                continue
            light = (-dx * .5 - dy * .8) / 15
            if r > 12.4:
                px[x, y] = STEEL[max(1, min(4, int(2.4 + light * 2)))]
            elif r > 11.2:
                px[x, y] = INK
            else:
                a = math.atan2(dy, dx) - turn
                stripe = abs(math.sin(a)) * r < 2.3
                px[x, y] = (GOLD if stripe else RUST)[max(1, min(4, int(2.3 + light * 1.6)))]
    for radius, a, size, color in ((7.4, 1.3, 2, STEEL[4]), (7.4, 1.3, 1, STEEL[0]), (7, -1.9, 1, RUST[0]), (8, -2.3, 1, RUST[0])):
        x, y = 19.5 + math.cos(turn + a) * radius, 19.5 + math.sin(turn + a) * radius
        d.rectangle((round(x - size), round(y - size), round(x + size), round(y + size)), fill=color)
    return outline(image)


def wrench(i):
    """La misma llave que empuña en su hoja, girada de 45 en 45 grados."""
    image = Image.new('RGBA', (160, 160))
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((44, 71, 118, 89), 6, fill=STEEL[2])
    d.rectangle((48, 73, 114, 77), fill=STEEL[4])
    d.rectangle((48, 84, 114, 88), fill=STEEL[1])
    for cx, face in ((36, -1), (124, 1)):
        d.ellipse((cx - 21, 59, cx + 21, 101), fill=STEEL[2])
        d.arc((cx - 19, 61, cx + 19, 99), 180, 330, fill=STEEL[4], width=5)
        d.arc((cx - 19, 61, cx + 19, 99), 20, 160, fill=STEEL[1], width=5)
        d.polygon([(cx + face * 24, 66), (cx - face * 2, 74), (cx - face * 2, 86), (cx + face * 24, 94)], fill=(0, 0, 0, 0))
    small = image.rotate(-45 * i, Image.Resampling.BICUBIC).resize((CELL, CELL), Image.Resampling.BOX)
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a >= 120 else 0))
    return outline(small)


def wave(i):
    """La onda del pisotón: chispas y polvo que ruedan por la chapa. El suelo es la última fila."""
    image, rng = Image.new('RGBA', (CELL, CELL)), random.Random(5)
    d = ImageDraw.Draw(image)
    for k in range(9):
        u = (k / 9 + i / 8) % 1
        x, h = 5 + k * 3.6, 5 + 17 * math.sin(math.pi * u)
        ramp = GOLD if k % 3 else RUST
        d.polygon([(x - 3, 39), (x + 4, 39), (x + 5 * u, 39 - h)], fill=ramp[2])
        d.polygon([(x - 1, 39), (x + 2, 39), (x + 4 * u, 39 - h * .62)], fill=GOLD[4])
    for _ in range(9):
        u, x = (rng.random() + i / 8) % 1, rng.randint(2, 37)
        d.rectangle((x, 34 - u * 28, x + 1, 35 - u * 28), fill=GOLD[3] if u < .6 else (150, 130, 108, 255))
    return image


def hazards():
    page = Image.new('RGBA', (CELL * 8, CELL * 4))
    for row, paint in enumerate((barrel, wrench, wave, build('build-estructuras').hook)):
        for i in range(8):
            page.paste(paint(i), (CELL * i, CELL * row))
    save(page, 'torre-peligros-8.webp')


# ── Vapor a presión ──
def steam():
    w, h, tones = 48, 132, [(255, 255, 250, 238), (214, 226, 226, 214), (160, 178, 186, 176), (112, 128, 142, 120)]
    page = Image.new('RGBA', (w * 8, h))
    for i in range(8):
        image = Image.new('RGBA', (w, h))
        px = image.load()
        for y in range(h):
            up = 1 - y / h
            half = 4 + 17 * up ** .7
            for x in range(w):
                t = i / 8 * math.tau
                bend = 3.2 * up * math.sin(up * 9 - t)
                edge = abs(x - 23.5 - bend) / half
                rough = .20 * math.sin(x * .8 + y * .33 + 2 * t) + .16 * math.sin(y * .52 - x * .4 + 3 * t) + .1 * math.sin(x * 1.7 - y * .9 + t)
                k = edge + rough * (.4 + up) + max(0, up - .72) * 2.6
                if k < 1:
                    px[x, y] = tones[min(3, int(max(0, k) * 2.6 + up * 1.3))]
        page.paste(image, (w * i, 0))
    save(page, 'vapor-torre-8.webp')


if __name__ == '__main__':
    flagship()
    hazards()
    steam()
