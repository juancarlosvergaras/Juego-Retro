"""Cajas del Consorcio para los planos de historia, con la misma chapa de cajas-consorcio-v1.webp.

    python assets/sprites/build-cajas-lotes.py

Genera cajas-lotes-v1.webp, cinco celdas de 278×199:
  0  caja sellada: el hexágono del Consorcio, sin número
  1  lote 06 cerrado
  2  lote 07 cerrado
  3  lote 13 cerrado, con agujeros para respirar
  4  lote 13 abierto y vacío: agujeros, correas nuevas y un asiento
"""
import importlib.util
import math
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
spec = importlib.util.spec_from_file_location('cajas', HERE / 'build-cajas-consorcio.py')
C = importlib.util.module_from_spec(spec)
spec.loader.exec_module(C)
C.DIGITS.update({'3': ('01110', '11011', '00011', '00110', '00011', '11011', '01110'),
                 '6': ('01110', '11011', '11000', '11110', '11011', '11011', '01110'),
                 '7': ('11111', '00011', '00011', '00110', '00110', '01100', '01100')})


def holes(box, places=range(6)):
    """Una fila de agujeros perforados bajo el larguero de arriba, con el borde levantado."""
    draw = ImageDraw.Draw(box)
    for i in places:
        x, y = 48 + i * 24, 50
        draw.ellipse((x - 6, y - 6, x + 7, y + 7), fill=(150, 158, 146, 255))
        draw.ellipse((x - 6, y - 5, x + 7, y + 7), fill=(62, 70, 66, 255))
        draw.ellipse((x - 4, y - 4, x + 5, y + 5), fill=(6, 8, 9, 255))
    return box


def sealed():
    box = C.closed('')
    draw = ImageDraw.Draw(box)
    hexagon = [(110 + 21 * math.cos(math.tau * i / 6 + math.tau / 12), 101 + 21 * math.sin(math.tau * i / 6 + math.tau / 12)) for i in range(6)]
    draw.line(hexagon + hexagon[:2], fill=(216, 162, 58, 255), width=5)
    draw.arc((100, 91, 120, 111), 45, 315, fill=(216, 162, 58, 255), width=4)
    return box


def empty():
    box = holes(C.opened('13'), (0, 5))
    draw = ImageDraw.Draw(box)
    # Asiento con correas naranjas sin estrenar.
    draw.rectangle((92, 74, 136, 138), fill=(18, 23, 27, 255))
    draw.rectangle((95, 77, 133, 135), fill=(70, 80, 84, 255))
    draw.rectangle((95, 77, 133, 80), fill=(118, 130, 132, 255))
    draw.rectangle((84, 134, 144, 148), fill=(18, 23, 27, 255))
    draw.rectangle((87, 136, 141, 145), fill=(88, 99, 102, 255))
    for x in (102, 119):
        draw.rectangle((x, 77, x + 7, 135), fill=(226, 104, 34, 255))
        draw.rectangle((x, 77, x + 1, 135), fill=(255, 158, 78, 255))
    draw.rectangle((95, 108, 133, 115), fill=(226, 104, 34, 255))
    draw.rectangle((109, 105, 119, 118), fill=(226, 214, 160, 255))
    return box


cells = [sealed(), C.closed('06'), C.closed('07'), holes(C.closed('13')), empty()]
sheet = Image.new('RGBA', (C.W * len(cells), C.H))
for i, cell in enumerate(cells):
    sheet.paste(cell, (i * C.W, 0))
sheet.save(HERE / 'cajas-lotes-v1.webp', lossless=True, method=6)
