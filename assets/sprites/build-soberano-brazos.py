"""Brazos del Soberano: los mismos tentáculos de sus hojas, en movimiento continuo.

    python assets/sprites/build-soberano-brazos.py [carpeta de vistas previas]

  assets/sprites/soberano-brazos.webp   32 cuadros de 190×200, 16 por fila, con la base en (110,190)
      fila 0: vaivén en bucle, detrás del cuerpo · fila 1: brota, se alza, azota y se recoge
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, rgb, noise  # noqa: E402

HERE = Path(__file__).parent
VOID = dict(sun=(-.45, .70, .55), warm=(1.12, .98, 1.12), cool=(.34, .28, .52), rim=(.86, .52, 1.0))
N, W, H = 16, 190, 200
smooth = lambda t: (lambda u: u * u * (3 - 2 * u))(max(0, min(1, t)))


def skin(seed):
    """Piel morada con manchas y el brillo húmedo de la hoja original."""
    base, dark, wet = rgb(126, 44, 134), rgb(70, 24, 92), rgb(214, 128, 214)

    def mat(p, n):
        u, v = p[..., 0] * .13 + seed, p[..., 1] * .10
        spots = np.clip((noise(u, v, seed) - .46) * 3, 0, 1)[..., None]
        shine = np.clip((n[..., 1] * .5 - n[..., 0] * .62 + n[..., 2] * .42 - .80) * 7, 0, 1)[..., None]
        out = base * (1 - spots * .55) + dark * spots * .55
        return out * (1 - shine * .75) + wet * shine * .75
    return mat


def curve(k, attack):
    """Puntos del brazo desde la base a la punta: cada tramo gira un poco más que el anterior."""
    u = k / N
    if not attack:
        t = u * math.tau
        long, bend = 176, [(.09 * math.sin(t) + .24 * math.sin(t - j * .30) * (j / 18) + .62 * max(0, (j - 8) / 10) ** 1.5) for j in range(19)]
    else:
        up, whip, back = smooth(u / .30), smooth((u - .40) / .16), smooth((u - .72) / .28)
        long = 172 * up * (1 - back)
        curl = .15 * (1 - whip) + .09 * whip
        bend = [(-.10 + .30 * whip) * (j < 9) + curl * (j >= 9) + .52 * max(0, (j - 11) / 7) ** 1.6 + .05 * math.sin(u * 9 - j * .5) for j in range(19)]
    pts, x, y, a = [(0., 0.)], 0., 0., math.pi / 2 + (.10 if not attack else .28 * (1 - smooth((k / N - .40) / .16)) - .12)
    for j in range(18):
        a += bend[j] * (.62 if not attack else .60)
        x += math.cos(a) * long / 18
        y += math.sin(a) * long / 18
        pts.append((x, y))
    return pts


def arm(i):
    attack, k = i >= N, i % N
    sc = Scene(W, H, (110, 190), yaw=0, pitch=6, **VOID)
    pts = curve(k, attack)
    if max(abs(p[0]) + abs(p[1]) for p in pts) > 6:
        body, ring = skin(3 + attack), flat(rgb(34, 20, 54))
        thick = [15.5 * (1 - j / 18) ** .8 + 1.7 for j in range(19)]
        for j in range(18):
            a, b = pts[j], pts[j + 1]
            sc.tube((a[0], a[1], 0), (b[0], b[1], 0), thick[j], body, r2=thick[j + 1], sides=20, part=900, cap=False)
            sc.ball((b[0], b[1], 0), thick[j + 1] * .985, body, part=900)
        # Ventosas encendidas en la cara interior, cada vez más pequeñas.
        for j in range(1, 17, 2):
            a, b = pts[j], pts[j + 1]
            l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            nx, ny = -(b[1] - a[1]) / l, (b[0] - a[0]) / l
            r = thick[j]
            c = (a[0] + nx * r * .78, a[1] + ny * r * .78, r * .60)
            sc.ball(c, r * .46, ring, part=901)
            sc.ball((c[0] + nx * r * .10, c[1] + ny * r * .10, c[2] + r * .20), r * .30, glow(rgb(40, 172, 186)), part=902)
            sc.ball((c[0] - r * .06, c[1] + r * .10, c[2] + r * .42), r * .11, glow(rgb(170, 246, 246)), part=902)
        # Garra de hueso en la punta.
        a, b = pts[-2], pts[-1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        sc.tube((b[0], b[1], 0), (b[0] + dx * 1.3 - dy * .5, b[1] + dy * 1.3 + dx * .5, 0), 2.6, flat(rgb(214, 190, 150)), r2=.5, sides=10)
    if attack:
        lift = math.sin(min(1, k / N * 1.5) * math.pi)
        rng = np.random.default_rng(5)
        for q in range(15):
            s = -1 if q % 2 else 1
            d, r = rng.uniform(10, 44), rng.uniform(2.6, 6.2)
            x, y = s * d * (.7 + .4 * lift), max(0, lift * rng.uniform(0, 34) * (1 - d / 60))
            tone = flat(rgb(74, 60, 96) if q % 3 else rgb(46, 38, 66))
            sc.quad((x - r, y, 4 + q % 5), (x, y + r * 1.5, 7), (x + r, y + r * .3, 4 + q % 5), (x, y - r * .5, 8), tone, None, [(-.3, .7, .6)] * 4)
    return sc.finish(110, ink=(14, 9, 24))


def main():
    page = Image.new('RGBA', (W * N, H * 2))
    with Pool(8) as pool:
        for i, cell in enumerate(pool.map(arm, range(N * 2))):
            page.paste(cell, (i % N * W, i // N * H))
    page.save(HERE / 'soberano-brazos.webp', 'WEBP', lossless=True, quality=100, method=6)
    if len(sys.argv) > 1:
        back = Image.new('RGBA', page.size, (52, 46, 78, 255))
        back.alpha_composite(page)
        back.convert('RGB').resize((page.width // 2 * 1, page.height // 2 * 1), 0).save(Path(sys.argv[1]) / 'brazos.png')
        back.convert('RGB').crop((0, 200, 1500, 400)).save(Path(sys.argv[1]) / 'brazos-1.png')


if __name__ == '__main__':
    main()
