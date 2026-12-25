"""Cuadros intermedios de las láminas de historia: de 8 dibujos a 24, para que el movimiento sea continuo.

    python assets/sprites/build-historia-24.py

Lee historia-*-8.webp (4×2 celdas de 512×216) y escribe historia-*-24.webp (6×4). Entre dos
dibujos seguidos se mide hacia dónde se mueve cada zona y se avanza un tercio cada vez. Donde
algo aparece o se tapa, los dos dibujos se funden en vez de arrastrarse.
"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
W, H = 512, 216
PLATES = ['four-intro', 'four-outro', 'five-intro', 'five-outro', 'six-outro', 'seven-intro', 'seven-outro', 'eight-signal']


def flow(a, b):
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    blur = lambda m: cv2.GaussianBlur(cv2.cvtColor(m, cv2.COLOR_RGB2GRAY), (0, 0), 1.4)
    field = dis.calc(blur(a), blur(b), None)
    return cv2.GaussianBlur(field, (0, 0), 3)


def shift(image, field, amount):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    return cv2.remap(image, x + field[..., 0] * amount, y + field[..., 1] * amount, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)


def between(a, b, u):
    go, back = flow(a, b), flow(b, a)
    first, second = shift(a, go, -u).astype(np.float32), shift(b, back, -(1 - u)).astype(np.float32)
    # Fiabilidad: ida y vuelta deben anularse; si no, cada zona cae del lado del dibujo más cercano.
    near = second if u > .5 else first
    gap = np.abs(first - second).max(axis=2, keepdims=True)
    mix = first * (1 - u) + second * u
    sure = np.clip(1 - (gap - 24) / 60, 0, 1)
    sure = cv2.GaussianBlur(sure, (0, 0), 1.2)[..., None]
    return np.clip(near * sure + mix * (1 - sure), 0, 255).astype(np.uint8)


def build(name):
    sheet = np.array(Image.open(HERE / f'historia-{name}-8.webp').convert('RGB'))
    drawn = [sheet[i // 4 * H:i // 4 * H + H, i % 4 * W:i % 4 * W + W] for i in range(8)]
    frames = []
    for a, b in zip(drawn, drawn[1:]):
        frames += [a, between(a, b, 1 / 3), between(a, b, 2 / 3)]
    frames += [drawn[7]] * (24 - len(frames))
    out = np.zeros((H * 4, W * 6, 3), np.uint8)
    for i, f in enumerate(frames):
        out[i // 6 * H:i // 6 * H + H, i % 6 * W:i % 6 * W + W] = f
    path = HERE / f'historia-{name}-24.webp'
    Image.fromarray(out).save(path, quality=86, method=6)
    print(path.name, path.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    for plate in PLATES:
        build(plate)
