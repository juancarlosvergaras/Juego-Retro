"""Jefes del Expreso 13 a partir del reparto jugable.

    python assets/sprites/build-tren-reparto.py      (después de build-tren-mobiliario.py)

  tren-maquinista.webp        el capataz cubierto de hollín: 4 claves con llave inglesa (120×98), 4 con las
                              manos libres, y debajo la caída (12 × 164×112)
  tren-pasos-maquinista.webp  marcha de 32 fases × 9 intensidades, igual que el resto del reparto
  tren-revisor.webp, tren-pasos-revisor.webp   el guardián con uniforme carmesí de la compañía
"""
import colorsys
import importlib.util
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from modelo_pixel import grain

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('gait', HERE / 'build-quimera-gait.py')
G = importlib.util.module_from_spec(spec)
spec.loader.exec_module(G)


def hsv(a):
    c = a[..., :3].astype(float) / 255
    hi, lo = c.max(-1), c.min(-1)
    d = np.where(hi > lo, hi - lo, 1)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(hi == r, (g - b) / d % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return np.where(hi > lo, h, 0), np.where(hi > 0, (hi - lo) / np.maximum(hi, 1e-6), 0), hi


def tint(a, mask, tone, gain=1.0, floor=0.0):
    """Repinta conservando la luz de cada píxel."""
    v = hsv(a)[2][mask]
    a[mask, :3] = np.clip(np.array(tone)[None] * (floor + v * gain)[:, None], 0, 255)


def outline(im):
    a = np.array(im)
    a[a[..., 3] < 128] = 0
    a[a[..., 3] > 0, 3] = 255
    solid = a[..., 3] > 0
    dark = solid & (a[..., :3].max(-1) < 66)
    bright = solid & ~dark
    near = np.zeros_like(solid)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        near |= np.roll(np.roll(bright, dx, 1), dy, 0)
    a[near & ~solid] = (20, 16, 24, 255)
    return Image.fromarray(a)


def specks(im, least=14):
    """Quita los restos sueltos: grupos de píxeles que no llegan a `least`."""
    a = np.array(im)
    todo = a[..., 3] > 0
    while todo.any():
        group, stack = [], [tuple(np.argwhere(todo)[0])]
        todo[stack[0]] = False
        while stack:
            y, x = stack.pop()
            group.append((y, x))
            for j in range(max(0, y - 1), min(todo.shape[0], y + 2)):
                for i in range(max(0, x - 1), min(todo.shape[1], x + 2)):
                    if todo[j, i]:
                        todo[j, i] = False
                        stack.append((j, i))
        if len(group) < least:
            for p in group:
                a[p] = 0
    return Image.fromarray(a)


def bare(cell, areas):
    """Borra el bate de una clave: gris claro dentro de la zona y el perfil que queda suelto."""
    a = np.array(cell)
    zone = Image.new('1', cell.size)
    for poly in areas:
        ImageDraw.Draw(zone).polygon(poly, fill=1)
    zone = np.array(zone)
    h, s, v = hsv(a)
    a[zone & (s < .2) & (v > .22)] = 0
    for _ in range(3):
        solid = a[..., 3] > 0
        colour = solid & (hsv(a)[2] > .3)
        near = np.zeros_like(solid)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                near |= np.roll(np.roll(colour, dx, 1), dy, 0)
        a[zone & solid & ~near & (hsv(a)[2] <= .3)] = 0
    return outline(specks(Image.fromarray(a)))


def soot(cell, seed=0, goggles=None, standing=False):
    """Mono azul ennegrecido, puños rojos sucios, gorra de rayas con gafas de latón y piel tiznada."""
    a = np.array(outline(cell))
    h, s, v = hsv(a)
    solid = a[..., 3] > 0
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(float)
    hat = solid & (h > 38) & (h < 62) & (s > .3)
    if standing:
        hat |= solid & (y < 32) & (h > 30) & (h < 70) & (v > .6) & ~((h < 34) & (s > .3))
    skin = solid & (h > 10) & (h < 30) & (s > .3) & (v > .55)
    boots = solid & (h >= 27) & (h < 40) & (s > .3) & (v < .78) & ~skin
    if standing:
        boots = solid & (y > 76) & (h < 60) & (s > .25)
        skin &= ~boots & ~hat
    else:
        boots = solid & (h >= 28.5) & (h < 40) & (s > .4) & ~hat
        skin &= ~boots
    cloth = solid & (h > 140) & (h < 215) & (s >= .2)
    cuff = solid & (s < .2) & (v > (.42 if standing else .55)) & ((h > 60) | (not standing))
    tint(a, cloth, (118, 124, 166), 1.12, .02)
    tint(a, cuff, (176, 62, 52), .9)
    tint(a, boots, (104, 88, 92), .9)
    tint(a, hat, (92, 100, 134), .78, .06)
    stripe = hat & (np.mod(np.round(x + (y - y[hat].mean() if hat.any() else 0) * .12), 4) < 1)
    a[stripe, :3] = np.clip(a[stripe, :3] * 1.7 + 12, 0, 255)
    grime = grain(x / 5 + seed, y / 5, 11)
    smear = skin & (grime > .56)
    a[smear, :3] = (a[smear, :3] * np.array((.5, .47, .52))).astype(np.uint8)
    a[skin & ~smear, :3] = (a[skin & ~smear, :3] * np.array((.9, .86, .84))).astype(np.uint8)
    grease = cloth & (grain(x / 6, y / 6 + seed, 23) > .6)
    a[grease, :3] = (a[grease, :3] * .56).astype(np.uint8)
    out = Image.fromarray(a)
    if goggles:
        d = ImageDraw.Draw(out)
        gx, gy, angle = goggles
        up = (np.cos(np.radians(angle)), np.sin(np.radians(angle)))
        for k in (-4, 4):
            cx, cy = gx + up[0] * k, gy + up[1] * k
            d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(26, 20, 26, 255))
            d.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=(206, 154, 74, 255))
            d.ellipse((cx - 2, cy - 2, cx + 2, cy + 2), fill=(112, 176, 190, 255))
            d.point((cx - 1, cy - 1), fill=(236, 250, 250, 255))
    return out


def with_wrench(cell, grip, angle, size=.86):
    tool = Image.open(HERE / 'tren-objetos.webp').convert('RGBA').crop((0, 0, 72, 32))
    tool = tool.resize((round(72 * size), round(32 * size)), Image.NEAREST)
    pad = Image.new('RGBA', (170, 170))
    # El mango queda en el centro del lienzo: gira alrededor del puño.
    pad.paste(tool, (85 - round(20 * size), 85 - tool.height // 2))
    pad = pad.rotate(angle, Image.NEAREST)
    page = Image.new('RGBA', cell.size)
    page.alpha_composite(pad.crop((85 - grip[0], 85 - grip[1], 85 - grip[0] + cell.width, 85 - grip[1] + cell.height)))
    page.alpha_composite(cell)
    return page


def pack(image, colors=256):
    alpha = image.getchannel('A').point(lambda v: 255 if v > 127 else 0)
    out = image.convert('RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(alpha)
    return out


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=5)
    print(name, image.size, (HERE / name).stat().st_size)


def crimson(im):
    a = np.array(im.convert('RGBA'))
    h, s, v = hsv(a)
    solid = a[..., 3] > 0
    cloth = solid & (h > 205) & (h < 262) & (s > .18) & (v > .13)
    tint(a, cloth, (232, 60, 62), 1.02, .02)
    trim = cloth & (v > .43)
    a[trim, :3] = np.clip(np.array((244, 176, 92))[None] * (v[trim] * 1.35)[:, None], 0, 255)
    return Image.fromarray(a)


if __name__ == '__main__':
    keys = Image.open(HERE / 'quimera-armados-claves.webp').convert('RGBA')
    areas = [[[(30, 6), (51, 6), (51, 42), (30, 42)], [(44, 56), (53, 56), (53, 63), (44, 63)]], [[(34, 6), (57, 6), (57, 31), (34, 31)], [(24, 36), (34, 36), (34, 46), (24, 46)]],
             [[(85, 38), (119, 38), (119, 56), (85, 56)]], [[(67, 60), (104, 60), (104, 88), (67, 88)]]]
    # Gafas sobre la visera y puño que sostiene la llave en cada clave (posición y giro).
    glasses = [(66, 26, 5), (66, 27, 5), (68, 26, 5), (67, 30, 8)]
    grips = [((45, 45), 102), ((40, 36), 62), ((82, 48), 6), ((66, 66), -20)]
    page = Image.new('RGBA', (1968, 308))
    for i in range(4):
        empty = soot(bare(keys.crop((i * 120, 98, i * 120 + 120, 196)), areas[i]), i * 3, glasses[i], True)
        if i == 3:
            # El bate tapaba el muslo: por debajo asoma la pierna de la primera clave.
            leg = Image.new('RGBA', (120, 98))
            leg.paste(page.crop((58, 98 + 66, 80, 196)), (58, 66))
            leg.alpha_composite(empty)
            empty = leg
        page.paste(empty, (i * 120, 98))
        page.paste(with_wrench(empty, *grips[i]), (i * 120, 0))
    falls = Image.open(HERE / 'quimera-acciones.webp').convert('RGBA').crop((0, 112 * 9, 1968, 112 * 10))
    for i in range(12):
        page.paste(soot(falls.crop((i * 164, 0, i * 164 + 164, 112)), i), (i * 164, 196))
    page = pack(page)
    # Resto del contorno de la llave sobre la mano en alto.
    for box in ((160, 116, 170, 126), (160, 116, 172, 121)):
        page.paste((0, 0, 0, 0), box)
    save(page, 'tren-maquinista.webp')
    G.gait('maquinista', (36, 66, 53, 66, 34, []), page.crop((0, 0, 120, 98)))
    (HERE / 'quimera-pasos-maquinista.webp').replace(HERE / 'tren-pasos-maquinista.webp')
    save(pack(crimson(Image.open(HERE / 'quimera-warden.png'))), 'tren-revisor.webp')
    save(pack(crimson(Image.open(HERE / 'quimera-pasos-warden.webp'))), 'tren-pasos-revisor.webp')
