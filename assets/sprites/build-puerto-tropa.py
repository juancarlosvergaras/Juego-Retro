"""Reparto de Puerto Cobalto visto de frente, con los diseños de las hojas del juego y muchos cuadros.

    python assets/sprites/build-puerto-tropa.py [soldado guardia jet alien capitan zombi obrero electrico robot centinela civiles policias]
    python assets/sprites/build-puerto-tropa.py muestra soldado   # hoja de contacto en la carpeta de trabajo ($S)

Un esqueleto con brazos y piernas por cinemática inversa se posa en cada cuadro y se viste con
volúmenes pintados (modelo_pixel). Cada hoja `puerto-<nombre>.webp` tiene 16 columnas de 128×128; el
apoyo de los pies está en (64, 118). `puerto-atlas.js` guarda dónde empieza cada movimiento.
"""
import json
import math
import os
import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from modelo_pixel import Scene, noise, grain, blend, rgb  # noqa: E402

CELL, COLS, FOOT = 128, 16, (64, 118)
LOOK = dict(sun=(-.46, .62, .64), warm=(1.12, 1.0, .86), cool=(.42, .45, .56), rim=(.9, .5, .34))
TAU = math.tau
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, t)))
lerp = lambda a, b, t: a + (b - a) * t
V = lambda *a: np.array(a, float)
unit = lambda v: v / max(1e-9, np.linalg.norm(v))


def rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Frame:
    """Sistema de una pieza: centro y ejes. Los materiales pintan en estas coordenadas."""

    def __init__(self, at=(0, 0, 0), turn=None):
        self.o, self.r = np.array(at, float), np.eye(3) if turn is None else turn

    def __call__(self, *p):
        return self.o + self.r @ np.array(p, float)

    def into(self, *p, turn=None):
        return Frame(self(*p), self.r if turn is None else self.r @ turn)

    def local(self, p):
        return (p - self.o) @ self.r


# ── Materiales sobre coordenadas de la pieza ──
def cloth(base, seed=1, rough=.34, fold=.16):
    base = np.array(base, float)

    def mat(q, n):
        k = 1 - rough / 2 + rough * grain(q[:, 0] / 5 + q[:, 2] / 6, q[:, 1] / 5, seed)
        k -= fold * (np.sin(q[:, 1] * .8 + 2.4 * noise(q[:, 0] / 7, q[:, 1] / 9, seed + 3) * 2) > .72)
        return base * k[:, None]
    return mat


def metal(base, seed=2, rust=0.):
    base = np.array(base, float)

    def mat(q, n):
        c = base * (.86 + .24 * grain(q[:, 0] / 6, q[:, 1] / 4, seed))[:, None]
        c = np.where((noise(q[:, 0] / 1.7, q[:, 1] / 2.6, seed + 5) > .93)[:, None], c * 1.35, c)
        return blend(c, rgb(128, 66, 38) * np.ones((len(q), 1)), (grain(q[:, 0] / 4, q[:, 1] / 7, seed + 9) - (1 - .45 * rust)) * 9 * (rust > 0))
    return mat


def shine(base):
    m = lambda q, n: np.array(base, float) * np.ones((len(q), 1))
    m.lit = True
    return m


class Body:
    """Escena de un cuadro con piezas orientadas."""

    def __init__(self, yaw=0, pitch=7, size=CELL, at=FOOT, scale=1.0):
        self.s = Scene(size, size, at, yaw=yaw, pitch=pitch, scale=scale, **LOOK)

    def wrap(self, mat, frame):
        out = lambda p, n: mat(frame.local(p), n @ frame.r)
        if getattr(mat, 'lit', False):
            out.lit = True
        return out

    def ball(self, frame, r, mat, part=None, rings=8, sides=14, lo=0., hi=math.pi, squash=None):
        r = (r, r, r) if np.isscalar(r) else r
        rows = [[frame(r[0] * math.sin(a) * math.cos(b), r[1] * math.cos(a), r[2] * math.sin(a) * math.sin(b)) for b in np.linspace(0, TAU, sides + 1)] for a in np.linspace(max(.02, lo), min(math.pi - .02, hi), rings + 1)]
        return self.s.grid(rows, self.wrap(mat, frame), part)

    def limb(self, a, b, r1, r2, mat, part=None, bulge=.0, sides=10, rings=5):
        """Miembro torneado con las puntas redondas."""
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        l = max(1e-6, np.linalg.norm(d))
        y = d / l
        side = np.cross(y, V(0, 0, 1) if abs(y[2]) < .9 else V(1, 0, 0))
        side = unit(side)
        f = Frame(a, np.column_stack([side, y, np.cross(side, y)]))
        rows = []
        for k in np.linspace(-.5, 1.5, rings * 2 + 1):
            if k < 0:
                h, r = r1 * math.sin(k * math.pi), r1 * math.cos(k * math.pi)
            elif k > 1:
                h, r = l + r2 * math.sin((k - 1) * math.pi), r2 * math.cos((k - 1) * math.pi)
            else:
                h, r = k * l, lerp(r1, r2, k) * (1 + bulge * math.sin(k * math.pi))
            r = max(.02, r)
            rows.append([f(r * math.cos(t), h, r * math.sin(t)) for t in np.linspace(0, TAU, sides + 1)])
        return self.s.grid(rows, self.wrap(mat, f), part)

    def box(self, frame, w, h, d, mat, part=None, taper=1.0):
        """Bloque centrado en su base, con aristas propias."""
        part = part or self.s.new()
        x, z = w / 2, d / 2
        lo = [frame(-x, 0, z), frame(x, 0, z), frame(x, 0, -z), frame(-x, 0, -z)]
        hi = [frame(-x * taper, h, z * taper), frame(x * taper, h, z * taper), frame(x * taper, h, -z * taper), frame(-x * taper, h, -z * taper)]
        m = self.wrap(mat, frame)
        for i in range(4):
            j = (i + 1) % 4
            self.s.quad(lo[i], lo[j], hi[j], hi[i], m, part)
        self.s.quad(*hi, m, part)
        self.s.quad(*lo[::-1], m, part)
        return part

    def rows(self, frame, rows, mat, part=None, sides=16, power=2.4):
        """Cuerpo de secciones redondeadas: (altura, medio ancho, medio fondo, avance)."""
        out = []
        for y, w, d, *z in rows:
            dz = z[0] if z else 0
            ring = []
            for t in np.linspace(0, TAU, sides + 1):
                c, s = math.cos(t), math.sin(t)
                ring.append(frame(w * math.copysign(abs(c) ** (2 / power), c), y, dz + d * math.copysign(abs(s) ** (2 / power), s)))
            out.append(ring)
        return self.s.grid(out[::-1], self.wrap(mat, frame), part)


def joint(a, b, l1, l2, pole):
    """Codo o rodilla: punto a l1 de `a` y l2 de `b`, doblado hacia `pole`."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    l = np.linalg.norm(d)
    reach = (l1 + l2) * .995
    if l > reach:
        b = a + d / l * reach
        d, l = b - a, reach
    u = d / max(1e-6, l)
    x = (l1 * l1 - l2 * l2 + l * l) / (2 * max(1e-6, l))
    h = math.sqrt(max(0, l1 * l1 - x * x))
    p = np.array(pole, float)
    p = unit(p - u * (p @ u))
    return a + u * x + p * h, b


# ── Caras ──
def face(skin, look='grim', eyes='normal', tone=None, beard=None, seed=4):
    skin = np.array(skin, float)

    def mat(q, n):
        u, v, front = q[:, 0], q[:, 1], q[:, 2] > 0
        c = skin * (.9 + .2 * grain(u / 5, v / 5, seed))[:, None]
        a = np.abs(u)

        def dab(mask, color):
            nonlocal c
            c = np.where((mask & front)[:, None], np.array(color, float), c)
        dab((a < 2.0) & (v > -6) & (v < -2.4), skin * .82)
        dab(((a - 7.4) ** 2 + (v + 6.5) ** 2 < 6), skin * (1.06, .86, .82))
        if beard:
            dab((v < -5.4) & (a < 11), beard)
        if eyes == 'gafas':
            dab((v > -3.4) & (v < 2.6) & (a > .7) & (a < 9.6), (24, 24, 32))
            dab((v > 1) & (v < 2.2) & (a > 2.6) & (a < 5.4), (112, 124, 148))
            dab((v > .6) & (v < 2) & (a < 1), (24, 24, 32))
        elif eyes == 'zombi':
            dab(((a - 4.8) / 3.4) ** 2 + ((v + .4) / 2.9) ** 2 < 1, skin * .45)
            dab(((a - 4.8) / 2.1) ** 2 + ((v + .4) / 1.9) ** 2 < 1, (150, 250, 240))
            dab(((a - 4.8) / .9) ** 2 + ((v + .4) / .9) ** 2 < 1, (236, 255, 250))
        else:
            big = 1.22 if look == 'miedo' else 1
            dab(((a - 4.7) / (2.7 * big)) ** 2 + ((v - .2) / (2.9 * big)) ** 2 < 1, (246, 244, 236))
            dab(((a - 4.5) / 1.5) ** 2 + ((v + .1) / 1.9) ** 2 < 1, (36, 28, 34))
            dab(((a - 4.1) / .6) ** 2 + ((v - .9) / .6) ** 2 < 1, (250, 250, 250))
            brow = tone or (52, 34, 28)
            slope = -.32 if look == 'miedo' else .34
            dab((np.abs(v - (4.4 + slope * (a - 4.6))) < .95) & (a > 1.9) & (a < 7.6), brow)
        if look in ('miedo', 'grito', 'zombi'):
            dab((u / 3.6) ** 2 + ((v + 8.4) / 2.9) ** 2 < 1, (64, 20, 26))
            dab((u / 2.9) ** 2 + ((v + 6.9) / .9) ** 2 < 1, (240, 236, 222))
        elif look == 'alegre':
            dab((u / 4.2) ** 2 + ((v + 7.2) / 2.4) ** 2 < 1, (248, 244, 236))
            dab((v > -7) & (v < -4) & (a < 5), skin * .98)
        else:
            dab((np.abs(v + 8.2 + .04 * u * u) < .7) & (a < 3.4), skin * .5)
        return c
    return mat


def alien_face(base):
    base = np.array(base, float)

    def mat(q, n):
        u, v, a = q[:, 0], q[:, 1], np.abs(q[:, 0])
        c = base * (.84 + .3 * grain(u / 6, v / 6, 6))[:, None]
        c = np.where((noise(u / 2.4, v / 2.4, 9) > .84)[:, None], c * .84, c)
        front = q[:, 2] > 0
        e = ((a - 7.2) * .86 + (v + 4.6) * .5) / 5.6, (-(a - 7.2) * .5 + (v + 4.6) * .86) / 3.5
        eye = e[0] ** 2 + e[1] ** 2
        c = np.where(((eye < 1.34) & front)[:, None], base * .55, c)
        c = np.where(((eye < 1) & front)[:, None], rgb(16, 14, 26), c)
        c = np.where((((a - 9.2) ** 2 + (v + 1.6) ** 2 < 1.7) & front)[:, None], rgb(222, 236, 255), c)
        c = np.where(((np.abs(v + 13.2) < .7) & (a < 2.6) & front)[:, None], base * .4, c)
        return np.where(((np.abs(v + 9.6) < .6) & (np.abs(a - 1) < .5) & front)[:, None], base * .45, c)
    return mat


def skull(base=(172, 178, 192), eye=(255, 58, 44)):
    base = np.array(base, float)

    def mat(q, n):
        u, v, a, front = q[:, 0], q[:, 1], np.abs(q[:, 0]), q[:, 2] > 0
        c = base * (.8 + .34 * grain(u / 4, v / 4, 8))[:, None]
        c = np.where((((a - 4.8) / 3.7) ** 2 + ((v + .2) / 3.2) ** 2 < 1)[:, None] & front[:, None], rgb(28, 24, 34), c)
        c = np.where((((a - 4.8) / 1.9) ** 2 + ((v + .2) / 1.7) ** 2 < 1)[:, None] & front[:, None], np.array(eye, float) * 1.35, c)
        c = np.where((((a) / 1.3) ** 2 + ((v + 4.2) / 1.7) ** 2 < 1)[:, None] & front[:, None], rgb(40, 34, 44), c)
        jaw = (v < -6.4) & (v > -10.6) & (a < 6.2) & front
        c = np.where(jaw[:, None], np.where((np.mod(u + 20, 2.5) < .7)[:, None], rgb(46, 42, 54), base * 1.06), c)
        return np.where(((np.abs(v + 8.4) < .5) & (a < 6.2) & front)[:, None], rgb(36, 32, 42), c)
    return mat


# ── Vestuario ── cada traje dice qué lleva; `dress` lo pone sobre el esqueleto.
SKIN, PALE, BROWN = (232, 174, 128), (240, 190, 148), (150, 98, 70)
LOOKS = {
    'soldado': dict(top=(122, 116, 96), legs=(116, 110, 92), boots=(44, 42, 46), vest=(92, 88, 74), scarf=(196, 40, 42), helmet=(98, 98, 94), face=face(SKIN, 'grim', 'gafas'), gun='ak', pack=(96, 92, 76), patch=(200, 44, 44)),
    'granadero': dict(top=(104, 92, 60), legs=(98, 88, 58), boots=(74, 48, 34), vest=(78, 72, 48), scarf=(196, 40, 42), helmet=(120, 98, 62), face=face(SKIN, 'grito'), gun='ak', pack=(88, 84, 52), patch=(200, 44, 44), mask=(188, 38, 40)),
    'guardia': dict(top=(62, 76, 124), legs=(58, 70, 114), boots=(36, 36, 46), vest=(48, 58, 98), helmet=(70, 88, 144), visor=(255, 158, 44), gun='escopeta', armor=(74, 92, 148), shield=(66, 80, 124), bulk=1.12),
    'jet': dict(top=(88, 90, 78), legs=(82, 84, 74), boots=(92, 56, 40), vest=(66, 66, 62), scarf=(196, 40, 42), helmet=(92, 94, 100), face=face(SKIN, 'grim'), gun='ak', jets=(62, 62, 70)),
    'alien': dict(top=(96, 96, 74), legs=(92, 90, 72), boots=(70, 66, 56), vest=(76, 78, 58), skin=(150, 116, 160), alien=(156, 120, 166), sleeves=(132, 84, 146), gun='plasma', pack=(88, 90, 66)),
    'capitan': dict(top=(98, 60, 120), legs=(92, 58, 112), boots=(196, 146, 60), vest=(110, 68, 132), skin=(150, 116, 160), alien=(148, 112, 162), armor=(214, 160, 66), cape=(110, 58, 132), gun='plasma', bulk=1.1),
    'zombi': dict(top=(92, 88, 58), legs=(84, 80, 56), boots=(98, 58, 40), skin=(158, 184, 154), helmet=(112, 104, 62), face=face((160, 188, 158), 'zombi', 'zombi'), torn=1, straps=(112, 70, 44), pack=(80, 80, 52), bare=1),
    'obrero': dict(top=(232, 118, 44), legs=(74, 72, 80), boots=(104, 64, 42), skin=(150, 178, 142), hat=(236, 178, 44), face=face((152, 180, 146), 'zombi', 'zombi'), torn=1, stripes=1, bare=1),
    'electrico': dict(top=(70, 74, 92), legs=(54, 58, 76), boots=(48, 46, 58), skin=(138, 168, 186), hair=(214, 226, 236), spikes=1, face=face((140, 172, 190), 'zombi', 'zombi'), torn=1, straps=(70, 60, 60), coils=(120, 220, 255), bare=1, slim=.9),
    'robot': dict(top=(150, 156, 170), legs=(140, 146, 160), boots=(98, 62, 44), helmet=(112, 108, 64), face=skull(), gun='pesada', metal=1, vest=(100, 98, 58), pack=(92, 94, 60)),
    'centinela': dict(top=(92, 98, 116), legs=(84, 90, 108), boots=(58, 60, 74), helmet=(80, 86, 106), face=skull((130, 136, 152), (255, 96, 40)), gun='gatling', metal=1, armor=(122, 60, 58), bulk=1.3, core=(255, 120, 50)),
    'oficinista': dict(top=(226, 228, 232), legs=(62, 70, 96), boots=(66, 44, 36), tie=(178, 48, 52), hair=(74, 48, 34), face=face(SKIN, 'miedo'), civil=1),
    'secretaria': dict(top=(176, 66, 92), legs=(54, 58, 82), boots=(58, 40, 40), hair=(92, 46, 34), tail=1, face=face(PALE, 'miedo', tone=(84, 44, 32)), civil=1, slim=.9),
    'estibador': dict(top=(240, 122, 40), legs=(78, 74, 80), boots=(108, 66, 42), hat=(240, 184, 46), face=face(SKIN, 'miedo'), stripes=1, civil=1, sleeves=(92, 92, 82)),
    'cocinera': dict(top=(40, 138, 128), legs=(70, 68, 78), boots=(176, 124, 72), hair=(44, 30, 30), curls=1, face=face(BROWN, 'miedo', tone=(34, 22, 22)), civil=1, slim=.94),
    'capataz': dict(top=(214, 160, 62), legs=(62, 82, 128), boots=(96, 60, 40), cap=(226, 168, 56), hair=(150, 150, 154), face=face(SKIN, 'miedo', tone=(150, 150, 154), beard=(168, 168, 172)), overall=(62, 82, 128), civil=1, bulk=1.08),
    'cap': dict(top=(116, 124, 74), legs=(112, 116, 72), boots=(128, 76, 48), vest=(94, 100, 62), hair=(112, 70, 44), spikes=1, band=(206, 40, 40), face=face(SKIN, 'grim', tone=(70, 42, 30)), gun='ak', pack=(98, 104, 60), bandless=1, bareArms=1),
    'policia': dict(top=(54, 66, 112), legs=(44, 52, 88), boots=(34, 32, 42), cap=(52, 64, 112), hair=(60, 40, 32), face=face(SKIN, 'grim'), vest=(40, 44, 62), gun='pistola', badge=1),
    'antidisturbios': dict(top=(50, 60, 98), legs=(44, 52, 86), boots=(34, 32, 42), helmet=(56, 70, 122), glass=1, face=face(SKIN, 'grim'), vest=(38, 42, 60), gun='escopeta', pack=(40, 44, 62), badge=1),
}
DARKGUN, WOOD, STEEL = (58, 58, 68), (150, 92, 52), (120, 126, 140)


def weapon(b, kind, f, spin=0):
    """Arma en su sistema: +z es la boca; el origen está en la empuñadura."""
    g, w, s = metal(DARKGUN, 3), cloth(WOOD, 5, .3, .2), metal(STEEL, 7)
    if kind == 'pistola':
        b.box(f.into(0, 0, 4), 3.4, 4.2, 13, g)
        b.box(f.into(0, -6, -.6), 3, 6.4, 4, cloth((60, 48, 44), 2))
        b.limb(f(0, 2.2, 10), f(0, 2.2, 12), 1.3, 1.3, shine((14, 12, 18)))
        return
    if kind == 'escopeta':
        b.limb(f(0, 3, 4), f(0, 3, 34), 2, 2, g)
        b.limb(f(0, .2, 6), f(0, .2, 28), 1.8, 1.8, g)
        b.limb(f(0, .4, 14), f(0, .4, 24), 3, 3, w)
        b.box(f.into(0, -1.6, -1), 4.4, 6, 14, g)
        b.limb(f(0, 0, -7), f(0, -3, -17), 2.4, 3.4, w)
        b.ball(f.into(0, 3, 35), 1.7, shine((10, 9, 14)))
        return
    if kind == 'plasma':
        a = metal((120, 122, 92), 5)
        b.limb(f(0, 2, -9), f(0, 2, 12), 4.4, 5, a)
        b.limb(f(0, 2, 12), f(0, 2, 24), 4.6, 3, metal((96, 98, 76), 6))
        for z in (3, 8, 13):
            b.s.tube(f(0, 2, z), f(0, 2, z + 1.8), 6.4, b.wrap(shine((84, 226, 244)), f), sides=14)
        b.ball(f.into(0, 2, 25), 3.2, shine((150, 250, 255)))
        b.box(f.into(0, -7, -1), 3.2, 7, 4.4, a)
        return
    if kind in ('pesada', 'gatling'):
        n = 6 if kind == 'gatling' else 3
        r = 4.2 if kind == 'gatling' else 2.7
        b.box(f.into(0, -4, -4), 9 if n == 6 else 7, 10, 18, metal((86, 90, 104), 4), taper=.94)
        for k in range(n):
            t = spin + k * TAU / n
            b.limb(f(r * math.cos(t), 1.6 + r * math.sin(t), 5), f(r * math.cos(t), 1.6 + r * math.sin(t), 29), 1.7, 1.7, g, sides=7)
        for z in (11, 26):
            b.s.tube(f(0, 1.6, z), f(0, 1.6, z + 2.4), r + 2.7, b.wrap(s, f), sides=14)
        b.limb(f(-7, -4, -2), f(-7, 2, -2), 5.4, 5.4, metal((96, 104, 70), 8))
        return
    b.limb(f(0, 2.4, 8), f(0, 2.4, 33), 1.3, 1.3, g)
    b.limb(f(0, 4.8, 9), f(0, 4.8, 19), 1.1, 1.1, g)
    b.box(f.into(0, -.4, 10), 4.4, 5, 11, w, taper=.86)
    b.box(f.into(0, -1.4, -2), 4.2, 6.6, 14, g, taper=.86)
    b.limb(f(0, 1, -9), f(0, -2.6, -21), 2.1, 3.1, w)
    b.limb(f(0, -1, 2), f(0, -8, 4), 2.3, 2.3, g)
    b.limb(f(0, -8, 4), f(0, -13, 8), 2.3, 2.1, g)
    b.box(f.into(0, 3, 30), 1.2, 4.6, 1.4, g)
    b.ball(f.into(0, 2.4, 34), 1.5, shine((10, 9, 14)))


def dress(b, name, pose):
    """Coloca el cuerpo según la pose y le pone el traje."""
    L = LOOKS[name]
    k, thin = L.get('bulk', 1.0), L.get('slim', 1.0)
    P = lambda key, default: pose.get(key, default)
    root = Frame(P('at', (0, 0, 0)), P('turn', np.eye(3)))
    hip = root.into(*P('hip', (0, 29, 0)), turn=ry(P('hipYaw', 0)) @ rx(P('hipPitch', 0)) @ rz(P('hipRoll', 0)))
    chest = hip.into(0, 3, 0, turn=ry(P('twist', 0)) @ rx(P('lean', 0)) @ rz(P('side', 0)))
    neck = chest.into(0, 25 * (1 if k < 1.2 else 1.06), 0)
    head = neck.into(0, 11.5, 1.5, turn=ry(P('headYaw', 0)) @ rx(P('headPitch', 0)) @ rz(P('headRoll', 0)))
    skin = L.get('skin', SKIN if name not in ('secretaria', 'cocinera') else PALE if name == 'secretaria' else BROWN)
    leather = cloth(L['boots'], 4, .3, 0)
    legs = metal(L['legs'], 3) if L.get('metal') else cloth(L['legs'], 3)
    top = metal(L['top'], 5) if L.get('metal') else cloth(L['top'], 5)
    r = 6.6 * k * thin
    # Piernas y botas.
    for i, sx in enumerate((-1, 1)):
        foot = P('feet', ((-7, 0, 0), (7, 0, 0)))[i]
        turn = P('toes', ((0, .18), (0, -.18)))[i]
        f = root.into(*foot, turn=ry(-turn[1] * 1.6) @ rx(turn[0]))
        ankle = f(0, 6.4, -1)
        h = hip(sx * 5.8 * k * thin, -1, 0)
        kn, an = joint(h, ankle, 13.6, 13.2, root.r @ V(sx * .22, .1, 1) if 'knees' not in pose else root.r @ np.array(pose['knees'][i], float))
        b.limb(h, kn, r, r * .84, legs, bulge=.1)
        b.limb(kn, an, r * .86, r * .74, legs, bulge=.12)
        if L.get('metal'):
            b.ball(Frame(kn, root.r), r * .92, metal((96, 100, 116), 9), rings=6, sides=10)
        elif not L.get('civil') and not L.get('torn'):
            b.ball(Frame(kn + root.r @ V(0, 0, 2.2), root.r), (r * .78, r * .72, r * .6), cloth(np.array(L['boots']) * 1.25, 8, .2, 0), rings=6, sides=10)
        elif L.get('torn'):
            b.ball(Frame(kn + root.r @ V(sx, 0, r * .56), root.r), (3, 3.6, 2.4), cloth(skin, 3, .2, 0), rings=5, sides=8)
        b.limb(an + root.r @ V(0, 2.4, 0), f(0, 4, -.6), 5.6 * k * thin, 5.4 * k * thin, leather)
        b.ball(f.into(0, 3.4, 3.6), (5.8 * k * thin, 3.9, 9.4), leather, rings=7)
        b.box(f.into(0, 0, 3.2), 10.2 * k * thin, 1.7, 17, cloth(np.array(L['boots']) * .55, 6, .1, 0))
    # Tronco, cinturón y equipo.
    w = 12.8 * k * thin
    b.rows(chest, [(-5, w * .80, 7.4 * k), (0, w * .82, 7.8 * k), (6, w * .84, 8 * k), (13, w * .96, 8.8 * k, .4), (20, w, 8.6 * k, .2), (24, w * .74, 6.6 * k), (27, w * .36, 4.4)], top)
    b.rows(hip, [(-4, w * .72, 6.8 * k), (0, w * .86, 8 * k), (3.4, w * .84, 8 * k)], legs)
    b.rows(hip, [(1.6, w * .9, 8.7 * k), (4.6, w * .9, 8.7 * k)], cloth((58, 46, 40), 9, .2, 0))
    b.box(hip.into(0, 1.3, 8.4 * k), 5, 3.8, 1.6, metal((206, 172, 92), 3))
    if L.get('vest'):
        v = cloth(L['vest'], 7, .3, .1)
        b.rows(chest, [(4, w * .88, 8.9 * k), (10, w * .96, 9.7 * k, .3), (17, w * .94, 9.8 * k, .3), (21.5, w * .72, 8.6 * k, .3)], v)
        for sx in (-1, 0, 1):
            b.box(chest.into(sx * 6.4 * k, 3.4, 9.2 * k), 5.4, 7, 3.4, cloth(np.array(L['vest']) * (1.12 if sx else .96), 8 + sx, .24, 0), taper=.9)
        for sx in (-1, 1):
            b.box(chest.into(sx * 6.6 * k, 16, 8.4 * k), 3.2, 8, 2.4, cloth(np.array(L['vest']) * .78, 4, .2, 0))
    if L.get('armor'):
        a = metal(L['armor'], 6)
        b.rows(chest, [(6, w * .82, 9 * k), (12, w * 1.0, 10.6 * k, .5), (19, w * .98, 10.4 * k, .4), (23, w * .7, 8.4 * k)], a)
    if L.get('core'):
        b.ball(chest.into(0, 13.4, 10.6 * k), (4.4, 4.4, 2.6), shine(L['core']))
    if L.get('straps'):
        for sx in (-1, 1):
            b.box(chest.into(sx * 6, 2, 7.6 * k), 2.8, 20, 2.2, cloth(L['straps'], 4, .2, 0))
    if L.get('bare'):
        b.ball(chest.into(0, 14, 5.4), (4.8, 7.6, 4.6), cloth(skin, 4, .24, 0), rings=6, sides=10)
    if L.get('stripes'):
        for y in (4.4, 13.6):
            b.rows(chest, [(y, w * .91, 9 * k), (y + 2.8, w * .97, 9.4 * k)], cloth((236, 232, 200), 3, .12, 0))
        b.box(chest.into(0, 0, 8.6), 1.6, 21, 1, cloth((90, 60, 40), 3, .1, 0))
    if L.get('overall'):
        b.rows(chest, [(-4, w * .87, 8.4 * k), (6, w * .9, 8.8 * k), (12, w * .64, 9.4 * k)], cloth(L['overall'], 6))
        for sx in (-1, 1):
            b.box(chest.into(sx * 6, 11, 8), 2.6, 12, 2, cloth(L['overall'], 7, .2, 0))
    if L.get('tie'):
        b.box(chest.into(0, 17, 8.2), 3.4, 4, 1.6, cloth(L['tie'], 3, .1, 0))
        b.box(chest.into(0, 3, 8.4), 4.2, 15, 1.2, cloth(L['tie'], 3, .1, 0), taper=.6)
    if L.get('badge'):
        b.ball(chest.into(6.4, 16.4, 10), (2, 2.3, .9), metal((236, 204, 108), 3), rings=4, sides=8)
    if L.get('patch'):
        b.ball(chest.into(-w * .98, 17, 4), (2.6, 3, 2.6), cloth(L['patch'], 3, .1, 0), rings=5, sides=8)
    if L.get('pack'):
        p = cloth(L['pack'], 9, .3, .1)
        b.box(chest.into(0, 2, -13), 19 * k, 19, 9, p, taper=.9)
        b.limb(chest(-8.5, 23.5, -12.5), chest(8.5, 23.5, -12.5), 3.6, 3.6, cloth(np.array(L['pack']) * .86, 4))
        for sx in (-1, 1):
            b.box(chest.into(sx * 5.4, 4, -18), 7, 8, 3, cloth(np.array(L['pack']) * 1.1, 5, .2, 0), taper=.9)
    if L.get('jets'):
        for sx in (-1, 1):
            m = metal(L['jets'], 4)
            b.limb(chest(sx * 9, -1, -11), chest(sx * 9, 21, -11), 5.6, 5.6, m, bulge=.08)
            b.limb(chest(sx * 9, -7, -11), chest(sx * 9, -3, -11), 5.4, 3.4, metal((120, 112, 110), 5))
            b.limb(chest(sx * 9, 14, -11), chest(sx * 9, 16, -11), 6.2, 6.2, cloth((196, 60, 44), 2, .1, 0))
    if L.get('coils'):
        for y in (4, 10, 16):
            b.s.ring(chest(0, y, 0), chest.r @ V(.001, 1, 0), w * .96, 1.1, b.wrap(shine(L['coils']), chest), steps=18, sides=5)
    if L.get('cape'):
        sway = P('sway', 0)
        rows = [[chest(x * (11 + 5 * q), 23 - 40 * q, -9 - 7 * q - 3 * math.sin(x * 2.4 + sway) * q) for x in np.linspace(-1, 1, 11)] for q in np.linspace(0, 1, 9)]
        b.s.grid(rows, b.wrap(cloth(L['cape'], 6, .3, .2), chest))
    # Cabeza.
    R = (12.4 * thin ** .5, 13, 12.2)
    b.limb(neck(0, -2, 0), neck(0, 4, .6), 5, 5, cloth(skin, 3, .2, 0) if not L.get('metal') else metal((90, 94, 108), 3))
    if L.get('scarf'):
        c = cloth(L['scarf'], 6, .3, .2)
        b.s.ring(neck(0, 1.6, .8), neck.r @ V(.001, 1, .16), 7.6, 3.4, b.wrap(c, neck), steps=16, sides=8)
        wave = P('sway', 0)
        tail = [neck(-7 - 4.4 * q, 1.5 + 1.6 * math.sin(wave + q * 1.1) - q * .8, -4 - 3.6 * q + 1.4 * math.cos(wave + q)) for q in range(5)]
        for q in range(4):
            b.limb(tail[q], tail[q + 1], 3.2 - .3 * q, 2.9 - .4 * q, c)
    if L.get('alien'):
        h = Frame(head(0, 3.6, 0), head.r)
        b.rows(h, [(-15.6, 3.2, 3.6, 3), (-12, 7, 7, 2.4), (-6, 11, 10.6, 1), (1, 15, 14, 0), (8, 16.6, 16, -1), (14, 14.6, 14.4, -1.6), (18.4, 9, 9, -2), (20, 2.4, 2.4, -2)], alien_face(L['alien']), sides=20, power=2.05)
        if L.get('armor'):
            b.s.ring(neck(0, 1, 0), neck.r @ V(.001, 1, .1), 9.4, 3, b.wrap(metal(L['armor'], 4), neck), steps=16, sides=7)
    else:
        if L.get('visor') is None:
            b.ball(head, R, L['face'], rings=12, sides=18)
            if not L.get('metal'):
                for sx in (-1, 1):
                    b.ball(head.into(sx * 12.2 * thin ** .5, -1.4, -.6), (2.2, 3.4, 2.6), cloth(skin, 3, .2, 0), rings=5, sides=8)
        hair = L.get('hair')
        if hair:
            m = cloth(hair, 8, .4, .3)
            b.ball(head.into(0, 1.4, -1.4), (13.6 * thin ** .5, 13.4, 13.2), m, lo=0, hi=1.24, rings=7, sides=18)
            b.ball(head.into(0, -1, -4), (13.4 * thin ** .5, 13, 10.6), m, rings=8, sides=16)
            if L.get('curls'):
                for q in range(17):
                    t, y = q * 2.4, 13.5 - q * .82
                    rr = math.sqrt(max(0, 1 - (y / 16) ** 2)) * 14.6
                    if math.sin(t) * rr > 6 and y < 7:
                        continue
                    b.ball(head.into(rr * math.cos(t), y, rr * math.sin(t) - 1), 5.2, cloth(np.array(hair) * (1 + .12 * (q % 3)), q, .3, 0), rings=5, sides=8)
            elif L.get('spikes'):
                for q in range(9):
                    t = -1.9 + q * .475
                    b.limb(head(8 * math.sin(t), 8.5 + 3 * math.cos(t), 2 - 3 * abs(t)), head(19 * math.sin(t), 11 + 13 * math.cos(t), -1 - 4 * abs(t)), 4.2, .8, m, sides=7, rings=3)
            else:
                for q in range(6):
                    b.ball(head.into(-9 + q * 3.7, 9.4 - abs(q - 2.5) * .8, 7.4 - abs(q - 2.5) * .7), (3.8, 3.4, 3.4), cloth(np.array(hair) * 1.14, q, .3, 0), rings=5, sides=8)
            if L.get('tail'):
                s = P('sway', 0)
                b.limb(head(0, 6, -11), head(3 * math.sin(s), 2, -20), 4, 5, m)
                b.limb(head(3 * math.sin(s), 2, -20), head(6 * math.sin(s), -11, -21), 5, 2.2, m)
        if L.get('band'):
            # Cinta roja con las dos puntas al viento: la señal de Cap.
            c, wave = cloth(L['band'], 5, .24, .1), P('sway', 0)
            b.rows(head, [(4.2, 13.4, 13.6, -.2), (8.4, 13, 13.2, -.3)], c, sides=18, power=2.05)
            for lift in (0, 1):
                tail = [head(-9 - 4.6 * q, 6 + 2.2 * math.sin(wave + q * 1.1 + lift) - q * (.6 + 1.5 * lift), -9.5 - 2.6 * q) for q in range(5)]
                for q in range(4):
                    b.limb(tail[q], tail[q + 1], 2.8 - .2 * q, 2.6 - .3 * q, c, sides=7, rings=2)
        shell = L.get('helmet') or L.get('hat') or L.get('cap')
        if shell:
            m = metal(shell, 5)
            if L.get('visor'):
                b.ball(head.into(0, .6, 0), (15.4, 15.6, 15.2), m, rings=12, sides=20)
                b.rows(head, [(-7.4, 11.2, 13.6, 1.6), (-3, 12.8, 14.6, 2), (4, 12.8, 14.6, 2), (7.6, 10.8, 13, 1.6)], shine(L['visor']))
                b.rows(head, [(3.6, 11.6, 14.9, 2), (5, 11.6, 14.9, 2)], shine((255, 214, 128)))
                for sx in (-1, 1):
                    b.limb(head(sx * 13.6, -1, 0), head(sx * 17, -1, 0), 5, 4.4, metal((52, 58, 86), 3))
            elif L.get('cap'):
                b.ball(head.into(0, 5, -.6), (14, 10.4, 13.8), m, lo=0, hi=1.6, rings=6, sides=18)
                if name == 'policia':
                    b.rows(head, [(9, 14.2, 13.8), (13, 17, 16.4, .8), (15.6, 15.6, 15, .4), (16.6, 6, 6)], m, sides=18, power=2.1)
                    b.ball(head.into(0, 11, 14.4), (2.6, 3, 1.2), metal((236, 206, 110), 3), rings=4, sides=8)
                b.rows(head, [(5.2, 12, 7.6, 11), (6.8, 12, 7.4, 10.6)], cloth(np.array(shell) * .62, 3, .1, 0), power=2.2)
            else:
                b.ball(head.into(0, 3.2, -.6), (17.2, 15.4, 17), m, lo=0, hi=1.5, rings=8, sides=20)
                b.s.ring(head(0, 3.9, -.4), head.r @ V(.001, 1, -.05), 16.8, 1.7, b.wrap(metal(np.array(shell) * .82, 4), head), steps=22, sides=6)
                if L.get('hat'):
                    b.rows(head, [(3.4, 9, 5, 15), (4.8, 9, 5, 14.6)], m, power=2.1)
                    b.limb(head(0, 15, 12), head(0, 18.4, -10), 1.7, 1.7, m)
                elif not L.get('metal'):
                    for sx in (-1, 1):
                        b.limb(head(sx * 13, 3, 3), head(sx * 7.6, -11.4, 6), 1.1, 1.1, cloth((66, 58, 50), 3, .1, 0), sides=5, rings=2)
            if L.get('glass'):
                b.rows(head, [(-6, 12.6, 14.4, 2.4), (6, 14, 15.6, 2.4)], cloth((150, 196, 226), 3, .1, 0)) if False else None
        if L.get('mask'):
            b.rows(head, [(-12, 7, 8, 2.4), (-8, 11.4, 11.6, 1.6), (-4.4, 12.6, 13, .9)], cloth(L['mask'], 6, .3, .2))
    # Brazos y arma.
    sleeves = cloth(L['sleeves'], 6) if L.get('sleeves') else top
    gun = P('gun', None)
    hands = [np.array(h, float) for h in P('hands', ((-13, 30, 6), (13, 30, 6)))]
    hands = [root(*h) for h in hands]
    if gun is not None and L.get('gun'):
        at, d = gun
        z = unit(root.r @ np.array(d, float))
        x = unit(np.cross(root.r @ V(0, 1, 0), z))
        g = Frame(root(*at), np.column_stack([x, np.cross(z, x), z]) * P('big', 1.12))
        weapon(b, L['gun'], g, P('spin', 0))
        grip = {'pistola': (-1.6, -3.4, 1.4)}.get(L['gun'], (1, -.4, 12.6))
        hands = [g(*(grip if L['gun'] != 'pistola' else grip)), g(.4, -3.4, -1)]
    fist = cloth(skin, 5, .2, 0) if L.get('civil') or L.get('skin') else cloth((50, 48, 54), 5, .2, 0)
    if name in ('policia', 'cap'):
        fist = cloth(skin, 5, .2, 0)
    if L.get('metal'):
        fist = metal((120, 126, 142), 6)
    poles = P('elbows', ((-1, -.9, -.2), (1, -.9, -.2)))
    for i, sx in enumerate((-1, 1)):
        sh = chest(sx * (w + 1.4), 19.4, 0)
        el, ha = joint(sh, hands[i], 12.6, 12.4, root.r @ np.array(poles[i], float))
        rr = 5 * k * thin
        b.limb(sh, el, rr * 1.1, rr * .94, sleeves, bulge=.08)
        low = cloth(skin, 6, .2, 0) if (L.get('bareArms') or L.get('torn') or (L.get('civil') and not L.get('sleeves') and name != 'oficinista')) else sleeves
        b.limb(el, ha, rr * .92, rr * .74, low, bulge=.1)
        if L.get('armor') or name in ('robot',):
            b.ball(Frame(sh + chest.r @ V(sx * 1.4, 1.4, 0), chest.r), (rr * 1.7, rr * 1.4, rr * 1.7), metal(L.get('armor', (104, 100, 62)), 7), rings=7, sides=12)
        d = unit(ha - el)
        b.ball(Frame(ha + d * 2.4, np.eye(3)), (4.7 * k ** .5, 4.6, 4.8), fist, rings=6, sides=10)
        if L.get('torn') or P('open', False):
            side = unit(np.cross(d, V(0, 0, 1)) + 1e-6)
            for q in (-1, 0, 1):
                b.limb(ha + d * 4 + side * q * 2.4, ha + d * 9 + side * q * 3.8 + V(0, -.8, 1), 1.5, 1, fist, sides=6, rings=2)
    if L.get('shield') and pose.get('shield'):
        at, d = pose['shield']
        f = Frame(root(*at), root.r @ ry(d))
        m = metal(L['shield'], 9)
        rows = [[f(x * 11, y, 3.4 - 3.4 * x * x) for x in np.linspace(-1, 1, 9)] for y in (40, 39, 28, 14, 1, 0)]
        b.s.grid(rows, b.wrap(m, f))
        b.box(f.into(0, 27, 3.2), 13, 5, 1, shine((255, 190, 96)))
        for y in (3, 36):
            b.box(f.into(0, y, 2.8), 19, 1.6, 1.2, metal((150, 160, 186), 3))
    return head


# ── Movimientos ── cada función recibe t (0 a 1) y devuelve la pose y el giro de cámara.
def stride(t, reach=12, lift=8, wide=5.6, lean=.2):
    a = t * TAU
    feet, toes = [], []
    for i, sx in enumerate((-1, 1)):
        p = a + i * math.pi
        up = max(0, math.cos(p))
        feet.append((sx * wide, lift * up ** 1.2, reach * math.sin(p)))
        toes.append((.55 * max(0, -math.sin(p)) * (up > 0 or 1) * (1 if math.cos(p) > -.4 else .3), .06 * -sx))
    return dict(feet=feet, toes=toes, hip=(0, 28.4 + 1.7 * abs(math.sin(a)), 0), hipYaw=.16 * math.sin(a), twist=-.26 * math.sin(a), lean=lean, sway=a * 1.0)


def hold(x=3, y=44, z=11, d=(-.62, -.28, .62)):
    return dict(gun=((x, y, z), d))


AIM = dict(feet=((-9, 0, 8), (8, 0, -7)), toes=((0, .1), (0, -.45)), hip=(0, 27.4, 0), hipYaw=-.42, twist=.16, lean=.1, headYaw=.24, headRoll=-.08, headPitch=.04, gun=((9.4, 44.4, 11), (-.24, -.16, 1)), elbows=((-1, -1.5, .1), (1, -.45, -.2)))
CROUCH = dict(feet=((-9, 0, 9), (9, 0, -8)), toes=((0, .1), (.5, -.3)), hip=(0, 15.5, -1), hipYaw=-.36, twist=.1, lean=.34, headYaw=.2, headPitch=-.12, gun=((6, 30, 12), (-.5, -.16, .8)), elbows=((-1, -.7, .1), (1, -.55, -.2)))


def between(a, b, t):
    if isinstance(a, (tuple, list)):
        return tuple(between(x, y, t) for x, y in zip(a, b))
    return a + (b - a) * t


def tween(a, b, t):
    out = dict(a)
    for key in b:
        out[key] = between(a[key], b[key], t) if key in a and key not in ('turn', 'open') else b[key]
    return out


def shielded(name, pose, at=(-10, 18, 17), d=.16):
    if name == 'guardia':
        pose['shield'] = (at, d)
    return pose


def run(t, name):
    p = stride(t, 13, 9)
    p.update(hold(4, 43 + 1.4 * math.sin(t * TAU * 2), 9, (-.3, -.42, .84)))
    return shielded(name, p, (-9, 17, 14)), 64


def advance(t, name):
    p = stride(t, 9, 6.5, 6, .12)
    p.update(gun=((9.2, 43 + .9 * math.sin(t * TAU * 2), 11), (-.24, -.16, 1)), elbows=AIM['elbows'], headYaw=.06, headRoll=-.06)
    return shielded(name, p), 8


def aim(t, name):
    s = math.sin(t * TAU)
    p = dict(AIM, hip=(0, 27.4 + .5 * s, 0), sway=t * TAU)
    p['gun'] = ((9.4 + .3 * math.cos(t * TAU), 44.4 + .8 * s, 11), (-.24, -.16, 1))
    return shielded(name, p), 0


def fire(t, name):
    k = math.exp(-t * 4) * (1 if t > 0 else .9)
    p = dict(AIM, lean=.1 - .16 * k, headPitch=.04 - .1 * k, sway=t * 3, spin=t * TAU / 3)
    p['gun'] = ((9.4, 44.4 + 1.8 * k, 11 - 5 * k), (-.24, -.16 + .12 * k, 1))
    return shielded(name, p), 0


def rise(t, name):
    k = sm(t)
    p = tween(CROUCH, AIM, k)
    p['sway'] = t * 4
    return shielded(name, p), 0


def hit(t, name):
    k = math.sin(min(1, t * 1.15) * math.pi)
    p = tween(AIM, dict(AIM, lean=-.34, side=.24, twist=.5, headPitch=-.36, headYaw=-.3, hip=(2, 26, -3), gun=((8, 41, 9), (.5, .34, .8))), k)
    p['sway'] = t * 6
    return shielded(name, p, (-12, 16, 13), .5), 0


FLUNG = ((-26, 52, 6), (26, 54, 4))


def die_back(t, name):
    """Cae de espaldas: primero el golpe, luego el cuerpo entero y un rebote corto."""
    a = sm(min(1, t / .28))
    f = min(1, max(0, (t - .18) / .5)) ** 1.8
    bounce = math.sin(max(0, min(1, (t - .68) / .2)) * math.pi) * .07
    ang = -(math.pi / 2 - .04) * f + bounce
    p = dict(feet=((-8, 0, 6 - 3 * f), (9, 2 * a, 5)), toes=((.1, .3), (.2, -.4)), hip=(0, lerp(27, 20, a) + 9 * f, -5 * a), lean=lerp(.1, -.25, a) * (1 - f) + .06 * f, side=.1 * math.sin(t * 7) * (1 - f), headPitch=lerp(0, -.4, a) * (1 - .8 * f), headRoll=.2 * f,
             hands=between(((-12, 46, 14), (12, 46, 12)), FLUNG, a), elbows=((-1, .1, .3), (1, .1, .3)), sway=t * 7, open=True)
    p['turn'] = rx(ang)
    p['at'] = (0, 15 * f + 4 * math.sin(math.pi * f), -4 * f)
    return p, 18


def die_side(t, name):
    """Se dobla, cae de rodillas y se vuelca hacia un lado."""
    a = sm(min(1, t / .34))
    f = min(1, max(0, (t - .36) / .4)) ** 1.7
    bounce = math.sin(max(0, min(1, (t - .76) / .18)) * math.pi) * .06
    p = dict(feet=((-7, 0, -8 * a), (7, 0, -9 * a)), toes=((.9 * a, .1), (.9 * a, -.1)), hip=(0, lerp(28, 15.5, a), 2 * a), lean=lerp(0, .5, math.sin(min(1, t / .5) * math.pi)) + .16 * f, headPitch=.5 * a * (1 - .5 * f), headRoll=.3 * f, twist=.3 * a,
             hands=between(((-12, 44, 13), (12, 44, 13)), ((-3, 32, 13), (5, 33, 13)), a), knees=((-.2, -.2, 1), (.2, -.2, 1)), sway=t * 6)
    p['turn'] = rz(-(math.pi / 2 - .12) * f + bounce)
    p['at'] = (-9 * f, 9 * f + 2 * math.sin(math.pi * f), 0)
    return p, 24


def throw(t, name):
    w = sm(min(1, t / .5))
    s = sm(max(0, (t - .5) / .22))
    e = sm(max(0, (t - .72) / .28))
    back, front = (17, 64, -13), (10, 50, 24)
    hand = between(between((13, 36, 8), back, w), front, s)
    hand = between(hand, (12, 36, 8), e)
    p = dict(feet=((-8, 0, 8 + 3 * s * (1 - e)), (8, 0, -8)), toes=((0, .1), (.3 * s * (1 - e), -.4)), hip=(0, 27, 3 * s * (1 - e)), twist=lerp(lerp(0, -.75, w), .5, s) * (1 - e), lean=lerp(lerp(.05, -.16, w), .34, s) * (1 - e) + .05 * e,
             headYaw=lerp(lerp(0, .6, w), -.3, s) * (1 - e), hands=(between(between((-13, 36, 9), (-13, 52, 17), w), (-15, 34, 4), s), hand), sway=t * 5, open=True)
    return p, 4


def drop(t, name):
    """Salta desde lo alto: brazos arriba, encoge al tocar suelo y se endereza."""
    air = 1 - sm((t - .35) / .1)
    land = math.sin(max(0, min(1, (t - .38) / .62)) * math.pi)
    p = tween(AIM, dict(CROUCH, hip=(0, 14, 0)), land)
    if air > 0:
        p = tween(p, dict(feet=((-8, 3, 5), (8, -1, -4)), toes=((.5, .1), (.6, -.1)), hip=(0, 28, 0), lean=.05, gun=((8, 54, 9), (-.4, .5, .7)), twist=.1, hipYaw=-.2, headPitch=.3, headYaw=.1), air)
    p['sway'] = t * 8
    return shielded(name, p), 8


def hover(t, name):
    a = t * TAU
    return dict(feet=((-6, 5 + 1.4 * math.sin(a), -5), (6, 2 + 1.4 * math.sin(a + 1.2), -8)), toes=((.75, .1), (.85, -.1)), hip=(0, 29 + 1.2 * math.sin(a), 0), lean=.16, hipYaw=-.3, twist=.12, headYaw=.2, headRoll=-.06, gun=((9.4, 45 + 1.2 * math.sin(a + .5), 11), (-.24, -.24, 1)), elbows=AIM['elbows'], sway=a * 2), 0


def hover_fire(t, name):
    p, y = hover(.3, name)
    k = math.exp(-t * 4)
    p.update(gun=((9.4, 46 + 1.4 * k, 11 - 4 * k), (-.24, -.24 + .1 * k, 1)), lean=.16 - .14 * k, sway=t * 4)
    return p, y


def glide(t, name):
    p, _ = hover(t, name)
    p.update(lean=.5, hipPitch=.24, gun=((4, 44, 10), (-.3, -.36, .84)))
    return p, 66


def spiral(t, name):
    p = dict(feet=((-9, 4, -4 + 6 * math.sin(t * 9)), (10, 7, 3 * math.cos(t * 8))), toes=((.6, .2), (.3, -.3)), hip=(0, 29, 0), lean=-.3, hands=((-24, 50 + 4 * math.sin(t * 14), 2), (25, 54 + 4 * math.cos(t * 12), 0)), elbows=((-1, .3, 0), (1, .3, 0)), headPitch=-.3, sway=t * 12, open=True)
    r = rz(t * 5.4) @ rx(-.5 * t)
    p['turn'] = r
    p['at'] = tuple(V(0, 42, 0) - r @ V(0, 42, 0))
    return p, 15


def shamble(t, name):
    a = t * TAU
    p = stride(t, 8.5, 4, 6.5, .22)
    p.update(hip=(1.8 * math.sin(a), 26.6 + .9 * abs(math.sin(a)), 0), side=.16 * math.sin(a), headRoll=.22 * math.sin(a + .6), headPitch=-.12, hands=((-9 + 2 * math.sin(a), 47 + 3 * math.sin(a * 2), 27), (11 + 2 * math.sin(a), 42 + 3 * math.cos(a * 2), 24)), elbows=((-1, -.8, 0), (1, -.8, 0)), open=True)
    return p, 8


def lunge(t, name):
    a = t * TAU
    p = stride(t, 14, 10, 6, .5)
    p.update(headPitch=-.44, headRoll=.12 * math.sin(a), hands=((-12, 42 + 7 * math.sin(a), 24 + 6 * math.cos(a)), (12, 42 - 7 * math.sin(a), 24 - 6 * math.cos(a))), elbows=((-1, -.4, 0), (1, -.4, 0)), open=True)
    return p, 6


def claw(t, name):
    w = sm(min(1, t / .45))
    s = sm(max(0, (t - .45) / .18))
    e = sm(max(0, (t - .7) / .3))
    r = between(between((12, 44, 22), (22, 68, -2), w), (-6, 34, 29), s)
    p = dict(feet=((-8, 0, 5 + 8 * s * (1 - e)), (8, 0, -6)), toes=((0, .1), (.35 * s, -.3)), hip=(0, 26.5 - 1.6 * s, 4 * s * (1 - e)), lean=lerp(lerp(.2, -.1, w), .5, s) * (1 - e) + .2 * e, twist=lerp(lerp(0, -.6, w), .55, s) * (1 - e), headPitch=-.2, headRoll=.16 * math.sin(t * 6),
             hands=((-10, 46, 24 - 4 * w), between(r, (12, 44, 22), e)), elbows=((-1, -.7, 0), (1, .1, -.2)), open=True, sway=t * 5)
    return p, 4


def climb(t, name):
    """Sale de abajo: manos al borde, cabeza, impulso y en pie. La base recorta lo que falta por salir."""
    k = sm(t / .55)
    u = sm((t - .5) / .5)
    p = tween(dict(feet=((-7, 0, 2), (7, 0, 2)), toes=((0, .1), (0, -.1)), hip=(0, 28, 0), lean=.3, headPitch=-.36, hands=((-16, 58, 20), (16, 56, 20)), headRoll=0, elbows=((-1, .1, 0), (1, .1, 0))), dict(hip=(0, 26.6, 0), lean=.22, headPitch=-.12, hands=((-9, 47, 27), (11, 42, 24)), elbows=((-1, -.8, 0), (1, -.8, 0))), u)
    p['at'] = (0, -74 * (1 - k), 0)
    p.update(headRoll=.2 * math.sin(t * 9), open=True, sway=t * 5)
    return p, 6


def recoil(t, name):
    k = math.sin(min(1, t * 1.1) * math.pi)
    p, y = shamble(.2, name)
    return tween(p, dict(lean=-.36, side=-.3, headPitch=-.5, headRoll=-.4, twist=.5, hip=(-3, 25.6, -4), hands=((-22, 46, 6), (20, 52, 10)), feet=((-9, 0, -3), (9, 0, 5))), k), y


def flee(t, name):
    a = t * TAU
    p = stride(t, 14, 10, 5, .24)
    p.update(hands=((-10, 42 + 5 * math.sin(a), 10 - 12 * math.sin(a)), (10, 42 - 5 * math.sin(a), 10 + 12 * math.sin(a))), elbows=((-1, -.6, -.7), (1, -.6, -.7)), headPitch=-.08, headYaw=-.5)
    return p, 62


def surrender(t, name):
    a = t * TAU
    return dict(feet=((-7, 0, 1), (7, 0, 1)), toes=((0, .2), (0, -.2)), hip=(.7 * math.sin(a), 27.6 + .5 * math.sin(a * 2), 0), side=.05 * math.sin(a), hands=((-18 + 1.6 * math.sin(a * 2), 73 + 1.6 * math.sin(a * 2 + 1), 6), (18 + 1.6 * math.sin(a * 2 + 2), 73 + 1.6 * math.cos(a * 2), 6)), elbows=((-1, -.2, .1), (1, -.2, .1)), headPitch=-.04, headYaw=.16 * math.sin(a), open=True, sway=a), 0


def cower(t, name):
    a = t * TAU
    s = .7 * math.sin(a * 3)
    return dict(feet=((-7, 0, 4), (7, 0, 2)), toes=((.1, .2), (.3, -.2)), hip=(s * .4, 13.6, -4), lean=.62, headPitch=-.36, hands=((-13, 47 + s, 13), (13, 47 - s, 13)), elbows=((-1, -.7, .4), (1, -.7, .4)), headRoll=.06 * math.sin(a * 2), open=True, sway=a), 0


def wave(t, name):
    a = t * TAU
    return dict(feet=((-6.5, 0, 1), (6.5, 0, 1)), toes=((0, .2), (0, -.2)), hip=(0, 28.4 + 1.2 * abs(math.sin(a)), 0), hands=((-14, 31, 5), (20 + 5 * math.sin(a * 2), 72, 7)), elbows=((-1, -.5, -.3), (1, -.2, 0)), headRoll=.1, headYaw=-.1, open=True, sway=a), 0


def tumble(t, name):
    """El inocente al que le da un disparo: cae sentado y se queda en el suelo. Sin sangre."""
    a, b = sm(t / .4), sm((t - .35) / .35)
    p = tween(dict(feet=((-7, 0, 2), (7, 0, 2)), toes=((0, .2), (0, -.2)), hip=(0, 28, 0), lean=-.1, headPitch=0, hands=((-13, 46, 13), (12, 46, 13)), headRoll=0, elbows=((-1, -.6, 0), (1, -.6, 0))), dict(feet=((-9, 1, 17), (9, 1, 15)), toes=((-.7, .3), (-.7, -.3)), hip=(0, 8.6, -7), lean=-.3, headPitch=.2, headRoll=.25), a)
    p['hands'] = between(((-13, 46, 13), (12, 46, 13)), ((-17, 4, -10), (4, 27, 8)), a)
    p['side'] = .1 * b
    return p, 14


# ── Cap Dollar en la llegada y en el final ──
def rope(t, name):
    """Baja por la cuerda del helicóptero con las botas cruzadas."""
    a = t * TAU
    return dict(feet=((-3, 6 + math.sin(a), 6), (4, 2 + math.sin(a), 8)), toes=((.5, .5), (.6, -.5)), hip=(1.6 * math.sin(a), 27, -2), side=.05 * math.sin(a), lean=.06, headPitch=.12, headYaw=.3 * math.sin(a), hands=((-1.5, 72 + 1.4 * math.sin(a), 9), (1.5, 63 - 1.4 * math.sin(a), 10)), elbows=((-1, -.5, .2), (1, -.7, .2)), sway=a), 158


def touch(t, name):
    """Suelta la cuerda, amortigua el salto y coge el fusil."""
    k = math.sin(min(1, t * 1.25) * math.pi) ** .8
    p = tween(dict(feet=((-8, 0, 5), (8, 0, -5)), toes=((0, .1), (.1, -.2)), hip=(0, 28, 0), lean=.1, headPitch=0, hands=((-13, 32, 6), (13, 34, 6)), elbows=((-1, -.6, -.4), (1, -.6, -.4))), dict(feet=((-11, 0, 9), (10, 0, -9)), hip=(0, 13, 0), lean=.62, headPitch=-.3, hands=((-16, 8, 14), (20, 34, -10))), k)
    p['sway'] = t * 9
    return p, 168


def sprint(t, name):
    return run(t, name)[0], 180


def ready(t, name):
    s = math.sin(t * TAU)
    return dict(feet=((-8, 0, 3), (9, 0, -4)), toes=((0, .2), (0, -.3)), hip=(0, 28.2 + .5 * s, 0), twist=.05 * s, lean=.04, headYaw=.12 * s, hands=((-14, 27 + .8 * s, 5), (14, 27 - .8 * s, 5)), elbows=((-1, -.4, -.6), (1, -.4, -.6)), sway=t * TAU), 176


def stroll(t, name):
    a = t * TAU
    p = stride(t, 9, 5, 5.6, .06)
    p.update(hands=((-14, 28, 5 - 8 * math.sin(a)), (14, 28, 5 + 8 * math.sin(a))), elbows=((-1, -.4, -.7), (1, -.4, -.7)))
    return p, 180


def lift_key(t, name):
    """Se agacha, recoge la llave y la levanta por encima de la cabeza."""
    d, u = sm(min(1, t / .36)), sm(max(0, (t - .46) / .4))
    p = tween(dict(feet=((-8, 0, 3), (9, 0, -4)), toes=((0, .2), (0, -.3)), hip=(0, 28, 0), lean=.04, headPitch=0, hands=((-14, 27, 5), (14, 27, 5)), elbows=((-1, -.4, -.6), (1, -.4, -.6)), twist=0), dict(feet=((-9, 0, 10), (9, 0, -7)), toes=((0, .1), (.5, -.2)), hip=(0, 13, 0), lean=.66, headPitch=-.1, hands=((-12, 17, 12), (9, 6, 20)), twist=.2), d * (1 - u))
    p['hands'] = (between(p['hands'][0], (-17, 25, 2), u), between(p['hands'][1], (13, 78, 6), u))
    p['headPitch'] = between(p['headPitch'], -.34, u)
    p.update(open=u < .2, sway=t * 7)
    return p, lerp(196, 336, sm(max(0, (t - .3) / .45)))


def triumph(t, name):
    a = t * TAU
    p, _ = lift_key(1, name)
    p.update(hip=(0, 28 + .6 * math.sin(a), 0), sway=7 + a, headYaw=.1 * math.sin(a))
    p['hands'] = ((-17, 25 + .6 * math.sin(a), 2), (13, 78 + .9 * math.sin(a), 6))
    return p, 336


def behind(fn, turn=180):
    return lambda t, name: (fn(t, name)[0], fn(t, name)[1] + turn)


GUN = [('run', run, 16, 1), ('advance', advance, 16, 1), ('aim', aim, 12, 1), ('fire', fire, 6, 0), ('rise', rise, 8, 0), ('hit', hit, 7, 0), ('back', die_back, 18, 0), ('side', die_side, 18, 0), ('throw', throw, 15, 0), ('drop', drop, 12, 0)]
JET = [('aim', hover, 14, 1), ('fire', hover_fire, 6, 0), ('run', glide, 14, 1), ('hit', hit, 7, 0), ('back', spiral, 23, 0)]
DEAD = [('advance', shamble, 24, 1), ('run', lunge, 16, 1), ('claw', claw, 16, 0), ('rise', climb, 20, 0), ('hit', recoil, 8, 0), ('back', die_back, 18, 0), ('side', die_side, 18, 0)]
CIVIL = [('run', flee, 16, 1), ('aim', surrender, 16, 1), ('cower', cower, 16, 1), ('wave', wave, 16, 1), ('back', tumble, 16, 0)]
COP = [('aim', behind(aim, 172), 12, 1), ('fire', behind(fire, 172), 6, 0), ('rise', behind(rise, 172), 8, 0), ('run', run, 16, 1), ('side', die_side, 16, 0), ('wave', wave, 16, 1)]
SHEETS = {'soldado': [('soldado', GUN)], 'granadero': [('granadero', GUN)], 'guardia': [('guardia', GUN)], 'jet': [('jet', JET)], 'alien': [('alien', GUN)], 'capitan': [('capitan', GUN)], 'zombi': [('zombi', DEAD)], 'obrero': [('obrero', DEAD)], 'electrico': [('electrico', DEAD)], 'robot': [('robot', GUN)], 'centinela': [('centinela', GUN)],
          'civiles': [(n, CIVIL) for n in ('oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz')], 'policias': [('policia', COP), ('antidisturbios', COP)],
          'cap': [('cap', [('rope', rope, 16, 1), ('land', touch, 16, 0), ('run', sprint, 16, 1), ('aim', ready, 16, 1), ('walk', stroll, 20, 1), ('lift', lift_key, 28, 0), ('triumph', triumph, 16, 1)])]}


def cell(job):
    name, move, t = job
    fn = dict((m[0], m[1]) for m in (GUN + JET + DEAD if False else MOVES[name]))[move]
    pose, yaw = fn(t, name)
    b = Body(yaw=yaw)
    dress(b, name, pose)
    return np.array(b.s.finish(64))


MOVES = {name: moves for sheet in SHEETS.values() for name, moves in sheet}


def jobs(sheet):
    out, index = [], {}
    for name, moves in SHEETS[sheet]:
        for move, _, n, loop in moves:
            index.setdefault(name, {})[move] = [len(out), n, loop]
            out += [(name, move, i / n if loop else i / (n - 1)) for i in range(n)]
    return out, index


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['muestra']:
        picks = [(n, m[0], q) for n in args[1:] for m in MOVES[n] for q in ((.0, .3, .6, .95) if len(args) < 4 else (.35,))]
        with Pool(14) as pool:
            cells = pool.map(cell, picks, chunksize=1)
        cols = 12
        page = Image.new('RGB', (cols * CELL, -(-len(cells) // cols) * CELL), (104, 100, 118))
        for i, a in enumerate(cells):
            im = Image.fromarray(a)
            page.paste(im, (i % cols * CELL, i // cols * CELL), im)
        page.save(Path(os.environ['S']) / 'tropa.png')
        sys.exit()
    names = args or list(SHEETS)
    atlas = HERE.parent.parent / 'puerto-atlas.js'
    data = {}
    if atlas.exists():
        text = atlas.read_text(encoding='utf8')
        data = json.loads(text[text.index('/*{*/') + 5:text.index('/*}*/')])
    with Pool(max(2, (os.cpu_count() or 8) - 4)) as pool:
        for sheet in names:
            todo, index = jobs(sheet)
            cells = pool.map(cell, todo, chunksize=2)
            page = Image.new('RGBA', (COLS * CELL, -(-len(cells) // COLS) * CELL))
            for i, a in enumerate(cells):
                page.paste(Image.fromarray(a), (i % COLS * CELL, i // COLS * CELL))
            page.save(HERE / f'puerto-{sheet}.webp', 'WEBP', lossless=True, quality=90, method=4)
            for name, moves in index.items():
                data[name] = dict(sheet=sheet, moves=moves)
            print(sheet, len(cells), page.size, (HERE / f'puerto-{sheet}.webp').stat().st_size, flush=True)
    body = json.dumps(data, separators=(',', ':'), sort_keys=True)
    atlas.write_text("(function(root){\n  'use strict';\n  // Lo escribe assets/sprites/build-puerto-tropa.py: primer cuadro, cuántos son y si se repite.\n  const api=/*{*/" + body + "/*}*/;\n  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoAtlas=api;\n})(typeof window!=='undefined'?window:globalThis);\n", encoding='utf8', newline='\n')
