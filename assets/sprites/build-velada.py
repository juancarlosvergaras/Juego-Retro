"""Pixel art de la parte de «La Velada» que aún ocurre en este mundo.

    python assets/sprites/build-velada.py

  puerta-velada.webp      8 celdas de 104 × 130: la puerta de roble del mausoleo, de cerrada a abierta
  velada-acantilado.webp  640 × 360: el borde del precipicio detrás del castillo (transparente donde hay cielo)
  velada-sima.webp        640 × 720: las dos paredes de la sima, que se repiten hacia abajo
"""
import importlib.util
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, masonry, paint, planks, flat, rgb, noise, grain  # noqa: E402
spec = importlib.util.spec_from_file_location('guarida', HERE.parent / 'worlds' / 'build-guarida.py')
G = importlib.util.module_from_spec(spec)
spec.loader.exec_module(G)
LOOK = dict(sun=(-.45, .62, .6), warm=(1.12, .92, .72), cool=(.46, .46, .6), rim=(1.0, .6, .36))
IRON = paint((92, 88, 98), 0, rust=.55, seed=4)
OAK = planks((124, 80, 48), 11, axis=0, length=200, seed=6)


def door(k):
    """k de 0 (cerrada) a 1 (abierta hacia dentro)."""
    sc = Scene(104, 130, (52, 125), yaw=0, pitch=6, scale=.68, **LOOK)
    stone = masonry((132, 122, 116), (150, 126, 102), (20, 13), moss=.7, seed=23)
    for s in (-1, 1):
        sc.box((s * 56 - 13, s * 56 + 13), (0, 112), (-12, 12), stone)
        sc.box((s * 56 - 17, s * 56 + 17), (0, 12), (-14, 16), stone)
        sc.box((s * 56 - 16, s * 56 + 16), (106, 116), (-14, 15), stone)
    # Arco de dovelas.
    for i in range(9):
        a, b = math.pi * i / 9, math.pi * (i + 1) / 9
        p = lambda r, t, z: (math.cos(t) * r, 112 + math.sin(t) * r * .92, z)
        tone = flat(rgb(*(np.array((146, 134, 124)) * (.86 + .22 * ((i * 7) % 3) / 2))), rough=.4, seed=i)
        sc.quad(p(43, a, 13), p(70, a, 13), p(70, b, 13), p(43, b, 13), tone)
        sc.quad(p(43, a, 13), p(43, b, 13), p(43, b, -12), p(43, a, -12), tone)
    # Fondo negro del cuarto que hay detrás.
    dark = flat(rgb(16, 12, 20), rough=.2)
    sc.box((-43, 43), (0, 112), (-13, -12), dark)
    for i in range(12):
        a, b = math.pi * i / 12, math.pi * (i + 1) / 12
        sc.quad((0, 112, -12), (math.cos(a) * 43, 112 + math.sin(a) * 39, -12), (math.cos(b) * 43, 112 + math.sin(b) * 39, -12), (0, 112, -12), dark)
    # Hoja única con goznes a la izquierda: gira hacia dentro.
    t = k * 1.32
    c, s = math.cos(t), math.sin(t)
    at = lambda x, y, z=0: (-42 + (x + 42) * c + z * s, y, -2 - (x + 42) * s + z * c)
    steps = np.linspace(-42, 42, 15)
    for a, b in zip(steps, steps[1:]):
        top = lambda x: 112 + 38 * math.sqrt(max(0, 1 - (x / 42.5) ** 2))
        tone = rgb(124, 80, 48) * (.82 + .3 * (int((a + 42) / 12) * 7 % 5) / 5)
        grainy = lambda p, n, tone=tone: tone * (.8 + .34 * grain(p[:, 0] / 3, p[:, 1] / 22, 5))[:, None]
        sc.quad(at(a, 1), at(b, 1), at(b, top(b)), at(a, top(a)), grainy)
    for x in (-30, -18, -6, 6, 18, 30):
        sc.line([at(x, 2, .7), at(x, 110 + 38 * math.sqrt(1 - (x / 42.5) ** 2), .7)], .7, flat(rgb(48, 28, 20)))
    for y in (18, 62, 106):
        sc.quad(at(-41, y, 2), at(34, y, 2), at(34, y + 7, 2), at(-41, y + 7, 2), IRON)
        for x in (-34, -20, -6, 8, 22):
            sc.ball(at(x, y + 3.5, 2.6), 1.9, IRON)
    sc.ring(at(30, 66, 4), (s, 0, c), 6, 1.3, IRON, steps=16, sides=6)
    # Tres huecos para las estrellas, encima de la hoja.
    for i, x in enumerate((-18, 0, 18)):
        sc.ball(at(x, 88 + (i == 1) * 7, 1.2), 5.4, flat(rgb(40, 28, 26)))
    return sc.finish(120, ink=(15, 12, 18))


def cliff():
    h, w = 360, 640
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    top = 262 + 3 * noise(xx[0] / 26, xx[0] * 0, 4) + 1.6 * noise(xx[0] / 6, xx[0] * 0, 9)
    edge = 418 + 14 * (noise(yy[:, 0] / 30, yy[:, 0] * 0, 7) - .5) + 9 * (noise(yy[:, 0] / 9, yy[:, 0] * 0, 12) - .5) - np.clip((yy[:, 0] - 262) / 98, 0, 1) * 34
    on = (yy >= top[None]) & (xx <= edge[:, None])
    c = G.rock(xx, yy, (104, 100, 116), (126, 108, 108), 38, 21) * (1.08 - .62 * np.clip((yy - 270) / 90, 0, 1))[..., None]
    turf = on & (yy < top[None] + 7 + 4 * noise(xx / 7, yy * 0, 3))
    c = np.where(turf[..., None], np.array((96, 104, 74)) * (.7 + .6 * noise(xx / 2.4, yy / 2.2, 8))[..., None], c)
    rim = on & ~np.roll(on, 1, 0)
    c = np.where((rim | np.roll(rim, 1, 0) & on)[..., None], c * 1.45 + 18, c)
    side = on & ~np.roll(on, -1, 1)
    c = np.where((side | np.roll(side, -1, 1) & on | np.roll(side, -2, 1) & on)[..., None], c * 1.35 + 14, c)
    out = np.dstack([c.clip(0, 255), on * 255]).astype('uint8')
    im = Image.fromarray(out)
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(5)
    for _ in range(150):
        x = int(rng.integers(0, 412))
        y = int(top[x]) + 1
        t = int(rng.integers(3, 9))
        d.line([(x, y), (x + int(rng.integers(-3, 4)), y - t)], fill=(int(rng.integers(74, 120)), int(rng.integers(88, 130)), int(rng.integers(56, 86)), 255))
    a = np.array(im)
    alpha = a[..., 3] > 0
    ring = np.zeros_like(alpha)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        ring |= np.roll(alpha, (dy, dx), (0, 1))
    ring[:, 0] = ring[:, -1] = ring[0] = ring[-1] = False
    ring &= ~alpha
    a[ring] = (14, 12, 20, 255)
    return Image.fromarray(a)


def shaft():
    """Paredes de la sima: el ruido se cierra sobre sí mismo cada 720 filas para que no haya costura."""
    h, w = 720, 640
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    a = G.rock(xx, yy, (74, 70, 96), (98, 82, 104), 44, 33)
    b = G.rock(xx, yy - h, (74, 70, 96), (98, 82, 104), 44, 33)
    k = np.clip((yy - (h - 120)) / 120, 0, 1)[..., None]
    c = a * (1 - k) + b * k
    wave = lambda s: 24 * np.sin(yy[:, 0] / h * 2 * np.pi * 2 + s) + 14 * np.sin(yy[:, 0] / h * 2 * np.pi * 5 + s * 2) + 7 * np.sin(yy[:, 0] / h * 2 * np.pi * 11 + s)
    left, right = 150 + wave(0), 490 + wave(2.2)
    on = (xx < left[:, None]) | (xx > right[:, None])
    near = np.minimum(np.abs(xx - left[:, None]), np.abs(xx - right[:, None]))
    c *= (.55 + .8 * np.exp(-near / 60))[..., None]
    c = np.where(((near < 3) & on)[..., None], c * 1.5 + 22, c)
    return Image.fromarray(np.dstack([c.clip(0, 255), on * 255]).astype('uint8'))


if __name__ == '__main__':
    page = Image.new('RGBA', (104 * 8, 130))
    for i in range(8):
        page.paste(door(i / 7), (i * 104, 0))
    page.save(HERE / 'puerta-velada.webp', lossless=True, method=5)
    cliff().save(HERE / 'velada-acantilado.webp', quality=90, method=5, exact=True)
    shaft().save(HERE / 'velada-sima.webp', quality=88, method=5, exact=True)
    print([(p, (HERE / p).stat().st_size) for p in ('puerta-velada.webp', 'velada-acantilado.webp', 'velada-sima.webp')])
