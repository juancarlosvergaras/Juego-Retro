"""Piezas de la nave nodriza (misión 07): tanques del lote 09, mamparo y escotilla del casco.

    python assets/sprites/build-nave-soberano.py

Genera, en píxel duro y con los morados y cianes de nave-alienigena-v1:
  tanques-lote-09.webp     dieciséis celdas de 104×168, cuatro columnas de burbujeo por fila:
                           esbozo, copia a medias, copia entera y tanque roto. Las copias salen
                           de la figura jugable (soldado-v2), nunca de un dibujo aparte
  mamparo-nave-4.webp      cuatro celdas de 150×540: la pared entre dos salas, con sus luces subiendo
  escotilla-casco-4.webp   cuatro celdas de 190×142: el corte del casco, de cerrada a abierta
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
INK, DEEP, DARK, BODY, LIT, PALE = '#07070f', '#15131f', '#26213a', '#3d3457', '#5f5282', '#8f80b0'
CYAN, TEAL, WHITE, AMBER = '#35d3dc', '#12606f', '#c8ffff', '#e2b242'
DIGITS = {
    '0': '111 101 101 101 111', '9': '111 101 111 001 111', '1': '010 110 010 010 111',
    '7': '111 001 001 010 010', '2': '111 001 111 100 111', '3': '111 001 011 001 111', '4': '101 101 111 001 001', '-': '000 000 111 000 000',
}


def text(d, word, x, y, color, k=1):
    for i, char in enumerate(word):
        for row, line in enumerate(DIGITS[char].split()):
            for col, on in enumerate(line):
                if on == '1':
                    px, py = x + (i * 4 + col) * k, y + row * k
                    d.rectangle((px, py, px + k - 1, py + k - 1), fill=color)


def plate(d, box, body=BODY, light=LIT, shade=DARK):
    x0, y0, x1, y1 = box
    d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=INK)
    d.rectangle(box, fill=body)
    d.line((x0, y0, x1, y0), fill=light)
    d.line((x0, y0, x0, y1), fill=light)
    d.line((x1, y0 + 1, x1, y1), fill=shade)
    d.line((x0 + 1, y1, x1, y1), fill=shade)


def light(d, box, core=CYAN):
    x0, y0, x1, y1 = box
    d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=INK)
    d.rectangle(box, fill=core)
    d.rectangle((x0, y0, x1, y0), fill=WHITE if core == CYAN else core)


# ── Tanques ──
TANK = (104, 168)
GLASS = (22, 26, 81, 138)  # hueco del cristal
IDLE = (62, 29, 145, 174)  # primer cuadro de reposo de soldier-v2-atlas.js
RAMP = [(6, 30, 44), (9, 54, 70), (16, 86, 102), (34, 128, 140), (84, 184, 190), (150, 226, 226)]


def copy(height):
    """La figura jugable vista a través del líquido: su propio sombreado en seis tonos."""
    sheet = Image.open(HERE / 'soldado-v2.png').convert('RGBA').crop(IDLE)
    box = sheet.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
    sheet = sheet.crop(box)
    k = height / sheet.height
    small = sheet.resize((round(sheet.width * k), height), Image.Resampling.BOX)
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            r, g, b, a = px[x, y]
            tone = (r * 3 + g * 5 + b * 2) / 2550
            px[x, y] = (*RAMP[min(5, int(tone * 7.5))], 255) if a >= 120 else (0, 0, 0, 0)
    return small


def tank(kind, frame):
    page = Image.new('RGBA', TANK, (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    broken = kind == 3
    x0, y0, x1, y1 = GLASS
    # Líquido con degradado por bandas y una columna de luz en el centro.
    d.rectangle((x0 - 3, y0 - 2, x1 + 3, y1 + 2), fill=INK)
    for y in range(y0, y1 + 1):
        u = (y - y0) / (y1 - y0)
        band = int(u * 7)
        if broken:
            d.line((x0, y, x1, y), fill=(14 + band, 18 + band * 2, 30 + band * 2))
        else:
            d.line((x0, y, x1, y), fill=(8 + band, 58 + (6 - band) * 8, 74 + (6 - band) * 9))
            d.line((x0 + 14, y, x1 - 14, y), fill=(10 + band, 74 + (6 - band) * 9, 90 + (6 - band) * 10))
    if not broken:
        body = copy((58, 82, 88)[kind])
        px = body.load()
        if kind == 0:
            # Esbozo: solo el contorno y el bulto oscuro del interior.
            for y in range(body.height):
                for x in range(body.width):
                    if px[x, y][3]:
                        edge = any(not (0 <= x + a < body.width and 0 <= y + b < body.height and px[x + a, y + b][3]) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                        px[x, y] = (*RAMP[3 if edge else 1], 255)
        if kind == 1:
            # A medias: de la cintura para abajo todavía se deshace en grumos.
            for y in range(body.height // 2, body.height):
                loss = (y - body.height * .5) / (body.height * .5)
                for x in range(body.width):
                    if px[x, y][3] and ((x // 3 * 7 + y // 3 * 13 + x // 3 * (y // 3)) % 10) / 10 < loss * 1.05:
                        px[x, y] = (0, 0, 0, 0)
        lift = (0, 1, 2, 1)[frame]
        left, top = 52 - body.width // 2, 128 - body.height - lift
        # Cordón que baja del techo del tanque hasta la espalda.
        for y in range(y0, top + 22):
            sway = (0, 1, 1, 0, -1, -1)[(y // 5 + frame) % 6]
            d.rectangle((left + 2 + sway, y, left + 4 + sway, y), fill='#0b3a4a')
            d.point((left + 2 + sway, y), fill='#3aa0ac')
        page.alpha_composite(body, (left, top))
        d = ImageDraw.Draw(page)
        for i in range(9):
            bx = x0 + 5 + (i * 23) % 50
            by = y1 - ((i * 31 + frame * 9) % 108)
            size = 1 + i % 3
            d.rectangle((bx, by, bx + size, by + size), fill='#8df0f2')
            d.point((bx, by), fill=WHITE)
    else:
        # Cristal reventado hacia fuera: dientes arriba y abajo, y el hueco negro en medio.
        d.polygon(((x0, y0), (x1, y0), (x1, 52), (72, 40), (64, 60), (52, 42), (40, 66), (31, 44), (x0, 58)), fill='#1f5f70')
        d.line((x0, 58, 31, 44, 40, 66, 52, 42, 64, 60, 72, 40, x1, 52), fill='#9fe8ec')
        d.polygon(((x0, y1), (x1, y1), (x1, 112), (70, 124), (60, 108), (48, 126), (34, 114), (x0, 122)), fill='#1f5f70')
        d.line((x0, 122, 34, 114, 48, 126, 60, 108, 70, 124, x1, 112), fill='#9fe8ec')
        for y in range(y0, 86):
            sway = (0, 1, 2, 1)[(y // 6 + frame) % 4]
            d.rectangle((50 + sway, y, 52 + sway, y), fill='#33284a')
            d.point((50 + sway, y), fill='#6b5a92')
        drop = 88 + frame * 9
        d.rectangle((51, drop, 52, drop + 3), fill=CYAN)
    # Brillos del cristal.
    for x, y, n in ((26, 34, 26), (30, 34, 14), (76, 92, 30)):
        for i in range(n):
            if not broken or i % 3:
                d.point((x, y + i), fill='#a6eef0')
    # Copete y base: costillas de la nave, mangueras y luces.
    for top, bottom, flip in ((2, 27, False), (137, 165, True)):
        d.polygon(((14, bottom), (90, bottom), (84, top), (20, top)) if not flip else ((20, bottom), (84, bottom), (92, top), (12, top)), fill=INK)
        d.polygon(((17, bottom - 2), (87, bottom - 2), (82, top + 2), (22, top + 2)) if not flip else ((22, bottom - 2), (82, bottom - 2), (89, top + 2), (15, top + 2)), fill=BODY)
        d.line((23, top + 2, 81, top + 2) if not flip else (15, top + 2, 89, top + 2), fill=PALE)
        for x in (28, 40, 64, 76):
            d.line((x, top + 4, x + (52 - x) // 14, bottom - 3), fill=DARK, width=2)
    for x in (14, 86):
        for y in range(16, 146, 5):
            wide = 4 if y % 10 else 3
            d.rectangle((x - 1, y - 1, x + wide + 1, y + 5), fill=INK)
            d.rectangle((x, y, x + wide, y + 3), fill=BODY)
            d.line((x, y, x + wide, y), fill=LIT)
    on = not broken or frame == 0
    light(d, (46, 9, 57, 13), CYAN if on else '#174652')
    d.rectangle((30, 146, 73, 160), fill=INK)
    d.rectangle((31, 147, 72, 159), fill=AMBER if not broken else '#8a4a34')
    text(d, ('09-1', '09-3', '09-7', '09-4')[kind], 37, 149, '#1c140a', 2)
    # Pulido de esquinas: pies que apoyan en la cubierta.
    for x in (12, 82):
        d.rectangle((x, 160, x + 10, 167), fill=INK)
        d.rectangle((x + 1, 161, x + 9, 166), fill=DARK)
        d.line((x + 1, 161, x + 9, 161), fill=LIT)
    if broken:
        for i, (x, y) in enumerate(((4, 164), (20, 166), (34, 163), (58, 166), (74, 164), (97, 165), (48, 164))):
            d.polygon(((x, y), (x + 3 + i % 3, y - 4), (x + 5, y)), fill='#6cc4cc')
    return page


# ── Mamparo entre salas ──
def bulkhead(frame):
    w, h = 150, 540
    page = Image.new('RGBA', (w, h), INK)
    d = ImageDraw.Draw(page)
    d.rectangle((4, 0, w - 5, h), fill=DEEP)
    # Dos costillas maestras y las vértebras del centro.
    for x, wide in ((6, 26), (118, 26)):
        d.rectangle((x, 0, x + wide, h), fill=BODY)
        d.rectangle((x, 0, x + 2, h), fill=LIT)
        d.rectangle((x + wide - 3, 0, x + wide, h), fill=DARK)
        for y in range(18, h, 54):
            d.rectangle((x, y, x + wide, y + 7), fill=INK)
            d.rectangle((x + 1, y + 1, x + wide - 1, y + 5), fill=LIT)
            d.rectangle((x + 1, y + 1, x + wide - 1, y + 1), fill=PALE)
            for bolt in (x + 5, x + wide - 6):
                d.rectangle((bolt, y + 3, bolt + 1, y + 4), fill=INK)
    for i, y in enumerate(range(-6, h, 30)):
        inset = 0 if i % 2 else 6
        d.polygon(((38 + inset, y + 4), (112 - inset, y + 4), (106 - inset, y + 26), (44 + inset, y + 26)), fill=INK)
        d.polygon(((40 + inset, y + 6), (110 - inset, y + 6), (104 - inset, y + 24), (46 + inset, y + 24)), fill=DARK if i % 2 else BODY)
        d.line((41 + inset, y + 6, 109 - inset, y + 6), fill=PALE if not i % 2 else LIT)
        hot = (i + frame) % 4
        core = CYAN if hot == 0 else '#1d8f9e' if hot == 3 else TEAL
        light(d, (66, y + 11, 83, y + 17), core)
    # Mangueras que cuelgan a ambos lados.
    for x0, reach, phase in ((35, 5, 0), (112, 5, 2)):
        for y in range(0, h, 4):
            sway = round(reach * abs(((y / 90 + phase) % 2) - 1))
            d.rectangle((x0 - 1 + sway - 3, y, x0 + 4 + sway - 3, y + 3), fill=INK)
            d.rectangle((x0 + sway - 3, y, x0 + 3 + sway - 3, y + 2), fill='#4b2c66' if y % 8 else '#6d4192')
            d.point((x0 + sway - 3, y), fill='#a878cc')
    # Zócalo a la altura de la cubierta (y=472).
    d.rectangle((0, 466, w, 484), fill=INK)
    d.rectangle((0, 468, w, 481), fill=BODY)
    d.rectangle((0, 468, w, 469), fill=PALE)
    for x in range(8, w, 28):
        light(d, (x, 474, x + 12, 476), CYAN if (x // 28 + frame) % 4 else WHITE)
    d.rectangle((0, 485, w, h), fill=DEEP)
    for x in range(0, w, 25):
        d.rectangle((x, 485, x + 2, h), fill=DARK)
    for x in (0, w - 4):
        d.rectangle((x, 0, x + 3, h), fill=INK)
    return page


# ── Escotilla del casco, en corte ──
def hatch(frame):
    w, h = 190, 142
    page = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    left, right = 48, 141
    d.rectangle((left - 14, 0, right + 14, h - 1), fill=INK)
    d.rectangle((left, 0, right, h - 1), fill='#0a1420')
    for y in range(8, h, 16):
        d.rectangle((left, y, right, y + 1), fill='#122434')
    for x, face in ((left - 12, 1), (right + 2, -1)):
        d.rectangle((x, 0, x + 10, h - 1), fill=BODY)
        d.rectangle((x if face > 0 else x + 9, 0, x + 1 if face > 0 else x + 10, h - 1), fill=LIT if face > 0 else DARK)
        for i, y in enumerate(range(10, h - 8, 22)):
            light(d, (x + 3, y, x + 7, y + 9), CYAN if frame and (i + frame) % 4 < 2 else TEAL)
    # Hojas del iris: dos por lado, se recogen dentro del casco.
    reach = (47, 30, 13, 0)[frame]
    for y, thick in ((3, 13), (h - 18, 13)):
        for x0, x1 in ((left, left + reach), (right - reach, right)):
            if x1 - x0 < 2:
                continue
            plate(d, (x0, y, x1, y + thick), LIT, PALE, DARK)
            for x in range(x0 + 4, x1 - 3, 9):
                d.line((x, y + thick - 2, min(x1 - 1, x + 5), y + 2), fill=AMBER)
    # Brocal sobre la cubierta.
    for x0, x1 in ((left - 26, left - 1), (right + 1, right + 26)):
        plate(d, (x0, 0, x1, 9), LIT, PALE, DARK)
        light(d, (x0 + 8, 3, x0 + 17, 5), CYAN if frame else AMBER)
    return page


def sheet(cells, name, cols):
    w, h = cells[0].size
    page = Image.new('RGBA', (w * cols, h * (len(cells) // cols)))
    for i, image in enumerate(cells):
        page.paste(image, (i % cols * w, i // cols * h))
    page.save(HERE / name, lossless=True, quality=100, method=6)
    print(name, page.size)


if __name__ == '__main__':
    sheet([tank(kind, frame) for kind in range(4) for frame in range(4)], 'tanques-lote-09.webp', 4)
    sheet([bulkhead(i) for i in range(4)], 'mamparo-nave-4.webp', 4)
    sheet([hatch(i) for i in range(4)], 'escotilla-casco-4.webp', 4)
