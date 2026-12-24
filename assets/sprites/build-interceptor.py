"""Interceptor de la misión 10 modelado desde su lámina dorsal: se ve igual desde arriba que en vuelo.

    python assets/sprites/build-interceptor.py [vuelo|giro]

  interceptor-vuelo.webp  Cap: 13 alturas de cámara (filas) × 6 alabeos (columnas), celdas de 208×204
  interceptor-giro.webp   Cap y Vega: 13 rumbos (columnas) × 3 alturas por avión (filas), celdas de 208×204

La lámina se levanta como un relieve (fuselaje, cabina, motores y alas) y se le suman timones,
toberas y vientre. El origen del avión queda en el centro de cada celda; 12 píxeles por unidad.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, SS, glow, grain, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
W, H = 208, 204
UNIT = 303 / 14.9            # píxeles de la lámina por unidad del mundo
SCALE = 12 / UNIT
ELEVATIONS = [90, 78, 66, 55, 45, 36, 28, 21, 15, 10, 5, 0, -7]
ROLLS = [0, .2, .4, .6, .8, 1]
HEADINGS = [k * 15 for k in range(13)]
VIEWS = [12, 38, 90]
SUNSET = dict(sun=(-.42, .74, .53), warm=(1.12, 1.0, .86), cool=(.42, .46, .58), rim=(1.0, .62, .42))


def outline():
    rows = (np.array(Image.open(HERE / 'interceptor-dorsal.webp').convert('RGBA'))[:150, :, 3] > 127).sum(1) / 2
    return np.r_[np.arange(150), 160, 320], np.r_[np.minimum(rows, 26) + .3, 30, 34]


NOSE = outline()


def vega(art):
    """La pareja de Vega: el verde pasa a granate y el naranja a mostaza."""
    a = art.astype(float).copy()
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > r * 1.25) & (g >= b * .92)
    orange = (r > g * 1.5) & (r > b * 2.2)
    k = g[green]
    a[green, 0], a[green, 1], a[green, 2] = k * 1.35, k * .42, k * .62
    k = r[orange]
    a[orange, 0], a[orange, 1], a[orange, 2] = k * 1.0, k * .8, k * .3
    return np.clip(a, 0, 255)


def relief(z, x):
    """Altura del lomo y del vientre en cada punto (z a la derecha, x hacia la proa)."""
    v = 160 - x
    dome = lambda half, high: high * np.sqrt(np.clip(1 - (z / np.maximum(.1, half)) ** 2, 0, 1))
    half = np.interp(v, NOSE[0], NOSE[1])        # el morro se afina justo donde termina la lámina
    spine = dome(half, np.interp(v, [0, 30, 70, 120, 200, 285, 320], [1, 7, 14, 20, 19, 10, 5]))
    cabin = 13 * np.sqrt(np.clip(1 - (z / 11.5) ** 2 - ((v - 93) / 30) ** 2, 0, 1)) + np.where((np.abs(z) < 11.5) & (np.abs(v - 93) < 30), 12, 0)
    side = np.abs(z) - 19
    pod = np.sqrt(np.clip(1 - (side / 16) ** 2, 0, 1)) * np.interp(v, [118, 150, 285, 320], [0, 17, 18, 16])
    wing = np.interp(np.abs(z), [28, 60, 151], [7, 4, 1.2]) * np.interp(v, [0, 118, 150], [.1, .2, 1])
    top = np.maximum.reduce([spine, cabin, pod, wing])
    belly = np.maximum.reduce([dome(half, np.interp(v, [0, 40, 120, 320], [1, 7, 13, 9])), pod * np.interp(v, [118, 130, 300], [.4, 1.25, 1.05]), wing * .5])
    return top, -belly


def cloud(art):
    n = 3
    hh, ww = art.shape[:2]
    V, U = np.mgrid[0:hh * n, 0:ww * n].astype(float) / n
    iu, iv = U.astype(int), V.astype(int)
    keep = art[iv, iu, 3] > 127
    u, v, iu, iv = U[keep], V[keep], iu[keep], iv[keep]
    z, x = u - 151.5, 160 - v
    top, low = relief(z, x)
    eps = .6
    out = []
    for part, (y, sign) in enumerate(((top, 1), (low, -1))):
        k = 0 if sign > 0 else 1
        dz = (relief(z + eps, x)[k] - relief(z - eps, x)[k]) / (2 * eps)
        dx = (relief(z, x + eps)[k] - relief(z, x - eps)[k]) / (2 * eps)
        nrm = np.column_stack([-dx, np.ones(len(z)), -dz]) * sign
        nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        if sign > 0:
            col = art[iv, iu, :3].astype(float)
        else:
            col = rgb(150, 146, 136) * (.8 + .34 * grain(u / 9, v / 9, 4))[:, None]
            col = np.where(((np.mod(v, 34) < 1.3) | (np.mod(np.abs(z), 30) < 1.1))[:, None], col * .55, col)
            col = np.where((np.abs(z) > 118)[:, None], art[iv, iu, :3] * .8, col)
        out.append((np.column_stack([x, y, z]), nrm, col * (1 if sign > 0 else 1.25), part + 1))
    # Costados: donde termina la lámina, la chapa baja del lomo al vientre.
    alpha = np.pad(art[..., 3] > 127, 2)
    inner = np.ones_like(alpha)
    for dy, dx in ((0, 2), (2, 0), (0, -2), (-2, 0)):
        inner &= np.roll(alpha, (dy, dx), (0, 1))
    rim = ~inner[2:-2, 2:-2][iv, iu] & ~((np.abs(z) < 40) & (v > 262))
    slope = np.gradient(np.where(alpha, 1.0, 0))
    side = np.column_stack([slope[0][2:-2, 2:-2][iv, iu], np.zeros(len(iu)), -slope[1][2:-2, 2:-2][iv, iu]])[rim]
    side += np.column_stack([np.zeros(rim.sum()), np.full(rim.sum(), .15), np.sign(z[rim]) * .3])
    side /= np.linalg.norm(side, axis=1)[:, None]
    for k in np.linspace(0, 1, 26):
        out.append((np.column_stack([x[rim], top[rim] * (1 - k) + low[rim] * k, z[rim]]), side, rgb(196, 182, 156) * np.ones((rim.sum(), 1)) * (.9 - .34 * k), 1))
    return out


def hull(sc, clouds):
    for p, n, col, part in clouds:
        s = sc.project(p)
        near = (n @ sc.m[2]) > -.02
        s, n, col, p = s[near], n[near], col[near], p[near]
        X, Y = np.floor(s[:, 0]).astype(int), np.floor(s[:, 1]).astype(int)
        ok = (X >= 0) & (Y >= 0) & (X < sc.w * SS - 1) & (Y < sc.h * SS - 1)
        X, Y, d, n, col, p = X[ok], Y[ok], s[ok, 2], n[ok], col[ok], p[ok]
        # La lámina ya trae su luz pintada: el modelo solo la matiza.
        shade = sc.shade(col, p, n)
        shade = col * .34 + shade * .7 if part == 1 else shade
        order = np.argsort(d)
        X, Y, d, shade, up = X[order], Y[order], d[order], shade[order], n[order, 1]
        for dx, dy in ((0, 0), (1, 0), (0, 1)):
            better = d > sc.depth[Y + dy, X + dx]
            a, b = Y[better] + dy, X[better] + dx
            sc.color[a, b], sc.depth[a, b], sc.part[a, b], sc.up[a, b] = shade[better], d[better], part, up[better]
    sc.count = 2


def fins(sc, dress):
    main, tip, pale = dress
    def skinned(p, n):
        c = main * (.82 + .34 * grain(p[:, 0] / 7, p[:, 1] / 6, 9))[:, None]
        c = np.where((np.mod(p[:, 0] + p[:, 1] * .5, 21) < 1.4)[:, None], c * .55, c)
        c = np.where((np.abs(p[:, 1] - 45) < 3.4)[:, None], pale, c)
        return np.where((p[:, 1] > 58)[:, None], tip * (.85 + .3 * grain(p[:, 0] / 5, p[:, 1] / 5, 3))[:, None], c)
    for d in (-1, 1):
        # Timón inclinado hacia fuera, con canto de ataque y de salida.
        foot = [(-34, 12, 33 * d), (-124, 12, 33 * d)]
        top = [(-104, 72, 52 * d), (-140, 72, 52 * d)]
        thick = 2.6
        part = sc.new()
        a, b = [np.array(p, float) for p in foot]
        c, e = [np.array(p, float) for p in top]
        o = np.array([0, 0, thick])
        i = np.array([0, 0, thick * .4])
        sc.quad(a + o, b + o, e + i, c + i, skinned, part)
        sc.quad(a - o, b - o, e - i, c - i, skinned, part)
        sc.quad(a - o, a + o, c + i, c - i, lambda p, n: np.ones((len(p), 1)) * pale, part)
        sc.quad(b - o, b + o, e + i, e - i, skinned, part)
        sc.quad(c - i, c + i, e + i, e - i, lambda p, n: np.ones((len(p), 1)) * tip, part)


def nozzles(sc):
    def petals(p, n):
        turn = np.arctan2(p[:, 1] - 2, np.abs(p[:, 2]) - 19)
        c = rgb(96, 92, 100) * (.78 + .4 * grain(p[:, 0] / 4, turn * 3, 5))[:, None]
        c = np.where((np.mod(turn, math.tau / 14) < .1)[:, None], c * .45, c)
        c = np.where((np.mod(p[:, 0], 15) < 1.6)[:, None], c * 1.45, c)
        return blend(c, rgb(150, 92, 58) * np.ones((len(p), 1)), (-p[:, 0] - 138) / 26)
    for d in (-1, 1):
        at = lambda x: (x, 2, 19 * d)
        sc.tube(at(-116), at(-146), 16.5, petals, 15.5, 16, cap=False)
        sc.tube(at(-146), at(-162), 15.5, petals, 12.5, 16, cap=False)
        sc.tube(at(-162), at(-138), 11.2, lambda p, n: rgb(58, 34, 38) * np.ones((len(p), 1)), 9, 16, cap=False)
        for x, r, tone in ((-150, 10.5, (214, 92, 40)), (-151, 7.4, (255, 172, 74)), (-152, 4, (255, 238, 178))):
            sc.tube(at(x), at(x - .6), r, glow(tone), r, 14)


def render(job):
    who, elevation, roll, heading = job
    art = np.array(Image.open(HERE / 'interceptor-dorsal.webp').convert('RGBA'))
    dress = (rgb(28, 104, 96), rgb(226, 118, 40), rgb(222, 208, 176))
    if who:
        art = np.dstack([vega(art[..., :3]), art[..., 3]])
        dress = (rgb(132, 42, 62), rgb(226, 178, 62), rgb(222, 208, 176))
    # Rumbo 0: visto desde atrás. Con 90 enseña el costado izquierdo, con la proa a la derecha... de la pantalla.
    sc = Scene(W, H, (W / 2, H / 2), yaw=-90 + heading, pitch=elevation, scale=SCALE, **SUNSET)
    c, s = math.cos(roll), math.sin(roll)
    sc.m = sc.m @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    hull(sc, cloud(art))
    fins(sc, dress)
    nozzles(sc)
    return sc.finish(colors=120)


def sheet(jobs, cols, name):
    with Pool() as pool:
        cells = pool.map(render, jobs, chunksize=1)
    out = Image.new('RGBA', (W * cols, H * (len(cells) // cols)))
    for i, cell in enumerate(cells):
        out.paste(cell, (i % cols * W, i // cols * H))
    out.save(HERE / name, 'WEBP', lossless=True, quality=100, method=6)
    print(name, out.size, (HERE / name).stat().st_size)


if __name__ == '__main__':
    if sys.argv[1:] in (['vuelo'], ['giro'], []):
        if sys.argv[1:] != ['giro']:
            sheet([(0, e, r, 0) for e in ELEVATIONS for r in ROLLS], len(ROLLS), 'interceptor-vuelo.webp')
        if sys.argv[1:] != ['vuelo']:
            sheet([(who, e, 0, y) for who in (0, 1) for e in VIEWS for y in HEADINGS], len(HEADINGS), 'interceptor-giro.webp')
    else:                           # muestra rápida: build-interceptor.py muestra.png
        jobs = [(0, 90, 0, 0), (0, 45, 0, 0), (0, 10, 0, 0), (0, 5, .6, 0), (0, 12, 0, 45), (0, 12, 0, 90), (1, 38, 0, 135), (1, 12, 0, 180)]
        with Pool(8) as pool:
            cells = pool.map(render, jobs)
        out = Image.new('RGB', (W * 4, H * 2), (70, 96, 140))
        for i, cell in enumerate(cells):
            out.paste(cell, (i % 4 * W, i // 4 * H), cell)
        out.resize((W * 8, H * 4), 0).save(sys.argv[1])
