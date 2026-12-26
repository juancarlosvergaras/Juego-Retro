"""Escenarios de la segunda mitad de la misión 05, modelados con luz de fondo marino.

    python assets/sprites/build-abismo-escenarios.py [carpeta de vistas previas]

  assets/worlds/mission-05/naufragio.webp   carguero partido en dos, 1500×640
  assets/worlds/mission-05/chimeneas.webp   cuatro chimeneas volcánicas, celdas de 260×440
  assets/worlds/mission-05/estacion.webp    estación submarina del Consorcio, 1560×560
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import Scene, flat, glow, grain, noise, blend, rgb, stripes  # noqa: E402

OUT = Path(__file__).parent.parent / 'worlds' / 'mission-05'
SEA = dict(sun=(-.28, .86, .42), warm=(.62, 1.06, 1.12), cool=(.22, .4, .56), rim=(.35, .95, 1.0))
CORAL = [rgb(196, 84, 78), rgb(150, 82, 168), rgb(206, 150, 74), rgb(92, 150, 86), rgb(70, 120, 168)]


class Deep(Scene):
    """Escena con un giro en el plano de la imagen: cada mitad del barco descansa a su manera."""
    turn, pivot, shift = 0.0, (0.0, 0.0), (0.0, 0.0)

    def pose(self, turn=0, pivot=(0, 0), shift=(0, 0)):
        self.turn, self.pivot, self.shift = math.radians(turn), pivot, shift

    def _spin(self, v, move):
        v = np.asarray(v, float)
        c, s = math.cos(self.turn), math.sin(self.turn)
        x, y = v[:, 0] - (self.pivot[0] if move else 0), v[:, 1] - (self.pivot[1] if move else 0)
        out = np.column_stack([x * c - y * s, x * s + y * c, v[:, 2]])
        if move:
            out[:, 0] += self.pivot[0] + self.shift[0]
            out[:, 1] += self.pivot[1] + self.shift[1]
        return out

    def project(self, p):
        return super().project(self._spin(p, True))

    def shade(self, base, p, n):
        # Lo que pasa de 300 tiene luz propia: ventanas, lava y faros conservan su color bajo el agua.
        own = base.max(axis=1) > 300
        return np.where(own[:, None], np.minimum(base, 255), super().shade(base, p, self._spin(n, False)))


def moss(c, p, n, seed, amount=1.0):
    """Verdín y limo sobre lo que mira hacia arriba."""
    k = np.clip(n[:, 1], 0, 1) * 1.5 + grain(p[:, 0] / 11, p[:, 1] / 9 + p[:, 2] / 13, seed) - 1.12
    return blend(c, rgb(66, 122, 92) * (.7 + .6 * noise(p[:, 0] / 3, p[:, 2] / 3, seed + 4))[:, None], k * 3.4 * amount)


def hull_skin(p, n):
    x, y = p[:, 0], p[:, 1]
    upper, lower = rgb(96, 104, 112), rgb(128, 58, 48)
    c = np.where((y > -14)[:, None], upper, lower) * (.72 + .5 * grain(x / 15, y / 8, 3))[:, None]
    c = np.where((np.abs(y + 14) < 2)[:, None], rgb(150, 150, 140), c)
    at, up = np.mod(x + 200, 38), np.mod(y + 200, 24)
    c = np.where(((at < 1.5) | (up < 1.3))[:, None], c * .5, c)
    c = np.where(((np.abs(at - 4) < 1) & (np.mod(y, 6) < 2))[:, None], c * 1.45, c)
    drip = noise(x / 3, y / 46, 7) * .8 + noise(x / 9, y / 26, 9) * .45
    c = blend(c, rgb(136, 72, 36) * (.7 + .6 * grain(x / 4, y / 4, 11))[:, None], (drip - .66) * 5)
    # Ojos de buey: casi todos muertos, alguno con algas que brillan.
    cx = np.round(x / 46) * 46
    d = np.hypot(x - cx, y - 26)
    alive = np.mod(np.round(x / 46) * 7 + 3, 5) < 1.5
    c = np.where((d < 7.6)[:, None], rgb(150, 142, 120), c)
    c = np.where((d < 5.2)[:, None], np.where(alive[:, None], rgb(150, 310, 270), rgb(8, 16, 24)), c)
    # Boquetes: el agua entró por aquí.
    for hx, hy, r in ((-250, -20, 34), (-96, 8, 20), (330, -26, 40), (470, 14, 18)):
        rag = r * (.8 + .5 * noise(np.arctan2(y - hy, x - hx) * 2.4, x * 0 + r, 21))
        dist = np.hypot(x - hx, (y - hy) * 1.25)
        c = np.where((dist < rag + 3.5)[:, None], c * .42, c)
        c = np.where((dist < rag)[:, None], rgb(6, 12, 20) + 10 * (np.mod(y, 17) < 2)[:, None], c)
    return moss(c, p, n, 31, .9)


def deck_skin(p, n):
    x, z = p[:, 0], p[:, 2]
    c = rgb(112, 96, 74) * (.6 + .6 * noise(x / 24, z / 3, 5))[:, None]
    c = np.where((np.mod(z, 9) < 1.2)[:, None], c * .45, c)
    return moss(c, p, n, 41, .8)


def metal(base, seed, window=None):
    base = np.array(base, float)

    def mat(p, n):
        side = np.abs(n[:, 0]) > .7
        u, v = np.where(side, p[:, 2], p[:, 0]), p[:, 1]
        c = base * (.74 + .46 * grain(u / 9, v / 9, seed))[:, None]
        c = np.where((np.mod(u + 100, 27) < 1.2)[:, None], c * .55, c)
        drip = noise(u / 2.6, v / 30, seed + 3)
        c = blend(c, rgb(132, 70, 36) * np.ones((len(u), 1)), (drip - .66) * 5)
        if window:
            y0, high, step, wide, light = window
            a = np.mod(u + 1000, step)
            box = (v > y0) & (v < y0 + high) & (a > (step - wide) / 2) & (a < (step + wide) / 2) & (np.abs(n[:, 1]) < .5)
            edge = (v > y0 - 1.6) & (v < y0 + high + 1.6) & (a > (step - wide) / 2 - 1.6) & (a < (step + wide) / 2 + 1.6) & (np.abs(n[:, 1]) < .5)
            on = np.mod(np.floor((u + 1000) / step) * 3 + seed, 4) < (3 if light else .5)
            c = np.where(edge[:, None], c * .5, c)
            lamp = np.array(light if light else (110, 240, 214), float)
            c = np.where(box[:, None], np.where(on[:, None], np.maximum(lamp * 1.25, 301 * (lamp == lamp.max())), rgb(10, 18, 26)), c)
        return moss(c, p, n, seed + 8, .75 if not window or not window[4] else .25)
    return mat


def corals(sc, spots, seed):
    rnd = np.random.default_rng(seed)
    for x, y, z in spots:
        tone = CORAL[int(rnd.integers(len(CORAL)))]
        for _ in range(int(rnd.integers(3, 6))):
            a, l = rnd.uniform(-1.1, 1.1), rnd.uniform(9, 22)
            tip = (x + math.sin(a) * l, y + math.cos(a) * l, z + rnd.uniform(-5, 5))
            sc.tube((x, y, z), tip, 2.6, flat(tone * rnd.uniform(.8, 1.15), 4), r2=1.6, sides=6)
            sc.ball(tip, rnd.uniform(2.4, 4.2), flat(tone * 1.2, 6))


def half(sc, stations, broken, seed):
    """Medio casco: secciones en U con cubierta, y el borde roto en dientes."""
    rows, rim = [], []
    rnd = np.random.default_rng(seed)
    teeth = rnd.uniform(-34, 34, 15)
    for i, (x, deck, keel, wide) in enumerate(stations):
        row = []
        for k in range(15):
            a = math.pi * k / 14
            z, y = wide * math.copysign(abs(math.cos(a)) ** .55, math.cos(a)), deck - (deck - keel) * abs(math.sin(a)) ** .7
            row.append((x + (teeth[k] if i == broken else 0), y, z))
        rows.append(row)
    sc.grid(rows, hull_skin)
    order = stations if stations[0][0] < stations[-1][0] else stations[::-1]
    for (x0, d0, _, w0), (x1, d1, _, w1) in zip(order, order[1:]):
        sc.quad((x0, d0 - 3, w0), (x1, d1 - 3, w1), (x1, d1 - 3, -w1), (x0, d0 - 3, -w0), deck_skin, None, [(0, 1, 0)] * 4)
    x, deck, keel, wide = stations[broken]
    inward = 1 if stations[1][0] > x else -1
    black = flat(rgb(16, 22, 30), 3)
    sc.quad((x + inward * 40, deck - 4, wide * .9), (x + inward * 40, deck - 4, -wide * .9), (x + inward * 40, keel + 14, -wide * .5), (x + inward * 40, keel + 14, wide * .5), black)
    for k, y in enumerate(np.linspace(keel + 30, deck - 22, 3)):
        sc.box((min(x, x + inward * 44), max(x, x + inward * 44) + 6 * (k % 2)), (y, y + 4), (-wide * .8, wide * .86), metal((92, 84, 80), 60 + k))
    for z in (-wide * .4, wide * .1, wide * .6):
        sc.line([(x + inward * 30, deck, z), (x - inward * 10, deck - 30, z + 4), (x - inward * 26, deck - 66, z)], 1.6, flat(rgb(70, 62, 58)))
    # Borda.
    pts = [(s[0], s[1] + 13, s[3] - 2) for s in order]
    sc.line(pts, 1.3, flat(rgb(126, 132, 130)))
    for a, b in zip(pts, pts[1:]):
        for u in np.linspace(0, .8, 5):
            q = np.array(a) * (1 - u) + np.array(b) * u
            sc.line([q, q - np.array((0, 14, 0))], 1, flat(rgb(110, 116, 116)))


def wreck():
    sc = Deep(1500, 640, (750, 400), yaw=17, pitch=11, **SEA)
    # Popa, con el puente y las chimeneas, asentada hacia la derecha.
    sc.pose(-7, (250, -60), (70, -40))
    half(sc, [(120, 62, -66, 74), (240, 62, -70, 78), (380, 64, -70, 78), (500, 70, -62, 72), (590, 80, -30, 56), (640, 88, 20, 34)], 0, 3)
    for z in (-26, 26):
        sc.ring((626, -34, z), (1, .15, 0), 17, 5, metal((120, 96, 60), 9), steps=14)
    sc.box((604, 640), (-60, 16), (-5, 5), metal((110, 70, 56), 12))
    sc.box((250, 470), (62, 104), (-56, 56), metal((134, 142, 142), 14, (74, 14, 26, 15, None)))
    sc.box((272, 440), (104, 140), (-46, 46), metal((146, 152, 148), 15, (114, 14, 24, 14, None)))
    sc.box((286, 372), (140, 172), (-50, 50), metal((150, 156, 152), 16, (150, 13, 18, 13, None)), taper=3)
    sc.box((280, 380), (172, 177), (-56, 56), metal((104, 110, 112), 17))
    sc.tube((412, 138, 0), (430, 226, 0), 24, metal((140, 62, 50), 18), sides=16)
    sc.tube((424, 196, 0), (427, 212, 0), 25, flat(rgb(176, 170, 150)), sides=16)
    sc.tube((430, 224, 0), (431, 228, 0), 21, flat(rgb(12, 14, 18)), sides=16)
    sc.line([(330, 176, 0), (322, 290, 0)], 3.2, metal((116, 118, 116), 19))
    sc.line([(300, 252, -22), (346, 258, 22)], 2, metal((116, 118, 116), 20))
    sc.line([(322, 288, 0), (520, 84, 30)], .9, flat(rgb(70, 78, 80)))
    sc.line([(322, 288, 0), (160, 70, 30)], .9, flat(rgb(70, 78, 80)))
    for x in (500, 540):
        sc.box((x - 14, x + 14), (72, 92), (-24, 24), metal((120, 84, 58), 23))
    corals(sc, [(150, 60, 60), (210, 62, 66), (262, 104, 50), (470, 66, 60), (560, 78, 48), (384, 140, 40), (300, 177, 44)], 5)
    # Proa, caída hacia el otro lado y con la quilla medio enterrada.
    sc.pose(11, (-260, -60), (-90, -34))
    half(sc, [(60, 62, -66, 74), (-70, 62, -70, 78), (-210, 64, -70, 76), (-350, 72, -64, 62), (-450, 84, -48, 38), (-520, 98, -20, 14), (-548, 106, 10, 3)], 0, 8)
    sc.box((-250, -120), (62, 74), (-44, 44), metal((116, 92, 70), 24))
    sc.box((-60, 20), (62, 80), (-42, 42), metal((104, 100, 92), 25))
    for x, lean in ((-170, 46), (-20, -34)):
        sc.line([(x, 70, 0), (x - 6, 214, 0)], 4, metal((122, 118, 108), 26))
        sc.line([(x, 96, 0), (x + lean * 2, 190, 24)], 2.6, metal((140, 118, 70), 27))
        sc.line([(x - 6, 212, 0), (x + lean * 2, 190, 24), (x + lean * 2, 128, 24)], .9, flat(rgb(70, 78, 80)))
    sc.box((-440, -404), (76, 92), (-16, 16), metal((112, 96, 80), 28))
    sc.line([(-430, 90, 20), (-470, 60, 44), (-492, -20, 52), (-486, -86, 60)], 3, metal((96, 90, 84), 29))
    sc.ring((-486, -96, 60), (0, .2, 1), 9, 3, metal((96, 90, 84), 30), steps=12)
    corals(sc, [(-30, 80, 40), (-110, 62, 62), (-230, 74, 40), (-300, 68, 54), (-390, 78, 40), (-470, 92, 22), (30, 58, 60)], 9)
    sc.pose()
    return sc.finish(190, ink=(5, 14, 26))


def chimney(k):
    sc = Deep(260, 440, (130, 424), yaw=0, pitch=9, **{**SEA, 'rim': (1.0, .5, .22)})
    rnd = np.random.default_rng(20 + k)

    def lava(p, n):
        a = np.arctan2(p[:, 2], p[:, 0] - 0)
        u, v = a * 26, p[:, 1]
        c = rgb(62, 66, 84) * (.5 + .85 * grain(u / 9, v / 13, 40 + k))[:, None]
        c = np.where((grain(u / 5, v / 5, 47 + k) > .74)[:, None], c * 1.5, c)
        crack = np.abs(noise(u / 11 + noise(u / 5, v / 8, 43 + k) * 1.1, v / 21 + noise(u / 9, v / 12, 45 + k), 44 + k) - .5) + .05 * noise(u / 2.4, v / 2.4, 46 + k)
        hot = np.clip((.047 - crack) * 60, 0, 1) * np.clip(1.5 - v / 330, .35, 1)
        c = blend(c, rgb(214, 70, 22), hot * 1.4)
        return np.where((hot > .7)[:, None], rgb(310, 168 + 0 * k, 70), c)
    stacks = [[(0, 0, 372, 50)], [(-34, 0, 300, 42), (42, 10, 214, 34)], [(10, 0, 404, 40), (-54, 14, 170, 30)], [(-48, 0, 226, 38), (8, -10, 330, 44), (62, 18, 150, 28)]][k]
    for cx, cz, top, foot in stacks:
        rows = []
        for i in range(17):
            v = i / 16
            y = top * v
            r = foot * (1.5 - v * .94) ** 1.1 * (.62 if v > .9 else 1 if v > .84 else .84)
            sway = math.sin(v * 3 + k) * 9
            row = []
            for j in range(17):
                a = j * math.tau / 16
                bump = 1 + .26 * float(noise(np.array([math.cos(a) * 2.1 + 9 + cx]), np.array([math.sin(a) * 2.1 + v * 7 + 4]), 50 + k)[0]) - .13
                row.append((cx + sway + r * bump * math.cos(a), y, cz + r * bump * math.sin(a)))
            rows.append(row)
        sc.grid(rows, lava)
        r = foot * .37
        sx = cx + math.sin(3 + k) * 9
        sc.ring((sx, top, cz), (0, 1, .02), r, 3.4, lava, steps=16)
        sc.tube((sx, top - 4, cz), (sx, top + 1, cz), r, glow(rgb(255, 188, 84)), sides=14)
    for _ in range(7):
        x, y = rnd.uniform(-90, 90), rnd.uniform(8, 20)
        sc.tube((x, y, 54), (x + rnd.uniform(-6, 6), y + rnd.uniform(16, 34), 54), 4, flat(rgb(214, 176, 120)), r2=5, sides=8)
        sc.ball((x, y + 30, 54), 4.4, flat(rgb(206, 60, 48)))
    return sc.finish(110, ink=(8, 10, 22))


def station():
    sc = Deep(1560, 560, (780, 470), yaw=12, pitch=9, **SEA)
    white, steel, dark = (150, 164, 170), (104, 116, 126), (62, 72, 84)
    amber, cyan = (255, 206, 120), (120, 236, 255)

    def legs(x0, x1, y, zs=(-40, 46)):
        for x in (x0, x1):
            for z in zs:
                sc.tube((x, y, z), (x, 0, z), 7, metal(steel, 3), sides=10)
                sc.tube((x, 6, z), (x, 0, z), 14, metal(dark, 4), sides=10)
        for z in zs:
            sc.line([(x0, 6, z), (x1, y - 6, z)], 3, metal(dark, 5))
            sc.line([(x0, y - 6, z), (x1, 6, z)], 3, metal(dark, 5))

    def dome(x, y, r, light):
        def glass(p, n):
            a, v = np.arctan2(p[:, 2], p[:, 0] - x), (p[:, 1] - y) / r
            c = np.array(light, float) * (.5 + .75 * noise(a * 5, v * 6, 8))[:, None] * (1.25 - .7 * v)[:, None]
            rib = (np.abs(np.mod(a, math.pi / 7) - math.pi / 14) > math.pi / 14 - .035) | (np.abs(np.mod(v, .33) - .02) < .025)
            # Siluetas de máquinas y gente trabajando dentro.
            shape = (v < .2 + .22 * noise(a * 7, v * 0 + 2, 9)) & (np.mod(a * 9, 1.7) < 1)
            c = np.where(shape[:, None], c * .3, c)
            return np.where(rib[:, None], rgb(70, 84, 96), c * 1.15)
        rows = [[(x + r * math.cos(b) * math.sin(a), y + r * math.cos(a), r * math.sin(b) * math.sin(a)) for b in np.linspace(0, math.tau, 29)] for a in np.linspace(.02, math.pi / 2, 11)]
        sc.grid(rows, glass)
        sc.tube((x, y - 20, 0), (x, y, 0), r + 8, metal(white, 12, (y - 15, 8, 20, 12, light)), sides=28)
        sc.tube((x, y - 26, 0), (x, y - 20, 0), r + 13, stripes(rgb(206, 158, 44), rgb(34, 36, 42), 10), sides=28)
        sc.tube((x, y + r - 2, 0), (x, y + r + 16, 0), 9, metal(steel, 13), sides=12)
        sc.ball((x, y + r + 19, 0), 5, glow(rgb(255, 84, 66)))

    def tube(x0, x1, y, r=26):
        sc.tube((x0, y, 0), (x1, y, 0), r, metal(white, 21, (y - 4, 12, 34, 20, amber)), sides=18)
        for x in np.arange(x0 + 20, x1, 58):
            sc.tube((x, y, 0), (x + 7, y, 0), r + 4, metal(steel, 22), sides=18)
    # De izquierda a derecha: invernadero, torre de mando, laboratorio grande, muelle.
    legs(-640, -500, 74)
    dome(-570, 112, 92, (120, 232, 150))
    tube(-476, -300, 104)
    legs(-296, -196, 84)
    sc.box((-312, -180), (70, 262), (-58, 58), metal(white, 31, (92, 15, 30, 17, amber)), taper=4)
    sc.box((-320, -172), (176, 184), (-66, 66), metal(steel, 32))
    sc.box((-326, -166), (262, 306), (-66, 66), metal(steel, 33, (274, 20, 22, 18, cyan)), taper=8)
    sc.box((-300, -192), (306, 318), (-44, 44), metal(dark, 34))
    sc.line([(-246, 316, 0), (-246, 420, 0)], 4, metal(steel, 35))
    sc.line([(-270, 384, 0), (-222, 384, 0)], 2.4, metal(steel, 36))
    sc.ball((-246, 424, 0), 5, glow(rgb(255, 84, 66)))
    tube(-172, 4, 118)
    legs(20, 230, 84)
    dome(126, 128, 142, cyan)
    tube(280, 452, 116)
    legs(470, 700, 118)
    sc.box((440, 724), (104, 126), (-70, 74), metal(steel, 41))
    sc.box((440, 724), (126, 131), (-72, 78), stripes(rgb(206, 158, 44), rgb(34, 36, 42), 12))
    sc.box((470, 566), (131, 206), (-52, 40), metal(white, 42, (156, 18, 28, 18, amber)), taper=3)
    sc.box((462, 574), (206, 213), (-58, 48), metal(dark, 43))
    # Grúa del muelle con una caja de lote colgando.
    sc.box((622, 646), (131, 300), (-12, 12), metal((176, 138, 52), 44))
    sc.box((560, 750), (300, 316), (-9, 9), metal((176, 138, 52), 45))
    sc.line([(634, 344, 0), (560, 316, 0)], 2, flat(rgb(60, 66, 70)))
    sc.line([(634, 344, 0), (748, 316, 0)], 2, flat(rgb(60, 66, 70)))
    sc.box((628, 640), (316, 346), (-5, 5), metal((176, 138, 52), 46))
    sc.line([(718, 300, 0), (718, 236, 0)], 1.4, flat(rgb(60, 66, 70)))
    sc.box((692, 744), (190, 236), (-24, 24), metal((88, 96, 78), 47))
    # Focos.
    for x, y in ((-330, 250), (-160, 250), (452, 200), (580, 200), (700, 128), (10, 96)):
        sc.box((x - 9, x + 9), (y - 6, y + 6), (60, 72), metal(dark, 51))
        sc.box((x - 7, x + 7), (y - 4, y + 4), (72, 73), glow(rgb(255, 250, 214)))
    return sc.finish(200, ink=(5, 14, 26))


def job(k):
    return wreck() if k == 'w' else station() if k == 's' else chimney(k)


def main():
    with Pool() as pool:
        ship, base, *vents = pool.map(job, ['w', 's', 0, 1, 2, 3], chunksize=1)
    page = Image.new('RGBA', (1040, 440))
    for i, cell in enumerate(vents):
        page.alpha_composite(cell, (i * 260, 0))
    for name, art in (('naufragio', ship), ('estacion', base), ('chimeneas', page)):
        art.save(OUT / (name + '.webp'), 'WEBP', lossless=True, quality=100, method=6)
        if len(sys.argv) > 1:
            back = Image.new('RGBA', art.size, (10, 66, 104, 255))
            back.alpha_composite(art)
            back.convert('RGB').save(Path(sys.argv[1]) / ('n-' + name + '.png'))


if __name__ == '__main__':
    main()
