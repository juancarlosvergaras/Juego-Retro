"""Música y efectos de «La Velada», el nivel secreto de la misión 2 (velada.html). Todo original.

    python assets/audio/build-velada.py [duelo1] [duelo2] [club] [pueblo] [caza] [final] [efectos]

Los duelos se graban en tres pistas que arrancan a la vez: la base, la voz del DJ y la guitarra de Cap. La partitura
de las dos melodías se escribe además en velada-partitura.js: las flechas salen de las mismas notas que suenan.
"""
import importlib.util
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

from estudio import *

spec = importlib.util.spec_from_file_location('instrumentos', HERE / 'build-instrumentos.py')
I = importlib.util.module_from_spec(spec)
spec.loader.exec_module(I)
ROOT = HERE.parent.parent
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(name):
    n = NAMES[name[0]] + (1 if '#' in name else -1 if 'b' in name[1:] else 0)
    return 12 * (int(name[-1]) + 1) + n


def riff(text):
    """«E5:2 G5:2 .:4» → [(paso, pasos que dura, nota)] en semicorcheas."""
    out, at = [], 0
    for word in text.replace('|', ' ').split():
        name, size = word.split(':')
        if name != '.':
            out.append((at, int(size), midi(name)))
        at += int(size)
    return out, at


# ── Las dos canciones ──
# Cada frase dura dos compases: la canta el DJ y la contesta Cap. Al final tocan los dos.
SONGS = {
    'duelo1': dict(bpm=140, chords='E C E C G D G D A C A C E D E D E C E C E C G D', phrases=[
        'E5:2 E5:2 G5:2 A5:2 B5:4 A5:2 G5:2 | E5:2 G5:2 A5:4 G5:2 E5:2 D5:4',
        'D5:2 G5:2 B5:2 D6:2 B5:4 A5:2 B5:2 | A5:3 F#5:3 D5:2 F#5:2 A5:2 B5:4',
        'A5:2 C6:2 A5:2 E5:2 A5:2 C6:2 B5:4 | G5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:4',
        'B5:1 B5:1 .:2 B5:1 B5:1 .:2 G5:2 A5:2 B5:4 | F#5:2 A5:2 D6:4 C6:2 B5:2 A5:4',
        'E5:1 G5:1 A5:1 B5:1 E6:4 D6:2 B5:2 D6:2 B5:2 | C6:2 B5:2 G5:2 E5:2 G5:2 A5:2 B5:4'],
        duel=[], final='E6:4 D6:2 B5:2 D6:4 B5:2 A5:2 | G5:2 A5:2 B5:2 E5:2 G5:4 E5:4 | D6:4 B5:2 G5:2 B5:4 D6:4 | E6:2 D6:2 B5:2 A5:2 G5:2 F#5:2 E5:4'),
    'duelo2': dict(bpm=180, chords='D Bb D Bb F C F C D A D A G A G A D F D F D Bb G A D Bb G A D Bb F A', phrases=[
        'D5:2 F5:2 A5:2 D6:2 C6:2 A5:2 F5:2 A5:2 | Bb5:2 A5:2 F5:2 D5:2 F5:4 E5:4',
        'F5:1 F5:1 A5:2 C6:2 A5:2 F6:4 E6:2 C6:2 | G5:2 C6:2 E6:2 C6:2 D6:2 C6:2 G5:4',
        'D6:1 C6:1 A5:1 F5:1 D6:1 C6:1 A5:1 F5:1 G5:2 A5:2 Bb5:4 | A5:1 Bb5:1 A5:1 G5:1 F5:2 D5:2 C#5:2 E5:2 A5:4',
        'G5:2 .:1 G5:1 Bb5:2 D6:2 .:2 D6:2 C6:2 Bb5:2 | A5:2 .:1 A5:1 C#6:2 E6:2 .:2 E6:2 D6:2 C#6:2',
        'D6:2 D6:1 D6:1 C6:2 A5:2 F5:1 G5:1 A5:1 C6:1 D6:4 | F6:2 E6:2 D6:2 C6:2 A5:1 C6:1 A5:1 G5:1 F5:4'],
        duel=['D5:1 F5:1 A5:1 D6:1 A5:1 F5:1 A5:1 D6:1 F6:4 E6:4', 'Bb5:1 D6:1 F6:1 D6:1 Bb5:1 D6:1 F6:1 D6:1 E6:4 D6:4',
              'G5:1 Bb5:1 D6:1 G6:1 D6:1 Bb5:1 D6:1 G6:1 F6:2 E6:2 D6:4', 'A5:1 C#6:1 E6:1 A5:1 C#6:1 E6:1 A5:1 C#6:1 E6:2 F6:2 E6:4'],
        final='D6:4 C6:2 A5:2 F5:2 A5:2 D6:4 | Bb5:4 D6:2 F6:2 E6:2 D6:2 C6:4 | F6:2 E6:2 D6:2 C6:2 A5:2 C6:2 D6:4 | E6:2 C#6:2 A5:2 C#6:2 D6:8'),
}
MINOR = {'E': 1, 'D': 1, 'A': 1, 'G': 1}


def lanes(notes):
    """Flecha de cada nota: sigue la melodía. Sube → a la derecha; se repite la nota → se repite la flecha."""
    tones = sorted({n for _, _, n in notes})
    out, last, held = [], None, None
    for _, _, n in notes:
        lane = min(3, int(tones.index(n) * 4 / len(tones)))
        if last is not None and n != last and lane == held:
            lane = min(3, held + 1) if n > last else max(0, held - 1)
            if lane == held:
                lane = held - 1 if held else 1
        out.append(lane)
        last, held = n, lane
    return out


def score(song):
    """Todas las notas de la canción, en semicorcheas: quién, cuándo, cuánto, qué flecha y qué tono."""
    s, notes, at = SONGS[song], [], 0

    def add(text, who, shift=0):
        r, size = riff(text)
        for (step, long, tone_), lane in zip(r, lanes(r)):
            notes.append(dict(who=who, step=at + step, long=long, lane=lane, midi=tone_ + shift))
        return size
    for p in s['phrases']:
        for who in ('dj', 'cap'):
            at += add(p, who)
    for d in s['duel']:
        for who in ('dj', 'cap'):
            at += add(d, who)
    size = add(s['final'], 'dj', -5 if False else 0)
    add(s['final'], 'cap')
    return notes, at + size


# ── Voces nuevas ──
VOWELS = {'a': [(760, 7, 1), (1180, 8, .8), (2600, 9, .3)], 'e': [(480, 7, 1), (1850, 9, .75), (2500, 9, .35)],
          'o': [(470, 7, 1), (830, 8, .8), (2400, 9, .18)], 'i': [(310, 7, 1), (2150, 10, .7), (2900, 9, .4)], 'u': [(340, 7, 1), (700, 8, .7), (2200, 9, .12)]}


def zombie(rng, m, seconds, vowel):
    """Garganta del DJ: canta afinado, con vocal clara, y por debajo un gruñido una octava más grave."""
    f = I.hz(m - 24)
    n = n_of(seconds)
    t = np.arange(n) / SR
    scoop = 1 - .09 * np.exp(-t / .028)
    vib = 1 + .012 * np.sin(TAU * 5.8 * t) * np.clip((t - .16) / .12, 0, 1)
    pitch = f * 2 * scoop * vib
    x = voice(rng, pitch, VOWELS[vowel], .08, .05, .32)
    x = x + .4 * band(drive(saw(pitch / 2) * .6, 3), 90, 1500)
    env = np.clip(t / .012, 0, 1) * np.clip((seconds - t) / .05, 0, 1)
    x = drive(peak(band(x, 110, 6800), 1500, 1, 4) * 1.5, 1.7) * env
    return place(I.widen(x, 9), 'cuarto', .16, .18)


def lead(rng, m, seconds):
    """Guitarra de Cap: púa, sustain con vibrato y un doblaje por quintas en las notas largas."""
    f, n = I.hz(m), n_of(seconds + .12)
    t = np.arange(n) / SR
    bend = 1 - .055 * np.exp(-t / .022)
    vib = 1 + .010 * np.sin(TAU * 6.1 * t) * np.clip((t - .18) / .15, 0, 1)
    body = band(saw(f * bend * vib) + pulse(f * bend * vib * 1.001, width=.42) * .6, 220, 5200)
    pick = I.string(rng, f, len(t) / SR, .35, .14, .997)[:n]
    x = body * .5 + np.pad(pick, (0, max(0, n - len(pick))))[:n]
    if seconds > .3:
        x += band(saw(f * 1.4983 * bend * vib), 260, 4200) * .16
    x = I.amp(x, 5.2) * np.clip(t / .004, 0, 1) * np.clip((seconds + .12 - t) / .12, 0, 1)
    return place(I.widen(peak(x, 1900, 1, 3), 13), 'sala', .15, .22)


class Tape:
    """Cinta estéreo donde se van colocando las tomas; las repetidas se graban una vez."""

    def __init__(self, seconds, seed=1):
        self.x = np.zeros((2, n_of(seconds)))
        self.takes = {}
        self.rng = np.random.default_rng(seed)

    def put(self, key, make, at, gain=1.0, pan=0.0, cut=None):
        if key not in self.takes:
            y = make()
            y = np.vstack([y, y]) if y.ndim == 1 else y
            self.takes[key] = y / (np.abs(y).max() + 1e-9)
        y = self.takes[key]
        if cut:
            k = min(y.shape[1], n_of(cut))
            y = y[:, :k].copy()
            f = min(k, n_of(.02))
            y[:, -f:] *= np.linspace(1, 0, f)
        i = int(round(at * SR))
        if i < 0 or i >= self.x.shape[1]:
            return
        k = min(y.shape[1], self.x.shape[1] - i)
        lr = np.array([[np.cos((pan + 1) * np.pi / 4)], [np.sin((pan + 1) * np.pi / 4)]]) * np.sqrt(2)
        self.x[:, i:i + k] += y[:, :k] * gain * lr


KIT = dict(kick='kickHard', kickd='kickTight', snare='snareBig', snap='snareTight')


def cymbal(rng, seconds, lo, decay):
    x = band(noise(rng, seconds), lo) * perc(seconds, decay, .0008)
    ring = modal(rng, seconds, plate(rng, 420, 22, seconds * .7, 1.3, .93)) * .16
    return I.widen(band(x + ring, 900), 7)


def tom(rng, f):
    return drive(mix((I.boom(f * 1.9, f, .34, .05, 1.6), 0, 1), (I.skin(rng, .12, 300, 4200, .05), 0, .5)), 1.6)


def drums(t, at, step, bars, style, fills=(), crashes=()):
    """Batería: `style(bar)` da los golpes de cada compás de 16 pasos."""
    r = t.rng
    def hit(key, make, s, g, pan=0):
        t.put(key, make, at + s * step + (.0 if key.startswith('kick') else r.uniform(-.0025, .0025)), g * r.uniform(.94, 1.04), pan)
    for b in range(bars):
        o = b * 16
        if b in crashes:
            hit('crash', lambda: cymbal(r, 1.9, 2600, 1.5), o, .42, .25)
        if b in fills:
            for s in range(0, 8, 4):
                hit('kick', lambda: I.kickHard(r), o + s, .95)
            hit('snare', lambda: I.snareBig(r), o + 4, .8)
            for k, s in enumerate((8, 9, 10, 11, 12, 13, 14, 15)):
                f = (190, 190, 150, 150, 118, 118, 92, 92)[k]
                hit('tom%d' % f, lambda f=f: tom(r, f), o + s, .75, (-.4, -.4, -.1, -.1, .2, .2, .45, .45)[k])
            continue
        for name, line in style(b).items():
            for s, ch in enumerate(line):
                if ch == '.':
                    continue
                g = {'X': 1, 'x': .72, 'o': .45}[ch]
                if name == 'kick':
                    hit('kick', lambda: I.kickHard(r), o + s, .98 * g)
                elif name == 'snare':
                    hit('snare', lambda: I.snareBig(r), o + s, .84 * g)
                elif name == 'ghost':
                    hit('ghost', lambda: I.snareTight(r), o + s, .3 * g)
                elif name == 'hat':
                    hit('hat', lambda: cymbal(r, .09, 6500, .05), o + s, .2 * g, .3)
                elif name == 'open':
                    hit('open', lambda: cymbal(r, .34, 5200, .26), o + s, .26 * g, .3)
                elif name == 'ride':
                    hit('ride', lambda: cymbal(r, .5, 4200, .4), o + s, .2 * g, -.35)
                elif name == 'clap':
                    hit('clap', lambda: clap(r), o + s, .5 * g)


def clap(rng):
    return I.widen(drive(mix(*[(band(noise(rng, .16), 900, 6500) * perc(.16, .06 if k == 3 else .012), .011 * k, 1) for k in range(4)]), 1.6), 9)


def bassline(t, at, step, roots, pattern):
    for b, root in enumerate(roots):
        base = 28 + (NAMES[root[0]] + (-1 if 'b' in root else 0) - 4) % 12
        for s, ch in enumerate(pattern(b)):
            if ch == '.':
                continue
            m = base + {'x': 0, 'X': 0, 'o': 12, '5': 7, '7': 10}[ch]
            t.put('b%d' % m, lambda m=m: I.slapBass(t.rng, m) if m >= 28 else I.synthBass(t.rng, m), at + (b * 16 + s) * step, .62 if ch != 'X' else .78, 0, step * 3.4)


def guitars(t, at, step, roots, pattern, gain=.34):
    """Dos guitarras de acompañamiento, una a cada lado: quintas abiertas y apagadas."""
    for b, root in enumerate(roots):
        base = 40 + (NAMES[root[0]] + (-1 if 'b' in root else 0) - 4) % 12
        for s, ch in enumerate(pattern(b)):
            if ch == '.':
                continue
            for side in (-1, 1):
                if ch in 'XH':
                    long = 7.6 if ch == 'H' else 3.4
                    t.put('p%d%d' % (base, side), lambda: I.power(t.rng, base), at + (b * 16 + s) * step + side * .004, gain, side * .82, long * step)
                else:
                    t.put('c%d%d' % (base, side), lambda: I.chug(t.rng, base), at + (b * 16 + s) * step + side * .003, gain * .9, side * .82)


def arps(t, at, step, roots, first, last, gain=.11):
    for b in range(first, last):
        root = roots[b]
        base = 64 + (NAMES[root[0]] + (-1 if 'b' in root else 0) - 4) % 12
        third = 3 if root in MINOR else 4
        for s in range(16):
            m = base + [0, 7, 12, 7, 12 + third, 12, 7, third][s % 8]
            t.put('q%d' % m, lambda m=m: I.sequencer(t.rng, m), at + (b * 16 + s) * step, gain, .5 * (-1 if s % 2 else 1))


def pads(t, at, step, roots, first, last, gain=.12):
    for b in range(first, last):
        root = roots[b]
        base = 52 + (NAMES[root[0]] + (-1 if 'b' in root else 0) - 4) % 12
        third = 3 if root in MINOR else 4
        for k, i in enumerate((0, third, 7, 12)):
            t.put('s%d' % (base + i), lambda i=i: I.supersaw_(t.rng, base + i), at + b * 16 * step, gain, (-.5, .5, -.2, .2)[k], 15.5 * step)


# Antes de la música hay cuatro golpes de cuenta: el compás 0 empieza en LEAD segundos.
def lead_in(bpm):
    return 4 * 60 / bpm + .25


def duel(song):
    s = SONGS[song]
    step = 60 / s['bpm'] / 4
    roots = s['chords'].split()
    notes, steps = score(song)
    bars = steps // 16
    assert bars == len(roots), (song, bars, len(roots))
    at, total = lead_in(s['bpm']), lead_in(s['bpm']) + steps * step + 2.6
    base, dj, cap = Tape(total, 3), Tape(total, 5), Tape(total, 7)
    r = base.rng
    # Cuenta de baquetas.
    for k in range(4):
        base.put('stick', lambda: I.widen(modal(r, .09, [(1900, 1, .05), (3100, .7, .03), (5200, .4, .02)], I.crack(r)), 5), .25 + k * 60 / s['bpm'], .55)
    if song == 'duelo1':
        style = lambda b: {'kick': 'X...X...X...X.x.' if b % 4 != 2 else 'X...X..xX...X...', 'snare': '....X.......X...', 'hat': 'x.o.x.o.x.o.x.o.' if b < 16 else 'xoxoxoxoxoxoxoxo', 'open': '..x...x...x...x.', 'clap': '....x.......x...' if b >= 8 else '................'}
        drums(base, at, step, bars, style, fills=(7, 15, 19), crashes=(0, 4, 8, 12, 16, 20))
        bassline(base, at, step, roots, lambda b: 'X.x.o.x.X.x.o.5.' if b % 2 == 0 else 'X.x.o.x.X.x.5.7.')
        guitars(base, at, step, roots, lambda b: 'X..x..x.X..x..x.' if b < 8 else 'xxXxxxXxxxXxX.X.' if b < 20 else 'H.......H.......')
        arps(base, at, step, roots, 8, 24)
        pads(base, at, step, roots, 16, 24)
    else:
        style = lambda b: {'kick': 'X.x...x.X.x...x.' if b % 2 == 0 else 'X.x...x.X.xxx.x.', 'snare': '....X.......X...', 'ghost': '..o....o.o....o.', 'hat': 'x.x.x.x.x.x.x.x.', 'ride': '................' if b < 20 else 'x...x...x...x...', 'open': '..............x.'}
        blast = lambda b: {'kick': 'XxxxXxxxXxxxXxxx', 'snare': '....X.......X..x', 'ride': 'x.x.x.x.x.x.x.x.', 'open': '..x...x...x...x.'}
        drums(base, at, step, bars, lambda b: blast(b) if 20 <= b < 28 or b >= 28 else style(b), fills=(7, 15, 19, 27), crashes=(0, 4, 8, 12, 16, 20, 22, 24, 26, 28, 30))
        bassline(base, at, step, roots, lambda b: 'X.xxX.xxX.xxX.5.' if b % 2 == 0 else 'X.xxX.xxX.xxo.7.')
        guitars(base, at, step, roots, lambda b: 'XxxXxxXxXxxXxxXx' if b < 12 else 'X.xxX.xxX.xxX.X.' if b < 20 else 'XxxxXxxxXxxxXxxx' if b < 28 else 'H.......H.......', .32)
        arps(base, at, step, roots, 0, 32, .08)
        pads(base, at, step, roots, 12, 20, .1)
        pads(base, at, step, roots, 28, 32, .12)
    # Golpe final con todo.
    end = at + steps * step
    for side in (-1, 1):
        base.put('end%d' % side, lambda: I.power(r, 40 if song == 'duelo1' else 38), end, .5, side * .8)
    base.put('kick', lambda: I.kickHard(r), end, 1)
    base.put('crash', lambda: cymbal(r, 1.9, 2600, 1.5), end, .6)
    vowels = 'aoeaieou'
    for k, n in enumerate(notes):
        when, long = at + n['step'] * step, max(.09, n['long'] * step - .015)
        if n['who'] == 'dj':
            dj.put('z%d%d%s' % (n['midi'], n['long'], vowels[k % 8]), lambda: zombie(dj.rng, n['midi'], long, vowels[k % 8]), when, .8, -.12)
        else:
            cap.put('g%d%d' % (n['midi'], n['long']), lambda: lead(cap.rng, n['midi'], long), when, .8, .12)
    name = song
    save(name + '-base', master(base.x, -13.2, 1.25), 160)
    save(name + '-dj', limit(dj.x * .82), 112)
    save(name + '-cap', limit(cap.x * .8), 112)
    return name, bars, round(total, 1)


def save(name, x, kbps=128):
    x = np.vstack([x, x]) if x.ndim == 1 else x
    out = HERE / ('velada-%s.mp3' % name)
    subprocess.run([FFMPEG, '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, str(out)], input=x.T.astype('<f4').tobytes(), check=True)
    return out


def wrap(x, seconds):
    """Bucle exacto: lo que suena después del final se suma al principio."""
    n = n_of(seconds)
    out = x[:, :n].copy()
    tail = x[:, n:2 * n]
    out[:, :tail.shape[1]] += tail
    return out


def club():
    """Lo que pincha el DJ: bombo a negras, guitarras cortadas y un gancho que se queda."""
    bpm, step = 128, 60 / 128 / 4
    roots = 'E G A C E G A D E G A C E G B B'.split()
    t = Tape(16 * 16 * step + 3, 11)
    drums(t, 0, step, 16, lambda b: {'kick': 'X...X...X...X...', 'clap': '....X.......X...', 'open': '..X...X...X...X.', 'hat': 'xoxoxoxoxoxoxoxo', 'ghost': '.......o......o.'}, fills=(15,), crashes=(0, 8))
    bassline(t, 0, step, roots, lambda b: '..x.o.x...x.o.xx')
    guitars(t, 0, step, roots, lambda b: '..x...X...x..xX.' if b < 8 else 'X..x..X...X.x.X.', .3)
    pads(t, 0, step, roots, 0, 16, .08)
    arps(t, 0, step, roots, 4, 16, .1)
    hook = 'E5:3 G5:3 A5:2 B5:4 A5:4 | G5:3 A5:3 G5:2 D5:4 .:4 | A5:3 C6:3 A5:2 E6:4 D6:4 | C6:2 B5:2 A5:2 G5:2 A5:4 .:4'
    for start in (4, 8, 12):
        for s, long, m in riff(hook)[0]:
            t.put('g%d%d' % (m, long), lambda: lead(t.rng, m, long * step), (start * 16 + s) * step, .42, .1)
    return save('club', master(wrap(t.x, 16 * 16 * step), -14.5, 1.15), 144)


def town():
    """Noche en el pueblo: vals de caja de música, pizzicato y una sierra que canta a lo lejos."""
    beat = 60 / 126
    t = Tape(24 * 3 * beat + 5, 13)
    r = t.rng
    chords = [(40, 0), (45, 0), (47, 1), (40, 0), (48, 1), (45, 0), (47, 1), (47, 1)] * 3
    tune = 'E5 G5 B5 | C6 B5 A5 | F#5 A5 B5 | G5 - - | E5 G5 C6 | E6 D6 C6 | B5 D#6 F#6 | B5 - -'
    for b, (root, major) in enumerate(chords):
        o = b * 3 * beat
        t.put('b%d' % root, lambda: I.slapBass(r, root), o, .3, 0, beat * 1.6)
        for k in (1, 2):
            for i in ((12, 19, 24) if False else (12 + (4 if major else 3), 19, 24)):
                t.put('p%d' % (root + i), lambda: I.pluck(r, root + i), o + k * beat, .16, (i - 18) / 20)
        if b % 4 == 3:
            t.put('h', lambda: cymbal(r, .3, 5200, .2), o + 2 * beat, .06, .5)
    for turn, (gain, octave) in enumerate(((.34, 0), (.3, 0), (.34, 12))):
        for k, w in enumerate(tune.replace('|', ' ').split()):
            if w != '-':
                m = midi(w) + (octave if octave and k % 3 else 0)
                t.put('l%d' % m, lambda: I.bell(r, min(96, m)), (turn * 24 + k) * beat, gain, .25 * (-1) ** k)
    # Sierra musical: seno con portamento largo.
    line = [(24, 76), (27, 79), (30, 78), (33, 76), (36, 84), (39, 81), (42, 83), (45, 83), (48, 76), (51, 79), (54, 83), (57, 79), (60, 84), (63, 88), (66, 87), (69, 83)]
    sec = 24 * 3 * beat
    f = I.hz(np.interp(np.arange(n_of(sec)) / SR / beat, [x for a, m in line for x in (a + .35, a + 2.8)], [m for a, m in line for _ in (0, 1)]))
    tt = np.arange(len(f)) / SR
    saw_ = np.sin(TAU * np.cumsum(f * (1 + .011 * np.sin(TAU * 5.4 * tt))) / SR) * np.clip((tt / beat - 24) / 1.5, 0, 1) * np.clip((sec - tt) / 1.2, 0, 1)
    saw_ = place(saw_ * .1, 'sala', .6, .5)[:, :t.x.shape[1]]
    t.x[:, :saw_.shape[1]] += saw_
    return save('pueblo', master(wrap(t.x, sec), -19), 128)


def chase():
    """La emboscada y la huida: quintas en re, bombo doble y una caída que se deshace."""
    bpm, step = 168, 60 / 168 / 4
    roots = 'D D Bb C D D Bb A D Bb C A D Bb C A'.split()
    t = Tape(16 * 16 * step + 3, 17)
    drums(t, 0, step, 16, lambda b: {'kick': 'X.xxX.x.X.xxX.x.', 'snare': '....X.......X...', 'hat': 'x.x.x.x.x.x.x.x.'} if b >= 4 else {'kick': 'X.......X.......', 'hat': 'o.o.o.o.o.o.o.o.'}, fills=(3, 7, 11, 15), crashes=(0, 4, 8, 12))
    bassline(t, 0, step, roots, lambda b: 'X.x.X.x.X.x.X.x.')
    guitars(t, 0, step, roots, lambda b: 'H...............' if b < 4 else 'XxxxXxxxXxXxXxxx', .36)
    pads(t, 0, step, roots, 0, 16, .1)
    return save('caza', master(t.x, -14, 1.2), 128)


def finale():
    """El pueblo entero lleva a Cap en hombros."""
    bpm, step = 150, 60 / 150 / 4
    roots = 'G D E C G D C D G D E C C D G G'.split()
    t = Tape(16 * 16 * step + 3, 19)
    drums(t, 0, step, 16, lambda b: {'kick': 'X...X.x.X...X.x.', 'snare': '....X.......X...', 'clap': '....X.......X...', 'open': '..x...x...x...x.'}, fills=(7, 14), crashes=(0, 4, 8, 12, 15))
    bassline(t, 0, step, roots, lambda b: 'X.x.o.x.X.x.o.5.')
    guitars(t, 0, step, roots, lambda b: 'X..X..X.X..X..X.', .32)
    pads(t, 0, step, roots, 0, 16, .13)
    tune = 'D5:2 G5:2 B5:4 A5:2 G5:2 A5:4 | F#5:2 A5:2 D6:4 C6:2 B5:2 A5:4 | G5:2 B5:2 E6:4 D6:2 B5:2 G5:4 | E5:2 G5:2 C6:4 B5:2 A5:2 G5:4'
    for start in (0, 8):
        for s, long, m in riff(tune)[0]:
            t.put('g%d%d' % (m, long), lambda: lead(t.rng, m, long * step), (start * 16 + s) * step, .5)
    for s, long, m in riff('B5:4 D6:4 G6:6 D6:2 | A5:4 D6:4 F#6:8 | G5:4 C6:4 E6:6 D6:2 | F#6:4 E6:4 D6:8')[0]:
        t.put('g%d%d' % (m, long), lambda: lead(t.rng, m, long * step), (4 * 16 + s) * step, .5)
    return save('final', master(t.x, -14, 1.2), 144)


def effects():
    """Sueltos que no estaban en el banco del juego: portal, caída, público, disco rayado y notas falladas."""
    r = np.random.default_rng(23)
    d = 2.6
    sweep_ = curve([(0, 90), (1.1, 900), (2.6, 240)], d)
    x = sweep(noise(r, d) * 1.2, sweep_ * 3, 'bp', 3) + .5 * sine(sweep_) * (1 + .5 * np.sin(TAU * phase(9, d))) + .3 * saw(sweep_ * 1.5) * .4
    save('portal', master(place(I.widen(x * swell(d, .5, 1.1), 15), 'nave', .4), -15))
    d = 7.5
    x = sweep(noise(r, d, .6), curve([(0, 300), (2, 900), (6, 1900), (7.5, 2600)], d), 'bp', 1.6) * curve([(0, 0), (1, .5), (6.9, 1), (7.5, 0)], d, 'lin')
    x = x + .25 * sine(curve([(0, 420), (7.5, 95)], d)) * curve([(0, 0), (2, .3), (7, .8), (7.5, 0)], d, 'lin')
    save('caida', master(I.widen(x * (1 + .3 * np.sin(TAU * phase(3.1, d))), 19), -17))

    def crowd(d, mood):
        out = np.zeros((2, n_of(d)))
        for k in range(34):
            p = r.uniform(120, 330) * (1 if mood > 0 else .72)
            long = r.uniform(.5, d - .2)
            at = r.uniform(0, max(.01, d - long))
            shape = curve([(0, p * .85), (long * .35, p * (1.5 if mood > 0 else .95)), (long, p * (.95 if mood > 0 else .6))], long)
            v = voice(r, shape, VOWELS['aoeia'[k % 5] if mood > 0 else 'uo'[k % 2]], .3, .3, .3) * swell(long, .12, .3, 1)
            a, i = r.random() * np.pi / 2, n_of(at)
            m = min(len(v), out.shape[1] - i)
            out[:, i:i + m] += np.outer([np.cos(a), np.sin(a)], v[:m]) * r.uniform(.3, 1)
        out += np.stack([band(noise(r, d), 700, 6500) * swell(d, .2, 1) * (.7 if mood > 0 else .2) for _ in range(2)])
        return place(out, 'nave', .35)
    save('publico', master(crowd(3.2, 1), -16))
    save('abucheo', master(crowd(2.4, -1), -18))
    d = 1.0
    f = curve([(0, 600), (.12, 2600), (.2, 500), (.32, 3000), (.42, 300), (1, 60)], d)
    x = sweep(noise(r, d) + saw(f * .5) * .5, f, 'bp', 3) * curve([(0, 0), (.02, 1), (.4, .9), (.55, .2), (1, 0)], d, 'lin')
    save('rayado', master(I.widen(x, 7), -15))
    for k, m in enumerate((47, 44, 50)):
        x = I.amp((I.string(r, I.hz(m) * 1.03, .22, .7, .1, .9) + I.string(r, I.hz(m) * 1.41, .22, .7, .1, .9)) * perc(.22, .12, .001), 6)
        save('fallo%d' % (k + 1), master(I.widen(x, 5), -19))
    d = 1.6
    beat = lambda: I.boom(90, 42, .32, .05, 1.5)
    save('latido', master(mix((beat(), 0, 1), (beat(), .22, .7), (np.zeros(n_of(d)), 0, 1)), -20))
    x = place(sum(modal(r, 1.4, [(hz_, .8 ** i, .9 / (1 + i * .4))]) for i, hz_ in enumerate((988, 1319, 1661, 1976))), 'sala', .4)
    save('brillo', master(x, -19))
    return 'efectos'


def sheet():
    """Partitura para el juego."""
    data = {}
    for song, s in SONGS.items():
        notes, steps = score(song)
        data[song] = dict(bpm=s['bpm'], lead=round(lead_in(s['bpm']), 5), steps=steps, notes=[[0 if n['who'] == 'dj' else 1, n['step'], n['long'], n['lane'], n['midi']] for n in notes])
    text = "/* Generado por assets/audio/build-velada.py: [quién (0 DJ, 1 Cap), paso, pasos, flecha (0 ← 1 ↓ 2 ↑ 3 →), tono MIDI]. Un paso es una semicorchea. */\n(function(root){'use strict';const api=" + json.dumps(data, separators=(',', ':')) + ";if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.VeladaPartitura=api;})(typeof window!=='undefined'?window:globalThis);\n"
    (ROOT / 'velada-partitura.js').write_text(text, encoding='utf-8', newline='\n')


def job(name):
    return name, str(dict(duelo1=lambda: duel('duelo1'), duelo2=lambda: duel('duelo2'), club=club, pueblo=town, caza=chase, final=finale, efectos=effects)[name]())


if __name__ == '__main__':
    sheet()
    names = sys.argv[1:] or ['duelo1', 'duelo2', 'club', 'pueblo', 'caza', 'final', 'efectos']
    with ProcessPoolExecutor(max_workers=6) as pool:
        for r in pool.map(job, names):
            print(*r, flush=True)
