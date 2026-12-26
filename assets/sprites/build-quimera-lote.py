"""Lote 10, el subjefe del Distrito Quimera.

No dibuja una figura nueva: recolorea las tres hojas del infectado del reparto (acciones, pasos y
caídas). El uniforme pasa a mono naranja de ensayo, la piel a verde de suero y las botas a gris.
"""
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent


def hsv(rgb):
    v = rgb.max(-1); d = v - rgb.min(-1); s = np.where(v > 0, d / np.maximum(v, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; m = np.maximum(d, 1e-6)
    h = np.where(v == r, (g - b) / m % 6, np.where(v == g, (b - r) / m + 2, (r - g) / m + 4)) * 60
    return h, s, v


def paint(h, s, v):
    i = (h / 60) % 6; x = v * s; f = x * (1 - abs(i % 2 - 1)); z = np.zeros_like(v); k = i.astype(int)
    parts = [(x, f, z), (f, x, z), (z, x, f), (z, f, x), (f, z, x), (x, z, f)]
    out = np.stack([np.choose(k, [p[c] for p in parts]) for c in range(3)], -1)
    return out + (v - x)[..., None]


def recolor(image):
    a = np.asarray(image.convert('RGBA')).astype(float) / 255; h, s, v = hsv(a[..., :3])
    eyes = (h > 150) & (h < 230) & (s > .35) & (v > .4)
    skin = ~eyes & (v > .42) & (s < .36)
    boots = ~eyes & ~skin & ((h < 31) | (h > 330)) & (s > .3)
    cloth = ~eyes & ~skin & ~boots
    H, S, V = h.copy(), s.copy(), v.copy()
    H[cloth] = 17 + (h[cloth] - 45) * .12; S[cloth] = np.clip(s[cloth] * 1.55 + .16, 0, .86); V[cloth] = np.clip(v[cloth] * 1.62, 0, 1)
    H[skin] = 96; S[skin] = np.clip(.62 - v[skin] * .28, .2, .6); V[skin] = np.clip(v[skin] * 1.04, 0, 1)
    H[boots] = 250; S[boots] = .2; V[boots] = v[boots] * .82
    H[eyes] = 48; S[eyes] = .55; V[eyes] = 1
    # Lo casi negro es el contorno: no se tiñe.
    ink = np.clip((v - .07) / .12, 0, 1)[..., None]
    out = np.concatenate([a[..., :3] * (1 - ink) + np.clip(paint(H % 360, S, V), 0, 1) * ink, a[..., 3:]], -1)
    return Image.fromarray((out * 255).round().astype('uint8'), 'RGBA')


recolor(Image.open(HERE / 'quimera-infected.png')).save(HERE / 'quimera-lote.png', optimize=True)
recolor(Image.open(HERE / 'quimera-pasos-infected.webp')).save(HERE / 'quimera-pasos-lote.webp', lossless=True, method=6)
actions = Image.open(HERE / 'quimera-acciones.webp').convert('RGBA')
recolor(actions.crop((0, 112, actions.width, 224))).save(HERE / 'quimera-lote-caida.webp', lossless=True, method=6)
