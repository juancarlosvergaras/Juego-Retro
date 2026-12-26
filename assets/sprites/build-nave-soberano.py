"""Piezas de la nave nodriza (misión 07): mamparo y escotilla del casco.

    python assets/sprites/build-nave-soberano.py

Genera, en píxel duro y con los morados y cianes de nave-alienigena-v1:
  mamparo-nave-4.webp      cuatro celdas de 150×540: la pared entre dos salas, con sus luces subiendo
  escotilla-casco-4.webp   cuatro celdas de 190×142: el corte del casco, de cerrada a abierta
Los tanques del lote 09 y la nave nodriza salen de build-historia-piezas.py.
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
    sheet([bulkhead(i) for i in range(4)], 'mamparo-nave-4.webp', 4)
    sheet([hatch(i) for i in range(4)], 'escotilla-casco-4.webp', 4)
