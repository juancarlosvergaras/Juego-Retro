"""Torre de «La obra» sin las escaleras pintadas: mundo-01-edificio-v2.webp.

    python assets/worlds/build-torre-limpia.py

Las escaleras que se trepan las dibuja el juego; las de la pintura sobran. Antes se tapaban copiando la franja
de al lado, y se repetían medias lámparas y medios ladrillos. Aquí cada tramo se rellena con pared lisa del mismo
piso: se busca, fila a fila, la franja con menos objetos y se une sin costura.
"""
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
S = 729 / 692
LADDERS = [(236, 1668, 1905), (164, 1519, 1628), (433, 1348, 1628), (551, 1168, 1519), (125, 1168, 1348), (145, 1000, 1168),
           (571, 822, 1000), (546, 1000, 1100), (157, 831, 945), (125, 670, 831), (211, 503, 605), (533, 503, 619), (162, 360, 454), (533, 223, 320)]
SLABS = [(223, 246), (360, 392), (503, 541), (670, 709), (831, 870), (1000, 1040), (1168, 1209), (1348, 1388), (1519, 1556), (1668, 1690), (1808, 1840)]
# Interiores de cada piso (referencia): pared izquierda y derecha del vano central.
ROOMS = [(111, 236), (462, 586)]

img = np.asarray(Image.open(HERE / 'mundo-01-edificio-v1.png').convert('RGBA')).astype(float).copy()
src = img.copy()
px = lambda v: int(round(v * S))


def wallness(block):
    """Cuánto se parece a pared lisa: poco brillo, poco color y poca arista."""
    c = block[..., :3]
    lum = c.mean(axis=2)
    sat = c.max(axis=2) - c.min(axis=2)
    gx = np.abs(np.diff(lum, axis=1)).mean()
    gy = np.abs(np.diff(lum, axis=0)).mean()
    return np.clip(lum - 62, 0, None).mean() * 1.6 + np.clip(sat - 34, 0, None).mean() * 1.4 + (gx + gy) * 1.2


def erased(x):
    return [(px(a - 20), px(a + 22), px(t - 8), px(b + 8)) for a, t, b in LADDERS]


holes = erased(0)


def covered(x0, x1, y0, y1):
    return any(x0 < b and x1 > a and y0 < d and y1 > c for a, b, c, d in holes)


for lx, top, bottom in LADDERS:
    x0, x1 = px(lx - 20), px(lx + 22)
    w = x1 - x0
    y0, y1 = px(top - 8), px(bottom + 8)
    # Losas: el canto es continuo, vale el de al lado.
    marks = [y0]
    for a, b in SLABS:
        for v in (px(a) - 1, px(b) + 1):
            if y0 < v < y1:
                marks.append(v)
    marks = sorted(set(marks + [y1]))
    for a, b in zip(marks, marks[1:]):
        mid = (a + b) / 2
        slab = any(px(s) - 2 <= mid <= px(e) + 2 for s, e in SLABS)
        if slab:
            best = None
            near = [src[a:b, i:i + 10, :3].mean(axis=1) for i in (x0 - 12, x1 + 2) if i > 114 and i + 10 < 616 and not covered(i, i + 10, a, b)]
            goal = np.mean(near, axis=0) if near else src[a:b, 78:100, :3].mean(axis=1)
            for sx in range(118, 612 - w, 3):
                if covered(sx, sx + w, a, b):
                    continue
                c = src[a:b, sx:sx + w]
                cost = np.abs(c[..., :3].mean(axis=1) - goal).mean() + np.abs(c[..., :3] - goal[:, None]).mean() * .5 + abs(sx - x0) * .004
                if best is None or cost < best[0]:
                    best = (cost, c)
            if best:
                img[a:b, x0:x1] = best[1]
            continue
        # Esta escalera colgaba en el hueco abierto: detrás no hay pared, sino cielo.
        if lx == 433:
            img[a:b, x0:x1, 3] = 0
            continue
        room = next((r for r in ROOMS if px(r[0]) - 30 <= (x0 + x1) / 2 <= px(r[1]) + 30), (380, 480))
        ra, rb = px(room[0]), px(room[1])
        # Por bandas de alto fijo, con solape: cada una toma la franja más lisa de su piso.
        step, over = 26, 10
        y = a
        while y < b:
            e = min(b, y + step)
            ys, ye = max(a, y - over), min(b, e + over)
            best = None
            for sx in range(ra, max(ra + 1, rb - w), 2):
                if covered(sx, sx + w, ys, ye):
                    continue
                for flip in (0, 1):
                    c = src[ys:ye, sx:sx + w]
                    if c.shape[1] != w:
                        continue
                    c = c[:, ::-1] if flip else c
                    seam = np.abs(c[:, 0, :3] - src[ys:ye, x0 - 1, :3]).mean() + np.abs(c[:, -1, :3] - src[ys:ye, min(728, x1), :3]).mean()
                    cost = wallness(c) + seam * .22
                    if best is None or cost < best[0]:
                        best = (cost, c)
            if best is None:
                # Sin pared a la vista en este piso: la del piso con el mismo lado más parecida.
                for dy in range(-520, 521, 13):
                    for sx in range(ra, max(ra + 1, rb - w), 6):
                        if ys + dy < 250 or ye + dy > 1700 or covered(sx, sx + w, ys + dy, ye + dy):
                            continue
                        c = src[ys + dy:ye + dy, sx:sx + w]
                        cost = wallness(c)
                        if best is None or cost < best[0]:
                            best = (cost, c)
            c = best[1]
            k = np.ones((ye - ys, w))
            if ys < y:
                n = min(ye - ys, y - ys + over)
                k[:n] = np.linspace(0, 1, n)[:, None]
            img[ys:ye, x0:x1] = img[ys:ye, x0:x1] * (1 - k[..., None]) + c * k[..., None]
            y = e
        # Bordes laterales sin escalón.
        for i in range(5):
            t = (i + 1) / 6
            for col, near in ((x0 + i, x0 - 1 - i), (x1 - 1 - i, min(728, x1 + i))):
                if covered(near, near + 1, a, b) and near >= x0 and near < x1:
                    continue
                img[a:b, col] = img[a:b, col] * t + src[a:b, near] * (1 - t)

out = Image.fromarray(img.clip(0, 255).astype('uint8'))
out.save(HERE / 'mundo-01-edificio-v2.webp', quality=95, method=6)
print(out.size, (HERE / 'mundo-01-edificio-v2.webp').stat().st_size)
