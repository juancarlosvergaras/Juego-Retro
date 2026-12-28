"""Espada larga: añade a la hoja de cuchillo y hacha una tercera fila con las mismas ocho posturas del soldado
y una hoja larga en la mano. Escribe la hoja nueva y melee-atlas.js. Uso: python build-espada.py"""
import json, math, os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = 'soldado-cuchillo-hacha-v1.png', 'soldado-cuerpo-a-cuerpo-v2.webp'
sheet = Image.open(os.path.join(HERE, SRC)).convert('RGBA')
FRAMES = [[78, 76, 160, 233, 80.0], [396, 72, 165, 237, 80.0], [689, 76, 189, 233, 85.0], [995, 77, 251, 232, 88.5],
          [61, 369, 276, 230, 90.5], [384, 368, 179, 232, 89.5], [698, 367, 168, 234, 84.0], [1009, 368, 168, 233, 84.0]]
# Guarda (donde la hoja sale del puño), giro de la hoja y si asoma el pomo por el otro lado.
GRIP = [((149, 221), -13, (112, 231)), ((456, 129), 195, None), ((716, 118), 232, None), ((1203, 168), -2, None),
        ((268, 492), 27, None), ((499, 486), 33, None), ((783, 516), -16, (748, 527)), ((1093, 516), -16, (1058, 527))]
LONG, PX, CELL = 208, 3, (660, 435)
INK, DARK, STEEL, LIGHT, EDGE = '#151b1f', '#4d6069', '#8fa3a8', '#cfdadb', '#f6faf2'


def blade(size, at, turn):
    """Se pinta a un tercio y se amplía: así el grano coincide con el del soldado."""
    w, h = size[0] // PX, size[1] // PX
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); a = math.radians(turn); c, s = math.cos(a), math.sin(a)
    # Con el filo siempre hacia abajo o hacia delante.
    up = -1 if c < 0 else 1
    P = lambda u, v: ((at[0] + (u * c - v * up * s)) / PX, (at[1] + (u * s + v * up * c)) / PX)
    poly = lambda pts, tone: d.polygon([P(*p) for p in pts], fill=tone)
    poly([(-2, -13), (LONG - 30, -11), (LONG + 6, 2), (LONG - 20, 13), (-2, 13)], INK)
    poly([(2, -9), (LONG - 30, -7), (LONG - 1, 1), (LONG - 22, 9), (2, 9)], STEEL)
    poly([(2, -9), (LONG - 30, -7), (LONG - 12, -2), (LONG - 40, -2), (2, -3)], DARK)
    poly([(2, 3), (LONG - 40, 3), (LONG - 2, 1), (LONG - 22, 9), (2, 9)], LIGHT)
    poly([(4, 7), (LONG - 24, 7), (LONG - 4, 1), (LONG - 21, 9), (4, 9)], EDGE)
    poly([(10, -2), (LONG * .55, -2), (LONG * .55, 1), (10, 1)], DARK)           # canal
    for u in (LONG * .32, LONG * .7):
        poly([(u, -6), (u + 9, -6), (u + 3, 5), (u - 6, 5)], EDGE)                # reflejos
    poly([(-9, -25), (4, -25), (4, 25), (-9, 25)], INK)                            # guarda de latón
    poly([(-6, -22), (1, -22), (1, 22), (-6, 22)], '#9a7130')
    poly([(-6, -22), (-3, -22), (-3, 14), (-6, 14)], '#e0b65e')
    return im.resize((w * PX, h * PX), Image.NEAREST)


def slash(size, centre, r0, r1, a0, a1):
    w, h = size[0] // PX, size[1] // PX; im = Image.new('RGBA', (w, h)); px = im.load()
    for y in range(h):
        for x in range(w):
            dx, dy = x * PX - centre[0], y * PX - centre[1]; r = math.hypot(dx, dy); a = math.degrees(math.atan2(dy, dx))
            if not a0 <= a <= a1: continue
            u = (a - a0) / (a1 - a0); inner = r1 - (r1 - r0) * u ** 1.4 * (1 - .1 * u)
            if inner < r < r1:
                v = (r - inner) / max(1, r1 - inner); k = .25 + .75 * u
                tone = (255, 255, 250) if v > .72 else (212, 230, 240) if v > .38 else (150, 182, 205)
                if (x + y) % 2 and k * (.35 + v) < .55: continue
                px[x, y] = tone + (int(255 * min(1, k * (.45 + .7 * v))),)
    return im.resize((w * PX, h * PX), Image.NEAREST)


W, H = CELL[0] * 4, sheet.height + CELL[1] * 2
out = Image.new('RGBA', (max(W, sheet.width), H)); out.paste(sheet, (0, 0)); rows, clips = [], []
k = 46 / 233
for i, ((fx, fy, fw, fh, ax), (at, turn, pommel)) in enumerate(zip(FRAMES, GRIP)):
    body = sheet.crop((fx, fy, fx + fw, fy + fh)).copy(); px = body.load()
    if i == 4:  # el tajo corto del cuchillo se cambia por el de la espada
        for y in range(fh):
            for x in range(fw):
                if fx + x > 272 and fy + y < 489: px[x, y] = (0, 0, 0, 0)
    cell = Image.new('RGBA', CELL); ox, oy = 250 - int(ax), CELL[1] - 6 - fh
    if i in (3, 4):
        c = (ox + (118 if i == 4 else 105), oy + 84); cell.alpha_composite(slash(CELL, c, 222, 292, -68, -4 if i == 3 else 27))
    g = (ox + at[0] - fx, oy + at[1] - fy)
    behind = i in (1, 2)
    if behind: cell.alpha_composite(blade(CELL, g, turn))
    cell.alpha_composite(body, (ox, oy))
    if not behind or i == 1:
        cell.alpha_composite(blade(CELL, g, turn))
    if pommel:
        d = ImageDraw.Draw(cell); x, y = ox + pommel[0] - fx, oy + pommel[1] - fy
        for r, t in ((9, INK), (6, '#9a7130'), (3, '#e8c574')): d.rectangle((x - r, y - r, x + r, y + r), fill=t)
    X, Y = (i % 4) * CELL[0], sheet.height + (i // 4) * CELL[1]; out.alpha_composite(cell, (X, Y))
    l, t, r, b = cell.getbbox(); rows.append([X + l, Y + t, r - l, oy + fh - t, None, round(ox + ax - l, 1)])
    a = math.radians(turn); c, s = math.cos(a), math.sin(a); foot = (ox + ax, oy + fh)
    clips.append([[round((g[0] + u * c - v * s - foot[0]) * k, 1), round((g[1] + u * s + v * c - foot[1]) * k, 1)] for u, v in ((-60, -30), (LONG + 12, -30), (LONG + 12, 30), (-60, 30))])
out.save(os.path.join(HERE, OUT), lossless=True, quality=100, method=6)
atlas = os.path.join(HERE, '..', '..', 'melee-atlas.js'); text = open(atlas, encoding='utf-8').read()
old = json.loads(text.split('MELEE_FRAMES=')[1].split(';\n')[0])[:2]
open(atlas, 'w', encoding='utf-8', newline='\n').write('// Filas: cuchillo, hacha y espada larga (build-espada.py).\nwindow.MELEE_FRAMES=' + json.dumps(old + [rows]) + ';\nwindow.MELEE_SCALE=46/233;\n// Lo que la espada baja del cinturón: se recorta aparte cuando las piernas van por su cuenta.\nwindow.SWORD_CLIP=' + json.dumps(clips) + ';\n')
print(out.size, os.path.getsize(os.path.join(HERE, OUT)))
