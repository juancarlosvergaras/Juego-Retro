"""Piezas de la misión 08 rehechas tras la evaluación E-8.

    python assets/sprites/build-nueva-york-plaza.py [carpeta de vistas previas] [piezas…]

  blindado-casco-2.webp    casco del blindado sin ruedas: entero, golpeado, destrozado y chatarra (4 de 290×170)
  blindado-rueda-12.webp   su rueda en doce giros (12 de 48×48)
  blindado-piezas-6.webp   lo que sale volando: portón, faldón, morteros, escotilla, blindaje y defensa (6 de 100×80)
  marquesina-2.webp        marquesina de comercio que sirve de plataforma (2 de 180×70, piso en la fila 20)
  valla-diagonal-3.webp    tramo de valla policial en diagonal: entero, golpeado y roto (3 de 90×90, pie en la fila 60)
  comandante-marcha-8.webp el Comandante corriendo y corriendo mientras apunta (8×2 de 192×128)
"""
import importlib.util
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb, paint, planks, picture, stripes  # noqa: E402

HERE = Path(__file__).parent
DUSK = dict(sun=(-.46, .66, .6), warm=(1.14, .96, .78), cool=(.36, .38, .54), rim=(1.0, .62, .36))
GREEN, RED, STEEL, DARK = (98, 104, 94), (150, 42, 38), (118, 116, 120), (46, 45, 52)


def armour(base, burnt, seed, seams=0):
    """Chapa gruesa: pintura gastada en los cantos, polvo abajo y hollín según el daño."""
    skin = paint(base, seams, bool(seams), .3 + .5 * burnt, seed)

    def mat(p, n):
        c = skin(p, n)
        u, v = p[:, 0], p[:, 1]
        c = blend(c, rgb(118, 104, 84) * np.ones((len(c), 1)), (.34 - v / 70) * (.5 + .7 * noise(u / 9, v / 6, seed + 2)))
        c = np.where((grain(u / 4, v / 4, seed + 9) > .81)[:, None], c * 1.35, c)
        soot = noise(u / 19, v / 15, seed + 4) * 1.15 + burnt * 1.1 - 1.08
        return blend(c, rgb(24, 20, 22) * (.8 + .6 * noise(u / 3, v / 3, seed))[:, None], soot * 3.4)
    return mat


# Perfil lateral: proa inclinada en dos planos, techo y popa. Mira a la izquierda.
SIDE = [(-118, 34), (-101, 50), (-68, 80), (86, 84), (106, 62), (108, 32)]


def slab(sc, points, z0, z1, mat, top=None):
    """Prisma de perfil `points` entre z0 y z1, con su tapa a cada lado."""
    part = sc.new()
    base = min(p[1] for p in points)
    for z, n in ((z1, 1), (z0, -1)):
        for a, b in zip(points, points[1:]):
            sc.quad((a[0], base, z), (b[0], base, z), (b[0], b[1], z), (a[0], a[1], z), mat, part, [(0, .12, n)] * 4)
    for a, b in zip(points, points[1:]):
        sc.quad((a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1), top or mat)


def hull(k):
    wreck, burnt = k == 3, (0, .32, .62, 1)[k]
    sc = Scene(290, 170, (148, 158), yaw=-17, pitch=10, **DUSK)
    tone = tuple(v * (1 - .3 * burnt) for v in GREEN)
    skin, plate, low = armour(tone, burnt, 3), armour(tuple(v * 1.14 for v in tone), burnt, 8), armour(tuple(v * .62 for v in tone), burnt, 5)
    drop = -9 if wreck else 0
    at = lambda points: [(x, y + drop + (wreck * (x + 110) * -.035)) for x, y in points]
    # Panza, casco y un segundo escalón más estrecho: nada de una sola caja.
    slab(sc, at([(-98, 17), (-92, 30), (96, 30), (102, 17)]), -28, 28, low)
    slab(sc, at(SIDE), -31, 31, skin)
    if not wreck:
        slab(sc, at([(-60, 78), (-50, 93), (78, 95), (90, 80)]), -23, 23, plate)
    else:
        # El techo reventó: quedan los bordes doblados y el hueco negro.
        sc.quad((-56, 72, -22), (70, 70, -22), (70, 70, 24), (-56, 72, 24), flat(rgb(17, 14, 18)))
        for i in range(11):
            x = -58 + i * 13
            sc.quad((x, 72, 27), (x + 12, 71, 27), (x + 9 + i % 3 * 3, 84 + i % 4 * 5, 31 + i % 2 * 6), (x + 2, 82 + (i + 1) % 3 * 5, 30), plate)
            sc.quad((x, 72, -22), (x + 12, 71, -22), (x + 11, 86 + i % 3 * 6, -26), (x + 1, 84 + (i + 2) % 4 * 4, -25), low)
    # Guardabarros: una visera curva sobre cada rueda.
    for i, x in enumerate((-80, -28, 30, 82)):
        if wreck and i in (1, 3):
            continue
        rows = []
        for j in range(9):
            a = math.pi * (.06 + .88 * j / 8)
            rows.append([(x - 26 * math.cos(a), 19 + 25 * math.sin(a) + drop, z) for z in (28, 43)])
        sc.grid(rows, low)
        rim = [(r[1][0], r[1][1], 43.4) for r in rows]
        sc.line(rim, 1.6, plate)
    # Ladrillos de blindaje reactivo en dos filas; con el daño faltan los que recibieron.
    lost = [set(), {3, 8}, {1, 3, 4, 8, 11, 12}, {0, 1, 3, 4, 6, 8, 9, 11, 12, 13}][k]
    for i in range(14):
        row, col = divmod(i, 7)
        x, y = -52 + col * 19.5 + row * 5, 47 + row * 15 + drop
        if i in lost:
            sc.box((x + 1, x + 15), (y, y + 11), (30.6, 31.6), flat(rgb(30, 27, 30)))
            continue
        sc.box((x, x + 16), (y - 1, y + 11.5), (31, 36.5), plate, taper=.8)
        sc.ball((x + 3, y + 5, 37), 1, flat(rgb(156, 154, 150)))
        sc.ball((x + 13, y + 5, 37), 1, flat(rgb(156, 154, 150)))
    # Puerta lateral con su manija, y la franja del Consorcio pintada y gastada.
    if k < 3:
        sc.box((88, 102), (38, 64), (31, 33), plate)
        sc.line([(91, 51, 34), (98, 51, 34)], 1.1, flat(rgb(*STEEL)))
    sc.box((-96, 104), (40.5 + drop, 44 + drop), (31, 32.6), armour(RED, burnt * 1.1, 21))
    # Proa: plancha con rejilla, faros con jaula, ganchos y defensa.
    front = lambda x: 50 + (x + 101) * 30 / 33
    for z in (-20, 20):
        if k < 2 or (k == 2 and z > 0):
            sc.tube((-109, 45, z), (-114, 45, z), 6.2, flat(rgb(52, 50, 56)), sides=14)
            sc.tube((-114, 45, z), (-115, 45, z), 4.8, glow(rgb(255, 236, 184)) if not (k == 1 and z < 0) else flat(rgb(40, 38, 44)), sides=14)
        else:
            sc.tube((-109, 45 + drop, z), (-112, 45 + drop, z), 5.4, flat(rgb(20, 18, 22)), sides=12)
    for i in range(5):
        sc.line([(-104 + i * 1.2, 44 + i * 2.2 + drop, -11), (-104 + i * 1.2, 44 + i * 2.2 + drop, 11)], 1, flat(rgb(30, 28, 34)))
    if k < 3:
        # Mirillas blindadas del conductor.
        for z in (-15, 3):
            x = -84
            sc.quad((x - 5, front(x - 5) + 1, z), (x - 5, front(x - 5) + 1, z + 13), (x + 4, front(x + 4) + 1, z + 13), (x + 4, front(x + 4) + 1, z), glow(rgb(255, 104, 66)) if k < 2 else flat(rgb(120, 40, 34)))
        sc.box((-88, -76), (57, 62), (31, 33), glow(rgb(255, 104, 66)) if k < 2 else flat(rgb(60, 26, 26)))
    if k < 2:
        sc.quad((-112, 14, -36), (-112, 14, 36), (-127, 30, 33), (-127, 30, -33), stripes((206, 160, 52), (38, 35, 40), 9, 0, 2))
        sc.quad((-127, 30, -33), (-127, 30, 33), (-114, 38, 32), (-114, 38, -32), low)
    # Techo: escotilla, cajón de herramientas, bidones, lona enrollada, escape y antenas.
    if not wreck:
        sc.tube((-21, 93, 0), (-21, 98, 0), 20, flat(rgb(62, 62, 64)), sides=22)
        sc.tube((18, 94, -6), (18, 97, -6), 10, plate, sides=18)
        sc.line([(12, 98, -6), (24, 98, -6)], 1.2, flat(rgb(*STEEL)))
        sc.tube((80, 88, -16), (80, 88, 17), 5.6, planks((122, 104, 74), 4, 0, 30, 6), sides=14)
        for z in (-9, 8):
            sc.tube((80, 88, z - 1.4), (80, 88, z + 1.4), 6.2, flat(rgb(60, 44, 34)), sides=14)
    for i in range(3):
        for z in (-11, 9):
            x, top = 44 + i * 13, 122 if not wreck else 92
            if wreck and (i + (z > 0)) % 2:
                continue
            sc.tube((x + 5, 94 + 2 * drop, z), (x - 6, top, z), 5.8, armour((82, 80, 84), burnt, 30 + i), sides=16)
            sc.ring((x - 5.4, top - 1, z), (-.35, .94, .001), 5.6, 1.1, flat(rgb(136, 132, 134)))
            sc.tube((x - 6, top, z), (x - 6.3, top + .8, z), 4.2, flat(rgb(16, 14, 18)), sides=14)
    sc.box((40, 80), (92 + 2 * drop, 97 + 2 * drop), (-19, 18), low)
    sc.tube((98, 60 + drop, 24), (100, 102 + drop * 2, 24), 4, armour((96, 82, 74), .5, 17), sides=12)
    if k < 3:
        sc.line([(100, 80, -20), (103, 132, -22)], .9, flat(rgb(90, 88, 92)))
        sc.line([(94, 80, -20), (91, 118, -22)], .9, flat(rgb(90, 88, 92)))
    # Impactos: boquetes con el borde levantado hacia fuera.
    holes = [(), ((-10, 66), (62, 52)), ((-34, 60), (12, 50), (58, 68), (84, 50)), ((-50, 52), (4, 48), (46, 56), (80, 44))][k]
    for i, (x, y) in enumerate(holes):
        r = 6 + i % 2 * 3
        sc.tube((x, y + drop, 37), (x, y + drop, 38), r, flat(rgb(14, 12, 15)), sides=12)
        for j in range(7):
            a = j / 7 * math.tau + i
            sc.tube((x + r * math.cos(a), y + drop + r * math.sin(a), 37), (x + (r + 3) * math.cos(a), y + drop + (r + 3) * math.sin(a), 40), 2.2, plate, r2=.5, sides=5)
    return sc.finish(180, ink=(13, 11, 16))


def wheel(k):
    sc = Scene(48, 48, (24, 24), yaw=-17, pitch=10, **DUSK)
    turn = k / 12 * math.tau / 5
    sc.tube((0, 0, -8), (0, 0, 7), 19, flat(rgb(36, 34, 40)), sides=30)
    sc.tube((0, 0, 7), (0, 0, 8.4), 17, flat(rgb(48, 46, 52)), sides=30)
    for q in range(10):
        a = q / 10 * math.tau - turn
        x, y = 19.4 * math.cos(a), 19.4 * math.sin(a)
        sc.tube((x, y, -7), (x, y, 8), 2.5, flat(rgb(28, 26, 32)), sides=6)
    sc.tube((0, 0, 8), (0, 0, 9.4), 11, armour((104, 104, 100), .1, 40), sides=24)
    sc.ring((0, 0, 9.6), (0, 0, 1), 10.6, 1.3, flat(rgb(148, 146, 144)))
    for q in range(5):
        a = q / 5 * math.tau - turn
        sc.tube((3 * math.cos(a), 3 * math.sin(a), 9.8), (9 * math.cos(a), 9 * math.sin(a), 9.8), 1.7, flat(rgb(70, 68, 72)), sides=6)
    sc.tube((0, 0, 9), (0, 0, 12), 3.6, flat(rgb(134, 44, 40)), sides=14)
    return sc.finish(60, ink=(13, 11, 16))


def piece(k):
    sc = Scene(100, 80, (50, 40), yaw=-24, pitch=18, **DUSK)
    plate, low = armour(tuple(v * 1.05 for v in GREEN), .5, 50 + k), armour(tuple(v * .6 for v in GREEN), .5, 60 + k)
    if k == 0:
        sc.box((-15, 15), (-20, 20), (-2, 2), plate)
        sc.box((-9, 9), (4, 12), (2, 3.4), flat(rgb(24, 22, 26)))
        sc.line([(8, -6, 4), (8, 4, 4)], 1.6, flat(rgb(*STEEL)))
    elif k == 1:
        for i in range(3):
            sc.box((-34 + i * 23, -14 + i * 23), (-8 + i % 2 * 3, 8 + i % 2 * 3), (-3, 4), plate, taper=1)
        sc.box((-36, 36), (-12, -8), (-2, 2), armour(RED, .5, 71))
    elif k == 2:
        sc.box((-24, 24), (-18, -11), (-14, 14), low)
        for i in range(3):
            for z in (-7, 8):
                sc.tube((-12 + i * 13, -12, z), (-20 + i * 13, 18, z), 5.6, armour((82, 80, 84), .5, 80 + i), sides=14)
                sc.tube((-20 + i * 13, 18, z), (-20.3 + i * 13, 18.8, z), 4, flat(rgb(16, 14, 18)), sides=12)
    elif k == 3:
        sc.tube((0, -3, 0), (0, 2, 0), 17, plate, sides=22)
        sc.ring((0, 2, 0), (.001, 1, 0), 15, 1.6, flat(rgb(130, 128, 130)))
        sc.line([(-7, 5, 0), (7, 5, 0)], 1.8, flat(rgb(*STEEL)))
    elif k == 4:
        pts = [(-26, -8), (-18, 10), (4, 16), (24, 6), (20, -12)]
        slab(sc, pts, -4, 4, plate)
    else:
        sc.quad((-32, -8, -8), (32, -4, -8), (30, 10, 6), (-30, 8, 6), stripes((206, 160, 52), (38, 35, 40), 9, 0, 0))
        sc.tube((-30, 9, 6), (30, 11, 6), 3, low, sides=8)
    return sc.finish(90, ink=(13, 11, 16))


def canopy(k):
    """Marquesina con techo de chapa clara, faldón de lona a rayas, bombillas y tirantes al muro."""
    sc = Scene(180, 70, (90, 20), yaw=0, pitch=12, **DUSK)
    a, b = [((178, 52, 44), (238, 222, 190)), ((42, 106, 112), (236, 220, 188))][k]
    lip = paint((206, 184, 140), 0, False, .15, 3)
    sc.box((-78, 78), (-5, 0), (-20, 16), lip, top=planks((198, 152, 96), 7, 2, 60, 4 + k))
    sc.box((-80, 80), (-9, 1), (15, 19), paint((170, 128, 70), 0, False, .25, 8))
    for i in range(12):
        x0, x1 = -78 + i * 13, -65 + i * 13
        tone = a if i % 2 else b

        def cloth(p, n, tone=tone, i=i):
            fold = .82 + .26 * noise(p[:, 0] / 4, p[:, 1] / 18, 11 + i)
            return rgb(*tone) * fold[:, None]
        sc.quad((x0, -9, 19), (x1, -9, 19), (x1, -27, 24), (x0, -27, 24), cloth)
        sc.tube(((x0 + x1) / 2, -26.5, 23.6), ((x0 + x1) / 2, -26.5, 24.6), 6.4, cloth, sides=12)
    for i in range(11):
        sc.ball((-70 + i * 14, -4, 20), 2.3, glow(rgb(255, 224, 142)))
    for x in (-74, 74):
        sc.line([(x, 0, 14), (x, 18, -18)], 1.5, flat(rgb(150, 146, 144)))
    return sc.finish(120, ink=(16, 13, 20))


def fence(k):
    """Un tramo cruza 56 px hacia la derecha y 28 hacia quien mira: puestos en fila cierran la calle en diagonal."""
    sc = Scene(90, 90, (45, 60), yaw=0, pitch=24, **DUSK)
    wood, legs = (232, 228, 218), paint((206, 204, 198), 0, False, .2, 3)
    dz = 14 / math.sin(math.radians(24))
    at = lambda u, y, off=0: (28 * u, y, dz * u + off)

    def boards(p, n):
        u, v = p[:, 0], p[:, 1]
        c = np.where((np.mod(u * 1.25 + v, 17) < 8.5)[:, None], rgb(38, 88, 206), rgb(*wood))
        c = c * (.86 + .22 * grain(u / 6, v / 5, 4))[:, None]
        return blend(c, rgb(74, 60, 52) * np.ones((len(c), 1)), (noise(u / 3, v / 14, 9) - (.86 if k == 0 else .62)) * 5)

    def plank(u0, u1, y0, y1, h, tilt=0):
        a, b = at(u0, y0), at(u1, y1)
        for off in (3, -3):
            sc.quad((a[0], a[1], a[2] + off), (b[0], b[1], b[2] + off), (b[0], b[1] + h, b[2] + off), (a[0], a[1] + h, a[2] + off), boards, 1)
        sc.quad((a[0], a[1] + h, a[2] - 3), (b[0], b[1] + h, b[2] - 3), (b[0], b[1] + h, b[2] + 3), (a[0], a[1] + h, a[2] + 3), flat(rgb(246, 242, 230)), 2)
    if k < 2:
        for u in (-.86, .86):
            x, _, z = at(u, 0)
            for sx, sz in ((-6, 7), (6, -7)):
                sc.tube((x + sx, 0, z + sz), (x, 36, z), 2.3, legs, sides=8)
            sc.line([(x - 4, 10, z + 4.6), (x + 4, 10, z - 4.6)], 1.3, legs)
        if k == 0:
            plank(-1.04, 1.04, 24, 24, 13)
            plank(-.98, .98, 11, 11, 7)
        else:
            plank(-1.04, -.06, 24, 20, 12)
            plank(.1, 1.04, 17, 24, 12)
            plank(-.98, .3, 11, 7, 6)
    else:
        plank(-1.0, -.12, 1, 3, 8)
        plank(.04, .92, 3, 0, 8)
        for u, a in ((-.7, .5), (.5, -.6), (.8, .3)):
            x, _, z = at(u, 0)
            sc.tube((x - 13, 2, z + 9 * a), (x + 13, 3, z - 9 * a), 2.2, legs, sides=8)
    return sc.finish(90, ink=(13, 11, 16))


def chief(_):
    """El Comandante con sus propias piernas articuladas: corre con el fusil bajo y corre apuntando."""
    spec = importlib.util.spec_from_file_location('ny', HERE / 'build-nueva-york.py')
    ny = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ny)
    src, K = Image.open(HERE / 'comandante-nueva-york-v1.png').convert('RGBA'), .86
    sheet = Image.new('RGBA', (384, 524))
    for row, (cx, dx, sole) in enumerate(((0, 66, 295), (3, 57, 297))):
        cell = src.crop((round(cx * 303.25), 0, round((cx + 1) * 303.25), 312))
        cell = cell.resize((round(cell.width * K), round(cell.height * K)), Image.LANCZOS)
        cell.putalpha(cell.getchannel('A').point(lambda v: 255 if v > 120 else 0))
        sheet.paste(cell, (192 - round((194 - dx) * K), 262 * row + 257 - round(sole * K)), cell)
    X, Y = (lambda x: 192 + (x - 128) * K), (lambda y: 257 + (y - 295) * K)
    pt = lambda points: [(X(x), Y(y)) for x, y in points]
    leg = dict(at=(0, 0), hip=(X(152), Y(202)), knee=(X(176), Y(229)), ankle=(X(172), Y(268)), sole=257,
               area=pt([(130, 192), (182, 192), (190, 214), (192, 250), (187, 260), (209, 270), (211, 297), (147, 297), (149, 262), (145, 242), (147, 231), (136, 212)]))
    X3, Y3 = (lambda x: 192 + (x - 137) * K), (lambda y: 257 + (y - 297) * K)
    p3 = lambda points: [(X3(x), Y3(y)) for x, y in points]
    rigs = [dict(torso=(0, 0), hip=(X(130), Y(203)), stride=86, lift=30, lean=5, leg=leg,
                 keep=[pt([(0, -80), (330, -80), (330, 197), (0, 197)]), pt([(66, 190), (113, 190), (113, 211), (70, 211)])]),
            dict(torso=(0, 262), hip=(X3(139), Y3(205)), stride=66, lift=20, lean=1, leg=leg,
                 keep=[p3([(0, -80), (240, -80), (240, 198), (0, 198)]), p3([(74, 190), (119, 190), (119, 216), (78, 216)])])]
    out = Image.new('RGBA', (192 * 8, 256))
    for row, rig in enumerate(rigs):
        for col, frame in enumerate(ny.march(sheet, rig)):
            out.paste(frame, (192 * col, 128 * row))
    return out


JOBS = {'casco': (hull, range(4), 'blindado-casco-2'), 'rueda': (wheel, range(12), 'blindado-rueda-12'), 'piezas': (piece, range(6), 'blindado-piezas-6'),
        'valla': (fence, range(3), 'valla-diagonal-3'), 'marquesina': (canopy, range(2), 'marquesina-2'), 'comandante': (chief, [0], 'comandante-marcha-8')}


def main():
    shots, want = sys.argv[1] if len(sys.argv) > 1 else None, set(sys.argv[2:]) or set(JOBS)
    with Pool(8) as pool:
        running = [(name, pool.map_async(JOBS[name][0], JOBS[name][1], 1)) for name in JOBS if name in want]
        for name, work in running:
            cells, path = work.get(), HERE / (JOBS[name][2] + '.webp')
            w, h = cells[0].size
            page = Image.new('RGBA', (w * len(cells), h))
            for i, im in enumerate(cells):
                page.paste(im, (i * w, 0))
            page.save(path, 'WEBP', lossless=True, quality=100, method=6)
            print(path.name, page.size, path.stat().st_size)
            if shots:
                back = Image.new('RGBA', page.size, (92, 90, 112, 255))
                back.alpha_composite(page)
                back.convert('RGB').save(Path(shots) / f'z-{name}.png')


if __name__ == '__main__':
    main()
