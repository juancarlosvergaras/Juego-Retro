"""Cabezas de frente de la tropa, hechas con los píxeles de los enemigos del juego.

Cada una sale de su propia viñeta: el casco de frente es el del zombi soldado cuando mira a la cámara; el
alienígena, el cráneo del robot y el casco del guardia se completan reflejando el lado que se
ve. Nada de ojos redondos ni caras lisas: gafas negras, ceño, mandíbula y luces del dibujo original.

Todas ocupan un lienzo de 160×160 con la barbilla en (80, 130). `python rostros.py` escribe la lámina.
"""
import math
import os
import sys
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

sys.path.insert(0, str(Path(__file__).parent))
from marioneta import sheet  # noqa: E402

H, AX, CHIN = 160, 80, 130
V, U = np.mgrid[0:H, 0:H].astype(np.float32)
INK = np.float32([12, 10, 14])
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))


def pre(a):
    a = a.astype(np.float32).copy()
    a[..., :3] *= a[..., 3:] / 255
    return a


def take(name, sx, sy):
    """Lee la hoja en las coordenadas pedidas, con color premultiplicado."""
    return cv2.remap(pre(sheet(name)), np.float32(sx), np.float32(sy), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)


def over(*layers):
    out = np.zeros((H, H, 4), np.float32)
    for l in layers:
        out = l + out * (1 - l[..., 3:] / 255)
    return out


def zone(points, soft=0):
    im = Image.new('L', (H * 4, H * 4))
    ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    m = np.array(im.resize((H, H), Image.Resampling.BOX), np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m


def both(points):
    """Polígono simétrico: se da el lado derecho, de arriba abajo, en distancias al eje."""
    return [(AX + x, y) for x, y in points] + [(AX - x, y) for x, y in points[::-1]]


def dome(rx, top, mid, low):
    """Bóveda redonda arriba y, debajo de `mid`, el perfil dado en distancias al eje."""
    arc = [(rx * math.sin(t * math.pi / 32), mid - (mid - top) * math.cos(t * math.pi / 32)) for t in range(17)]
    return zone(both(arc + low))


def keep(a, m):
    return a * m[..., None]


def ink(m, color=INK, alpha=1.):
    return np.dstack([np.float32(color)[None, None] * (m * alpha)[..., None], m * alpha * 255])


def shade(a, m, k):
    """Oscurece (k<1) una zona sin tocar su silueta."""
    out = a.copy()
    out[..., :3] *= (1 + (k - 1) * m)[..., None]
    return out


def tint(a, color, ref, m=None, light=0.):
    """Mismo dibujo, otro material: conserva luces, sombras y contorno."""
    lum = a[..., :3] @ np.float32([.3, .59, .11])
    k = lum / ref
    new = np.minimum(k[..., None] * np.float32(color) + light * np.clip(k - 1.25, 0, 2)[..., None] * 255, a[..., 3:])
    out = a.copy()
    out[..., :3] = new if m is None else a[..., :3] * (1 - m[..., None]) + new * m[..., None]
    return out


def mirror(name, axis, dist, rows, side=-1, sun=.84):
    """Refleja medio rostro. `axis`: [(y, x)] del eje en la hoja; `dist`: [(aquí, allí)]; `rows`: [(y aquí, y allí)]."""
    sy = np.interp(V, *zip(*rows))
    d = np.interp(np.abs(U + .5 - AX), *zip(*dist))
    a = take(name, np.interp(sy, *zip(*axis)) + side * d, sy)
    a[(np.abs(U + .5 - AX) > dist[-1][0]) | (V < rows[0][0]) | (V > rows[-1][0])] = 0
    # La luz viene de la izquierda: el lado reflejado queda algo más oscuro y no parece un espejo.
    return shade(a, sm((U - AX) / 26), sun)


# ── Humanos ──
ZF = lambda: take('zombi-soldado-reposo-v1.png', U - AX + 655.5, V - CHIN + 597)
RIM = [(39, 100), (38, 105), (33, 109), (28, 103), (24, 96), (14, 90), (0, 88)]
SHELL = lambda: zone([(AX + 41, 106), (AX + 36, 110), (AX + 26, 97), (AX + 14, 89), (AX - 1, 88), (AX - 14, 89), (AX - 26, 97), (AX - 35, 110), (AX - 43, 106), (AX - 43, 50), (AX + 43, 50)])
FACE = lambda: zone(both([(26, 84), (27, 104), (24, 116), (17, 126), (8, 131.5), (0, 132)]))


def helmet(color, ref=95, light=.35):
    a = keep(ZF(), SHELL())
    return tint(a, color, ref, light=light)


@lru_cache(None)
def visage():
    """Cara adulta y seria: el rostro del luchador, completo por reflejo, con su nariz, boca y mandíbula."""
    a = mirror('luchador-movilidad-v2.png', [(740, 571), (800, 571)], [(0, 0), (9, 7), (18, 14.5), (25, 21), (27, 23)], [(82, 757), (96, 763), (112, 773), (120, 778), (131, 787)], sun=.9)
    a = keep(a, FACE())
    body = np.dstack([np.float32([236, 150, 88])[None, None] * (FACE() * (1 - .34 * sm((np.abs(U - AX) - 12) / 14)))[..., None], FACE() * 255])
    return over(body, a)


def filled(a, m, top=34, dark=46):
    """Rellena la bóveda hasta su borde con el color más cercano: la tinta del contorno viejo no se queda dentro."""
    lum = a[..., :3].max(-1)
    good = (a[..., 3] > 250) & (lum > dark)
    need = (m > 0) & ~good & (V < top)
    iy, ix = distance_transform_edt(~good, return_distances=False, return_indices=True)
    near = cv2.GaussianBlur(a[iy, ix], (0, 0), 1.2)
    near[..., 3] = 255
    out = np.where(need[..., None], near, a)
    # Sombra hacia el borde, para que la bóveda siga siendo redonda.
    rim = np.clip(distance_transform_edt(m > .5) / 9, 0, 1)
    return keep(shade(out, need * 1., np.float32(.62) + .38 * rim), m)


def outlined(a, width=1.6):
    """Contorno de tinta alrededor de la cabeza, como el del resto del reparto."""
    grown = cv2.dilate(a[..., 3], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=max(1, round(width)))
    return over(ink(grown / 255), a)


def shades():
    band = zone(both([(27, 97), (27, 104), (21, 109), (9, 108), (4, 103), (0, 102)][:1] + [(26, 105), (20, 110), (9, 109), (4, 103.5), (0, 103)]))
    glint = zone([(AX - 19, 99), (AX - 13, 99), (AX - 17, 105), (AX - 21, 105)]) + zone([(AX + 7, 99), (AX + 11, 99), (AX + 8, 103), (AX + 6, 103)])
    return over(ink(band), ink(np.clip(glint, 0, 1), (150, 168, 190), .85))


def scarf():
    m = zone(both([(20, 121), (28, 125), (24, 136), (10, 143), (0, 145)]) )
    m = m * (V > 124 + 6 * (1 - np.abs(U - AX) / 24))
    fold = .55 + .45 * np.abs(np.sin((U - AX) * .16 + V * .42))
    return np.dstack([np.float32([196, 28, 34])[None, None] * (m * fold)[..., None], m * 255])


@lru_cache(None)
def soldado():
    f = shade(visage(), 1 - sm((V - 94) / 12), .45)
    return outlined(over(f, shades(), scarf(), helmet((104, 100, 96))))


@lru_cache(None)
def jet():
    """Casco oscuro y mirada bajo el ala: el piloto de mochila."""
    f = shade(visage(), 1 - sm((V - 92) / 10), .4)
    return outlined(over(f, scowl((236, 236, 240)), scarf(), helmet((86, 86, 94), light=.6)))


def scowl(white, iris=(20, 16, 20), y=101):
    """Ojos entornados y cejas caídas hacia la nariz."""
    parts = []
    for s in (-1, 1):
        p = lambda q: [(AX + s * x, yy) for x, yy in q]
        parts += [ink(zone(p([(5, y - 1), (20, y - 5), (21, y + 4), (17, y + 6), (7, y + 5)]))), ink(zone(p([(8, y + 1), (18, y - 1.5), (18, y + 3), (9, y + 4)])), white), ink(zone(p([(9, y - .5), (14, y - 1.5), (14, y + 4), (9.5, y + 4)])), iris),
                  ink(zone(p([(3, y - 1), (22, y - 8), (22, y - 4), (4, y + 2)])))]
    return over(*parts)


@lru_cache(None)
def granadero():
    """Casco pardo, antiparras y pañuelo rojo hasta la nariz."""
    f = shade(visage(), 1 - sm((V - 94) / 10), .5)
    m = zone(both([(26, 107), (27, 118), (20, 132), (8, 146), (0, 150)])) * (V > 107 + 4 * (np.abs(U - AX) < 6))
    fold = .5 + .5 * np.abs(np.sin((V + np.abs(U - AX) * .55) * .36))
    mask = np.dstack([np.float32([206, 28, 34])[None, None] * (m * (.55 + .45 * fold))[..., None], m * 255])
    return outlined(over(f, scowl((250, 74, 52), (120, 8, 10), 100), outlined(mask, 1), helmet((142, 114, 78))))


# ── Los demás enemigos ──
@lru_cache(None)
def zombi():
    a = ZF()
    return outlined(over(keep(a, FACE()), keep(a, SHELL())), 1)


@lru_cache(None)
def obrero():
    """El estibador sin vida: cara de zombi bajo un casco de obra."""
    h = helmet((250, 172, 14), 84, .5)
    ridge = zone([(AX - 5, 54), (AX + 5, 54), (AX + 7, 86), (AX - 7, 86)]) * (h[..., 3] / 255)
    h = shade(h, ridge, 1.18)
    edge = (zone([(AX - 7, 52), (AX - 5, 52), (AX - 7, 86), (AX - 9, 86)]) + zone([(AX + 7, 52), (AX + 5, 52), (AX + 7, 86), (AX + 9, 86)])) * (h[..., 3] / 255)
    h = np.minimum(shade(h, np.clip(edge, 0, 1), .5), 255)
    return outlined(over(keep(ZF(), FACE()), h), 1)


@lru_cache(None)
def electrico():
    """Cara de zombi, frente despejada y melena revuelta por la descarga."""
    f = keep(ZF(), zone(both([(23, 92), (26, 104), (24, 116), (17, 126), (8, 131.5), (0, 132)])))
    top = mirror('zombi-electrico-v1.png', [(10, 137), (45, 137)], [(0, 0), (16, 8), (27, 13)], [(66, 25), (96, 43)], sun=.9)
    top = keep(top, zone(both([(8, 67), (19, 73), (25, 86), (24, 97), (0, 97)])))
    hair = mirror('zombi-electrico-extra-v1.png', [(320, 183), (440, 183)], [(0, 4), (20, 24), (38, 48), (48, 60)], [(56, 320), (78, 334), (100, 352), (112, 362)], sun=.86)
    hair = keep(hair, (1 - zone(both([(8, 70), (20, 76), (25, 88), (26, 118), (0, 124)]))) * zone(both([(20, 50), (48, 66), (50, 92), (34, 105), (0, 106)])))
    back = keep(ink(zone(both([(20, 62), (34, 72), (38, 90), (32, 104), (22, 112), (0, 112)])), (38, 26, 24)), np.float32(1) * (V > 0))
    return outlined(over(back, hair, top, f), 1)


@lru_cache(None)
def alien():
    a = mirror('aliens-tripulacion-v1.png', [(322, 178), (340, 196), (362, 210), (395, 211), (418, 206)], [(0, -3), (28, 30), (42, 58), (54, 97)], [(34, 322), (62, 344), (88, 368), (131, 416)], sun=.86)
    return outlined(filled(a, dome(51, 35, 80, [(47, 94), (36, 110), (22, 124), (9, 131), (0, 132)]), 72))


@lru_cache(None)
def robot():
    a = mirror('robot-combate-v1.png', [(268, 131), (278, 143), (286, 148), (298, 147), (304, 143), (314, 141)], [(0, 0), (17, 9), (30, 18), (38, 34)], [(50, 270), (88, 286), (100, 293), (131, 312)], sun=.86)
    return outlined(filled(a, dome(36, 50, 84, [(35, 98), (25, 108), (22, 124), (14, 131), (0, 132)]), 74))


@lru_cache(None)
def guardia():
    a = mirror('enemigos-estilo-soldado-v2.png', [(430, 172), (445, 184), (460, 188), (530, 188)], [(0, 0), (26, 21), (38, 34), (51, 56), (58, 76)], [(33, 432), (84, 486), (92, 491), (118, 516), (131, 528)], sun=.86)
    return outlined(filled(a, dome(56, 33, 84, [(56, 102), (46, 114), (28, 128), (0, 133)]), 66))


ALL = [soldado, granadero, jet, guardia, zombi, obrero, electrico, alien, robot]

if __name__ == '__main__':
    z = 3
    page = Image.new('RGB', (5 * H * z, 2 * H * z), (96, 104, 124))
    for i, f in enumerate(ALL):
        a = f()
        al = np.maximum(a[..., 3:], 1)
        im = Image.fromarray(np.dstack([a[..., :3] * 255 / al, a[..., 3:]]).clip(0, 255).astype(np.uint8)).resize((H * z, H * z), 0)
        page.paste(im, (i % 5 * H * z, i // 5 * H * z), im)
    page.save(Path(os.environ['S']) / 'rostros.png')
