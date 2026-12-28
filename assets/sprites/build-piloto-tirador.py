"""Piezas de quien apunta: el piloto de la misión 4 y el cañón del mini tanque.

No pinta nada nuevo: recorta los dibujos de la moto, del mini tanque y del submarino que
ya usa el juego. El juego los vuelve a montar girando el brazo (o el cañón) hacia la mira.

  python assets/sprites/build-piloto-tirador.py

Escribe piloto-tirador.webp y piloto-tirador.js, con el sitio de cada pieza.
"""
import json
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
pieces = {}


def cell(name, box):
    return Image.open(HERE / name).convert('RGBA').crop(box)


def mask(size, *polygons):
    m = Image.new('L', size, 0)
    for p in polygons:
        ImageDraw.Draw(m).polygon(p, fill=255)
    return np.array(m) > 0


def keep(image, where):
    a = np.array(image)
    a[~where] = 0
    return Image.fromarray(a)


def erase(image, where):
    return keep(image, ~where)


def lengthen(arm, x, reach):
    """Prolonga la manga hacia el hombro con su reflejo: el torso solo tapa el final."""
    a = np.array(arm)
    for d in range(reach):
        fade = 1 - .28 * d / reach
        a[:, x - 1 - d] = a[:, x + d]
        a[:, x - 1 - d, :3] = a[:, x - 1 - d, :3] * fade
    return Image.fromarray(a)


def grip(base, lamp, k):
    """Puño del manillar, que en los demás dibujos queda bajo el guante."""
    robot = cell('motos-robot-luchador-v2.png', (1329, 0, 1772, 443))
    box = (241, 223, 282, 241)
    part = robot.crop(box).resize((round(41 * k), round(18 * k)), Image.LANCZOS)
    out = Image.new('RGBA', base.size)
    out.alpha_composite(part, (round(lamp[0] + (box[0] - 313) * k), round(lamp[1] + (box[1] - 254) * k)))
    out.alpha_composite(base)
    return out


def tidy(image, least=60):
    """Quita las motas sueltas que deja el recorte."""
    a = np.array(image)
    todo = a[..., 3] > 20
    a[~todo] = 0
    h, w = todo.shape
    for y0, x0 in zip(*np.nonzero(todo)):
        if not todo[y0, x0]:
            continue
        todo[y0, x0] = False
        group = [(y0, x0)]
        for y, x in group:
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < h and 0 <= u < w and todo[v, u]:
                    todo[v, u] = False
                    group.append((v, u))
        if len(group) < least:
            for y, x in group:
                a[y, x] = 0
    return Image.fromarray(a)


def add(form, part, image, **data):
    image = tidy(image)
    box = image.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    pieces[form, part] = (image.crop(box), box, data)


def soldier():
    full = cell('motos-carretera-v3.webp', (768, 0, 1152, 345))
    size = full.size
    torso = mask(size, [(74, 28), (218, 28), (218, 86), (204, 99), (201, 118), (187, 121), (183, 142),
                        (226, 141), (236, 152), (234, 171), (206, 173), (184, 171), (178, 177), (112, 177), (107, 167), (74, 167)])
    reach = mask(size, [(183, 121), (200, 119), (203, 106), (248, 106), (256, 104), (270, 105), (277, 106),
                        (284, 108), (281, 125), (277, 138), (252, 139), (210, 142), (183, 142)])
    gun = mask(size, [(250, 80), (352, 80), (352, 121), (283, 121), (277, 108), (262, 104), (254, 106)])
    base = erase(full, torso | reach | gun)
    add('soldier', 'base', grip(base, (283, 178), .928))
    add('soldier', 'torso', keep(full, torso), axis=145)
    # La cara tapa media manga: se completa con la mitad de abajo.
    arm = np.array(keep(full, reach & ~gun))
    for y in range(107, 124):
        arm[y, 183:204] = arm[248 - y, 183:204]
        arm[y, 183:204, :3] = np.minimum(255, arm[y, 183:204, :3] * 1.12)
    add('soldier', 'arm', lengthen(Image.fromarray(arm), 186, 24), pivot=(168, 124), hand=(268, 113))
    return dict(center=192, floor=335, scale=104 / 360)


def zombie():
    full = cell('motos-personajes-acciones-v2.png', (418, 836, 836, 1204))
    size = full.size
    torso = mask(size, [(94, 36), (240, 36), (240, 78), (226, 90), (221, 99), (221, 116), (207, 118), (207, 134), (203, 148),
                        (256, 146), (263, 156), (261, 172), (206, 172), (188, 171), (182, 178), (108, 179), (94, 168)])
    reach = mask(size, [(221, 96), (308, 96), (330, 66), (356, 66), (356, 84), (346, 84), (340, 92), (336, 104), (340, 112),
                        (352, 118), (352, 132), (334, 130), (314, 122), (270, 131), (221, 133)])
    fingers = mask(size, [(335, 84), (358, 84), (358, 100), (346, 100), (337, 98)])
    glare = np.array(full).astype(int)
    glare = (glare[..., 2] > glare[..., 0] + 45) & (np.arange(size[0]) > 316)
    base = erase(full, torso | mask(size, [(204, 60), (418, 60), (418, 134), (204, 146)], [(0, 0), (12, 0), (12, 368), (0, 368)]))
    add('zombie', 'base', grip(base, (317, 180), .987))
    add('zombie', 'torso', keep(full, torso), axis=147)
    add('zombie', 'arm', lengthen(keep(full, (reach | fingers) & ~glare), 224, 34), pivot=(194, 115), hand=(343, 100))
    return dict(center=209, floor=362, scale=104 / 383)


def robot():
    full = cell('motos-robot-luchador-v2.png', (1329, 0, 1772, 443))
    size = full.size
    ball = mask(size, [(167, 184), (173, 177), (182, 174), (191, 177), (196, 185), (196, 193), (207, 194), (238, 196), (280, 198),
                       (292, 191), (316, 191), (316, 223), (282, 224), (240, 226), (208, 223), (194, 214), (180, 206), (170, 200)])
    far = mask(size, [(221, 166), (282, 166), (304, 152), (332, 152), (332, 186), (300, 190), (258, 196), (221, 198)])
    torso = mask(size, [(120, 112), (232, 112), (232, 146), (226, 156), (225, 172), (220, 181), (220, 196), (208, 200), (208, 232),
                        (205, 243), (156, 245), (146, 246), (120, 232)])
    a = np.array(keep(full, torso))
    # Bajo el brazo de delante sigue el chaleco: se rellena con sus cartucheras.
    hole = ball & torso & (np.arange(size[0]) > 181)
    for y, x in zip(*np.nonzero(hole)):
        s = a[min(240, y + 24), x] if y < 217 else a[y + 12, x]
        a[y, x] = s if s[3] > 200 and x < 206 else 0
    base = erase(full, torso | (far | ball))
    add('robot', 'base', base)
    add('robot', 'torso', Image.fromarray(a), axis=178)
    add('robot', 'arm', keep(full, ball), pivot=(181, 190), hand=(303, 206))
    add('robot', 'far', lengthen(keep(full, far), 224, 26), pivot=(202, 183), hand=(318, 170))
    return dict(center=221.5, floor=431, scale=104 / 388)


def hero():
    full = cell('caidas-moto-v4.webp', (0, 784, 192, 896))
    head = mask(full.size, [(78, 13), (103, 13), (102, 30), (97, 38), (91, 37), (87, 33), (85, 29), (79, 28)])
    add('hero', 'base', erase(full, head))
    # La cabeza es la del reparto con su antifaz (build-centella.py), del tamaño que llevan los demás en la moto.
    spec = importlib.util.spec_from_file_location('centella', HERE / 'build-centella.py')
    centella = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(centella)
    face = centella.ink(centella.FACE.resize((38, round(38 * centella.FACE.height / centella.FACE.width)), Image.Resampling.LANCZOS), 0)
    top = Image.new('RGBA', full.size)
    top.alpha_composite(face, (72, 40 - face.height))
    add('hero', 'torso', top, axis=89, pivot=(89, 36), eyes=(98, 30))
    return dict(center=96, floor=104, scale=1)


def tank():
    sheet = Image.open(HERE / 'base-tanque-12.webp').convert('RGBA')
    size = (256, 192)
    barrel = mask(size, [(159, 62), (236, 62), (236, 100), (159, 98)])
    turret = mask(size, [(82, 26), (135, 26), (135, 57), (150, 57), (155, 66), (161, 70), (161, 92), (156, 100),
                         (84, 100), (71, 93), (69, 80), (78, 64)])
    hulls = Image.new('RGBA', (256 * 12, 192))
    for i in range(12):
        hulls.paste(erase(sheet.crop((i * 256, 0, i * 256 + 256, 192)), barrel | turret), (i * 256, 0))
    first = sheet.crop((0, 0, 256, 192))
    pieces['tank', 'base'] = (hulls, (0, 0, 256, 192), dict(frames=12))
    add('tank', 'torso', keep(first, turret), axis=116)
    # El cañón entra en la torreta: al levantarlo no asoma su base.
    add('tank', 'arm', lengthen(keep(first, barrel & ~turret), 163, 18), pivot=(149, 82), hand=(233, 82))
    blast = cell('mini-tanque-submarino-v1.png', (562, 396, 660, 520))
    a = np.array(blast).astype(int)
    blast = erase(blast, a[..., 0] > a[..., 2] + 20)  # la llama del motor del dibujo vecino
    add('tank', 'blast', blast, pivot=(4, 87))
    return dict(center=128, floor=168, scale=.5)


# Eje del cañón en cada cuadro del salto: arranque en la torreta y punta.
SALTO = [((240, 243), (343, 243)), ((601, 214), (703, 210)), ((962, 184), (1066, 171)), ((1324, 161), (1426, 152)),
         ((258, 512), (355, 488)), ((602, 520), (706, 514)), ((968, 549), (1077, 556)), ((1330, 565), (1437, 571)),
         ((264, 912), (367, 921)), ((608, 918), (712, 919)), ((972, 912), (1081, 910)), ((1322, 910), (1424, 908))]


def leap():
    """El mini tanque en el aire: cada cuadro sin su cañón, a la escala de la hoja base."""
    sheet = Image.open(HERE / 'mini-tanque-salto-v1.png').convert('RGBA')
    a = np.array(sheet).copy()
    rows, boxes = [0, 400, 770, 1086], []
    for i in range(12):
        x0, x1, y0, y1 = i % 4 * 362, i % 4 * 362 + 362, rows[i // 4], rows[i // 4 + 1]
        ys, xs = np.nonzero(a[y0 + 2:y1 - 2, x0 + 2:x1 - 2, 3] > 200)
        boxes.append((x0 + 2 + xs.min(), y0 + 2 + ys.min(), x0 + 3 + xs.max(), y0 + 3 + ys.max()))
    # La boca del cuadro 8 invade el borde del 9.
    a[870:950, 360:372] = 0
    sheet = Image.fromarray(a)
    k = 105 / (boxes[11][2] - boxes[11][0]) * 2
    wide, high = 240, 190
    strip, roots = Image.new('RGBA', (wide * 12, high)), []
    for i, ((ax, ay), (bx, by)) in enumerate(SALTO):
        l, t, r, b = boxes[i]
        d = np.array([bx - ax, by - ay]) / np.hypot(bx - ax, by - ay)
        n = np.array([-d[1], d[0]])
        corners = [tuple(np.array([ax, ay]) + d * u + n * v) for u, v in ((7, -32), (130, -32), (130, 34), (52, 34), (52, 28), (7, 28))]
        frame = erase(sheet, mask(sheet.size, corners)).crop((l, t, r, b))
        frame = tidy(frame, 12).resize((round((r - l) * k), round((b - t) * k)), Image.LANCZOS)
        strip.paste(frame, (i * wide + wide // 2 - frame.width // 2, high - frame.height))
        root = np.array([ax, ay]) - d * 16
        roots.append([round(float((root[0] - (l + r) / 2) * k + wide / 2), 1), round(float((root[1] - b) * k + high), 1)])
    pieces['leap', 'base'] = (strip, (0, 0, wide, high), dict(frames=12, roots=roots))
    return dict(center=wide / 2, floor=high, scale=.5)


def sub():
    sheet = Image.open(HERE / 'submarinos-abismo-8.webp').convert('RGBA')
    size = (192, 128)
    barrel = mask(size, [(130, 28), (182, 28), (182, 56), (151, 54), (140, 52), (134, 52)])
    turret = mask(size, [(58, 0), (117, 0), (117, 23), (126, 23), (131, 30), (134, 34), (134, 52), (128, 53), (58, 53)])
    hulls = Image.new('RGBA', (192 * 8, 128))
    for i in range(8):
        hulls.paste(erase(sheet.crop((i * 192, 0, i * 192 + 192, 128)), barrel | turret), (i * 192, 0))
    first = sheet.crop((0, 0, 192, 128))
    pieces['sub', 'base'] = (hulls, (0, 0, 192, 128), dict(frames=8))
    add('sub', 'torso', keep(first, turret))
    add('sub', 'arm', lengthen(keep(first, barrel & ~turret), 135, 14), pivot=(124, 43), hand=(173, 43))
    return dict(center=96, floor=64, scale=118 / 192)


def main():
    forms = {f.__name__: f() for f in (soldier, zombie, robot, hero, tank, leap, sub)}
    width, x, y, row, places = 3072, 0, 0, 0, {}
    for key, (image, _, _) in sorted(pieces.items(), key=lambda kv: -kv[1][0].height):
        if x + image.width > width:
            x, y, row = 0, y + row + 2, 0
        places[key] = (x, y)
        x += image.width + 2
        row = max(row, image.height)
    sheet = Image.new('RGBA', (width, y + row))
    out = {f: dict(center=d['center'], floor=d['floor'], scale=round(d['scale'], 5)) for f, d in forms.items()}
    for (form, part), (image, box, data) in pieces.items():
        px, py = places[form, part]
        sheet.paste(image, (px, py))
        wide = image.width // data.get('frames', 1)
        out[form][part] = dict(rect=[px, py, wide, image.height], at=[box[0], box[1]], **data)
    sheet.save(HERE / 'piloto-tirador.webp', 'WEBP', lossless=True, quality=100, method=6)
    lines = ',\n'.join('  %s:%s' % (f, json.dumps(d, separators=(',', ':'))) for f, d in out.items())
    (ROOT / 'piloto-tirador.js').write_text(
        "(function(root){\n 'use strict';\n // Lo escribe assets/sprites/build-piloto-tirador.py: no editar a mano.\n"
        " // Medidas en píxeles del dibujo de origen; `scale` las pasa a unidades del nivel.\n"
        " const parts={\n" + lines + "\n };\n if(typeof module!=='undefined'&&module.exports)module.exports=parts;else root.ArcadePilotParts=parts;\n"
        "})(typeof window!=='undefined'?window:globalThis);\n", encoding='utf8', newline='\n')
    print(sheet.size)


if __name__ == '__main__':
    main()
