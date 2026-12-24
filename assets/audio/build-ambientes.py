"""Bucles sin costura: motores, llama, tren, tiempo y el fondo sonoro de cada lugar.

    python assets/audio/build-ambientes.py
"""
from concurrent.futures import ProcessPoolExecutor

from estudio import *

LOOPS = {}


def loop(seconds, level):
    def keep(fn):
        LOOPS[fn.__name__] = (fn, seconds, level)
        return fn
    return keep


def stereo(rng, seconds, color, lo, hi):
    return np.stack([band(noise(rng, seconds, color), lo, hi) for _ in range(2)])


def drift(rng, seconds, rate, lo, hi):
    """Variación lenta e irregular entre dos niveles."""
    k = max(4, int(seconds * rate) + 3)
    t = np.linspace(0, seconds, k)
    y = np.interp(times(seconds), t, rng.random(k))
    return lo + (hi - lo) * band(y, None, rate * 2, 1)


def scatter(rng, seconds, make, count, level=1.0):
    out = np.zeros((2, n_of(seconds)))
    for _ in range(count):
        x = make()
        i = rng.integers(0, max(1, out.shape[1] - len(x)))
        a = rng.random() * np.pi / 2
        out[:, i:i + len(x)] += np.outer([np.cos(a), np.sin(a)], x) * level * (.4 + .6 * rng.random())
    return out


def engine(rng, d, firing, cylinders, modes, rough):
    """Motor de explosión: trenes de pulsos de cada cilindro, desiguales, por un escape que resuena."""
    n = n_of(d)
    out = np.zeros(n)
    for c in range(cylinders):
        g, off = 1 + rough * rng.standard_normal(), c / cylinders + .01 * rng.standard_normal()
        at = np.arange(off / firing * cylinders, d, cylinders / firing)
        at = at + rng.standard_normal(len(at)) * .0009
        idx = np.clip((at * SR).astype(int), 0, n - 1)
        imp = np.zeros(n)
        imp[idx] = g * (1 + rough * rng.standard_normal(len(idx)))
        out += imp
    puff = perc(.03, .012, .0004) * (sine(curve([(0, 210), (.03, 60)], .03)) + band(noise(rng, .03), 200, 4000))
    body = fftconvolve(out, puff)[:n]
    return drive(body + sum(reso(body, hz, q) * g for hz, q, g in modes), 2.2)


@loop(4, -17)
def jeep(rng, d):
    x = engine(rng, d, 62, 8, [(92, 4, 1.6), (185, 5, 1), (410, 6, .6), (980, 5, .35)], .22)
    road = stereo(rng, d, .8, 120, 3000) * drift(rng, d, 3, .5, 1) * .28
    gear = sine(498 + 5 * np.sin(TAU * phase(.75, d))) * .035
    return np.stack([x, np.roll(x, 190)]) * .8 + road + gear


@loop(4, -16)
def helicopter(rng, d):
    blade = 12.0
    p = phase(blade, d) % 1
    chop = np.exp(-p * 7) * np.clip(p / .03, 0, 1)
    slap = band(noise(rng, d, .5), 90, 1600) * chop
    thud = sine(58, d) * chop ** .7 * 1.2 + sine(blade * 2, d) * .4
    turbine = band(saw(1240 * (1 + .002 * np.sin(TAU * phase(1.25, d)))), 900, 6000) * .05 + stereo(rng, d, .3, 2500, 9000) * .10
    tail = band(saw(72, d) * np.clip(sine(72, d), 0, 1), 100, 1800) * .16
    x = drive(slap * 2 + thud + tail, 1.7)
    return np.stack([x, np.roll(x, 420)]) + turbine


@loop(3, -17)
def jetpack(rng, d):
    roar_ = stereo(rng, d, .7, 70, 5200) * (1 + .25 * np.sin(TAU * phase(33, d)))
    core = band(noise(rng, d, 1.4), 40, 260) * 1.4
    whine = (saw(1480, d) * .03 + sine(2960, d) * .025) * (1 + .2 * np.sin(TAU * phase(9, d)))
    return drive(roar_ * 1.4 + core + band(whine, 1200, 8000), 1.8)


@loop(3, -16)
def flame(rng, d):
    base = stereo(rng, d, 1, 60, 1500) * drift(rng, d, 14, .5, 1.3)
    hiss = stereo(rng, d, .2, 2200, 9000) * drift(rng, d, 22, .15, .6)
    return drive(base * 1.7 + hiss * .8, 1.7) + scatter(rng, d, lambda: band(noise(rng, .014), 900, 9000) * perc(.014, .005, .0002), 60, .9)


@loop(3, -17)
def beam(rng, d):
    x = supersaw(rng, 110, d, 7, .012) + supersaw(rng, 220, d, 5, .01) * .5
    x = np.stack([sweep(c, 1500 + 900 * np.sin(TAU * phase(2 / 3, d)), q=2) for c in x])
    return drive(x, 2) + stereo(rng, d, 0, 3500, 11000) * .12 * (1 + np.sin(TAU * phase(48, d)))


@loop(9, -22)
def wind(rng, d):
    x = stereo(rng, d, 1, 60, 900) * drift(rng, d, .8, .4, 1.3)
    f = 420 + 300 * drift(rng, d, .7, 0, 1)
    howl = np.stack([sweep(noise(rng, d), f * k, 'bp', 7) for k in (1, 1.27)]) * drift(rng, d, .6, .1, .9)
    return x + howl * .7


@loop(8, -21)
def rain(rng, d):
    sheet_ = stereo(rng, d, .25, 900, 9500) * drift(rng, d, 1, .8, 1.1)
    drop = lambda: sine(curve([(0, rng.uniform(1400, 3200)), (.02, rng.uniform(700, 1500))], .02)) * perc(.02, .008, .0006)
    splat = lambda: band(noise(rng, .012), 1500, 8000) * perc(.012, .004, .0002)
    return sheet_ * .8 + stereo(rng, d, 1.2, 80, 500) * .4 + scatter(rng, d, drop, 260, .28) + scatter(rng, d, splat, 700, .5)


@loop(6, -16)
def train(rng, d):
    roll = stereo(rng, d, 1.1, 35, 700) * 1.3 + stereo(rng, d, .5, 700, 4200) * .16
    out = np.zeros((2, n_of(d)))
    joint = lambda g: modal(rng, .26, [(138, 1, .14), (243, .6, .10), (520, .4, .07), (1130, .25, .05), (2350, .12, .03)], band(noise(rng, .02), 400, 5000) * perc(.02, .007)) * g
    for k in range(int(d / 1.0) + 1):  # clac-clac de los bogies en cada junta
        for at, g in ((0, 1), (.105, .82), (.52, .7), (.62, .58)):
            i = n_of(k * 1.0 + at)
            x = joint(g)
            m = min(len(x), out.shape[1] - i)
            if m > 0:
                out[:, i:i + m] += np.outer([1, .8], x[:m])
    creak = band(saw(196 + 26 * drift(rng, d, 5, -1, 1)), 500, 3000) * drift(rng, d, 2, 0, .06)
    return drive(roll + out * .9 + creak, 1.4)


# ── Lugares ──
@loop(12, -27)
def ciudad(rng, d):
    hum = stereo(rng, d, 1.6, 45, 420) * drift(rng, d, .5, .7, 1.2)
    car = lambda: band(noise(rng, 3.2, .9), 120, 1800) * swell(3.2, 1.5, 1.6, 2)
    horn = lambda: band(pulse(rng.choice([392., 440., 349.]), .35, .4), 300, 1500) * swell(.35, .03, .2)
    siren = band(sine(700 + 220 * np.sin(TAU * phase(.25, d))), 300, 2500) * .05
    return place(hum + scatter(rng, d, car, 4, .8) + scatter(rng, d, horn, 2, .08) + siren * .5, 'campo', .5)


@loop(12, -26)
def cripta(rng, d):
    air = stereo(rng, d, 1.8, 35, 260) + stereo(rng, d, 1, 250, 900) * drift(rng, d, .6, .05, .35)
    drip = lambda: sine(curve([(0, rng.uniform(900, 1500)), (.05, rng.uniform(1700, 2600))], .05)) * perc(.05, .025, .001)
    moan = sine(73.4 * (1 + .01 * np.sin(TAU * phase(.166, d)))) * drift(rng, d, .5, .02, .16)
    return place(air + moan + scatter(rng, d, drip, 9, .5), 'nave', .7)


@loop(12, -24)
def mar(rng, d):
    wave_ = lambda k: np.stack([sweep(noise(rng, d, .6), 500 + 2600 * k, 'lp') for _ in range(2)]) * (k ** 1.5)
    a, b = .5 + .5 * np.sin(TAU * phase(1 / 6, d)), .5 + .5 * np.sin(TAU * phase(1 / 4, d) + 1)
    gull = lambda: band(saw(curve([(0, 1500), (.06, 2300), (.28, 1400)], .28)), 1200, 6000) * swell(.28, .03, .15)
    return wave_(a) + wave_(b) * .7 + stereo(rng, d, 1.6, 40, 300) * .7 + place(scatter(rng, d, gull, 3, .05), 'campo', .8)[:, :n_of(d)]


@loop(12, -25)
def bajoMar(rng, d):
    deep = stereo(rng, d, 2, 25, 220) * 1.3
    bub = lambda: sine(curve([(0, rng.uniform(220, 600)), (.09, rng.uniform(500, 1300))], .09)) * perc(.09, .05, .008)
    whale = band(saw(curve([(0, 92), (1.4, 132), (3.4, 78)], 3.4)), 60, 420) * swell(3.4, .8, 1.8)
    return place(deep + scatter(rng, d, bub, 42, .22) + scatter(rng, d, lambda: whale, 1, .12), 'abismo', .7)


@loop(10, -27)
def espacio(rng, d):
    hum = supersaw(rng, 55, d, 5, .006) * .5
    hum = np.stack([band(c, 30, 240) for c in hum])
    air = stereo(rng, d, .8, 300, 2600) * drift(rng, d, .5, .12, .3)
    beep = lambda: sine(rng.choice([880., 1174., 1318.]), .12) * swell(.12, .01, .08)
    return place(hum + air + scatter(rng, d, beep, 5, .06), 'metal', .6)


@loop(10, -29)
def centroComercial(rng, d):
    air = stereo(rng, d, 1.2, 80, 1200) * .8
    neon = band(saw(120, d), 200, 3000) * .05 * drift(rng, d, 9, .4, 1)
    return place(air + neon + sine(60, d) * .1 + scatter(rng, d, lambda: sine(curve([(0, 988), (.3, 784)], .6)) * swell(.6, .02, .4), 1, .05), 'nave', .6)


@loop(12, -25)
def muelle(rng, d):
    chain = lambda: modal(rng, .35, plate(rng, rng.uniform(420, 900), 9, .2, 1, .8), band(noise(rng, .008), 1500) * .4)
    clang = lambda: modal(rng, 1.4, plate(rng, 170, 12, 1, 1, .82))
    motor = band(pulse(48, d, .3), 60, 700) * .08 * drift(rng, d, .6, .3, 1)
    return mar(rng, d)[:, :n_of(d)] * .8 + place(scatter(rng, d, chain, 7, .12) + scatter(rng, d, clang, 2, .12) + motor, 'campo', .7)[:, :n_of(d)]


def render(name):
    fn, seconds, level = LOOPS[name]
    rng = np.random.default_rng(sum(ord(c) * (k + 3) for k, c in enumerate(name)))
    x = fn(rng, seconds + 1.2)
    x = np.stack([band(c, 28) for c in (x if x.ndim == 2 else np.stack([x, x]))])
    x = seamless(x, seconds, .9)
    return name, limit(x * 10 ** ((level - loud(x)) / 20))


if __name__ == '__main__':
    with ProcessPoolExecutor() as pool:
        done = list(pool.map(render, LOOPS))
    sheets = []
    # Cada bucle va en su archivo: una misión solo descarga los que usa.
    for name, x in done:
        path = f'bucle-{name.lower()}.mp3'
        index = sheet(path, [(name, x, True)], 5)
        sheets.append({'src': 'assets/audio/' + path, 'loop': name, 'span': index[name]})
        jump = np.abs(x[:, 0] - x[:, -1]).max()
        print(f'{name:16s} {x.shape[1] / SR:.1f}s vol {loud(x):.1f} costura {jump:.3f} {(HERE / path).stat().st_size // 1024} KB')
    save_atlas(loops={s['loop']: {'src': s['src'], 'span': s['span']} for s in sheets})
