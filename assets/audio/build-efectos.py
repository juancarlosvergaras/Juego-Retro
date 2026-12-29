"""Diseña los efectos del juego por capas y los empaqueta en hojas mp3 con su índice.

    python assets/audio/build-efectos.py            hojas y audio-atlas.js
    python assets/audio/build-efectos.py --ver X    espectrogramas de los sonidos cuyo nombre empieza por X

Los disparos y la explosión parten de grabaciones reales (pistola, fusil, escopeta y detonación, con sus
créditos en sound-effects.js) a las que se suman golpe grave, mecanismo, casquillo y eco. El resto es
síntesis física: planchas que resuenan, gargantas con formantes, aire que silba y espacios con reflejos.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

from estudio import *

SOUNDS = {}


def sound(level=-14, takes=3, group='acción', wide=False, squeeze=1.0):
    def keep(fn):
        SOUNDS[fn.__name__] = dict(fn=fn, level=level, takes=takes, group=group, wide=wide, squeeze=squeeze)
        return fn
    return keep


# ── Piezas ──
def thump(f0, f1, seconds, drop=.035, amount=1.6):
    """Golpe de pecho: un seno que cae de f0 a f1."""
    t = times(seconds)
    return drive(sine(f1 + (f0 - f1) * np.exp(-t / drop)) * perc(seconds, seconds * .8, .0015), amount)


def crack(rng, seconds=.018, lo=2600):
    return band(noise(rng, seconds), lo) * perc(seconds, seconds * .55, .0002) * 2.4


def whoosh(rng, seconds, f0, f1, q=1.6, at=.45, color=.4):
    """Aire desplazado: ruido cuya banda sube hasta el punto de paso y cae."""
    f = curve([(0, f0), (seconds * at, f1), (seconds, f0 * .7)], seconds)
    e = curve([(0, 0), (seconds * at, 1), (seconds, 0)], seconds, 'lin') ** 1.8
    x = noise(rng, seconds, color)
    return (sweep(x, f, 'bp', q) * 2.2 + sweep(x, f * .5, 'lp') * .35) * e


def grit(rng, seconds, count, lo=900, hi=6500, power=1.4):
    """Cascotes: muchos impactos pequeños, cada vez más separados y débiles."""
    out = np.zeros(n_of(seconds))
    for _ in range(count):
        u = rng.random() ** power
        d = .012 + .05 * rng.random()
        hz = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        x = reso(noise(rng, d), hz, 2.5 + 3 * rng.random()) * perc(d, d * .5, .0004) * 2.5
        i = n_of(u * (seconds - d) * .97)
        k = min(len(x), len(out) - i)
        out[i:i + k] += x[:k] * (1 - u) ** 1.2 * (.3 + .7 * rng.random())
    return out


def clank(rng, base, seconds=.35, decay=.22, bright=.74, count=12):
    return modal(rng, seconds, plate(rng, base, count, decay, 1, bright), crack(rng, .008, 1800) * .6)


def click(rng, hz=2400, seconds=.05, heavy=.5):
    """Pieza mecánica que encaja."""
    return modal(rng, seconds, [(hz, .5, .02), (hz * 1.62, .34, .014), (hz * 2.7, .2, .01), (hz * .31, heavy, .022)], crack(rng, .006, 1500) * .7)


def gun(rng, name, pitch, low, body, tail, squeeze=2.0):
    """Disparo: grabación, chasquido supersónico, empuje grave, cuerpo saturado y mecanismo."""
    real = load(name)
    step = pitch * (1 + .035 * rng.standard_normal())
    real = np.interp(np.arange(0, len(real) - 1, step), np.arange(len(real)), real)
    f0, f1, dur, g = low
    x = mix((real, 0, .9), (crack(rng, .014, 3800), 0, .55), (thump(f0 * (1 + .05 * rng.standard_normal()), f1, dur), 0, g),
            (sweep(noise(rng, body[1]), curve([(0, body[0] * 2.4), (body[1], body[0] * .5)], body[1])) * perc(body[1], body[1] * .55), .001, 1.1))
    x = drive(x, squeeze)
    return mix((x, 0, 1), (band(noise(rng, tail, 1), 180, 2400) * perc(tail, tail * .7, .02), .02, .22))


# ── Armas ──
@sound(-11.5, 4)
def pistol(rng, i):
    return mix((gun(rng, 'pistola.wav', 1.0, (190, 52, .16, .95), (2600, .09), .34), 0, 1), (click(rng, 2900, .04, .3), .085, .16))


@sound(-12, 5)
def rifle(rng, i):
    return mix((gun(rng, 'fusil.wav', 1.03, (170, 48, .13, .9), (3200, .07), .26, 2.3), 0, 1), (click(rng, 2100, .035, .4), .055, .16))


@sound(-9.5, 3)
def shotgun(rng, i):
    shot = gun(rng, 'escopeta.wav', .92, (150, 38, .30, 1.3), (1500, .20), .6, 2.6)
    pump = mix((band(noise(rng, .09, .6), 700, 5200) * swell(.09, .03, .03), 0, .9), (click(rng, 1250, .07, .9), .07, .9), (band(noise(rng, .08, .6), 900, 6000) * swell(.08, .02, .03), .17, .8), (click(rng, 1700, .07, .8), .235, 1))
    return mix((shot, 0, 1), (pump, .34, .24))


@sound(-12.5, 6)
def minigun(rng, i):
    return mix((gun(rng, 'fusil.wav', 1.18, (210, 60, .085, 1.1), (4200, .045), .14, 3), 0, 1), (clank(rng, 1500, .07, .03), .012, .12))


@sound(-12, 4)
def laser(rng, i):
    d = .30
    f = curve([(0, 5200), (.018, 2100), (.09, 620), (d, 170)], d)
    beam = sine(f + 900 * np.sin(TAU * phase(f * .5)) * np.exp(-times(d) * 16)) * perc(d, .16, .0006)
    body = band(supersaw(rng, 150, d, 5, .02).mean(axis=0), 120, 2600) * perc(d, .12, .001)
    zap = sweep(noise(rng, .12), curve([(0, 11000), (.12, 1500)], .12), 'bp', 2) * perc(.12, .05, .0004)
    return mix((drive(beam, 1.8), 0, .7), (body, 0, .8), (zap, 0, 1.2), (thump(230, 62, .14), 0, .8), (sine(curve([(0, 2600), (.2, 5400)], .2)) * swell(.2, .05, .12), .06, .05))


@sound(-13, 3)
def plasma(rng, i):
    d = .55
    f = curve([(0, 900), (.05, 340), (d, 74)], d)
    x = drive(saw(f) * .5 + sine(f * 2.01 + 140 * np.sin(TAU * phase(37, d))) * .6, 2.4) * perc(d, .34, .003)
    fizz = band(noise(rng, d), 3200, 11000) * perc(d, .22, .004) * (.6 + .4 * np.sin(TAU * phase(61, d)))
    return mix((band(x, 50, 4200), 0, .8), (fizz, 0, .5), (thump(160, 44, .24), 0, .9))


@sound(-10, 3, wide=True)
def rocket(rng, i):
    launch = mix((crack(rng, .03, 1200), 0, .8), (thump(140, 34, .4), 0, 1.2), (band(noise(rng, .28, .5), 120, 5000) * perc(.28, .15, .002), 0, 1.3))
    d = 1.15
    burn = sweep(noise(rng, d, .5), curve([(0, 3800), (.3, 1900), (d, 460)], d)) * curve([(0, .1), (.05, 1), (.4, .55), (d, 0)], d, 'lin')
    burn = burn * (1 + .3 * np.sin(TAU * phase(43, d)))
    return place(mix((drive(launch, 1.8), 0, 1), (burn, .02, 1.5), (sine(curve([(0, 1500), (d, 420)], d)) * swell(d, .1, .8), .02, .05)), 'calle', .22, .5)


@sound(-10, 3, wide=True)
def cannon(rng, i):
    real = load('detonacion.ogg')[:n_of(.6)]
    x = mix((real, 0, .6), (crack(rng, .03, 1600), 0, 1), (thump(130, 27, .7, .05, 2.2), 0, 1.6), (band(noise(rng, .5, 1), 60, 1800) * perc(.5, .24, .001), 0, 1.6), (clank(rng, 240, .8, .5, .7), .10, .16))
    return place(drive(x, 2.2), 'calle', .4, .7)


@sound(-17, 3)
def bow(rng, i):
    twang = modal(rng, .34, [(118, .6, .22), (236, .5, .16), (357, .3, .11), (590, .2, .06), (1180, .1, .03)]) * (1 + .3 * np.sin(TAU * phase(31, .34)))
    return mix((twang, 0, .9), (band(noise(rng, .02), 1500, 9000) * perc(.02, .01), 0, 1.2), (whoosh(rng, .24, 1800, 5200, 1.4, .2), .012, 1.3), (thump(170, 80, .07), 0, .5))


@sound(-15, 3)
def crossbow(rng, i):
    return mix((bow(rng, i), 0, .8), (click(rng, 1100, .08, 1), 0, 1), (clank(rng, 620, .14, .07), .004, .3), (thump(210, 70, .1), 0, .8))


@sound(-18, 3)
def grenade(rng, i):
    pin = modal(rng, .16, [(3900, .5, .10), (5870, .35, .08), (8230, .2, .05)], crack(rng, .006) * .4)
    return mix((pin, 0, .5), (click(rng, 1700, .06, .6), .05, .7), (whoosh(rng, .34, 420, 1500, 1.1, .4), .10, 1.5))


@sound(-13, 3)
def turret(rng, i):
    servo = pulse(curve([(0, 180), (.10, 420), (.16, 390)], .16), width=.3) * swell(.16, .02, .03)
    return mix((band(servo, 300, 3500), 0, .22), (gun(rng, 'fusil.wav', 1.1, (200, 60, .1, .9), (3400, .05), .2, 2.4), .13, 1), (clank(rng, 1300, .12, .06), .14, .2))


@sound(-20, 3)
def reload(rng, i):
    slide = lambda d, hz: band(noise(rng, d, .5), hz * .5, hz * 3) * swell(d, d * .4, d * .3)
    return mix((click(rng, 1500, .06, .7), 0, .8), (slide(.09, 1800), .02, .6), (thump(170, 90, .07), .21, .5), (click(rng, 1150, .08, 1), .21, 1), (slide(.07, 2400), .43, .7), (click(rng, 2300, .06, .6), .49, 1), (clank(rng, 1400, .12, .05), .49, .16))


@sound(-29, 5)
def casing(rng, i):
    hz = rng.uniform(3300, 4700)
    ring = lambda k, d: modal(rng, d, [(hz * k, .6, d * .5), (hz * 1.51 * k, .4, d * .4), (hz * 2.37 * k, .3, d * .25)], crack(rng, .003, 4000) * .3)
    return mix((ring(1, .14), 0, 1), (ring(1.03, .11), .10 + .03 * rng.random(), .55), (ring(.98, .09), .17 + .03 * rng.random(), .35), (ring(1.01, .06), .225, .2))


# ── Cuerpo a cuerpo ──
@sound(-18, 3)
def knife(rng, i):
    return mix((whoosh(rng, .19, 2200, 7600, 2.2, .38, 0), 0, 1.6), (modal(rng, .22, [(4300, .3, .16), (6120, .24, .12), (8900, .1, .08)]), .035, .10), (whoosh(rng, .16, 500, 1500, 1), .01, .5))


@sound(-15, 3)
def axe(rng, i):
    chop = mix((thump(150, 48, .16), 0, 1.1), (band(noise(rng, .07, .4), 300, 3600) * perc(.07, .03), 0, 1.4), (modal(rng, .2, [(930, .4, .1), (1720, .25, .07), (2960, .15, .05)]), 0, .3))
    return mix((whoosh(rng, .25, 380, 1900, 1.2, .55), 0, 1.7), (chop, .15, .9))


@sound(-19, 5)
def fistSwing(rng, i):
    return whoosh(rng, .17 + .03 * rng.random(), 340, rng.uniform(1300, 2000), 1.1, .45, .6)


@sound(-11.5, 5)
def punch(rng, i):
    slap = band(noise(rng, .05), 900, 5200) * perc(.05, .02, .0003)
    meat = band(noise(rng, .13, 1), 90, 900) * perc(.13, .06, .0008)
    return drive(mix((thump(rng.uniform(165, 200), 50, .17, .022), 0, 1.3), (slap, 0, 1.1), (meat, .002, 1.7), (grit(rng, .09, 5, 500, 2200), .012, .35)), 2.2)


@sound(-10.5, 3)
def kick(rng, i):
    return mix((whoosh(rng, .17, 260, 1100, 1, .7), 0, .9), (drive(mix((thump(165, 38, .28, .03), 0, 1.6), (band(noise(rng, .10, .8), 150, 3000) * perc(.10, .045), 0, 1.6), (crack(rng, .012, 1500), 0, .5)), 2.4), .07, 1))


@sound(-15, 3)
def claw(rng, i):
    cut = lambda at, hz: (band(sweep(noise(rng, .15), curve([(0, hz), (.15, hz * .4)], .15), 'bp', 2.6), 700) * perc(.15, .08, .004), at, 1.5)
    return mix((whoosh(rng, .2, 600, 2600, 1.2, .3), 0, 1), cut(.03, 5200), cut(.062, 4300), cut(.095, 6100), (thump(120, 52, .12), .05, .5), (band(noise(rng, .12, 1), 200, 1400) * perc(.12, .05), .06, .7))


# ── Explosiones y destrucción ──
@sound(-8.5, 4, wide=True, squeeze=1.5)
def explosion(rng, i):
    k = .88 + .08 * i
    real = load('detonacion.ogg')
    real = np.interp(np.arange(0, len(real) - 1, k), np.arange(len(real)), real)
    d = 1.5
    fire = sweep(noise(rng, d, .8), curve([(0, 7200), (.06, 2600), (.35, 700), (d, 150)], d)) * perc(d, .8, .001)
    core = drive(mix((crack(rng, .03, 1400), 0, 1.3), (thump(118 * k, 25, 1.0, .06, 2.4), 0, 1.7), (fire, 0, 2.2), (real, 0, .8)), 2.6)
    rumble = band(noise(rng, 1.7, 2), 28, 160) * perc(1.7, 1.3, .06)
    return place(mix((core, 0, 1), (rumble, .05, .9), (grit(rng, 1.4, 26), .12, .5, .4), (grit(rng, 1.3, 22), .16, .5, -.5)), 'calle', .4, .8)


@sound(-7, 2, wide=True, squeeze=1.8)
def titanBlast(rng, i):
    d = 2.6
    pre = band(noise(rng, .16, .5), 200, 6000) * curve([(0, 0), (.15, 1), (.16, 0)], .16, 'lin') ** 3
    fire = sweep(noise(rng, d, .9), curve([(0, 9000), (.05, 3400), (.5, 640), (d, 110)], d)) * perc(d, 1.5, .001)
    core = drive(mix((crack(rng, .05, 900), 0, 1.6), (thump(104, 21, 1.9, .09, 2.8), 0, 2), (fire, 0, 2.6), (load('detonacion.ogg'), 0, 1)), 3)
    second = drive(mix((thump(90, 26, .9, .06), 0, 1.4), (band(noise(rng, .8, .9), 50, 1600) * perc(.8, .4), 0, 1.6)), 2)
    metal = modal(rng, 1.8, plate(rng, 96, 16, 1.3, 1, .84))
    return place(mix((pre, 0, .4), (core, .15, 1), (second, .47, .6, .35), (metal, .22, .22, -.3), (band(noise(rng, 2.6, 2), 25, 120) * perc(2.6, 2.1, .1), .2, 1), (grit(rng, 2.2, 46, 500), .35, .55, .6), (grit(rng, 2.2, 46, 500), .4, .55, -.6)), 'nave', .34, .9)


@sound(-19, 4)
def debris(rng, i):
    rocks = grit(rng, .75, 24, 320, 5200, 1.25)
    chunk = lambda at, hz: (mix((thump(hz, hz * .45, .08), 0, .8), (band(noise(rng, .06, .5), 300, 2600) * perc(.06, .025), 0, 1)), at, .7)
    return mix((rocks, 0, 1), chunk(.02, 170), chunk(.17 + .05 * rng.random(), 140), chunk(.36, 190), (band(noise(rng, .7, .8), 900, 5200) * perc(.7, .4, .05), 0, .18))


@sound(-16, 5)
def coverHit(rng, i):
    return mix((clank(rng, rng.uniform(420, 760), .26, .13, .72), 0, .55), (band(noise(rng, .06, .3), 500, 6000) * perc(.06, .022, .0003), 0, 1.6), (thump(190, 75, .08), 0, .9), (grit(rng, .2, 6, 1500, 7000), .015, .4))


@sound(-12, 3)
def coverBreak(rng, i):
    snap = lambda at, hz: (band(noise(rng, .06, .2), hz * .4, hz * 3) * perc(.06, .02, .0003), at, 1.3)
    return mix(snap(0, 1900), snap(.028, 1200), snap(.06, 2500), (thump(150, 46, .26), 0, 1.4), (clank(rng, 300, .5, .24), 0, .35), (grit(rng, .8, 34, 400, 6000), .03, 1), (band(noise(rng, .3, .8), 200, 2500) * perc(.3, .12), 0, 1))


@sound(-13.5, 3, wide=True)
def steelTear(rng, i):
    d = 1.25
    # Chapa que cede a tirones: fricción que engancha y suelta sobre resonancias que se doblan.
    grip = np.interp(np.arange(n_of(d)), np.arange(0, n_of(d) + 700, 700), np.abs(rng.standard_normal(n_of(d) // 700 + 2)) ** 1.6)
    f = curve([(0, 185), (.3, 240), (.7, 128), (d, 74)], d)
    src = drive(saw(f * (1 + .02 * grip)) + .5 * noise(rng, d), 3) * (.25 + grip)
    body = sum(reso(src, hz, q) * g for hz, q, g in ((310, 9, 1), (640, 12, .9), (1130, 14, .7), (1890, 16, .5), (3050, 14, .4)))
    e = curve([(0, 0), (.03, 1), (.7, .8), (d, 0)], d, 'lin')
    return place(mix((drive(body, 2) * e, 0, 1), (clank(rng, 150, 1.1, .8, .82, 16), .55, .5), (thump(95, 36, .4), .55, .8), (grit(rng, .8, 14, 1200, 7000), .4, .4)), 'nave', .3, .5)


@sound(-12, 5)
def armorImpact(rng, i):
    return mix((clank(rng, rng.uniform(250, 420), .5, .30, .8, 15), 0, .75), (crack(rng, .012, 2200), 0, .9), (thump(150, 58, .14), 0, 1.2), (band(noise(rng, .05), 1200, 8000) * perc(.05, .018, .0002), 0, 1))


@sound(-19, 5)
def ricochet(rng, i):
    d = .42
    f = curve([(0, rng.uniform(3600, 5200)), (.06, 3000), (d, rng.uniform(1100, 1900))], d)
    zing = (sine(f) + .4 * sine(f * 1.504) + .25 * sine(f * 2.01)) * perc(d, .26, .002) * (1 + .35 * np.sin(TAU * phase(rng.uniform(24, 40), d)))
    return mix((crack(rng, .009, 1500), 0, 1.1), (zing, .004, .42), (band(noise(rng, .05), 900, 7000) * perc(.05, .02), 0, .8))


@sound(-16, 5)
def fleshHit(rng, i):
    return drive(mix((thump(rng.uniform(125, 165), 55, .10, .02), 0, 1.1), (band(noise(rng, .09, .8), 200, 1900) * perc(.09, .035, .0006), 0, 1.8), (band(noise(rng, .05), 1800, 6000) * perc(.05, .016), .004, .5)), 1.7)


@sound(-15, 3)
def glass(rng, i):
    shard = lambda: modal(rng, .3, [(rng.uniform(2600, 7800) * k, .5 / k, .16 / k) for k in (1, 1.47, 2.09)])
    return mix((crack(rng, .02, 2200), 0, 1.2), (band(noise(rng, .2), 2500, 12000) * perc(.2, .08), 0, 1), *[(shard(), .01 + .5 * rng.random() ** 1.6, .25 * rng.random() + .1) for _ in range(20)], (thump(170, 90, .06), 0, .4))


@sound(-13, 3)
def anvil(rng, i):
    ring = modal(rng, 1.3, [(612, .5, 1.0), (1180, .55, 1.2), (1771, .4, .9), (2660, .32, .7), (3942, .22, .4), (5480, .14, .25), (7300, .08, .16)])
    return mix((ring, 0, .55), (crack(rng, .009, 1800), 0, 1), (thump(180, 70, .1), 0, 1), (clank(rng, 330, .4, .2), 0, .3))


@sound(-16, 3)
def shield(rng, i):
    d = .6
    hum = sine(curve([(0, 940), (d, 380)], d) + 60 * np.sin(TAU * phase(28, d))) * perc(d, .32, .002)
    glassy = modal(rng, d, [(1470, .4, .35), (2212, .3, .3), (3310, .22, .22), (4980, .14, .15)])
    return mix((hum, 0, .5), (glassy, 0, .45), (band(noise(rng, .22), 2500, 11000) * perc(.22, .09, .001), 0, .6), (thump(200, 78, .12), 0, .8))


# ── Cap y su equipo ──
def grunt(rng, pitch, seconds, a, b, rough=.35):
    d = n_of(seconds)
    f = curve([(0, pitch * 1.18), (seconds * .25, pitch * 1.3), (seconds, pitch * .72)], seconds)
    u = np.linspace(0, 1, d)
    e = swell(seconds, .018, seconds * .6, 1.2)
    return (voice(rng, f, a, rough) * (1 - u) + voice(rng, f, b, rough) * u) * e


AH = [(730, 7, 1), (1180, 9, .7), (2550, 10, .32), (3500, 10, .16)]
UH = [(520, 7, 1), (1010, 9, .55), (2380, 10, .22), (3300, 10, .1)]
EH = [(560, 7, 1), (1750, 10, .6), (2520, 11, .35), (3500, 10, .15)]


@sound(-15, 4)
def hurt(rng, i):
    v = grunt(rng, rng.uniform(150, 178), .26, (AH, EH, UH, AH)[i], UH)
    return mix((v, .012, .9), (fleshHit(rng, i), 0, .8), (thump(110, 46, .16), 0, .7))


@sound(-18, 6)
def enemyHurt(rng, i):
    v = grunt(rng, rng.uniform(98, 146), .20 + .05 * rng.random(), (AH, UH, EH)[i % 3], UH, .5)
    # Voz dentro de un casco: estrecha y algo rota.
    return mix((band(drive(v, 1.6), 260, 3300), .01, 1), (fleshHit(rng, i), 0, .8))


@sound(-17, 4)
def enemyDeath(rng, i):
    d = .55 + .12 * rng.random()
    v = grunt(rng, rng.uniform(104, 140), d, (AH, EH)[i % 2], UH, .6)
    fall = mix((thump(105, 42, .18), 0, 1), (band(noise(rng, .2, 1), 120, 1500) * perc(.2, .08), 0, 1.3), (clank(rng, 900, .14, .06), .03, .15))
    return mix((band(drive(v, 1.6), 240, 3300), 0, 1), (fall, d * .82, .8))


@sound(-19, 3)
def heal(rng, i):
    return bells(rng, (392, 494, 587, 784), .085, .75, .5)


def bells(rng, notes, gap, ring, air=.3):
    parts = []
    for k, hz in enumerate(notes):
        x = modal(rng, ring, [(hz, .6, ring * .8), (hz * 2, .3, ring * .5), (hz * 3.01, .14, ring * .3), (hz * 5.4, .06, ring * .12)])
        parts += [(x, k * gap, .5), (sine(hz * 1.004, ring) * swell(ring, .08, ring * .7), k * gap, .14 * air)]
    parts.append((band(noise(rng, ring), 5500, 13000) * swell(ring, .05, ring * .8), 0, .06 * air))
    return mix(*parts)


@sound(-19, 3)
def pickup(rng, i):
    root = (659, 740, 698)[i]
    return mix((click(rng, 2600, .04, .5), 0, .5), (bells(rng, (root, root * 1.335, root * 2), .052, .34, .4), .008, 1), (whoosh(rng, .16, 900, 3800, 1.2, .5), 0, .4))


@sound(-24, 3)
def jump(rng, i):
    return mix((whoosh(rng, .24, 320, 1300, .9, .4, .8), 0, 1.3), (thump(130, 70, .07), 0, .6), (band(noise(rng, .06, .5), 300, 3500) * perc(.06, .025), 0, .8), (band(noise(rng, .12, .6), 1200, 5000) * swell(.12, .04, .06), .03, .25))


@sound(-17, 4)
def land(rng, i):
    return mix((thump(118, 40, .20, .03), 0, 1.3), (band(noise(rng, .09, .8), 120, 1800) * perc(.09, .035), 0, 1.6), (thump(135, 55, .10), .045, .6), (grit(rng, .2, 7, 1200, 5200), .02, .5), (click(rng, 1900, .04, .3), .05, .12))


def footstep(rng, heel, toe):
    return mix((heel, 0, 1), (toe, .055 + .015 * rng.random(), .62))


@sound(-26, 6)
def step(rng, i):  # hormigón con arenilla
    k = rng.uniform(.88, 1.12)
    hit = lambda g: mix((thump(115 * k, 60, .06, .012), 0, 1), (band(noise(rng, .05, .5), 260, 2600 * k) * perc(.05, .018, .0006), 0, 1.4), (grit(rng, .09, 7, 2200, 8000), .004, .55 * g))
    return footstep(rng, hit(1), hit(1.5))


@sound(-25, 6)
def stepMetal(rng, i):
    k = rng.uniform(.9, 1.12)
    hit = lambda: mix((clank(rng, 215 * k, .3, .16, .7, 11), 0, .5), (thump(125 * k, 66, .06), 0, .9), (band(noise(rng, .03, .3), 700, 5000) * perc(.03, .01), 0, .9))
    return footstep(rng, hit(), hit())


@sound(-26, 6)
def stepEarth(rng, i):
    k = rng.uniform(.88, 1.12)
    hit = lambda: mix((thump(95 * k, 50, .07), 0, 1), (band(noise(rng, .10, .9), 180, 1900 * k) * perc(.10, .04, .004), 0, 1.5), (grit(rng, .13, 14, 700, 4200), 0, .8))
    return footstep(rng, hit(), hit())


@sound(-24, 6)
def stepWater(rng, i):
    drop = lambda: sine(curve([(0, rng.uniform(420, 900)), (.05, rng.uniform(1100, 2000))], .05)) * perc(.05, .025, .003)
    hit = mix((thump(105, 55, .06), 0, .8), (band(noise(rng, .17, .4), 500, 6500) * perc(.17, .07, .006), 0, 1.4))
    return mix((footstep(rng, hit, hit), 0, 1), *[(drop(), .03 + .16 * rng.random(), .16) for _ in range(6)])


@sound(-22, 3)
def grip(rng, i):
    return mix((band(noise(rng, .09, .6), 500, 4200) * swell(.09, .02, .05), 0, 1.2), (thump(180, 95, .05), .02, .6), (click(rng, 1500, .05, .4), .03, .5))


@sound(-15, 3)
def door(rng, i):
    motor = band(pulse(curve([(0, 70), (.1, 118), (.34, 112)], .34), width=.35) + .5 * noise(rng, .34, .6), 80, 2200) * swell(.34, .05, .05)
    return mix((band(noise(rng, .22), 1800, 9000) * perc(.22, .09, .006), 0, .5), (motor, .02, .5), (clank(rng, 190, .55, .3, .76), .34, .7), (thump(120, 42, .24), .34, 1.3), (click(rng, 900, .06, .8), .40, .6))


@sound(-16, 3)
def splash(rng, i):
    d = .85
    body = sweep(noise(rng, d, .3), curve([(0, 1100), (.07, 5200), (d, 900)], d)) * perc(d, .4, .01)
    drop = lambda: sine(curve([(0, rng.uniform(350, 800)), (.06, rng.uniform(900, 2100))], .06)) * perc(.06, .03, .004)
    return mix((thump(150, 48, .2), 0, 1.1), (body, 0, 1.6), *[(drop(), .1 + .6 * rng.random(), .17 * rng.random() + .05) for _ in range(18)])


@sound(-20, 2)
def bat(rng, i):
    chirp = lambda a, b, d: sine(curve([(0, a), (d * .4, b), (d, a * .7)], d)) * swell(d, .01, d * .6)
    flap = lambda: band(noise(rng, .06, .7), 200, 1600) * swell(.06, .015, .03)
    return mix((chirp(3400, 5600, .07), 0, .4), (chirp(4100, 6500, .06), .09, .35), (chirp(3000, 5000, .08), .17, .3), *[(flap(), .02 + k * .075, 1) for k in range(5)])


@sound(-20, 2)
def heartbeat(rng, i):
    b = lambda: thump(72, 38, .22, .03, 1.4)
    return mix((b(), 0, 1), (b(), .19, .7), (band(noise(rng, .5, 2), 30, 200) * swell(.5, .1, .3), 0, .2))


# ── Criaturas ──
def roar(rng, pitch, seconds, size, rough, growl):
    k = 1 / size
    a = [(420 * k, 5, 1), (900 * k, 6, .8), (1700 * k, 8, .45), (2700 * k, 9, .28)]
    b = [(650 * k, 5, 1), (1250 * k, 6, .75), (2300 * k, 8, .4), (3300 * k, 9, .2)]
    f = curve([(0, pitch * .75), (seconds * .22, pitch * 1.35), (seconds * .6, pitch * 1.1), (seconds, pitch * .55)], seconds)
    u = np.clip(np.sin(np.linspace(0, np.pi, n_of(seconds))) * 1.2, 0, 1)
    e = curve([(0, 0), (.09, 1), (seconds * .55, .85), (seconds, 0)], seconds, 'lin') ** 1.2
    deep = voice(rng, f * .5, a, rough * 1.3, .3, .7)
    top = voice(rng, f, a, rough, .25, .4) * (1 - u) + voice(rng, f, b, rough, .35, .4) * u
    air = band(noise(rng, seconds, .5), 700 * k, 5200 * k) * (.6 + .4 * np.sin(TAU * phase(growl, seconds)))
    return mix((top * e, 0, .8), (deep * e, .015, .9), (air * e, 0, .8), (band(noise(rng, seconds, 2), 30, 150) * e, 0, .6))


@sound(-10, 2, 'criaturas', True, 1.6)
def whiteRoar(rng, i):
    return place(roar(rng, 132, 1.5, .95, .6, 31), 'calle', .35, .6)


@sound(-9, 2, 'criaturas', True, 1.9)
def blackRoar(rng, i):
    return place(roar(rng, 78, 1.9, 1.45, .8, 23), 'nave', .32, .6)


@sound(-11, 3, 'criaturas', True, 1.6)
def zombieRoar(rng, i):
    d = 1.7
    wet = band(noise(rng, d, .6), 300, 2600) * np.clip(sine(rng.uniform(17, 23), d), 0, 1) ** 2
    return place(mix((roar(rng, 62 + 8 * i, d, 1.2, 1.1, 19), 0, 1), (wet * swell(d, .2, .8), 0, .7)), 'metal', .2, .4)


@sound(-16, 4, 'criaturas')
def zombieHurt(rng, i):
    d = .38
    return mix((roar(rng, rng.uniform(74, 104), d, 1.15, 1.2, 27), 0, .8), (fleshHit(rng, i), 0, .9), (band(noise(rng, .16, .7), 300, 2400) * perc(.16, .06, .004), .01, .8))


@sound(-14, 3, 'criaturas')
def wolfHurt(rng, i):
    d = .42
    f = curve([(0, 300), (.07, 560), (d, 210)], d)
    return mix((voice(rng, f, [(820, 6, 1), (1500, 8, .7), (2900, 9, .4)], .4, .25, .2) * swell(d, .015, .28), 0, .7), (roar(rng, 118, d, .9, .8, 33), 0, .8), (fleshHit(rng, i), 0, .7))


@sound(-10, 1, 'criaturas', True, 1.5)
def wolfDeath(rng, i):
    d = 2.1
    f = curve([(0, 240), (.25, 430), (1.1, 330), (d, 88)], d)
    howl = voice(rng, f, [(560, 6, 1), (1050, 8, .6), (2500, 9, .25)], .25, .15, .15) * swell(d, .08, 1.2, 1.1)
    return place(mix((howl, 0, .8), (roar(rng, 84, 1.5, 1.2, .8, 21), 0, .8), (thump(80, 28, .5), 1.75, 1.2)), 'calle', .4, .7)


@sound(-16, 4, 'criaturas')
def scream(rng, i):
    d, p = .85, (310, 420, 520, 265)[i]
    f = curve([(0, p * .9), (.1, p * 1.45), (.5, p * 1.3), (d, p * .8)], d) * (1 + .02 * np.sin(TAU * phase(6.5, d)))
    return voice(rng, f, [(850, 7, 1), (1350, 9, .8), (2800, 10, .5), (3700, 10, .25)], .2, .2) * swell(d, .03, .4, 1.1)


@sound(-16, 4, 'criaturas')
def alienHurt(rng, i):
    d = .4
    f = curve([(0, 360), (.05, 880 + 150 * i), (d, 190)], d)
    v = voice(rng, f, [(640, 9, 1), (1900, 12, .9), (3100, 12, .6)], .9, .2, .5)
    return mix((v * np.sin(TAU * phase(curve([(0, 180), (d, 70)], d))) * swell(d, .01, .25), 0, .9), (fleshHit(rng, i), 0, .6), (band(noise(rng, .15), 2500, 9000) * perc(.15, .05), 0, .3))


@sound(-14, 4, 'criaturas')
def robotHurt(rng, i):
    d = .32
    glitch = pulse(np.repeat(rng.uniform(240, 2100, 9), n_of(d) // 9 + 1)[:n_of(d)], width=.3) * perc(d, .2)
    spark = band(noise(rng, d), 3500, 12000) * (rng.random(n_of(d)) > .93) * perc(d, .2) * 5
    return mix((armorImpact(rng, i), 0, 1), (band(glitch, 400, 5000), .015, .16), (spark, 0, .7))


@sound(-9, 2, 'criaturas', True, 1.7)
def leviathan(rng, i):
    d = 3.0
    hull = modal(rng, d, plate(rng, 58, 18, 2.6, .8, .86)) * swell(d, .3, 1.6)
    f = curve([(0, 48), (.6, 74), (1.5, 58), (d, 30)], d)
    horn = drive(supersaw(rng, 55, d, 7, .016).mean(axis=0) + saw(f), 2.4)
    return place(mix((band(horn, 35, 900) * swell(d, .25, 1.5), 0, 1), (hull, 0, .5), (roar(rng, 52, d * .9, 1.9, 1, 15), .1, .9), (band(noise(rng, d, 1.4), 40, 700) * swell(d, .5, 1.5), 0, .8)), 'abismo', .4, .8)


# ── Poderes y mundo ──
@sound(-14, 2, 'mundo', True)
def cryo(rng, i):
    d = 1.3
    wind = sweep(noise(rng, d), curve([(0, 1800), (.25, 8200), (d, 3000)], d), 'bp', 1.3) * swell(d, .1, .8)
    ice = [(modal(rng, .5, [(rng.uniform(2200, 6400), .4, .35), (rng.uniform(5200, 9800), .25, .2)]), .06 + .7 * rng.random(), .16, rng.uniform(-.8, .8)) for _ in range(20)]
    return place(mix((wind, 0, 1), (sine(curve([(0, 900), (.4, 240)], .4)) * swell(.4, .02, .3), 0, .4), (thump(110, 40, .5), .05, 1), *ice), 'metal', .3, .5)


@sound(-10, 2, 'mundo', True, 1.4)
def wave(rng, i):
    d = 1.2
    f = curve([(0, 420), (.12, 130), (d, 28)], d)
    push = drive(sine(f) + .35 * saw(f), 2.2) * perc(d, .7, .004)
    return place(mix((push, 0, 1.2), (sweep(noise(rng, d, .5), curve([(0, 300), (.13, 4200), (d, 180)], d)) * perc(d, .5, .03), 0, 1.4), (thump(120, 24, 1.0, .06, 2), .05, 1.3), (crack(rng, .02, 1500), .05, .5)), 'calle', .4, .5)


@sound(-17, 2, 'mundo')
def drone(rng, i):
    d = .75
    f = curve([(0, 160), (.35, 640), (d, 720)], d)
    rotor = band(saw(f) + .7 * saw(f * 1.013), 200, 4200) * (1 + .5 * np.sin(TAU * phase(f / 8))) * swell(d, .15, .25)
    beep = lambda hz: sine(hz, .07) * swell(.07, .006, .03)
    return mix((rotor, 0, .5), (whoosh(rng, .5, 500, 2600, 1), 0, .5), (beep(1320), .42, .3), (beep(1760), .52, .3))


@sound(-8, 2, 'mundo', True, 1.6)
def orbital(rng, i):
    d = .85
    charge = drive(supersaw(rng, 110, d, 7, .02).mean(axis=0) + sine(curve([(0, 110), (d, 1900)], d)), 1.6) * curve([(0, .05), (d - .02, 1), (d, 0)], d, 'lin') ** 1.6
    d2 = 2.0
    beam = drive(sine(curve([(0, 190), (.2, 60), (d2, 34)], d2)) + .5 * sweep(noise(rng, d2, .5), curve([(0, 9000), (.4, 2600), (d2, 300)], d2)), 2.6) * perc(d2, 1.2, .002)
    ring = modal(rng, d2, plate(rng, 220, 12, 1.2, 1, .8))
    return place(mix((charge, 0, .35), (beam, d, 1.5), (thump(115, 22, 1.5, .08, 2.6), d, 1.8), (ring, d, .18, .4), (grit(rng, 1.5, 30), d + .1, .5, -.4)), 'campo', .4, .8)


@sound(-10, 3, 'mundo', True)
def thunder(rng, i):
    d = 3.6
    x = sweep(noise(rng, d, 1.2), curve([(0, 5200), (.12, 1700), (.8, 420), (d, 110)], d))
    rolls = sum(np.exp(-((times(d) - at) / w) ** 2) * g for at, w, g in [(.03, .05, 1.3), (.22, .12, .8), (.6, .22, .7), (1.15, .3, .5), (1.9, .5, .36), (2.6, .6, .2)])
    rip = [(crack(rng, .02 + .02 * rng.random(), 1600), .16 * rng.random(), .5 * rng.random(), rng.uniform(-.6, .6)) for _ in range(12)]
    return place(mix((drive(x * rolls, 2.2), 0, 1.2), (band(noise(rng, d, 2), 24, 110) * swell(d, .1, 2.4), 0, 1), *rip), 'campo', .5, 1)


@sound(-19, 4, 'mundo', True)
def distant(rng, i):
    x = mix((thump(74, 26, .9, .07), 0, 1.4), (band(noise(rng, 1.4, 1.6), 30, 420) * perc(1.4, .8, .03), 0, 1.6), (band(noise(rng, .8, 1.4), 40, 300) * perc(.8, .5, .05), .35 + .2 * rng.random(), .6))
    return place(x, 'campo', .7, 1)


@sound(-12, 1, 'mundo', True)
def trainWhistle(rng, i):
    def toot(d):
        parts = []
        for hz, g in ((311, 1), (370, .9), (466, .85), (554, .7)):
            f = curve([(0, hz * .93), (.09, hz), (d - .15, hz), (d, hz * .94)], d) * (1 + .003 * np.sin(TAU * phase(5.6, d)))
            parts.append((band(saw(f) + .4 * sine(f * 2), 200, 3800), 0, .3 * g, rng.uniform(-.4, .4)))
        parts.append((band(noise(rng, d), 1200, 7000), 0, .5))
        return mix(*parts) * swell(d, .05, .16, 1)
    return place(mix((toot(.42), 0, 1), (toot(1.5), .56, 1)), 'campo', .5, 1)


@sound(-15, 2, 'mundo', True)
def railBrake(rng, i):
    d = 1.6
    e = swell(d, .08, .7, 1)
    squeal = sum(sine(curve([(0, hz), (d, hz * .8)], d) * (1 + .004 * np.sin(TAU * phase(7 + k, d)))) * g for k, (hz, g) in enumerate(((1870, .5), (2540, .7), (3390, .5), (4710, .3))))
    chatter = band(noise(rng, d, .4), 300, 5200) * (.5 + .5 * np.clip(sine(curve([(0, 38), (d, 9)], d)), 0, 1))
    return place(mix((drive(squeal, 1.5) * e, 0, .25), (chatter * e, 0, 1), (clank(rng, 130, .7, .5), d * .75, .4), (thump(80, 34, .4), d * .75, .7)), 'nave', .25, .4)


@sound(-15, 2, 'mundo')
def carHorn(rng, i):
    d, k = (.34, .52)[i], (1, .93)[i]
    x = sum(pulse(hz * k, d, .36, .1) for hz in (392, 494, 392 * 1.004))
    return drive(peak(band(x, 260, 5200), 1500, 1.4, 7), 1.6) * swell(d, .012, .05, 1)


@sound(-16, 3, 'mundo')
def brake(rng, i):
    d = .85
    f = curve([(0, 760), (.12, 980), (d, 520)], d) * (1 + .03 * np.interp(times(d), np.linspace(0, d, 40), rng.standard_normal(40)))
    tyre = drive(saw(f) * .5 + pulse(f * 1.03, width=.3) * .4 + noise(rng, d) * .9, 2)
    return mix((band(sum(reso(tyre, hz, 5) for hz in (820, 1650, 2700)), 500, 6000) * swell(d, .05, .45, 1.1), 0, .8), (band(noise(rng, d, .8), 200, 3000) * swell(d, .03, .5), 0, .7))


@sound(-10, 1, 'mundo', True, 1.3)
def shipHorn(rng, i):
    d = 2.6
    x = sum(supersaw(rng, hz, d, 5, .006) * g for hz, g in ((73.4, 1), (110, .8), (146.8, .6)))
    x = np.stack([band(c, 50, 1500) for c in x])
    return place(drive(x, 1.6) * swell(d, .18, .5, 1), 'campo', .55, 1.2)


# ── Interfaz y avisos ──
@sound(-27, 2, 'interfaz')
def uiMove(rng, i):
    return mix((sine((1250, 1400)[i], .035) * perc(.035, .018), 0, .4), (click(rng, 3200, .03, .1), 0, .4))


@sound(-21, 1, 'interfaz')
def uiSelect(rng, i):
    return mix((click(rng, 1500, .06, .8), 0, .7), (thump(190, 85, .08), 0, .8), (bells(rng, (587, 880), .045, .3, .4), .01, .5))


@sound(-23, 1, 'interfaz')
def uiBack(rng, i):
    return mix((click(rng, 1100, .06, .7), 0, .6), (bells(rng, (587, 440), .05, .24, .2), .005, .45))


@sound(-17, 1, 'interfaz')
def uiBuy(rng, i):
    coin = modal(rng, .5, [(2637, .5, .35), (3951, .4, .3), (5274, .2, .2), (7900, .1, .12)])
    return mix((coin, 0, .5), (coin, .075, .6), (bells(rng, (523, 659, 784, 1046), .06, .7, .6), .06, .7), (thump(150, 60, .16), 0, .8))


@sound(-22, 1, 'interfaz')
def uiDeny(rng, i):
    b = band(pulse(155, .10, .4), 120, 1500) * swell(.10, .005, .03)
    return mix((b, 0, .8), (b, .13, .8))


@sound(-24, 3, 'interfaz')
def hitMark(rng, i):
    return mix((click(rng, (2500, 2750, 2350)[i], .03, .2), 0, 1), (crack(rng, .006, 5000), 0, .4))


@sound(-18, 2, 'interfaz')
def killMark(rng, i):
    return mix((click(rng, 1650, .06, .9), 0, 1), (thump(210, 72, .12), 0, 1), (modal(rng, .26, [(1174 + 60 * i, .4, .2), (2349, .2, .12)]), .012, .4))


@sound(-13, 1, 'interfaz')
def critical(rng, i):
    return mix((crack(rng, .012, 3000), 0, .8), (modal(rng, .5, [(1568, .5, .4), (2352, .35, .3), (3920, .2, .2)]), 0, .55), (thump(180, 48, .24), 0, 1.4))


def braam(rng, hz, seconds, open_):
    x = sum(supersaw(rng, hz * k, seconds, 7, .012) * g for k, g in ((1, 1), (1.4983, .6), (2, .7), (3, .25)))
    f = curve([(0, 220), (.12, open_), (seconds, 260)], seconds)
    return drive(np.stack([sweep(c, f, q=1.4) for c in x]), 3) * swell(seconds, .03, seconds * .7, 1)


@sound(-9, 1, 'interfaz', True, 1.3)
def missionStart(rng, i):
    rise = whoosh(rng, .5, 300, 6500, 1, .92, .3)
    return place(mix((rise, 0, .6), (thump(98, 27, 1.4, .07, 2.4), .45, 1.8), (braam(rng, 55, 1.6, 2600), .45, .8), (crack(rng, .03, 1500), .45, .6), (band(noise(rng, 1.4, 1), 60, 3000) * perc(1.4, .6), .45, .8)), 'sala', .3, .8)


@sound(-8, 1, 'interfaz', True, 1.5)
def bossAlarm(rng, i):
    return place(mix((braam(rng, 46.25, 2.1, 3400), 0, 1), (thump(92, 23, 1.7, .08, 2.6), 0, 1.8), (braam(rng, 49, 1.9, 2200), .85, .9), (thump(88, 25, 1.4, .08, 2.4), .85, 1.5), (modal(rng, 2, plate(rng, 140, 12, 1.4, 1, .8)), 0, .2)), 'sala', .32, .9)


@sound(-10, 1, 'interfaz', True, 1.2)
def missionDone(rng, i):
    chord = sum(supersaw(rng, hz, 2.2, 5, .008) * g for hz, g in ((110, 1), (164.8, .7), (220, .7), (277.2, .6), (329.6, .5)))
    lift = np.stack([sweep(c, curve([(0, 500), (.4, 5200), (2.2, 700)], 2.2)) for c in chord]) * swell(2.2, .05, 1.6, 1)
    return place(mix((thump(105, 30, 1.0, .06, 2.2), 0, 1.6), (lift, 0, .7), (bells(rng, (880, 1108, 1318, 1760), .09, 1.2, .8), .05, .4), (band(noise(rng, 1.2), 3000, 12000) * perc(1.2, .7, .01), 0, .25)), 'sala', .3, .9)


# ── Recarga de las armas ──
@sound(-17, 3, 'umbral')
def magOut(rng, i):
    return mix((click(rng, 2100, .05, .6), 0, .9), (band(noise(rng, .09), 1500, 6000) * perc(.09, .05, .01), .02, .5), (click(rng, 1300, .06, .9), .075, .7))


@sound(-15, 3, 'umbral')
def magIn(rng, i):
    return mix((band(noise(rng, .06), 1200, 5000) * perc(.06, .04, .008), 0, .5), (click(rng, 1500, .07, 1.2), .045, 1.2), (thump(210, 90, .07), .045, .7), (click(rng, 2900, .04, .3), .11, .5))


@sound(-15, 3, 'umbral')
def bolt(rng, i):
    slide = band(noise(rng, .07), 1800, 7500) * perc(.07, .05, .012)
    return mix((click(rng, 2600, .05, .4), 0, .7), (slide, .015, .6), (click(rng, 1750, .06, .9), .1, 1.2), (modal(rng, .2, plate(rng, 1900, 6, .1, 1, .7)), .1, .25))


@sound(-17, 4, 'umbral')
def shell(rng, i):
    return mix((click(rng, 1250 + 90 * i, .06, 1.1), 0, 1), (band(noise(rng, .05), 900, 3800) * perc(.05, .03, .006), .01, .5), (click(rng, 2400, .04, .3), .055, .5))


@sound(-18, 3, 'umbral')
def arrows(rng, i):
    out = np.zeros(n_of(.24))
    for k in range(5):
        x = modal(rng, .07, [(1100 + 260 * rng.random(), .5, .03), (2500 + 500 * rng.random(), .3, .02)], crack(rng, .004, 1800) * .4)
        j = n_of(.02 + k * .03 * (.7 + .6 * rng.random()));out[j:j + len(x)] += x[:len(out) - j] * (.5 + .5 * rng.random())
    return mix((out, 0, 1), (whoosh(rng, .2, 500, 2600, 1.2), 0, .35))


@sound(-16, 2, 'umbral')
def crank(rng, i):
    return mix(*[(click(rng, 1500 + 70 * k, .045, .7), k * .045, .7 + .06 * k) for k in range(6)], (band(noise(rng, .3), 400, 1500) * swell(.3, .1, .15), 0, .3))


@sound(-13, 2, 'umbral')
def rocketIn(rng, i):
    return mix((band(noise(rng, .26), 500, 3200) * swell(.26, .1, .1), 0, .6), (clank(rng, 420, .3, .14, .6, 8), .2, .8), (thump(150, 60, .16), .2, 1.1))


# ── El rey del mausoleo ──
def rubble(rng, seconds, size=1.0):
    return mix((grit(rng, seconds, int(90 * size), 300, 3600), 0, .9), (band(noise(rng, seconds, 1), 40, 260) * perc(seconds, seconds * .6, .02), 0, 1.3 * size))


@sound(-8, 2, 'umbral', True, 1.4)
def stoneQuake(rng, i):
    return place(mix((thump(88, 21, 1.3, .08, 2.8), 0, 2.2), (crack(rng, .04, 900), 0, .8), (rubble(rng, 1.7, 1.3), .03, 1.1), (thump(60, 24, .7), .22, .9)), 'sala', .3, .9)


@sound(-11, 2, 'umbral', True)
def bladeThrow(rng, i):
    spin = mix(*[(whoosh(rng, .2, 260, 1500 + 130 * k, 1.8), k * .15, 1 - .1 * k) for k in range(5)])
    return place(mix((spin, 0, 1.1), (thump(120, 44, .3), 0, .9), (modal(rng, .9, plate(rng, 620, 9, .5, 1, .8)), .02, .22)), 'sala', .22, .5)


@sound(-10, 2, 'umbral', True)
def bladeStuck(rng, i):
    return place(mix((clank(rng, 350, 1.1, .6, .8, 14), 0, .9), (thump(170, 38, .35, .05, 2.4), 0, 1.5), (rubble(rng, .6, .6), .02, .7)), 'sala', .28, .7)


@sound(-12, 2, 'umbral', True)
def bladeDraw(rng, i):
    scrape = sweep(noise(rng, .7), curve([(0, 900), (.5, 5200), (.7, 3000)], .7), 'bp', 3) * swell(.7, .2, .25) * 2.4
    return place(mix((rubble(rng, .6, .5), 0, .6), (scrape, .08, .9), (modal(rng, 1.2, plate(rng, 760, 10, .8, 1, .85)), .55, .4)), 'sala', .26, .7)


@sound(-9, 2, 'umbral', True, 1.2)
def wallRise(rng, i):
    grind = drive(band(noise(rng, 1.1, 1), 50, 900) * swell(1.1, .25, .3), 2.4) * (1 + .5 * np.sign(np.sin(2 * np.pi * 17 * times(1.1))))
    return place(mix((grind, 0, 1), (rubble(rng, 1.2, 1), .05, .9), (thump(74, 26, .6), .9, 1.6)), 'sala', .28, .8)


@sound(-9.5, 2, 'umbral', True, 1.2)
def wallThrow(rng, i):
    return place(mix((thump(110, 30, .5), 0, 1.7), (whoosh(rng, .8, 120, 900, 1.1, .35, .8), 0, 1), (rubble(rng, 1, .8), .05, .8)), 'sala', .24, .7)


@sound(-10, 2, 'umbral', True)
def crownSpin(rng, i):
    ring = modal(rng, 1.1, plate(rng, 1320, 10, .8, 1, .9)) * (1 + .8 * np.sin(2 * np.pi * 11 * times(1.1)))
    return place(mix((ring, 0, .5), (whoosh(rng, .5, 500, 3400, 1.7), 0, .9), (whoosh(rng, .45, 400, 2800, 1.7), .42, .7)), 'sala', .28, .6)


@sound(-9.5, 3, 'umbral', True, 1.2)
def boneSpike(rng, i):
    snap = modal(rng, .3, [(430 + 60 * i, .6, .06), (1180, .4, .04), (2300, .25, .03)], crack(rng, .01, 1400))
    return place(mix((snap, .02, 1), (thump(130, 40, .3), 0, 1.3), (rubble(rng, .5, .5), .02, .6), (whoosh(rng, .22, 300, 1700), 0, .6)), 'sala', .22, .5)


@sound(-9, 2, 'umbral', True, 1.2)
def plasmaGeyser(rng, i):
    t = times(1.3)
    gurgle = sweep(noise(rng, 1.3, .5), 340 + 220 * np.sin(2 * np.pi * (5 * t + 3 * t * t)), 'bp', 4) * swell(1.3, .15, .5) * 2.2
    return place(mix((gurgle, 0, 1), (band(noise(rng, 1.3), 700, 5200) * swell(1.3, .12, .6), 0, .35), (thump(95, 34, .6), .02, 1.2)), 'sala', .26, .7)


SHEETS = {'acción': 'assets/audio/efectos-accion.mp3', 'criaturas': 'assets/audio/efectos-criaturas.mp3', 'mundo': 'assets/audio/efectos-mundo.mp3', 'interfaz': 'assets/audio/efectos-interfaz.mp3', 'umbral': 'assets/audio/efectos-umbral.mp3'}


def render(job):
    name, i = job
    spec = SOUNDS[name]
    rng = np.random.default_rng(sum(ord(c) * (k + 7) for k, c in enumerate(name)) * 31 + i)
    x = spec['fn'](rng, i)
    if x.ndim == 2 and not spec['wide']:
        x = x.mean(axis=0)
    # Fuera el silencio final: todo lo que quede 62 dB por debajo del pico.
    env = np.abs(x if x.ndim == 1 else x.max(axis=0))
    last = np.nonzero(env > env.max() * 8e-4)[0][-1] + 1
    x = x[..., :last]
    k = min(n_of(.02), last)
    x[..., -k:] = x[..., -k:] * np.linspace(1, 0, k)
    return name, i, master(x, spec['level'], spec['squeeze'])


def everything(prefix=''):
    jobs = [(n, i) for n, s in SOUNDS.items() if n.startswith(prefix) for i in range(s['takes'])]
    with ProcessPoolExecutor() as pool:
        return list(pool.map(render, jobs, chunksize=2))


if __name__ == '__main__':
    if '--ver' in sys.argv:
        prefix, out = sys.argv[sys.argv.index('--ver') + 1], sys.argv[-1]
        from PIL import Image
        done = everything('' if prefix == 'todo' else prefix)
        page = Image.new('RGB', (1600, 124 * -(-len(done) // 8)))
        for k, (name, i, x) in enumerate(done):
            page.paste(picture(x, None, f'{name} {i} {x.shape[-1] / SR:.1f}s'), (k % 8 * 200, k // 8 * 124))
        page.save(out)
        sys.exit()
    clips = everything()
    sheets = []
    for group, path in SHEETS.items():
        mine = [(f'{n}#{i}', x, False) for n, i, x in clips if SOUNDS[n]['group'] == group]
        index, sounds = sheet(path.split('/')[-1], mine, 4), {}
        for key, span in index.items():
            name = key.split('#')[0]
            sounds.setdefault(name, {'wide': int(SOUNDS[name]['wide']), 'takes': []})['takes'].append(span)
        sheets.append({'src': path, 'sounds': sounds})
        print(group, len(mine), 'tomas', round(sum(x.shape[-1] for _, x, _ in mine) / SR, 1), 's', (HERE / path.split('/')[-1]).stat().st_size // 1024, 'KB')
    save_atlas(effects=sheets)
