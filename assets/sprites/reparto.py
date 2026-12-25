"""El reparto de Puerto Cobalto, armado con las viñetas de los enemigos de las misiones.

El cuerpo de cada uno es su dibujo original de tres cuartos; la cabeza se cambia por la suya de frente
(`rostros.py`) para que mire a la cámara, y el arma se acorta hacia quien la ve. Golpes, caídas y cuerpos en
el suelo son las viñetas originales, repartidas en muchos cuadros con giros y arcos rígidos: nunca se
deforman ni se mezclan dos dibujos.
"""
import math
from functools import lru_cache
import cv2
import numpy as np
import rostros as H
from marioneta import *  # noqa: F401,F403
from marioneta import sheet, Art, Rig, cut, mask, move, over, warp, sm, lerp, smooth, N, X, Y, CX, BASE, TAU, K

SOL, EMB, NY, ESC, ALI = 'soldado-enemigo-v1.png', 'enemigos-embestida-v1.png', 'nueva-york-policias-soldados-v1.png', 'enemigos-estilo-soldado-v2.png', 'aliens-tripulacion-v1.png'
ROB, ZRE, ZEX, ELE, EEX = 'robot-combate-v1.png', 'zombi-soldado-reposo-v1.png', 'zombi-soldado-extra-v1.png', 'zombi-electrico-v1.png', 'zombi-electrico-extra-v1.png'
WOR, CIV, BACK, MECHA = 'trabajadores-descanso-huida-v3.png', 'civiles-huyendo-v2.png', 'soldado-escalada-v2.png', 'mecha-aereo-v1.png'


# ── Color ──
def hsv(a):
    c = np.where(a[..., 3:] > 1, a[..., :3] * 255 / np.maximum(a[..., 3:], 1), 0).clip(0, 255).astype(np.uint8)
    h = cv2.cvtColor(c, cv2.COLOR_RGB2HSV)
    return h[..., 0].astype(int), h[..., 1].astype(int), h[..., 2].astype(int)


def dye(a, where, color, ref):
    """Tiñe una zona conservando sus luces, su textura y su contorno."""
    lum = a[..., :3] @ np.float32([.3, .59, .11])
    out = a.copy()
    out[..., :3] = np.where(where[..., None], np.minimum(lum[..., None] / ref * np.float32(color), a[..., 3:]), a[..., :3])
    return out


def cloth(a):
    """Todo lo que no es piel, pañuelo rojo ni tinta."""
    h, s, v = hsv(a)
    red, skin = ((h < 6) | (h > 172)) & (s > 130), (h >= 6) & (h <= 17) & (s > 95) & (v > 120)
    return ~red & ~skin & (a[..., 3] > 0)


tan = lambda a: dye(a, cloth(a), (146, 118, 82), 150)
dusk = lambda a: dye(a, cloth(a), (84, 82, 78), 130)


# ── Viñetas con la cabeza de frente ──
def tidy(a, least=.06):
    """Quita las astillas que deja un recorte: solo quedan las piezas grandes."""
    n, l, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 60).astype(np.uint8))
    small = [i for i in range(1, n) if st[i, 4] < least * st[1:, 4].max()]
    return a * (~np.isin(l, small))[..., None] if small else a


class Shot:
    """Una viñeta en el lienzo. `chin`: barbilla en coordenadas de la viñeta; `size`: escala de la cabeza."""

    def __init__(self, name, box, tall, cx=None, head=None, chin=None, size=1., paint=None, gun=None, erase=(), flip=False, base=BASE, front=(), only=True, foot=None, tilt=0.):
        self.k = tall
        self.art = Art(cut(name, box, only), tall, box[2] / 2 if cx is None else cx, foot, flip, base)
        if paint:
            self.art.a = paint(self.art.a)
        self.skull = None
        self.tip = None
        if head is not None:
            x, y = chin
            w = 47 * size
            gone = mask([[self.art(*q) for q in p] for p in [[(x - w, y - 110 * size), (x + w, y - 110 * size), (x + w, y - 24 * size), (x + 15 * size, y), (x - 15 * size, y), (x - w, y - 24 * size)], *erase]])
            self.chest = tidy(self.art.a * (~gone)[..., None])
            top = mask([[self.art(*q) for q in p] for p in front]) if front else None
            self.top = None if top is None else self.art.a * top[..., None]
            c = self.art(x, y)
            q, r = size * tall * math.cos(tilt), size * tall * math.sin(tilt)
            m = np.float32([[q, -r, c[0] - 80 * q + 130 * r], [r, q, c[1] - 80 * r - 130 * q]])
            self.skull = np.clip(cv2.warpAffine(head, m, (N, N), flags=cv2.INTER_LINEAR), 0, 255)
            self.neck = (c[0], c[1] - 4)
            self.art.a = self.chest
        if gun:
            # El arma se acorta a partir de `x` y baja hacia la cámara; `tip` es la boca en la viñeta.
            x, k, drop, tip, low = gun
            x0, y0 = self.art(x, low)
            d = np.maximum(0, X - x0)
            arms = self.art.a * (Y < y0)[..., None]
            legs = self.art.a * (Y >= y0)[..., None]
            self.art.a = over(legs, warp(arms, np.where(X > x0, x0 + d / k, X), Y - d * drop))
            t = self.art(*tip)
            e = max(0, t[0] - x0) * k
            self.tip = (min(t[0], x0) + e if t[0] > x0 else t[0], t[1] + e * drop)

    def turn(self, dx=0, dy=0, angle=0):
        """La cabeza, aparte del tronco: retrasa un poco cada movimiento."""
        return None if self.skull is None else move(self.skull, dx, dy, angle, self.neck)

    def whole(self, dx=0, dy=0, angle=0, base=None):
        return over(self.art.a if base is None else base, self.turn(dx, dy, angle), self.top if self.skull is not None else None)


def muzzle(a, x, y, r=7.5):
    """El cañón visto de frente: un aro de metal con el hueco negro."""
    d = np.hypot(X - x, Y - y)
    for q, c in ((r, (10, 9, 12)), (r - 2.4, (92, 92, 100)), (r - 4.4, (6, 5, 8))):
        m = np.clip(q - d + .5, 0, 1)[..., None]
        a = np.dstack([a[..., :3] * (1 - m) + np.float32(c) * m, np.maximum(a[..., 3:], m * 255)])
    return a


# ── Movimiento rígido entre viñetas ──
def centre(a):
    m = cv2.moments(a[..., 3])
    return m['m10'] / m['m00'], m['m01'] / m['m00']


def land(a, x=None):
    """Apoya la viñeta en el suelo y la centra."""
    ys, xs = np.where(a[..., 3] > 120)
    return move(a, 0 if x is None else x - (xs.min() + xs.max()) / 2, BASE - ys.max())


def chain(keys, times, n, spins=None, hop=0, bounce=9):
    """Encadena viñetas: cada una se acerca al sitio y al giro de la siguiente y se cambia a mitad de camino."""
    c = [centre(a) for a in keys]
    spins = spins or [0] * (len(keys) - 1)
    out = []
    for f in range(n):
        t = f / (n - 1)
        i = max(0, min(len(keys) - 2, int(np.searchsorted(times, t, 'right')) - 1))
        u = min(1, max(0, (t - times[i]) / (times[i + 1] - times[i])))
        v = sm(u) if i < len(keys) - 2 else 1 - (1 - u) ** 2
        p = (lerp(c[i][0], c[i + 1][0], v), lerp(c[i][1], c[i + 1][1], v) - hop * math.sin(math.pi * v))
        j = i if v < .5 else i + 1
        a = spins[i] * (v if j == i else v - 1)
        last = times[-1]
        dy = -bounce * abs(math.sin(min(1, (t - last) / max(.01, 1 - last)) * TAU)) * max(0, 1 - (t - last) / max(.01, 1 - last)) if t > last else 0
        out.append(move(keys[j], p[0] - c[j][0], p[1] - c[j][1] + dy, a, c[j]))
    return out


def still(a, n):
    return [a] * n


def loop(n):
    return [i / n for i in range(n)]


def line(n):
    return [i / (n - 1) for i in range(n)]


# ── Un tirador ──
class Gunner:
    """Camina, apunta, dispara y se levanta con el mismo cuerpo; cae con sus viñetas."""

    def __init__(self, shot, rig, hit, back, side, span=62, wave=None, ring=True, aim=None):
        self.s, self.rig, self.aimed = shot, rig, aim or shot
        self.hit_, self.back_, self.side_, self.span, self.wave, self.ring = hit, back, side, span, wave, ring

    def upper(self, t=0, dx=0, dy=0, tilt=0, kick=0):
        base = self.rig.torso if self.wave is None else self.wave(self.rig.torso, t)
        if self.ring and self.s.tip:
            base = muzzle(base, *self.s.tip)
        return self.s.whole(dx, dy, tilt, base)

    def advance(self):
        return [self.rig.gait(t, span=self.span, lift=20, support=.55, lean=.03, bob=7, sway=.028, upper=self.upper(TAU * t, 1.5 * math.sin(TAU * t), 2.2 * math.sin(2 * TAU * t + .7), .035 * math.sin(TAU * t))) for t in loop(20)]

    def aim(self):
        return [self.rig.pose(upper=self.upper(TAU * t, .8 * math.sin(TAU * t), 1.5 * math.sin(TAU * t + .8)), dy=1.4 * math.sin(TAU * t), rest=1, lean=.012 * math.sin(TAU * t)) for t in loop(16)]

    def fire(self):
        return [self.rig.pose(upper=self.upper(0, -3 * k, -2 * k, -.05 * k), dx=-9 * k, dy=3 * k, rest=1, lean=-.075 * k) for k in (math.exp(-t * 4.2) for t in line(8))]

    def rise(self):
        out = []
        for t in line(12):
            k = 1 - sm(t) + .07 * math.sin(math.pi * t) * -1
            out.append(self.rig.crouch(k, lean=.1, upper=self.upper(0, 0, 4 * math.sin(math.pi * t), .06 * k)))
        return out

    def hit(self):
        a, b = self.rig.pose(rest=1, upper=self.upper()), self.hit_
        return chain([a, b, a], [0, .3, 1], 9, [-.14, .12], bounce=0)

    def fall(self, keys, times, spins, n=22, hop=16):
        return chain([self.rig.pose(rest=1, upper=self.upper()), *keys], times, n, spins, hop)

    def back(self):
        return self.fall(*self.back_)

    def side(self):
        return self.fall(*self.side_)

    def drop(self):
        """Baja por la cuerda con las piernas recogidas y amortigua al tocar el suelo."""
        out = []
        for t in line(16):
            if t < .3:
                l = [self.rig.legs[i][2] for i in (0, 1)]
                feet = [(l[0][0] + 6, l[0][1] - 26 + 3 * math.sin(t * 20), .5), (l[1][0] - 4, l[1][1] - 12 - 3 * math.sin(t * 20), .35)]
                out.append(self.rig.pose(feet, dy=-2, upper=self.upper(t * 9, 0, -3)))
            else:
                u = (t - .3) / .7
                out.append(self.rig.crouch(.95 * math.sin(math.pi * min(1, u ** .6)), lean=.14, upper=self.upper(t * 9, 0, 6 * math.sin(math.pi * u))))
        return out

    def moves(self):
        return {m: getattr(self, m)() for m in ('advance', 'aim', 'fire', 'rise', 'hit', 'back', 'side', 'drop')}


def flutter(a, x, y0, y1, phase, amp=5, reach=60):
    d = np.clip(x - X, 0, 400)
    band = smooth((Y - y0) / 14) * smooth((y1 - Y) / 14)
    return warp(a, X, Y - amp * np.sin(phase - d / 20) * np.clip(d / reach, 0, 1.3) * band)


# ── Quién es quién ──
EK = 1.1
embest = lambda box, paint=None, x=192: land(Shot(EMB, box, EK, paint=paint).art.a, x)


def felled(paint=None):
    f = lambda b: embest(b, paint)
    hit = f((22, 663, 257, 256))
    back = ([hit, f((321, 660, 264, 243)), f((627, 716, 291, 203)), f((943, 827, 296, 101))], [0, .14, .32, .5, .7], [-.12, -.2, -.3, -.16])
    side = ([f((18, 378, 245, 250)), f((315, 380, 272, 234)), f((625, 427, 274, 187)), f((946, 526, 289, 107))], [0, .16, .36, .54, .74], [-.12, -.3, -.3, -.2])
    return hit, back, side


@lru_cache(None)
def soldado():
    s = Shot(SOL, (687, 63, 213, 241), 288 / 241, 92, H.soldado(), (104, 98), 1.24, gun=(136, .5, .34, (208, 125), 160))
    x, y = s.art(50, 0)[0], s.art(0, 96)[1]
    hit = land(Shot(EMB, (26, 70, 258, 266), EK).art.a, 192)
    _, back, side = felled()
    back = ([hit, land(Shot(EMB, (323, 76, 273, 259), EK).art.a, 192), land(Shot(EMB, (618, 128, 289, 198), EK).art.a, 192), land(Shot(EMB, (942, 226, 293, 112), EK).art.a, 192)], *back[1:])
    return Gunner(s, Rig(s.art, 164, 98), hit, back, side, wave=lambda u, t: flutter(u, x, y - 34, y + 30, t, 6, 46))


@lru_cache(None)
def granadero():
    """Sin fusil: lanza. Cae con las viñetas del soldado, teñidas con su uniforme pardo."""
    k = 288 / 220
    s = Shot(NY, (104, 783, 153, 220), k, 80, H.granadero(), (93, 76), 1.2)
    hit, back, side = felled(tan)
    g = Gunner(s, Rig(s.art, 152, 80, keep=[[(0, 112), (58, 112), (68, 140), (72, 172), (40, 176), (0, 168)], [(126, 108), (153, 108), (153, 168), (130, 168)]]), hit, back, side)
    ready = Shot(NY, (1229, 799, 169, 204), k, 84, H.granadero(), (102, 78), 1.2)
    wind = Shot(NY, (448, 784, 230, 219), k, 114, H.granadero(), (120, 76), 1.2)
    loose = Shot(NY, (823, 791, 239, 212), k, 104)
    base = g.rig.pose(rest=1, upper=g.upper())
    g.throw = lambda: chain([base, ready.whole(), wind.whole(), wind.whole(), loose.whole(), base], [0, .16, .36, .56, .68, 1], 22, [.05, -.06, -.04, .2, -.06], bounce=0)
    old = g.moves
    g.moves = lambda: {**old(), 'throw': g.throw()}
    return g


@lru_cache(None)
def guardia():
    k = 288 / 250
    s = Shot(ESC, (51, 434, 205, 250), k, 100, H.guardia(), (120, 98), 1.0, gun=(120, .62, .3, (184, 116), 196))
    f = lambda b: land(Shot(ESC, b, k).art.a, 192)
    hit, roll, down = f((348, 740, 236, 233)), f((622, 777, 236, 203)), f((932, 848, 289, 123))
    return Gunner(s, Rig(s.art, 158, 92, keep=[[(150, 60), (205, 60), (205, 192), (160, 192)]]), hit, ([hit, roll, down], [0, .18, .44, .66], [-.16, -.4, -.35]), ([hit, move(roll, 0, 0, .35, centre(roll)), down], [0, .2, .5, .7], [-.1, -.8, -.2]), span=54)


@lru_cache(None)
def alien():
    k = 288 / 256
    s = Shot(ALI, (77, 32, 195, 256), k, 84, H.alien(), (108, 104), 1.1, gun=(118, .5, .3, (190, 138), 170), erase=[[(26, 0), (160, 0), (160, 60), (150, 84), (52, 84), (30, 74)]])
    f = lambda b: land(Shot(ALI, b, k).art.a, 192)
    hit, down = f((790, 332, 200, 229)), f((1080, 451, 297, 122))
    low = move(hit, 0, 40, .5, (192, 300))
    return Gunner(s, Rig(s.art, 172, 86), hit, ([hit, hit, down], [0, .15, .4, .64], [-.2, .1, .5]), ([hit, move(hit, 0, 26, -.7, centre(hit)), down], [0, .15, .4, .66], [-.1, -.5, .5]))


royal = lambda a: (lambda h, s, v: dye(dye(a, (a[..., 3] > 0) & (h > 14) & (h < 45) & (v > 95), (222, 166, 60), 128), (a[..., 3] > 0) & (h > 14) & (h < 45) & (v <= 95), (92, 48, 120), 66))(*hsv(a))


@lru_cache(None)
def capitan():
    k = 288 / 261
    s = Shot(ALI, (43, 831, 231, 261), k, 122, H.alien(), (138, 98), 1.04, gun=(160, .62, .2, (224, 156), 186), erase=[[(86, 0), (192, 0), (192, 70), (112, 70), (88, 50)]])
    f = lambda b, p=None: land(Shot(ALI, b, k, paint=p).art.a, 192)
    kneel, down = f((1096, 902, 281, 191)), f((1080, 451, 297, 122), royal)
    x, y = s.art(64, 0)[0], s.art(0, 120)[1]
    cape = [(0, 60), (62, 100), (66, 150), (58, 232), (0, 232)]
    return Gunner(s, Rig(s.art, 176, 124, keep=[cape, [(100, 110), (231, 110), (231, 186), (165, 184)]]), kneel, ([kneel, kneel, down], [0, .2, .52, .74], [.1, .06, .3]), ([kneel, kneel, down], [0, .24, .5, .72], [-.1, .1, .3]), span=48, wave=lambda u, t: flutter(u, x, y, BASE + 10, t, 5, 60))


@lru_cache(None)
def robot():
    k = 288 / 235
    s = Shot(ROB, (30, 529, 210, 233), k, 92, H.robot(), (89, 44), .58, gun=(112, .42, .32, (207, 63), 124))
    f = lambda b: land(Shot(ROB, b, k).art.a, 192)
    hit = f((823, 774, 139, 237))
    lie = lambda a, x=0: land(move(a, x, 0, -1.45, centre(a)), 192)
    turn = land(move(hit, 0, 0, -.7, centre(hit)), 196)
    flat = lie(f((72, 270, 107, 235)))
    front = land(move(hit, 0, 0, 1.45, centre(hit)), 192)
    return Gunner(s, Rig(s.art, 122, 88), hit, ([hit, turn, flat], [0, .14, .4, .62], [-.1, -.7, -.75]), ([hit, land(move(hit, 0, 0, .7, centre(hit)), 188), front], [0, .16, .42, .62], [.1, .7, .75]), span=70)


@lru_cache(None)
def jet():
    """Vuela con las piernas recogidas y el chorro encendido; al caer gira envuelto en humo."""
    k = 288 / 262
    s = Shot(ESC, (63, 127, 222, 239), k, 104, H.jet(), (113, 96), 1.2, gun=(128, .5, .36, (217, 110), 142), base=BASE - 10)
    down = land(Shot(ESC, (965, 112, 256, 270), k * .92).art.a, 192)
    lie = embest((946, 526, 289, 107), dusk)
    fire = [[s.art(*q) for q in p] for p in [[(0, 150), (46, 150), (46, 239), (0, 239)]]]
    zone = mask(fire)

    def body(t, dx=0, dy=0, tilt=0, kick=0):
        a = s.art.a
        g = 1 + .16 * math.sin(3 * TAU * t) + .06 * math.sin(7 * TAU * t)
        top = s.art(0, 156)[1]
        flame = warp(a * zone[..., None], X + 3 * np.sin(5 * TAU * t + Y / 9) * smooth((Y - top) / 50), top + (Y - top) / g)
        a = over(a * (~zone)[..., None], flame)
        return s.whole(dx, dy, tilt, muzzle(a, *s.tip))

    class Flyer:
        def moves(self):
            aim = [move(body(t, .8 * math.sin(TAU * t), 1.6 * math.sin(TAU * t + .8)), 0, 5 * math.sin(TAU * t), .035 * math.sin(TAU * t), (CX, 200)) for t in loop(16)]
            kick = [move(body(t, 0, -2 * q), -8 * q, 2 * q, -.07 * q, (CX, 220)) for t in line(8) for q in [math.exp(-4.2 * t)]]
            hit = chain([aim[0], down, aim[0]], [0, .3, 1], 9, [-.15, .15], bounce=0)
            c = centre(down)
            back = [aim[0], move(aim[0], 0, 0, -.12, c)] + [move(down, 0, 0, -.55 * math.sin(TAU * i / 22), c) for i in range(22)]
            return {'aim': aim, 'fire': kick, 'hit': hit, 'back': back, 'down': [move(lie, 0, -12 * abs(math.sin(math.pi * i / 4)) * (1 - i / 8)) for i in range(8)]}
    f = Flyer()
    f.s = s
    return f


# ── Muertos vivientes ──
class Undead:
    """Arrastra los pies con los brazos abiertos, embiste con las garras en alto y sale a rastras del suelo."""

    def __init__(self, calm, open_, high, rig_calm, rig_open, rig_high, strike, rise, hit, back, side):
        self.c, self.o, self.h, self.rc, self.ro, self.rh = calm, open_, high, rig_calm, rig_open, rig_high
        self.strike, self.rising, self.hit_, self.back_, self.side_ = strike, rise, hit, back, side

    def moves(self):
        up = lambda s, r, dx=0, dy=0, tilt=0: s.whole(dx, dy, tilt, r.torso)
        w = lambda t, a=1.: math.sin(TAU * t) * a
        advance = [self.ro.gait(t, span=58, lift=12, support=.62, lean=.05, bob=8, sway=.05, upper=up(self.o, self.ro, w(t, 2), 3 * math.sin(2 * TAU * t + .8), w(t + .1, .08))) for t in loop(24)]
        charge = [self.rh.gait(t, span=92, lift=26, support=.45, lean=.09, bob=11, sway=.04, upper=up(self.h, self.rh, w(t, 2), 4 * math.sin(2 * TAU * t + .8), w(t + .1, .07))) for t in loop(20)]
        aim = [self.rc.pose(rest=1, dy=2 * w(t), lean=.02 * w(t), upper=up(self.c, self.rc, w(t, 1.4), 2 * w(t + .13), w(t, .05))) for t in loop(16)]
        rest = aim[0]
        claw = chain([rest, self.h.whole(), self.h.whole(), self.strike, self.o.whole(), rest], [0, .2, .42, .56, .78, 1], 20, [-.08, -.08, .22, -.1, .04], bounce=0)
        rise = chain([*self.rising, rest], [i / len(self.rising) for i in range(len(self.rising) + 1)], 24, bounce=0)
        hit = chain([rest, self.hit_, rest], [0, .34, 1], 10, [-.12, .1], bounce=0)
        fall = lambda q: chain([rest, *q[0]], q[1], 22, q[2], bounce=6)
        return {'advance': advance, 'charge': charge, 'aim': aim, 'claw': claw, 'rise': rise, 'hit': hit, 'back': fall(self.back_), 'side': fall(self.side_)}


@lru_cache(None)
def zombi():
    k, z = 288 / 236, H.zombi()
    calm = Shot(ZRE, (577, 519, 151, 236), k, 78)
    f = lambda b, chin=None, cx=None, sz=1.0: Shot(ZEX, b, k, cx, z if chin else None, chin, sz)
    open_, high = f((522, 289, 209, 237), (124, 76), 108), f((768, 783, 242, 227), (112, 70), 126)
    g = lambda b: land(f(b).art.a, 192)
    hit, crouch, crawl, low, flat = [g(b) for b in ((289, 27, 189, 233), (519, 73, 193, 187), (758, 137, 218, 126), (1006, 163, 221, 100), (1254, 182, 252, 81))]
    strike = land(Shot(ZRE, (52, 272, 237, 234), k, 90, z, (124, 74), 1.0).whole(), None)
    return Undead(calm, open_, high, Rig(calm.art, 132, 82, keep=[[(0, 100), (62, 100), (62, 176), (0, 176)], [(104, 100), (151, 100), (151, 178), (118, 178)]]), Rig(open_.art, 146, 112, keep=[[(20, 120), (78, 120), (72, 184), (20, 196)]]), Rig(high.art, 136, 120, keep=[[(20, 110), (82, 110), (76, 176), (20, 186)]]), strike,
                  [flat, low, crawl, crouch], hit, ([hit, crouch, crawl, low, flat], [0, .12, .3, .48, .62, .78], [-.1, .2, .1, .06, 0]), ([g((41, 27, 178, 233)), hit, crouch, low, flat], [0, .12, .26, .44, .6, .78], [-.2, .1, .2, .1, 0]))


@lru_cache(None)
def electrico():
    k, z = 288 / 240, H.electrico()
    f = lambda b, chin=None, cx=None, sz=.92: Shot(EEX, b, k, cx, z if chin else None, chin, sz)
    calm, open_, high = f((1318, 285, 160, 240), (92, 72), 80), f((530, 290, 212, 235), (114, 70), 108), f((771, 761, 246, 247), (124, 68), 126)
    g = lambda b: land(f(b).art.a, 192)
    hit, crouch, crawl, low, flat = [g(b) for b in ((296, 43, 183, 219), (515, 80, 202, 182), (758, 136, 224, 135), (1004, 174, 240, 97), (1255, 193, 262, 77))]
    dirt = [land(Shot(ELE, b, 288 / 202).art.a, 192) for b in ((851, 1150, 186, 75), (631, 1135, 200, 91), (429, 1114, 189, 112), (220, 1091, 190, 135), (17, 1089, 142, 137))]
    strike = land(Shot(ELE, (630, 668, 208, 184), 288 / 202, 76).art.a, None)
    return Undead(calm, open_, high, Rig(calm.art, 136, 84, keep=[[(0, 90), (54, 90), (54, 170), (0, 230)], [(112, 90), (160, 90), (160, 172), (124, 172)]]), Rig(open_.art, 146, 112, keep=[[(0, 120), (74, 120), (64, 176), (30, 198), (0, 198)]]), Rig(high.art, 146, 126, keep=[[(20, 120), (92, 120), (84, 178), (20, 200)], [(170, 130), (235, 130), (235, 190), (184, 176)]]), strike,
                  dirt, hit, ([hit, crouch, crawl, low, flat], [0, .12, .3, .48, .62, .78], [-.1, .2, .1, .06, 0]), ([g((43, 20, 202, 242)), hit, crouch, low, flat], [0, .12, .26, .44, .6, .78], [-.2, .1, .2, .1, 0]))


def rot(a):
    """El estibador ya no está vivo: piel verdosa y la ropa sucia."""
    h, s, v = hsv(a)
    skin = (h >= 7) & (h <= 17) & (s > 80) & (s < 190) & (v > 120)
    out = dye(a, skin, (142, 168, 138), 175)
    rng = np.random.default_rng(5)
    n = cv2.resize(rng.random((40, 40)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC)
    m = cv2.resize(rng.random((90, 90)).astype(np.float32), (N, N), interpolation=cv2.INTER_NEAREST)
    dirt = ((n > .62) | (m > .93)) & (Y > BASE - 190)
    out[..., :3] = np.where((dirt & ~skin)[..., None], out[..., :3] * np.float32([.62, .56, .5]), out[..., :3])
    return out


@lru_cache(None)
def obrero():
    k, z = 288 / 294, H.obrero()
    f = lambda b, chin=None, cx=None, sz=1.5, t=0., er=(): Shot(WOR, b, k, cx, z if chin else None, chin, sz, paint=rot, tilt=t, erase=er)
    calm, open_, high = f((93, 329, 159, 294), (94, 112), 84), f((688, 330, 199, 293), (86, 112), 96), f((370, 636, 231, 288), (118, 108), 128)
    hit = land(f((653, 646, 247, 278), (104, 106), None, 1.4, -.3, [[(-4, -4), (122, -4), (122, 64), (100, 108), (30, 104), (-4, 74)]]).whole(), 192)
    # Al caer pierde el casco: son las viñetas del zombi, con el chaleco naranja.
    vest = lambda a: (lambda h, s, v: dye(a, (a[..., 3] > 0) & (h > 4) & (h < 18) & (s > 90) & (X < 220), (232, 104, 22), 78))(*hsv(a))
    g = lambda b: land(Shot(EMB, b, EK, paint=vest).art.a, 192)
    half, roll, flat = g((348, 951, 257, 230)), g((642, 999, 255, 201)), g((926, 1107, 307, 96))
    strike = land(f((980, 329, 230, 294), (86, 112), 84).whole(), None)
    fold = land(f((982, 670, 202, 254), (134, 104), 96).whole(), 192)
    return Undead(calm, open_, high, Rig(calm.art, 196, 84, keep=[[(0, 100), (60, 100), (72, 200), (0, 200)], [(118, 100), (159, 100), (159, 205), (126, 205)]]), Rig(open_.art, 194, 92), Rig(high.art, 178, 134), strike,
                  [flat, land(move(fold, 0, 0, .6, centre(fold)), 192), fold], hit, ([hit, half, roll, flat], [0, .14, .32, .5, .7], [-.1, -.2, -.3, -.2]), ([hit, fold, flat], [0, .14, .4, .66], [.1, .1, .5]))


# ── Centinela ── el andador blindado de las misiones: mira a la izquierda.
class Mech:
    def moves(self):
        f = lambda b, cx, foot=None: Shot(MECHA, b, 1., cx, foot=foot).art.a
        base, blast = f((33, 8, 337, 321), 170), f((6, 364, 368, 309), 190)
        page = sheet('centinela-marcha-16.webp')
        walk = []
        for i in range(16):
            y, x = i // 4 * 228, i % 4 * 256
            a = np.zeros((236, 264, 4), np.uint8)
            a[4:-4, 4:-4] = page[y:y + 228, x:x + 256]
            low = np.where(a[..., 3].max(1) > 120)[0].max()
            walk.append(land(Art(a, 1.46, 124, low).a))
        breathe = lambda a, t: move(a, 0, 0, 0, (CX, BASE), 1, 1 + .009 * math.sin(TAU * t))
        aim = [breathe(base, t) for t in loop(16)]
        fire = [move(blast if i in (0, 1, 3, 4) else base, 7 * math.exp(-i * .5), 0, .015 * math.exp(-i * .5)) for i in range(8)]
        squat = lambda k: move(base, 0, 0, 0, (CX, BASE), 1 + .05 * k, 1 - .16 * k)
        hurt, kneel, burst, wreck = [land(f(b, c)) for b, c in (((40, 685, 293, 320), 160), ((420, 713, 315, 286), 170), ((791, 684, 335, 316), 176), ((1155, 685, 368, 317), 184))]
        shake = lambda a, i, n=5: move(a, n * math.sin(i * 2.4), 0)
        back = [shake(hurt, i) for i in range(5)] + [shake(kneel, i, 4) for i in range(6)] + [move(burst, 0, -3 * math.sin(i)) for i in range(5)] + [move(wreck, 0, 0, 0, (CX, BASE), 1, 1 + .03 * math.exp(-i)) for i in range(8)]
        stomp = f((816, 343, 264, 330), 190)
        return {'advance': walk, 'aim': aim, 'fire': fire, 'rise': [squat(1 - sm(t)) for t in line(12)], 'hit': [move(hurt if i < 6 else base, 9 * math.exp(-i * .4) * math.cos(i * 1.7), 0, .02 * math.exp(-i * .4)) for i in range(9)],
                'back': back, 'drop': [stomp] * 5 + [squat(math.sin(math.pi * i / 11)) for i in range(11)]}


centinela = Mech


# ── De espaldas ── Cap y la policía: la vista trasera del soldado trepando, puesta en pie.
@lru_cache(None)
def rear(arms=False):
    """Cuerpo de espaldas: mochila y brazos de una viñeta y la pierna firme de cada una de las otras dos."""
    k = 288 / 340
    a = Shot(BACK, (1445, 91, 214, 341), k, 109).art            # tronco y brazos doblados
    left, right = Shot(BACK, (116, 59, 200, 373), k, 99).art, Shot(BACK, (557, 91, 217, 341), k, 107).art
    hip = a(0, 196)[1]
    top = a.a * (Y < hip + 8)[..., None]
    if not arms:
        gone = mask([[a(*q) for q in p] for p in [[(-4, 40), (52, 40), (52, 104), (30, 106), (-4, 118)], [(164, 60), (220, 60), (220, 160), (196, 158), (190, 116), (164, 100)]]])
        top = tidy(top * (~gone)[..., None])
        # Los dos codos iguales: el izquierdo es el derecho reflejado.
        other = top[:, ::-1]
        other = np.concatenate([other[:, 1:], other[:, :1]], 1)
        top = np.where(((X < CX - 46) & (Y > 128))[..., None], other, top)
    return top, left.a * ((Y >= hip) & (X < CX))[..., None], right.a * ((Y >= hip) & (X >= CX))[..., None], hip


def hat(a):
    """Gorra de plato vista por detrás: el casco, más bajo y ancho, con su cinta negra."""
    brim = 131.
    zone_ = (Y < brim) & (np.abs(X - CX) < 70)
    head = a * zone_[..., None]
    low = warp(head, CX + (X - CX) / (1.02 + .2 * smooth((brim - 8 - Y) / 14)), brim - (brim - Y) / .7)
    band = smooth((Y - brim + 13) / 2) * (low[..., 3] > 0)
    low[..., :3] *= (1 - .72 * band)[..., None]
    shine = smooth(1 - np.abs(Y - brim + 14) / 2) * (low[..., 3] > 200)
    low[..., :3] = np.minimum(low[..., :3] + (shine * 60)[..., None], low[..., 3:])
    return over(a * (~zone_)[..., None], low)


def navy(a):
    h, s, v = hsv(a)
    solid = a[..., 3] > 0
    boots = solid & (Y > BASE - 52)
    skin = (h >= 6) & (h <= 17) & (s > 95) & (v > 140)
    out = dye(a, solid & ~skin & ~boots, (58, 78, 142), 100)
    pack = solid & (np.abs(X - CX) < 43) & (Y > 152) & (Y < 246)
    out = dye(out, pack, (66, 66, 78), 74)
    return dye(out, boots & ~skin, (58, 52, 54), 80)


class Rear:
    """De espaldas las piernas no se cruzan: cada una se recoge hacia la cadera y vuelve a bajar."""

    def __init__(self, paint=None, cap=False):
        dress = lambda a: paint(a) if paint else a
        self.top, self.l, self.r, self.hip = rear()
        self.top, self.l, self.r = dress(self.top), dress(self.l), dress(self.r)
        if cap:
            self.top = hat(self.top)

    def leg(self, a, lift, squat=0, out=0):
        """`lift`: cuánto se recoge; `squat`: cuánto baja la cadera con el pie en el suelo."""
        y0 = self.hip + squat
        end = BASE - 58 * lift
        sy = (end - y0) / (BASE - self.hip)
        x = X - out * smooth((Y - y0) / 60)
        return warp(a, x, self.hip + (Y - y0) / sy) * (Y > y0 - 2)[..., None]

    def pose(self, l=0, r=0, squat=0, dx=0, dy=0, tilt=0, out=0):
        near = [self.leg(self.l, l, squat + dy, -out), self.leg(self.r, r, squat + dy, out)]
        return over(*near, move(self.top, dx, squat + dy, tilt, (CX, self.hip)))

    def walk(self, n, high, bob, sway):
        out = []
        for t in loop(n):
            w = math.sin(TAU * t)
            out.append(self.pose(high * max(0, w) ** .8, high * max(0, -w) ** .8, 0, 4 * w, -bob * abs(math.sin(TAU * t)), sway * w))
        return out

    def aim(self):
        return [self.pose(dx=.8 * math.sin(TAU * t), dy=1.8 * math.sin(TAU * t), tilt=.012 * math.sin(TAU * t)) for t in loop(16)]

    def crouch(self, k):
        return self.pose(squat=46 * k, out=9 * k, tilt=.02 * k)


def police(cap):
    b = Rear(navy, cap)
    lie = lambda: (lambda a: (lambda h, s, v: dye(a, (a[..., 3] > 0) & ~((h >= 6) & (h <= 17) & (s > 95) & (v > 120)), (58, 78, 142), 118))(*hsv(a)))
    roll, flat = embest((625, 427, 274, 187), lie()), embest((946, 526, 289, 107), lie())
    stand = b.pose()

    class Cop:
        def moves(self):
            fire = [b.pose(dy=3 * k, dx=-3 * k, tilt=-.05 * k) for k in (math.exp(-4 * t) for t in line(8))]
            return {'aim': b.aim(), 'fire': fire, 'rise': [b.crouch(1 - sm(t)) for t in line(12)], 'side': chain([stand, roll, flat], [0, .34, .62], 20, [-.5, -.3], 12), 'wave': cheer_cop(cap)}
    return Cop()


def cheer_cop(cap):
    """De frente, celebrando con el puño arriba."""
    if cap:
        k = 288 / 243
        s = Shot(NY, (833, 16, 169, 243), k, 84)
        up = Shot(NY, (1224, 16, 262, 243), k, 96, only=True)
        a = land(s.art.a, 192)
        rig = Rig(s.art, 168, 84)
        return [move(a, 0, -14 * abs(math.sin(TAU * t)), .05 * math.sin(TAU * t)) for t in loop(16)]
    a = land(Shot(NY, (1233, 270, 175, 252), 288 / 236, 84).art.a, 192)
    return [move(a, 0, -14 * abs(math.sin(TAU * t)), .05 * math.sin(TAU * t)) for t in loop(16)]


policia, antidisturbios = lambda: police(True), lambda: police(False)


# ── Civiles ── los gestos del estibador con la cabeza y la ropa de cada uno.
FOLK = {'oficinista': ((131, 119), [(96, 24), (206, 24), (206, 92), (168, 98), (160, 112), (142, 124), (112, 122), (96, 96)], (104, 126, 160), (130, 98, 70), (84, 62, 50)),
        'secretaria': ((131, 370), [(84, 274), (236, 274), (236, 358), (200, 352), (172, 350), (158, 362), (142, 375), (112, 372), (84, 340)], (150, 40, 52), (72, 96, 134), (92, 60, 48)),
        'capataz': ((131, 621), [(70, 526), (184, 526), (184, 598), (166, 606), (156, 616), (142, 626), (100, 624), (70, 590)], (206, 146, 34), (66, 88, 130), (120, 74, 44)),
        'cocinera': ((131, 866), [(80, 770), (196, 770), (196, 846), (168, 850), (158, 860), (142, 871), (108, 868), (80, 840)], (32, 124, 112), (84, 84, 92), (182, 130, 70))}


def folk_head(name):
    (cx, cy), shape, *_ = FOLK[name]
    a = H.take(CIV, cx - (H.U - 80), H.V - 130 + cy)
    m = H.zone([(80 - (x - cx), y - cy + 130) for x, y in shape])
    return H.outlined(H.keep(a, m), 1)


def dressed(name):
    _, _, shirt, trousers, shoes = FOLK[name]

    def paint(a):
        h, s, v = hsv(a)
        solid = (a[..., 3] > 0) & (v > 34)
        skin = (h >= 5) & (h <= 18) & (s > 62) & (s < 200) & (v > 108) & ((Y < BASE - 110) | (v > 150))
        vest = (h >= 3) & (h <= 18) & (s >= 200) & (v > 100) & (Y < BASE - 70)
        white = (s < 60) & (v > 140)
        sleeve = (h >= 17) & (h <= 40) & (s > 45) & (v > 50)
        out = dye(a, solid & (vest | sleeve) & ~skin, shirt, 125)
        out = dye(out, solid & white, shirt, 200)
        boots = solid & (Y > BASE - 46) & (s > 90)
        out = dye(out, solid & ~vest & ~white & ~sleeve & ~skin & ~boots & (s < 90), trousers, 74)
        return dye(out, boots, shoes, 96)
    return paint


def civilian(name):
    k = 288 / 296
    head = None if name == 'estibador' else folk_head(name)
    paint = None if name == 'estibador' else dressed(name)
    wide = lambda x: [[(x - 74, -4), (x + 66, -4), (x + 66, 62), (x - 74, 74)]]
    f = lambda b, chin, cx, t=0., sz=1.12, er=None: Shot(WOR, b, k, cx, head, chin if head is not None else None, sz, paint=paint, tilt=t, erase=er or [])
    up = f((370, 636, 231, 288), (128, 102), 118, er=[[(66, -4), (174, -4), (174, 60), (160, 84), (80, 80)]])
    fear = f((82, 645, 175, 278), (100, 108), 84, er=[[(4, -4), (150, -4), (150, 74), (124, 104), (60, 104), (4, 96)]])
    lean = f((653, 646, 247, 278), (96, 108), 118, -.3, er=[[(-4, -4), (122, -4), (122, 64), (100, 108), (30, 104), (-4, 70)]])
    rig = Rig(fear.art, 172, 84, keep=[])

    class Civil:
        def moves(self):
            shiver = lambda t: 1.2 * math.sin(6 * TAU * t)
            aim = [move(up.whole(shiver(t) * .5, 2 * math.sin(TAU * t), .03 * math.sin(TAU * t)), 0, 0, 0, (CX, BASE), 1, 1 + .012 * math.sin(TAU * t)) for t in loop(16)]
            cower = [rig.crouch(.62 + .06 * math.sin(TAU * t), lean=.2, upper=fear.whole(shiver(t), 6 + 2 * math.sin(TAU * t), .1 + .03 * math.sin(TAU * t), rig.torso)) for t in loop(16)]
            wave = [move(up.whole(0, 3 * math.sin(2 * TAU * t), .06 * math.sin(TAU * t)), 0, -13 * abs(math.sin(TAU * t)), .05 * math.sin(TAU * t)) for t in loop(16)]
            fall = land(lean.whole(), 192)
            turn = lambda a: land(move(fall, 0, 0, a, centre(fall)), 192)
            back = chain([up.whole(), fall, turn(-.55), turn(-.98)], [0, .22, .42, .62], 20, [-.15, -.5, -.42], 8)
            return {'aim': aim, 'cower': cower, 'wave': wave, 'back': back}
    return Civil()


# ── Cap ── de espaldas al llegar; de tres cuartos, con su propia cara, al ganar la llave.
class Cap:
    def moves(self):
        k = 288 / 340
        b = Rear()
        ropes = [Shot(BACK, q, k, c).art.a for q, c in (((116, 59, 200, 373), 99), ((557, 91, 217, 341), 107), ((1007, 60, 216, 372), 108), ((1445, 91, 214, 341), 109))]
        rope = []
        for i in range(24):
            j, u = i // 6, i % 6 / 6
            rope.append(move(ropes[j], 0, 9 * (u - .5) * (1 if j % 2 else -1), .02 * math.sin(TAU * i / 24), (CX, 40)))
        land_ = [b.crouch(1.0 * math.sin(math.pi * min(1, t * 1.02) ** .62)) for t in line(18)]
        LAN, kf = 'soldado-desembarco-v1.png', 288 / 370
        f = lambda q, c, n=LAN, z=kf, **o: Shot(n, q, z, c, **o).art.a
        still_, pick, hold = f((1223, 567, 199, 370), 104), f((845, 669, 244, 268), 100), f((461, 567, 251, 370), 116)
        fist = Shot('soldado-cuchillo-hacha-v1.png', (691, 626, 170, 297), 288 / 232, 92)
        gone = mask([[fist.art(*q) for q in p] for p in [[(-4, -4), (120, -4), (120, 40), (44, 40), (34, 34), (16, 44), (-4, 56)]]])
        proud = tidy(fist.art.a * (~gone)[..., None])
        lift = chain([still_, pick, pick, hold, proud], [0, .24, .4, .62, .82], 30, [.08, 0, -.08, -.06], bounce=0)
        glory = [move(proud, 0, 0, .012 * math.sin(TAU * t), (CX, BASE), 1, 1 + .012 * math.sin(TAU * t)) for t in loop(16)]
        return {'rope': rope, 'land': land_, 'run': b.walk(20, .62, 9, .04), 'aim': b.aim(), 'walk': b.walk(24, .4, 5, .025), 'lift': lift, 'triumph': glory}


cap = Cap
BASES = {n: globals()[n] for n in ('soldado', 'granadero', 'guardia', 'alien', 'capitan', 'robot', 'jet', 'zombi', 'electrico', 'obrero', 'centinela', 'policia', 'antidisturbios', 'cap')}
BASES.update({n: (lambda n=n: civilian(n)) for n in ('oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz')})
