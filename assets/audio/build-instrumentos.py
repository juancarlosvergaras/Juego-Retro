"""Instrumentos de la banda sonora: batería, bajos, guitarras, orquesta y sintetizadores.

    python assets/audio/build-instrumentos.py

Cada instrumento guarda una nota cada cinco semitonos; music.js afina las intermedias. La reverberación
va grabada en la muestra, así que tocar una nota cuesta una sola fuente de audio.
"""
from concurrent.futures import ProcessPoolExecutor

from estudio import *

TONES, DRUMS = {}, {}


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def tone(lo, hi, level=-15, quality=5):
    def keep(fn):
        TONES[fn.__name__] = (fn, list(range(lo, hi + 1, 5)), level, quality)
        return fn
    return keep


def drum(level, wide=False):
    def keep(fn):
        DRUMS[fn.__name__] = (fn, level, wide)
        return fn
    return keep


def pair(x):
    return np.stack([x, x])


def widen(x, ms=11):
    k = n_of(ms / 1000)
    y = np.concatenate([np.zeros(k), x[:-k]])
    return np.stack([x + band(y, 300) * .35, x - band(y, 300) * .35])


# ── Bajos ──
@tone(24, 49, -14)
def sub808(rng, m):
    d, f = 1.6, hz(m)
    g = f * (1 + 1.6 * np.exp(-times(d) / .018))
    return mix((drive(sine(g), 1.9, .12) * perc(d, 1.2, .003), 0, 1), (crack(rng, .008), 0, .10))


@tone(28, 53, -15)
def reese(rng, m):
    d, f = 1.6, hz(m)
    x = sum(saw(f * k, d, rng.random()) for k in (1, 1.009, .991, 1.004))
    x = np.stack([sweep(x + saw(f * k, d, rng.random()), 520 + 420 * np.sin(TAU * phase(r, d)) + f * 3, q=2) for k, r in ((1.013, 1.7), (.987, 2.1))])
    return drive(x * .4, 2.2) * swell(d, .004, .08, 1) + sine(f, d) * .6 * swell(d, .004, .08, 1)


@tone(28, 48, -14)
def growl(rng, m):
    d, f = 1.2, hz(m)
    lfo = .5 + .5 * np.sin(TAU * phase(curve([(0, 3), (.5, 7), (d, 4)], d)))
    src = drive(saw(f, d) + pulse(f * 2.003, d, .3) * .6 + sine(f * 3 + 220 * lfo) * .5, 3)
    talk = sum(sweep(src, lo + (hi - lo) * lfo, 'bp', 4) * g for lo, hi, g in ((260, 900, 1), (900, 2400, .9), (2200, 3600, .4)))
    return widen(drive(talk * 1.4 + band(src, None, 320) * .5, 2.6), 9) * swell(d, .003, .1, 1) + sine(f, d) * .7 * swell(d, .003, .1, 1)


@tone(28, 53, -14)
def synthBass(rng, m):
    d, f = .8, hz(m)
    src = saw(f * .997, d) + saw(f * 1.003, d, .3) + pulse(f / 2 if m > 38 else f, d, .4) * .5
    return drive(sweep(src * .5, curve([(0, 3600), (.09, 900), (d, 260)], d), q=2.4), 1.9) * perc(d, .8, .002, .08)


@tone(28, 53, -14)
def slapBass(rng, m):
    d, f = .75, hz(m)
    x = string(rng, f, d, .5, .22, .9992)
    pop = band(noise(rng, .02), 1500, 7000) * perc(.02, .007) * .8
    x = drive(peak(peak(x, 95, 1, 5), 2600, 1, 7) * .9, 1.9)
    return mix((x * perc(d, .8, .001, .05), 0, 1), (pop, 0, .5))


# ── Guitarras ──
def string(rng, f, seconds, bright=.5, place_=.2, hold=.996):
    """Cuerda pulsada: una ráfaga de ruido que da vueltas por una línea de retardo con pérdidas."""
    n, loop = n_of(seconds), SR / f - bright
    k = int(loop)
    frac = loop - k
    hit = np.zeros(n)
    burst = band(rng.standard_normal(k + 1), 60, 9000)
    hit[:k + 1] = burst
    c = max(1, int(k * place_))
    hit[c:c + k + 1] -= burst[:max(0, min(k + 1, n - c))] * .9
    a = np.zeros(k + 3)
    a[0] = 1
    a[k] -= hold * (1 - frac) * (1 - bright)
    a[k + 1] -= hold * (frac * (1 - bright) + (1 - frac) * bright)
    a[k + 2] -= hold * frac * bright
    y = lfilter([1], a, hit)
    return y / (np.abs(y).max() + 1e-9)


def cabinet(x):
    return peak(peak(band(band(x, 85), None, 4600, 4), 2700, 1.2, 5), 420, 1, -4)


def amp(x, gain):
    y = drive(band(x, 110) * gain, 3, .1)
    return cabinet(drive(peak(y, 750, .8, 4), 2.4))


@tone(38, 58, -15)
def chug(rng, m):
    d, f = .42, hz(m)
    take = lambda: amp((string(rng, f, d, .5, .12, .97) + string(rng, f * 1.4983, d, .5, .12, .965) * .8) * perc(d, .30, .0006, .03), 5)
    return np.stack([take(), take()])


@tone(38, 58, -15)
def power(rng, m):
    d, f = 2.4, hz(m)
    take = lambda: amp(sum(string(rng, f * k * (1 + .0015 * rng.standard_normal()), d, .42, .16, .9985) * g for k, g in ((1, 1), (1.4983, .85), (2, .6))), 7)
    return np.stack([take(), take()]) * swell(d, .003, .7, 1)


@tone(57, 87, -15)
def leadGuitar(rng, m):
    d, f = 1.8, hz(m)
    vib = 1 + .006 * np.sin(TAU * phase(5.6, d)) * np.clip((times(d) - .25) / .3, 0, 1)
    body = band(saw(f * vib) + pulse(f * vib * 1.001, width=.42) * .6, 200, 5000)
    pick = string(rng, f, d, .35, .15, .997)
    x = amp(body * .5 + pick, 4) * swell(d, .006, .35, 1)
    return place(widen(x, 14), 'sala', .16, .25)


# ── Sintetizadores ──
@tone(55, 85, -16)
def pluck(rng, m):
    d, f = .7, hz(m)
    x = np.stack([sweep(c, curve([(0, 7200), (.07, 2100), (d, 500)], d), q=1.8) for c in supersaw(rng, f, d, 5, .007)])
    return place(x * perc(d, .5, .001), 'sala', .28, .35)


@tone(50, 85, -17)
def sequencer(rng, m):
    d, f = .34, hz(m)
    src = saw(f, d) + pulse(f * 1.004, d, .25) * .7
    x = sweep(src * .5, curve([(0, 4200), (.05, 1500), (d, 700)], d), q=3) * perc(d, .24, .0015)
    return place(widen(x, 8), 'sala', .16, .2)


@tone(57, 87, -16)
def supersaw_(rng, m):
    d, f = 1.7, hz(m)
    x = supersaw(rng, f, d, 9, .011) + supersaw(rng, f * 2, d, 5, .009) * .28 + pair(saw(f / 2, d)) * .18
    x = np.stack([band(c, 180, 9500) for c in x]) * swell(d, .008, .35, 1)
    return place(x, 'sala', .2, .4)


@tone(48, 73, -19)
def pad(rng, m):
    d, f = 4.4, hz(m)
    x = supersaw(rng, f, d, 7, .008) + supersaw(rng, f * 2.0, d, 5, .006) * .35
    x = np.stack([sweep(c, 900 + 900 * np.sin(np.pi * times(d) / d) + 260 * np.sin(TAU * phase(.4, d) + k)) for k, c in enumerate(x)])
    return place(x * swell(d, .35, .9, 1), 'sala', .35, .5)


@tone(50, 80, -16)
def stabKeys(rng, m):
    d, f = .5, hz(m)
    x = drive((sine(f, d) + .5 * sine(f * 2, d) + .35 * pulse(f, d, .12) + .2 * sine(f * 7, d) * perc(d, .05)) * .7, 1.6)
    return place(widen(band(x, 160, 6500) * perc(d, .3, .001), 6), 'cuarto', .25)


# ── Orquesta ──
@tone(50, 80, -17)
def strings(rng, m):
    d, f = 3.2, hz(m)
    out = np.zeros((2, n_of(d)))
    for _ in range(9):
        vib = f * (1 + .004 * rng.standard_normal()) * (1 + .0045 * np.sin(TAU * phase(rng.uniform(5, 6.4), d) + rng.random() * 6))
        a = rng.random() * np.pi / 2
        out += np.outer([np.cos(a), np.sin(a)], saw(vib, None, rng.random()))
    bow = noise(rng, d) * .5
    out = np.stack([peak(peak(peak(band(c * .3 + bow * .15, 160, 6200), 480, 1.5, 4), 1300, 2, 4), 2900, 2, 5) for c in out])
    return place(out * swell(d, .11, .5, 1), 'sala', .4, .5)


@tone(45, 80, -16)
def staccato(rng, m):
    d, f = .34, hz(m)
    out = np.zeros((2, n_of(d)))
    for _ in range(7):
        a = rng.random() * np.pi / 2
        out += np.outer([np.cos(a), np.sin(a)], saw(f * (1 + .0025 * rng.standard_normal()), d, rng.random()))
    bite = band(noise(rng, d), 1500, 7000) * perc(d, .03, .002)
    out = np.stack([peak(peak(band(c * .35, 120, 6800), 620, 1.4, 5), 2600, 1.6, 5) + bite * .6 for c in out])
    return place(out * perc(d, .26, .008), 'sala', .42, .5)


@tone(40, 75, -14)
def brass(rng, m):
    d, f = 1.7, hz(m)
    out = np.zeros((2, n_of(d)))
    for _ in range(6):
        rise = f * (1 + .004 * rng.standard_normal()) * (1 - .02 * np.exp(-times(d) / .03))
        a = rng.random() * np.pi / 2
        out += np.outer([np.cos(a), np.sin(a)], saw(rise, None, rng.random()))
    # El metal abre los armónicos al soplar más fuerte.
    f_ = curve([(0, 300), (.07, 3600), (.4, 2300), (d, 500)], d)
    out = np.stack([drive(sweep(c * .4, f_, q=1.4), 2) for c in out])
    return place(out * curve([(0, 0), (.035, 1), (.3, .8), (d - .3, .7), (d, 0)], d, 'lin'), 'sala', .34, .5)


@tone(48, 78, -17)
def choir(rng, m):
    d, f = 3.6, hz(m)
    out = np.zeros((2, n_of(d)))
    for i in range(8):
        vib = f * (1 + .005 * rng.standard_normal()) * (1 + .006 * np.sin(TAU * phase(rng.uniform(4.6, 5.8), d) + rng.random() * 6))
        src = band(saw(vib, None, rng.random()) + .12 * noise(rng, d), 90, 6000)
        k = rng.uniform(.94, 1.06)
        v = sum(reso(src, h * k, q) * g for h, q, g in ((640, 6, 1), (1060, 8, .7), (2500, 9, .22), (3400, 9, .12)))
        a = i / 7 * np.pi / 2
        out += np.outer([np.cos(a), np.sin(a)], v)
    return place(out * swell(d, .22, .8, 1), 'sala', .5, .6)


@tone(50, 85, -16)
def piano(rng, m):
    d, f = 2.4, hz(m)
    parts = [(f * k * np.sqrt(1 + .0004 * k * k) * (1 + .0006 * rng.standard_normal()), .85 ** (k * (.7 + m / 90)) * (.3 if k == 7 else 1), 2.3 / (1 + .35 * k) * (60 / m)) for k in range(1, 15) if f * k < 12000]
    x = modal(rng, d, parts) + .6 * modal(rng, d, [(h * 1.0011, g, l) for h, g, l in parts])
    x = mix((x, 0, 1), (band(noise(rng, .03, .5), 150, 2600) * perc(.03, .01), 0, .9))
    return place(widen(drive(x / np.abs(x).max(), 1.3), 13), 'sala', .3, .5)


@tone(65, 90, -18)
def bell(rng, m):
    d, f = 2.2, hz(m)
    t = times(d)
    x = np.sin(TAU * f * t + 2.6 * np.exp(-t * 3.4) * np.sin(TAU * f * 3.5 * t)) * np.exp(-t * 2) + .4 * np.sin(TAU * f * 2.003 * t) * np.exp(-t * 3)
    return place(widen(x, 17) * swell(d, .001, .4, 1), 'sala', .5, .6)


# ── Batería ──
def boom(f0, f1, d, drop, amount=1.8):
    return drive(sine(f1 + (f0 - f1) * np.exp(-times(d) / drop)) * perc(d, d * .85, .001), amount)


def crack(rng, seconds=.01, lo=2500):
    return band(noise(rng, seconds), lo) * perc(seconds, seconds * .5, .0002) * 2.4


def skin(rng, d, lo, hi, decay):
    return band(noise(rng, d), lo, hi) * perc(d, decay, .0006)


@drum(-10)
def kickTight(rng):
    return mix((boom(185, 48, .30, .022, 2.2), 0, 1), (crack(rng, .008, 2200), 0, .5))


@drum(-9)
def kickDeep(rng):
    return mix((boom(150, 40, .62, .035, 2.2), 0, 1), (crack(rng, .01, 1400), 0, .4))


@drum(-9)
def kickHard(rng):
    return drive(mix((boom(260, 50, .36, .026, 3.6), 0, 1), (crack(rng, .014, 1600), 0, .8), (skin(rng, .1, 300, 3000, .03), 0, .5)), 2.6)


@drum(-11)
def snareTight(rng):
    return drive(mix((boom(285, 185, .16, .02, 1.5), 0, .9), (skin(rng, .24, 900, 11000, .13), 0, 1.5), (crack(rng, .008, 3000), 0, .7)), 1.8)


@drum(-10, True)
def snareBig(rng):
    x = drive(mix((boom(240, 155, .24, .03, 1.6), 0, 1), (skin(rng, .3, 500, 10000, .18), 0, 1.7), (crack(rng, .01, 2000), 0, .8)), 2)
    # Reverberación cortada de golpe, el sello de los ochenta llevado a un tráiler actual.
    y = place(x, 'sala', .8, .25)
    y[:, n_of(.34):] *= np.exp(-np.arange(y.shape[1] - n_of(.34)) / 900)
    return y[:, :n_of(.5)]


@drum(-12)
def snareTrap(rng):
    return drive(mix((boom(420, 230, .09, .012, 1.4), 0, .7), (skin(rng, .2, 1800, 13000, .09), 0, 1.7), (skin(rng, .05, 600, 4000, .02), 0, .8)), 2)


@drum(-13, True)
def clap(rng):
    x = mix(*[(skin(rng, .03, 900, 7500, .010), at, .8) for at in (0, .011, .023)], (skin(rng, .24, 900, 8000, .13), .034, 1.1))
    return place(x, 'cuarto', .5, .15)


@drum(-24)
def hatTight(rng):
    return band(skin(rng, .06, 6500, 17000, .028) + sum(pulse(f, .06, .5) for f in (3170, 4210, 5430, 6890)) * perc(.06, .02) * .05, 6000)


@drum(-22, True)
def hatOpen(rng):
    n = lambda: band(skin(rng, .42, 6000, 16000, .30) + sum(pulse(f, .42, .5) for f in (3170, 4210, 5430, 6890)) * perc(.42, .2) * .05, 5500)
    return np.stack([n(), n()])


@drum(-24)
def shaker(rng):
    return band(noise(rng, .11), 4500, 12000) * swell(.11, .04, .06)


@drum(-21, True)
def ride(rng):
    x = modal(rng, 1.0, [(f, g, .8) for f, g in ((3020, .3), (4333, .3), (5210, .25), (6977, .25), (8650, .2), (10900, .14))]) * .3 + skin(rng, 1.0, 5000, 14000, .5) * .4
    return widen(x, 7)


@drum(-14, True)
def crash(rng):
    d = 2.6
    n = lambda: skin(rng, d, 2500, 16000, 1.7) + modal(rng, d, [(rng.uniform(2200, 9500), .05, 1.6) for _ in range(26)])
    return np.stack([n(), n()])


@drum(-10, True)
def taiko(rng):
    x = drive(mix((boom(118, 58, .8, .05, 1.8), 0, 1.2), (skin(rng, .12, 200, 2600, .05), 0, 1), (crack(rng, .008, 1500), 0, .3)), 1.6)
    return place(x, 'sala', .5, .5)


@drum(-12, True)
def tom(rng):
    return place(drive(mix((boom(190, 92, .42, .045, 1.6), 0, 1.1), (skin(rng, .06, 500, 4500, .02), 0, .8)), 1.5), 'cuarto', .4, .2)


@drum(-17, True)
def metal(rng):
    x = modal(rng, .6, plate(rng, 380, 12, .4, 1, .84), crack(rng, .012, 1500))
    return place(drive(x, 1.8), 'metal', .4, .3)


@drum(-20)
def rim(rng):
    return modal(rng, .07, [(1720, .6, .04), (2590, .4, .03), (420, .4, .02)], crack(rng, .004, 2500))


@drum(-8, True)
def impact(rng):
    x = mix((boom(120, 26, 2.2, .07, 2.6), 0, 1.6), (skin(rng, .9, 80, 3000, .4), 0, 1.5), (crack(rng, .02, 1400), 0, .7), (modal(rng, 2, plate(rng, 110, 12, 1.4, 1, .8)), 0, .2))
    return place(drive(x, 2.2), 'sala', .4, .8)


@drum(-15, True)
def riser(rng):
    d = 2.2
    x = np.stack([sweep(noise(rng, d), curve([(0, 350), (d, 9500)], d), 'bp', 2) for _ in range(2)])
    x = x + supersaw(rng, 110, d, 7, .02) * .12 * np.linspace(0, 1, n_of(d)) + sine(curve([(0, 180), (d, 1450)], d)) * .10
    return x * (times(d) / d) ** 2.2


def render(job):
    kind, name, note = job
    rng = np.random.default_rng(sum(ord(c) * (k + 5) for k, c in enumerate(name)) * 17 + note)
    if kind == 'tone':
        x, level = TONES[name][0](rng, note), TONES[name][2]
    else:
        x, level = DRUMS[name][0](rng), DRUMS[name][1]
    env = np.abs(x if x.ndim == 1 else x.max(axis=0))
    last = np.nonzero(env > env.max() * 1e-3)[0][-1] + 1
    x = x[..., :last].copy()
    k = min(n_of(.012), last)
    x[..., -k:] = x[..., -k:] * np.linspace(1, 0, k)
    x = band(x, 24) if x.ndim == 1 else np.stack([band(c, 24) for c in x])
    return job, limit(x * 10 ** ((level - loud(x)) / 20))


if __name__ == '__main__':
    jobs = [('tone', n, m) for n, t in TONES.items() for m in t[1]] + [('drum', n, 0) for n in DRUMS]
    with ProcessPoolExecutor() as pool:
        done = dict(pool.map(render, jobs, chunksize=2))
    out, total = {'instruments': {}, 'drums': {}}, 0
    for name, (fn, notes, level, quality) in TONES.items():
        path = f'musica-{name.strip("_").lower()}.mp3'
        index = sheet(path, [(str(m), done[('tone', name, m)], False) for m in notes], quality)
        out['instruments'][name.strip('_')] = {'src': 'assets/audio/' + path, 'notes': {m: span for m, span in index.items()}}
        size = (HERE / path).stat().st_size // 1024
        total += size
        print(f'{name:12s} {len(notes)} notas {size} KB', end=' | ')
    index = sheet('musica-bateria.mp3', [(n, done[('drum', n, 0)], False) for n in DRUMS], 3)
    out['drums'] = {'src': 'assets/audio/musica-bateria.mp3', 'hits': index}
    print('\nbatería', len(DRUMS), 'piezas', (HERE / 'musica-bateria.mp3').stat().st_size // 1024, 'KB; tonos', total, 'KB')
    save_atlas(music=out)
