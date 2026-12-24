"""Daño continuo de los vehículos de Fuga del Sol y objetos que ruedan por la calzada.

    python build-fuga-dano.py

fuga-coches-dano.webp  5 vehículos (filas) × 5 estados: intacto, tocado, roto, ardiendo y chatarra
fuga-cisterna.webp     cisterna del Distrito Industrial, con los mismos cinco estados
fuga-llamas-8.webp     fuego en bucle: hoguera (fila 0) y charco de combustible ardiendo (fila 1), 8 cuadros de 72×80
fuga-objetos.webp      bidón y roca rodando (8 cuadros), mina (2), misil visto por detrás (2) y restos (8)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import modelo_pixel as M

HERE = Path(__file__).parent
TW, TH = 256, 176


def mirrored(a, x0, x1, y0, y1):
    """Rellena una zona con el reflejo del otro lado: así desaparece el soldado asomado."""
    out = a.copy()
    out[y0:y1, x0:x1] = a[y0:y1, ::-1][:, x0:x1]
    return out


def noise2(w, h, size, seed):
    x, y = np.meshgrid(np.arange(w) / size, np.arange(h) / size)
    return M.noise(x.ravel(), y.ravel(), seed).reshape(h, w)


def wear(src, bare, stage, seed):
    """Un estado de daño a partir del dibujo original. Cada estado incluye los golpes del anterior."""
    a = (bare if stage == 4 else src).astype(float).copy()
    h, w = a.shape[:2]
    solid = a[..., 3] > 128
    ys, xs = np.nonzero(solid)
    top, bottom, left, right = ys.min(), ys.max(), xs.min(), xs.max()
    mid = (left + right) / 2
    rng = np.random.default_rng(seed)
    side = 1 if seed % 2 else -1
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    Y, X = np.mgrid[0:h, 0:w]
    lamp = solid & (r > 175) & (b < 105) & (r - b > 95) & (Y > top + (bottom - top) * .42) & (np.abs(X - mid) > (right - left) * .2)
    glass = solid & (b > r * .98) & (b > g * 1.12) & (Y < top + (bottom - top) * .48) & (Y > top + 6) & (np.abs(X - mid) < (right - left) * .33) & (r + g + b > 150)
    near = (X - mid) * side > 0
    if stage >= 1:                                # primer piloto roto
        dead = lamp & near
        a[dead, :3] = a[dead, :3] * .26 + (18, 8, 16)
    if stage >= 2:
        dead = lamp
        a[dead, :3] = a[dead, :3] * (.5 if stage < 4 else .3) + (14, 8, 16)
    # Impactos: cráter oscuro con el borde levantado y la chapa sin pintura.
    spots = [(rng.uniform(.12, .88), rng.uniform(.3, .84), rng.integers(2, 5)) for _ in range((0, 9, 22, 34, 40)[stage])]
    for i, (u, v, size) in enumerate(spots):
        x, y = int(left + (right - left) * u), int(top + (bottom - top) * v)
        size = size + (stage >= 2 and i % 4 == 0) * 2
        for dy in range(-size - 1, size + 2):
            for dx in range(-size - 2, size + 3):
                px, py = x + dx, y + dy
                if not (0 <= px < w and 0 <= py < h and solid[py, px]):
                    continue
                d = (dx / (size + 1.2)) ** 2 + (dy / (size + .4)) ** 2
                if d < .42:
                    a[py, px, :3] = (22, 16, 26)
                elif d < 1:
                    a[py, px, :3] = (204, 188, 172) if dx + dy < -1 else (92, 80, 88)
    if stage >= 1:                                # rayones
        for _ in range(3 + stage * 3):
            x, y, n = int(rng.uniform(left + 14, right - 40)), int(rng.uniform(top + 40, bottom - 30)), int(rng.integers(8, 26))
            for k in range(n):
                py, px = y + k // 5, x + k
                if px < w and py < h and solid[py, px]:
                    a[py, px, :3] = a[py, px, :3] * .4 + (100, 90, 90)
                    if py + 1 < h and solid[py + 1, px]:
                        a[py + 1, px, :3] *= .55
    if stage >= 2 and glass.any():                # luna estrellada
        gy, gx = np.nonzero(glass)
        cx, cy = int(np.percentile(gx, 34 if side < 0 else 66)), int(np.median(gy))
        im = Image.fromarray(np.zeros((h, w), np.uint8)); d = ImageDraw.Draw(im)
        for k in range(13):
            ang, reach = k * 2 * np.pi / 13 + rng.uniform(-.2, .2), rng.uniform(16, 54)
            d.line((cx, cy, cx + np.cos(ang) * reach, cy + np.sin(ang) * reach * .6), fill=255)
        d.ellipse((cx - 12, cy - 8, cx + 12, cy + 8), outline=255)
        cracks = (np.array(im) > 0) & glass
        hole = glass & (((X - cx) / 7.0) ** 2 + ((Y - cy) / 5.0) ** 2 < 1)
        a[cracks, :3] = (222, 230, 236)
        a[hole, :3] = (18, 14, 24)
        if stage >= 3:
            a[glass & (noise2(w, h, 9, seed) > .34), :3] = (24, 16, 26)
    # Hollín: sube desde la trasera y termina por cubrirlo todo.
    soot = noise2(w, h, 19, seed + 3) * .6 + noise2(w, h, 6, seed + 9) * .4
    level = (0, .0, .30, .56, .9)[stage]
    k = np.clip((soot + level - .62) * 3.2, 0, 1) * (.86 if stage < 4 else .95)
    gray = a[..., :3].mean(axis=2, keepdims=True)
    char = gray * .30 + np.array((22, 17, 25))
    a[..., :3] = a[..., :3] * (1 - k[..., None]) + char * k[..., None]
    if stage >= 3:                                # chapa al rojo alrededor de los agujeros
        patch = noise2(w, h, 34, seed + 27) > (.60 if stage == 3 else .56)
        hot = solid & patch & (np.abs(noise2(w, h, 8, seed + 21) - .5) < .018) & (Y > top + 18) & (Y < bottom - 24)
        a[hot, :3] = (255, 138, 48)
        glow = np.zeros((h, w)); glow[hot] = 1
        for ax in (0, 1):
            glow = glow + np.roll(glow, 1, ax) + np.roll(glow, -1, ax)
        a[..., :3] += np.clip(glow, 0, 5)[..., None] * np.array((11, 3, 0))
    if stage == 4:                                # óxido y bordes de luz en la chatarra
        rust = noise2(w, h, 13, seed + 33) > .6
        a[rust & solid, :3] = a[rust & solid, :3] * .7 + (50, 22, 10)
        edge = solid & ~np.roll(solid, 1, 0)
        a[edge, :3] = (150, 104, 84)
    a[~solid, 3] = 0
    out = a
    # Carrocería vencida: cada columna baja lo que le toca y el parachoques queda colgando.
    bend = (0, 1.4, 4, 7, 10)[stage]
    if bend:
        out = np.zeros_like(a)
        for x in range(w):
            u = np.clip((x - left) / max(1, right - left), 0, 1)
            u = u if side > 0 else 1 - u
            sag = bend * (.2 + .8 * u ** 2) + (stage >= 3) * 2.4 * np.sin(x * .11 + seed)
            col = a[:, x]
            for y in range(h):
                f = np.clip((bottom - y) / (bottom - top), 0, 1)   # 0 en el suelo, 1 en el techo
                if stage >= 3:
                    f = f ** .8
                src_y = int(round(y - sag * f - (sag * .3 if .12 < f < .3 else 0)))
                if 0 <= src_y < h:
                    out[y, x] = col[src_y]
    if stage == 4:                                # las ruedas, sin neumático, dejan el coche más bajo
        cut = 9
        out = np.roll(out, cut, 0); out[:cut] = 0
    return np.clip(out, 0, 255).astype(np.uint8)


def finish(images, name, cols, colors=230):
    h, w = images[0].shape[:2]
    rows = -(-len(images) // cols)
    sheet = Image.new('RGBA', (w * cols, h * rows))
    for i, im in enumerate(images):
        sheet.paste(Image.fromarray(im), (i % cols * w, i // cols * h))
    alpha = np.array(sheet)[..., 3]
    rgb = sheet.convert('RGB').quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    rgb.putalpha(Image.fromarray(np.where(alpha > 110, 255, 0).astype(np.uint8)))
    rgb.save(HERE / name, lossless=True, method=6)
    print(name, rgb.size)


def cars():
    sheet = np.array(Image.open(HERE / 'fuga-coches.png').convert('RGBA'))
    tile = lambda i: sheet[i // 3 * TH:i // 3 * TH + TH, i % 3 * TW:i % 3 * TW + TW].copy()
    boss, sedan, turret, truck, traffic = (tile(i) for i in (1, 2, 3, 4, 5))
    # La llama de la torreta la pone el motor cuando dispara: aquí la boca queda limpia.
    turret[0:36, 187:256] = 0
    bare_sedan = mirrored(sedan, 134, 256, 0, 84)
    bare_turret = turret.copy()
    bare_turret[0:44, 60:226] = 0
    out = []
    for i, (src, bare) in enumerate(((boss, boss), (sedan, bare_sedan), (turret, bare_turret), (truck, truck), (traffic, traffic))):
        out += [src] + [wear(src, bare, k, 11 + i * 7) for k in (1, 2, 3, 4)]
    finish(out, 'fuga-coches-dano.webp', 5, 256)


def tanker():
    """Cisterna articulada vista por detrás: tanque cilíndrico, escalera, válvulas y seis ruedas."""
    w, h = 300, 296
    s = M.Scene(w, h, (w / 2, h - 6), yaw=0, pitch=6, sun=(-.45, .72, .6))
    steel = M.paint((176, 172, 176), 34, True, .55, 21)
    dark, red = M.paint((58, 54, 66), 0, False, .5), M.paint((178, 44, 38), 0, False, .55)
    for d in (-1, 1):
        for x in (62, 88):
            s.tube((d * (x - 11), 26, -30), (d * (x + 11), 26, -30), 26, M.flat((34, 30, 38)), sides=18)
            s.tube((d * (x + 11.2), 26, -30), (d * (x + 12), 26, -30), 12, M.paint((130, 124, 128), 0, True, .7), sides=12)
    s.box((-104, 104), (44, 60), (-60, 0), dark)
    s.box((-112, 112), (22, 40), (-6, 6), M.stripes((228, 172, 46), (40, 34, 42), 13))
    s.tube((0, 150, -120), (0, 150, 0), 96, steel, sides=40)
    s.ball((0, 150, -6), 1, dark)
    # Fondo abombado con costura, tapa y rombo de peligro.
    s.ring((0, 150, 0), (0, 0, 1), 95, 5, M.paint((206, 58, 44), 0, False, .4), steps=44)
    s.ring((0, 150, 3), (0, 0, 1), 74, 1.8, M.paint((120, 116, 124), 0, False, .4), steps=40)
    s.ring((0, 150, 4), (0, 0, 1), 28, 3.4, dark, steps=28)
    s.tube((0, 150, 0), (0, 150, 7), 26, M.paint((150, 146, 152), 0, False, .5), sides=26)
    for k in range(8):
        a = k * np.pi / 4
        s.ball((np.cos(a) * 20, 150 + np.sin(a) * 20, 8), 2.8, M.paint((206, 200, 196), 0, False, .2))
    sign = Image.new('RGBA', (58, 58), (238, 154, 44, 255)); d = ImageDraw.Draw(sign)
    d.rectangle((3, 3, 54, 54), outline=(30, 24, 30, 255), width=3)
    d.polygon([(29, 9), (40, 27), (37, 41), (29, 46), (20, 41), (17, 29), (24, 25)], fill=(30, 24, 30, 255))
    d.polygon([(29, 25), (34, 34), (29, 42), (24, 35)], fill=(238, 154, 44, 255))
    s.box((-78, -34), (196, 240), (4, 9), M.picture(sign, (-78, 240, 0), (1, 0, 0), (0, -1, 0), dark))
    for x in (46, 70):                            # escalera
        s.tube((x, 62, 9), (x, 236, 9), 2.4, M.paint((226, 176, 60), 0, False, .4))
    for y in range(76, 236, 16):
        s.tube((46, y, 9), (70, y, 9), 1.8, M.paint((226, 176, 60), 0, False, .4))
    for x in (-46, 0, 46):                        # válvulas
        s.tube((x, 74, 0), (x, 74, 16), 8, red, sides=14)
        s.ring((x, 74, 18), (0, 0, 1), 9, 2, M.paint((216, 188, 64), 0, False, .3), steps=16)
    for d in (-1, 1):
        s.box(tuple(sorted((d * 80, d * 106))), (45, 58), (0, 5), M.glow((255, 92, 48)))
        s.box(tuple(sorted((d * 64, d * 79))), (45, 58), (0, 5), M.glow((255, 190, 70)))
        s.tube((d * 104, 150, -80), (d * 104, 214, -80), 5, M.paint((150, 144, 146), 0, False, .7))
    base = np.array(s.finish(150))
    finish([base] + [wear(base, base, k, 9) for k in (1, 2, 3, 4)], 'fuga-cisterna.webp', 5, 220)


def objects():
    n, cells = 72, []
    # Bidón rodando hacia la cámara: gira sobre su eje horizontal.
    for k in range(8):
        s = M.Scene(n, n, (n / 2, n / 2 + 3), yaw=0, pitch=12, sun=(-.4, .75, .55))
        a = k * np.pi / 8
        body = M.paint((198, 60, 40), 0, False, .75, 3 + k)
        s.tube((-29, 0, 0), (29, 0, 0), 19, body, sides=26)
        for x in (-28, -10, 10, 28):
            s.ring((x, 0, 0), (1, 0, 0), 19.6, 1.7, M.paint((116, 34, 32), 0, False, .6), steps=26)
        for q in range(4):                        # banda amarilla y rótulo que delatan el giro
            t = a + q * np.pi / 2
            s.box((-8, 8), (np.cos(t) * 18.4 - 2.6, np.cos(t) * 18.4 + 2.6), (np.sin(t) * 18.4 - 2.6, np.sin(t) * 18.4 + 2.6), M.paint((244, 196, 66), 0, False, .2))
        cells.append(np.array(s.finish(60)))
    # Roca del cañón: la misma piedra girada.
    rng = np.random.default_rng(5)
    phi = (1 + 5 ** .5) / 2
    verts = [np.array(v, float) for v in ((-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0), (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi), (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1))]
    faces = ((0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1))
    reach = {}

    def corner(v):
        key = tuple(np.round(v / np.linalg.norm(v), 4))
        if key not in reach:
            reach[key] = rng.uniform(22, 31)
        return np.array(key) * reach[key]
    rock = []
    for f in faces:                               # cada cara se parte en cuatro y las puntas salen desiguales
        a, b, c = (verts[i] for i in f)
        ab, bc, ca = (a + b) / 2, (b + c) / 2, (c + a) / 2
        rock += [[corner(p) for p in q] for q in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))]
    for k in range(8):
        s = M.Scene(n, n, (n / 2, n / 2 + 2), yaw=0, pitch=10, sun=(-.4, .75, .55))
        a = k * np.pi / 4
        ca, sa = np.cos(a), np.sin(a)
        for q in rock:
            pts = [np.array((v[0] * 1.08, v[1] * ca - v[2] * sa, v[1] * sa + v[2] * ca)) for v in q]
            nrm = np.cross(pts[1] - pts[0], pts[2] - pts[0]); nrm = nrm / np.linalg.norm(nrm)
            nrm = nrm if nrm @ sum(pts) > 0 else -nrm
            s.tri(*pts, nrm, nrm, nrm, M.stone((196, 98, 62), seed=9), s.new())
        cells.append(np.array(s.finish(60)))
    for on in (0, 1):                             # mina magnética
        s = M.Scene(n, n, (n / 2, n - 14), yaw=20, pitch=26, sun=(-.4, .75, .55))
        s.tube((0, 0, 0), (0, 9, 0), 25, M.paint((70, 66, 80), 0, False, .5), sides=22)
        s.tube((0, 9, 0), (0, 15, 0), 17, M.stripes((232, 180, 50), (40, 34, 42), 7), sides=20)
        s.ball((0, 17, 0), 8, M.glow((255, 74, 52)) if on else M.paint((120, 30, 34), 0, False, .2))
        for q in range(6):
            t = q * np.pi / 3
            s.tube((np.cos(t) * 20, 4, np.sin(t) * 20), (np.cos(t) * 30, 1, np.sin(t) * 30), 3, M.paint((150, 144, 150), 0, False, .5))
        cells.append(np.array(s.finish(60)))
    for on in (0, 1):                             # misil visto por detrás
        s = M.Scene(n, n, (n / 2, n / 2), yaw=0, pitch=4, sun=(-.4, .75, .55))
        s.tube((0, 0, -30), (0, 0, 8), 12, M.paint((206, 202, 196), 0, True, .2), sides=20)
        s.ring((0, 0, 8), (0, 0, 1), 12, 2.4, M.paint((196, 52, 42), 0, False, .2), steps=24)
        for q in range(4):
            t = np.pi / 4 + q * np.pi / 2
            s.tube((np.cos(t) * 11, np.sin(t) * 11, 0), (np.cos(t) * 28, np.sin(t) * 28, 4), 3.4, M.paint((196, 52, 42), 0, False, .3))
        s.tube((0, 0, 6), (0, 0, 10), 8, M.glow((255, 214, 120) if on else (255, 158, 70)), sides=18)
        cells.append(np.array(s.finish(60)))
    for k in range(4):                            # restos: rueda, puerta, parachoques y capó
        s = M.Scene(n, n, (n / 2, n / 2), yaw=30 + k * 40, pitch=30, sun=(-.4, .75, .55))
        if k == 0:
            s.tube((-9, 0, 0), (9, 0, 0), 25, M.flat((36, 32, 40)), sides=22); s.tube((-10, 0, 0), (10, 0, 0), 12, M.paint((140, 130, 130), 0, True, .7), sides=14)
        elif k == 1:
            s.box((-26, 26), (-16, 16), (-3, 3), M.paint((86, 62, 78), 20, True, 1)); s.box((-16, 16), (2, 12), (-4, 4), M.flat((22, 18, 26)))
        elif k == 2:
            s.tube((-31, 0, 0), (31, 5, 0), 5, M.paint((168, 156, 156), 0, False, .8)); s.tube((14, 3, 0), (20, -12, 4), 4, M.paint((110, 100, 104), 0, False, .8))
        else:
            s.box((-24, 24), (-3, 3), (-20, 20), M.paint((70, 56, 66), 14, True, 1.1), taper=.2)
        cells.append(np.array(s.finish(60)))
    finish(cells, 'fuga-objetos.webp', 8, 200)


def flames():
    """Fuego por capas de temperatura. El ruido sube una vuelta completa en ocho cuadros: el bucle no salta."""
    w, h = 72, 80
    ramp = ((.16, (96, 24, 26)), (.26, (176, 42, 24)), (.38, (232, 88, 28)), (.52, (255, 146, 40)), (.68, (255, 206, 84)), (.86, (255, 246, 196)))
    X, Y = np.meshgrid(np.arange(w), np.arange(h))
    up = (h - 1 - Y) / h
    out = []
    for wide in (0, 1):
        for k in range(8):
            t = k / 8
            a, b = (noise2(w, h * 3, s, 40 + s + wide) for s in (13, 6))
            roll = lambda n, v: np.take_along_axis(n, (Y + int(round(t * v))) % v, 0)
            n = roll(a, 80) * .62 + roll(b, 80) * .38
            # Los bordes del periodo se funden para que el ruido sea continuo en vertical.
            m = roll(np.roll(a, 40, 0), 80) * .62 + roll(np.roll(b, 40, 0), 80) * .38
            q = np.abs(((Y + t * 80) % 80) / 80 - .5) * 2
            n = n * (1 - q ** 3) + m * q ** 3
            sway = 3.5 * np.sin(2 * np.pi * (t + up * 1.1)) * up
            u = np.abs(X - (w - 1) / 2 - sway) / (w / 2)
            tall = (.96 if not wide else .62) * (1 - u ** 2 * .75)
            # Lenguas de fuego: crestas que se cruzan sin romper el bucle.
            tongue = .74 + .30 * np.sin(X * .43 + 2 * np.pi * t) * np.sin(X * .21 - 2 * np.pi * t + 1.3 * wide) + .14 * np.sin(X * .9 + 4 * np.pi * t)
            tall = tall * np.clip(tongue, .35, 1.1)
            body = np.clip(1 - up / np.maximum(.08, tall), 0, 1) * np.clip((1 - u) * (3 if not wide else 4.5), 0, 1)
            heat = body ** .75 * (.35 + 1.15 * n)
            img = np.zeros((h, w, 4), np.uint8)
            for level, col in ramp:
                img[heat > level] = (*col, 255)
            out.append(img)
    finish(out, 'fuga-llamas-8.webp', 8, 16)


if __name__ == '__main__':
    cars(); tanker(); objects(); flames()
