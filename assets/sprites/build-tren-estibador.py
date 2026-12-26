"""Piezas nuevas del Expreso 13: el Estibador 6, el freno de emergencia y los umbrales del suelo.

    python assets/sprites/build-tren-estibador.py [carpeta de vistas previas]

  tren-estibador.png, tren-pasos-estibador.webp, tren-estibador-caida.webp
        hojas del autómata del reparto con librea de carga: rojo de señales, latón y botas de acero
  tren-freno-3.webp     columna con palanca: entera, golpeada y accionada (3 de 72×112, apoyo en 36,102)
  tren-umbral.webp      plancha de paso que tapa la junta entre dos suelos (64×244)
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, rgb, paint, stripes  # noqa: E402

HERE = Path(__file__).parent
LAMP = dict(sun=(-.3, .86, .42), warm=(1.1, 1.0, .88), cool=(.42, .4, .52), rim=(1.0, .74, .5))


def hsv(rgb_):
    v = rgb_.max(-1); d = v - rgb_.min(-1); s = np.where(v > 0, d / np.maximum(v, 1e-6), 0)
    r, g, b = rgb_[..., 0], rgb_[..., 1], rgb_[..., 2]; m = np.maximum(d, 1e-6)
    return np.where(v == r, (g - b) / m % 6, np.where(v == g, (b - r) / m + 2, (r - g) / m + 4)) * 60, s, v


def paint_hsv(h, s, v):
    i = (h / 60) % 6; x = v * s; f = x * (1 - abs(i % 2 - 1)); z = np.zeros_like(v); k = i.astype(int)
    parts = [(x, f, z), (f, x, z), (z, x, f), (z, f, x), (f, z, x), (x, z, f)]
    return np.stack([np.choose(k, [p[c] for p in parts]) for c in range(3)], -1) + (v - x)[..., None]


def recolor(image):
    a = np.asarray(image.convert('RGBA')).astype(float) / 255; h, s, v = hsv(a[..., :3])
    eyes = ((h < 15) | (h > 345)) & (s > .68) & (v > .5)
    metal = ~eyes & (s < .24)
    boots = ~eyes & ~metal & ((h < 31) | (h > 330)) & (s > .3)
    cloth = ~eyes & ~metal & ~boots
    H, S, V = h.copy(), s.copy(), v.copy()
    H[cloth] = 4; S[cloth] = np.clip(s[cloth] * 1.3 + .22, 0, .84); V[cloth] = np.clip(v[cloth] * 1.45, 0, 1)
    H[metal] = 40; S[metal] = .34; V[metal] = np.clip(v[metal] * 1.02, 0, 1)
    H[boots] = 225; S[boots] = .22; V[boots] = v[boots] * 1.0
    H[eyes] = 48; S[eyes] = .6; V[eyes] = 1
    ink = np.clip((v - .07) / .12, 0, 1)[..., None]
    out = np.concatenate([a[..., :3] * (1 - ink) + np.clip(paint_hsv(H % 360, S, V), 0, 1) * ink, a[..., 3:]], -1)
    return Image.fromarray((out * 255).round().astype('uint8'), 'RGBA')


def brake(k):
    sc = Scene(72, 112, (36, 102), yaw=20, pitch=11, **LAMP)
    red, iron, brass = paint((186, 46, 44), 21, True, .12 + .2 * k, 4), flat(rgb(58, 56, 68)), flat(rgb(206, 160, 78))
    sc.box((-15, 15), (0, 5), (-11, 11), stripes((232, 180, 60), (38, 34, 46), 7), taper=1)
    sc.tube((0, 5, 0), (0, 50, 0), 5, iron, sides=14)
    sc.box((-16, 16), (48, 86), (-9, 9), red, taper=1)
    sc.box((-12, 12), (52, 82), (9, 10), flat(rgb(232, 222, 200)))
    sc.box((-10, 10), (76, 80), (10, 10.8), flat(rgb(176, 40, 40)))
    sc.box((-3, 3), (54, 74), (10, 10.6), flat(rgb(24, 20, 30)))
    # Palanca: arriba en reposo, ladeada tras el primer golpe y abajo del todo al accionarla.
    tip = [(4, 84, 26), (9, 72, 30), (4, 44, 27)][k]
    sc.line([(0, 66, 9), tip], 2.6, brass)
    sc.ball(tip, 5.4, glow(rgb(255, 92, 70)) if k < 2 else flat(rgb(120, 40, 40)))
    sc.ball((0, 92, 0), 5, glow(rgb(255, 196, 90)) if k == 2 else flat(rgb(150, 92, 44)))
    sc.tube((0, 86, 0), (0, 89, 0), 6.4, brass, sides=14)
    if k:
        sc.line([(-15, 80, 9.4), (-4, 70, 10.9), (-8, 58, 9.6)], .7, flat(rgb(20, 16, 24)))
    return sc.finish(80, ink=(16, 12, 22))


def threshold():
    sc = Scene(64, 244, (32, 3), yaw=0, pitch=40, **LAMP)
    plate = paint((116, 112, 122), 30, True, .35, 8, axis=2)
    for z in range(0, 372, 62):
        sc.box((-17, 17), (0, 2), (z, z + 61), plate)
        for x in range(-12, 13, 8):
            for q in range(z + 6, z + 60, 11):
                sc.box((x - 2.4, x + 2.4), (2, 2.8), (q, q + 2.6), flat(rgb(150, 144, 150)))
    for s in (-1, 1):
        sc.box((min(s * 17, s * 24), max(s * 17, s * 24)), (0, 3), (0, 372), stripes((214, 164, 62), (44, 38, 48), 9, axis=2))
    return sc.finish(80, ink=(16, 12, 22))


def main():
    recolor(Image.open(HERE / 'quimera-robot.png')).save(HERE / 'tren-estibador.png', optimize=True)
    recolor(Image.open(HERE / 'quimera-pasos-robot.webp')).save(HERE / 'tren-pasos-estibador.webp', lossless=True, method=6)
    falls = Image.open(HERE / 'quimera-acciones.webp').convert('RGBA')
    recolor(falls.crop((0, 11 * 112, falls.width, 12 * 112))).save(HERE / 'tren-estibador-caida.webp', lossless=True, method=6)
    page = Image.new('RGBA', (216, 112))
    for k in range(3):
        page.paste(brake(k), (k * 72, 0))
    page.save(HERE / 'tren-freno-3.webp', lossless=True, method=6)
    sill = threshold(); sill.save(HERE / 'tren-umbral.webp', lossless=True, method=6)
    if len(sys.argv) > 1:
        back = Image.new('RGBA', (1000, 520), (74, 66, 80, 255))
        big = page.resize((648, 336), 0); back.alpha_composite(big, (0, 0)); back.alpha_composite(sill, (680, 10))
        body = Image.open(HERE / 'tren-estibador.png').convert('RGBA').crop((0, 13 * 98, 500, 14 * 98)); back.alpha_composite(body.resize((900, 176), 0), (0, 340))
        back.convert('RGB').save(Path(sys.argv[1]) / 't.png')


if __name__ == '__main__':
    main()
