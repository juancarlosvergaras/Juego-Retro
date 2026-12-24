"""Las dos armas que cambia el Expreso 13: el lanzamisiles guiado «Sabueso» y la granada «Lapa».

    python assets/sprites/build-armas-premio.py

  armas-premio.webp   cada pieza a tres tamaños: escena, juego e icono de tienda (RECTS en consola;
                      arsenal-premio.js guarda los mismos recortes)
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image
from modelo_pixel import Scene, paint, flat, glow, stripes, grain, rgb

HERE = Path(__file__).parent
OLIVE = paint((104, 118, 74), 26, rust=.22, seed=4)
DARK, STEEL, BRASS = flat((44, 42, 52)), flat((138, 142, 154)), flat((206, 160, 84))
CYAN, RED = glow((116, 236, 255)), glow((255, 92, 60))


def launcher(sc):
    """Cuatro tubos con blindaje, visor de adquisición, disipador trasero y empuñadura."""
    for y in (-6.5, 6.5):
        for z in (-6.5, 6.5):
            sc.tube((-46, y, z), (48, y, z), 6.6, OLIVE, sides=16)
            sc.tube((48, y, z), (50, y, z), 7.4, STEEL, sides=16)
            sc.tube((50, y, z), (50.4, y, z), 5, DARK, sides=14)
            sc.ball((47, y, z), 4, RED)
    for x in (-30, 0, 30):
        sc.box((x - 3, x + 3), (-15, 15), (-15, 15), paint((70, 76, 84), 0, rust=.2, seed=5))
        sc.box((x - 3.4, x + 3.4), (13.6, 15.4), (-12, 12), STEEL)
    sc.box((-60, -45), (-12, 12), (-12, 12), DARK, taper=2)
    for x in (-58, -54, -50):
        sc.box((x, x + 1.8), (-14, 14), (-13.6, 13.6), STEEL)
    # Visor con antena y pantalla: es lo que «huele» el blanco.
    sc.box((-6, 22), (15, 28), (-7, 8), paint((86, 92, 104), 12, rust=.1, seed=8))
    sc.tube((22, 21.5, 1), (30, 21.5, 1), 6, DARK, sides=16)
    sc.tube((30, 21.5, 1), (30.6, 21.5, 1), 4.6, CYAN, sides=16)
    sc.box((-9, -6), (17, 26), (-5, 6), CYAN)
    sc.line([(2, 28, -4), (-2, 42, -4)], .9, STEEL)
    sc.ball((-2, 43, -4), 1.8, RED)
    sc.box((-24, 40), (-3, 3), (13.4, 14.6), stripes((226, 176, 62), (44, 38, 46), 8))
    # Empuñadura, gatillo, asa delantera y hombrera.
    sc.box((-2, 6), (-32, -14), (-4, 4), flat((112, 74, 48)), taper=-1)
    sc.line([(6, -16, 0), (13, -18, 0), (12, -25, 0), (6, -25, 0)], 1.2, STEEL)
    sc.box((24, 31), (-28, -14), (-4, 4), DARK)
    sc.box((-34, -14), (-20, -14), (-8, 8), flat((78, 58, 48)))
    sc.line([(-40, -13, 14), (-22, -30, 15), (0, -30, 15), (20, -13, 14)], 1.3, flat((92, 74, 52)))


def missile(sc):
    body = paint((226, 220, 208), 15, rust=.14, seed=3)
    sc.tube((-24, 0, 0), (17, 0, 0), 7, body, sides=18)
    sc.tube((17, 0, 0), (29, 0, 0), 7, paint((206, 66, 46), 0, rust=.1, seed=6), 1.4, sides=18)
    sc.tube((8, 0, 0), (11, 0, 0), 7.4, stripes((226, 176, 62), (44, 38, 46), 5, axis=1), sides=18)
    sc.tube((-28, 0, 0), (-24, 0, 0), 5, DARK, 6.4, sides=16)
    sc.ball((21, 2.6, 4.4), 2.6, CYAN)
    for y, z in ((1, 0), (-1, 0), (0, 1)):
        sc.quad((-24, 6 * y, 6 * z), (-10, 6 * y, 6 * z), (-18, 15 * y, 15 * z), (-26, 15 * y, 15 * z), flat((176, 62, 46)))
    for y in (1, -1):
        sc.quad((2, 6 * y, 0), (9, 6 * y, 0), (4, 11 * y, 0), (0, 11 * y, 0), flat((176, 62, 46)))


def limpet(sc, on=True):
    """Media esfera con ventosas de brea, garras y testigo."""
    sc.ball((0, 0, 0), 17, paint((92, 106, 70), 12, rust=.2, seed=9))
    sc.tube((0, -4, 0), (0, 4, 0), 18.4, paint((64, 62, 74), 0, rust=.2, seed=3), sides=26)
    for i in range(7):
        a = i * math.tau / 7 + .3
        x, z = math.cos(a), math.sin(a)
        sc.ball((x * 19, 0, z * 19), 4.6, lambda p, n: rgb(40, 30, 44) * (.8 + .9 * np.clip(n[:, 1], 0, 1))[:, None])
        sc.line([(x * 14, 8, z * 14), (x * 21, 3, z * 21), (x * 22, -8, z * 22)], 1.5, STEEL)
    sc.tube((0, 14, 0), (0, 21, 0), 7, STEEL, sides=16)
    sc.ball((0, 22, 0), 5.4, RED if on else flat((110, 40, 36)))
    sc.line([(-7, 18, 0), (-15, 25, 0), (-9, 30, 0), (-3, 25, 0)], 1.3, BRASS)


def chest(sc, open_=False):
    """Caja blindada del Consorcio: cerrada con sus pestillos o abierta, con la espuma y la luz del núcleo."""
    shell = paint((84, 78, 104), 34, rust=.28, seed=11)
    band = stripes((226, 176, 62), (44, 38, 46), 10)
    sc.box((-54, 54), (0, 34), (-24, 24), shell)
    for x in (-54, 50):
        sc.box((x - 1, x + 5), (0, 35), (-25, 25), STEEL)
    sc.box((-48, 48), (4, 9), (24, 24.8), band)
    for x in (-30, 30):
        sc.box((x - 5, x + 5), (18, 32), (24, 27), BRASS)
    if open_:
        sc.box((-50, 50), (33, 35), (-20, 20), flat((26, 30, 44)))
        sc.box((-40, 40), (35, 36), (-9, 9), CYAN)
        for x in (-1, 1):
            sc.line([(x * 48, 34, -24), (x * 48, 50, -30)], 1.4, STEEL)
        sc.box((-54, 54), (35, 72), (-34, -28), shell)
        sc.box((-46, 46), (41, 66), (-28, -27.4), flat((36, 40, 58)))
    else:
        sc.box((-55, 55), (34, 48), (-25, 25), shell, taper=3)
        sc.box((-12, 12), (37, 45), (24, 25.6), CYAN)


def piece(w, h, draw, scale, yaw=10, pitch=8, origin=None, colors=70):
    sc = Scene(w, h, origin or (w // 2, h // 2), yaw=yaw, pitch=pitch, scale=scale)
    draw(sc)
    return sc.finish(colors)


ART = dict(
    launcher=[(176, 104, launcher, 1.32, 14, 10, (92, 58)), (62, 34, launcher, .5, 6, 4, (32, 19)), (44, 34, launcher, .36, 12, 8, (23, 19))],
    missile=[(92, 44, missile, 1.4, 12, 8, (46, 22)), (34, 18, missile, .5, 4, 4, (17, 9)), (44, 34, missile, .72, 14, 10, (22, 17))],
    limpet=[(72, 76, limpet, 1.35, 20, 20, (36, 42)), (18, 18, limpet, .34, 16, 18, (9, 11)), (44, 34, limpet, .56, 20, 18, (22, 20))],
    idle=[(72, 76, lambda s: limpet(s, False), 1.35, 20, 20, (36, 42)), (18, 18, lambda s: limpet(s, False), .34, 16, 18, (9, 11)), (44, 34, lambda s: limpet(s, False), .56, 20, 18, (22, 20))],
)

if __name__ == '__main__':
    page, y, rects = Image.new('RGBA', (290, 420)), 0, {}
    for name, sizes in ART.items():
        x, tall = 0, 0
        for (w, h, draw, scale, yaw, pitch, at), tag in zip(sizes, ('scene', 'game', 'icon')):
            page.paste(piece(w, h, draw, scale, yaw, pitch, at), (x, y))
            rects[name + '_' + tag] = [x, y, w, h, *at]
            x, tall = x + w, max(tall, h)
        y += tall
    for i, state in enumerate((False, True)):
        page.paste(piece(145, 110, lambda s, state=state: chest(s, state), 1, 12, 12, (72, 96), 110), (i * 145, y))
        rects['chest_' + ('open' if state else 'shut')] = [i * 145, y, 145, 110, 72, 96]
    y += 110
    page = page.crop((0, 0, 290, y))
    page.save(HERE / 'armas-premio.webp', 'WEBP', lossless=True, quality=100, method=5)
    print(page.size, rects)
