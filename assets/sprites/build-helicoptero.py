"""Helicóptero de Vega por piezas: un solo fuselaje y dos rotores que giran de verdad.

Las hojas originales traían poses sueltas: cambiaba el número de palas, la cola y hasta
la posición del casco, y al animarlas el aparato temblaba. Aquí se toma la primera pose
de helicoptero-rescate-v3.png, se le quitan las palas y se dibujan aparte 24 fases del
rotor principal y 12 del de cola, que cubren un cuarto de vuelta (las palas son cuatro).

Salida:
  helicoptero-piezas-v1.webp   casco, puerta, rotores (lo lee helicopter-atlas.js)
  suceso-helicoptero-8.webp    versión pequeña de ocho cuadros para los fondos

Uso: python assets/sprites/build-helicoptero.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).parent
ORIGIN, SIZE = (8, 242), (504, 211)
MAST, TAIL = (297, 34), (46, 50)      # Ejes de los rotores dentro del casco.
MAIN = (424, 64)                      # Celda del rotor principal, centrada en su eje.
TAIL_CELL = 104
MAIN_PHASES, TAIL_PHASES = 24, 12
FIN = [(22, 49), (29, 41), (37, 36), (46, 35), (56, 42), (60, 57), (97, 111), (90, 119), (49, 111), (40, 87), (33, 69)]


def load(name):
    return Image.open(HERE / name).convert('RGBA')


def hull(source):
    body = source.crop((*ORIGIN, ORIGIN[0] + SIZE[0], ORIGIN[1] + SIZE[1]))
    px = body.load()
    # Palas principales: solo queda el buje.
    for y in range(44):
        for x in range(100, SIZE[0]):
            if not 276 <= x <= 318:
                px[x, y] = (0, 0, 0, 0)
    for y in range(26, 42):
        for x in range(84, 100):
            px[x, y] = (0, 0, 0, 0)
    # Cola: se borra el disco del rotor y se reconstruye la deriva que tapaba.
    mask = Image.new('L', (110, 125))
    ImageDraw.Draw(mask).polygon(FIN, fill=255)
    fin = mask.load()
    blades = Image.new('L', (110, 125))
    d = ImageDraw.Draw(blades)
    for degrees in (15, 105, 196, 288):
        a = math.radians(degrees)
        u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        d.polygon([(TAIL[0] + u[0] * r + v[0] * w, TAIL[1] + u[1] * r + v[1] * w) for r, w in ((0, -8), (56, -8), (56, 8), (0, 8))], fill=255)
    d.ellipse((TAIL[0] - 12, TAIL[1] - 12, TAIL[0] + 12, TAIL[1] + 12), fill=255)
    hidden = blades.load()
    good = {(x, y): px[x, y] for y in range(35, 119) for x in range(20, 100)
            if fin[x, y] and not hidden[x, y] and px[x, y][3] > 200 and px[x, y][1] > 55 and px[x, y][1] >= px[x, y][0] - 4}
    for y in range(0, 112):
        for x in range(0, 100):
            if not hidden[x, y]:
                # Restos del contorno de las palas; el borde de la propia deriva se respeta.
                near_fin = any(fin[fx, fy] for fx in range(max(0, x - 1), min(109, x + 2)) for fy in range(max(0, y - 1), min(124, y + 2)))
                if y < 108 and not near_fin and (x - TAIL[0]) ** 2 + (y - TAIL[1]) ** 2 < 54 ** 2:
                    px[x, y] = (0, 0, 0, 0)
                continue
            if not fin[x, y]:
                if y < 108:
                    px[x, y] = (0, 0, 0, 0)
                continue
            edge = any(not fin[x + dx, y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0)) if 0 <= x + dx < 110 and 0 <= y + dy < 125)
            if edge:
                px[x, y] = (10, 11, 7, 255)
            else:
                near = sorted(good, key=lambda g: (g[0] - x) ** 2 * 1.6 + (g[1] - y) ** 2)[:40]
                px[x, y] = (*(round(sum(good[g][i] for g in near) / len(near)) for i in range(3)), 255)
    return body


def main_rotor(phase):
    """Cuatro palas vistas casi de canto: el giro es una elipse muy aplastada."""
    cell = Image.new('RGBA', MAIN)
    cx, cy, rx, ry = MAIN[0] / 2, MAIN[1] / 2, 207, 24
    turn = phase / MAIN_PHASES * math.pi / 2
    haze = Image.new('RGBA', MAIN)
    h = ImageDraw.Draw(haze)
    h.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(30, 33, 40, 26))
    for k in range(4):
        a = turn + k * math.pi / 2
        for i, alpha in ((3, 22), (2, 34), (1, 46)):
            b0, b1 = a - i * .13, a - (i - 1) * .13
            h.polygon([(cx, cy), (cx + rx * math.cos(b0), cy + ry * math.sin(b0)), (cx + rx * math.cos(b1), cy + ry * math.sin(b1))], fill=(30, 33, 40, alpha))
    cell.alpha_composite(haze)
    d = ImageDraw.Draw(cell)
    for k in sorted(range(4), key=lambda k: math.sin(turn + k * math.pi / 2)):
        a = turn + k * math.pi / 2
        tip = (rx * math.cos(a), ry * math.sin(a))
        # Media cuerda de la pala, también aplastada por la perspectiva.
        chord = (-math.sin(a) * 9, math.cos(a) * 1.4)

        def strip(r0, r1, grow, color):
            side = (chord[0], chord[1] + (grow if math.cos(a) >= 0 else -grow))
            points = [(cx + tip[0] * r0 + side[0], cy + tip[1] * r0 + side[1]), (cx + tip[0] * r1 + side[0], cy + tip[1] * r1 + side[1]),
                      (cx + tip[0] * r1 - side[0], cy + tip[1] * r1 - side[1]), (cx + tip[0] * r0 - side[0], cy + tip[1] * r0 - side[1])]
            d.polygon([(round(x), round(y)) for x, y in points], fill=color)
        strip(.06, 1, 2.2, (12, 13, 16, 255))
        strip(.08, .985, 1.1, (43, 45, 51, 255))
        strip(.86, .92, 1.1, (196, 198, 214, 255))
        strip(.94, .985, 1.1, (214, 216, 230, 255))
    return cell


def tail_rotor(phase, source):
    cell = Image.new('RGBA', (TAIL_CELL, TAIL_CELL))
    c, turn = TAIL_CELL / 2, phase / TAIL_PHASES * math.pi / 2
    px = cell.load()
    for y in range(TAIL_CELL):
        for x in range(TAIL_CELL):
            dx, dy = x + .5 - c, y + .5 - c
            r = math.hypot(dx, dy)
            if r > 49:
                continue
            best, color = 99, (30, 33, 40, 34)
            for k in range(4):
                a = turn + k * math.pi / 2
                along, across = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
                lag = (a - math.atan2(dy, dx)) % (2 * math.pi)
                if lag < .5 and best > 6:
                    color = (30, 33, 40, round(96 - lag * 120))
                if along < 5 or along > 48.5 or abs(across) > 6 or abs(across) >= best:
                    continue
                best = abs(across)
                if abs(across) > 4.6 or along > 47:
                    color = (12, 12, 14, 255)
                elif along > 41:
                    color = (232, 24, 20, 255) if across < 2 else (178, 14, 14, 255)
                elif along > 38:
                    color = (236, 230, 226, 255)
                else:
                    color = (66, 67, 72, 255) if across < -2 else (47, 48, 53, 255) if across < 2 else (32, 33, 37, 255)
            px[x, y] = color
    # Buje original encima, siempre quieto.
    hub = source.crop((ORIGIN[0] + TAIL[0] - 10, ORIGIN[1] + TAIL[1] - 10, ORIGIN[0] + TAIL[0] + 11, ORIGIN[1] + TAIL[1] + 11))
    shape = Image.new('L', hub.size)
    ImageDraw.Draw(shape).ellipse((1, 1, 19, 19), fill=255)
    cell.paste(hub, (round(c) - 10, round(c) - 10), shape)
    return cell


def compose(body, door, mains, tails, turn):
    """Aparato entero con la puerta cerrada, para la hoja pequeña de los fondos."""
    out = Image.new('RGBA', (560, 260))
    x, y = 20, 30
    out.alpha_composite(body, (x, y))
    out.alpha_composite(door, (x + 263, y + 105))
    tail, main = tails[round(turn * 1.5 * TAIL_PHASES) % TAIL_PHASES], mains[round(turn * MAIN_PHASES) % MAIN_PHASES]
    out.alpha_composite(tail, (x + TAIL[0] - TAIL_CELL // 2, y + TAIL[1] - TAIL_CELL // 2))
    out.alpha_composite(main, (x + MAST[0] - MAIN[0] // 2, y + MAST[1] - MAIN[1] // 2))
    out.alpha_composite(body.crop((276, 14, 319, 34)), (x + 276, y + 14))
    return out


def main():
    source = load('helicoptero-rescate-v3.png')
    body = hull(source)
    door = load('helicoptero-puerta-cerrada-v1.png').crop((271, 347, 330, 417))
    mains = [main_rotor(i) for i in range(MAIN_PHASES)]
    tails = [tail_rotor(i, source) for i in range(TAIL_PHASES)]
    sheet = Image.new('RGBA', (1696, 720))
    sheet.alpha_composite(body, (0, 0))
    sheet.alpha_composite(door, (512, 0))
    for i, cell in enumerate(mains):
        sheet.alpha_composite(cell, (i % 4 * MAIN[0], 216 + i // 4 * MAIN[1]))
    for i, cell in enumerate(tails):
        sheet.alpha_composite(cell, (i * TAIL_CELL, 608))
    sheet.save(HERE / 'helicoptero-piezas-v1.webp', lossless=True, quality=100, method=6)
    # Ocho cuadros: tres cuartos de vuelta repartidos, para que el bucle no se note.
    small, scale = Image.new('RGBA', (1320, 87)), 141 / 504
    for i in range(8):
        art = compose(body, door, mains, tails, i * 3 / 8)
        art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
        px = art.load()
        for y in range(art.height):
            for x in range(art.width):
                r, g, b, a = px[x, y]
                px[x, y] = (r, g, b, 255 if a > 150 else 0 if a < 40 else a)
        small.alpha_composite(art, (i * 165 + 14, 18))
    small.save(HERE / 'suceso-helicoptero-8.webp', lossless=True, quality=100, method=6)


if __name__ == '__main__':
    main()
