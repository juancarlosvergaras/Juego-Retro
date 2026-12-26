"""Piezas de las escenas de historia, modeladas o pintadas con el mismo volumen que los fondos.

    python assets/sprites/build-historia-piezas.py [nodriza tanques]

  nave-nodriza-16.webp   la nave del cliente del Consorcio vista desde abajo: 16 cuadros de 376×132
                         (8 por fila). El casco es el de la nave que cruza el cielo de la misión 07
  tanques-lote-09.webp   cápsulas de la misión 07: 48 celdas de 112×190, doce cuadros por fila.
                         El armazón sale de la cápsula pintada en nave-alienigena-v1 y las copias,
                         de la figura jugable, vistas a través del líquido
"""
import math
import random
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, glow, noise, grain, blend, _hash  # noqa: E402

HERE = Path(__file__).parent
WORLDS = HERE.parent / 'worlds'
INK = (14, 11, 24)


def save(image, name, colors=None):
    if colors:
        a = image.getchannel('A')
        image = image.convert('RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
        image.putalpha(a)
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=6)
    print(name, image.size, (HERE / name).stat().st_size)


def sheet(cells, cols, name, colors=None):
    w, h = cells[0].size
    out = Image.new('RGBA', (w * cols, h * math.ceil(len(cells) / cols)))
    for i, cell in enumerate(cells):
        out.paste(cell, (i % cols * w, i // cols * h))
    save(out, name, colors)


# ── Nave nodriza ──
def chitin(base, plate=17, seed=5):
    """Caparazón: placas irregulares con junta oscura, canto claro y picaduras."""
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, 0] / plate, p[:, 2] / plate * 1.25 + p[:, 1] / plate * .7
        iu, iv = np.floor(u), np.floor(v)
        best, second, who = np.full(len(u), 9.), np.full(len(u), 9.), np.zeros(len(u))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                cu, cv = iu + a, iv + b
                d = np.hypot(cu + .15 + .7 * _hash(cu, cv, seed) - u, cv + .15 + .7 * _hash(cu, cv, seed + 1) - v)
                near = d < best
                second = np.where(near, best, np.minimum(second, d))
                who = np.where(near, _hash(cu, cv, seed + 2), who)
                best = np.where(near, d, best)
        edge = second - best
        c = base * (.72 + .5 * who)[:, None] * (.8 + .4 * grain(p[:, 0] / 5, p[:, 2] / 5 + p[:, 1] / 4, seed + 4))[:, None]
        c = blend(c, base * 1.75 + 26, (.2 - edge) * 6 * (edge > .085))
        return np.where((edge < .085)[:, None], c * .26, c)
    return mat


SHIP = (376, 132)
HALF = [(696, 94), (740, 106), (757, 112), (757, 72), (766, 74), (761, 0), (776, 0), (802, 30), (832, 90), (854, 134), (900, 148), (1000, 186), (1011, 188), (1017, 122),
        (1026, 124), (1038, 196), (1054, 204), (1039, 42), (1050, 48), (1086, 110), (1117, 214), (1146, 254), (1180, 262), (1250, 294), (1257, 231), (1269, 250), (1302, 320), (1360, 344), (1500, 414),
        (1498, 428), (1345, 440), (1200, 418), (1120, 410), (1000, 402), (930, 372), (860, 334), (772, 316), (738, 300), (696, 306)]


def hull():
    """La nave que cruza el cielo del nivel 7, aislada de su cielo, completada en espejo y sin la bruma."""
    art = Image.open(WORLDS / 'mission-07/nave-alienigena-v1.png').convert('RGB').crop((620, 0, 1380, 300))
    zone = Image.new('L', art.size, 0)
    ImageDraw.Draw(zone).polygon([(x / 2, y / 2) for x, y in HALF], fill=255)
    a = np.array(art).astype(float)
    solid = np.array(zone) > 0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # Fuera la bruma azul: la luz de cada punto se lleva a los morados de la cubierta cercana.
    light = np.clip((.4 * r + .4 * g + .2 * b - 30) / 82, 0, 1)
    steps = np.array(((20, 14, 34), (38, 28, 58), (62, 48, 86), (92, 76, 120), (134, 118, 162), (190, 176, 210)), float)
    at = light * 5
    low = np.floor(at).clip(0, 4).astype(int)
    c = steps[low] + (steps[low + 1] - steps[low]) * (at - low)[..., None]
    lamp = (g > r * 1.45) & (g > 95) & (np.arange(a.shape[1]) < 660)
    c = np.where(lamp[..., None], np.array((120, 240, 246.)), c)
    wing = Image.fromarray(np.dstack([c, solid * 255.]).astype(np.uint8), 'RGBA').crop((348, 0, 752, 232))
    big = Image.new('RGBA', (560, 420))
    big.paste(wing, (60, 90))
    big = big.rotate(13, Image.Resampling.BICUBIC, center=(60, 150))
    k = .43
    big = big.resize((round(560 * k), round(420 * k)), Image.Resampling.LANCZOS)
    cut = round(60 * k) + 1
    big = big.crop((cut, 0, big.width, big.height))
    full = Image.new('RGBA', SHIP)
    full.alpha_composite(big, (SHIP[0] // 2, 0), (0, 14))
    full.alpha_composite(big.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((max(0, big.width - SHIP[0] // 2), 14, big.width, big.height)), (max(0, SHIP[0] // 2 - big.width), 0))
    return full


def eye(i):
    """Quilla con el ojo de la nave: aros, iris que late y tobera del haz."""
    power = .5 + .5 * math.sin(i / 16 * math.tau)
    s = Scene(96, 84, (48, 36), yaw=0, pitch=-24, sun=(-.42, .8, .42), warm=(1.12, .98, 1.12), cool=(.4, .38, .62), rim=(.5, .95, 1.1))
    plate, dark = chitin((104, 84, 136), 9, 41), chitin((52, 42, 76), 7, 33)
    s.grid([[(x * w, y, 8 + 13 * w * math.sin(a)) for a in np.linspace(-.4, math.pi + .4, 13) for x in (math.cos(a) * 17,)] for y, w in ((20, .5), (12, 1), (2, 1.45), (-8, 1.42), (-18, 1.0), (-26, .6))], plate)
    for side in (-1, 1):
        s.tube((side * 20, 8, 14), (side * 27, -14, 18), 4.4, dark, r2=3)
        s.tube((side * 27, -14, 18), (side * 15, -31, 20), 3, plate, r2=.8)
    s.ring((0, -3, 27), (0, -.3, 1), 13.5, 3.6, plate, steps=26)
    s.ring((0, -4, 29), (0, -.3, 1), 9.4, 1.9, dark, steps=22)
    s.ball((0, -3.4, 25), 8.4, glow((40 + 50 * power, 176 + 50 * power, 196 + 46 * power)))
    s.ball((0, -5, 31), 3.4 + 1.3 * power, glow((226, 255, 255)))
    s.tube((0, -24, 14), (0, -33, 16), 6, dark, r2=8.4)
    s.tube((0, -33, 16), (0, -34.4, 16), 6.6, glow((110 + 90 * power, 240, 246)))
    return s.finish(60, INK)


def mother(i):
    a = np.array(hull()).astype(float)
    solid = a[..., 3] > 120
    # Las ventanas del casco se encienden en una onda que sale del ojo hacia las puntas.
    yy, xx = np.mgrid[0:SHIP[1], 0:SHIP[0]]
    far = np.abs(xx - SHIP[0] / 2)
    lamp = np.zeros_like(solid)
    for y, a0, a1, step in ((70, 36, 88, 6), (85, 34, 70, 5), (77, 112, 136, 6), (74, 76, 104, 9), (86, 118, 146, 7)):
        lamp |= (yy == y + (far - a0) // 26) & (far >= a0) & (far < a1) & ((far - a0) % step < 2) & (_hash(far // step, yy * 0, 3) > .16)
    lamp &= solid
    wave = .5 + .5 * np.cos((far / 46 - i / 16) * math.tau)
    out = np.where(lamp[..., None], np.array((58, 168, 190.)) + np.array((170, 87, 65.)) * wave[..., None], a[..., :3] * 1.12 + 3)
    # El ojo ilumina el vientre.
    fall = np.clip(1 - np.hypot(xx - SHIP[0] / 2, (yy - 74) * 1.2) / 74, 0, 1) ** 2 * (.35 + .25 * math.sin(i / 16 * math.tau))
    out = out + fall[..., None] * np.array((20, 120, 130.))
    page = np.zeros((SHIP[1], SHIP[0], 4), np.uint8)
    page[..., :3], page[..., 3] = np.clip(out, 0, 255), solid * 255
    ring = np.zeros_like(solid)
    for d in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        ring |= np.roll(solid, d, (0, 1))
    ring &= ~solid
    page[ring] = (*INK, 255)
    page = Image.fromarray(page, 'RGBA')
    page.alpha_composite(eye(i), (SHIP[0] // 2 - 48, 34))
    return page


# ── Cápsulas del lote 09 ──
CELL, GLASS = (112, 190), (31, 33, 82, 150)
IDLE = (62, 29, 145, 174)
FRAMES = 12


def shell():
    """Armazón de una cápsula del fondo del nivel, sin su inquilino y a tamaño de sala."""
    art = Image.open(WORLDS / 'mission-07/nave-alienigena-v1.png').convert('RGB').crop((86, 574, 252, 878))
    page = art.resize((round(art.width * CELL[1] / art.height), CELL[1]), Image.Resampling.LANCZOS).convert('RGBA')
    # Fuera del armazón solo queda la silueta: cúpula, montantes, tuberías y base.
    zone = Image.new('L', page.size, 0)
    d = ImageDraw.Draw(zone)
    d.polygon([(12, 2), (92, 2), (97, 10), (96, 24), (86, 34), (86, 122), (95, 118), (101, 128), (101, 189), (3, 189), (2, 128), (9, 116), (18, 122), (18, 34), (7, 24), (6, 10)], fill=255)
    page.putalpha(zone)
    out = Image.new('RGBA', CELL)
    out.paste(page, ((CELL[0] - page.width) // 2, 0))
    return out


def ink(page):
    """Contorno de tinta de un píxel alrededor de lo dibujado."""
    a = np.array(page)
    solid = a[..., 3] > 110
    ring = np.zeros_like(solid)
    for d in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        ring |= np.roll(solid, d, (0, 1))
    # `roll` da la vuelta: lo que toca un borde no asoma por el contrario.
    ring[0] &= solid[1]
    ring[-1] &= solid[-2]
    a[..., 3] = solid * 255
    a[ring & ~solid] = (*INK, 255)
    return Image.fromarray(a, 'RGBA')


def figure(height):
    """Cap en reposo, sin contorno grueso y a la altura pedida."""
    art = Image.open(HERE / 'soldado-v2.png').convert('RGBA').crop(IDLE)
    art = art.crop(art.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox())
    return art.resize((round(art.width * height / art.height), height), Image.Resampling.LANCZOS)


def tank(cell):
    kind, i = divmod(cell, FRAMES)
    beat = i / FRAMES * math.tau
    x0, y0, x1, y1 = GLASS
    w, h = x1 - x0, y1 - y0
    yy, xx = np.mgrid[0:CELL[1], 0:CELL[0]].astype(float)
    # Cilindro: cantos encendidos, centro hondo y luz que cae desde la cúpula.
    u, v = (xx - (x0 + x1) / 2) / (w / 2), (yy - y0) / h
    # Esquinas redondeadas del cristal.
    corner = np.hypot(np.clip(np.abs(u) * w / 2 - (w / 2 - 8), 0, None), np.clip(np.abs(yy - (y0 + y1) / 2) - (h / 2 - 7), 0, None) * 1.1)
    glass = (np.abs(u) <= 1) & (v >= 0) & (v <= 1) & (corner <= 8)
    lamp = .92 + .08 * math.sin(beat)
    if kind == 3:
        lamp = .2 + .1 * (i in (2, 3, 7))
    ripple = noise(xx / 7 + 3 * math.sin(beat), yy / 12 + 40, 3) * .5 + .5 * noise(xx / 4, yy / 9 - 2 * math.cos(beat) + 9, 6)
    k = (.34 + .34 * np.abs(u) ** 3 + .5 * np.clip(1 - v * 1.7, 0, 1) ** 2 + .16 * np.clip(v - .8, 0, 1) * 5 + .12 * (ripple - .5)) * lamp
    k = np.where(np.abs(np.abs(u) - .62) < .035, k + .1, k)
    k = np.clip(np.floor(k * 11 + .5) / 11, 0, 1)[..., None]
    fluid = np.array((8, 40, 58.)) * (1 - k) + np.array((98, 226, 232.)) * k
    page = np.array(shell()).astype(float)
    page[..., :3] = np.where(glass[..., None], fluid, page[..., :3])
    page[..., 3] = np.where(glass, 255, page[..., 3])
    page = Image.fromarray(np.clip(page, 0, 255).astype(np.uint8), 'RGBA')
    rng = random.Random(90 + kind)
    cx = (x0 + x1) // 2
    if kind < 3:
        size = (34, 58, 64)[kind]
        body = figure(size)
        a = np.array(body).astype(float)
        solid = a[..., 3] > 120
        by, bx = np.mgrid[0:body.height, 0:body.width]
        tone = (a[..., 0] * .35 + a[..., 1] * .45 + a[..., 2] * .2) / 255
        deep = np.array((10, 46, 62.)) + tone[..., None] * np.array((60, 150, 158.))
        # Cuanto más acabada está la copia, más color propio conserva tras el líquido.
        own = (.0, .34, .72)[kind]
        a[..., :3] = deep * (1 - own) + (a[..., :3] * np.array((.74, .98, 1.02)) + np.array((2, 16, 20))) * own
        # La luz entra por los cantos del cristal: filo claro a los dos lados.
        side = solid & (~np.roll(solid, 1, 1) | ~np.roll(solid, -1, 1))
        a[side, :3] = a[side, :3] * .6 + np.array((60, 150, 156.)) * .4
        fade = np.full(solid.shape, 235.)
        if kind == 0:
            fade[:] = 150
        if kind == 1:
            # De la cintura para abajo todavía se está formando: pierde cuerpo en jirones.
            loss = np.clip((by / body.height - .5) / .5, 0, 1)
            fade = np.where(noise(bx / 3.2, by / 4.2 + i * 0, 12) < loss * .95, 40, 235 - 60 * loss)
        a[..., 3] = np.where(solid, fade, 0)
        body = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
        lift = 2.4 * math.sin(beat)
        top = round((98, 92, 88)[kind] - body.height / 2 + lift)
        d = ImageDraw.Draw(page)
        # Cables desde la cúpula: ondean con el líquido y se clavan en la mochila y el casco.
        for n, (at, to, tone) in enumerate(((cx - 13, cx - 9, (18, 62, 78)), (cx + 11, cx + 5, (24, 76, 92)), (cx - 4, cx - 2, (14, 50, 66)))):
            last = None
            for y in range(y0 + 4, top + (8, 4, 3)[n] + (4 if kind else 6)):
                q = (y - y0) / max(1, top - y0)
                x = at + (to - at) * q + 2.2 * math.sin(q * 5 + beat + n * 2) * math.sin(min(1, q) * math.pi)
                d.rectangle((round(x), y, round(x) + 1, y), fill=tone)
                if y % 4 == 0:
                    d.point((round(x), y), fill=(92, 190, 200))
        page.alpha_composite(body, (cx - body.width // 2 + (2 if kind == 2 else 0), top))
        # Halo dentro del propio pecho de la copia sin terminar.
        if kind < 2:
            glowy = np.array(page).astype(float)
            r = np.hypot(xx - cx, (yy - top - body.height * .42) * 1.1)
            glowy[..., :3] += np.clip(1 - r / (13 - 3 * kind), 0, 1)[..., None] ** 1.6 * np.array((70, 120, 110.)) * (.7 + .3 * math.sin(beat * 2)) * glass[..., None]
            page = Image.fromarray(np.clip(glowy, 0, 255).astype(np.uint8), 'RGBA')
    else:
        # Rota: queda una corona de cristal arriba y otra abajo, el hueco a oscuras y los cables colgando.
        d = ImageDraw.Draw(page)
        up = [(x0 + 1, 58), (37, 50), (41, 66), (46, 47), (52, 60), (57, 45), (62, 70), (67, 52), (73, 62), (77, 49), (x1 - 1, 64)]
        low = [(x0 + 1, 122), (36, 130), (41, 116), (47, 133), (54, 124), (60, 135), (66, 119), (72, 131), (77, 121), (x1 - 1, 128)]
        a = np.array(page).astype(float)
        gap = Image.new('L', CELL, 0)
        ImageDraw.Draw(gap).polygon(up + low[::-1], fill=255)
        hole = np.array(gap) > 0
        back = np.array((14, 12, 26.)) + np.array((22, 18, 34.)) * (noise(xx / 5, yy / 9, 4) > .5)[..., None] + np.array((6, 34, 42.)) * np.clip(v, 0, 1)[..., None]
        a[hole, :3] = back[hole]
        page = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
        d = ImageDraw.Draw(page)
        d.line(up, fill=(196, 250, 250))
        d.line([(x, y - 1) for x, y in up], fill=(86, 176, 188))
        d.line(low, fill=(196, 250, 250))
        d.line([(x, y + 1) for x, y in low], fill=(86, 176, 188))
        for n, at in enumerate((cx - 11, cx + 2, cx + 12)):
            for y in range(y0 + 4, 84 + n * 9):
                q = (y - y0) / 60
                x = at + 2.6 * q * math.sin(beat + n * 1.7)
                d.rectangle((round(x), y, round(x) + 1, y), fill=(34, 28, 52))
                if y % 4 == 0:
                    d.point((round(x), y), fill=(108, 92, 146))
            # Chispa en la punta de los cables cortados y gota que cae.
            tip = (round(x), 84 + n * 9)
            if (i + n * 4) % FRAMES < 2:
                d.line((tip[0] - 3, tip[1], tip[0] + 4, tip[1]), fill=(255, 236, 170))
                d.line((tip[0], tip[1] - 3, tip[0], tip[1] + 4), fill=(255, 255, 240))
            q = ((i + n * 5) % FRAMES) / FRAMES
            d.rectangle((tip[0], tip[1] + 3 + round(q * q * 44), tip[0] + 1, tip[1] + 5 + round(q * q * 44)), fill=(74, 200, 212))
    d = ImageDraw.Draw(page)
    if kind < 3:
        # Burbujas en bucle: cada una recorre el tanque un número entero de veces.
        for n in range(15):
            q = (rng.random() + i / FRAMES * rng.choice((1, 1, 2))) % 1
            x = x0 + 5 + rng.random() * (w - 11) + 1.6 * math.sin(q * 9 + n)
            y = y1 - 5 - q * (h - 14)
            if n % 3:
                d.point((round(x), round(y)), fill=(176, 246, 246))
            else:
                d.rectangle((round(x), round(y), round(x) + 1, round(y) + 1), fill=(120, 224, 230))
                d.point((round(x), round(y)), fill=(238, 255, 255))
        # Reflejos fijos del cristal.
        d.line((x0 + 5, y0 + 13, x0 + 5, y1 - 40), fill=(170, 244, 244))
        d.line((x0 + 7, y0 + 13, x0 + 7, y0 + 38), fill=(120, 220, 226))
        d.line((x1 - 5, y0 + 52, x1 - 5, y1 - 14), fill=(132, 228, 232))
    # Pinzas del armazón por delante del cristal.
    frame = shell()
    for box in ((42, 24, 49, 40), (63, 24, 70, 40), (42, 136, 49, 153), (63, 136, 70, 153)):
        page.paste(frame.crop(box), box[:2])
    # Chapa del lote, atornillada a la base.
    d.rectangle((39, 163, 74, 177), fill=INK)
    d.rectangle((40, 164, 73, 176), fill=(150, 104, 46) if kind < 3 else (96, 62, 44))
    d.rectangle((41, 165, 72, 175), fill=(226, 176, 78) if kind < 3 else (140, 92, 58))
    d.line((41, 175, 72, 175), fill=(168, 116, 50) if kind < 3 else (98, 60, 42))
    for x in (42, 71):
        d.point((x, 170), fill=INK)
    word(d, '09-' + '1374'[kind], 46, 167, (42, 24, 18))
    return ink(page)


DIGITS = {'0': '111 101 101 101 111', '9': '111 101 111 001 111', '1': '010 110 010 010 111', '7': '111 001 001 010 010',
          '3': '111 001 011 001 111', '4': '101 101 111 001 001', '-': '000 000 111 000 000'}


def word(d, text, x, y, color):
    """Rotulación de 3×5 en trazo ancho."""
    for i, char in enumerate(text):
        for row, line in enumerate(DIGITS[char].split()):
            for col, on in enumerate(line):
                if on == '1':
                    d.rectangle((x + i * 5 + col, y + row, x + i * 5 + col, y + row), fill=color)


def main():
    todo = sys.argv[1:] or ['nodriza', 'tanques']
    with Pool() as pool:
        if 'nodriza' in todo:
            sheet(pool.map(mother, range(16)), 8, 'nave-nodriza-16.webp', 150)
    if 'tanques' in todo:
        sheet([tank(c) for c in range(4 * FRAMES)], FRAMES, 'tanques-lote-09.webp', 180)


if __name__ == '__main__':
    main()
