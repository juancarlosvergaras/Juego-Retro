"""El Notario, fugitivo de Fuga del Sol, y su placa de matrícula.

Sale del reparto del juego (filas 3 a 5 de compradores-centro.webp): traje azul noche, pelo cano
y gafas. Salida: fuga-notario-8.webp, tres filas de ocho cuadros de 80x80 (gesto, miedo, carrera).
"""
import colorsys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
SIZE = 80


def suit(image):
    out = image.convert('RGBA')
    px = out.load()
    box = out.getbbox()
    top = box[1]
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 40:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            h *= 360
            head, shoes = y < top + 17, y > box[3] - 8
            if y < top + 18 and v < .50 and s > .25 and 14 < h < 50:
                # Pelo castaño a canas, con su mismo volumen.
                k = min(1, v * 1.55 + .05)
                r, g, b = 206 * k, 210 * k, 220 * k
            elif (y > top + 15 or y > top + 11 and h < 15 and s > .62 and x < 36) and not shoes and (h < 21 or h > 340) and s > .50 and v > .12:
                # Cazadora granate a traje azul noche.
                k = v * 1.15
                r, g, b = 62 * k + 4, 84 * k + 6, 150 * k + 10
            elif not head and 195 < h < 265 and s > .12 and v > .12:
                # Vaqueros a pantalón gris.
                k = v * 1.05
                r, g, b = 112 * k, 108 * k, 118 * k
            elif not head and not shoes and 35 < h < 56 and v > .45:
                # Camiseta a camisa blanca.
                r, g, b = 236 * v, 236 * v, 226 * v
            px[x, y] = (int(min(255, r)), int(min(255, g)), int(min(255, b)), a)
    return out


def cells():
    page = Image.open(HERE / 'compradores-centro.webp').convert('RGBA')
    return [[suit(page.crop((x * SIZE, y * SIZE, x * SIZE + SIZE, y * SIZE + SIZE))) for x in range(8)] for y in (3, 4, 5)]


if __name__ == '__main__':
    page = Image.new('RGBA', (SIZE * 8, SIZE * 3))
    for y, row in enumerate(cells()):
        for x, face in enumerate(row):
            page.paste(face, (x * SIZE, y * SIZE))
    page.save(HERE / 'fuga-notario-8.webp', lossless=True, quality=100, method=6)
    print('fuga-notario-8.webp', page.size)
