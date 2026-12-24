"""El reparto visto de frente y de espaldas, dibujado pieza a pieza con `tinta.py`.

`LOOKS` dice qué lleva cada personaje, `Doll` prepara sus piezas una sola vez y `draw` las coloca según la
pose. Las funciones de movimiento reciben t (0 a 1) y devuelven el lienzo del cuadro.
"""
import math
import numpy as np
from marioneta import K, N, X, Y, CX, BASE, TAU, over, move, sm, lerp, smooth
from tinta import Piece, place, oval, area, INK

SKIN, PALE, BROWN = (232, 158, 102), (240, 172, 122), (192, 122, 78)
DARK, GUN, WOOD, STEEL = (14, 13, 20), (66, 66, 76), (156, 92, 50), (150, 156, 170)
CYAN = (90, 235, 255)
mul = lambda c, k: tuple(min(255, v * k) for v in c)

LOOKS = {
    'soldado': dict(top=(150, 142, 112), legs=(142, 134, 106), boots=(56, 54, 60), vest=(100, 95, 76), helmet=(112, 112, 108), face='gafas', scarf=(200, 34, 34), gun='ak', glove=(58, 56, 60), pack=(104, 98, 78)),
    'granadero': dict(top=(128, 108, 72), legs=(120, 100, 66), boots=(74, 52, 40), vest=(92, 78, 52), helmet=(134, 110, 72), face='gafas', mask=(200, 34, 34), gun=None, glove=(58, 50, 48), pack=(104, 86, 56), grenades=1, band=(200, 34, 34)),
    'guardia': dict(top=(66, 82, 138), legs=(62, 76, 128), boots=(44, 44, 56), vest=(52, 62, 104), dome=(74, 94, 156), visor=(255, 164, 44), gun='escopeta', glove=(46, 46, 58), armor=(78, 98, 160), shield=(74, 90, 140), wide=1.1),
    'jet': dict(top=(150, 142, 112), legs=(142, 134, 106), boots=(88, 58, 42), vest=(92, 90, 80), helmet=(104, 106, 114), face='firme', scarf=(200, 34, 34), gun='ak', glove=(58, 56, 60), jets=(78, 78, 90)),
    'alien': dict(top=(112, 112, 80), legs=(106, 104, 78), boots=(96, 96, 72), vest=(88, 88, 62), alien=(178, 138, 196), skin=(178, 138, 196), sleeve=(150, 98, 168), gun='plasma', pack=(104, 104, 74)),
    'capitan': dict(top=(116, 70, 146), legs=(108, 66, 138), boots=(224, 164, 60), vest=(92, 54, 118), alien=(170, 130, 190), skin=(170, 130, 190), armor=(232, 172, 66), cape=(120, 58, 150), gun='plasma', wide=1.14, belt=(224, 164, 60)),
    'zombi': dict(top=(112, 108, 66), legs=(102, 98, 62), boots=(128, 76, 48), helmet=(134, 126, 74), face='zombi', skin=(164, 192, 156), torn=1, bare=1, straps=(128, 78, 48), pack=(98, 98, 62)),
    'obrero': dict(top=(238, 108, 34), legs=(92, 88, 92), boots=(136, 84, 52), hat=(246, 184, 32), face='zombi', skin=(156, 184, 146), sleeve=(118, 116, 88), torn=1, stripes=1, bare=0),
    'electrico': dict(top=(52, 84, 92), legs=(78, 72, 84), boots=(122, 72, 46), hair=(52, 42, 42), wild=1, face='zombi', skin=(150, 178, 166), torn=1, bare=1, straps=(110, 70, 48), volts=1, tail=(46, 74, 82)),
    'robot': dict(top=(150, 156, 170), legs=(146, 152, 166), boots=(82, 82, 94), vest=(94, 96, 66), skull=(186, 190, 202), face='craneo', gun='pistolas', glove=(150, 156, 170), metal=1),
    'oficinista': dict(top=(116, 134, 166), legs=(136, 100, 74), boots=(84, 60, 50), hair=(82, 58, 44), face='miedo', short=1, buttons=1, belt=(74, 46, 34)),
    'secretaria': dict(top=(156, 48, 54), legs=(76, 96, 136), boots=(108, 68, 54), hair=(96, 56, 44), ponytail=1, face='miedo', skin=PALE, short=1, shirt=(244, 226, 196)),
    'estibador': dict(top=(244, 104, 28), legs=(92, 86, 88), boots=(150, 90, 54), hat=(250, 188, 34), face='miedo', stripes=1, short=1, sleeve=(126, 124, 96)),
    'cocinera': dict(top=(30, 136, 126), legs=(90, 90, 98), boots=(206, 144, 74), hair=(66, 48, 42), curls=1, face='miedo', skin=BROWN, short=1, shirt=(244, 230, 206)),
    'capataz': dict(top=(224, 162, 48), legs=(74, 94, 136), boots=(136, 82, 52), cap=(228, 160, 40), hair=(170, 170, 174), face='miedo', beard=(176, 176, 180), overall=(74, 94, 136), short=1),
    'policia': dict(top=(56, 72, 124), legs=(50, 62, 106), boots=(48, 46, 58), police=(54, 70, 124), hair=(92, 60, 44), face='firme', vest=(58, 60, 72), gun='pistola', badge=1, short=1, glove=(56, 54, 62), pack=(64, 66, 78)),
    'antidisturbios': dict(top=(56, 72, 124), legs=(50, 62, 106), boots=(48, 46, 58), helmet=(60, 78, 134), glass=1, hair=(92, 60, 44), face='firme', vest=(54, 56, 68), gun='escopeta', short=1, glove=(56, 54, 62), pack=(64, 66, 78)),
    'cap': dict(top=(120, 122, 62), legs=(114, 114, 60), boots=(136, 80, 50), helmet=(124, 124, 60), face='firme', vest=(98, 98, 54), short=1, glove=(82, 66, 48), pack=(108, 108, 58), gun='ak', hair=(70, 46, 34)),
}


# ── Cabezas ── origen en el borde del casco; el cuello queda en (0, -20).
def head(L, back=False):
    p = Piece()
    skin = L.get('skin', SKIN)
    if L.get('ponytail'):
        p.blob([(8, 9), (16, 13), (24, 8), (25, -4), (20, -12), (19, -3), (14, 2)], L['hair'], 5)
        p.blob([(12, 10), (16, 12), (17, 8), (13, 6)], (206, 44, 40), 2, .7)
        for s in (-1, 1):
            p.blob([(s * 12, 6), (s * 18, 2), (s * 18.6, -9), (s * 16, -17), (s * 13.4, -10), (s * 13, -2)], L['hair'], 4, 1.2)
    if L.get('alien'):
        c = L['alien']
        shape = [(-20, 8), (-19, -3), (-12.5, -13), (-5, -20), (0, -21.6), (5, -20), (12.5, -13), (19, -3), (20, 8), (15, 17.6), (6, 21.4), (-6, 21.4), (-15, 17.6)]
        p.blob(shape, c, 15, 1.5, .12)
        if back:
            return p.line([(-6, 18), (0, 8), (0, -12)], mul(c, .7), .8)
        for s in (-1, 1):
            eye = [(s * 2.6, -9.4), (s * 4.4, -3), (s * 10, 2), (s * 15.6, 2.2), (s * 16.4, -2.6), (s * 12, -8.4), (s * 6.4, -11.6)]
            p.flat([(x * 1.08, y * 1.06 + .3) for x, y in eye], mul(c, .5)).flat(eye, (12, 10, 20))
            p.flat(oval(s * 11.6 + 1.2, -.8, 2.1, 1.5, .4), (224, 238, 255)).flat(oval(s * 6 + .6, -8, 1, .8), (120, 130, 170))
            p.line([(s * 1.4, -13.4), (s * 1.2, -12)], mul(c, .45), .8)
            p.flat(oval(s * 9, 13, 2.4, 1.4, s * .5), mul(c, .8)).flat(oval(s * 14, 8, 1.6, 1.1), mul(c, .8))
        return p.line([(-3, -17), (0, -17.6), (3, -17)], mul(c, .4), .9)
    if L.get('skull'):
        c = L['skull']
        p.blob([(-13, 6), (-14.6, -2), (-11.6, -9), (-9, -12), (-8.4, -19), (0, -21.4), (8.4, -19), (9, -12), (11.6, -9), (14.6, -2), (13, 6), (13, 14), (0, 21), (-13, 14)], c, 9, 1.5, .5)
        p.blob([(-14.4, 3), (-15.4, 12), (-8, 20.4), (0, 22), (8, 20.4), (15.4, 12), (14.4, 3), (0, 6.4)], c, 12, 0, .6)
        if back:
            return p.line([(0, 20), (0, 6)], mul(c, .5), .8).line([(-9, -8), (9, -8)], INK, .9).line([(-8, -13), (8, -13)], INK, .9)
        for s in (-1, 1):
            p.flat(oval(s * 6.6, -1.6, 5.2, 4.4, s * -.25), (22, 16, 24)).flat(oval(s * 6.4, -1.4, 2.8, 2.4), (214, 26, 22)).flat(oval(s * 6.4 + .3, -1, 1.2, 1.1), (255, 190, 150))
            p.line([(s * 1.6, 3.4), (s * 7, 3.6), (s * 12, 1.4)], mul(c, .4), 1.1).line([(s * 12, -8), (s * 8.6, -11)], INK, .8)
        p.flat([(0, -4.6), (-2, -8.4), (2, -8.4)], (26, 20, 30), soft=False)
        p.flat([(-7.4, -12.4), (7.4, -12.4), (6.8, -17.4), (-6.8, -17.4)], mul(c, 1.12), soft=False)
        for x in np.arange(-6, 7, 2.4):
            p.line([(x, -12.4), (x, -17.4)], (40, 34, 46), .7, soft=False)
        return p.line([(-7.6, -14.9), (7.6, -14.9)], (30, 24, 36), .9, soft=False).line([(-7.6, -12.2), (7.6, -12.2)], INK, .8, soft=False)
    if L.get('dome'):
        c = L['dome']
        for s in (-1, 1):
            p.blob(oval(s * 19, -4, 4, 7), mul(c, .62), 3)
        p.blob([(-20, 2), (-18.6, -9), (-13, -17), (0, -20.6), (13, -17), (18.6, -9), (20, 2), (17, 13), (9, 20), (0, 21.6), (-9, 20), (-17, 13)], c, 13, 1.5, .4)
        if back:
            return p.line([(0, 20), (0, -18)], mul(c, .5), .9).line([(-18, 0), (18, 0)], mul(c, .5), .9)
        v = L['visor']
        p.blob([(-15.4, 4), (15.4, 4), (15.8, -5), (11, -12.4), (0, -14.6), (-11, -12.4), (-15.8, -5)], (36, 38, 58), 3, .4, soft=False)
        p.blob([(-13, 1.6), (13, 1.6), (13, -5), (9, -10), (0, -11.8), (-9, -10), (-13, -5)], v, 5, .3, .8, 0.04, bias=.12)
        p.flat([(3, .8), (9, .8), (5, -7), (1.4, -7)], (255, 236, 176), alpha=.85, soft=False)
        return p.blob([(-17, 7.6), (0, 10), (17, 7.6), (16.6, 4.2), (0, 6.2), (-16.6, 4.2)], mul(c, .8), 2, .5)
    # Cabeza humana: orejas, cara y lo que lleve encima.
    for s in (-1, 1):
        p.blob(oval(s * 14.6, -8, 2.6, 3.6), skin, 2.4, 1.3)
    p.blob([(-14, -2), (-14.8, -10), (-9.4, -18.6), (0, -21.4), (9.4, -18.6), (14.8, -10), (14, -2), (9, 6), (-9, 6)], skin, 7, 1.4)
    if back:
        h = L.get('hair', (70, 46, 34))
        p.blob([(-14.8, 6), (-15, -7), (-11.4, -13), (-7.6, -11.4), (-4, -14.4), (0, -12), (4, -14.4), (7.6, -11.4), (11.4, -13), (15, -7), (14.8, 6), (0, 14)], h, 8, .5, bias=.08)
        for x in (-9, -3, 4, 10):
            p.line([(x, 0), (x * 1.04, -9)], mul(h, .55), .8)
    else:
        face(p, L, skin)
    hair = L.get('hair')
    if hair and not (L.get('helmet') or L.get('police')) and not L.get('cap'):
        if L.get('curls'):
            for q in range(15):
                t = math.pi * (q + .5) / 15
                p.blob(oval(17 * math.cos(t), 2 + 15 * math.sin(t), 6, 5.6), mul(hair, 1 + .12 * (q % 3)), 4, 1.1)
            p.blob([(-15, 0), (-16, 10), (0, 18), (16, 10), (15, 0), (8, 3.6), (0, 2), (-8, 3.6)], hair, 8, 0)
        elif L.get('wild'):
            p.blob([(-13.4, -3), (-15, 4), (-20, 8), (-15.4, 11), (-17, 17), (-10, 16.4), (-7, 22), (-2, 17.6), (4, 22.4), (7, 17), (14, 19), (13.6, 12.4), (19.4, 10), (15, 5), (13.4, -3), (10, 5.4), (5, 3.4), (1, 7.4), (-4, 4), (-9, 5.4)], hair, 7, 1.4, soft=False)
        else:
            p.blob([(-15, -4), (-17, 5), (-14.6, 14), (-7, 19), (2, 20), (11, 17.4), (16.4, 9), (15.4, -4), (12.6, 1.6), (7, 5), (1, 2.6), (-4, 5.6), (-9, 2.6), (-12.6, .6)], hair, 8, 1.4)
            for a, b in (((-10, 15), (-4, 7)), ((0, 18), (3, 7)), ((9, 15), (9, 7))):
                p.line([a, ((a[0] + b[0]) / 2 + 1.4, (a[1] + b[1]) / 2), b], mul(hair, .55), .8)
    c = L.get('helmet') or L.get('hat')
    if c:
        p.blob([(-20.4, -3.4), (-21, 2), (-18.5, 12), (-10, 19.4), (0, 21.4), (10, 19.4), (18.5, 12), (21, 2), (20.4, -3.4), (12, -1.4), (0, -.6), (-12, -1.4)], c, 12, 1.5, .45 if L.get('hat') else .32)
        if L.get('hat'):
            p.blob([(-3, 21.6), (3, 21.6), (4, 4), (-4, 4)], mul(c, 1.04), 2.4, .5, .5)
            for s in (-1, 1):
                p.line([(s * 9, 18), (s * 11, 10), (s * 11.4, 3)], mul(c, .6), .8)
        if L.get('hat') and not back:
            p.blob([(-21, -3.6), (-14, -.4), (0, 1.4), (14, -.4), (21, -3.6), (12, -5.4), (0, -6), (-12, -5.4)], mul(c, .92), 2.2, .6, .3)
        else:
            p.blob([(-21.6, -4.6), (-21.4, -.8), (-11, 1.4), (0, 2.2), (11, 1.4), (21.4, -.8), (21.6, -4.6), (12, -3), (0, -2.2), (-12, -3)], mul(c, .84), 2.4, .5)
        if not back and not L.get('hat'):
            for s in (-1, 1):
                p.line([(s * 14.6, -4), (s * 12.4, -13), (s * 5, -19.4)], (58, 46, 38), 1)
        if L.get('glass') and not back:
            p.flat([(-16, 1), (16, 1), (15, -12), (0, -15), (-15, -12)], (170, 206, 236), alpha=.34, soft=False)
            p.line([(-16, 1), (-15, -12), (0, -15), (15, -12), (16, 1)], (206, 222, 238), .9, soft=False).flat([(4, 0), (9, 0), (3, -13), (0, -13)], (246, 250, 255), alpha=.5, soft=False)
    if L.get('police'):
        c = L['police']
        p.blob([(-15, 0), (-15.4, 6), (0, 8.6), (15.4, 6), (15, 0), (0, 2)], mul(c, .7), 3, 1.3)
        p.blob([(-15.4, 5), (-22, 12), (-14, 18), (0, 20.4), (14, 18), (22, 12), (15.4, 5), (0, 8.4)], c, 7, 1.4, .15)
        if not back:
            p.blob([(-13, 1.4), (0, 3.6), (13, 1.4), (12, -3), (0, -4.6), (-12, -3)], (34, 34, 46), 2.4, .9, .7)
            p.blob([(0, 17), (-3.6, 14.6), (-2.8, 9.6), (0, 7.6), (2.8, 9.6), (3.6, 14.6)], (206, 222, 240), 2, .8, .5)
    if L.get('cap'):
        c = L['cap']
        p.blob([(-15.6, -1), (-15.6, 9), (-8, 17.6), (0, 19), (8, 17.6), (15.6, 9), (15.6, -1), (0, 2)], c, 8, 1.4)
        if not back:
            p.blob([(-13.6, 1), (0, 4.4), (13.6, 1), (13, -4), (0, -5.6), (-13, -4)], mul(c, .8), 2.4, .9)
        p.line([(0, 19), (0, 6)], mul(c, .6), .8)
    return p


def face(p, L, skin):
    kind = L['face']
    p.flat([(-15, 3), (-14, -5.4), (0, -4), (14, -5.4), (15, 3)], mul(skin, .56), alpha=.85)
    if kind == 'gafas':
        for s in (-1, 1):
            p.flat([(s * 13.4, -4.8), (s * 1, -4.8), (s * 1.6, -9.6), (s * 5, -11.8), (s * 10.4, -11.4), (s * 13.4, -8.6)], DARK, soft=False)
            p.flat([(s * 8 - 2.4, -6), (s * 8 + 1.4, -6), (s * 8 - 1, -9.4)], (124, 138, 166), soft=False)
    elif kind == 'zombi':
        for s in (-1, 1):
            p.flat(oval(s * 6.2, -8, 4.6, 3.9), mul(skin, .32)).flat(oval(s * 6.2, -8, 3., 2.5), (60, 220, 230)).flat(oval(s * 6.2, -7.8, 1.5, 1.3), (236, 255, 252))
            p.line([(s * 2, -4.2), (s * 6, -3.2), (s * 11, -5)], mul(skin, .3), 1.1)
            p.line([(s * 12.4, -9), (s * 10.4, -14)], mul(skin, .5), .9)
        p.flat([(0, -10.4), (-1.6, -12.6), (1.6, -12.6)], mul(skin, .3), soft=False)
        p.flat(oval(0, -16.4, 5, 2.9), (44, 14, 22))
        for x in (-3, -1, 1, 3):
            p.flat([(x - .7, -14), (x + .7, -14), (x, -15.8)], (226, 226, 196), soft=False).flat([(x - .7, -18.6), (x + .7, -18.6), (x, -17)], (206, 206, 176), soft=False)
        return
    else:
        fear = kind == 'miedo'
        tone = mul(L.get('hair', (70, 46, 34)), .6)
        for s in (-1, 1):
            r = 1.24 if fear else 1.
            p.flat(oval(s * 6, -8, 3.4 * r, 3.1 * r), mul(skin, .5)).flat(oval(s * 6, -8.1, 2.9 * r, 2.8 * r), (250, 248, 244))
            p.flat(oval(s * (5.6 if fear else 5.4), -8.2, 1.5, 1.9 if not fear else 1.5), (34, 24, 30)).flat(oval(s * 5.4 + .5, -7.5, .6, .6), (255, 255, 255))
            p.line([(s * 2.2, -2.8 if fear else -4.6), (s * 6, -2.2 if fear else -3.4), (s * 10.4, -4.6 if fear else -2.8)], tone, 1.3)
            if fear:
                p.flat(oval(s * 11, -12.6, 1.8, 1.2), mul(skin, .84))
    p.blob(oval(0, -11.8, 2.1, 1.9), mul(skin, 1.06), 2, 0)
    p.line([(-1.4, -13.4), (1.4, -13.4)], mul(skin, .5), .7)
    if L.get('mask'):
        m = L['mask']
        p.blob([(-14.6, -9.6), (0, -11.6), (14.6, -9.6), (12, -17.6), (4, -23.4), (0, -25.4), (-4, -23.4), (-12, -17.6)], m, 6, 1.1)
        for s in (-1, 1):
            p.line([(s * 12, -12), (s * 5, -15), (s * 1, -21)], mul(m, .5), .8)
    elif kind == 'miedo':
        p.flat(oval(0, -16.6, 4, 2.7), (70, 18, 26)).flat([(-3, -14.6), (3, -14.6), (2.6, -15.8), (-2.6, -15.8)], (244, 240, 232), soft=False).flat(oval(0, -18.2, 2.2, .9), (208, 70, 70))
        if L.get('beard'):
            for s in (-1, 1):
                p.blob([(0, -12.6), (s * 5, -13), (s * 9, -15.6), (s * 5, -15.8), (0, -14.6)], L['beard'], 2, .6)
                p.blob([(s * 12.8, 0), (s * 15.2, -2), (s * 14, -10), (s * 12, -8)], L['beard'], 2, .4)
    else:
        p.line([(-3.4, -16.8), (0, -16.3), (3.4, -16.8)], (96, 40, 34), 1.)


# ── Tronco ── origen en el centro; la cadera en (0, -15) y el cuello en (0, 13).
def torso(L, back=False):
    p, w = Piece(), L.get('wide', 1.)
    skin, top = L.get('skin', SKIN), L['top']
    sh = lambda pts: [(x * w, y) for x, y in pts]
    if L.get('jets') and not back:
        for s in (-1, 1):
            p.blob([(s * 13, 17), (s * 17, 20), (s * 21.4, 16), (s * 21.4, -8), (s * 13, -8)], L['jets'], 4.4, 1.3, .5)
            p.blob([(s * 13, 11), (s * 21.8, 11), (s * 21.8, 7), (s * 13, 7)], (196, 52, 40), 2, .5, soft=False)
            p.blob([(s * 14, -8), (s * 20.6, -8), (s * 19, -13), (s * 15.4, -13)], (72, 66, 66), 2, 1, .3, soft=False)
    p.blob(sh([(-15, 11), (-17, 4), (-14.6, -10), (-13.6, -17), (0, -18), (13.6, -17), (14.6, -10), (17, 4), (15, 11), (7, 14.6), (-7, 14.6)]), top, 9, 1.4, .35 if L.get('metal') else 0)
    if L.get('metal'):
        for y in (-4, -8, -12):
            p.line(sh([(-10, y), (0, y - 1), (10, y)]), mul(top, .4), .9)
    if L.get('bare') and not back:
        p.blob([(-5.6, 13), (5.6, 13), (4.4, 0), (1, -9), (-2, -5), (-4.4, 1)], skin, 5, .8)
        for y in (5, 1.4, -2):
            for s in (-1, 1):
                p.line([(0, y - 1), (s * 2, y), (s * 4.4, y - 1.6)], mul(skin, .5), .8)
        for s in (-1, 1):
            p.line([(s * 6, 13), (s * 7, 2), (s * 3, -9)], mul(top, .45), 1)
    if L.get('shirt') and not back:
        p.blob([(-6, 13.6), (6, 13.6), (5, -12), (-5, -12)], L['shirt'], 5, .7, soft=False)
        for s in (-1, 1):
            p.blob([(s * 5, 14), (s * 10, 12), (s * 7.6, 5), (s * 4, 8)], mul(top, 1.12), 2, .6, soft=False)
    if L.get('buttons') and not back:
        p.line([(0, 12), (0, -14)], mul(top, .5), .9)
        for y in (7, 1, -5, -11):
            p.flat(oval(1.6, y, .9, .9), (240, 236, 220))
        for s in (-1, 1):
            p.blob([(0, 11.6), (s * 6, 14.4), (s * 8, 9.6), (s * 3, 8)], mul(top, 1.16), 2, .6, soft=False).blob([(s * 6, 5), (s * 12, 5), (s * 11.4, -1.6), (s * 6, -1.6)], mul(top, .94), 2, .6, soft=False)
    if L.get('stripes'):
        tape = (244, 240, 226)
        for s in (-1, 1):
            p.flat(sh([(s * 6, 13.6), (s * 10, 12.6), (s * 10.6, -5), (s * 6.6, -5)]), tape, soft=False).line(sh([(s * 6, 13.6), (s * 6.6, -5)]), mul(top, .5), .6, soft=False)
        p.flat(sh([(-15, -4.4), (15, -4.4), (14.4, -9), (-14.4, -9)]), tape, soft=False)
        if not back:
            p.line([(0, 13), (0, -15)], mul(top, .4), 1.1).blob([(-4.4, 14), (4.4, 14), (0, 7)], L.get('sleeve', top) if not L.get('torn') else skin, 2.4, .7, soft=False)
    if L.get('overall'):
        o = L['overall']
        p.blob(sh([(-10.6, 5), (10.6, 5), (14, -8), (13.6, -17), (-13.6, -17), (-14, -8)]), o, 6, .8, soft=False)
        for s in (-1, 1):
            p.blob(sh([(s * 6.4, 13.4), (s * 10.4, 12.4), (s * 10, 3), (s * 6.4, 3)]), o, 2, .7, soft=False).flat(oval(s * 8.2 * w, 4.4, 1.4, 1.4), (232, 196, 104))
        if not back:
            p.blob([(-5.4, 1), (5.4, 1), (5, -7), (-5, -7)], mul(o, .9), 2, .6, soft=False)
    if L.get('straps'):
        for s in (-1, 1):
            p.blob([(s * 8, 13), (s * 11, 12.4), (s * 10.6, -12), (s * 7.6, -12)], L['straps'], 1.6, .5, soft=False)
    v = L.get('vest')
    if v and not back:
        p.blob(sh([(-12.6, 9), (-13.6, -11), (13.6, -11), (12.6, 9), (7, 11.6), (0, 7), (-7, 11.6)]), v, 6, .8)
        for s in (-1, 1):
            p.blob(sh([(s * 7.6, 12), (s * 12, 11), (s * 11.6, 2), (s * 7.6, 2)]), mul(v, .76), 2, .5, soft=False)
        for x in (-8.8, 0, 8.8):
            p.blob(oval(x * w, -7.4, 4.1 * w, 4.9, 0, 4.4), mul(v, 1.1 if x else .94), 2.6, .75).line([(x * w - 3, -5.4), (x * w + 3, -5.4)], mul(v, .45), .7)
    if L.get('armor') and not back:
        a = L['armor']
        p.blob(sh([(-13.6, 10), (-14.4, -1), (-8, -8), (0, -9.4), (8, -8), (14.4, -1), (13.6, 10), (6, 13), (-6, 13)]), a, 8, 1.1, .45)
        p.line([(0, 12), (0, -9)], mul(a, .5), .9).line(sh([(-11, 1), (0, -2), (11, 1)]), mul(a, .55), .8)
        if L.get('cape'):
            p.blob([(0, 8), (-4, 4), (0, -1), (4, 4)], CYAN, 3, .8, .9)
    if L.get('grenades') and not back:
        for x in (-12.4, 12.6):
            p.blob(oval(x, -10, 3.6, 4.4), (98, 128, 60), 3, .9, .3).flat([(x - 1.2, -5), (x + 1.8, -5), (x + 1.8, -7), (x - 1.2, -7)], (206, 196, 160), soft=False)
    if back and L.get('pack'):
        k = L['pack']
        p.blob([(-12, 13), (12, 13), (13, 0), (12, -13), (-12, -13), (-13, 0)], k, 6, 1.3, soft=False).blob([(-9.6, 15), (9.6, 15), (10.4, 11), (9.6, 7), (-9.6, 7), (-10.4, 11)], mul(k, 1.1), 3, .9)
        p.blob([(-6, 3), (6, 3), (6, -9), (-6, -9)], mul(k, 1.16), 3, .9, soft=False).line([(-6, -1.6), (6, -1.6)], mul(k, .5), .8).flat(oval(0, -2.4, 1.2, 1.2), (236, 214, 150))
        for s in (-1, 1):
            p.blob([(s * 11, 2), (s * 15, 1), (s * 15, -10), (s * 11, -11)], mul(k, .9), 2.4, .8)
            p.line([(s * 8.6, 12), (s * 8.6, -12)], mul(k, .5), .7)
        if L.get('badge') or L.get('glass'):
            p.flat([(-8, 13.6), (8, 13.6), (8, 9), (-8, 9)], (232, 238, 246), soft=False)
            for x in (-6, -3.4, -.8, 1.8, 4.4):
                p.flat([(x, 12.6), (x + 1.6, 12.6), (x + 1.6, 10), (x, 10)], (40, 52, 96), soft=False)
    if L.get('badge') and not back:
        p.blob([(8, 8), (5.6, 6), (6.4, 2), (8, .6), (9.6, 2), (10.4, 6)], (236, 202, 96), 2, .7, .6)
    belt = L.get('belt', (66, 48, 38))
    if not L.get('overall') and not L.get('metal'):
        p.blob(sh([(-14, -13), (14, -13), (13.8, -17.4), (-13.8, -17.4)]), belt, 2, .8, soft=False)
        if not back:
            p.blob(oval(0, -15.2, 2.9, 2.3, 0, 5), (214, 176, 90), 1.4, .6, .4)
    if L.get('scarf') and not back:
        s = L['scarf']
        p.blob([(-12, 14), (0, 17), (12, 14), (9, 9.4), (0, 6.4), (-9, 9.4)], s, 4, 1.1).line([(-9, 13), (0, 10), (9, 13)], mul(s, .5), .8)
        p.blob([(-1, 9.4), (4, 9.6), (6.4, -.6), (2.6, 1.4), (-.6, -1)], s, 3, .9)
    if L.get('volts') and not back:
        for pts in ([(-5, 11), (-2, 7), (-4, 4), (0, 1)], [(4, 10), (2, 5), (4, 1), (1, -5)]):
            p.line(pts, CYAN, 1., soft=False)
    return p


# ── Extremidades ── cuelgan de (0, 0) hacia abajo con largo 12.
def limb(color, a, b, metal=False, torn=None, cuff=None, volts=False, length=12.):
    p = Piece()
    if torn is not None:
        p.blob([(-b * .92, -length * .4), (b * .92, -length * .4), (b * .82, -length - 1.5), (0, -length - 3), (-b * .82, -length - 1.5)], torn, 4, 1.35)
        p.blob([(-a, 1), (0, a * .9), (a, 1), (a * .98, -length * .5), (a * .5, -length * .72), (0, -length * .5), (-a * .6, -length * .8), (-a * .98, -length * .5)], color, 4.6, 1.2, soft=False)
    else:
        p.blob([(-a, 0), (-a * .7, a * .8), (0, a), (a * .7, a * .8), (a, 0), (b * 1.04, -length * .55), (b, -length), (0, -length - b * .7), (-b, -length), (-b * 1.04, -length * .55)], color, 4.8, 1.35, .5 if metal else 0)
        if not metal:
            p.line([(-a * .5, -length * .36), (a * .1, -length * .5), (a * .6, -length * .4)], mul(color, .55), .8)
    if metal:
        p.line([(-1.4, 0), (-1.4, -length)], mul(color, .5), .9).line([(1.8, 0), (1.8, -length)], mul(color, 1.3), .7)
    if cuff:
        p.blob([(-b * 1.12, -length * .86), (b * 1.12, -length * .86), (b * 1.06, -length * 1.12), (-b * 1.06, -length * 1.12)], cuff, 1.6, .7, soft=False)
    if volts:
        p.line([(0, 0), (1.6, -4), (-1.6, -7), (.8, -12)], CYAN, 1., soft=False)
    return p


def boot(L, back=False, sole=False):
    c, p = L['boots'], Piece()
    if sole: # suela hacia la cámara
        p.blob(oval(0, 0, 8, 10.4, 0, 2.6), mul(c, .55), 4, 1.4)
        for y in (-6.6, -3.4, 2, 5, 7.6):
            p.line([(-5.4, y), (5.4, y)], (22, 18, 22), 1.2, soft=False)
        return p
    p.blob([(-5.8, 5), (5.8, 5), (6.2, -3), (-6.2, -3)], c, 4, 1.35, .15, soft=False)
    if back:
        p.blob([(-6.4, 0), (6.4, 0), (6.8, -7.4), (-6.8, -7.4)], mul(c, .9), 4, 1)
        p.line([(0, 5), (0, -5)], mul(c, .5), .8)
    else:
        p.blob([(-7.6, -2.4), (-5.4, 1.4), (0, 2.6), (5.4, 1.4), (7.6, -2.4), (7.8, -8), (-7.8, -8)], mul(c, 1.12), 5, 1.1, .3)
        for y in (3.4, 1):
            p.line([(-2.8, y), (2.8, y)], mul(c, .4), .8, soft=False)
    return p.blob([(-8, -7), (8, -7), (7.8, -9.4), (-7.8, -9.4)], (38, 32, 34), 1.4, .9, soft=False)


def hand(L, claw=False, volts=False):
    p = Piece()
    c = L.get('glove') or L.get('skin', SKIN)
    if claw:
        for i, x in enumerate((-4.2, -1.5, 1.5, 4.2)):
            p.blob([(x - 1.3, 1), (x + 1.3, 1), (x * 1.35 + .9, 7.4 - abs(i - 1.5) * .9), (x * 1.35 - .9, 7.4 - abs(i - 1.5) * .9)], c, 1.7, 1.1)
        p.blob([(5, -2), (9, 1.6), (7.4, 3), (3.4, 1)], c, 1.7, 1.1)
        p.blob(oval(0, -1, 5.6, 4.8), c, 4, .9)
        if volts:
            p.line([(-3, 6), (-1, 1), (-2, -3)], CYAN, .9, soft=False).line([(3, 6), (2, 1), (3, -2)], CYAN, .9, soft=False)
        return p
    p.blob(oval(0, 0, 4.9, 4.5, 0, 2.6), c, 3.6, 1.3, .3 if L.get('metal') else 0)
    for x in (-2, .4, 2.8):
        p.line([(x, 1.4), (x, -2.4)], mul(c, .5), .7)
    return p


def palm(L):
    p, c = Piece(), L.get('skin', SKIN)
    for i, x in enumerate((-3.6, -1.2, 1.2, 3.6)):
        p.blob([(x - 1.1, 1), (x + 1.1, 1), (x * 1.3 + .8, 7 - abs(i - 1.5) * .8), (x * 1.3 - .8, 7 - abs(i - 1.5) * .8)], c, 1.6, 1.05)
    p.blob([(4, -2), (7.4, 1.4), (6, 2.6), (3, 1)], c, 1.6, 1.05)
    return p.blob(oval(0, -1, 4.8, 4.4), c, 4, .8)


def pad(L):
    if not L.get('armor'):
        return None
    c = L['armor']
    return Piece().blob([(-7, -3), (-7, 3), (-3, 6.6), (3, 6.6), (7, 3), (7, -3), (0, -5)], c, 5, 1.35, .5).line([(-6, -1.6), (0, -3), (6, -1.6)], mul(c, .5), .8)


# ── Armas de frente ── la boca en (0, 0); lo que queda detrás asoma arriba a la izquierda.
def weapon(kind):
    p = Piece()
    if kind == 'ak':
        p.blob([(3, 9), (10, 9), (10, 1), (3, 1)], mul(GUN, .9), 3, 1.2, .3, soft=False)
        p.blob([(4.4, 1), (9.6, 1), (9, -6), (6, -12), (1.4, -11), (3.8, -5)], (74, 66, 62), 2.6, 1.2, .2, soft=False)
        p.blob([(-1.6, 7.4), (6, 8), (6.4, 1.4), (-1, -.6)], WOOD, 3, 1.1, soft=False)
        p.blob(oval(.6, 4, 2.6, 2.4), GUN, 2, 1, .4).blob([(-1.2, 8), (-.2, 8), (.2, 2), (-1.6, 2)], mul(GUN, .8), 1, .7, soft=False)
        p.blob(oval(-1, 0, 3.7, 3.7), GUN, 2.4, 1.25, .6).flat(oval(-1, 0, 2.1, 2.1), (6, 5, 8))
    elif kind == 'escopeta':
        p.blob([(2, 9), (10, 9), (10, -1), (3, -2)], mul(GUN, .8), 3, 1.2, .3, soft=False)
        p.blob([(-2, 5), (6, 7), (7, -2), (0, -6)], (88, 84, 92), 3, 1, .2, soft=False)
        p.blob(oval(-1, -5.4, 3, 3), mul(GUN, .9), 2, 1.1, .4).blob(oval(-1, 0, 4.5, 4.5), GUN, 2.6, 1.3, .6).flat(oval(-1, 0, 2.9, 2.9), (6, 5, 8))
    elif kind == 'plasma':
        c = (126, 128, 88)
        p.blob([(0, 11), (12, 12), (13, 0), (3, -3)], c, 5, 1.3, .2, soft=False).blob([(6, 13), (11, 13), (12, 5), (7, 5)], (70, 226, 246), 2, .8, .9, soft=False)
        p.blob(oval(.5, 1, 7.8, 7.8), c, 4, 1.4, .3).blob(oval(-.4, .2, 5.4, 5.4), (56, 58, 52), 2.4, .9)
        p.blob(oval(-.6, 0, 3.9, 3.9), (84, 226, 250), 3, .3, 1., bias=.2).flat(oval(-.2, .4, 1.8, 1.8), (240, 255, 255))
    elif kind == 'pistola':
        p.blob([(-1, 6), (6, 7), (6.6, 0), (0, -1)], mul(GUN, .8), 2.6, 1.1, .3, soft=False)
        p.blob([(-3.8, 4), (3.2, 4), (3.2, -3.4), (-3.8, -3.4)], GUN, 2.6, 1.25, .5, soft=False).flat(oval(-.3, .4, 1.7, 1.7), (6, 5, 8))
    return p


def shield(c):
    p = Piece()
    p.blob([(-11.6, 20), (-9, 23), (0, 24), (9, 23), (11.6, 20), (12, -20), (9, -24), (0, -25), (-9, -24), (-12, -20)], c, 6, 1.5, .4)
    p.line([(-8.6, 19), (-8.8, -19), (0, -21.6), (8.8, -19), (8.6, 19), (0, 20.6), (-8.6, 19)], (190, 204, 232), .9)
    p.blob([(-7.4, 15.6), (7.4, 15.6), (7.4, 9.4), (-7.4, 9.4)], (255, 196, 92), 2.4, .9, .8, soft=False)
    return p.blob([(-6, -2), (6, -2), (6, -7), (-6, -7)], mul(c, .7), 2, .7, soft=False)


class Doll:
    """Todas las piezas de un personaje, dibujadas una sola vez."""

    def __init__(self, name, back=False):
        L = self.L = LOOKS[name]
        self.name, self.back = name, back
        w = self.w = L.get('wide', 1.)
        skin, sleeve = L.get('skin', SKIN), L.get('sleeve', L['top'])
        self.head, self.torso = head(L, back), torso(L, back)
        bare = skin if L.get('short') or L.get('torn') else None
        self.upper = limb(sleeve, 5.4 * w, 4.9 * w, L.get('metal'))
        self.fore = limb(sleeve if bare is None else bare, 4.6 * w, 4 * w, L.get('metal'), cuff=L.get('glove') if not L.get('metal') else None, volts=L.get('volts'))
        self.thigh = limb(L['legs'], 7.4 * w, 6.6 * w, L.get('metal'))
        self.shin = limb(L['legs'], 6.4 * w, 5.8 * w, L.get('metal'), torn=skin if L.get('torn') and not L.get('volts') else None)
        self.boot, self.sole = boot(L, back), boot(L, sole=True)
        self.fist, self.claw, self.palm = hand(L), hand(L, True, L.get('volts')), palm(L)
        self.pad = pad(L)
        self.gun = weapon(L['gun']) if L.get('gun') and L['gun'] != 'pistolas' else weapon('pistola') if L.get('gun') else None
        self.shield = shield(L['shield']) if L.get('shield') else None
        self.nade = Piece().blob(oval(0, 0, 3.8, 4.6), (98, 128, 60), 3, 1.2, .3).flat([(-1.4, 6), (1.8, 6), (1.8, 3.6), (-1.4, 3.6)], (206, 196, 160), soft=False)
        if L.get('cape') or L.get('tail'):
            c = L.get('cape') or L['tail']
            q = Piece().blob([(-13, 16), (13, 16), (19, -10), (20, -34), (12, -31), (6, -36), (0, -31), (-7, -36), (-12, -31), (-20, -34), (-19, -10)], c, 8, 1.4)
            for x in (-11, -4, 4, 11):
                q.line([(x * .8, 12), (x, -10), (x * 1.2, -30)], mul(c, .5), 1)
            self.cape = q
        else:
            self.cape = None

    # ── Colocación ──
    def bone(self, piece, a, b, k=1., shade=1.):
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = max(3., math.hypot(dx, dy))
        return place(piece, a[0], a[1], math.atan2(dx, -dy) * -1, k, d / 12, shade=shade)

    def draw(self, hip=(0, 29), roll=0., chest=1., neck=(0, 0), nod=0., face=1., feet=None, hands=None, elbow=9., mode='fist', gun=None, gk=1., gr=0., guns=None, behind=False, soles=False, wave=0., shield=None, knees=3.5, extra=None, headback=False, shoulder=0., hk=(1., 1.), swap=False):
        L, w = self.L, self.w
        c, s = math.cos(roll), math.sin(roll)
        at = lambda x, y: (hip[0] + c * x + s * y, hip[1] - s * x + c * y)
        feet = feet or [(-9.5 * w, 0, 1), (9.5 * w, 0, 1)]
        layers = []
        if self.cape is not None:
            q = place(self.cape, *at(0, 15 * chest), roll + .05 * math.sin(wave), 1 + .03 * math.sin(wave + 1), chest * (1 + .03 * math.cos(wave)))
            layers.append(q)
        legs = []
        for i, (fx, fy, fk, *fr) in enumerate(feet):
            sx = -1 if i == 0 else 1
            h = at(sx * 6.4 * w, 1.)
            an = (fx, fy + 12 * fk if not soles else fy + 2)
            d = math.dist(h, an)
            bend = min(5., math.sqrt(max(0., 12.4 ** 2 - d * d / 4))) * knees / 3.5
            kn = ((h[0] + an[0]) / 2 + sx * bend * .8, (h[1] + an[1]) / 2 + bend * .25)
            q = [self.bone(self.thigh, h, kn), self.bone(self.shin, kn, an, 1 + (fk - 1) * .6)]
            q = q if not soles else q[::-1]
            q.append(place(self.sole if soles else self.boot, fx, fy + 9.4 * fk, fr[0] if fr else -sx * .05, fk, fk))
            legs.append((fk, over(*q)))
        body = place(self.torso, *at(0, 0), roll, 1, chest, pivot=(0, -15))
        n = at(neck[0], 27 * chest + neck[1])
        skull = place(self.head, *n, roll + nod, face, face, pivot=(0, -19.4))
        arms, fists = [], []
        hands = hands or [(-20 * w, 25), (20 * w, 25)]
        for i, (hx, hy) in enumerate(hands):
            sx = -1 if i == 0 else 1
            sh = at(sx * 15.4 * w, 22 * chest + shoulder)
            d = math.dist(sh, (hx, hy))
            bend = min(elbow, math.sqrt(max(0., 12.6 ** 2 - d * d / 4)))
            up = hy > sh[1] + 6
            ex, ey = (sh[0] + hx) / 2 + sx * bend * (.95 if up else .72), (sh[1] + hy) / 2 - bend * (.1 if up else .66)
            upper = self.bone(self.upper, sh, (ex, ey))
            fore = self.bone(self.fore, (ex, ey), (hx, hy), 1 + (hk[i] - 1) * .5)
            cap = place(self.pad, sh[0] + sx * .6, sh[1] + 1.4, sx * -.12 + roll, sx, 1) if self.pad is not None else None
            kind = mode if isinstance(mode, str) else mode[i]
            fist = place({'fist': self.fist, 'claw': self.claw, 'palm': self.palm}[kind], hx, hy, (0 if kind == 'fist' else sx * .12) + roll, sx * hk[i] * (-1 if kind != 'fist' else 1), hk[i])
            arms.append((upper, cap, fore))
            fists.append(fist)
        legs.sort(key=lambda q: q[0])
        if soles: # caído de espaldas: la cabeza queda al fondo y las suelas delante
            layers += [skull] + [q for a in arms for q in (a[0], a[2])] + fists + [body] + [l[1] for l in legs]
        elif behind or self.back:
            if behind and not self.back:
                layers += [l[1] for l in legs]
                layers += [q for a in arms for q in (a[0], a[2])] + fists + [body, skull] + [a[1] for a in arms]
            else: # de espaldas: los brazos trabajan por delante del pecho
                layers += [q for a in arms for q in (a[2], )] + fists + [l[1] for l in legs] + [a[0] for a in arms] + [body, skull] + [a[1] for a in arms]
                if swap:
                    layers = [l[1] for l in legs] + [body] + [q for a in arms for q in (a[0], a[2])] + [skull] + fists
        else:
            layers += [l[1] for l in legs] + [a[0] for a in arms] + [body, skull] + [a[1] for a in arms] + [a[2] for a in arms]
            if guns:
                for f, (gx, gy, k) in zip(fists, guns):
                    layers += [f, place(self.gun, gx, gy, 0, k, k)]
            elif gun is not None and self.gun is not None:
                layers += [fists[1], place(self.gun, gun[0], gun[1], gr, gk, gk), fists[0]]
            else:
                layers += fists
        if shield is not None and self.shield is not None:
            layers.append(place(self.shield, shield[0], shield[1], shield[2], shield[3] if len(shield) > 3 else 1, shield[3] if len(shield) > 3 else 1))
        if extra:
            layers += extra
        return over(*layers)


def blendpose(a, b, k):
    """Mezcla dos poses con las mismas claves."""
    out = {}
    for key in set(a) | set(b):
        u, v = a.get(key, b.get(key)), b.get(key, a.get(key))
        out[key] = _mix(u, v, k)
    return out


def _mix(u, v, k):
    if isinstance(u, (tuple, list)):
        return type(u)(_mix(p, q, k) for p, q in zip(u, v))
    if isinstance(u, bool) or isinstance(u, str) or u is None:
        return u if k < .5 else v
    return u + (v - u) * k


# ── Poses con arma ──
def armed(d, s=0., c=1., bob=0., raise_=0., low=0.):
    """Apunta a la cámara: el arma a la altura del pecho y los codos abiertos."""
    w = d.w
    if d.L.get('gun') == 'pistolas':
        a, b = (-10 + .6 * c, 47 + s + bob), (11 - .6 * c, 45 - s + bob)
        return dict(hands=[(a[0], a[1]), (b[0], b[1])], guns=[(a[0], a[1] + 4.4, 1.05), (b[0], b[1] + 4.4, 1.05)], elbow=8.)
    if d.gun is None:
        return dict(hands=[(-19 * w, 27 + s), (17 * w, 33 - s)], elbow=7.)
    if d.shield is not None:
        g = (6.4 + .5 * c, 45 + s + bob)
        return dict(gun=g, hands=[(-12, 34 + s), (g[0] + 7, g[1] - 5)], shield=(-9.4, 27 + .6 * s, .03 * c), elbow=8.)
    k = 1.2 if d.L['gun'] == 'plasma' else 1.1
    g = (-1.6 + .7 * c, 44 + s + bob)
    if d.L['gun'] == 'pistola':
        return dict(gun=(g[0], g[1] + 3), gk=1.15, hands=[(g[0] - 2.6, g[1] - 2.6), (g[0] + 3.4, g[1] - 2.2)], elbow=8.)
    return dict(gun=g, gk=k, gr=.04 * c, hands=[(g[0] - .6, g[1] - 7.2), (g[0] + 10, g[1] - 4.4)], elbow=9.)


STEP = lambda d, z, lift, x=8.6: (x, -1.6 * z + lift, 1 + .09 * z + .008 * lift)


def walk(d, t, speed=1., arms=None, lift=8., lean=0., bob=1.6, sway=1.8, **o):
    """Paso hacia la cámara: el pie que avanza crece y baja; el que se queda sube y se achica."""
    a = TAU * t
    feet = []
    for i in (0, 1):
        q = (t + .5 * i) % 1
        sx = -1 if i == 0 else 1
        if q < .5:
            z, h = 1 - 4 * q, 0
        else:
            u = (q - .5) * 2
            z, h = -1 + 2 * sm(u), lift * math.sin(math.pi * u) ** 1.2
        if d.back:
            z = -z
        feet.append(STEP(d, z, h, sx * (8.6 + .4 * h * .3) * d.w))
    s = math.sin(a)
    p = dict(hip=(sway * s, 29 - lean * 4 + bob * abs(math.cos(a))), roll=.045 * s, chest=1 - .06 * lean, neck=(0, -lean * 3), nod=-.03 * s, feet=feet, wave=a)
    p.update(arms(d, t) if arms else armed(d, .5 * math.sin(2 * a), math.cos(a), bob * abs(math.cos(a))))
    p.update(o)
    return d.draw(**p)


def aim(d, t):
    a = TAU * t
    s, c = math.sin(a), math.cos(a)
    return d.draw(hip=(.4 * c, 28.6 + .5 * s), chest=1 + .012 * s, nod=.012 * c, wave=a, feet=[(-10.6 * d.w, 1.4, .97), (10.4 * d.w, -.6, 1.03)], **armed(d, .5 * s, c, .3 * s))


def fire(d, t):
    k = math.exp(-t * 4)
    p = armed(d, 0, 1, 2.2 * k)
    if 'gun' in p:
        p['gk'] = p.get('gk', 1) * (1 + .16 * k)
        p['gr'] = -.12 * k
    if 'guns' in p:
        side = 0
        p['guns'] = [(x, y + (2 * k if i == side else 0), g * (1 + .2 * k)) for i, (x, y, g) in enumerate(p['guns'])]
    return d.draw(hip=(1.6 * k, 28.6 - 1.2 * k), chest=1 - .04 * k, roll=.05 * k, nod=.07 * k, neck=(.8 * k, -1.2 * k), shoulder=1.6 * k, wave=t * 5, feet=[(-10.6 * d.w, 1.4, .97), (10.4 * d.w, -.6, 1.03)], **p)


STAND = lambda d: dict(hip=(0, 28.6), roll=0., chest=1., neck=(0, 0), nod=0., face=1., feet=[(-10.6 * d.w, 1.4, .97), (10.4 * d.w, -.6, 1.03)], knees=3.5, shoulder=0., wave=0., **armed(d))
LOW = lambda d: dict(hip=(0, 15.5), roll=0., chest=.93, neck=(0, -2.4), nod=0., face=1., feet=[(-13 * d.w, 1.4, .97), (13 * d.w, -.6, 1.05)], knees=6., shoulder=0., wave=0.)


def lower(d, dy):
    """La pose con arma, bajada lo mismo que la cadera."""
    p = armed(d)
    p['hands'] = [(x, y - dy) for x, y in p['hands']]
    if 'gun' in p:
        p['gun'] = (p['gun'][0], p['gun'][1] - dy)
    if 'guns' in p:
        p['guns'] = [(x, y - dy, k) for x, y, k in p['guns']]
    if 'shield' in p:
        p['shield'] = (p['shield'][0], max(24, p['shield'][1] - dy * .5), p['shield'][2])
    return p


def squat(d, k, **o):
    p = blendpose(STAND(d), {**LOW(d), **lower(d, 14.5)}, k)
    p.update(o)
    return d.draw(**p)


def rise(d, t):
    return squat(d, 1 - sm(t), wave=t * 5)


def landing(d, t):
    if t < .36:
        q = sm(t / .36)
        p = STAND(d)
        p.update(hip=(0, 31), feet=[(-7, 5 - 4 * q, .94), (8, 2 - 2 * q, 1.02)], wave=t * 14, knees=6.)
        return d.draw(**p)
    return squat(d, math.sin(math.pi * min(1, (t - .3) / .7)) ** .8, wave=t * 8)


def flail(d, k, t):
    """Manos fuera de control tras el impacto."""
    w = d.w
    return [(lerp(-12, -26, k) * w, lerp(40, 58 + 3 * math.sin(t * 11), k)), (lerp(12, 25, k) * w, lerp(40, 50 + 4 * math.sin(t * 9 + 1), k))]


def hit(d, t):
    k = math.sin(min(1, t * 1.12) * math.pi)
    p = STAND(d)
    p.update(hip=(2.6 * k, 28.6 - 2.6 * k), roll=.20 * k, chest=1 - .06 * k, neck=(2 * k, -1 * k), nod=.30 * k, shoulder=2 * k, wave=t * 8)
    for key in ('hands', 'guns', 'gun', 'shield'):
        if p.get(key) is not None:
            sh = lambda q: (q[0] + 7 * k, q[1] + 4 * k, *q[2:])
            p[key] = [sh(q) for q in p[key]] if isinstance(p[key], list) else sh(p[key])
    if p.get('gun') is not None:
        p['hands'] = [(lerp(p['hands'][0][0], -25, k), lerp(p['hands'][0][1], 52, k)), p['hands'][1]]
        p['gr'] = .5 * k
    return d.draw(**p)


def loose(d, t, x0=6):
    """El arma sale volando y cae al lado."""
    if d.gun is None or t <= .08:
        return None
    u = min(1, (t - .08) / .5)
    n = 2 if d.L['gun'] == 'pistolas' else 1
    out = []
    for i in range(n):
        s = 1 if i == 0 else -1
        y = max(4.5, 44 + 34 * u - 78 * u * u)
        out.append(place(d.gun, s * (x0 + 24 * u), y, s * (5.4 * u), 1, 1))
    return out


def back(d, t, hands='fist'):
    """Cae de espaldas, alejándose de la cámara: las suelas quedan delante y la cabeza al fondo."""
    if t < .2:
        k = sm(t / .2)
        p = STAND(d)
        p.pop('gun', None), p.pop('guns', None), p.pop('shield', None)
        p.update(hip=(0, 28.6 - 2 * k), chest=1 - .1 * k, neck=(0, 1.6 * k), nod=-.12 * k, hands=flail(d, k, t), shoulder=3 * k, mode=hands, behind=False, extra=loose(d, t), wave=t * 12)
        return d.draw(**p)
    f = min(1, (t - .2) / .42)
    g = f ** 1.7
    b = math.sin(math.pi * min(1, max(0, (t - .62) / .2))) * 2.6
    kick = math.sin(math.pi * f)
    w = d.w
    p = dict(hip=(0, lerp(26, 7, g) + b * .6), chest=lerp(.9, .42, g), neck=(0, lerp(1.6, 6, g)), nod=lerp(-.12, .16, g), face=lerp(1, .84, g),
             feet=[(lerp(-10, -14, g) * w, 13 * kick * .8 + lerp(0, 1.5, g), lerp(1, 1.1, g), .12 * g), (lerp(10, 15, g) * w, 13 * kick + lerp(0, .5, g), lerp(1, 1.13, g), -.18 * g)],
             hands=[(lerp(-26, -25, g) * w, lerp(58, 9, g) + b), (lerp(25, 26, g) * w, lerp(52, 7, g) + b)], elbow=5., mode=hands, soles=f > .34, shoulder=lerp(3, 0, g), extra=loose(d, t), wave=t * 12, knees=2.)
    return d.draw(**p)


def side(d, t, hands='fist'):
    """Cae de rodillas y se vuelca hacia un lado."""
    a = sm(min(1, t / .34))
    f = min(1, max(0, (t - .36) / .34)) ** 1.8
    b = math.sin(math.pi * min(1, max(0, (t - .7) / .18))) * .07
    w = d.w
    p = dict(hip=(0, lerp(28.6, 15, a)), roll=.12 * math.sin(math.pi * min(1, t / .5)), chest=lerp(1, .95, a), neck=(0, -3 * a), nod=.25 * a, knees=lerp(3.5, 6, a),
             feet=[(-10.6 * w, 1.4, .97), (10.4 * w, -.6, 1.)], hands=[(lerp(-12, -7, a), lerp(40, 28, a)), (lerp(12, 8, a), lerp(40, 25, a))], elbow=9., mode=hands, extra=None, wave=t * 9)
    im = d.draw(**p)
    if f > 0:
        im = move(im, -112 * f, -70 * f, (1.5 * f - b), (CX, BASE - 20))
        ys = np.where((im[..., 3] > 120).any(1))[0]
        im = move(im, 0, BASE + 2 - ys.max())
    g = loose(d, t, -4)
    return over(im, *g) if g else im


def throw(d, t):
    w_ = sm(min(1, t / .46))
    s = sm(max(0, (t - .46) / .16))
    e = sm(max(0, (t - .68) / .32))
    hx = lerp(lerp(lerp(17, 26, w_), 4, s), 17, e)
    hy = lerp(lerp(lerp(33, 76, w_), 38, s), 33, e)
    k = 1 + .75 * math.sin(math.pi * min(1, s)) * (1 - e)
    p = STAND(d)
    p.update(hip=(lerp(0, 2, w_) * (1 - s), 28.6 - 3 * s * (1 - e)), roll=(-.12 * w_ + .26 * s) * (1 - e), nod=(.08 * w_ - .14 * s) * (1 - e), neck=(0, -2 * s * (1 - e)), chest=1 - .06 * s * (1 - e),
             hands=[(lerp(lerp(-19, -20, w_), -22, s), lerp(lerp(27, 47, w_), 28, s * 1.)), (hx, hy)], hk=(1., k), wave=t * 6, elbow=8.)
    if s < .55 and w_ > .1:
        p['extra'] = [place(d.nade, hx + 1, hy + 6, .3 * w_)]
    return d.draw(**p)


# ── Sin arma: zombis ──
def grope(d, t):
    a = TAU * t
    return dict(hands=[(-15 + 2 * math.sin(a), 50 + 3 * math.sin(2 * a)), (15 + 2 * math.sin(a), 43 + 3 * math.cos(2 * a))], mode='claw', hk=(1.18 + .08 * math.sin(a), 1.18 - .08 * math.sin(a)), elbow=8., nod=.14 * math.sin(a + .5))


def charge(d, t):
    a = TAU * t
    s = math.sin(a)
    return dict(hands=[(-17, 56 + 9 * s), (17, 56 - 9 * s)], mode='claw', hk=(1.25 + .3 * s, 1.25 - .3 * s), elbow=9., nod=.1 * s)


def dread(d, t=0.):
    p = STAND(d)
    p.update(grope(d, t))
    return p


def claw(d, t):
    """Zarpazo hacia la cámara: la mano crece al llegar."""
    w_ = sm(min(1, t / .42))
    s = sm(max(0, (t - .42) / .2))
    e = sm(max(0, (t - .68) / .32))
    p = dread(d)
    q = p['hands'][1]
    hx, hy = lerp(lerp(lerp(q[0], 27, w_), -8, s), q[0], e), lerp(lerp(lerp(q[1], 76, w_), 30, s), q[1], e)
    big = 1.18 + .2 * w_ + 1.0 * math.sin(math.pi * min(1, s * .8)) * (1 - e)
    p.update(hip=(0, 28.6 - 3.4 * s * (1 - e)), roll=(-.14 * w_ + .34 * s) * (1 - e), chest=1 + .04 * w_ * (1 - s) - .05 * s * (1 - e), neck=(0, -3 * s * (1 - e)), face=1 + .1 * s * (1 - e), hands=[p['hands'][0], (hx, hy)], hk=(1.18, big), wave=t * 6)
    return d.draw(**p)


def emerge(d, t):
    """Asoma por el borde: manos, cabeza, impulso y en pie."""
    k = sm(min(1, t / .55))
    u = sm(max(0, (t - .5) / .5))
    q = dread(d)
    low = {**LOW(d), 'hands': [(-19, 13), (19, 13)], 'mode': 'claw', 'hk': (1.1, 1.1), 'elbow': 8., 'nod': 0.}
    p = blendpose(low, q, u)
    dy = -52 * (1 - k)
    p['hands'] = [(x, y + (52 * (1 - k) * .0)) for x, y in p['hands']]
    im = move(d.draw(**{**p, 'nod': .14 * math.sin(t * 11) * (1 - u)}), 0, -dy * K)
    # Las manos ya están agarradas mientras sube el cuerpo.
    return im * (Y <= BASE + 3)[..., None]


def jolt(d, t):
    k = math.sin(min(1, t * 1.1) * math.pi)
    p = dread(d)
    p.update(hip=(-3 * k, 28.6 - 3 * k), roll=-.24 * k, nod=-.36 * k, chest=1 - .05 * k, hands=[(lerp(-15, -27, k), lerp(50, 44, k)), (lerp(15, 25, k), lerp(43, 60, k))], wave=t * 8)
    return d.draw(**p)


# ── Vuelo ──
def hover(d, t, k=0.):
    a = TAU * t
    p = armed(d, .6 * math.sin(a), math.cos(a), 6)
    if k:
        p['gk'] = 1.1 + .18 * k
        p['gr'] = -.12 * k
    return d.draw(hip=(1.2 * math.sin(a), 35 + 1.4 * math.sin(a) - k), roll=.05 * math.sin(a), nod=-.03 * math.sin(a) + .06 * k, wave=a, knees=6., feet=[(-6.6, 11 + 1.6 * math.sin(a + .7), .92), (7, 7 + 1.6 * math.sin(a + 1.8), .98)], **p)


def spiral(d, t):
    p = dict(hip=(0, 35), hands=[(-25, 56 + 5 * math.sin(t * 15)), (25, 60 + 5 * math.cos(t * 13))], elbow=7., knees=6., feet=[(-9 + 3 * math.sin(t * 12), 10, .95), (10, 13 + 3 * math.cos(t * 11), .98)], nod=.3 * math.sin(t * 10), wave=t * 12, extra=loose(d, t * .8))
    return move(d.draw(**p), 0, 0, 5.8 * t ** 1.2, (CX, BASE - 48 * K))


# ── Civiles ──
def surrender(d, t):
    a = TAU * t
    s = math.sin(2 * a)
    return d.draw(hip=(.7 * math.sin(a), 28.4 + .5 * s), roll=.03 * math.sin(a), nod=.04 * math.sin(a + 1), hands=[(-22 + 1.2 * s, 74 + 1.6 * s), (22 - 1.2 * s, 74 - 1.6 * math.cos(2 * a))], mode='palm', elbow=6., feet=[(-9, 1, .98), (9, 0, 1.)])


def cower(d, t):
    a = TAU * t
    s = .8 * math.sin(a * 4)
    return d.draw(hip=(s * .4, 14.6), chest=.9, neck=(0, -5), nod=.05 * math.sin(a * 2), hands=[(-14 + s, 52), (14 + s, 52)], mode='palm', elbow=11., feet=[(-12, 1, .98), (12, 0, 1.02)], knees=6.)


def cheer(d, t):
    a = TAU * t
    j = abs(math.sin(a))
    sw = math.sin(2 * a)
    return d.draw(hip=(0, 26 + 6 * j), nod=.06 * sw, hands=[(-20 - 3 * sw, 70 + 5 * j), (20 - 3 * sw, 72 + 5 * j)], mode='palm', elbow=6., feet=[(-8.6, 5 * j, 1), (8.6, 5 * j, 1)], knees=5.)


def tumble(d, t):
    return back(d, t, 'palm')


# ── Mirando hacia el fondo: policía y Cap ──
def watch(d, t):
    a = TAU * t
    s = math.sin(a)
    return d.draw(hip=(.4 * math.cos(a), 28.6 + .4 * s), nod=.02 * s, hands=[(-9, 46 + .5 * s), (13, 42 + .4 * s)], elbow=12., feet=[(-10.4, -.4, 1.03), (10.2, 1.6, .97)])


def volley(d, t):
    k = math.exp(-t * 4)
    return d.draw(hip=(0, 28.6 - 1.4 * k), chest=1 - .04 * k, nod=.06 * k, neck=(0, -1.4 * k), shoulder=2 * k, hands=[(-9, 46 + 2 * k), (13, 42 + 2 * k)], elbow=12., feet=[(-10.4, -.4, 1.03), (10.2, 1.6, .97)])


def crouched(d, t):
    k = 1 - sm(t)
    return d.draw(**blendpose(dict(hip=(0, 28.6), chest=1., neck=(0, 0), hands=[(-9, 46), (13, 42)], elbow=12., feet=[(-10.4, -.4, 1.03), (10.2, 1.6, .97)], knees=3.5), dict(hip=(0, 15.5), chest=.93, neck=(0, -2.4), hands=[(-9, 32), (13, 28)], elbow=12., feet=[(-13, -.4, 1.03), (13, 1.6, .97)], knees=6.), k))


def swing(amount, y=30):
    def arms(d, t):
        a = TAU * t
        s = math.sin(a)
        z = -1 if d.back else 1
        return dict(hands=[(-19.5, y + amount * max(0, -s) * 1.2), (19.5, y + amount * max(0, s) * 1.2)], hk=(1 - .06 * s * z, 1 + .06 * s * z), elbow=8.)
    return arms


def climbdown(d, t):
    """Baja por la cuerda mano sobre mano con las botas cruzadas."""
    a = TAU * t
    s = math.sin(a)
    return d.draw(hip=(1.6 * s, 30), roll=.05 * s, nod=.05 * s, hands=[(-3, 82 + 7 * s), (3, 82 - 7 * s)], elbow=8., swap=True, feet=[(-4, 7 + 1.4 * s, .96, .3), (4, 4 + 1.4 * math.cos(a), 1., -.3)], knees=5.)


def touchdown(d, t):
    k = math.sin(math.pi * min(1, t * 1.1)) ** .8
    return d.draw(**{**blendpose(dict(hip=(0, 28.6), chest=1., neck=(0, 0), nod=0., hands=[(-20, 27), (20, 27)], elbow=8., feet=[(-9.6, 0, 1.), (9.6, 0, 1.)], knees=3.5), dict(hip=(0, 13.6), chest=.86, neck=(0, -4), nod=.05, hands=[(-24, 9), (25, 30)], elbow=8., feet=[(-13, 0, 1.), (13, 1, .98)], knees=6.), k)})


def ready(d, t):
    a = TAU * t
    s = math.sin(a)
    return d.draw(hip=(.5 * math.cos(a), 28.6 + .5 * s), nod=.02 * s, hands=[(-20, 28 + .6 * s), (20, 28 - .6 * s)], elbow=8., feet=[(-9.6, 0, 1.), (9.6, 0, 1.)])


def lift_front(d, t):
    """De frente: se agacha, recoge la llave y la levanta."""
    dn, u = sm(min(1, t / .36)), sm(max(0, (t - .46) / .4))
    st = dict(hip=(0, 28.6), chest=1., neck=(0, 0), nod=0., hands=[(-20, 27), (20, 27)], elbow=8., feet=[(-9.6, 0, 1.), (9.6, 0, 1.)], knees=3.5)
    lo = dict(hip=(0, 14.6), chest=.88, neck=(0, -5), nod=.1, hands=[(-15, 22), (13, 6)], elbow=8., feet=[(-13, 0, 1.), (13, 0, 1.)], knees=6.)
    hi = dict(hip=(0, 28.8), chest=1.02, neck=(0, 1), nod=-.06, hands=[(-21, 29), (25, 82)], elbow=5., feet=[(-10, 0, 1.), (10, 0, 1.)], knees=3.5)
    return d.draw(**(blendpose(blendpose(st, lo, dn), hi, u)))


def glory(d, t):
    a = TAU * t
    s = math.sin(a)
    return d.draw(hip=(0, 28.8 + .5 * s), chest=1.02, neck=(0, 1), nod=-.06 + .02 * s, hands=[(-21, 29 + .5 * s), (25, 82 + .9 * s)], elbow=5., feet=[(-10, 0, 1.), (10, 0, 1.)])


def series(fn, d, n, loop=False, **o):
    return [fn(d, i / n if loop else i / (n - 1), **o) for i in range(n)]


# ── Centinela ── el andador de placas azules, de frente: cabina encendida, misiles y ametralladora giratoria.
class Mech:
    PLATE, DARKP, AMBER, HAZ = (70, 98, 138), (46, 60, 86), (255, 138, 36), (236, 186, 48)

    def __init__(self):
        P, D, A, H = self.PLATE, self.DARKP, self.AMBER, self.HAZ
        b = Piece()
        b.blob([(-20, 14), (-26, 6), (-25, -10), (-15, -18), (15, -18), (25, -10), (26, 6), (20, 14), (9, 19), (-9, 19)], P, 9, 1.6, .35, soft=False)
        b.blob([(-14, 12), (-17, 3), (-10, -4), (10, -4), (17, 3), (14, 12)], (30, 32, 44), 4, .9, soft=False)
        b.blob([(-11.6, 9.6), (-13.6, 3.6), (-8.6, -1.6), (8.6, -1.6), (13.6, 3.6), (11.6, 9.6)], A, 5, .4, .9, bias=.14, soft=False)
        b.flat([(-8, 8), (-2, 8), (-5, 0), (-8, 1)], (255, 232, 168), alpha=.8, soft=False)
        for x in (-4.4, 4.4):
            b.line([(x, 9.6), (x * .8, -1.6)], (40, 30, 30), 1.1, soft=False)
        for s in (-1, 1):
            b.blob([(s * 15, -5), (s * 24, -4), (s * 23, -10), (s * 15, -15)], D, 3, .8, .2, soft=False)
            for i in range(3):
                b.flat([(s * (16 + i * 2.6), -6), (s * (17.4 + i * 2.6), -6), (s * (15.4 + i * 2.6), -11), (s * (14 + i * 2.6), -11)], H, soft=False)
            b.flat(oval(s * 21, 8, 1.3, 1.3), (180, 196, 220))
        b.blob([(-10, -7), (10, -7), (8, -16), (-8, -16)], D, 3, .9, .2, soft=False)
        for y in (-9.4, -11.8, -14.2):
            b.line([(-7, y), (7, y)], (18, 18, 28), 1.1, soft=False)
        b.blob([(-6, 18), (6, 18), (5, 23), (-5, 23)], D, 2.4, 1.1, .3, soft=False).line([(3, 22), (3, 23)], INK, .8)
        self.body = b
        m = Piece().blob([(-11, 9), (11, 9), (12, 6), (12, -9), (-12, -9), (-12, 6)], P, 5, 1.6, .3, soft=False).blob([(-9, 6), (9, 6), (9, -7), (-9, -7)], (30, 32, 44), 2, .6, soft=False)
        for x in (-4.4, 4.4):
            for y in (2.8, -3.6):
                m.blob(oval(x, y, 3.2, 2.9), H, 2.6, .6, .5).flat(oval(x, y, 1.2, 1.1), (150, 54, 30))
        self.pod = m
        self.arm = Piece().blob([(-7, 6), (7, 6), (8, -4), (5, -12), (-5, -12), (-8, -4)], P, 5, 1.5, .3, soft=False).flat([(-4, 1), (4, 1), (4, -2), (-4, -2)], H, soft=False)
        self.house = Piece().blob(oval(0, 0, 13.5, 12.5, 0, 3), D, 6, 1.6, .3).blob(oval(0, 0, 10.4, 10), (36, 38, 50), 4, .8)
        q = Piece()
        for i in range(6):
            t = i * TAU / 6
            q.blob(oval(6.4 * math.cos(t), 6.4 * math.sin(t), 2.8, 2.8), (112, 118, 134), 2, .9, .6).flat(oval(6.4 * math.cos(t), 6.4 * math.sin(t), 1.4, 1.4), (8, 7, 10))
        self.barrels = q.blob(oval(0, 0, 2.6, 2.6), (90, 96, 112), 2, .8, .6)
        self.thigh = limb(D, 7, 6, True)
        self.shin = Piece().blob([(-7.6, 3), (7.6, 3), (9, -5), (6.4, -14), (-6.4, -14), (-9, -5)], P, 5, 1.5, .35, soft=False).blob(oval(0, 1.4, 4, 3.6), D, 3, .9, .4)
        for i in range(3):
            self.shin.flat([(-4 + i * 3, -5), (-2.4 + i * 3, -5), (-4 + i * 3, -9), (-5.6 + i * 3, -9)], H, soft=False)
        f = Piece()
        for x in (-7.4, 0, 7.4):
            f.blob([(x - 3.4, 3), (x + 3.4, 3), (x * 1.12 + 3.8, -5), (x * 1.12 - 3.8, -5)], mul(P, .9), 3, 1.2, .3, soft=False)
        self.foot = f.blob([(-8, 6), (8, 6), (9.4, 1), (-9.4, 1)], D, 3, 1.2, .3, soft=False)

    def draw(self, x=0., y=56., roll=0., feet=None, spin=0., arms=(0., 0.), kick=0., squash=1., heads=0.):
        c, s = math.cos(roll), math.sin(roll)
        at = lambda u, v: (x + c * u + s * v, y - s * u + c * v)
        feet = feet or [(-19, 0, .98), (19, 0, 1.02)]
        legs = []
        for i, (fx, fy, k) in enumerate(feet):
            sx = -1 if i == 0 else 1
            h, an = at(sx * 13, -12), (fx, fy + 6)
            kn = ((h[0] + an[0]) / 2 + sx * 4, (h[1] + an[1]) / 2 + 3)
            d = Doll.bone(None, self.thigh, h, kn, 1.05)
            shin = place(self.shin, *kn, math.atan2(an[0] - kn[0], -(an[1] - kn[1])) * -1, k, max(.4, math.dist(kn, an) / 14))
            legs.append((k, over(d, shin, place(self.foot, fx, fy + 5 * k, 0, k, k))))
        legs.sort(key=lambda q: q[0])
        out = [q[1] for q in legs]
        for sx in (-1, 1):
            out.append(place(self.pod, *at(sx * 27, 21 + heads), roll + sx * .06))
        out.append(place(self.body, *at(0, 0), roll, 1, squash))
        for i, sx in enumerate((-1, 1)):
            p = at(sx * 33, 4)
            out.append(place(self.arm, *p, roll))
            g = (p[0] + sx * -1.5, p[1] - 15 + arms[i] - kick * (1 if i == 0 else .5))
            k = 1 + .02 * kick
            out += [place(self.house, *g, roll, k, k), place(self.barrels, *g, spin * sx + roll, k, k)]
        return over(*out)


def mech_walk(m, t):
    a = TAU * t
    feet = []
    for i, sx in enumerate((-1, 1)):
        q = (t + .5 * i) % 1
        z, h = (1 - 4 * q, 0) if q < .55 else (-1.2 + 2.2 * sm((q - .55) / .45), 10 * math.sin(math.pi * (q - .55) / .45))
        feet.append((sx * 19, max(0, -1.6 * z + 1.6) + h, 1 + .07 * z + .006 * h))
    s = math.sin(a)
    stomp = abs(math.cos(a)) ** 3
    return m.draw(2.6 * s, 56.6 - 2.4 * stomp, .035 * s, feet, arms=(1.4 * s, -1.4 * s), heads=.8 * stomp)


def mech_aim(m, t):
    a = TAU * t
    return m.draw(.5 * math.sin(a), 56 + .7 * math.sin(a), .008 * math.cos(a), spin=t * TAU / 6, arms=(.8 * math.sin(a), .8 * math.sin(a + .6)))


def mech_fire(m, t):
    j = math.exp(-t * 2)
    return m.draw(.8 * math.sin(t * 40) * j, 55.4 - .8 * j, .012 * math.sin(t * 33) * j, spin=t * TAU / 2, kick=2.6 * j * abs(math.cos(t * 12)))


def mech_hit(m, t):
    k = math.sin(math.pi * t)
    return m.draw(4 * k, 56 - 3 * k, .12 * k, arms=(4 * k, -3 * k))


def mech_low(m, k):
    return m.draw(0, 56 - 15 * k, 0, feet=[(-19 - 4 * k, 0, .98), (19 + 4 * k, 0, 1.02)], arms=(-1 * k, -1 * k), squash=1 - .04 * k)


def mech_down(m, t):
    """Se sacude, dobla una pata y se derrumba sobre los cañones."""
    a = max(0, t - .22) / .78
    f = min(1, a * 1.6) ** 2
    b = math.sin(math.pi * min(1, max(0, (a - .62) / .24))) * 3
    sh = math.sin(t * 60) * 2.4 * max(0, 1 - t * 3)
    return m.draw(sh + 5 * f, 56 - 30 * f + b, .05 * math.sin(t * 40) * (1 - f) + .24 * f, feet=[(-19 - 9 * f, 0, .98), (19 + 5 * f, 0, 1.02)], arms=(-2 * f + 6 * f, 5 * f), heads=-3 * f)
