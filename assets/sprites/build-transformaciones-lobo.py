"""transformaciones-jugador-v4.png: la lámina v3 con el lobo del juego.

La v3 dibujaba otro lobo (cinturón, pantalón roto, pelaje pintado) y al terminar el cambio
saltaba de estilo. Aquí los cuadros 3, 4 y 5 de las filas zombi→lobo y soldado→lobo salen de
lobo-reposo-patadas-v2.png a su tamaño original, y el híbrido (cuadro 2) lleva su cabeza.
form-transition.js pinta esos tres cuadros a la escala del lobo en reposo.
    python assets/sprites/build-transformaciones-lobo.py
"""
from pathlib import Path
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
old = Image.open(HERE/'transformaciones-jugador-v3.png').convert('RGBA')
wolf = Image.open(HERE/'lobo-reposo-patadas-v2.png').convert('RGBA')
CELL = 256
IDLE, HOWL, CROUCH = (28, 37, 191, 213), (801, 25, 174, 225), (1042, 316, 184, 189)
# Cabeza, melena y pecho del lobo agachado; EYE es el punto que se hace coincidir.
HEAD = [(1090, 374), (1096, 352), (1118, 334), (1136, 326), (1136, 312), (1162, 312), (1186, 324), (1204, 344), (1224, 358),
        (1224, 380), (1206, 394), (1182, 386), (1177, 396), (1162, 414), (1150, 420), (1146, 396), (1140, 379), (1128, 368), (1112, 366)]
EYE = (1185, 353)


def solid(im):
    """Alfa todo o nada, como lo lee el juego."""
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a >= 200 else 0))
    return im


def cut(src, points):
    mask = Image.new('L', src.size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    out = Image.new('RGBA', src.size)
    out.paste(src, (0, 0), mask)
    return out


def scaled(im, k):
    box = im.getbbox()
    c = im.crop(box)
    return c.resize((round(c.width*k), round(c.height*k)), Image.NEAREST), box


def take(rect):
    x, y, w, h = rect
    return wolf.crop((x, y, x+w, y+h))


solid(old), solid(wolf)
sheet = old.copy()
head, head_box = scaled(cut(wolf, HEAD), 1.25)
pack, _ = scaled(cut(old, [(803, 796), (846, 793), (864, 815), (852, 872), (828, 878), (803, 862)]), .95)
ROWS = [  # pies, techo de la fila, ojo del híbrido, antebrazo que queda delante del pecho y cabeza que se retira
    (700, 383, (701, 507), None, [(612, 478), (636, 462), (650, 474), (656, 458), (666, 458), (678, 476), (700, 462), (716, 466), (745, 510), (745, 548),
                       (700, 548), (688, 562), (668, 574), (656, 566), (654, 536), (646, 516), (632, 503), (612, 500)]),
    (994, 706, (705, 805), (600, 865, 700, 905), [(650, 790), (652, 772), (668, 764), (674, 750), (745, 750), (745, 848), (712, 850), (702, 858), (690, 860), (672, 858), (666, 832), (656, 822), (640, 814)]),
]
for floor, top, eye, arm, outline in ROWS:
    ImageDraw.Draw(sheet).polygon(outline, fill=(0, 0, 0, 0))
    if top == 383:  # zombi: el casco se levanta, pero sigue apoyado en las orejas
        ImageDraw.Draw(sheet).rectangle((572, 440, 596, 480), fill=(0, 0, 0, 0))
        helmet = sheet.crop((640, 425, 745, 474))
        sheet.paste((0, 0, 0, 0), (640, 425, 745, 474))
        sheet.alpha_composite(helmet, (636, 441))
    sheet.alpha_composite(head, (round(eye[0]-(EYE[0]-head_box[0])*1.25), round(eye[1]-(EYE[1]-head_box[1])*1.25)))
    if arm:
        sheet.alpha_composite(old.crop(arm), arm[:2])
    for col, rect in ((3, CROUCH), (4, HOWL), (5, IDLE)):
        sheet.paste((0, 0, 0, 0), (col*CELL-10 if col == 3 else col*CELL, top, (col+1)*CELL, floor+6))
        x, y = col*CELL+(CELL-rect[2])//2, floor-rect[3]
        if col == 3:
            sheet.alpha_composite(pack, (x+14, y+34))
        sheet.alpha_composite(take(rect), (x, y))
sheet.save(HERE/'transformaciones-jugador-v4.png', optimize=True)
