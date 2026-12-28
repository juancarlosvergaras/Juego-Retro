"""Roca que se desprende en la chimenea del nivel secreto: ocho giros con aristas, vetas y musgo.
Uso: python build-roca.py"""
import math, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from modelo_pixel import Scene, rgb, grain, noise, blend  # noqa: E402
S, N = 48, 8


def stone(p, n):
    c = rgb(132, 120, 122) * (.66 + .6 * grain(p[:, 0] / 6, p[:, 1] / 6 + p[:, 2] / 9, 7))[:, None]
    vein = np.abs(noise(p[:, 0] / 7 + p[:, 2] / 9, p[:, 1] / 7, 12) - .5) < .035
    c = np.where(vein[:, None], c * .5, c)
    return blend(c, rgb(92, 104, 62) * np.ones_like(c), np.clip((noise(p[:, 0] / 8, p[:, 2] / 8 + p[:, 1] / 11, 3) - .66) * 5, 0, .7))


rng = np.random.default_rng(5); cuts = [(d / np.linalg.norm(d), rng.uniform(.68, .9)) for d in rng.normal(size=(15, 3))]
out = Image.new('RGBA', (S * N, S))
for f in range(N):
    a = f * math.tau / N; rows = []
    for v in np.linspace(.02, math.pi - .02, 19):
        row = []
        for u in np.linspace(0, math.tau, 31):
            d = np.array([math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)])
            r = min([1.0] + [h / max(1e-3, float(d @ k)) for k, h in cuts if d @ k > 0])  # caras planas
            x, y, z = d * r * np.array([18, 14.5, 15]); row.append((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z))
        rows.append(row)
    sc = Scene(S, S, (S // 2, S // 2), yaw=0, pitch=0, sun=(-.42, .66, .6), warm=(1.16, 1.0, .82), cool=(.46, .46, .6), rim=(1.0, .72, .5)); sc.grid(rows, stone)
    out.alpha_composite(sc.finish(40, ink=(15, 12, 18)), (f * S, 0))
out.save(os.path.join(HERE, 'guarida-roca-8.webp'), lossless=True, method=6)
