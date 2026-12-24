"""Piezas que unen los tramos de Fuga del Sol en una sola carretera.

    python build-fuga-ruta.py

fuga-tunel.webp     revestimiento de los dos túneles (muro, muro con nicho y techo; 8 m por loseta)
fuga-portales.webp  boca del túnel del Sol, en la roca del cañón, y boca del paso de la Terminal
fuga-sierra.webp    sierra lejana que asoma al llegar al cañón (se repite sin costura)
fuga-borde.webp     quitamiedos (8 m por loseta) y paneles de curva
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import modelo_pixel as M

HERE = Path(__file__).parent
WORLDS = HERE.parent / 'worlds'
rgb = M.rgb


def surface(mat, w, h, sx=1.0, sy=1.0, x0=0, normal=(0, 0, 1)):
    """Pinta un material sobre una pared plana de w×h píxeles, con y hacia arriba."""
    X, Y = np.meshgrid(np.arange(w), np.arange(h))
    p = np.column_stack([(X.ravel() + x0) * sx, (h - 1 - Y.ravel()) * sy, np.zeros(w * h)])
    n = np.tile(np.array(normal, float), (w * h, 1))
    return mat(p, n).reshape(h, w, 3)


def seamless(a, edge=20):
    """Funde el borde derecho con el izquierdo para que la loseta se repita sin costura."""
    out, w = a.copy(), a.shape[1]
    k = np.linspace(0, 1, edge)[None, :, None]
    out[:, w - edge:] = a[:, w - edge:] * (1 - k) + a[:, :edge][:, ::-1] * k
    return out


def rect(a, x, y, w, h, c, k=1.0):
    a[max(0, y):y + h, max(0, x):x + w] = a[max(0, y):y + h, max(0, x):x + w] * (1 - k) + np.array(c, float) * k


def bevel(a, x, y, w, h, c):
    c = np.array(c, float)
    rect(a, x - 1, y - 1, w + 2, h + 2, (18, 15, 24))
    rect(a, x, y, w, h, c)
    rect(a, x, y, w, 2, c * 1.4 + 18)
    rect(a, x, y, 2, h, c * 1.2)
    rect(a, x, y + h - 2, w, 2, c * .5)
    rect(a, x + w - 2, y, 2, h, c * .62)


def halo(a, cx, cy, r, c, k, ry=None):
    h, w = a.shape[:2]
    Y, X = np.mgrid[0:h, 0:w]
    ry = ry or r
    for shift in (-w, 0, w):
        d = ((X - cx - shift) / r) ** 2 + ((Y - cy) / ry) ** 2
        a += (np.array(c, float) * k)[None, None] * np.exp(-d * 2.2)[..., None]


def quant(a, colors=120, alpha=None):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    if alpha is not None:
        im.putalpha(Image.fromarray((alpha * 255).astype(np.uint8)))
    return im


# ── Revestimiento ──
W, H = 256, 240                                   # 8 m × 7,5 m


def wall(style, niche):
    if style == 0:                                # túnel del Sol: sillares claros y zócalo
        a = surface(M.masonry((132, 112, 104), (176, 122, 84), (32, 20), seed=71), W, H)
        lamp, tone = (255, 190, 104), (255, 168, 84)
    else:                                         # paso de la Terminal: chapa remachada y azulejo
        a = surface(M.paint((78, 92, 108), 32, True, .75, 9), W, H)
        tile = surface(M.masonry((120, 142, 146), (138, 128, 112), (8, 8), seed=33), W, 96)
        a[H - 130:H - 34] = tile
        lamp, tone = (176, 236, 255), (118, 200, 236)
    a = seamless(a)
    Y = np.arange(H)[:, None, None]
    a *= .62 + .38 * np.exp(-((Y - 60) / 90.0) ** 2)
    for x in range(W):                            # hollín y chorretones
        k = M.noise(np.array([x / 9.0]), np.array([3.0]), 5)[0] * min(1, x / 16, (W - x) / 16)
        a[70:230, x] *= 1 - .34 * k * np.linspace(1, .2, 160)[:, None]
    # Bandeja de cables, pasamanos y acera.
    rect(a, 0, 26, W, 11, (44, 40, 50)); rect(a, 0, 26, W, 2, (104, 96, 100)); rect(a, 0, 29, W, 2, (150, 78, 48)); rect(a, 0, 33, W, 2, (74, 98, 108))
    for x in range(10, W, 64):
        rect(a, x, 22, 5, 19, (28, 25, 34)); rect(a, x + 1, 22, 1, 19, (122, 110, 108))
    stripe = np.where(((np.arange(W) // 16) % 2)[:, None] == 0, rgb(206, 74, 52), rgb(226, 212, 184))
    a[176:184] = stripe[None] * .8; a[176:177] = stripe[None]; a[183:185] = (34, 26, 32)
    rect(a, 0, 206, W, 34, (92, 84, 88)); a[206:240] *= .78 + .4 * M.grain(*[g.ravel() / 6 for g in np.meshgrid(np.arange(W), np.arange(34))], 8).reshape(34, W)[..., None]
    rect(a, 0, 205, W, 2, (176, 156, 140)); rect(a, 0, 238, W, 2, (30, 26, 34))
    if niche:                                     # nicho de socorro
        bevel(a, 84, 100, 88, 104, (60, 56, 64)); rect(a, 92, 108, 72, 94, (24, 22, 30))
        bevel(a, 100, 126, 24, 34, (196, 48, 38)); rect(a, 105, 132, 14, 6, (250, 232, 206)); rect(a, 110, 141, 4, 14, (250, 232, 206))
        bevel(a, 132, 122, 20, 26, (232, 178, 58)); rect(a, 137, 128, 10, 3, (40, 30, 26)); rect(a, 137, 134, 10, 3, (40, 30, 26))
        bevel(a, 96, 80, 64, 15, (38, 134, 92)); rect(a, 104, 85, 30, 5, (214, 255, 226)); rect(a, 142, 84, 8, 7, (214, 255, 226))
        halo(a, 128, 88, 46, (40, 200, 128), .28)
    for x in (62, 190):                           # luminarias
        bevel(a, x - 22, 46, 44, 12, (70, 64, 70)); rect(a, x - 18, 49, 36, 7, lamp); rect(a, x - 14, 51, 28, 3, (255, 250, 232))
        halo(a, x, 56, 58, tone, .44, 66)
        halo(a, x, 206, 50, tone, .16, 26)
    return a


def ceiling(style):
    """Techo visto desde abajo: 8 m de fondo (alto) × 17,2 m de ancho."""
    w, h = 344, 160
    a = surface(M.stone((78, 70, 74) if style == 0 else (58, 68, 82), seed=20 + style), w, h) * .8
    X = np.arange(w)[None, :, None]
    a *= .62 + .38 * np.abs((X - w / 2) / (w / 2))
    for y in (0, 80):                             # costillas
        rect(a, 0, y, w, 12, (54, 46, 50) if style == 0 else (44, 54, 66)); rect(a, 0, y, w, 2, (128, 106, 96) if style == 0 else (112, 134, 148)); rect(a, 0, y + 11, w, 3, (18, 16, 24))
        for x in range(8, w, 24):
            rect(a, x, y + 5, 3, 3, (150, 124, 106))
    for x in (118, 214):
        rect(a, x, 0, 12, h, (40, 38, 46)); rect(a, x, 0, 2, h, (112, 104, 106)); rect(a, x + 10, 0, 2, h, (18, 16, 24))
    c = (255, 202, 124) if style == 0 else (190, 240, 255)
    bevel(a, 158, 28, 28, 40, (62, 58, 66)); rect(a, 162, 32, 20, 32, c); rect(a, 166, 35, 12, 26, (255, 250, 234)); halo(a, 172, 48, 70, c, .3, 56)
    return a


def tunnel():
    out = Image.new('RGBA', (W * 4, H + 164))
    for s in (0, 1):
        for n in (0, 1):
            out.paste(quant(wall(s, n), 150), ((s * 2 + n) * W, 0))
        out.paste(quant(ceiling(s), 96), (s * 348, H + 4))
    out.save(HERE / 'fuga-tunel.webp', lossless=True, method=6)
    print('túnel', out.size)


# ── Bocas ── 16 px por metro; hueco de 17,2 × 7,5 m centrado en la base.
PX, HOLE_W, HOLE_H = 16, 276, 120


def ragged(h, w):
    return np.zeros((h, w, 4), np.uint8)


def rock_mass():
    """Macizo hecho con la mesa pintada del cañón: copias giradas y encajadas, sin repetir silueta."""
    ruta = Image.open(WORLDS / 'fuga-ruta.png').convert('RGBA').crop((521, 10, 1012, 492))
    w, h = 1680, 660
    out = Image.new('RGBA', (w, h))
    for cx, scale, flip, drop in ((180, 1.05, 1, 30), (1500, 1.12, 0, 20), (460, 1.34, 0, 6), (1230, 1.30, 1, 0), (840, 1.62, 0, 74)):
        im = ruta.resize((round(491 * scale), round(482 * scale)), Image.NEAREST)
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        out.alpha_composite(im, (max(0, cx - im.width // 2), max(0, h - im.height + drop))) if h - im.height + drop >= 0 else out.alpha_composite(im.crop((0, im.height - h - drop, im.width, im.height)), (cx - im.width // 2, 0))
    a = np.array(out)
    a[..., 3] = np.where(a[..., 3] > 128, 255, 0)
    a[:, 0], a[:, -1] = 0, 0
    return a


def portal_frame(style):
    """Boca modelada: estribos, dintel, imposta, focos y rótulo. 480 × 250 px."""
    w, h = 520, 262
    s = M.Scene(w, h, (w / 2, h - 2), yaw=0, pitch=0, sun=(-.42, .66, .62))
    skin = M.masonry((138, 116, 104), (184, 128, 86), (22, 14), seed=81) if style == 0 else M.masonry((112, 118, 124), (132, 118, 104), (26, 16), seed=44)
    trim = M.stone((156, 134, 118) if style == 0 else (96, 110, 122), seed=5)
    half = HOLE_W / 2
    for d in (-1, 1):
        x0, x1 = sorted((d * half, d * (half + 78)))
        s.box((x0, x1), (0, 172), (-20, 26), skin, taper=0)
        s.box((x0 - 5, x1 + 5), (0, 12), (-20, 34), trim)
        s.box((x0 - 4, x1 + 4), (166, 178), (-20, 33), trim)
        s.box(tuple(sorted((d * half, d * (half + 15)))), (0, HOLE_H + 14), (-20, 34), M.stripes((228, 172, 52), (38, 32, 40), 11))
        s.box(tuple(sorted((d * (half + 34), d * (half + 60)))), (96, 128), (24, 40), M.flat((52, 48, 58)))
        s.box(tuple(sorted((d * (half + 37), d * (half + 57)))), (99, 125), (38, 42), M.glow((255, 214, 138) if style == 0 else (186, 240, 255)))
    s.box((-half - 78, half + 78), (HOLE_H, 196), (-20, 22), skin)
    s.box((-half - 88, half + 88), (194, 210), (-20, 36), trim)
    s.box((-half - 6, half + 6), (HOLE_H, HOLE_H + 14), (-20, 32), trim)
    label = Image.new('RGBA', (208, 34), (22, 34, 46, 255))
    d = ImageDraw.Draw(label)
    d.rectangle((1, 1, 206, 32), outline=(226, 214, 182, 255))
    font = ImageFont.truetype('consolab.ttf', 20)
    text = 'TÚNEL DEL SOL' if style == 0 else 'PASO TERMINAL'
    d.fontmode = '1'
    d.text((104, 16), text, font=font, fill=(255, 238, 200, 255), anchor='mm')
    s.box((-108, 108), (146, 184), (20, 32), M.picture(label, (-104, 182, 0), (1, 0, 0), (0, -1, 0), M.flat((60, 56, 64))))
    if style:
        for x in range(-196, 200, 28):
            s.tube((x, 208, 20), (x, 236, 20), 1.7, M.paint((206, 156, 54), 0, False, .4))
        for y in (222, 236):
            s.tube((-206, y, 20), (206, y, 20), 1.8, M.paint((206, 156, 54), 0, False, .4))
    a = np.array(s.finish(150))
    x0 = w // 2 - HOLE_W // 2
    a[h - 2 - HOLE_H:, x0:x0 + HOLE_W, 3] = 0
    return a


def paste(dst, src, x, y):
    im = Image.fromarray(dst)
    im.alpha_composite(Image.fromarray(src), (x, y))
    return np.array(im)


def portals():
    rock = rock_mass()
    h, w = rock.shape[:2]
    frame = portal_frame(0)
    # Sombra de la boca sobre la roca antes de encajar el portal.
    Y, X = np.mgrid[0:h, 0:w]
    near = np.exp(-(((X - w / 2) / 330.0) ** 2 + ((h - Y) / 240.0) ** 2) * 1.6)
    rock[..., :3] = (rock[..., :3] * (1 - .55 * near[..., None])).astype(np.uint8)
    first = paste(rock, frame, w // 2 - frame.shape[1] // 2, h - frame.shape[0] + 2)
    x0 = w // 2 - HOLE_W // 2
    first[h - HOLE_H:, x0:x0 + HOLE_W, 3] = 0

    # Terminal: muro de contención corrido y contenedores apilados encima.
    box = Image.open(WORLDS / 'fuga-ruta.png').convert('RGBA').crop((506, 852, 722, 1005))
    second = np.zeros((h, w, 4), np.uint8)
    s = M.Scene(w, 224, (w / 2, 222), yaw=0, pitch=0, sun=(-.42, .66, .62))
    skin = M.masonry((96, 102, 112), (120, 108, 98), (40, 22), seed=12)
    s.box((-w / 2 + 6, w / 2 - 6), (0, 196), (-20, 8), skin)
    s.box((-w / 2 + 2, w / 2 - 2), (194, 208), (-20, 18), M.stone((112, 118, 126), seed=6))
    s.box((-w / 2 + 6, w / 2 - 6), (0, 26), (-20, 13), M.stripes((206, 152, 48), (42, 36, 44), 16))
    for x in range(-800, 801, 100):
        s.box((x - 9, x + 9), (0, 196), (0, 16), M.paint((82, 92, 104), 0, True, .8, 7))
    body = np.array(s.finish(130))
    rng = np.random.default_rng(6)
    stack = Image.new('RGBA', (w, h))
    x = 14
    while x < w - 200:
        k = 1.15 + .5 * rng.random()
        im = box.resize((round(216 * k), round(153 * k)), Image.NEAREST)
        if rng.random() < .5:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        im = im.crop(im.getbbox())
        if x + im.width < w - 6:
            stack.alpha_composite(im, (x, h - 214 - im.height + 6))
        x += round(im.width * .93)
    cool = np.array(stack)
    cool[..., :3] = (cool[..., :3] * np.array([.72, .74, .9])).astype(np.uint8)
    cool[..., 3] = np.where(cool[..., 3] > 128, 255, 0)
    second = paste(cool, body, 0, h - 224)
    frame = portal_frame(1)
    second = paste(second, frame, w // 2 - frame.shape[1] // 2, h - frame.shape[0] + 2)
    second[h - HOLE_H:, x0:x0 + HOLE_W, 3] = 0
    out = np.concatenate([first, second])
    Image.fromarray(out).save(HERE / 'fuga-portales.webp', quality=90, alpha_quality=100, method=6)
    print('portales', out.shape)


# ── Sierra lejana ──
def range_strip():
    w, h = 1536, 120
    out = np.zeros((h, w, 4))
    t = np.arange(w) / w * np.pi * 2
    layers = (((126, 62, 78), 74, 3, (4, 7, 13)), ((158, 74, 66), 56, 9, (5, 9, 17)), ((112, 48, 52), 34, 21, (7, 12, 23)))
    for (base, top, seed, waves) in layers:
        raw = sum(np.sin(t * f + seed * (i + 1.7)) / (i + 1.4) for i, f in enumerate(waves))
        height = top * (.34 + .66 * np.clip((raw + 1.1) / 1.7, 0, 1))
        # Mesas: la cumbre se aplana en escalones y las paredes caen casi a plomo.
        steps = np.round(height / 9) * 9
        height = np.where(np.abs(steps - height) < 3.2, steps, height) + 2 * M.noise(np.arange(w) / 5.0, np.zeros(w) + seed, seed)
        slope = np.roll(height, -3) - np.roll(height, 3)
        for x in range(w):
            y0 = int(h - height[x])
            ys = np.arange(y0, h)
            rel = (ys - y0) / max(1, h - y0)
            strata = .84 + .3 * M.noise(np.full(len(ys), x / 60.0), ys / 3.4, seed + 2)
            crack = .8 if M.noise(np.array([x / 2.6]), np.array([seed * 1.0]), seed)[0] > .74 else 1
            light = 1.34 if slope[x] > 1.6 else .7 if slope[x] < -1.6 else 1.0
            col = np.array(base)[None] * (strata * light * crack * (1.1 - .42 * rel))[:, None]
            col[:2] = np.array(base) * 1.5 + rgb(46, 20, 4)
            out[ys, x, :3], out[ys, x, 3] = col, 1
    im = quant(out[..., :3], 72, out[..., 3])
    im.save(HERE / 'fuga-sierra.webp', lossless=True, method=6)
    print('sierra', im.size)


# ── Borde de la calzada ──
def edges():
    rail = np.zeros((44, 256, 3)); mask = np.zeros((44, 256))
    steel = seamless(surface(M.paint((150, 152, 158), 64, True, .55, 14), 256, 22))
    y = np.arange(22)
    steel *= (np.interp(y, [0, 3, 7, 11, 15, 19, 21], [1.25, 1.5, .8, .5, 1.3, .8, .42]))[:, None, None]
    for x in (28, 92, 156, 220):
        bevel(rail, x, 4, 9, 40, (96, 86, 88)); mask[3:44, x - 1:x + 10] = 1
        rect(rail, x + 2, 34, 5, 8, (64, 50, 48))
    rail[4:26] = steel; mask[4:26] = 1
    rail[4], rail[25] = (28, 24, 32), (24, 20, 28)
    for x in (60, 188):
        bevel(rail, x, 11, 9, 7, (250, 150, 60)); rect(rail, x + 2, 13, 4, 3, (255, 232, 176))
    out = Image.new('RGBA', (256, 260))
    out.paste(quant(rail, 60, mask), (0, 0))
    for i, d in enumerate((1, -1)):
        s = M.Scene(120, 104, (60, 102), yaw=0, pitch=0, sun=(-.4, .6, .7))
        for x in (-34, 34):
            s.tube((x, 0, -4), (x, 50, -4), 3.2, M.paint((132, 128, 132), 0, False, .6))
        art = Image.new('RGBA', (104, 50), (26, 24, 34, 255))
        g = ImageDraw.Draw(art)
        for k in (8, 40, 72):
            pts = [(k, 4), (k + 12, 4), (k + 28, 25), (k + 12, 46), (k, 46), (k + 15, 25)]
            g.polygon([(x if d > 0 else 103 - x, y) for x, y in pts], fill=(255, 196, 62, 255))
        s.box((-55, 55), (44, 98), (-2, 3), M.picture(art, (-52, 96, 0), (1, 0, 0), (0, -1, 0), M.paint((168, 150, 128), 0, False, .4)))
        out.paste(s.finish(40), (i * 124, 48))
    out.save(HERE / 'fuga-borde.webp', lossless=True, method=6)
    print('borde', out.size)


if __name__ == '__main__':
    tunnel(); portals(); range_strip(); edges()
