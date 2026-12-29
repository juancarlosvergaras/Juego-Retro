"""Personajes de La Velada.

    python assets/modelos/build-velada.py            todos, en velada.bin
    python assets/modelos/build-velada.py cap dj     solo esos (para probar), en prueba.bin
"""
import sys
from pathlib import Path
import numpy as np
from escultor import *

HERE = Path(__file__).parent
SIDES = (('L', 1), ('R', -1))


def skeleton(h):
    """Huesos comunes. h: medidas propias de cada cuerpo; mismos nombres para compartir animaciones."""
    b = {'hips': (None, (0, h['hip'], 0)), 'spine': ('hips', (0, h['spine'], 0)), 'chest': ('spine', (0, h['chest'], 0)), 'neck': ('chest', (0, h['neck'], h.get('nz', 0))), 'head': ('neck', (0, h['head'], h.get('nz', 0) + .01))}
    for n in ('jaw', '_eyeL', '_eyeR', '_browL', '_browR'):
        b[n] = ('head', h[n])
    for n, s in SIDES:
        sh, el, wr = h['sh'], h['el'], h['wr']
        b['upper' + n] = ('chest', (s * sh[0], sh[1], sh[2]))
        b['fore' + n] = ('upper' + n, (s * el[0], el[1], el[2]))
        b['hand' + n] = ('fore' + n, (s * wr[0], wr[1], wr[2]))
        b['thigh' + n] = ('hips', (s * h['th'][0], h['th'][1], 0))
        b['shin' + n] = ('thigh' + n, (s * h['kn'][0], h['kn'][1], h['kn'][2]))
        b['foot' + n] = ('shin' + n, (s * h['an'][0], h['an'][1], h['an'][2]))
    return b


def along(a, b, k):
    return tuple(np.array(a) + (np.array(b) - np.array(a)) * k)


def hand(p, s, wrist, elbow, size=1.0, curl=0.0, spread=.16, claw=0.0, out=None):
    """Mano con palma, cuatro dedos de dos falanges y pulgar. curl 0 abierta, 1 cerrada."""
    w = np.array(wrist)
    d = w - np.array(elbow)
    d = d / np.linalg.norm(d)
    up = np.array([0, 0, 1.]) if out is None else np.array(out, float)
    side = np.cross(d, up)
    side /= np.linalg.norm(side)
    up = np.cross(side, d)
    at = lambda a, b, c: tuple(w + (d * a + side * b + up * c) * size)
    palm = S(.018 * size, cap(p, at(.012, .022, 0), at(.062, .028, 0), .021 * size, .02 * size), cap(p, at(.012, -.02, 0), at(.062, -.028, 0), .021 * size, .02 * size), cap(p, at(.0, 0, 0), at(.05, 0, 0), .026 * size, .024 * size))
    fingers = []
    for i, b in enumerate((-.033, -.011, .011, .033)):
        ln = (.04, .046, .044, .034)[i]
        a0 = spread * (i - 1.5)
        q0 = np.array([.066, b, 0])
        c1, c2 = curl * 1.25, curl * 2.7 + .12
        q1 = q0 + ln * np.array([np.cos(c1) * np.cos(a0), np.sin(a0) * np.cos(c1), -np.sin(c1)])
        q2 = q1 + ln * .9 * np.array([np.cos(c2) * np.cos(a0), np.sin(a0) * np.cos(c2) * .6, -np.sin(c2)])
        fingers.append(S(.004 * size, cap(p, at(*q0), at(*q1), .0125 * size, .0118 * size), cap(p, at(*q1), at(*q2), .0118 * size, .009 * size)))
    t = curl * .9
    q0, q1 = np.array([.018, -.036, -.004]), np.array([.045 - .008 * t, -.062 + .02 * t, -.012 - .02 * t])
    q2 = q1 + np.array([.03, -.006 + .03 * t, -.006 - .016 * t])
    thumb = S(.006 * size, cap(p, at(*q0), at(*q1), .0155 * size, .013 * size), cap(p, at(*q1), at(*q2), .013 * size, .0098 * size))
    return S(.007 * size, palm, *fingers, thumb)


# ══ Cap ══
def cap_dollar():
    K = dict(hip=.76, spine=.88, chest=1.0, neck=1.215, head=1.29, jaw=(0, 1.362, .12), _eyeL=(.05, 1.418, .13), _eyeR=(-.05, 1.418, .13), _browL=(.05, 1.438, .14), _browR=(-.05, 1.438, .14),
             sh=(.185, 1.165, 0), el=(.36, 1.0, -.005), wr=(.53, .845, .015), th=(.095, .75), kn=(.128, .425, .012), an=(.148, .1, -.005))
    b = Body('cap', skeleton(K))
    GREEN, DARK, PANTS, SKIN_, HAIR_ = '#53583c', '#353a2d', '#66623f', '#e0a074', '#4c2a1e'
    for n, s in SIDES:
        an, kn = (s * .148, .1, -.005), (s * .128, .425, .012)
        # Bota de caña con puntera, suela gruesa y cordones.
        b.add(lambda p, s=s: S(.03, ell(p, (s * .152, .07, .075), (.066, .055, .105)), ell(p, (s * .15, .08, -.02), (.062, .07, .07)), cap(p, (s * .149, .1, -.012), (s * .145, .235, -.004), .058, .066)), lambda v, n_: rgb('#5a3327') * (.86 + .3 * noise(v, 22, 4))[:, None], LEATHER, ['foot' + n, 'shin' + n], cell=.0065)
        b.add(lambda p, s=s: S(.012, box(p, (s * .152, .018, .078), (.066, .018, .108), .016), box(p, (s * .15, .022, -.03), (.058, .022, .052), .012)), '#241614', LEATHER, 'foot' + n, cell=.0065)
        b.add(lambda p, s=s: U(*[cap(p, (s * .152 - .034, .118 + i * .034, .058 - i * .012), (s * .152 + .034, .128 + i * .034, .058 - i * .012), .0062) for i in range(4)], *[cap(p, (s * .152 + .034, .118 + i * .034, .058 - i * .012), (s * .152 - .034, .128 + i * .034, .058 - i * .012), .0062) for i in range(4)]), '#b08a62', PAINT, ['shin' + n, 'foot' + n], cell=.0045)
        b.add(lambda p, s=s: torus(p, (s * .146, .238, -.004), .062, .016), '#3f231c', LEATHER, 'shin' + n, cell=.006)
        # Rodillera y bolsillo de carga.
        b.add(lambda p, s=s: S(.01, ell(p, (s * .129, .43, .082), (.062, .078, .04)), box(p, (s * .129, .43, .108), (.036, .05, .014), .012)), '#474a34', CLOTH, ['shin' + n, 'thigh' + n], cell=.006, sharp=3)
        b.add(lambda p, s=s: S(.006, box(p, (s * .205, .57, .0), (.02, .062, .05), .014, rot(0, 0, s * .1)), box(p, (s * .21, .625, .0), (.021, .018, .054), .01, rot(0, 0, s * .1))), '#5a583a', CLOTH, 'thigh' + n, cell=.006)
        # Manga con vuelta y antebrazo.
        a, e, w = (s * .185, 1.165, 0), (s * .36, 1.0, -.005), (s * .53, .845, .015)
        b.add(lambda p, a=a, e=e, s=s: S(.02, cap(p, a, along(a, e, .78), .072, .066), ell(p, (s * .178, 1.172, 0), (.075, .066, .074))) + .0035 * np.sin(p[..., 0] * 95 + p[..., 1] * 60) * np.sin(p[..., 2] * 40 + 1), GREEN, CLOTH, ['upper' + n, 'chest'], cell=.0065, shade=.22, sharp=4)
        b.add(lambda p, a=a, e=e: S(.012, cap(p, along(a, e, .8), along(a, e, 1.02), .068, .064)), '#454a33', CLOTH, ['upper' + n, 'fore' + n], cell=.006)
        b.add(lambda p, s=s: box(p, (s * .247, 1.128, .052), (.03, .034, .01), .008, rot(0, s * .5, s * .75)), '#8c2f2b', CLOTH, 'upper' + n, cell=.005)
        b.add(lambda p, a=a, e=e, w=w: S(.02, cap(p, along(a, e, .9), e, .05, .049), cap(p, e, along(e, w, .55), .05, .044), cap(p, along(e, w, .5), w, .044, .034)), SKIN_, SKIN, ['fore' + n, 'upper' + n], cell=.0065)
        b.add(lambda p, e=e, w=w: S(.01, cap(p, along(e, w, .82), along(e, w, .98), .041, .037)), '#26232a', LEATHER, ['fore' + n, 'hand' + n], cell=.006)
    # Pantalón ancho, metido en las botas y con arrugas.
    def trousers(p):
        legs = [S(.05, cap(p, (s * .088, .735, 0), (s * .128, .43, .012), .098, .084), cap(p, (s * .128, .43, .012), (s * .146, .285, 0), .084, .092), ell(p, (s * .146, .262, 0), (.092, .046, .09))) for _, s in SIDES]
        folds = .0055 * np.sin(p[..., 1] * 64 + np.abs(p[..., 0]) * 46 + 9 * p[..., 2]) * np.clip(1.4 - np.abs(p[..., 1] - .33) * 7, 0, 1) + .003 * np.sin(p[..., 1] * 90 - p[..., 0] * 50)
        return S(.045, ell(p, (0, .765, -.005), (.158, .1, .112)), *legs) + folds
    b.add(trousers, PANTS, CLOTH, ['hips', 'thighL', 'thighR', 'shinL', 'shinR'], cell=.0075, shade=.2)
    b.add(lambda p: S(.05, ell(p, (0, 1.06, -.004), (.176, .15, .118)), ell(p, (0, .92, -.002), (.15, .13, .112)), ell(p, (0, 1.17, -.01), (.15, .06, .085))) + .003 * np.sin(p[..., 1] * 80 + p[..., 0] * 30), GREEN, CLOTH, ['spine', 'chest', 'hips'], cell=.0075, shade=.2, sharp=3)
    # Chaleco de combate con hombreras, cremallera y bolsillos.
    def vest(p):
        d = S(.03, box(p, (0, 1.035, -.002), (.166, .125, .124), .075), ell(p, (0, 1.12, 0), (.165, .07, .118)))
        d = cut(d, ell(p, (0, 1.24, .06), (.085, .12, .13)), .02)
        return U(d, *[cap(p, (s * .1, 1.12, .1), (s * .11, 1.205, .0), .026, .03) for _, s in SIDES], *[cap(p, (s * .11, 1.205, 0), (s * .1, 1.12, -.1), .03, .026) for _, s in SIDES])
    b.add(vest, DARK, CLOTH, ['spine', 'chest'], cell=.007, shade=.16, sharp=3)
    b.add(lambda p: U(*[S(.005, box(p, (x, y, z), (w, h, .02), .012, rot(0, x * 2.4, 0)), box(p, (x, y + h - .008, z + .006), (w + .004, .016, .02), .008, rot(0, x * 2.4, 0))) for x, y, z, w, h in ((-.088, .955, .128, .036, .042), (0, .95, .138, .034, .042), (.088, .955, .128, .036, .042), (-.085, 1.062, .124, .034, .032), (.085, 1.062, .124, .034, .032))]), '#42472f', CLOTH, ['spine', 'chest'], cell=.0058, sharp=3)
    b.add(lambda p: U(*[box(p, (x, y, z), (.008, .007, .01), .003) for x, y, z in ((-.088, .985, .158), (0, .98, .168), (.088, .985, .158), (-.085, 1.084, .152), (.085, 1.084, .152))], box(p, (0, 1.06, .128), (.005, .05, .006), .003)), '#c8b27a', METAL, ['spine', 'chest'], cell=.004)
    b.add(lambda p: S(.01, box(p, (0, .832, -.002), (.158, .026, .114), .07)), '#4a2f22', LEATHER, 'hips', cell=.0065)
    b.add(lambda p: cut(box(p, (0, .832, .115), (.03, .024, .01), .008), box(p, (0, .832, .125), (.017, .012, .02), .004)), '#c9a456', METAL, 'hips', cell=.0045)
    b.add(lambda p: U(*[box(p, (s * .15, .815, .045), (.026, .04, .03), .012, rot(0, s * .9, 0)) for _, s in SIDES], box(p, (.13, .81, -.075), (.034, .042, .026), .012), box(p, (-.13, .81, -.075), (.034, .042, .026), .012)), '#4b4a33', CLOTH, 'hips', cell=.006)
    # Pañuelo al cuello.
    b.add(lambda p: S(.02, torus(p, (0, 1.222, .008), .088, .036, rot(.16), (1, .95, 1)), torus(p, (0, 1.252, .0), .08, .028, rot(-.1)), ell(p, (0, 1.19, .1), (.06, .034, .03))) + .005 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 9 + p[..., 1] * 60), '#4d5038', WOOL, ['chest', 'neck', 'head'], cell=.006, sharp=3)
    b.add(lambda p: cap(p, (0, 1.2, 0), (0, 1.32, .01), .055), SKIN_, SKIN, ['neck', 'head'])
    # Cabeza: cara pequeña, mandíbula corta, nariz apenas marcada y orejas.
    b.add(lambda p: S(.012, S(.055, ell(p, (0, 1.442, .012), (.124, .125, .126)), ell(p, (0, 1.366, .054), (.07, .048, .064))), ell(p, (0, 1.402, .139), (.0125, .015, .017)), *[ell(p, (s * .124, 1.415, .004), (.018, .031, .024)) for _, s in SIDES]),
          lambda v, n_: rgb(SKIN_) + (rgb('#c97a58') - rgb(SKIN_)) * np.clip(1 - np.minimum(length(v - V(.07, 1.392, .11)), length(v - V(-.07, 1.392, .11))) / .035, 0, 1)[:, None] * .5, SKIN, 'head', cell=.0055)
    for n, s in SIDES:
        b.add(lambda p, s=s: ell(p, (s * .05, 1.418, .1235), (.0205, .0165, .011), rot(0, s * .36)), '#f3ece2', PAINT, '_eye' + n, cell=.0035, keep=.8)
        b.add(lambda p, s=s: ell(p, (s * .049, 1.4185, .1305), (.0118, .0152, .0085), rot(0, s * .36)), '#2a1712', PAINT, '_eye' + n, cell=.003, keep=.9)
        b.add(lambda p, s=s: ell(p, (s * .049 + .004, 1.4245, .1385), (.0036, .0038, .003)), '#ffffff', GLOW, '_eye' + n, cell=.0018, keep=1)
        b.add(lambda p, s=s: U(cap(p, (s * .02, 1.434, .1375), (s * .078, 1.446, .117), .0068, .005), cap(p, (s * .029, 1.431, .1325), (s * .072, 1.43, .1175), .0032, .0028)), HAIR_, HAIR, '_brow' + n, cell=.003, keep=.9)
    b.add(lambda p: ell(p, (0, 1.362, .1155), (.0235, .0052, .009)), '#6d2f28', PAINT, 'jaw', cell=.0028, keep=.9)

    # Pelo revuelto que asoma del casco.
    rng = np.random.default_rng(3)
    locks = []
    for i, x in enumerate(np.linspace(-.098, .098, 9)):
        z = .118 * np.sqrt(max(.05, 1 - (x / .14) ** 2)) + .022
        tip = 1.418 + .016 * (i % 2) - .022 * abs(x) / .1
        locks.append(((x * .9, 1.49, z - .008), (x * 1.04 + .014 * (-1) ** i, tip, z + .014), .029, .003))
    for s in (1, -1):
        for i, z in enumerate((.062, .03, -.004, -.04, -.076)):
            locks.append(((s * .112, 1.47, z), (s * (.146 + .014 * rng.random()), 1.355 - .016 * (i % 2) - .008 * i, z - .014), .036, .004))
    for i, x in enumerate(np.linspace(-.095, .095, 7)):
        locks.append(((x, 1.47, -.095), (x * 1.18, 1.315 + .02 * (i % 2), -.135 - .012 * (i % 2)), .034, .003))
    b.add(lambda p: S(.008, *[cap(p, *l) for l in locks], ell(p, (0, 1.47, -.035), (.128, .1, .105))), lambda v, n_: rgb(HAIR_) * (.75 + .55 * noise(v * V(1, .25, 1), 60, 2))[:, None], HAIR, 'head', cell=.0055)
    # Casco con ala, cinta y gafas de aviador.
    tilt = rot(-.05)
    b.add(lambda p: S(.014, cut(ell(p, (0, 1.488, -.004), (.17, .152, .19), tilt), box(p, (0, 1.338, 0), (.4, .125, .4), .001, tilt)), torus(p, (0, 1.467, .008), .167, .0115, tilt, (1, 1.05, 1.15))) + .0012 * np.sin(p[..., 0] * 240) * np.sin(p[..., 1] * 240 + p[..., 2] * 120), lambda v, n_: rgb('#666a45') * (.88 + .24 * noise(v, 16, 8))[:, None], CLOTH, 'head', cell=.0068)
    b.add(lambda p: cut(ell(p, (0, 1.503, -.004), (.1735, .1, .1935), tilt), U(box(p, (0, 1.381, 0), (.4, .108, .4), .001, tilt), -box(p, (0, 1.421, 0), (.4, .1, .4), .001, tilt))), '#3c3b2b', LEATHER, 'head', cell=.006)
    glass = lambda p, g: S(.01, *[box(p, (s * .042, 1.532, .18), (.044 + g, .03 + g, .018 + g * .6), .022, rot(-.14, s * .34)) for _, s in SIDES])
    b.add(lambda p: S(.008, glass(p, .006), torus(p, (0, 1.522, -.004), .171, .012, tilt, (1, 1.5, 1.12))), '#4a3024', LEATHER, 'head', cell=.0055)
    b.add(lambda p: glass(p - V(0, 0, .009), -.006), '#a86b54', GLASS, 'head', cell=.0048)
    b.add(lambda p: U(*[cap(p, (s * .128, 1.48, .03), (s * .112, 1.375, .045), .0055, .005) for _, s in SIDES], cap(p, (-.112, 1.375, .045), (0, 1.322, .092), .005), cap(p, (.112, 1.375, .045), (0, 1.322, .092), .005)), '#3a2a20', LEATHER, 'head', cell=.0038)
    return b


def cap_hands():
    """Manos de Cap por separado: cambian de gesto sin deformarse. Van en los huesos de la mano."""
    out = []
    for name, curl, spread in (('abierta', .06, .2), ('floja', .42, .1), ('puno', 1.0, .02), ('mastil', .72, .1), ('pua', .82, .05)):
        for n, s in SIDES:
            b = Body('mano-%s-%s' % (name, n), {'hand' + n: (None, (s * .53, .845, .015))})
            w, e = (s * .53, .845, .015), (s * .36, 1.0, -.005)
            b.add(lambda p, s=s, w=w, e=e, curl=curl, spread=spread: hand(p, s, w, e, 1.16, curl, spread, out=(0, -.1, 1)), lambda v, n_, w=np.array(w), d=(np.array(w) - np.array(e)) / np.linalg.norm(np.array(w) - np.array(e)): np.where((((v - w) @ d) > .098)[:, None], rgb('#e0a074'), rgb('#2b2830')), LEATHER, 'hand' + n, cell=.0046, keep=.55)
            out.append(b)
    return out


def guitar():
    """Guitarra roja de dos cuernos. Mástil hacia +y; la caja en el origen."""
    b = Body('guitarra', {'root': (None, (0, 0, 0))})
    def outline(p):
        x, y = p[..., 0], p[..., 1]
        q = np.stack([x, y, np.zeros_like(x)], -1)
        d = S(.06, ell(q, (0, -.13, 0), (.165, .13, 9)), ell(q, (0, .02, 0), (.135, .1, 9)))
        d = S(.03, d, cap(q, (.09, .05, 0), (.118, .165, 0), .046, .02), cap(q, (-.09, .04, 0), (-.108, .12, 0), .045, .022))
        d = cut(d, ell(q, (.185, -.01, 0), (.055, .06, 9)), .03)
        return cut(cut(d, ell(q, (-.18, -.02, 0), (.05, .055, 9)), .03), ell(q, (0, .17, 0), (.05, .09, 9)), .02)
    slab = lambda p, d, z, h, r: length(np.maximum(np.stack([d + r, np.abs(p[..., 2] - z) - h + r], -1), 0)) + np.minimum(np.maximum(d + r, np.abs(p[..., 2] - z) - h + r), 0) - r
    b.add(lambda p: slab(p, outline(p), 0, .024, .014), lambda v, n_: rgb('#b01f30') * (1.12 - 2.2 * np.clip(-outline(v) * -1 + .02, 0, .2))[:, None], GLASS, 'root', lo=(-.22, -.3, -.04), hi=(.22, .24, .04), cell=.006)
    b.add(lambda p: slab(p, S(.02, ell(p * V(1, 1, 0), (.035, -.03, 0), (.085, .1, 9)), ell(p * V(1, 1, 0), (.06, -.13, 0), (.06, .08, 9)), cap(p * V(1, 1, 0), (.05, .02, 0), (.09, .12, 0), .025, .01)), .0255, .0035, .002), '#e6d9d4', PAINT, 'root', lo=(-.1, -.25, .018), hi=(.18, .18, .034), cell=.0045)
    b.add(lambda p: U(*[box(p, (0, y, .031), (.034, .0085, .006), .004) for y in (.035, -.01, -.055)], box(p, (0, -.105, .031), (.036, .016, .007), .004)), '#f4efe9', PAINT, 'root', cell=.004)
    b.add(lambda p: U(*[cyl(p, (.1, y, .028), (.1, y, .042), .0115) for y in (-.09, -.125, -.16)], cap(p, (.0, -.11, .036), (.05, -.06, .046), .0032)), '#cfc7c2', METAL, 'root', cell=.0038)
    b.add(lambda p: S(.006, box(p, (0, .3, .012), (.022, .26, .012), .009)), '#a8653c', PAINT, 'root', cell=.0055)
    b.add(lambda p: box(p, (0, .31, .024), (.0215, .25, .0045), .003), '#5b2c23', PAINT, 'root', cell=.005)
    b.add(lambda p: U(*[box(p, (0, .53 * (1 - .5 ** (i / 9)) * 1.32 - .13 + .13 + .06, .0292), (.0215, .0017, .0015), .001) for i in range(1, 15)]), '#e9dcc0', METAL, 'root', lo=(-.026, .05, .024), hi=(.026, .58, .034), cell=.0026, keep=.7)
    b.add(lambda p: S(.02, box(p, (-.008, .62, .006), (.034, .058, .011), .01, rot(0, 0, .1)), ell(p, (-.036, .672, .006), (.034, .032, .013)), ell(p, (.022, .585, .006), (.024, .03, .012))), '#d9a06c', PAINT, 'root', cell=.0052)
    b.add(lambda p: U(*[S(.004, cap(p, (-.036, .578 + i * .019, .006), (-.062, .574 + i * .019, .006), .0035), ell(p, (-.068, .573 + i * .019, .006), (.009, .0065, .006))) for i in range(6)]), '#efe9e0', METAL, 'root', cell=.0036)
    b.add(lambda p: U(*[cap(p, (-.015 + i * .006, -.115, .039), (-.013 + i * .0052, .575, .031), .0009) for i in range(6)]), '#fff3dc', METAL, 'root', lo=(-.02, -.13, .025), hi=(.022, .59, .045), cell=.0022, keep=.35)
    return b


# ══ DJ Mortaja ══
def dj():
    K = dict(hip=.98, spine=1.12, chest=1.28, neck=1.55, head=1.66, nz=.035, jaw=(0, 1.765, .06), _eyeL=(.06, 1.86, .15), _eyeR=(-.06, 1.86, .15), _browL=(.06, 1.93, .16), _browR=(-.06, 1.93, .16),
             sh=(.31, 1.45, 0), el=(.55, 1.19, -.01), wr=(.78, .945, .04), th=(.12, .96), kn=(.15, .52, .015), an=(.17, .1, 0))
    b = Body('dj', skeleton(K))
    GREY = '#7f7d83'
    def flesh(v, n_):
        c = rgb(GREY) * (.82 + .3 * noise(v, 13, 6))[:, None]
        c = np.where((noise(v * V(1, .7, 1), 9, 21) > .68)[:, None], c * .74 + rgb('#4a5b52') * .2, c)
        return c
    wrinkle = lambda p: .0035 * np.sin(p[..., 1] * 120 + 14 * noise(p, 12, 3)) * noise(p, 18, 9)
    # Cráneo alargado, pómulos altos, cuencas hundidas y nariz comida.
    def skull(p):
        d = S(.05, ell(p, (0, 1.9, .015), (.136, .142, .158)), ell(p, (0, 1.815, .06), (.112, .075, .11)))
        d = S(.02, d, *[ell(p, (s * .088, 1.822, .12), (.036, .022, .04)) for _, s in SIDES], cap(p, (-.075, 1.905, .148), (.075, 1.905, .148), .024))
        d = cut(d, U(*[ell(p, (s * .06, 1.862, .165), (.036, .03, .035)) for _, s in SIDES]), .02)
        d = cut(d, U(*[ell(p, (s * .013, 1.808, .175), (.0095, .02, .03), rot(0, 0, s * .3)) for _, s in SIDES]), .006)
        d = cut(d, ell(p, (0, 1.735, .125), (.082, .052, .1)), .014)
        return S(.012, d, *[ell(p, (s * .142, 1.835, .0), (.018, .04, .03)) for _, s in SIDES]) + wrinkle(p)
    b.add(skull, flesh, ROT, 'head', cell=.0068)
    b.add(lambda p: S(.02, S(.03, ell(p, (0, 1.7, .075), (.088, .04, .085)), *[cap(p, (s * .09, 1.79, .015), (s * .07, 1.705, .06), .03, .028) for _, s in SIDES]), ell(p, (0, 1.685, .13), (.045, .03, .03))) + wrinkle(p), flesh, ROT, 'jaw', cell=.0065)
    b.add(lambda p: S(.02, ell(p, (0, 1.742, .06), (.076, .05, .07)), ell(p, (0, 1.73, .03), (.07, .05, .06))), '#2b0f2a', PAINT, ['head', 'jaw'], cell=.007)
    b.add(lambda p: S(.01, ell(p, (0, 1.727, .095), (.04, .013, .05), rot(-.12))), '#8a3a6a', SKIN, 'jaw', cell=.0055)
    teeth = lambda up: [(a, .0) for a in (np.linspace(-1.02, 1.02, 8) if up else np.linspace(-.95, .95, 7))]
    def row(p, up):
        out = []
        for i, (a, _) in enumerate(teeth(up)):
            if (up and i in (2,)) or (not up and i in (3, 5)):
                continue
            h = (.017, .02, .015, .021, .018, .012, .02, .016)[i]
            y = 1.779 - h * .8 if up else 1.713 + h * .8
            x, z = .068 * np.sin(a), .062 + .094 * np.cos(a)
            out.append(box(p, (x, y, z), (.0105, h, .008), .005, rot(0, a * .8, .1 * np.sin(i * 5))))
        return U(*out)
    b.add(lambda p: row(p, True), '#d9c0b4', PAINT, 'head', cell=.0045)
    b.add(lambda p: row(p, False), '#cfb4a8', PAINT, 'jaw', cell=.0045)
    b.add(lambda p: S(.03, cap(p, (0, 1.46, -.01), (0, 1.72, .02), .098, .078), *[cap(p, (s * .066, 1.53, .07), (s * .062, 1.68, .062), .017, .013) for _, s in SIDES]) + wrinkle(p), flesh, ROT, ['neck', 'chest', 'head'], cell=.0075, sharp=3)
    # Gafas de persiana: marco grueso y cuatro láminas de luz.
    curve_z = lambda p: p + np.stack([np.zeros_like(p[..., 0]), np.zeros_like(p[..., 0]), 3.0 * p[..., 0] ** 2], -1)
    def frame(p):
        q = curve_z(p)
        d = box(q, (0, 1.872, .196), (.166, .062, .016), .02)
        d = cut(d, U(*[box(q, (0, 1.918 - i * .031, .196), (.146, .0095, .05), .006) for i in range(4)]), .003)
        return U(d, *[cap(p, (s * .158, 1.88, .118), (s * .165, 1.875, -.02), .013) for _, s in SIDES])
    b.add(frame, '#1f1636', GLASS, 'head', cell=.0055)
    b.add(lambda p: U(*[box(curve_z(p), (0, 1.918 - i * .031, .194), (.144, .0088, .013), .006) for i in range(4)]), lambda v, n_: np.where((v[:, 1] > 1.872)[:, None], rgb('#ff5ae0'), rgb('#a05cff')), GLOW, 'head', cell=.005)
    # Cascos.
    b.add(lambda p: cut(torus(p, (0, 1.875, -.012), .19, .024, rot(np.pi / 2), (1, 1.06, 1.5)), box(p, (0, 1.7, 0), (.4, .19, .4), .001)), '#241b3e', LEATHER, 'head', cell=.0065)
    b.add(lambda p: U(*[S(.01, cyl(p, (s * .142, 1.866, -.01), (s * .215, 1.862, -.01), .082, .02), cyl(p, (s * .21, 1.862, -.01), (s * .232, 1.862, -.01), .056, .012)) for _, s in SIDES]), '#2c2150', LEATHER, 'head', cell=.0068)
    b.add(lambda p: U(*[torus(p, (s * .222, 1.862, -.01), .064, .0065, rot(0, 0, np.pi / 2)) for _, s in SIDES]), '#5ad8ff', GLOW, 'head', cell=.0045)
    # Torso huesudo y camisa de flores abierta.
    def torso(p):
        d = S(.07, ell(p, (0, 1.36, 0), (.235, .17, .152)), ell(p, (0, 1.15, .012), (.195, .17, .145)), ell(p, (0, 1.465, -.015), (.27, .075, .105)))
        return cut(d, cap(p, (0, 1.2, .185), (0, 1.44, .18), .024), .03) + wrinkle(p) * .8 + .004 * np.sin(p[..., 1] * 95) * np.clip(1 - np.abs(p[..., 1] - 1.28) * 9, 0, 1)
    b.add(torso, flesh, ROT, ['spine', 'chest', 'hips'], cell=.0085, sharp=3)
    def shirt(p):
        d = S(.06, ell(p, (0, 1.36, -.005), (.275, .19, .186)), ell(p, (0, 1.1, 0), (.25, .25, .19)), ell(p, (0, 1.47, -.018), (.33, .092, .136)))
        d = np.maximum(d, -(d + .016))
        gap = .042 + .11 * np.clip((p[..., 1] - 1.0) / .5, 0, 1)
        d = np.maximum(d, -np.maximum(np.abs(p[..., 0]) - gap, -p[..., 2] + .02))
        d = np.maximum(d, .93 + .014 * np.sin(p[..., 0] * 20) - p[..., 1])
        return cut(d, cap(p, (0, 1.52, .0), (0, 1.9, .03), .118, .14), .01) + .004 * np.sin(p[..., 1] * 40 + p[..., 0] * 22)
    b.add(shirt, '#ffffff', HAWAII, ['spine', 'chest', 'hips'], cell=.0078, keep=.6, sharp=3)
    for n, s in SIDES:
        a, e, w = (s * .31, 1.45, 0), (s * .55, 1.19, -.01), (s * .78, .945, .04)
        b.add(lambda p, s=s: np.maximum(np.maximum(shirt(p) - .011, -(shirt(p) + .006)), np.maximum(np.maximum(np.abs(p[..., 0] - s * (.135 + .18 * (p[..., 1] - 1.45))) - .062 * np.clip((p[..., 1] - 1.36) / .13, 0, 1), p[..., 1] - 1.53), -p[..., 2])), '#ffffff', HAWAII, 'chest', cell=.0062)
        def sleeve(p, a=a, e=e, s=s):
            d = S(.04, cap(p, a, along(a, e, .8), .112, .138), ell(p, (s * .27, 1.46, -.005), (.12, .1, .12)))
            d = np.maximum(d, -(d + .015))
            ax = (np.array(e) - np.array(a)) / np.linalg.norm(np.array(e) - np.array(a))
            t = (p - V(*a)) @ ax.astype(np.float32)
            return np.maximum(np.maximum(d, t - .27), -.12 - t)
        b.add(sleeve, '#ffffff', HAWAII, ['upper' + n, 'chest'], cell=.0078, keep=.6, sharp=4)
        b.add(lambda p, a=a, e=e, w=w: S(.03, cap(p, a, e, .07, .06), cap(p, e, along(e, w, .4), .062, .07), cap(p, along(e, w, .4), w, .07, .046), ell(p, e, (.058, .058, .062))) + wrinkle(p), flesh, ROT, ['upper' + n, 'fore' + n], cell=.0078)
        b.add(lambda p, e=e, w=w: U(torus((p - V(*along(e, w, .86))) @ aim(np.array(w) - np.array(e)), (0, 0, 0), .058, .0105), torus((p - V(*along(e, w, .78))) @ aim(np.array(w) - np.array(e)), (0, 0, 0), .062, .008)), '#ff4fa8' if s > 0 else '#ffb45a', PAINT, 'fore' + n, cell=.0052)
        # Pantalón corto de playa y zancas: solo se ven en las escenas de cuerpo entero.
        kn, an = (s * .15, .52, .015), (s * .17, .1, 0)
        b.add(lambda p, kn=kn, an=an: S(.03, cap(p, (kn[0], .62, .0), kn, .062, .056), cap(p, kn, an, .054, .038), ell(p, kn, (.058, .06, .06))) + wrinkle(p), flesh, ROT, ['thigh' + n, 'shin' + n], cell=.0085)
        b.add(lambda p, s=s: S(.03, ell(p, (s * .175, .05, .1), (.06, .04, .13)), ell(p, (s * .172, .075, -.01), (.05, .06, .06)), *[ell(p, (s * .175 + (i - 2) * .022, .03, .215 - abs(i - 1.6) * .008), (.014, .016, .02)) for i in range(5)]), flesh, ROT, 'foot' + n, cell=.0075)
    b.add(lambda p: S(.05, ell(p, (0, .97, 0), (.225, .12, .165)), *[cap(p, (s * .12, .95, 0), (s * .15, .68, .01), .14, .145) for _, s in SIDES]), '#2f2456', CLOTH, ['hips', 'thighL', 'thighR'], cell=.0095, shade=.2)
    # Cadena de eslabones que cuelga sobre el pecho.
    pts = []
    for u in np.linspace(0, 1, 21):
        a = -np.pi * (u - .5) * 1.72
        x = .15 * np.sin(a)
        y = 1.535 - .2 * max(0, np.cos(a)) ** 1.5 + .012
        z = .19 * np.cos(a * .96) - .006 + .016 * max(0, np.cos(a))
        pts.append(np.array([x, y, z]))
    def chain(p):
        out = []
        for i in range(20):
            m, d = (pts[i] + pts[i + 1]) / 2, pts[i + 1] - pts[i]
            f = aim(d, (i % 2) * np.pi / 2)
            q = (p - V(*m)) @ f
            out.append(np.hypot(np.hypot(np.maximum(np.abs(q[..., 1]) - .009, 0), q[..., 0]) - .0145, q[..., 2]) - .0062)
        return U(*out)
    b.add(chain, '#ffb066', METAL, ['chest', 'neck'], cell=.0046, keep=.6, sharp=3)
    return b


def aim(d, roll=0.0):
    """Base cuyo eje y sigue a d."""
    y = np.array(d, float)
    y /= np.linalg.norm(y)
    x = np.cross(y, (0, 0, 1.) if abs(y[2]) < .9 else (1., 0, 0))
    x /= np.linalg.norm(x)
    z = np.cross(x, y)
    c, s = np.cos(roll), np.sin(roll)
    return np.stack([x * c + z * s, y, -x * s + z * c], 1).astype(np.float32)


def dj_hands():
    out = []
    for name, curl, spread in (('abierta', .1, .26), ('garra', .4, .2), ('puno', 1.0, .02), ('senala', .95, .04), ('plato', .26, .16)):
        for n, s in SIDES:
            w, e = (s * .78, .945, .04), (s * .55, 1.19, -.01)
            b = Body('zarpa-%s-%s' % (name, n), {'hand' + n: (None, w)})
            size = 1.85
            d = (np.array(w) - np.array(e)) / np.linalg.norm(np.array(w) - np.array(e))
            def shape(p, s=s, w=w, e=e, d=d, curl=curl, spread=spread, name=name):
                h = hand(p, s, w, e, size, curl, spread, out=(0, -.1, 1))
                if name == 'senala':
                    up = np.array([0, -.1, 1.]); side = np.cross(d, up); side /= np.linalg.norm(side); up = np.cross(side, d)
                    at = lambda a, b_, c: tuple(np.array(w) + (d * a + side * b_ + up * c) * size)
                    h = S(.008, h, cap(p, at(.066, -.033, .004), at(.112, -.036, .006), .0215, .02), cap(p, at(.112, -.036, .006), at(.156, -.036, .002), .02, .0155))
                return S(.03, h, cap(p, along(e, w, .9), w, .044, .042)) + .0025 * np.sin(p[..., 1] * 150 + p[..., 0] * 80)
            tone = lambda v, n_: rgb('#7f7d83') * (.82 + .3 * noise(v, 16, 6))[:, None]
            b.add(shape, tone, ROT, 'hand' + n, cell=.0062, keep=.55)
            out.append(b)
    return out


# ══ Vecinos ══
def neighbour(name, skin='#7d8c78', shirt='#8a5a7a', pants='#3c3a5a', top='camisa', hat=None, hair='#4a4152', belly=0.0, girth=1.0, eye='#fff2b0', extra=None, seed=1, sleeves='corta', shoes='#3a2a2e', skirt=None, apron=None, beard=None, hatc='#54406a'):
    g = girth
    K = dict(hip=.84, spine=.97, chest=1.09, neck=1.3, head=1.38, nz=.02, jaw=(0, 1.468, .05), _eyeL=(.056, 1.55, .125), _eyeR=(-.056, 1.55, .125), _browL=(.056, 1.6, .13), _browR=(-.056, 1.6, .13),
             sh=(.19 * g, 1.24, 0), el=(.36 * g, 1.03, -.01), wr=(.51 * g, .82, .03), th=(.1, .82), kn=(.125, .455, .01), an=(.14, .1, 0))
    b = Body(name, skeleton(K))
    rng = np.random.default_rng(seed)

    def flesh(v, n_):
        c = rgb(skin) * (.8 + .36 * noise(v, 13, seed))[:, None]
        return np.where((noise(v, 10, seed + 9) > .7)[:, None], c * .66 + rgb('#4a2f4a') * .22, c)
    rough = lambda p: .003 * np.sin(p[..., 1] * 110 + 12 * noise(p, 12, seed)) * noise(p, 16, seed + 4)

    def skull(p):
        d = S(.05, ell(p, (0, 1.585, .01), (.142, .14, .148)), ell(p, (0, 1.505, .05), (.11, .07, .1)))
        d = S(.02, d, *[ell(p, (s * .086, 1.507, .108), (.034, .02, .036)) for _, s in SIDES], cap(p, (-.075, 1.598, .136), (.075, 1.598, .136), .022))
        d = cut(d, U(*[ell(p, (s * .056, 1.552, .15), (.04 + .006 * (s > 0), .038, .04)) for _, s in SIDES]), .02)
        d = cut(d, U(*[ell(p, (s * .012, 1.503, .162), (.0085, .017, .028), rot(0, 0, s * .3)) for _, s in SIDES]), .005)
        d = cut(d, ell(p, (0, 1.44, .115), (.078, .044, .09)), .012)
        return S(.012, d, *[ell(p, (s * .145, 1.53, .0), (.018, .036, .028)) for _, s in SIDES]) + rough(p)
    b.add(skull, flesh, ROT, 'head', cell=.0085)
    b.add(lambda p: S(.02, S(.03, ell(p, (0, 1.408, .062), (.082, .036, .078)), *[cap(p, (s * .088, 1.49, .01), (s * .066, 1.412, .05), .028, .026) for _, s in SIDES]), ell(p, (0, 1.396, .112), (.042, .026, .026))) + rough(p), flesh, ROT, 'jaw', cell=.0085)
    b.add(lambda p: ell(p, (0, 1.447, .045), (.07, .046, .066)), '#2b0f2a', PAINT, ['head', 'jaw'], cell=.009)
    up, low = rng.random(6) > .25, rng.random(5) > .35
    b.add(lambda p: U(*[box(p, (.062 * np.sin(a), 1.474, .05 + .088 * np.cos(a)), (.0105, .015 + .004 * (i % 2), .008), .005, rot(0, a * .8, 0)) for i, a in enumerate(np.linspace(-.95, .95, 6)) if up[i] or i in (1, 4)]), '#d8c8a8', PAINT, 'head', cell=.0058)
    b.add(lambda p: U(*[box(p, (.058 * np.sin(a), 1.43, .05 + .084 * np.cos(a)), (.0105, .014 + .004 * (i % 2), .008), .005, rot(0, a * .8, 0)) for i, a in enumerate(np.linspace(-.9, .9, 5)) if low[i] or i == 1]), '#cdb998', PAINT, 'jaw', cell=.0058)
    for n, s in SIDES:
        big = 1.18 if s > 0 else .95
        b.add(lambda p, s=s, big=big: ell(p, (s * .056, 1.551, .118), (.031 * big, .031 * big, .026)), eye, PAINT, '_eye' + n, cell=.0062)
        b.add(lambda p, s=s, big=big: ell(p, (s * .053, 1.55, .1415), (.0105 * big, .0118 * big, .006)), '#26122a', PAINT, '_eye' + n, cell=.0042)
        b.add(lambda p, s=s: cap(p, (s * .026, 1.604, .148), (s * .09, 1.612, .126), .0095, .006), hair, HAIR, '_brow' + n, cell=.0055)
    b.add(lambda p: cap(p, (0, 1.24, 0), (0, 1.45, .012), .062, .056) + rough(p), flesh, ROT, ['neck', 'chest', 'head'], cell=.0095, sharp=3)
    # Tronco, brazos y manos en una sola piel.
    def flesh_body(p):
        arms = [S(.025, cap(p, (s * .19 * g, 1.235, 0), (s * .36 * g, 1.03, -.01), .05, .044), cap(p, (s * .36 * g, 1.03, -.01), (s * .51 * g, .82, .03), .046, .033)) for _, s in SIDES]
        return S(.03, ell(p, (0, 1.13, 0), (.15 * g, .13, .1)), *arms) + rough(p)
    b.add(flesh_body, flesh, ROT, ['spine', 'chest', 'upperL', 'upperR', 'foreL', 'foreR'], cell=.0095, sharp=5)
    for n, s in SIDES:
        b.add(lambda p, s=s: hand(p, s, (s * .51 * g, .82, .03), (s * .36 * g, 1.03, -.01), 1.2, .32, .16, out=(0, -.1, 1)), flesh, ROT, 'hand' + n, cell=.0072, keep=.6)
    legs = lambda p, r1, r2: [S(.03, cap(p, (s * .1, .82, 0), (s * .125, .455, .01), r1, r2), cap(p, (s * .125, .455, .01), (s * .14, .13, -.002), r2, r2 * .94)) for _, s in SIDES]
    if skirt:
        b.add(lambda p: S(.03, *[cap(p, (s * .1, .8, 0), (s * .125, .455, .01), .05, .042) for _, s in SIDES], *[cap(p, (s * .125, .455, .01), (s * .14, .1, 0), .042, .03) for _, s in SIDES]) + rough(p), flesh, ROT, ['hips', 'thighL', 'thighR', 'shinL', 'shinR'], cell=.0095)
        def cone(p):
            y, a = p[..., 1], np.arctan2(p[..., 0], p[..., 2])
            t = np.clip((.94 - y) / (.94 - skirt), 0, 1)
            r = (.135 + .17 * t ** .8) * (g * .5 + .5) + belly * .4 + .012 * t * np.sin(a * 11)
            d = (np.hypot(p[..., 0], p[..., 2] * 1.12) - r) * .9
            d = np.maximum(np.abs(d) - .008, np.maximum(y - .98, skirt + .022 * np.sin(a * 7 + 2) + .01 * np.sin(a * 23) - y))
            return d
        b.add(cone, shirt, CLOTH, ['hips', 'thighL', 'thighR'], cell=.0095, shade=.24, sharp=2, seed=seed)
    else:
        hem = lambda p: .13 + .03 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 5 + p[..., 0] * 30) - p[..., 1]
        b.add(lambda p: np.maximum(S(.05, ell(p, (0, .84, 0), (.15 * g + belly * .5, .1, .11 + belly * .4)), *legs(p, .086, .072)) + .004 * np.sin(p[..., 1] * 70 + p[..., 0] * 40), hem(p)), pants, CLOTH, ['hips', 'thighL', 'thighR', 'shinL', 'shinR'], cell=.0095, shade=.26, seed=seed)
        b.add(lambda p: S(.03, *[cap(p, (s * .137, .3, 0), (s * .14, .08, 0), .04, .034) for _, s in SIDES]), flesh, ROT, ['shinL', 'shinR'], cell=.0095)
    for n, s in SIDES:
        bare = s < 0 and seed % 3 == 0
        b.add(lambda p, s=s: S(.025, ell(p, (s * .144, .048, .07), (.052, .04, .1)), ell(p, (s * .142, .066, -.012), (.047, .055, .055))), flesh if bare else shoes, ROT if bare else LEATHER, 'foot' + n, cell=.0085)

    def blouse(p):
        d = S(.05, ell(p, (0, 1.13, -.002), (.175 * g, .14, .122)), ell(p, (0, .98, .012), (.152 * g + belly * .55, .14, .115 + belly)), ell(p, (0, 1.232, -.008), (.195 * g, .055, .088)))
        cuff = .74 if sleeves == 'corta' else 1.72
        for _, s in SIDES:
            a, e, w = np.array((s * .19 * g, 1.235, 0)), np.array((s * .36 * g, 1.03, -.01)), np.array((s * .51 * g, .82, .03))
            arm = cap(p, a, along(a, e, min(1, cuff)), .068, .07 if cuff < 1 else .058)
            if cuff > 1:
                arm = S(.02, arm, cap(p, e, along(e, w, cuff - 1), .058, .056))
            d = S(.03, d, arm)
        a = np.arctan2(p[..., 0], p[..., 2])
        d = np.maximum(d, (.85 if not skirt else .9) + .022 * np.sin(a * 6 + seed) + .012 * np.sin(a * 17) - p[..., 1])
        return cut(d, ell(p, (0, 1.29, .03), (.082, .07, .1)), .012) + .004 * np.sin(p[..., 1] * 60 + p[..., 0] * 36)
    # Pechera, peto y delantal son paños aparte: el corte queda limpio.
    def panel(region, color, out=.007):
        b.add(lambda p: np.maximum(np.maximum(blouse(p) - out, -(blouse(p) + .006)), np.maximum(region(p), -p[..., 2])), color, CLOTH, ['spine', 'chest', 'hips'], cell=.0075, shade=.16, sharp=4, seed=seed)
    b.add(blouse, shirt, STRIPE if top == 'rayas' else CLOTH, ['spine', 'chest', 'hips', 'upperL', 'upperR', 'foreL', 'foreR'], cell=.0085, shade=.2, sharp=4, seed=seed)
    if top == 'saco':
        panel(lambda p: np.abs(p[..., 0]) - (.02 + .4 * np.clip(p[..., 1] - 1.0, 0, .22)), '#e6dccb')
    if top == 'peto':
        panel(lambda p: np.maximum(np.abs(p[..., 0]) - .115, p[..., 1] - 1.13), pants, .009)
    if apron:
        panel(lambda p: np.maximum(np.abs(p[..., 0]) - .105, p[..., 1] - 1.2), apron, .009)
    if apron and skirt:
        b.add(lambda p: np.maximum(np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2] * 1.12) - ((.15 + .17 * np.clip((.94 - p[..., 1]) / (.94 - skirt), 0, 1) ** .8) * (g * .5 + .5) + belly * .4)) - .008, np.abs(p[..., 0]) - .13), np.maximum(np.maximum(p[..., 1] - .97, skirt + .12 - p[..., 1]), -p[..., 2])), apron, CLOTH, ['hips', 'thighL', 'thighR'], cell=.0085, sharp=2, shade=.2)
    if top == 'saco':
        b.add(lambda p: S(.004, box(p, (0, 1.12, .125 + belly * .3), (.018, .085, .008), .006, rot(-.06)), box(p, (0, 1.215, .108), (.016, .014, .012), .006)), '#a83244', CLOTH, 'chest', cell=.0062)
    if top == 'peto':
        b.add(lambda p: U(*[cap(p, (s * .085, 1.12, .118), (s * .1, 1.275, .03), .014) for _, s in SIDES], *[cap(p, (s * .1, 1.275, .03), (s * .08, 1.12, -.12), .014) for _, s in SIDES]), pants, CLOTH, 'chest', cell=.0075)
        b.add(lambda p: U(*[ell(p, (s * .085, 1.125, .135), (.013, .013, .008)) for _, s in SIDES]), '#e8c35a', METAL, 'chest', cell=.0052)
    HATS = {
        'moño': lambda p: S(.02, ell(p, (0, 1.6, -.02), (.152, .135, .15)), ell(p, (0, 1.76, -.03), (.066, .058, .064))),
        'largo': lambda p: S(.02, ell(p, (0, 1.608, -.022), (.153, .136, .152)), *[cap(p, (s * .125, 1.58, -.03), (s * .15, 1.22, -.02 + .02 * s), .05, .022) for _, s in SIDES], cap(p, (0, 1.6, -.1), (0, 1.2, -.13), .09, .05)),
        'coletas': lambda p: S(.012, ell(p, (0, 1.605, -.018), (.152, .136, .15)), *[S(.02, cap(p, (s * .14, 1.64, -.02), (s * .21, 1.6, -.02), .035), cap(p, (s * .21, 1.6, -.02), (s * .235, 1.44, .0), .042, .012)) for _, s in SIDES]),
        'rizos': lambda p: S(.02, ell(p, (0, 1.64, -.02), (.18, .15, .17)), *[ell(p, (.175 * np.cos(a), 1.62 + .09 * np.sin(a * 3), .165 * np.sin(a) - .02), (.06, .058, .06)) for a in np.linspace(0, 2 * np.pi, 11)[:-1] if not (np.sin(a) > .5)], *[ell(p, (.1 * np.cos(a), 1.765, .1 * np.sin(a) - .02), (.062, .05, .062)) for a in np.linspace(0, 2 * np.pi, 6)[:-1]]),
        'cresta': lambda p: S(.006, *[cap(p, (0, 1.69 - .3 * abs(i - 2.2) * .05, .1 - i * .052), (0, 1.86 - .012 * (i - 2) ** 2, .12 - i * .07), .034, .004) for i in range(6)]),
        'laterales': lambda p: S(.015, *[ell(p, (s * .14, 1.56, -.03 - i * .035), (.026, .045, .032)) for _, s in SIDES for i in range(3)], ell(p, (0, 1.55, -.135), (.1, .05, .03))),
    }
    kind = {'copa': 'laterales', 'gorra': 'laterales', 'paja': 'laterales', 'flores': 'largo', 'boina': 'laterales'}.get(hat, hat)
    if kind in HATS:
        fn = HATS[kind]
        face = lambda p: ell(p, (0, 1.5, .12), (.118, .125, .1))
        b.add((lambda p: cut(fn(p), face(p), .02)) if kind in ('moño', 'largo', 'coletas', 'rizos') else fn, lambda v, n_: rgb(hair) * (.7 + .6 * noise(v * V(1, .3, 1), 55, seed))[:, None], HAIR, ['head', 'neck', 'chest'] if kind == 'largo' else 'head', cell=.0085, sharp=3)
    if hat == 'copa':
        t = rot(-.1, 0, .12)
        b.add(lambda p: S(.012, box(p, (.02, 1.83, -.02), (.108, .115, .108), .05, t), ell(p, (0, 1.708, .0), (.205, .02, .205), t)), hatc, CLOTH, 'head', cell=.0085, shade=.15)
        b.add(lambda p: torus((p - V(.005, 1.74, -.012)) @ t, (0, 0, 0), .104, .018), '#d86a4a', CLOTH, 'head', cell=.0075)
    if hat == 'gorra':
        b.add(lambda p: S(.012, cut(ell(p, (0, 1.655, -.01), (.16, .115, .162)), box(p, (0, 1.53, 0), (.3, .12, .3), .001)), box(p, (0, 1.662, .16), (.1, .009, .075), .008, rot(.16))), hatc, CLOTH, 'head', cell=.0085)
        b.add(lambda p: ell(p, (0, 1.71, .136), (.03, .024, .012), rot(-.4)), '#e8c35a', METAL, 'head', cell=.0055)
    if hat == 'paja':
        b.add(lambda p: S(.02, ell(p, (0, 1.71, -.01), (.125, .1, .125)), ell(p, (0, 1.675, .0), (.265, .018, .265), rot(-.08, 0, -.06))) + .0025 * np.sin(np.hypot(p[..., 0], p[..., 2]) * 190), hatc, CLOTH, 'head', cell=.0085)
        b.add(lambda p: torus(p, (0, 1.7, -.01), .122, .014), '#6a3038', CLOTH, 'head', cell=.0075)
    if hat == 'flores':
        for i, a in enumerate(np.linspace(-1.9, 1.9, 7)):
            c0 = np.array([.152 * np.sin(a), 1.672 + .01 * (i % 2), .148 * np.cos(a) - .012])
            b.add(lambda p, c0=c0, i=i: S(.004, *[ell(p, c0 + np.array([.026 * np.cos(q), .026 * np.sin(q), .012]), (.02, .02, .012)) for q in np.linspace(0, 6.28, 6)[:-1]]), ['#ff6f9a', '#ffd05a', '#b98aff'][i % 3], PAINT, 'head', cell=.006)
            b.add(lambda p, c0=c0: ell(p, c0 + np.array([0, 0, .022]), (.012, .012, .01)), '#7a3a2a', PAINT, 'head', cell=.0055)
    if hat == 'moño' and apron:
        b.add(lambda p: cut(ell(p, (0, 1.638, -.018), (.16, .118, .158)), box(p, (0, 1.53, 0), (.3, .115, .3), .001)), '#d85a5a', CLOTH, 'head', cell=.0085)
    if beard:
        b.add(lambda p: S(.012, *[cap(p, (s * .008, 1.492, .16), (s * .085, 1.47, .125), .017, .006) for _, s in SIDES], *([cap(p, (x, 1.4, .1), (x * .6, 1.24, .12), .034, .006) for x in (-.05, 0, .05)] if beard == 'larga' else [])), hair, HAIR, 'head' if beard != 'larga' else 'jaw', cell=.0075)
    if extra == 'gafas':
        b.add(lambda p: U(*[torus(p, (s * .058, 1.552, .158), .038, .0055, rot(np.pi / 2, 0, 0)) for _, s in SIDES], cap(p, (-.02, 1.56, .164), (.02, 1.56, .164), .0045), *[cap(p, (s * .095, 1.556, .15), (s * .148, 1.55, .0), .0045) for _, s in SIDES]), '#e8c35a', METAL, 'head', cell=.0048)
    if extra == 'monoculo':
        b.add(lambda p: U(torus(p, (.058, 1.552, .16), .041, .0062, rot(np.pi / 2, 0, 0)), cap(p, (.095, 1.53, .155), (.11, 1.28, .11), .003)), '#e8c35a', METAL, ['head', 'chest'], cell=.0048)
    if extra == 'bolsa':
        b.add(lambda p: S(.01, box(p, (.2, .86, .03), (.045, .1, .12), .03), box(p, (.25, .9, .03), (.012, .07, .11), .01)), '#7a5236', LEATHER, 'hips', cell=.0085)
        b.add(lambda p: U(cap(p, (.19, .94, .07), (-.12, 1.26, .07), .016), cap(p, (.19, .94, -.03), (-.12, 1.26, -.07), .016)), '#5a3a28', LEATHER, ['chest', 'spine', 'hips'], cell=.0075, sharp=3)
        b.add(lambda p: U(*[box(p, (.2 + x, .98 + y, .03 + z), (.028, .038, .003), .002, rot(.2 * z, 0, q)) for x, y, z, q in ((0, 0, .02, .2), (.01, .01, -.04, -.2), (-.01, .015, .07, .1))]), '#efe6cf', PAINT, 'hips', cell=.0055)
    if extra == 'puas':
        b.add(lambda p: U(*[S(.004, ell(p, (.085 * np.sin(a), 1.2 - .06 * np.cos(a), .115 + .02 * np.cos(a)), (.015, .018, .005))) for a in np.linspace(-1.2, 1.2, 6)]), lambda v, n_: np.array([[255, 111, 190], [88, 220, 255], [125, 255, 160]])[(np.round(v[:, 0] * 40).astype(int)) % 3], PAINT, 'chest', cell=.0052)
    if extra == 'chaleco':
        b.add(lambda p: np.maximum(np.maximum(ell(p, (0, 1.1, -.002), (.186 * g, .19, .136 + belly * .8)), .92 - p[..., 1]), .035 + .1 * np.clip(p[..., 1] - 1.0, 0, 1) - np.abs(p[..., 0]) - 9 * (p[..., 2] < 0)), '#241f2c', LEATHER, ['spine', 'chest'], cell=.0085, sharp=3)
        b.add(lambda p: U(*[ell(p, (s * (.12 + .02 * i), 1.23 - i * .035, .118 - i * .004), (.0085, .0085, .012)) for _, s in SIDES for i in range(5)]), '#dfe4ea', METAL, 'chest', cell=.0048)
    return b


FOLK = {
    'panadera': dict(skin='#8a9a80', shirt='#d98a9a', skirt=.42, apron='#efe6d6', hat='moño', hair='#8a5a3a', belly=.05, girth=1.18, seed=9),
    'sombrerero': dict(skin='#8d8aa0', shirt='#5a3f8a', pants='#3a2c5c', top='saco', hat='copa', hatc='#4a2f7a', hair='#d8d2e0', sleeves='larga', beard='bigote', seed=17),
    'musica': dict(skin='#7f9a9a', shirt='#2f8f8a', pants='#5a3a4a', top='rayas', hat='largo', hair='#cfc8d8', extra='puas', sleeves='larga', seed=22),
    'nina': dict(skin='#94a88a', shirt='#e8a03a', skirt=.5, hat='coletas', hair='#7a3a2a', seed=12, shoes='#c03a5a', eye='#ffffff'),
    'relojero': dict(skin='#9a9488', shirt='#b8864a', pants='#4a4438', top='saco', hat='laterales', hair='#e6e0d4', extra='monoculo', sleeves='larga', beard='bigote', belly=.04, seed=7),
    'enterrador': dict(skin='#74857a', shirt='#6a6250', pants='#45506a', top='peto', hat='paja', hatc='#b8935a', hair='#3a322c', beard='larga', sleeves='larga', girth=1.06, seed=13),
    'florista': dict(skin='#8aa890', shirt='#7a5ab8', skirt=.3, hat='flores', hair='#3f6a4a', seed=3),
    'cartero': dict(skin='#8f9aa8', shirt='#3a5aa0', pants='#2c3c6a', hat='gorra', hatc='#2f4a8a', hair='#4a3a34', extra='bolsa', seed=19),
    'cola': dict(skin='#8a7a96', shirt='#c03a4a', pants='#2a2a34', top='rayas', hat='cresta', hair='#5affc0', extra='chaleco', seed=10, eye='#e8ffd0'),
}


def dog():
    """Croqueta: un perro pequeño, remendado y contentísimo."""
    B = {'body': (None, (0, .34, 0)), 'head': ('body', (0, .46, .2)), 'jaw': ('head', (0, .455, .3)), 'tail': ('body', (0, .42, -.2)), 'earL': ('head', (.06, .56, .2)), 'earR': ('head', (-.06, .56, .2))}
    for n, s in SIDES:
        B['front' + n] = ('body', (s * .07, .32, .13)); B['back' + n] = ('body', (s * .07, .32, -.14))
    b = Body('perro', B)
    fur = lambda v, n_: np.where((noise(v, 7, 5) > .58)[:, None], rgb('#5f8a6a'), rgb('#9fd08a')) * (.82 + .34 * noise(v, 26, 2))[:, None]
    b.add(lambda p: S(.05, ell(p, (0, .35, .03), (.105, .11, .15)), ell(p, (0, .36, -.1), (.095, .1, .12)), cap(p, (0, .4, .1), (0, .47, .19), .08, .07)), fur, ROT, ['body', 'head'], cell=.0085)
    b.add(lambda p: S(.025, ell(p, (0, .5, .22), (.096, .09, .1)), cap(p, (0, .478, .26), (0, .468, .345), .052, .04)), fur, ROT, 'head', cell=.0078)
    b.add(lambda p: cap(p, (0, .445, .26), (0, .435, .335), .034, .028), fur, ROT, 'jaw', cell=.0075)
    b.add(lambda p: ell(p, (0, .492, .378), (.024, .018, .018)), '#2a1a2a', GLASS, 'head', cell=.0058)
    b.add(lambda p: S(.006, ell(p, (.012, .437, .35), (.02, .008, .04)), ell(p, (.016, .415, .385), (.018, .024, .009))), '#ff7a9a', SKIN, 'jaw', cell=.0055)
    b.add(lambda p: U(ell(p, (.042, .53, .295), (.026, .028, .02)), ell(p, (-.042, .53, .295), (.021, .023, .018))), '#fff6d0', PAINT, 'head', cell=.0055)
    b.add(lambda p: U(ell(p, (.04, .53, .3135), (.0095, .0115, .005)), ell(p, (-.04, .53, .3105), (.0095, .0115, .005))), '#26122a', PAINT, 'head', cell=.004)
    for n, s in SIDES:
        b.add(lambda p, s=s: S(.01, ell(p, (s * .088, .555, .2), (.018, .055, .038), rot(0, 0, s * -.5)), ell(p, (s * .118, .5, .205), (.016, .045, .032), rot(0, 0, s * -.12))), '#3f6a52', ROT, 'ear' + n, cell=.0075)
        for part, z in (('front', .13), ('back', -.14)):
            b.add(lambda p, s=s, z=z: S(.02, cap(p, (s * .066, .32, z), (s * .07, .05, z), .046, .03), ell(p, (s * .07, .03, z + .018), (.036, .028, .048))), fur, ROT, part + n, cell=.008)
    b.add(lambda p: S(.02, cap(p, (0, .4, -.19), (0, .52, -.27), .026, .02), cap(p, (0, .52, -.27), (0, .6, -.25), .02, .012)), fur, ROT, 'tail', cell=.007)
    b.add(lambda p: torus(p, (0, .425, .145), .083, .014, rot(-.9)), '#c03a4a', LEATHER, 'body', cell=.0065)
    b.add(lambda p: ell(p, (0, .36, .205), (.018, .02, .008)), '#ffcf5a', METAL, 'body', cell=.0052)
    return b


ALL = {'cap': lambda: [cap_dollar(), *cap_hands()], 'guitarra': lambda: [guitar()], 'dj': lambda: [dj(), *dj_hands()], 'vecinos': lambda: [neighbour(k, **v) for k, v in FOLK.items()], 'perro': lambda: [dog()]}

if __name__ == '__main__':
    pick = sys.argv[1:] or list(ALL)
    bodies = [b.build() for k in pick for b in ALL[k]()]
    bodies += [lighter(b, .2 if b[0]['name'] in ('cap', 'dj') else .26) for b in bodies if b[0]['name'] in ('cap', 'dj', *FOLK)]
    write(HERE / ('prueba.bin' if sys.argv[1:] else 'velada.bin'), bodies)
