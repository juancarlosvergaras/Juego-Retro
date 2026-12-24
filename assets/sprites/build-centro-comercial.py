"""Piezas del centro comercial del Consorcio (misión 06): antena, arco de seguridad y vitrina.

    python assets/sprites/build-centro-comercial.py

Genera, siempre en píxel duro y con los grises de acero de las demás misiones:
  antena-consorcio-8.webp   ocho celdas de 150×400 con el pie en la base:
                            0-3 emitiendo (la señal sube por el mástil), 4-5 chispazo, 6-7 apagada
  arco-seguridad-8.webp     ocho celdas de 120×150, dos filas (detrás / delante de quien pasa):
                            0-1 en espera, 2-5 lectura de abajo arriba, 6-7 alarma con el 09
  vitrina-lote-09.webp      cuatro celdas de 96×128: la vitrina vacía con la silueta del cazador
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
INK, DARK, STEEL, LIT, PALE = '#0a0f14', '#1b262e', '#3c4f5b', '#6d8794', '#a9c0c8'
YELLOW, CYAN, RED, GREEN = '#e0a83a', '#6fe6f2', '#ff4a3a', '#6fe39a'
FONT = {
    'A': '010 101 111 101 101', 'C': '011 100 100 100 011', 'D': '110 101 101 101 110', 'E': '111 100 110 100 111',
    'L': '100 100 100 100 111', 'O': '010 101 101 101 010', 'R': '110 101 110 101 101', 'S': '011 100 010 001 110',
    'T': '111 010 010 010 010', 'V': '101 101 101 101 010', '0': '111 101 101 101 111', '9': '111 101 111 001 110',
}


def text(d, word, x, y, color, k=1):
    for i, char in enumerate(word):
        if char == ' ':
            continue
        for row, line in enumerate(FONT[char].split()):
            for col, on in enumerate(line):
                if on == '1':
                    px, py = x + (i * 4 + col) * k, y + row * k
                    d.rectangle((px, py, px + k - 1, py + k - 1), fill=color)


def width(word, k=1):
    return (len(word) * 4 - 1) * k


def bar(d, box, body=STEEL, light=LIT, shade=DARK):
    """Pieza de acero: contorno, cara, arista iluminada a la izquierda y arriba."""
    x0, y0, x1, y1 = box
    d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=INK)
    d.rectangle(box, fill=body)
    d.line((x0, y0, x1, y0), fill=light)
    d.line((x0, y0, x0, y1), fill=light)
    d.line((x1, y0 + 1, x1, y1), fill=shade)


def dish(d, x, y, r, face=1):
    """Parábola de perfil: plato, reborde y brazo del receptor."""
    d.rectangle((x - face * 9 - 3, y - 3, x - face * 9 + 3, y + 3), fill=INK)
    d.rectangle((x - face * 9 - 2, y - 2, x - face * 9 + 2, y + 2), fill=STEEL)
    d.ellipse((x - r // 2 - 1, y - r - 1, x + r // 2 + 1, y + r + 1), fill=INK)
    d.ellipse((x - r // 2, y - r, x + r // 2, y + r), fill='#8ba2ac')
    inner = 3 * face
    d.ellipse((x - r // 2 + 2 + max(0, inner), y - r + 3, x + r // 2 - 2 + min(0, inner), y + r - 3), fill='#51646f')
    d.ellipse((x - r // 2 + 4 + max(0, inner), y - r + 8, x + r // 2 - 4 + min(0, inner), y + r - 6), fill='#3a4a54')
    d.line((x, y, x + face * (r // 2 + 9), y - 4), fill=INK, width=3)
    d.line((x, y, x + face * (r // 2 + 9), y - 4), fill=PALE)
    d.rectangle((x + face * (r // 2 + 9) - 2, y - 7, x + face * (r // 2 + 9) + 2, y - 2), fill=INK)
    d.rectangle((x + face * (r // 2 + 9) - 1, y - 6, x + face * (r // 2 + 9) + 1, y - 3), fill=YELLOW)


def antenna(frame):
    page = Image.new('RGBA', (150, 400), (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    on, burst = frame < 4, frame in (4, 5)
    mx, base, top = 88, 384, 74
    half = lambda y: 7 + 17 * (y - top) / (base - top)
    # Celosía: primero las diagonales del fondo, después los cuatro largueros.
    steps = [base]
    while steps[-1] > top + 14:
        steps.append(max(top, round(steps[-1] - 12 - half(steps[-1]) * .9)))
    for a, b in zip(steps, steps[1:]):
        for color, wide in ((INK, 4), (STEEL, 2)):
            d.line((mx - half(a), a, mx + half(b), b), fill=color, width=wide)
            d.line((mx + half(a), a, mx - half(b), b), fill=color, width=wide)
    for y in steps:
        d.rectangle((mx - half(y) - 1, y - 2, mx + half(y) + 1, y + 2), fill=INK)
        d.rectangle((mx - half(y), y - 1, mx + half(y), y), fill=LIT)
        d.rectangle((mx - half(y), y + 1, mx + half(y), y + 1), fill=DARK)
    for side in (-1, 1):
        d.line((mx + side * half(base), base, mx + side * half(top), top), fill=INK, width=6)
        d.line((mx + side * half(base), base, mx + side * half(top), top), fill=STEEL if side > 0 else LIT, width=3)
    # La línea de señal sube por el eje: de ahí salen los destellos.
    d.rectangle((mx - 1, top - 40, mx + 1, base), fill=INK)
    d.line((mx, top - 40, mx, base), fill='#2b6a78' if on else '#26323a')
    if on:
        for y in range(base - 10 - frame * 9, top - 40, -36):
            d.rectangle((mx - 2, y - 7, mx + 2, y), fill='#247f92')
            d.rectangle((mx - 1, y - 6, mx + 1, y - 1), fill=CYAN)
            d.rectangle((mx, y - 5, mx, y - 2), fill='#eaffff')
    # Paneles de emisión y plataforma con las parábolas.
    for x in (-19, 15):
        bar(d, (mx + x, top + 6, mx + x + 5, top + 46), '#8ba2ac', '#d4e2e4', '#51646f')
        d.line((mx + x + 2, top + 26, mx, top + 26), fill=INK, width=3)
        d.line((mx + x + 2, top + 26, mx, top + 26), fill=LIT)
    bar(d, (mx - 26, 214, mx + 26, 218), STEEL)
    for x in range(mx - 26, mx + 27, 13):
        d.line((x, 204, x, 214), fill=LIT)
    d.line((mx - 26, 204, mx + 26, 204), fill=LIT)
    dish(d, mx + 25, 188, 21, 1)
    dish(d, mx - 22, 146, 15, -1)
    # Aguja y baliza.
    bar(d, (mx - 2, 30, mx + 2, top), STEEL)
    for y in (40, 52, 64):
        d.rectangle((mx - 7, y, mx + 7, y + 1), fill=INK)
        d.rectangle((mx - 6, y, mx + 6, y), fill=PALE)
    glow = on and frame % 4 < 2
    if glow:
        for grow, tint in ((9, (120, 26, 22, 90)), (6, (190, 46, 34, 130))):
            halo = Image.new('RGBA', page.size, (0, 0, 0, 0))
            ImageDraw.Draw(halo).rectangle((mx - grow, 23 - grow, mx + grow, 23 + grow), fill=tint)
            page.alpha_composite(halo)
        d = ImageDraw.Draw(page)
    d.rectangle((mx - 5, 17, mx + 5, 30), fill=INK)
    d.rectangle((mx - 3, 19, mx + 3, 28), fill=RED if glow else '#5b211e')
    d.rectangle((mx - 2, 20, mx - 1, 23), fill='#ffd2c4' if glow else '#8a3a34')
    # Zócalo de hormigón con franjas.
    bar(d, (mx - 40, 385, mx + 40, 398), '#59646a', '#87959a', '#333d42')
    for x in range(mx - 36, mx + 34, 14):
        d.polygon(((x, 397), (x + 6, 397), (x + 10, 392), (x + 4, 392)), fill=YELLOW)
    # Pupitre de mando con la palanca, a la izquierda del mástil.
    bar(d, (14, 352, 48, 398), '#42535e', LIT, DARK)
    d.rectangle((17, 384, 45, 386), fill=DARK)
    d.rectangle((17, 390, 45, 392), fill=DARK)
    d.polygon(((9, 353), (53, 353), (49, 334), (13, 334)), fill=INK)
    d.polygon(((12, 351), (50, 351), (47, 336), (15, 336)), fill='#5a6d78')
    d.rectangle((17, 337, 36, 349), fill=INK)
    screen = '#103b34' if on else '#4a1512'
    d.rectangle((18, 338, 35, 348), fill=screen)
    if on:
        for i in range(4):
            wide = (13, 8, 15, 5)[(i + frame) % 4]
            d.rectangle((20, 339 + i * 2 + i // 2, 19 + wide, 339 + i * 2 + i // 2), fill=GREEN)
    elif frame != 5:
        for i in range(7):
            d.rectangle((23 + i, 340 + i, 24 + i, 340 + i), fill=RED)
            d.rectangle((23 + 6 - i, 340 + i, 24 + 6 - i, 340 + i), fill=RED)
    d.rectangle((39, 344, 46, 350), fill=INK)
    d.rectangle((40, 345, 45, 349), fill=DARK)
    tip = (46, 324) if on else (57, 342)
    d.line((43, 346, *tip), fill=INK, width=5)
    d.line((43, 346, *tip), fill=PALE, width=2)
    d.rectangle((tip[0] - 4, tip[1] - 4, tip[0] + 4, tip[1] + 3), fill=INK)
    d.rectangle((tip[0] - 3, tip[1] - 3, tip[0] + 3, tip[1] + 2), fill='#d8372c')
    d.rectangle((tip[0] - 2, tip[1] - 2, tip[0] - 1, tip[1] - 2), fill='#ffb4a4')
    d.line((48, 380, 60, 392), fill=INK, width=4)
    d.line((48, 380, 60, 392), fill='#2b6a78' if on else '#26323a', width=1)
    if burst:
        for i, (x, y) in enumerate(((mx, 360), (mx - 9, 318), (mx + 8, 262), (mx - 4, 206), (mx + 3, 140), (mx, 84), (30, 330))):
            r = (7, 4)[(i + frame) % 2]
            for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1)):
                k = r if dx == 0 or dy == 0 else r * .7
                d.line((x - dx * k, y - dy * k, x + dx * k, y + dy * k), fill='#ff9a3c', width=2)
            d.rectangle((x - 2, y - 2, x + 2, y + 2), fill='#fff3c4')
    if frame == 7:
        for x, y in ((mx + 4, 330), (mx - 8, 300), (30, 322)):
            d.rectangle((x, y, x + 3, y + 3), fill='#55606680')
    return page


ARCH = (120, 150)


def arch(frame, front):
    page = Image.new('RGBA', ARCH, (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    alarm, scan = frame > 5, frame - 2 if 2 <= frame <= 5 else -1
    light = (RED if frame == 6 else '#8a241c') if alarm else CYAN if scan >= 0 else (GREEN if frame == 0 else '#3f9a68')
    # Poste del fondo (derecha, más corto) y poste de delante (izquierda): en medio pasa la gente.
    posts = {False: (88, 30, 108), True: (26, 12, 144)}
    x, top, base = posts[front]
    wide = 13 if front else 11
    d.rectangle((x - 5, base - 5, x + wide + 5, base), fill=INK)
    d.rectangle((x - 4, base - 4, x + wide + 4, base - 1), fill=STEEL)
    d.rectangle((x - 4, base - 4, x + wide + 4, base - 4), fill=PALE)
    bar(d, (x, top, x + wide, base - 5), '#93a7ae', '#dfe9e8', '#526570')
    d.rectangle((x + 3, top + 14, x + wide - 3, base - 12), fill=INK)
    d.rectangle((x + 4, top + 15, x + wide - 4, base - 13), fill='#14242c')
    # Tira de luz del poste: en la lectura sube encendida por tramos.
    span = base - 13 - (top + 15)
    for i in range(8):
        y = base - 14 - round(i * span / 8)
        hot = alarm or scan < 0 or i // 2 == scan
        d.rectangle((x + 5, y - round(span / 8) + 3, x + wide - 5, y), fill=light if hot else '#1f4a55')
    if not front:
        # Dintel en escorzo de poste a poste, con el rótulo.
        d.polygon(((22, 9), (22, 30), (103, 46), (103, 27)), fill=INK)
        d.polygon(((24, 11), (24, 28), (101, 44), (101, 29)), fill='#93a7ae')
        d.polygon(((24, 11), (24, 13), (101, 31), (101, 29)), fill='#dfe9e8')
        for i in range(48):
            y = 14 + (38 + i - 24) * 17 // 77
            d.line((38 + i, y, 38 + i, y + 12), fill='#12161c' if not alarm else ('#3c0d0b' if frame == 6 else '#240a0a'))
        word = '09' if alarm else 'E' * 0
        if alarm:
            for i, char in enumerate(word):
                text(d, char, 54 + i * 9, 20 + i * 2, RED if frame == 6 else '#ff8a72', 2)
        else:
            for i in range(5):
                x0 = 46 + i * 7
                y0 = 20 + (x0 - 38) * 17 // 77
                d.rectangle((x0, y0, x0 + 3, y0 + 2), fill=light if scan < 0 or i <= scan + 1 else '#1f4a55')
        # Farola de aviso sobre el dintel.
        d.rectangle((57, 9, 67, 18), fill=INK)
        d.rectangle((59, 11, 65, 17), fill=light)
        d.rectangle((60, 12, 61, 13), fill='#ffffff')
    return page


CASE = (96, 128)
IDLE = (62, 29, 145, 174)  # primer cuadro de reposo de soldier-v2-atlas.js


def silhouette():
    """El hueco del cazador: el contorno de su propia figura de pie."""
    sheet = Image.open(HERE / 'soldado-v2.png').convert('RGBA')
    body = sheet.crop(IDLE)
    alpha = body.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    body = alpha.crop(alpha.getbbox())
    k = 62 / body.height
    return body.resize((round(body.width * k), 62), Image.Resampling.BOX).point(lambda a: 255 if a >= 128 else 0)


def case(frame):
    page = Image.new('RGBA', CASE, (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    # Peana de mármol y latón, urna de cristal y copete con el foco.
    d.rectangle((6, 100, 89, 127), fill=INK)
    d.rectangle((8, 102, 87, 125), fill='#4a3f49')
    d.rectangle((8, 102, 87, 104), fill='#c09355')
    d.rectangle((8, 102, 87, 102), fill='#f0cf8a')
    d.rectangle((8, 123, 87, 125), fill='#7d5c38')
    d.rectangle((10, 8, 85, 100), fill=INK)
    for y in range(12, 100):
        u = (y - 12) / 88
        d.line((13, y, 82, y), fill=(round(20 + 22 * u), round(38 + 30 * u), round(52 + 30 * u)))
    # Cono del foco sobre el sitio vacío.
    cone = Image.new('RGBA', CASE, (0, 0, 0, 0))
    ImageDraw.Draw(cone).polygon(((40, 12), (55, 12), (76, 98), (19, 98)), fill=(255, 226, 160, 46 if frame != 2 else 26))
    page.alpha_composite(cone)
    shape = silhouette()
    left, top = 48 - shape.width // 2, 98 - 62
    px = shape.load()
    d = ImageDraw.Draw(page)
    for y in range(62):
        for x in range(shape.width):
            if not px[x, y]:
                continue
            edge = any(not (0 <= x + dx < shape.width and 0 <= y + dy < 62 and px[x + dx, y + dy]) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge:
                if (x + y + frame * 2) // 3 % 3:
                    d.point((left + x, top + y), fill='#ffd98a' if frame != 2 else '#b98f4e')
            elif (x + y) % 4 == 0:
                d.point((left + x, top + y), fill='#4d6470')
    # Aristas, reflejos del cristal y copete.
    for x in (11, 83):
        d.rectangle((x, 8, x + 2, 100), fill='#c09355')
        d.line((x, 8, x, 100), fill='#f0cf8a')
    for x, y, n in ((18, 18, 20), (22, 18, 12), (70, 62, 24)):
        for i in range(n):
            d.point((x + i // 3, y + n - i), fill='#a8d2d8')
    d.rectangle((8, 2, 87, 11), fill=INK)
    d.rectangle((10, 4, 85, 9), fill='#7d5c38')
    d.rectangle((10, 4, 85, 4), fill='#f0cf8a')
    d.rectangle((42, 9, 53, 12), fill='#fff1c0' if frame != 2 else '#b98f4e')
    # Placa del lote y el letrero que parpadea.
    d.rectangle((29, 106, 66, 114), fill=INK)
    d.rectangle((30, 107, 65, 113), fill='#e2b242')
    text(d, 'LOTE 09', 34, 108, '#1c140a')
    word = 'RESERVADO'
    text(d, word, 48 - width(word) // 2, 117, '#ff7a5c' if frame % 2 == 0 else '#7a3228')
    return page


def strip(cells, name, rows=1):
    cols = len(cells) // rows
    w, h = cells[0].size
    page = Image.new('RGBA', (w * cols, h * rows))
    for i, image in enumerate(cells):
        page.paste(image, (i % cols * w, i // cols * h))
    page.save(HERE / name, lossless=True, quality=100, method=6)
    print(name, page.size)


if __name__ == '__main__':
    strip([antenna(i) for i in range(8)], 'antena-consorcio-8.webp')
    strip([arch(i, front) for front in (False, True) for i in range(8)], 'arco-seguridad-8.webp', 2)
    strip([case(i) for i in range(4)], 'vitrina-lote-09.webp')
