"""Rejas del mausoleo (misión 2): forja de dos hojas que llena el arco de la portada.

    python assets/sprites/build-mausoleum-gate.py

Genera reja-mausoleo-16.webp, una fila de 16 cuadros de 120×240:
  0-2   cerrada; los ojos del candado laten con la carga del Heraldo
  3-5   la carga se apaga, el candado revienta y la cadena cae
  6-15  las hojas giran hacia dentro hasta quedar pegadas a las jambas
El hueco se mide sobre la propia portada (environment-atlas-v1.png), así la reja
nunca pisa la piedra. El suelo del juego es el borde inferior del cuadro.
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
W, H, FRAMES = 120, 240, 16
CX = W // 2
INK, DARK, MID, LIGHT, SHINE = (9, 11, 15), (36, 41, 47), (66, 74, 80), (112, 122, 124), (164, 172, 164)
RUST, RUST_LIGHT = (92, 54, 34), (138, 84, 48)
BONE, BONE_DARK, BONE_LIGHT = (176, 170, 144), (112, 106, 90), (222, 216, 188)
EYE = [(40, 120, 150), (80, 190, 220), (170, 240, 255)]


def opening():
    """Medio ancho del hueco negro en cada fila, con la portada a su tamaño de juego (520×505)."""
    atlas = Image.open(HERE / '../worlds/mission-02/environment-atlas-v1.png').convert('RGBA')
    w, h = atlas.width / 4, atlas.height / 2
    tomb = atlas.crop((round(2 * w), round(h), round(3 * w), atlas.height))
    tomb = tomb.crop(tomb.getchannel('A').point(lambda a: 255 if a > 100 else 0).getbbox()).resize((520, 505), Image.NEAREST)
    px, rows = tomb.load(), {}
    for y in range(505 - H, 505):
        if sum(px[260, y][:3]) >= 70:
            continue
        left = right = 260
        while sum(px[left - 1, y][:3]) < 70:
            left -= 1
        while sum(px[right + 1, y][:3]) < 70:
            right += 1
        if right - left > 6:
            rows[y - 505 + H] = (left - 260 + CX, right - 260 + CX)
    return rows


ROWS = opening()
TOP, BOTTOM = min(ROWS), max(y for y, (a, b) in ROWS.items() if b - a > 80)
HALF = 57
EYE_LEVEL, DEPTH = BOTTOM - 70, 150


def arch(u):
    """Altura del arco a u píxeles de la jamba."""
    dx = HALF - u
    for y in range(TOP, BOTTOM):
        if y in ROWS and (ROWS[y][1] - ROWS[y][0]) / 2 >= dx + 1:
            return y + 3
    return BOTTOM


class Leaf:
    """Una hoja: se dibuja barra a barra ya proyectada, para no deformar los píxeles."""

    def __init__(self, image, side, angle):
        self.image, self.draw = image, ImageDraw.Draw(image)
        self.side, self.sin, self.cos = side, math.sin(angle), math.cos(angle)

    def at(self, u, y):
        s = 1 / (1 + u * self.sin / DEPTH)
        return CX + self.side * (HALF - u * self.cos) * s, EYE_LEVEL + (y - EYE_LEVEL) * s

    def shade(self, color, u):
        k = 1 - .42 * self.sin * (.35 + .65 * u / HALF)
        return tuple(round(v * k) for v in color) + (255,)

    def ink(self, points, width):
        self.draw.line([(round(x), round(y)) for x, y in points], fill=INK + (255,), width=width)

    def path(self, us, tones=(LIGHT, MID, DARK), ink=True):
        """Barra por una lista de (u, y): contorno y luego luz a la izquierda y arriba."""
        points = [self.at(u, y) for u, y in us]
        n = len(tones)
        if ink:
            self.ink(points, n + 2)
        steep = abs(points[-1][1] - points[0][1]) > abs(points[-1][0] - points[0][0])
        for i, tone in enumerate(tones):
            o = i - n // 2
            self.draw.line([(round(x) + (o if steep else 0), round(y) + (0 if steep else o)) for x, y in points],
                           fill=self.shade(tone, us[0][0]), width=1)

    def spear(self, u, y):
        x, y = self.at(u, y)
        x, y = round(x), round(y)
        wide = 3 if self.cos > .6 else 2 if self.cos > .3 else 1
        self.draw.polygon([(x, y - 11), (x - wide - 1, y - 3), (x, y + 1), (x + wide + 1, y - 3)], fill=INK + (255,))
        self.draw.polygon([(x, y - 9), (x - wide, y - 3), (x, y), (x + wide, y - 3)], fill=self.shade(MID, u))
        self.draw.line([(x - (1 if wide > 1 else 0), y - 7), (x - (1 if wide > 1 else 0), y - 2)], fill=self.shade(SHINE, u))

    def ring(self, u, y, r):
        x, y = self.at(u, y)
        rx = max(1, r * self.cos)
        self.draw.ellipse([round(x - rx - 1), round(y - r - 1), round(x + rx + 1), round(y + r + 1)], outline=INK + (255,), width=4 if rx > 3 else 2)
        self.draw.ellipse([round(x - rx), round(y - r), round(x + rx), round(y + r)], outline=self.shade(MID, u), width=2 if rx > 3 else 1)
        self.draw.arc([round(x - rx), round(y - r), round(x + rx), round(y + r)], 170, 290, fill=self.shade(SHINE, u))

    def rust(self, u, y, h):
        x, y = self.at(u, y)
        self.draw.line([(round(x), round(y)), (round(x), round(y + h))], fill=self.shade(RUST_LIGHT, u))
        self.draw.line([(round(x) + 1, round(y + 1)), (round(x) + 1, round(y + h + 3))], fill=self.shade(RUST, u))

    def render(self):
        bars, band = [12, 21, 30, 39, 47], (BOTTOM - 74, BOTTOM - 62)
        for u in bars:
            self.path([(u, arch(u)), (u, BOTTOM - 4)])
        # Barrotes cortos con punta, entre los largos: cierran la mitad baja.
        for u in (7, 16.5, 25.5, 34.5, 43):
            self.path([(u, BOTTOM - 36), (u, BOTTOM - 4)], (LIGHT, DARK))
            self.spear(u, BOTTOM - 37)
        for y in (*band, BOTTOM - 22, BOTTOM - 4):
            self.path([(2, y), (54, y)], (SHINE, MID, DARK))
        for u in (7, 16.5, 25.5, 34.5, 43):
            self.ring(u, sum(band) / 2, 3)
        # Volutas bajo el arco.
        self.ring(17, BOTTOM - 112, 7)
        self.ring(35, BOTTOM - 112, 7)
        self.ring(26, BOTTOM - 128, 6)
        self.path([(2, BOTTOM - 98), (54, BOTTOM - 98)], (LIGHT, DARK))
        # Marco: larguero de bisagra, larguero de encuentro y cercha que sigue el arco.
        curve = [(u, arch(u)) for u in range(2, 56, 3)]
        self.path(curve, (LIGHT, MID, DARK))
        self.path([(2, arch(2)), (2, BOTTOM - 1)], (LIGHT, MID, DARK))
        self.path([(54, arch(54)), (54, BOTTOM - 1)], (SHINE, LIGHT, MID, DARK))
        for u, y, h in ((12, BOTTOM - 60, 9), (30, BOTTOM - 20, 6), (39, BOTTOM - 96, 12), (21, BOTTOM - 144, 8), (47, BOTTOM - 58, 7), (54, BOTTOM - 40, 14)):
            self.rust(u, y, h)
        for y in (BOTTOM - 16, BOTTOM - 68, BOTTOM - 120):  # goznes
            x, yy = self.at(2, y)
            self.draw.rectangle([round(x) - 3, round(yy) - 3, round(x) + 3, round(yy) + 3], fill=INK + (255,))
            self.draw.rectangle([round(x) - 2, round(yy) - 2, round(x) + 2, round(yy) + 2], fill=RUST + (255,))
            self.draw.line([(round(x) - 2, round(yy) - 2), (round(x) + 2, round(yy) - 2)], fill=RUST_LIGHT + (255,))


def link(draw, x, y, flat):
    x, y = round(x), round(y)
    box = [x - 4, y - 2, x + 4, y + 2] if flat else [x - 2, y - 3, x + 2, y + 3]
    draw.ellipse([box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1], fill=INK + (255,))
    draw.ellipse(box, fill=LIGHT + (255,))
    draw.line([(box[0] + 1, box[1]), (box[2] - 1, box[1])], fill=SHINE + (255,))
    draw.line([(x - 1, y), (x + 1, y)], fill=INK + (255,))


def chain(image, drop=0):
    """Dos tramos en aspa; al romperse cada mitad cuelga y cae."""
    draw, mid = ImageDraw.Draw(image), BOTTOM - 68
    for side in (-1, 1):
        for slope in (-1, 1):
            for i in range(2, 9):
                t = i / 8
                x, y = CX + side * t * 48, mid + slope * t * 26
                if drop:
                    x += side * drop * 4 * (1 - t)
                    y = min(BOTTOM - 1, y + (1 - t) * drop * 16 + drop * drop * 5)
                link(draw, x, y, i % 2)


def skull(image, eyes, dx=0, dy=0, half=0):
    """Candado con forma de calavera, el emblema del frontón. half: -1/1 dibuja solo esa mitad."""
    tile = Image.new('RGBA', (34, 44))
    d = ImageDraw.Draw(tile)
    d.arc([8, 0, 25, 24], 180, 360, fill=INK + (255,), width=5)
    d.arc([9, 1, 24, 23], 180, 360, fill=LIGHT + (255,), width=3)
    d.arc([9, 1, 24, 23], 190, 260, fill=SHINE + (255,), width=1)
    d.ellipse([3, 10, 30, 33], fill=INK + (255,))
    d.rectangle([9, 28, 24, 40], fill=INK + (255,))
    d.ellipse([4, 11, 29, 32], fill=BONE + (255,))
    d.pieslice([4, 11, 29, 32], 300, 95, fill=BONE_DARK + (255,))
    d.ellipse([6, 12, 25, 30], fill=BONE + (255,))
    d.line([(9, 15), (13, 13), (18, 13)], fill=BONE_LIGHT + (255,), width=2)
    d.rectangle([10, 29, 23, 38], fill=BONE + (255,))
    d.rectangle([20, 29, 23, 38], fill=BONE_DARK + (255,))
    for x in (12, 16, 20):
        d.line([(x, 33), (x, 39)], fill=INK + (255,))
    for x in (7, 18):
        d.rectangle([x, 19, x + 7, 26], fill=INK + (255,))
        if eyes is not None:
            color = EYE[eyes]
            d.rectangle([x + 2, 21, x + 5, 24], fill=color + (255,))
            d.rectangle([x + 3, 21, x + 4, 22], fill=EYE[min(2, eyes + 1)] + (255,))
    d.polygon([(16, 25), (14, 29), (19, 29)], fill=INK + (255,))
    if half:
        tile.paste((0, 0, 0, 0), (17, 0, 34, 44) if half < 0 else (0, 0, 17, 44))
    image.alpha_composite(tile, (round(CX - 17 + dx), round(max(0, min(H - 44, BOTTOM - 92 + dy)))))


def passage(image, power):
    """Lo que hay detrás: un pasillo de arcos de piedra que se pierde hacia las antorchas."""
    draw = ImageDraw.Draw(image)
    warm = lambda color: tuple(round(v * power) for v in color) + (255,)
    outline = lambda k: [(CX + (a - CX) * k, EYE_LEVEL + (y - EYE_LEVEL) * k) for y, (a, b) in sorted(ROWS.items()) if y <= BOTTOM] \
        + [(CX + (b - CX) * k, EYE_LEVEL + (y - EYE_LEVEL) * k) for y, (a, b) in sorted(ROWS.items(), reverse=True) if y <= BOTTOM]
    walls = [(1, (22, 18, 20), (36, 29, 28)), (.8, (34, 25, 23), (56, 41, 34)), (.62, (50, 34, 27), (82, 56, 40)),
             (.47, (72, 46, 31), (120, 78, 48)), (.34, (14, 10, 12), (150, 98, 56))]
    for k, wall, edge in walls:
        draw.polygon(outline(k), fill=warm(wall))
        if k < 1:
            draw.line(outline(k), fill=warm(edge), width=2 if k > .5 else 1)
    floors = [k for k, _, _ in walls]
    for near, far, tone in zip(floors, floors[1:], ((40, 32, 30), (60, 44, 36), (88, 60, 42), (122, 80, 48))):
        y0, y1 = (EYE_LEVEL + (BOTTOM - EYE_LEVEL) * k for k in (near, far))
        draw.polygon([(CX - HALF * near, y0), (CX + HALF * near, y0), (CX + HALF * far, y1), (CX - HALF * far, y1)], fill=warm(tone))
        draw.line([(CX - HALF * far, y1), (CX + HALF * far, y1)], fill=warm((26, 20, 20)))
        for u in (-.33, .33):
            draw.line([(CX + HALF * near * u, y0), (CX + HALF * far * u, y1)], fill=warm((26, 20, 20)))
    for side in (-1, 1):  # antorchas en el tercer arco
        x, y = round(CX + side * 25), EYE_LEVEL - 14
        draw.line([(x, y), (x, y + 9)], fill=warm((60, 40, 28)), width=2)
        draw.polygon([(x - 3, y), (x, y - 9), (x + 3, y)], fill=warm((226, 108, 34)))
        draw.polygon([(x - 1, y), (x, y - 5), (x + 2, y)], fill=warm((255, 214, 120)))


def frame(i):
    image = Image.new('RGBA', (W, H))
    turn = max(0, i - 5) / 10
    ease = turn * turn * (3 - 2 * turn)
    if turn:
        passage(image, min(1, ease * 1.6))
    leaves = Image.new('RGBA', (W, H))
    for side in (-1, 1):
        Leaf(leaves, side, math.radians(76) * ease).render()
    if i < 3:
        chain(leaves)
        skull(leaves, i)
    elif i == 3:
        chain(leaves)
        skull(leaves, None)
    elif i < 8:
        fall = i - 3
        if fall < 4:
            chain(leaves, fall)
        for half in (-1, 1):
            skull(leaves, None, half * fall * 5, fall * fall * 6, half)
    image.alpha_composite(leaves)
    px = image.load()
    for y in range(H):
        a, b = ROWS.get(y, (W, -1))
        for x in range(W):
            if not a <= x <= b:
                px[x, y] = (0, 0, 0, 0)
    return image


if __name__ == '__main__':
    sheet = Image.new('RGBA', (W * FRAMES, H))
    for i in range(FRAMES):
        sheet.paste(frame(i), (i * W, 0))
    sheet.save(HERE / 'reja-mausoleo-16.webp', lossless=True, quality=100, method=6)
    print(sheet.size, 'hueco', TOP - H, BOTTOM - H)
