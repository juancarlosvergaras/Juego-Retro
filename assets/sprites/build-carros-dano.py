"""Iguala el color de los carros dañados (misión 02) al del carro intacto.

    python build-carros-dano.py

Las láminas de daño se pintaron más claras que las originales y al cambiar de
una a otra el carro parecía distinto. Aquí cada estado parte del color del carro
intacto y solo se aparta de él a medida que se quema. Las celdas no se mueven:
`frames` de wrecked-cars.js vale para las dos versiones.
"""
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
INTACT = [(14, 208, 743, 239), (787, 172, 736, 275), (11, 688, 746, 255), (778, 601, 748, 341)]
DAMAGE = [
    [(10, 72, 511, 182), (537, 108, 490, 146), (1048, 183, 474, 72)],
    [(10, 300, 511, 199), (537, 340, 494, 159), (1048, 428, 477, 72)],
    [(10, 534, 516, 190), (538, 554, 497, 173), (1047, 651, 477, 80)],
    [(12, 740, 524, 237), (544, 758, 496, 219), (1045, 887, 479, 89)],
]
# Cuánto se parece cada estado al carro intacto: abollado, ardiendo y chatarra.
KEEP = (1, .8, .45)


def match(cell, model, amount):
    """Lleva la distribución de cada canal de `cell` hacia la de `model`."""
    solid, wanted = cell[..., 3] > 128, model[..., 3] > 128
    q = np.linspace(0, 100, 65)
    for ch in range(3):
        src, ref = np.percentile(cell[..., ch][solid], q), np.percentile(model[..., ch][wanted], q)
        src = np.maximum.accumulate(src + np.arange(65) * 1e-3)
        now = cell[..., ch]
        cell[..., ch] = np.where(cell[..., 3] > 0, now + (np.interp(now, src, ref) - now) * amount, now)


def main():
    intact = np.asarray(Image.open(HERE / 'carros-destruidos-v1.png').convert('RGBA'), float)
    sheet = np.array(Image.open(HERE / 'carros-dano-v1.png').convert('RGBA'), float)
    for (x, y, w, h), row in zip(INTACT, DAMAGE):
        for (sx, sy, sw, sh), amount in zip(row, KEEP):
            match(sheet[sy:sy + sh, sx:sx + sw], intact[y:y + h, x:x + w], amount)
    out = Image.fromarray(np.clip(np.rint(sheet), 0, 255).astype(np.uint8), 'RGBA')
    out.save(HERE / 'carros-dano-v2.webp', lossless=True, method=6)
    print('carros-dano-v2.webp', out.size)


if __name__ == '__main__':
    main()
