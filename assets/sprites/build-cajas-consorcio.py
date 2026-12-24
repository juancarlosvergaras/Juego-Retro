"""Cajas numeradas del Consorcio, a partir del contenedor de la cubierta (misiones 03 a 06).

    python assets/sprites/build-cajas-consorcio.py

Genera cajas-consorcio-v1.webp, nueve celdas de 278×199:
  0  lote 08 cerrado
  1  lote 08 abierto y vacío, con los anclajes rotos
  2  lote 09 abierto: un asiento de piloto que nadie ha usado
  3  lote 10 cerrado
  4  lote 10 abierto y vacío: huellas de orugas y cadenas sueltas
  5  lote 11 cerrado
  6  lote 11 abierto: el armario de sueros, con una sola ampolla cargada
  7  lote 12 cerrado
  8  lote 12 reventado desde dentro: cascotes de piedra y la chapa doblada
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
W, H = 278, 199
DIGITS = {'0': ('01110', '11011', '11011', '11011', '11011', '11011', '01110'),
          '1': ('00110', '01110', '11110', '00110', '00110', '00110', '11111'),
          '2': ('01110', '11011', '00011', '00110', '01100', '11000', '11111'),
          '8': ('01110', '11011', '11011', '01110', '11011', '11011', '01110'),
          '9': ('01110', '11011', '11011', '01111', '00011', '11011', '01110')}


def number(draw, text, x, y, k, color):
    for i, char in enumerate(text):
        for row, line in enumerate(DIGITS[char]):
            for col, on in enumerate(line):
                if on == '1':
                    px, py = x + (i * 6 + col) * k, y + row * k
                    draw.rectangle((px, py, px + k - 1, py + k - 1), fill=color)


def base():
    atlas = Image.open(HERE.parent / 'worlds/mission-03/cubierta-atlas-v1.png').convert('RGBA')
    box = atlas.crop((626, 683, 626 + W, 683 + H))
    box.putalpha(box.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return box


def closed(text):
    box = base()
    draw = ImageDraw.Draw(box)
    # Chapa atornillada sobre el aspa de la puerta.
    draw.rectangle((62, 72, 158, 130), fill=(14, 18, 18, 255))
    draw.rectangle((65, 75, 155, 127), fill=(92, 100, 90, 255))
    draw.rectangle((65, 75, 155, 78), fill=(132, 140, 126, 255))
    draw.rectangle((65, 124, 155, 127), fill=(58, 66, 60, 255))
    for x, y in ((69, 81), (149, 81), (69, 119), (149, 119)):
        draw.rectangle((x, y, x + 2, y + 2), fill=(30, 36, 34, 255))
    number(draw, text, 80, 84, 5, (236, 230, 206, 255))
    return box


def opened(text):
    box = base()
    draw = ImageDraw.Draw(box)
    x0, y0, x1, y1 = 27, 34, 201, 167
    draw.rectangle((x0 - 3, y0 - 3, x1 + 3, y1 + 3), fill=(9, 12, 14, 255))
    draw.rectangle((x0, y0, x1, y1), fill=(17, 22, 26, 255))
    # Fondo de la caja: chapas verticales y una rendija de luz por arriba.
    for i, x in enumerate(range(x0 + 14, x1 - 12, 22)):
        draw.rectangle((x, y0 + 12, x + 15, y1 - 16), fill=(27, 34, 39, 255) if i % 2 else (23, 29, 34, 255))
        draw.rectangle((x, y0 + 12, x + 1, y1 - 16), fill=(41, 52, 58, 255))
    draw.rectangle((x0, y1 - 15, x1, y1), fill=(35, 41, 42, 255))
    draw.rectangle((x0, y1 - 15, x1, y1 - 13), fill=(63, 73, 72, 255))
    for x in range(x0 + 6, x1 - 8, 24):
        draw.polygon(((x, y1), (x + 8, y1), (x + 14, y1 - 7), (x + 6, y1 - 7)), fill=(178, 130, 34, 255))
    if text == '10':
        # Huellas de orugas hacia fuera y las cadenas que sujetaban el casco.
        for left in (58, 138):
            for i in range(6):
                y = y1 - 26 + i * 4
                draw.rectangle((left - i, y, left + 28 + i, y + 1), fill=(8, 10, 12, 255))
                draw.rectangle((left - i, y + 2, left + 28 + i, y + 2), fill=(96, 78, 44, 255))
        for x, length in ((40, 62), (186, 50)):
            for i in range(0, length, 7):
                draw.rectangle((x, y0 + i, x + 5, y0 + i + 5), fill=(8, 10, 12, 255))
                draw.rectangle((x + 1, y0 + i + 1, x + 4, y0 + i + 3), fill=(122, 126, 120, 255))
        draw.rectangle((96, 92, 134, 120), fill=(8, 10, 12, 255))
        draw.rectangle((99, 95, 131, 117), fill=(52, 20, 16, 255))
        for i, w in enumerate((24, 15, 27, 11)):
            draw.rectangle((102, 99 + i * 4, 102 + w, 100 + i * 4), fill=(255, 106, 70, 255))
    elif text == '11':
        # Armario de sueros: dos baldas de ampollas gastadas y una dosis encendida en su soporte.
        ink, steel, lit = (8, 10, 12, 255), (58, 70, 78, 255), (110, 128, 136, 255)
        for y in (104, 142):
            draw.rectangle((40, y, 190, y + 7), fill=ink)
            draw.rectangle((42, y + 1, 188, y + 5), fill=steel)
            draw.rectangle((42, y + 1, 188, y + 2), fill=lit)
        for y in (104, 142):
            for i, x in enumerate(range(48, 182, 17)):
                if y == 104 and 88 <= x <= 132:
                    continue
                draw.rectangle((x, y - 22, x + 9, y), fill=ink)
                draw.rectangle((x + 2, y - 18, x + 7, y - 1), fill=(38, 52, 58, 255))
                draw.rectangle((x + 2, y - 18, x + 3, y - 1), fill=(84, 104, 110, 255))
                draw.rectangle((x + 2, y - 21, x + 7, y - 19), fill=(120, 126, 122, 255))
                if (i + y) % 3 == 0:
                    draw.rectangle((x + 4, y - 7, x + 7, y - 1), fill=(120, 48, 34, 255))
        for grow, tint in ((13, (52, 30, 14, 255)), (8, (96, 48, 16, 255))):
            draw.rectangle((104 - grow, 78 - grow, 125 + grow, 103), fill=tint)
        draw.rectangle((102, 74, 127, 104), fill=ink)
        draw.rectangle((105, 80, 124, 101), fill=(226, 104, 30, 255))
        draw.rectangle((105, 80, 109, 101), fill=(255, 190, 92, 255))
        draw.rectangle((112, 84, 115, 87), fill=(255, 236, 178, 255))
        draw.rectangle((117, 91, 119, 93), fill=(255, 236, 178, 255))
        draw.rectangle((107, 74, 122, 79), fill=(150, 160, 160, 255))
        draw.rectangle((107, 74, 122, 75), fill=(206, 214, 210, 255))
    elif text == '12':
        # Lo que había dentro salió por el fondo: chapa rasgada, noche detrás y cascotes grises.
        ink = (8, 10, 12, 255)
        hole = ((62, 150), (54, 116), (70, 84), (92, 66), (116, 74), (142, 62), (166, 88), (178, 120), (168, 150))
        draw.polygon(hole, fill=ink)
        draw.polygon([(114 + (x - 114) * .9, 112 + (y - 112) * .88) for x, y in hole], fill=(38, 30, 66, 255))
        draw.polygon([(114 + (x - 114) * .86, 118 + (y - 118) * .74) for x, y in hole], fill=(92, 48, 82, 255))
        draw.rectangle((70, 132, 164, 150), fill=(196, 96, 66, 255))
        for i, x in enumerate(range(72, 162, 9)):
            draw.rectangle((x, 138 - (i * 7) % 16, x + 7, 151), fill=(24, 22, 38, 255))
        for x, y in hole:
            dx, dy = (6 if x > 114 else -6), (5 if y > 108 else -7)
            draw.polygon(((x - 4, y), (x + 4, y), (x + dx, y + dy)), fill=(110, 124, 130, 255))
        for x, y, r in ((44, 158, 9), (66, 161, 6), (88, 157, 10), (128, 160, 7), (152, 156, 11), (184, 160, 7)):
            draw.polygon(((x - r - 1, y + 7), (x - r + 2, y - r // 2), (x, y - r), (x + r, y - 2), (x + r + 1, y + 7)), fill=ink)
            draw.polygon(((x - r + 1, y + 5), (x - r + 3, y - r // 2 + 1), (x, y - r + 2), (x + r - 2, y - 1), (x + r - 1, y + 5)), fill=(120, 120, 132, 255))
            draw.line((x - r + 3, y - r // 2 + 1, x, y - r + 2), fill=(176, 176, 186, 255))
    elif text == '08':
        # Anclajes partidos y cables sueltos: lo que había dentro salió por su pie.
        for x, top, length in ((48, y0, 38), (74, y0, 22), (156, y0, 46), (180, y0, 28)):
            draw.rectangle((x, top, x + 5, top + length), fill=(8, 10, 12, 255))
            draw.rectangle((x + 1, top, x + 3, top + length - 1), fill=(96, 104, 104, 255))
            draw.rectangle((x - 1, top + length, x + 6, top + length + 4), fill=(178, 92, 36, 255))
        for x, w in ((44, 26), (96, 18), (150, 34)):
            draw.rectangle((x, y1 - 21, x + w, y1 - 13), fill=(8, 10, 12, 255))
            draw.rectangle((x + 1, y1 - 20, x + w - 1, y1 - 15), fill=(70, 84, 94, 255))
            draw.rectangle((x + 1, y1 - 20, x + w - 1, y1 - 19), fill=(116, 134, 144, 255))
    else:
        # Asiento de piloto con arnés, iluminado desde el tablero.
        ink, steel, lit = (8, 10, 12, 255), (58, 70, 78, 255), (102, 120, 128, 255)
        draw.rectangle((88, 62, 142, 142), fill=ink)
        draw.rectangle((91, 65, 139, 126), fill=steel)
        draw.rectangle((91, 65, 94, 126), fill=lit)
        draw.rectangle((98, 74, 132, 122), fill=(32, 38, 42, 255))
        draw.rectangle((100, 52, 130, 66), fill=ink)
        draw.rectangle((103, 55, 127, 66), fill=steel)
        draw.rectangle((80, 126, 150, 142), fill=ink)
        draw.rectangle((83, 129, 147, 139), fill=steel)
        draw.rectangle((83, 129, 147, 131), fill=lit)
        draw.rectangle((106, 142, 124, 153), fill=ink)
        for x in (105, 121):
            draw.rectangle((x, 72, x + 4, 128), fill=(176, 52, 38, 255))
            draw.rectangle((x, 72, x + 1, 128), fill=(226, 92, 62, 255))
        draw.rectangle((103, 104, 128, 111), fill=(200, 160, 60, 255))
        draw.rectangle((164, 96, 190, 122), fill=ink)
        draw.rectangle((167, 99, 187, 119), fill=(18, 58, 52, 255))
        for i, w in enumerate((14, 9, 16, 6)):
            draw.rectangle((169, 102 + i * 4, 169 + w, 103 + i * 4), fill=(104, 236, 196, 255))
    # Placa del lote, colgada del dintel.
    big = text != '09'
    draw.rectangle((74, 26, 156, 72) if big else (30, 40, 82, 72), fill=(9, 12, 14, 255))
    if big:
        draw.rectangle((77, 29, 153, 69), fill=(92, 100, 90, 255))
        draw.rectangle((77, 29, 153, 31), fill=(140, 148, 132, 255))
        number(draw, text, 88, 34, 5, (236, 230, 206, 255))
    else:
        draw.rectangle((32, 42, 80, 70), fill=(226, 178, 66, 255))
        draw.rectangle((32, 42, 80, 43), fill=(255, 224, 140, 255))
        number(draw, text, 35, 46, 3, (28, 20, 10, 255))
    return box


if __name__ == '__main__':
    page = Image.new('RGBA', (W * 9, H))
    for i, cell in enumerate((closed('08'), opened('08'), opened('09'), closed('10'), opened('10'), closed('11'), opened('11'),
                              closed('12'), opened('12'))):
        page.paste(cell, (i * W, 0))
    page.save(HERE / 'cajas-consorcio-v1.webp', lossless=True, quality=100, method=6)
