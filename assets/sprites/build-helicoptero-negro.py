"""Helicóptero de asalto del Consorcio, subjefe de la misión 04: negro y gris oscuro, sin tren a la vista.

    python assets/sprites/build-helicoptero-negro.py [vista-previa.png]

Es un solo modelo visto desde 24 rumbos, uno cada 15 grados: gira, encara y cae dando vueltas sin
deformar ningún dibujo. Los rotores van aparte para que giren siempre.

  helicoptero-negro.webp
    0,0      24 rumbos (6 × 4), celdas de 420×190; el centro del casco cae en (210, 104)
    0,760    16 fases del rotor principal de cinco palas (4 × 4), celdas de 400×44
    1600,760 8 fases del rotor de cola carenado (8 × 1), celdas de 52×52
Las posiciones de puerta, cañón, lanzadores y rotor de cola las calcula road-chopper.js con la misma proyección.
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
W, H, ORIGIN, PITCH = 420, 190, (210, 104), 7
YAWS = [k * 15 for k in range(24)]
LIGHT = dict(sun=(-.45, .74, .5), warm=(1.3, 1.1, .92), cool=(.6, .66, .84), rim=(1.0, .56, .34))
BLACK, DARK, GREY, RED = rgb(39, 41, 48), rgb(25, 26, 32), rgb(104, 108, 117), rgb(196, 38, 34)
DOOR = (-26, 58, -33, 29)


def skin(base, seed=1, seams=31):
    """Chapa mate de paneles grandes: junta fina, remaches sueltos y desgaste gris, sin óxido."""
    def mat(p, n):
        u, v = p[:, 0], p[:, 1]
        c = base * (.86 + .28 * grain(u / 17, v / 11, seed))[:, None]
        at = np.mod(u + v * .22, seams)
        c = np.where((at < 1.1)[:, None], c * .5, c)
        c = np.where(((at >= 1.1) & (at < 2.1))[:, None], c * 1.32, c)
        c = np.where(((np.abs(at - 4.2) < .8) & (np.mod(v, 8) < 1.3))[:, None], c * 1.5, c)
        return blend(c, GREY * .7 * np.ones((len(u), 1)), (grain(u / 5, v / 3.6, seed + 9) - .8) * 9)
    return mat


def fuselage(p, n):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    c = skin(BLACK, 3)(p, n)
    # Panza y franja más oscuras; línea roja fina de unidad.
    c = np.where((y < -26)[:, None], c * .66, c)
    c = np.where(((np.abs(y - 33.5) < 1.1) & (x < 66) & (x > -92))[:, None], RED * (.8 + .3 * grain(x / 6, y, 5))[:, None], c)
    # Cabina acristalada: ahumada, con brillo inclinado y montantes.
    roof = np.interp(x, [66, 92, 118, 146], [38, 36, 25, 4])
    sill = np.interp(x, [66, 100, 146], [2, -1, -8])
    glass = (x > 70) & (x < 143) & (y > sill) & (y < roof - 4)
    shine = noise((x - y * .9) / 12, y * 0 + 3, 8)
    g = blend(rgb(30, 42, 58) * np.ones((len(x), 1)), rgb(112, 152, 178) * np.ones((len(x), 1)), (shine - .56) * 3.2)
    g = np.where((y > roof - 8)[:, None], g * 1.35, g)
    frame = (np.abs(x - 101) < 1.7) | (np.abs(z) < 1.6) | (y < sill + 1.6) | (np.abs(x - 71.5) < 1.6)
    c = np.where((glass & ~frame)[:, None], g * 1.25, c)
    c = np.where((glass & frame)[:, None], DARK * .8, c)
    # Hueco de la puerta de babor: cabina en penumbra con luz roja de combate.
    x0, x1, y0, y1 = DOOR
    port = z > 6
    hole = port & (x > x0) & (x < x1) & (y > y0) & (y < y1)
    rim = port & (x > x0 - 2.6) & (x < x1 + 2.6) & (y > y0 - 2.6) & (y < y1 + 2.6) & ~hole
    red = np.clip(1 - np.hypot((x - 16) / 46, (y - 26) / 30), 0, 1)
    inside = rgb(17, 17, 24) + rgb(104, 20, 20) * (red ** 1.4)[:, None]
    inside = np.where(((np.mod(x - x0, 21) < 1.6) & (y < 20))[:, None], inside + 16, inside)
    c = np.where(rim[:, None], GREY * .95, c)
    c = np.where(hole[:, None], inside, c)
    # Puerta de estribor cerrada y ventanilla.
    shut = (z < -6) & (x > x0) & (x < x1) & (y > y0) & (y < y1)
    line = shut & ((x < x0 + 1.6) | (x > x1 - 1.6) | (y > y1 - 1.6) | (y < y0 + 1.6))
    c = np.where(line[:, None], DARK * .5, c)
    c = np.where((shut & (np.abs(x - 34) < 13) & (np.abs(y - 13) < 9))[:, None], g, c)
    return c


# Secciones del fuselaje: x, centro y, semialto, semiancho.
BODY = [(152, -13, 2, 2), (146, -12, 9, 9), (134, -9, 18, 17), (118, -5, 27, 24), (98, -2, 35, 29), (74, 0, 40, 32), (44, 0, 41, 34),
        (4, 0, 41, 34), (-36, 0, 40, 33), (-62, 4, 34, 28), (-84, 10, 24, 20), (-108, 15, 15, 13), (-140, 19, 11, 9), (-176, 23, 9, 6)]


def loft(sc, rings, mat, sides=22, power=2.9):
    rows = []
    for x, cy, high, wide in rings:
        row = []
        for k in range(sides + 1):
            a = k * math.tau / sides
            s, c = math.sin(a), math.cos(a)
            row.append((x, cy + high * math.copysign(abs(c) ** (2 / power), c), wide * math.copysign(abs(s) ** (2 / power), s)))
        rows.append(row)
    return sc.grid(rows, mat)


def wedge(sc, foot, top, thick, mat):
    """Aleta: dos cuerdas (delante, detrás) unidas por chapa con canto."""
    a, b, c, d = (np.array(p, float) for p in (*foot, *top))
    o = np.array(thick, float)
    part = sc.new()
    sc.quad(a + o, b + o, d + o * .5, c + o * .5, mat, part)
    sc.quad(a - o, b - o, d - o * .5, c - o * .5, mat, part)
    sc.quad(a - o, a + o, c + o * .5, c - o * .5, mat, part)
    sc.quad(b - o, b + o, d + o * .5, d - o * .5, mat, part)
    sc.quad(c - o * .5, c + o * .5, d + o * .5, d - o * .5, mat, part)


def model(yaw):
    sc = Scene(W, H, ORIGIN, yaw=-yaw, pitch=PITCH, **LIGHT)
    black, dark, grey = skin(BLACK, 11), skin(DARK, 5, 17), flat(GREY, 6)
    steel, hot = flat(rgb(70, 72, 80), 8), flat(rgb(88, 62, 52), 9)
    loft(sc, BODY, fuselage)
    # Carena de motores con dos toberas inclinadas y tomas de aire.
    for d in (-1, 1):
        loft(sc, [(58, 42, 3, 4), (50, 44, 9, 10), (20, 46, 12, 12), (-26, 45, 12, 12), (-52, 42, 9, 9)],
             lambda p, n: skin(DARK, 21, 23)(p - np.array([0, 0, 0]), n), 14)
        for row in (0,):
            sc.box((-4, 46), (40, 52), (12 * d - 9, 12 * d + 9), black, taper=2)
        sc.tube((46, 47, 12 * d), (54, 47, 12 * d), 8.5, flat(rgb(16, 16, 20)), sides=10)
        sc.tube((-46, 45, 14 * d), (-70, 50, 21 * d), 7.5, hot, r2=8.5, sides=10)
        sc.tube((-68, 49.6, 20.4 * d), (-71, 50.2, 21.3 * d), 6.4, flat(rgb(20, 14, 14)), sides=10)
    # Mástil y buje.
    sc.box((-16, 22), (52, 58), (-8, 8), dark, taper=3)
    sc.tube((3, 56, 0), (3, 66, 0), 4.6, steel)
    sc.tube((3, 63, 0), (3, 68, 0), 9, dark, sides=12)
    # Alas cortas con lanzacohetes y misiles.
    for d in (-1, 1):
        wedge(sc, [(8, -18, 33 * d), (-24, -18, 33 * d)], [(-2, -26, 74 * d), (-22, -26, 74 * d)], (0, 2.6, 0), black)
        for z, r in ((55, 9), (72, 5.5)):
            y = -32 if r == 9 else -31
            sc.tube((22 if r == 9 else 26, y, z * d), (-34, y, z * d), r, skin(GREY * .62, 31, 19), sides=12)
            if r == 9:
                for k in range(7):
                    a = k * math.tau / 6
                    q = 0 if k == 6 else 5.2
                    sc.tube((21, y + q * math.sin(a), z * d + q * math.cos(a)), (23.4, y + q * math.sin(a), z * d + q * math.cos(a)), 1.9, flat(rgb(12, 12, 15)), sides=6)
            else:
                sc.tube((26, y, z * d), (36, y, z * d), r, flat(RED * .8), r2=1, sides=10)
    # Torreta de sensores y cañón bajo el morro.
    sc.ball((126, -31, 0), 9, dark)
    sc.ball((133, -31, 3), 4.2, glow(rgb(210, 44, 36)))
    sc.box((92, 112), (-44, -36), (-8, 8), dark, taper=2)
    sc.tube((108, -43, 0), (140, -45, 0), 3, steel)
    sc.tube((136, -45, 0), (144, -45.4, 0), 4.2, dark)
    # Puerta de babor corrida hacia atrás sobre su raíl, y estribo.
    sc.box((-106, -30), (-30, 26), (35, 38), skin(BLACK * 1.1, 41, 26))
    sc.box((-84, -54), (4, 18), (38, 38.6), flat(rgb(66, 88, 106), 12))
    sc.box((-108, 62), (30, 32.4), (33, 37), grey)
    sc.box((-30, 62), (-40, -36), (30, 42), grey)
    # Cola: estabilizador, deriva y rotor carenado.
    for d in (-1, 1):
        wedge(sc, [(-134, 20, 6 * d), (-156, 20, 6 * d)], [(-150, 24, 44 * d), (-164, 24, 44 * d)], (0, 2, 0), black)
        wedge(sc, [(-147, 23, 44 * d), (-167, 23, 44 * d)], [(-158, 42, 47 * d), (-170, 42, 47 * d)], (0, 0, 1.6), dark)
    wedge(sc, [(-160, 40, 0), (-196, 40, 0)], [(-184, 78, 0), (-202, 78, 0)], (0, 0, 3.4), black)
    wedge(sc, [(-150, 10, 0), (-186, 4, 0)], [(-168, -6, 0), (-184, -8, 0)], (0, 0, 3), dark)
    sc.ring((-176, 23, 0), (0, 0, 1), 23, 5.4, skin(BLACK, 51, 14), steps=26, squash=1.3)
    sc.tube((-176, 23, -3), (-176, 23, 3), 4.6, grey)
    # El disco del rotor de cola: oscuro; las palas giran encima.
    disc = flat(rgb(26, 27, 33))
    for k in range(20):
        a, b = k * math.tau / 20, (k + 1) * math.tau / 20
        o = np.array((-176, 23, 0.0))
        n = np.array((0, 0, 1.0))
        sc.tri(o, o + 21 * np.array((math.cos(a), math.sin(a), 0)), o + 21 * np.array((math.cos(b), math.sin(b), 0)), n, n, n, disc, sc.count)
    # Luces de posición.
    sc.ball((-200, 78, 0), 2.6, glow(rgb(255, 70, 56)))
    sc.ball((-10, -44, 0), 2.6, glow(rgb(255, 70, 56)))
    return sc.finish(120)


def rotor(phase):
    """Cinco palas casi de canto, con punta gris y estela corta."""
    w, h = 400, 44
    cell = Image.new('RGBA', (w, h))
    cx, cy, rx, ry = w / 2, h / 2, 194, 17
    turn = phase / 16 * math.tau / 5
    haze = Image.new('RGBA', (w, h))
    d = ImageDraw.Draw(haze)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(24, 25, 32, 30))
    for k in range(5):
        a = turn + k * math.tau / 5
        for i, alpha in ((3, 26), (2, 40), (1, 56)):
            b0, b1 = a - i * .12, a - (i - 1) * .12
            d.polygon([(cx, cy), (cx + rx * math.cos(b0), cy + ry * math.sin(b0)), (cx + rx * math.cos(b1), cy + ry * math.sin(b1))], fill=(24, 25, 32, alpha))
    cell.alpha_composite(haze)
    d = ImageDraw.Draw(cell)
    for k in sorted(range(5), key=lambda k: math.sin(turn + k * math.tau / 5)):
        a = turn + k * math.tau / 5
        tip, chord = (rx * math.cos(a), ry * math.sin(a)), (-math.sin(a) * 8, math.cos(a) * 1.2)

        def strip(r0, r1, grow, color):
            side = (chord[0], chord[1] + (grow if math.cos(a) >= 0 else -grow))
            pts = [(tip[0] * r0 + side[0], tip[1] * r0 + side[1]), (tip[0] * r1 + side[0], tip[1] * r1 + side[1]),
                   (tip[0] * r1 - side[0], tip[1] * r1 - side[1]), (tip[0] * r0 - side[0], tip[1] * r0 - side[1])]
            d.polygon([(round(cx + x), round(cy + y)) for x, y in pts], fill=color)
        strip(.05, 1, 2, (12, 12, 17, 255))
        strip(.07, .985, 1, (47, 49, 57, 255))
        strip(.9, .985, 1, (150, 40, 36, 255))
    return cell


def fan(phase):
    s = 52
    big = Image.new('RGBA', (s * 4, s * 4))
    d, c, r = ImageDraw.Draw(big), s * 2, 20 * 4
    d.ellipse((c - r, c - r, c + r, c + r), fill=(28, 29, 36, 255))
    for k in range(9):
        a = (k + phase / 8) * math.tau / 9
        d.polygon([(c + r * q * math.cos(a + t), c + r * q * math.sin(a + t)) for q, t in ((.2, -.2), (.97, -.13), (.97, .13), (.2, .2))], fill=(86, 89, 99, 255))
        d.line([(c + r * .2 * math.cos(a), c + r * .2 * math.sin(a)), (c + r * .95 * math.cos(a - .1), c + r * .95 * math.sin(a - .1))], fill=(140, 143, 152, 255), width=4)
    d.ellipse((c - 18, c - 18, c + 18, c + 18), fill=(20, 21, 27, 255))
    d.ellipse((c - 11, c - 11, c + 9, c + 9), fill=(112, 115, 124, 255))
    small = big.resize((s, s), Image.BOX)
    a = np.array(small)
    a[..., 3] = np.where(a[..., 3] > 127, 255, 0)
    return Image.fromarray(a, 'RGBA')


def main():
    with Pool() as pool:
        hulls = pool.map(model, YAWS)
    sheet = Image.new('RGBA', (2520, 936))
    for i, cell in enumerate(hulls):
        sheet.alpha_composite(cell, (i % 6 * W, i // 6 * H))
    for i in range(16):
        sheet.alpha_composite(rotor(i), (i % 4 * 400, 760 + i // 4 * 44))
    for i in range(8):
        sheet.alpha_composite(fan(i), (1600 + i * 52, 760))
    sheet.save(HERE / 'helicoptero-negro.webp', 'WEBP', lossless=True, quality=100, method=6)
    if len(sys.argv) > 1:
        back = Image.new('RGBA', sheet.size, (150, 128, 118, 255))
        back.alpha_composite(sheet)
        back.convert('RGB').save(sys.argv[1])


if __name__ == '__main__':
    main()
