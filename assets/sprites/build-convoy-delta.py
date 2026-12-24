"""Barcos del convoy, compuerta y mando de la misión 09, modelados con modelo_pixel.py.

Genera barcos-convoy-8.webp (3 barcos en filas, 8 cuadros de estela, celdas de 300×210),
compuerta-delta-3.webp (marco y hoja de 300×300) y mando-compuertas-v2-8.webp (la palanca en
8 posiciones, celdas de 84×60). Tarda alrededor de medio minuto. Con un nombre (convoy,
compuerta o mando) solo rehace esa hoja.
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, paint, planks, flat, glow, stripes, masonry, noise, grain, blend, rgb  # noqa: E402

HERE = Path(__file__).parent
W, H = 300, 210
WATER = 168                       # fila de la línea de flotación en el centro del casco
STEEL, IRON, RUBBER = (150, 156, 160), (84, 86, 96), (38, 37, 44)
WOOD, GOLD = (150, 98, 58), (255, 206, 112)


def save(image, name):
    image.save(HERE / name, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    print(name, image.size)


# ── Pasajeros: obreros de la primera noche y clientes del centro comercial, de pie ──
def crop(page, cols, rows, index, height):
    w, h = page.width / cols, page.height / rows
    c, r = index % cols, index // cols
    one = page.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
    one = one.crop(one.getbbox())
    small = one.resize((max(1, round(one.width * height / one.height)), height), Image.Resampling.LANCZOS)
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a > 120 else 0))
    return small


def cast():
    crew = Image.open(HERE / 'trabajadores-descanso-huida-v3.png').convert('RGBA')
    shop = Image.open(HERE / 'compradores-centro.webp').convert('RGBA')
    return {'cafe': crop(crew, 4, 4, 0, 47), 'obrero': crop(crew, 4, 4, 4, 47), 'habla': crop(crew, 4, 4, 5, 47),
            'senala': crop(crew, 4, 4, 7, 47), 'ella': crop(shop, 8, 6, 0, 46), 'ellaMira': crop(shop, 8, 6, 9, 46),
            'el': crop(shop, 8, 6, 24, 47), 'elMira': crop(shop, 8, 6, 33, 47)}


def person(scene, people, name, x, y, z, flip=False):
    one = people[name]
    scene.cutout(one.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else one, (x, y, z), (.97, .93, .92))


# ── Casco ──
class Hull:
    def __init__(self, length, beam, side, bow, stern=6, rake=16):
        self.l, self.b, self.s, self.bow, self.stern, self.rake = length, beam, side, bow, stern, rake

    def top(self, t):
        return self.s + self.bow * max(0, (t - .3) / .7) ** 2.1 + self.stern * max(0, (.25 - t) / .25) ** 2

    def half(self, t, s):
        fore = max(0, (t - .5) / .5)
        fine = 1 - fore ** (1.7 + 1.5 * s)               # más afilado abajo que en la borda
        return self.b * (.9 + .1 * min(1, t / .2)) * (.74 + .26 * max(0, s) ** .55) * max(0, fine) + .6

    def at(self, t, s, side=1, inset=0, lift=0):
        y = -9 + (self.top(t) + 9) * s
        return (-self.l / 2 + self.l * t + self.rake * s * max(0, (t - .55) / .45) ** 2, y + lift, side * max(.3, self.half(t, s) - inset))

    def build(self, sc, hull, boot, stripe, cap, deck, drop=15):
        T = np.linspace(0, 1, 34)
        skin = paint(hull, 27, True, .62, 5)
        low, band = np.array(boot, float), np.array(stripe, float)

        def side(p, n):
            c = skin(p, n)
            t = np.clip((p[:, 0] + self.l / 2) / self.l, 0, 1)
            top = np.array([self.top(k) for k in t])
            wear = 2.2 * noise(p[:, 0] / 7, p[:, 1] / 7, 11)
            c = blend(c, band * (.85 + .3 * grain(p[:, 0] / 9, p[:, 1] / 5, 9))[:, None], ((top - p[:, 1] > 5) & (top - p[:, 1] < 11)) * 1.)
            c = blend(c, low * (.8 + .4 * grain(p[:, 0] / 6, p[:, 1] / 4, 8))[:, None], (p[:, 1] < 8 + wear) * 1.)
            # Verdín y sal junto al agua.
            return blend(c, rgb(66, 104, 78) * np.ones((len(c), 1)), (3.6 + wear - p[:, 1]) * .5)
        for z in (-1, 1):
            sc.grid([[self.at(t, s, z) for s in np.linspace(0, 1, 9)] for t in T], side)
        a, b = [self.at(0, s, 1) for s in np.linspace(0, 1, 6)], [self.at(0, s, -1) for s in np.linspace(0, 1, 6)]
        sc.grid([a, b], side)
        inner = paint(np.array(hull) * .72 + 22, 27, False, .3, 6)
        for z in (-1, 1):
            sc.grid([[(*self.at(t, 1, z, 2.5)[:1], self.top(t) - k, self.at(t, 1, z, 2.5)[2]) for k in (0, drop / 2, drop)] for t in T], inner)
        floor = planks(deck, 5.5)
        sc.grid([[(self.at(t, 1)[0], self.top(t) - drop, z * max(.3, self.half(t, 1) - 2)) for z in np.linspace(-1, 1, 5)] for t in T], floor)
        rail = planks(cap, 40, 2, 30, 4)
        for z in (-1, 1):
            sc.grid([[self.at(t, 1, z, 3.4, .4), self.at(t, 1, z, 3.4, 3.2), self.at(t, 1, z, -1.8, 3.2), self.at(t, 1, z, -1.8, .2)] for t in T], rail)
        # Cintón de roce a media altura.
        sc.grid([[self.at(t, .62, 1, 0), self.at(t, .66, 1, -2.8), self.at(t, .72, 1, -2.8), self.at(t, .76, 1, 0)] for t in T], planks((96, 62, 44), 40, 2, 38, 12))

    def deck(self, x, drop=15):
        return self.top((x + self.l / 2) / self.l) - drop


def tyres(sc, hull, spots):
    for t in spots:
        x, y, z = hull.at(t, .74, 1, -4)
        sc.line([hull.at(t, 1, 1, -1.5, 2), (x, y + 7, z)], .9, flat((186, 160, 112)))
        sc.ring((x, y, z), (.05, .08, 1), 6.6, 3.1, flat(RUBBER, 5, .5), squash=.9)


def buoy(sc, center, normal=(0, 0, 1), r=6):
    part = sc.new()
    c = np.array(center, float)

    def mat(p, n):
        a = np.arctan2(p[:, 1] - c[1], p[:, 0] + p[:, 2] - c[0] - c[2])
        return np.where((np.mod(a + .4, math.pi / 2) < .72)[:, None], rgb(206, 66, 48), rgb(236, 226, 206))
    sc.ring(center, normal, r, 2.1, mat, part, squash=.8)


def window(sc, x, y, z, seed=0, face='side'):
    """Ventana encendida con marco, travesaño y reflejo del atardecer."""
    (x0, x1), (y0, y1) = x, y

    def glass(p, n):
        u = (p[:, 0] - x0) / (x1 - x0) if face == 'side' else (p[:, 2] - x0) / (x1 - x0)
        v = (p[:, 1] - y0) / (y1 - y0)
        c = blend(rgb(196, 112, 62) * np.ones((len(u), 1)), rgb(255, 220, 138) * np.ones((len(u), 1)), v * 1.1)
        c = np.where((np.abs(u - .5 - v * .3 + .1) < .1)[:, None], rgb(255, 244, 206), c)
        return np.where((v < .2 + .05 * np.sin(u * 9 + seed))[:, None], rgb(112, 66, 58), c)
    glass.lit = True
    frame = flat((70, 62, 64))
    if face == 'side':
        sc.box((x0 - 1.6, x1 + 1.6), (y0 - 1.6, y1 + 1.6), (z - .6, z + .8), frame)
        sc.quad((x0, y0, z + 1), (x1, y0, z + 1), (x1, y1, z + 1), (x0, y1, z + 1), glass)
    else:
        sc.box((z - .6, z + .8), (y0 - 1.6, y1 + 1.6), (x0 - 1.6, x1 + 1.6), frame)
        sc.quad((z + 1, y0, x1), (z + 1, y0, x0), (z + 1, y1, x0), (z + 1, y1, x1), glass)


def cabin(sc, x, y, z, color, roof, windows, front=2, door=None, seed=0):
    (x0, x1), (y0, y1), (z0, z1) = x, y, z
    sc.box(x, y, z, paint(color, 19, True, .55, 14 + seed), front=paint(color, 17, True, .5, 15 + seed, 2))
    sc.box((x0 - .8, x1 + .8), (y0, y0 + 4), (z0 - .8, z1 + .8), paint(np.array(color) * .5, 0, False, .7, 16))
    sc.box((x0 - 5, x1 + 6), (y1, y1 + 4.5), (z0 - 4, z1 + 4), paint(roof, 21, True, .4, 17 + seed), taper=1)
    for a, b in windows:
        window(sc, (a, b), (y1 - 19, y1 - 6), z1, a)
    span = (z1 - z0) / front
    for k in range(front):
        window(sc, (z0 + span * k + 3, z0 + span * (k + 1) - 3), (y1 - 19, y1 - 6), x1, k, 'front')
    if door:
        a, b = door
        sc.box((a, b), (y0 + 3, y1 - 5), (z1 - .5, z1 + 1.3), planks((112, 66, 44), 4, 0, 60, 5))
        sc.ball((b - 3, (y0 + y1) / 2 - 2, z1 + 2), 1.1, flat((226, 186, 96)))
        window(sc, (a + 3, b - 3), (y1 - 18, y1 - 9), z1 + 1.2, 2)


def railing(sc, points, height=9, posts=True, color=(206, 202, 186)):
    mat, part = flat(color), sc.new()
    for k in (1, .5):
        sc.line([(x, y + height * k, z) for x, y, z in points], .75, mat, part)
    for x, y, z in points if posts else ():
        sc.tube((x, y, z), (x, y + height, z), .8, mat, sides=6, part=part)


def lamp(sc, at, color):
    sc.tube((at[0], at[1] - 3, at[2]), at, 1.1, flat(IRON))
    sc.ball((at[0], at[1] + 1.4, at[2]), 2.1, glow(color))


def bitts(sc, x, y, z):
    for k in (0, 6):
        sc.tube((x + k, y, z), (x + k, y + 6, z), 1.7, flat(IRON))
        sc.tube((x + k, y + 5, z), (x + k, y + 6.6, z), 2.5, flat(STEEL))


def crate(sc, x, y, z, s, seed):
    sc.box((x, x + s), (y, y + s * .8), (z, z + s), planks((168, 116, 66), 4, 1, 60, seed), top=planks((178, 126, 74), 4, 2, 60, seed))


def coil(sc, x, y, z, color=(196, 164, 104)):
    for k in range(3):
        sc.ring((x, y + 1.4 + k * 2.2, z), (0, 1, .001), 6 - k * .6, 1.5, planks(color, 1.6, 0, 9, 20 + k))


# ── Los tres barcos ──
def trawler(people):
    sc = Scene(W, H, (143, WATER))
    hull = Hull(222, 31, 34, 24)
    hull.build(sc, (48, 112, 116), (120, 44, 40), (226, 214, 178), (176, 116, 66), (164, 116, 76))
    y = hull.deck(-50)
    cabin(sc, (-84, -28), (y, y + 45), (-19, 19), (222, 218, 196), (178, 78, 52), [(-79, -67), (-46, -33)], door=(-63, -50))
    buoy(sc, (-40, y + 14, 20.6))
    top = y + 49.5
    railing(sc, [(-86, top, 20), (-66, top, 20), (-46, top, 20), (-26, top, 20)], 8)
    sc.tube((-72, top, 2), (-72, top + 21, 2), 6.6, paint((196, 90, 56), 0, False, .7, 31))
    sc.tube((-72, top + 12, 2), (-72, top + 17, 2), 6.9, flat((232, 220, 186)))
    sc.tube((-72, top + 20, 2), (-72, top + 23, 2), 7.3, flat(IRON))
    # Mástil con pluma, luces y cabos.
    pole = flat((206, 200, 178))
    sc.tube((-42, top, 0), (-42, top + 40, 0), 1.7, pole)
    sc.tube((-50, top + 27, 0), (-34, top + 27, 0), 1, pole)
    sc.box((-49, -35), (top + 17, top + 19), (-6, 6), flat(STEEL))
    lamp(sc, (-42, top + 42, 0), (255, 236, 180))
    lamp(sc, (-28, top + 3, 21), (96, 232, 142))
    f = hull.deck(26)
    sc.tube((8, f, -8), (8, f + 62, -8), 2.3, planks((158, 104, 62), 9, 0, 40, 22))
    sc.tube((8, f + 26, -8), (66, f + 55, -4), 1.6, planks((172, 120, 70), 9, 0, 40, 23))
    rope = flat((66, 54, 52))
    for a, b in (((8, f + 61, -8), (66, f + 55, -4)), ((8, f + 61, -8), (-42, top + 38, 0)), ((8, f + 61, -8), (108, hull.top(.97) + 3, 0)), ((66, f + 55, -4), (66, f + 25, -4))):
        sc.line([a, b], .55, rope)
    sc.ball((66, f + 24, -4), 2.8, flat(IRON))
    crate(sc, 0, f, 4, 15, 24)
    crate(sc, -14, f, 8, 12, 25)
    bitts(sc, 88, hull.deck(90) + 3, 4)
    coil(sc, 78, hull.deck(80), 6)
    for name, x, z, flip in (('senala', 27, -13, False), ('obrero', 88, -4, True), ('cafe', 38, 8, False), ('habla', 68, 6, True)):
        person(sc, people, name, x, hull.deck(x), z, flip)
    tyres(sc, hull, (.12, .33, .54, .74))
    return sc.finish()


def tug(people):
    sc = Scene(W, H, (143, WATER))
    hull = Hull(206, 35, 32, 30, 9, 13)
    hull.build(sc, (150, 52, 44), (44, 46, 58), (228, 204, 150), (92, 78, 74), (134, 104, 84), 14)
    y = hull.deck(0)
    cabin(sc, (-34, 42), (y, y + 34), (-22, 22), (218, 190, 138), (96, 60, 52), [(-29, -18), (10, 21), (26, 37)], door=(-10, 4), seed=3)
    top = y + 38.5
    cabin(sc, (4, 42), (top, top + 30), (-16, 16), (232, 220, 190), (150, 52, 44), [(9, 21), (26, 38)], seed=5)
    railing(sc, [(-36, top, 24), (-22, top, 24), (-8, top, 24), (2, top, 24)], 9)
    buoy(sc, (-23, top + 5, 26))
    # Chimenea alta con emblema.
    sc.tube((-18, top, 0), (-20, top + 33, 0), 9, paint((58, 62, 76), 0, False, .7, 33), 8.4, 14)
    sc.tube((-19, top + 17, 0), (-19.4, top + 24, 0), 9.2, flat((226, 170, 74)), 9, 14)
    sc.tube((-20, top + 32, 0), (-20, top + 35, 0), 9.4, flat(IRON), sides=14)
    sc.tube((22, top + 34, 0), (22, top + 58, 0), 1.6, flat((206, 200, 178)))
    sc.box((13, 31), (top + 47, top + 49.5), (-3, 3), flat((226, 226, 214)))
    lamp(sc, (22, top + 60, 0), (255, 236, 180))
    lamp(sc, (44, top + 14, 18), (96, 232, 142))
    sc.tube((36, top + 34, 9), (36, top + 39, 9), 1.2, flat(IRON))
    sc.tube((33, top + 41, 9), (40, top + 42, 9), 3.4, flat(STEEL))
    sc.tube((40, top + 42, 9), (41, top + 42, 9), 3, glow((255, 240, 190)))
    a = hull.deck(-70)
    bitts(sc, -92, a + 2, 6)
    coil(sc, -56, a, 12, (206, 150, 84))
    rope = flat((66, 54, 52))
    sc.line([(22, top + 57, 0), (-96, hull.top(.03) + 3, 0)], .55, rope)
    sc.line([(22, top + 57, 0), (100, hull.top(.98) + 3, 0)], .55, rope)
    for name, x, z, flip in (('el', -88, -8, False), ('ellaMira', -52, -12, True), ('elMira', -68, 8, False), ('ella', 60, 2, False), ('el', 81, 0, True)):
        person(sc, people, name, x, hull.deck(x, 14), z, flip)
    # Defensa de proa trenzada.
    sc.line([hull.at(t, .97, 1, -3) for t in np.linspace(.86, 1, 6)], 4.4, planks((72, 60, 56), 3, 0, 5, 40))
    tyres(sc, hull, (.08, .24, .4, .56, .72))
    return sc.finish()


def launch(people):
    sc = Scene(W, H, (143, WATER))
    hull = Hull(226, 29, 29, 22, 5, 18)
    hull.build(sc, (52, 66, 104), (108, 46, 44), (240, 194, 92), (198, 146, 84), (172, 128, 84), 14)
    y = hull.deck(40)
    cabin(sc, (26, 64), (y, y + 41), (-17, 17), (234, 224, 198), (58, 74, 112), [(31, 43), (47, 59)], seed=8)
    lamp(sc, (62, y + 49, 0), (255, 236, 180))
    sc.tube((36, y + 45, 0), (36, y + 66, 0), 1.3, flat((206, 200, 178)))
    sc.line([(36, y + 65, 0), (104, hull.top(.96) + 3, 0)], .5, flat((66, 54, 52)))
    lamp(sc, (66, y + 24, 18), (96, 232, 142))
    # Toldo de rayas con postes; debajo viajan los testigos.
    b = hull.deck(-40)
    roof = b + 57
    for z in (-22, 22):
        for x in (-92, -56, -20, 18):
            sc.tube((x, b, z), (x, roof, z), 1.4, flat((196, 190, 170)))

    def cloth(p, n):
        band = np.mod(p[:, 0], 22) < 11
        c = np.where(band[:, None], rgb(214, 92, 58), rgb(240, 222, 182))
        return c * (.84 + .3 * grain(p[:, 0] / 9, p[:, 2] / 9 + p[:, 1] / 5, 44))[:, None]
    sag = lambda x: -2.2 * math.sin((x + 96) / 37 * math.pi) ** 2
    X = np.linspace(-97, 24, 23)
    sc.grid([[(x, roof + 6 * math.cos(k * 1.35) + sag(x), 26 * math.sin(k * 1.5)) for k in np.linspace(-1, 1, 9)] for x in X], cloth)
    sc.grid([[(x, roof - .2 - k * (5 + 2 * abs(math.sin(x * math.pi / 11))) + sag(x), 26) for k in (0, .5, 1)] for x in np.linspace(-97, 24, 60)], cloth)
    for name, x, z, flip in (('ella', -86, 2, False), ('obrero', -64, -8, False), ('elMira', -46, 6, True), ('cafe', -24, -4, False), ('ellaMira', 2, 6, True), ('senala', 84, 0, False)):
        person(sc, people, name, x, hull.deck(x, 14), z, flip)
    buoy(sc, (4, hull.top(.5) + 13, 24))
    railing(sc, [hull.at(t, 1, 1, 0, 3) for t in (.06, .2, .35, .5)], 8)
    railing(sc, [hull.at(t, 1, 1, 0, 3) for t in (.8, .87, .94, .995)], 9)
    bitts(sc, 92, hull.deck(94, 14) + 3, 3)
    tyres(sc, hull, (.17, .42, .67))
    return sc.finish()


# ── Estela: bigote de proa, borbotones a lo largo del casco y reflejo ──
def wake(boat, i, seed, stern, bow):
    out = boat.copy()
    px = out.load()
    t = i / 8 * math.tau
    base = lambda x: WATER + 7 + (x - 143) * .085                     # la eslora se acerca hacia la proa
    foam = [(255, 252, 240, 255), (214, 238, 232, 255), (140, 196, 194, 255), (62, 134, 142, 255)]
    xs = np.arange(W, dtype=float)
    for x in range(W):
        y0 = base(x)
        for y in range(max(0, round(y0)), H):                          # el casco se hunde en el agua
            px[x, y] = (0, 0, 0, 0)
        if not stern - 30 <= x <= bow + 16:
            continue
        near = max(0, 1 - max(0, bow - x) / 62) if x <= bow else max(0, 1 - (x - bow) / 16)
        tail = max(0, 1 - abs(x - stern) / 34)
        drift = x / 9 + i * 2                                          # la espuma corre hacia popa
        n = float(noise(np.array([drift % 64]), np.array([seed * 9.]), seed)[0])
        m = float(noise(np.array([x / 3.4 + i * 3.1]), np.array([seed * 5. + i * .5]), seed + 4)[0])
        crest = near ** 1.6 * 17 * (.72 + .28 * math.sin(t + x * .16)) + tail * 7 * (.6 + .5 * m) + 2 + 3.4 * n
        body = 2 + near * 8 + tail * 5 + 3 * m
        fade = min(1, (x - stern + 30) / 14)
        for y in range(round(y0 - crest), min(H, round(y0 + body))):
            u = (y - y0 + crest) / (crest + body)
            hole = float(noise(np.array([x / 2.6 + i * 2.6]), np.array([y / 2.0 + seed]), seed + 9)[0])
            if hole < .24 + .34 * u + (1 - fade) * .5 or (u < .12 and m < .45):
                continue
            tone = 0 if u < .34 and hole > .5 else 1 if u < .6 else 2 if hole > .42 else 3
            px[x, y] = foam[tone]
    # Gotas sueltas delante de la proa.
    rng = np.random.default_rng(seed * 100)
    for k in range(16):
        a, life = rng.random(3), (rng.random() + i / 8) % 1
        x, y = bow - 26 + a[0] * 40 + life * 9, base(bow) - 8 - a[1] * 20 * math.sin(life * math.pi) - 4 * a[2]
        if 0 <= x < W and 0 <= y < H and px[int(x), int(y)][3] == 0:
            px[int(x), int(y)] = foam[0 if life < .5 else 1]
    # Ondas finas a popa y a lo largo del casco.
    for k in range(5):
        y = round(WATER + 12 + k * 5 + math.sin(t + k) * .8)
        for x in range(max(0, stern - 26 + k * 7), min(W, bow - 8 - k * 14)):
            if y < H and px[x, y][3] == 0 and float(noise(np.array([x / 11 + i * .55 * (1 + k * .2)]), np.array([k * 3. + seed]), seed + 15)[0]) > .66:
                px[x, y] = foam[2 if k < 2 else 3]
    return out


def convoy():
    people = cast()
    page = Image.new('RGBA', (W * 8, H * 3))
    for row, (make, stern, bow) in enumerate(((trawler, 36, 258), (tug, 42, 250), (launch, 34, 262))):
        boat = make(people)
        for i in range(8):
            page.paste(wake(boat, i, row + 1, stern, bow), (W * i, H * row))
    save(page, 'barcos-convoy-8.webp')


# ── La compuerta: torres de sillería como las de la presa y hoja de acero roblonado ──
WALL = masonry(moss=1)


def tide(p, n):
    c = WALL(p, n)
    return blend(c, rgb(40, 70, 72) * np.ones((len(c), 1)), (34 + 5 * noise(p[:, 0] / 8, p[:, 0] * 0, 57) - p[:, 1]) * .3)


def gate():
    page = Image.new('RGBA', (600, 300))
    sc = Scene(300, 300, (150, 300), yaw=0, pitch=5)
    for x in (37, 263):
        x -= 150
        sc.box((x - 29, x + 29), (-6, 262), (-30, 8), tide, taper=1.5)
        sc.box((x - 33, x + 33), (258, 272), (-34, 13), paint((116, 112, 118), 22, False, .4, 60), taper=1)
        for y in (92, 176):
            sc.box((x - 30.5, x + 30.5), (y, y + 7), (-30, 10), paint((86, 88, 102), 14, True, .8, 61))
        window(sc, (x - 9, x + 9), (196, 222), 8.6, 2)
        sc.box((x - 14, x + 14), (223, 227), (7, 15), paint((98, 78, 70), 0, False, .7, 62))
        sc.tube((x, 270, -8), (x, 285, -8), 4, flat(IRON))
        sc.ring((x, 287, -8), (0, 1, .001), 5, 1.2, flat(STEEL))
        sc.ball((x, 291, -8), 5, glow((222, 65, 65)))
        inner = 1 if x < 0 else -1
        sc.box((x + inner * 29 - 4, x + inner * 29 + 4), (0, 262), (4, 14), paint((92, 96, 112), 0, True, .8, 63))
        part = sc.new()
        for y in range(40, 200, 12):
            sc.tube((x - inner * 20, y, 11), (x - inner * 8, y, 11), 1.1, flat((158, 150, 136)), part=part, sides=6)
        for k in (20, 8):
            sc.tube((x - inner * k, 34, 11), (x - inner * k, 200, 11), 1.1, flat((158, 150, 136)), part=part, sides=6)
    sc.box((-98, 98), (238, 268), (-24, 12), paint((96, 100, 118), 28, True, .7, 64))
    sc.box((-86, 86), (241, 256), (11, 14), stripes((236, 172, 58), (46, 42, 50), 11))
    railing(sc, [(x, 268, 8) for x in range(-84, 90, 24)], 12)
    for x in (-52, 52):
        sc.tube((x - 13, 276, -6), (x + 13, 276, -6), 9, paint((140, 74, 52), 7, False, .5, 65), sides=16)
    page.paste(sc.finish(), (0, 0))
    leaf = Scene(300, 300, (150, 300), yaw=0, pitch=5)
    leaf.box((-82, 82), (8, 234), (-8, 0), paint((150, 74, 52), 27, True, .95, 70))
    beam = paint((116, 62, 52), 20, True, .8, 71)
    for y in (30, 78, 126, 174, 222):
        leaf.box((-82, 82), (y, y + 8), (0, 7), beam)
    for x in (-82, -30, 22, 74):
        leaf.box((x, x + 8), (8, 234), (0, 9), beam)
    for a, b in ((-74, -30), (30, 74)):
        for y in (38, 134):
            for s, t in ((y, y + 84), (y + 84, y)):
                leaf.line([(a, s, 4), (b, t, 4)], 2.6, paint((136, 72, 54), 9, False, .7, 72))
    leaf.ring((0, 152, 8), (0, 0, 1), 15, 3.2, flat((204, 164, 92), 6, .4))
    leaf.tube((-15, 152, 8), (15, 152, 8), 1.8, flat((204, 164, 92)))
    leaf.tube((0, 137, 8), (0, 167, 8), 1.8, flat((204, 164, 92)))
    leaf.box((-82, 82), (6, 22), (1, 11), stripes((236, 172, 58), (46, 42, 50), 11))
    page.paste(leaf.finish(), (300, 0))
    save(page, 'compuerta-delta-3.webp')


# ── El mando de las compuertas ──
def console():
    page = Image.new('RGBA', (84 * 8, 60))
    for i in range(8):
        sc = Scene(84, 60, (41, 58), yaw=20, pitch=16)
        body = paint((104, 116, 126), 13, True, .7, 80)
        sc.box((-29, 25), (0, 5), (-13, 13), stripes((236, 172, 58), (46, 42, 50), 6))
        sc.box((-26, 22), (5, 20), (-11, 11), body)
        # Pupitre inclinado con relojes, pilotos y pantalla.
        panel = paint((70, 80, 96), 0, False, .4, 81)
        part = sc.new()
        sc.quad((-26, 20, 11), (22, 20, 11), (22, 31, -5), (-26, 31, -5), panel, part)
        sc.quad((22, 20, 11), (22, 20, -11), (22, 31, -11), (22, 31, -5), body, part)
        sc.quad((-26, 31, -5), (22, 31, -5), (22, 31, -11), (-26, 31, -11), body, part)
        n = np.array([0, 16, 11]) / math.hypot(16, 11)
        on = lambda x, k: np.array([x, 20 + 11 * k, 11 - 16 * k]) + n * .8
        for x in (-20, -10):
            sc.ring(on(x, .6), n, 3.4, .8, flat((206, 176, 108)))
            sc.tube(on(x, .6) - n, on(x, .6), 3.2, glow((226, 222, 196)), sides=12)
            sc.line([on(x, .6) + n * .6, on(x + (2.4 if i > 3 else -2.4), .82) + n * .6], .5, flat((40, 34, 40)))
        for k in range(4):
            lit = (92, 224, 136) if i > k * 2 else (232, 78, 62)
            sc.ball(on(-21 + k * 5, .2), 1.4, glow(lit))
        sc.quad(on(8, .18), on(19, .18), on(19, .82), on(8, .82), glow((78, 206, 196) if i > 4 else (232, 150, 66)))
        a = math.radians(-46 + 92 * i / 7)
        base = on(1, .5)
        sc.box((base[0] - 4, base[0] + 4), (base[1] - 2, base[1] + 2.5), (base[2] - 4, base[2] + 4), flat(IRON))
        tip = base + np.array([math.sin(a) * 21, math.cos(a) * 21 + 2, 0])
        sc.tube(base, tip, 1.5, flat((206, 206, 200)))
        sc.ball(tip, 3.7, flat((214, 62, 48), 9, .3))
        page.paste(sc.finish(), (84 * i, 0))
    save(page, 'mando-compuertas-v2-8.webp')


if __name__ == '__main__':
    jobs = {'convoy': convoy, 'compuerta': gate, 'mando': console}
    for job in sys.argv[1:] or jobs:
        jobs[job]()
