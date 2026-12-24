"""Texturas pintadas del Puerto Cobalto (especial 04) y panorámica del cielo.

    python assets/sprites/build-puerto-texturas.py

  worlds/puerto-texturas.webp   42 losetas de 256 px (6 × 7) que el motor 3D reparte en capas
  worlds/puerto-cielo.webp      media vuelta de horizonte, sin costura entre sus extremos

El motor (puerto-motor.js) lee el alfa con doble sentido: 0 es hueco, 255 es materia y los valores
intermedios son luz propia. Las chapas se pintan en gris: el color lo pone cada pieza y el óxido,
que es cálido, lo conserva.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
N = 256
Y, X = np.mgrid[0:N, 0:N].astype(float)
LAYERS = []


def h(ix, iy, seed):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 144665) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


def noise(px, py, seed=0, x=None, y=None):
    """Ruido suave que se repite cada loseta; `px`, `py` son las celdas por lado."""
    u, v = (X if x is None else x) / N * px, (Y if y is None else y) / N * py
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu, v - iv
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    at = lambda a, b: h(np.mod(iu + a, px), np.mod(iv + b, py), seed)
    return (at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv


def grain(px, py, seed=0):
    return .55 * noise(px, py, seed) + .3 * noise(px * 2, py * 2, seed + 7) + .15 * noise(px * 5, py * 5, seed + 13)


def rgb(*c):
    return np.array(c, float)


def fill(c):
    return np.ones((N, N, 1)) * rgb(*c)


def mix(a, b, k):
    return a + (np.asarray(b, float) - a) * np.clip(k, 0, 1)[..., None]


def lit(c, k):
    return c * k[..., None]


def rust(c, amount, seed, streak=True):
    k = noise(40, 5, seed) * .62 + noise(16, 3, seed + 2) * .5 if streak else grain(9, 9, seed)
    tone = rgb(132, 66, 34) * (.62 + .7 * grain(30, 30, seed + 5))[..., None]
    c = mix(c, tone, (k - (1.02 - amount)) * 7)
    chip = grain(14, 14, seed + 9)
    return mix(c, rgb(92, 52, 36), (chip - (.86 - amount * .25)) * 14)


def add(name, c, a=None, steps=22):
    """Reduce la gama a escalones, como en los sprites, y guarda la capa."""
    c = np.clip(c, 0, 255)
    c = np.round(c / 255 * steps) / steps * 255
    a = np.full((N, N), 255.) if a is None else a
    LAYERS.append((name, np.dstack([c, np.clip(a, 0, 255)]).astype(np.uint8)))


def font(size, face='bahnschrift.ttf'):
    return ImageFont.truetype('C:/Windows/Fonts/' + face, size)


def letters(text, box, size, face='bahnschrift.ttf'):
    im = Image.new('L', (box[2] - box[0], box[3] - box[1]))
    d = ImageDraw.Draw(im)
    f = font(size, face)
    while d.textlength(text, f) > im.width - 6:
        size -= 1
        f = font(size, face)
    d.text((im.width / 2, im.height / 2), text, 255, f, 'mm', stroke_width=1)
    out = np.zeros((N, N))
    out[box[1]:box[3], box[0]:box[2]] = np.array(im) / 255
    return (out > .45).astype(float)


def rect(x0, y0, x1, y1):
    return ((X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)).astype(float)


def bevel(c, x0, y0, x1, y1, light=1.3, dark=.55, w=2):
    c = lit(c, 1 + (light - 1) * np.maximum(rect(x0, y0, x1, y0 + w), rect(x0, y0, x0 + w, y1)))
    return lit(c, 1 + (dark - 1) * np.maximum(rect(x0, y1 - w, x1, y1), rect(x1 - w, y0, x1, y1)))


# ── 0 a 4 · Contenedores y chapa ──
def corrugated():
    p = np.mod(X, 32)
    shade = np.select([p < 11, p < 15, p < 27, p < 31], [1.0, 1.26, .80, .50], .62)
    c = lit(fill((186, 188, 192)), shade * (.9 + .2 * grain(10, 8, 3)))
    c = lit(c, 1 - .34 * np.clip((Y - 176) / 80, 0, 1) - .22 * np.clip((22 - Y) / 22, 0, 1))
    c = rust(c, .36, 21)
    for y0, y1 in ((0, 9), (247, 256)):
        k = rect(0, y0, N, y1)
        c = mix(c, lit(fill((150, 150, 156)), .8 + .3 * grain(20, 4, 5)), k)
        c = lit(c, 1 + .35 * rect(0, y0, N, y0 + 2) - .5 * rect(0, y1 - 2, N, y1))
    return c


def doors():
    c = lit(fill((176, 178, 184)), .88 + .22 * grain(8, 8, 31))
    for y in range(26, 240, 44):
        c = lit(c, 1 + .25 * rect(0, y, N, y + 3) - .3 * rect(0, y + 3, N, y + 7))
    c = rust(c, .42, 33)
    c = lit(c, 1 - .72 * rect(126, 0, 130, N))
    for x in (36, 88, 164, 216):
        rod = rect(x, 0, x + 7, N)
        c = mix(c, lit(fill((206, 208, 214)), np.select([X - x < 2, X - x < 5], [1.1, .82], .5)), rod)
        for y in (16, 92, 168, 232):
            k = rect(x - 6, y, x + 13, y + 9)
            c = bevel(mix(c, rgb(120, 122, 132), k), x - 6, y, x + 13, y + 9)
    for x in (44, 172):
        k = rect(x, 134, x + 42, 142)
        c = mix(lit(c, 1 - .4 * rect(x, 142, x + 42, 146)), rgb(214, 214, 220), k)
        c = lit(c, 1 - .4 * rect(x, 139, x + 42, 142))
    c = mix(c, rgb(238, 232, 214), rect(140, 44, 158, 60) + rect(228, 60, 246, 84))
    t = letters('CPKU 471 930 4', (134, 6, 252, 22), 15)
    c = mix(c, rgb(238, 238, 236), t)
    t = letters('45 G1', (196, 24, 252, 38), 13)
    c = mix(c, rgb(238, 238, 236), t)
    k = np.clip(8 - np.minimum(np.minimum(X, N - 1 - X), np.minimum(Y, N - 1 - Y)), 0, 1)
    return lit(c, 1 - .5 * k)


def roof():
    p = np.mod(Y, 32)
    c = lit(fill((150, 152, 160)), np.select([p < 4, p < 16, p < 20], [1.18, 1, .7], .92) * (.84 + .3 * grain(9, 9, 41)))
    return rust(c, .4, 43, False)


def plate():
    c = lit(fill((182, 184, 190)), .84 + .3 * grain(8, 8, 51))
    return rust(c, .32, 53)


def panels():
    c = lit(fill((172, 176, 184)), .84 + .28 * grain(8, 8, 61))
    for x in (0, 128):
        for y in (0, 128):
            c = bevel(c, x, y, x + 128, y + 128, 1.35, .42, 3)
            for u in range(12, 128, 26):
                for v in (8, 118):
                    d = np.hypot(X - x - u, Y - y - v)
                    c = lit(c, 1 + .5 * (d < 2.4) - .35 * ((d >= 2.4) & (d < 4)))
                    d = np.hypot(X - x - v, Y - y - u)
                    c = lit(c, 1 + .5 * (d < 2.4) - .35 * ((d >= 2.4) & (d < 4)))
    return rust(c, .34, 63)


add('chapa', corrugated())
add('puertas', doors())
add('techo', roof())
add('pintura', plate())
add('paneles', panels())


# ── 5 a 9 · Suelos y hormigón ──
def cracks(c, seed, amount=.03):
    a = np.abs(noise(5, 5, seed, X + 26 * noise(7, 7, seed + 1), Y + 26 * noise(7, 7, seed + 2)) - .5)
    b = noise(3, 3, seed + 4)
    k = np.clip((amount - a) * 60, 0, 1) * (b > .5)
    return lit(c, 1 - .5 * k)


def asphalt():
    c = lit(fill((92, 92, 106)), .8 + .3 * grain(6, 6, 71) + .22 * (h(X // 2, Y // 2, 72) - .5))
    c = mix(c, rgb(52, 50, 66), (noise(3, 3, 74) - .62) * 5 * .8)
    return cracks(c, 75)


def slab():
    c = lit(fill((150, 146, 150)), .82 + .28 * grain(7, 7, 81) + .1 * (h(X // 2, Y // 2, 82) - .5))
    c = mix(c, rgb(86, 78, 86), (noise(4, 4, 84) - .66) * 5)
    joint = np.minimum(np.mod(X, 128), np.mod(Y, 128))
    c = lit(c, np.select([joint < 2, joint < 4], [.42, 1.2], 1))
    return cracks(c, 85)


def wall():
    c = lit(fill((158, 154, 158)), .8 + .3 * grain(6, 6, 91))
    c = mix(c, rgb(84, 74, 82), (noise(26, 3, 93) * .7 + noise(9, 2, 94) * .5 - .78) * 4)
    c = lit(c, 1 - .35 * (np.mod(Y, 128) < 2) + .15 * ((np.mod(Y, 128) >= 2) & (np.mod(Y, 128) < 4)))
    for x in (32, 160):
        for y in (32, 96, 160, 224):
            d = np.hypot(X - x, Y - y)
            c = lit(c, 1 - .5 * (d < 4))
    return cracks(c, 95, .02)


def hazard():
    k = np.mod(X + Y, 64) < 32
    c = np.where(k[..., None], rgb(232, 178, 58), rgb(44, 40, 52)) * (.84 + .26 * grain(8, 8, 101))[..., None]
    c = rust(c, .3, 103, False)
    return lit(c, 1 + .3 * (Y < 4) - .4 * (Y > 250))


def yard():
    """Losa del patio con la marca amarilla de carril en el borde izquierdo."""
    c = slab()
    k = rect(12, 0, 34, N) * (grain(16, 16, 111) < .66)
    return mix(c, rgb(222, 170, 62) * (.8 + .3 * grain(9, 9, 112))[..., None], k * .9)


add('asfalto', asphalt())
add('losa', slab())
add('muro', wall())
add('peligro', hazard())
add('patio', yard())


# ── 10 a 15 · Oficinas ──
def cladding():
    c = lit(fill((206, 178, 156)), .86 + .2 * grain(7, 7, 121))
    c = lit(c, 1 - .3 * (np.mod(Y, 64) < 2) + .14 * ((np.mod(Y, 64) >= 2) & (np.mod(Y, 64) < 4)) - .2 * (np.mod(X, 128) < 2))
    return mix(c, rgb(116, 84, 80), (noise(28, 3, 123) * .7 + noise(9, 2, 124) * .5 - .84) * 4)


def frame(c, a, tone=(74, 76, 92)):
    """Marco de ventana con parteluz y alféizar sobre lo que ya haya dibujado."""
    k = 1 - rect(16, 14, 240, 232) + rect(122, 14, 134, 232) + rect(16, 84, 240, 94)
    k = np.clip(k, 0, 1)
    c = mix(c, lit(fill(tone), .9 + .2 * grain(9, 9, 131)), k)
    for x0, x1 in ((16, 122), (134, 240)):
        for y0, y1 in ((14, 84), (94, 232)):
            c = lit(c, 1 + .5 * rect(x0 - 3, y0 - 3, x0, y1 + 3) + .5 * rect(x0 - 3, y1, x1 + 3, y1 + 3) - .45 * rect(x0, y0, x1, y0 + 4) - .35 * rect(x0, y0, x0 + 4, y1))
    c = mix(c, rgb(176, 162, 160), rect(0, 236, N, 248))
    c = lit(c, 1 - .5 * rect(0, 246, N, 252) + .2 * rect(0, 236, N, 239))
    return c, np.where(k > .5, 255, a)


def window_on():
    c = mix(fill((255, 208, 128)), rgb(236, 142, 80), Y / 300)
    c = lit(c, .86 + .22 * grain(5, 5, 141))
    # Persiana a media altura, archivadores y una lámpara.
    c = lit(c, 1 - .3 * ((Y < 74) & (np.mod(Y, 8) < 3)))
    c = mix(c, rgb(120, 66, 62), rect(30, 150, 84, 232) + rect(178, 170, 236, 232))
    c = lit(c, 1 - .4 * (rect(30, 176, 84, 179) + rect(30, 204, 84, 207) + rect(178, 198, 236, 201)))
    d = np.hypot((X - 104) / 1.6, Y - 34)
    c = mix(c, rgb(255, 246, 214), (26 - d) / 18)
    return frame(c, np.full((N, N), 150.))


def window_off():
    c = mix(fill((60, 62, 104)), rgb(178, 92, 118), (Y - 30) / 300)
    c = lit(c, .8 + .3 * grain(4, 4, 151))
    band = np.mod(X * .8 + Y, 190)
    c = mix(c, rgb(196, 156, 190), ((band > 20) & (band < 52)) * .34 + ((band > 62) & (band < 70)) * .3)
    return frame(c, np.full((N, N), 255.))


def brick():
    row = np.floor(Y / 16)
    u = X + np.mod(row, 2) * 16
    c = fill((158, 88, 76)) * (.7 + .5 * h(np.mod(np.floor(u / 32), 8), row, 161))[..., None]
    c = lit(c, .86 + .24 * grain(16, 16, 163))
    j = np.minimum(np.mod(Y, 16), np.mod(u, 32))
    return np.where((j < 2)[..., None], c * .5, np.where((j < 4)[..., None], c * 1.16, c))


def curtain():
    c, a = fill((40, 48, 84)), np.full((N, N), 255.)
    for i in range(4):
        for j in range(4):
            on = h(np.array(i), np.array(j), 175) > .62
            k = rect(i * 64 + 4, j * 64 + 4, i * 64 + 60, j * 64 + 60)
            if on:
                c = mix(c, mix(fill((255, 206, 126)), rgb(220, 128, 84), np.mod(Y, 64) / 70), k)
                a = np.where(k > 0, 165, a)
                c = mix(c, rgb(112, 62, 66), rect(i * 64 + 12 + j * 5, j * 64 + 34, i * 64 + 30 + j * 5, j * 64 + 60))
            else:
                c = mix(c, mix(fill((58, 66, 116)), rgb(170, 92, 132), np.mod(Y, 64) / 90), k)
                band = np.mod(X + Y + i * 40, 110)
                c = mix(c, rgb(196, 162, 200), k * ((band > 16) & (band < 34)) * .4)
    m = np.minimum(np.mod(X, 64), np.mod(Y, 64))
    c = np.where((m < 4)[..., None], rgb(112, 112, 130) * np.where(m < 2, 1.15, .7)[..., None], c)
    return c, a


def shutter():
    p = np.mod(Y, 16)
    c = lit(fill((150, 154, 166)), np.select([p < 3, p < 10, p < 13], [1.3, 1, .8], .46) * (.86 + .22 * grain(8, 8, 181)))
    return rust(c, .34, 183)


add('fachada', cladding())
add('ventanaLuz', *window_on())
add('ventana', *window_off())
add('ladrillo', brick())
add('muroCristal', *curtain())
add('persiana', shutter())


# ── 16 a 18 · Piezas caladas ──
def truss():
    a = np.zeros((N, N))
    c = lit(fill((190, 190, 196)), .84 + .26 * grain(10, 10, 191))
    for y0, y1 in ((0, 26), (230, 256)):
        a = np.maximum(a, rect(0, y0, N, y1))
        c = lit(c, 1 + .28 * rect(0, y0, N, y0 + 5) - .45 * rect(0, y1 - 6, N, y1))
    for s in (1, -1):
        d = (X - 128) * s - (Y - 128) * 1.12
        for off in (-128, 128) if s > 0 else (128, -128):
            e = np.abs(np.abs(X - 128) * 1.02 - np.abs(256 - Y) * .56)
    # Diagonales en V invertida y montante.
    e = np.abs(np.abs(np.mod(X, 256) - 128) - (Y - 14) * .56)
    a = np.maximum(a, e < 11)
    c = lit(c, 1 + .25 * (e < 3) - .35 * ((e > 7) & (e < 11)))
    m = np.minimum(X, N - X)
    a = np.maximum(a, m < 10)
    for x, y in ((128, 20), (4, 240), (252, 240)):
        d = np.hypot(X - x, Y - y)
        a = np.maximum(a, d < 24)
        c = lit(c, 1 + .4 * (np.abs(np.mod(d, 14) - 7) < 1.4) * (d < 22))
    return rust(c, .34, 193, False), a * 255


def railing():
    c = lit(fill((214, 210, 206)), .9 + .16 * grain(8, 8, 201))
    a = np.zeros((N, N))
    for y, w in ((6, 16), (96, 11), (176, 11)):
        a = np.maximum(a, rect(0, y, N, y + w))
        c = lit(c, 1 + .2 * rect(0, y, N, y + 4) - .45 * rect(0, y + w - 5, N, y + w))
    for x in (0, 122):
        a = np.maximum(a, rect(x, 6, x + 13, N))
        c = lit(c, 1 - .4 * rect(x + 8, 22, x + 13, N))
    a = np.maximum(a, rect(0, 232, N, N))
    c = mix(c, rgb(232, 178, 58), rect(0, 232, N, N) * .8)
    return rust(c, .26, 203), a * 255


def fence():
    k = np.minimum(np.abs(np.mod(X + Y, 32) - 16), np.abs(np.mod(X - Y, 32) - 16))
    a = (k < 2.6).astype(float)
    c = lit(fill((176, 180, 190)), 1 - .3 * (k > 1.4))
    for y in (0, 248):
        a = np.maximum(a, rect(0, y, N, y + 9))
    a = np.maximum(a, rect(0, 0, 11, N))
    c = lit(c, 1 + .2 * rect(0, 0, 4, N) - .35 * rect(7, 0, 11, N))
    return c, a * 255


add('celosia', *truss())
add('baranda', *railing())
add('malla', *fence())


# ── 19 a 23 · Barco, madera, agua y peldaños ──
def hull():
    c = lit(fill((66, 74, 98)), .84 + .28 * grain(6, 6, 211))
    low = np.clip((Y - 178) / 4, 0, 1)
    c = mix(c, lit(fill((150, 58, 52)), .82 + .3 * grain(6, 6, 213)), low)
    c = mix(c, rgb(226, 220, 206), rect(0, 172, N, 179))
    for y in (0, 86):
        c = lit(c, 1 + .3 * rect(0, y, N, y + 3) - .4 * rect(0, y + 3, N, y + 6))
    c = lit(c, 1 - .35 * (np.mod(X, 128) < 3))
    return rust(c, .4, 215)


def deck():
    c = lit(fill((92, 122, 112)), .8 + .32 * grain(7, 7, 221))
    p, q = np.mod(X, 128), np.mod(Y, 128)
    c = lit(c, 1 - .4 * ((p < 3) | (q < 3)) + .2 * (((p >= 3) & (p < 6)) | ((q >= 3) & (q < 6))))
    d = (np.mod(X + Y, 32) < 3) & (np.mod(X - Y, 32) < 16) | (np.mod(X - Y, 32) < 3) & (np.mod(X + Y, 32) >= 16)
    c = lit(c, 1 + .14 * d)
    return rust(c, .38, 223, False)


def wood():
    row = np.floor(X / 42.7)
    c = fill((176, 120, 74)) * (.76 + .4 * h(row, row * 0, 231))[..., None]
    c = lit(c, .78 + .4 * noise(36, 4, 233))
    p = np.mod(X, 42.7)
    c = lit(c, np.select([p < 3, p < 6], [.36, 1.2], 1))
    for y in (22, 220):
        k = rect(0, y, N, y + 24)
        c = mix(lit(c, 1 - .45 * rect(0, y + 24, N, y + 29)), rgb(150, 98, 60) * (.8 + .4 * noise(4, 60, 235))[..., None], k)
        c = lit(c, 1 + .25 * rect(0, y, N, y + 3))
        for x in range(12, 256, 42):
            c = lit(c, 1 - .7 * (np.hypot(X - x, Y - y - 12) < 3.2))
    return c


def water():
    u = X + 20 * noise(4, 4, 241)
    a = noise(6, 14, 243, u) * .6 + noise(12, 26, 244, u) * .4
    c = mix(fill((30, 58, 96)), rgb(66, 120, 150), (a - .4) * 3)
    c = mix(c, rgb(150, 206, 214), (a - .70) * 9)
    c = mix(c, rgb(20, 36, 72), (.36 - a) * 6)
    return c


def treads():
    p = np.mod(Y, 32)
    c = lit(fill((150, 152, 164)), np.select([p < 5, p < 9], [1.32, .5], .86) * (.86 + .22 * grain(9, 9, 251)))
    c = lit(c, 1 - .45 * ((np.mod(X, 16) < 7) & (p > 12) & (p < 27)))
    return rust(c, .3, 253, False)


add('casco', hull())
add('cubierta', deck())
add('madera', wood())
add('agua', water())
add('peldanos', treads())


# ── 24 a 26 · Rótulos: cuatro bandas de 256 × 64 por loseta ──
def signs(rows):
    c, a = fill((40, 46, 70)), np.full((N, N), 255.)
    for i, (text, back, ink, glow) in enumerate(rows):
        y = i * 64
        k = rect(0, y, N, y + 64)
        c = mix(c, lit(fill(back), .9 + .16 * grain(8, 8, 260 + i)), k)
        c = mix(c, rgb(*ink), rect(5, y + 5, 251, y + 59) - rect(8, y + 8, 248, y + 56))
        t = letters(text, (12, y + 6, 244, y + 58), 44)
        c = mix(lit(c, 1 - .5 * np.roll(t, (2, 2), (0, 1))), rgb(*ink), t)
        if glow:
            a = np.where(t > 0, 170, a)
        c = lit(c, 1 + .3 * rect(0, y, N, y + 3) - .4 * rect(0, y + 61, N, y + 64))
    return c, a


add('rotulosA', *signs([('AUTORIDAD PORTUARIA', (44, 60, 104), (255, 226, 160), True), ('PATIO 7', (196, 138, 44), (40, 34, 44), False), ('PELIGRO · CARGA', (156, 44, 42), (252, 236, 214), False), ('MUELLE 3', (36, 92, 98), (236, 244, 236), True)]))
add('rotulosB', *signs([('PUERTO COBALTO', (36, 42, 74), (128, 232, 255), True), ('REINA DE HIERRO', (52, 60, 84), (238, 232, 216), False), ('ADUANA', (52, 74, 66), (244, 236, 214), True), ('SALIDA', (30, 108, 74), (236, 255, 240), True)]))


def brands():
    c, a = fill((244, 242, 236)), np.zeros((N, N))
    for i, text in enumerate(('CONSORCIO', 'MERIDIAN', 'HALCÓN', 'NAVEMAR')):
        t = letters(text, (4, i * 64 + 4, 252, i * 64 + 60), 58)
        a = np.maximum(a, t)
    a = a * (grain(20, 20, 271) < .70)
    return lit(c, .84 + .2 * grain(8, 8, 273)), a * 255


add('marcas', *brands())


# ── 27 a 35 · Coloso, criatura y objetos ──
def armor():
    c = lit(fill((112, 132, 146)), .78 + .34 * grain(6, 6, 281))
    for x0, y0, x1, y1 in ((0, 0, 160, 96), (160, 0, 256, 160), (0, 96, 96, 256), (96, 96, 160, 256), (160, 160, 256, 256)):
        c = bevel(c, x0, y0, x1, y1, 1.42, .34, 4)
        for u, v in ((x0 + 12, y0 + 12), (x1 - 13, y0 + 12), (x0 + 12, y1 - 13), (x1 - 13, y1 - 13)):
            d = np.hypot(X - u, Y - v)
            c = lit(c, 1 + .5 * (d < 3.4) - .4 * ((d >= 3.4) & (d < 5.4)))
    c = rust(c, .42, 283)
    # Percebes y algas de los años bajo el agua.
    b = grain(12, 12, 285)
    c = mix(c, rgb(86, 122, 74) * (.7 + .6 * noise(40, 14, 286))[..., None], (b - .64) * 10)
    for i in range(46):
        x, y, r = h(np.array(i), np.array(1), 287) * N, h(np.array(i), np.array(2), 288) * N, 3 + 4 * h(np.array(i), np.array(3), 289)
        d = np.hypot(X - x, Y - y)
        c = mix(c, rgb(214, 204, 186), (d < r) * .9)
        c = mix(c, rgb(70, 62, 70), (d < r * .45) * 1.)
    return c


def core():
    d = np.hypot(X - 128, Y - 128)
    c = mix(fill((255, 236, 176)), rgb(255, 122, 52), d / 90)
    c = mix(c, rgb(176, 32, 40), (d - 80) / 60)
    c = lit(c, 1 - .3 * (np.mod(d, 22) < 5) - .25 * (np.mod(np.arctan2(Y - 128, X - 128) * 6, 2) < .3))
    return c, np.full((N, N), 128.)


def hoses():
    p = np.mod(X, 32)
    c = lit(fill((74, 72, 90)), np.select([p < 6, p < 14, p < 24], [.7, 1.5, 1], .36))
    c = lit(c, 1 - .3 * (np.mod(Y, 12) < 4))
    k = rect(64, 0, 96, N) + rect(192, 0, 224, N)
    c = mix(c, c * rgb(1.9, .9, .62), k)
    for y in (40, 168):
        c = bevel(mix(c, rgb(142, 144, 156), rect(0, y, N, y + 16)), 0, y, N, y + 16)
    return c


def palm():
    a, c = np.zeros((N, N)), fill((58, 120, 84))
    u = X / N
    spine = 128 + 40 * (u - .4) ** 2 * 2
    span = 100 * np.sqrt(np.clip(np.sin(np.pi * np.clip(u * .96 + .02, 0, 1)), 0, 1))
    d = np.abs(Y - spine)
    leaf = (d < span) & (np.mod(X + d * .7, 18) < 13)
    a = np.maximum(leaf, d < 5).astype(float)
    c = lit(c, .7 + .6 * (1 - d / 110) + .3 * (np.mod(X + d * .7, 18) < 4))
    return mix(c, rgb(150, 176, 92), (d < 5) * .8), a * 255


def rubber():
    c = lit(fill((58, 56, 68)), .8 + .34 * grain(9, 9, 311))
    p = np.mod(Y + 12 * np.abs(np.mod(X, 64) - 32) / 32, 24)
    return lit(c, np.select([p < 7, p < 10], [.42, 1.5], 1))


def ammo():
    c = lit(fill((98, 108, 70)), .82 + .3 * grain(8, 8, 321))
    c = bevel(c, 0, 0, N, N, 1.4, .4, 8)
    for y in (70, 180):
        c = lit(c, 1 + .3 * rect(0, y, N, y + 4) - .5 * rect(0, y + 4, N, y + 10))
    c = bevel(mix(c, rgb(186, 188, 196), rect(106, 40, 150, 84)), 106, 40, 150, 84, 1.3, .5, 4)
    t = letters('7,62 · 200', (30, 100, 226, 160), 44)
    return rust(mix(c, rgb(238, 218, 150), t), .3, 323)


def canvas():
    c = lit(fill((112, 118, 98)), .7 + .5 * noise(5, 3, 331) + .14 * noise(60, 60, 333))
    fold = np.sin((X + 26 * noise(3, 5, 334)) / N * np.pi * 10)
    c = lit(c, 1 + .22 * fold)
    return lit(c, 1 - .4 * (np.mod(Y, 128) < 3))


def flesh():
    c = mix(fill((122, 62, 150)), rgb(70, 34, 104), np.abs(X - 128) / 128)
    c = lit(c, .78 + .4 * grain(9, 9, 341))
    for y in range(0, 256, 64):
        for x, r in ((96, 15), (160, 15)):
            d = np.hypot(X - x, np.mod(Y - y - 32 + 128, 256) - 128)
            c = mix(c, rgb(214, 168, 214), (d < r) * 1.)
            c = mix(c, rgb(106, 52, 122), (d < r * .55) * 1.)
    a = np.full((N, N), 255.)
    for i in range(10):
        x, y = 14 + 226 * h(np.array(i), np.array(4), 343), h(np.array(i), np.array(5), 344) * N
        if 70 < x < 186:
            x = 40 if x < 128 else 216
        d = np.hypot(X - x, Y - y)
        c = mix(c, rgb(110, 240, 250), (d < 7) * 1.)
        a = np.where(d < 7, 140, a)
    return c, a


def drum():
    c = lit(fill((190, 62, 48)), .84 + .26 * grain(8, 8, 351))
    for y in (0, 80, 166, 244):
        c = lit(c, 1 + .4 * rect(0, y, N, y + 5) - .5 * rect(0, y + 5, N, y + 12))
    k = rect(0, 104, N, 150)
    c = mix(c, np.where((np.mod(X + Y, 48) < 24)[..., None], rgb(236, 186, 66), rgb(46, 40, 50)), k)
    return rust(c, .34, 353)


add('blindaje', armor())
add('nucleo', *core())
add('mangueras', hoses())
add('palma', *palm())
add('goma', rubber())
add('municion', ammo())
add('lona', canvas())
add('carne', *flesh())
add('bidon', drum())

# ── Materiales de los gigantes y de las oficinas ──
def cell(n, seed):
    """Distancia a la semilla más cercana y a la segunda, en una loseta que se repite."""
    a = np.full((N, N), 1e9)
    b = a.copy()
    who = np.zeros((N, N))
    iy, ix = np.mgrid[0:n, 0:n]
    px, py = (ix + .15 + .7 * h(ix, iy, seed)) * N / n, (iy + .15 + .7 * h(ix, iy, seed + 1)) * N / n
    for k, (x, y) in enumerate(zip(px.ravel(), py.ravel())):
        dx, dy = np.abs(X - x), np.abs(Y - y)
        d = np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy))
        nearer = d < a
        b = np.where(nearer, a, np.minimum(b, d))
        who = np.where(nearer, k, who)
        a = np.minimum(a, d)
    return a, b, who


def crystal():
    a, b, who = cell(5, 401)
    c = mix(fill((18, 96, 130)), rgb(66, 214, 236), 1 - a / 40)
    c = mix(c, rgb(214, 255, 255), (1 - a / 15) * 1.2)
    edge = b - a < 4
    return mix(c, rgb(10, 42, 66), edge * 1.), np.where(edge, 255, 140)


def bone():
    a, b, who = cell(7, 411)
    c = lit(fill((222, 206, 200)), .80 + .3 * grain(6, 6, 412))
    c = lit(c, 1 - .30 * np.clip(1 - (b - a) / 7, 0, 1))
    vein = np.abs(noise(6, 5, 413) + .4 * noise(17, 14, 414) - .70)
    c = mix(c, rgb(126, 74, 116), (1 - vein / .035) * .75)
    c = mix(c, rgb(250, 240, 228), (noise(26, 26, 415) - .80) * 5)
    return mix(c, rgb(146, 112, 128), (noise(40, 40, 416) - .80) * 5)


def gold():
    c = lit(fill((214, 158, 62)), .80 + .34 * grain(7, 5, 421))
    y = np.mod(Y, 64)
    c = lit(c, 1 + .30 * (y < 4) - .42 * (y > 58) - .12 * (np.abs(y - 31) < 22) * (np.mod(X + 32 * (Y // 64 % 2), 64) < 5))
    curl = np.abs(np.hypot(np.mod(X, 64) - 32, y - 31) - 14 - 4 * np.sin(np.arctan2(y - 31, np.mod(X, 64) - 32) * 3))
    c = lit(c, 1 - .42 * (curl < 2) + .26 * ((curl >= 2) & (curl < 3.6)))
    c = mix(c, rgb(255, 232, 156), (noise(34, 12, 422) - .82) * 6)
    return mix(c, rgb(92, 54, 48), (grain(9, 9, 423) - .74) * 5)


def steel():
    c = lit(fill((206, 210, 220)), .86 + .2 * grain(5, 5, 431))
    for x0, y0, x1, y1, k in ((0, 0, 160, 118, 1.), (160, 0, 256, 74, .90), (160, 74, 256, 190, 1.07), (0, 118, 96, 256, .93), (96, 118, 160, 256, 1.05), (160, 190, 256, 256, .97)):
        inside = (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)
        edge = np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y))
        c = np.where(inside[..., None], c * k, c)
        c = lit(c, 1 - .55 * (inside & (edge < 2.4)) + .20 * (inside & (edge >= 2.4) & (edge < 5) & (Y - y0 < 6)))
        for px in (x0 + 11, x1 - 11):
            for py in (y0 + 11, y1 - 11):
                d = np.hypot(X - px, Y - py)
                c = lit(c, 1 - .4 * (d < 4.6) + .75 * (d < 3))
    c = mix(c, rgb(108, 112, 126), (noise(18, 7, 432) - .82) * 6)
    scratch = np.abs(np.mod(X * .8 + Y * .35 + 22 * noise(4, 4, 433), 61)) < 1.1
    c = lit(c, 1 + .28 * (scratch & (noise(9, 9, 434) > .62)))
    return rust(c, .20, 435)


def screen():
    c = mix(fill((10, 34, 54)), rgb(20, 74, 98), np.clip(1 - np.hypot(X - 128, Y - 120) / 170, 0, 1))
    for i in range(9):
        y, w = 34 + i * 17, 40 + 96 * h(np.array([i]), np.array([3]), 441)[0]
        c = mix(c, rgb(112, 236, 226), rect(24, y, 24 + w, y + 6) * 1.)
    for i in range(6):
        t = 16 + 70 * h(np.array([i]), np.array([7]), 442)[0]
        c = mix(c, rgb(255, 176, 84), rect(170 + i * 12, 128 - t, 178 + i * 12, 128) * 1.)
    c = mix(c, rgb(255, 96, 84), rect(166, 150, 240, 178) * 1.)
    c = mix(c, rgb(92, 176, 236), rect(0, 0, N, 20) * 1.)
    c = lit(c, 1 - .16 * (np.mod(Y, 4) < 1.5))
    return c, np.full((N, N), 150.)


def poster():
    """Cuatro láminas de pared: plano del puerto, aviso, turnos y mapa."""
    c = lit(fill((226, 214, 188)), .88 + .18 * grain(6, 6, 451))
    im = Image.new('RGB', (N, N), (0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((8, 8, 120, 120), fill=(36, 74, 118))
    for i in range(6):
        d.line((8, 18 + i * 18, 120, 18 + i * 18), fill=(70, 118, 164))
        d.line((18 + i * 18, 8, 18 + i * 18, 120), fill=(70, 118, 164))
    d.polygon([(20, 92), (52, 40), (96, 54), (108, 98)], outline=(226, 240, 250))
    d.rectangle((44, 62, 78, 84), outline=(226, 240, 250))
    d.rectangle((136, 8, 248, 120), fill=(226, 168, 52))
    d.polygon([(192, 24), (232, 96), (152, 96)], fill=(40, 34, 42))
    d.rectangle((188, 48, 196, 74), fill=(226, 168, 52))
    d.rectangle((188, 80, 196, 88), fill=(226, 168, 52))
    d.rectangle((8, 136, 120, 248), fill=(232, 228, 216))
    for i in range(7):
        for j in range(5):
            d.rectangle((14 + j * 21, 146 + i * 14, 30 + j * 21, 154 + i * 14), fill=((196, 74, 62), (74, 118, 160), (206, 200, 186), (92, 146, 96))[(i * 3 + j * 5) % 4])
    d.rectangle((136, 136, 248, 248), fill=(72, 140, 158))
    d.polygon([(136, 206), (170, 186), (188, 160), (222, 170), (248, 152), (248, 248), (136, 248)], fill=(196, 170, 118))
    d.line((150, 150, 200, 226), fill=(196, 58, 50), width=3)
    art = np.array(im).astype(float)
    on = art.sum(2) > 0
    c = np.where(on[..., None], art * (.88 + .18 * grain(9, 9, 452))[..., None], c)
    frame = (np.mod(X, 128) < 8) | (np.mod(X, 128) > 120) | (np.mod(Y, 128) < 8) | (np.mod(Y, 128) > 120)
    return np.where(frame[..., None], rgb(74, 50, 42) * (.8 + .4 * noise(40, 6, 453))[..., None], c)


add('cristal', *crystal())
add('hueso', bone())
add('dorado', gold())
add('acero', steel())
add('pantalla', *screen())
add('laminas', poster())

assert len(LAYERS) == 42, len(LAYERS)
sheet = np.zeros((N * 7, N * 6, 4), np.uint8)
for i, (name, tile) in enumerate(LAYERS):
    # Bajo un hueco el color se rellena: así los niveles de detalle no se manchan de negro.
    y, x = divmod(i, 6)
    sheet[y * N:(y + 1) * N, x * N:(x + 1) * N] = tile
Image.fromarray(sheet).save(HERE.parent / 'worlds/puerto-texturas.webp', quality=88, alpha_quality=100, exact=True, method=6)
print(' '.join(n for n, _ in LAYERS))

# ── Cielo ── La vista del Cénit y, a continuación, su mitad izquierda en espejo: el final enlaza con el principio.
sky = np.array(Image.open(HERE.parent / 'worlds/cielo-cenit.webp').convert('RGB')).astype(float)[:404]
left, fade = sky[:, 760:0:-1], 150
k = np.linspace(0, 1, fade)[None, :, None]
k = k * k * (3 - 2 * k)
band = sky[:, -fade:] * (1 - k) + left[:, :fade] * k
pano = np.concatenate([sky[:, :-fade], band, left[:, fade:]], 1)
im = Image.fromarray(np.clip(pano, 0, 255).astype(np.uint8)).resize((2048, 404), Image.NEAREST)
im.save(HERE.parent / 'worlds/puerto-cielo.webp', quality=90, method=6)
print(im.size)
