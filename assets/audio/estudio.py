"""Mesa de sonido del juego: osciladores, filtros, resonadores, espacios y mezcla con numpy.

La usan build-efectos.py, build-ambientes.py y build-instrumentos.py. Todo se calcula a 44,1 kHz
con una semilla fija por sonido, así que volver a ejecutar los guiones da el mismo resultado.
"""
import os
import subprocess
from pathlib import Path

# Un hilo por proceso: el reparto lo hacen los guiones con un grupo de procesos.
os.environ.setdefault('OMP_NUM_THREADS', '1')
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')

import imageio_ffmpeg
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 44100
HERE = Path(__file__).parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
TAU = 2 * np.pi


def n_of(seconds):
    return max(1, int(round(seconds * SR)))


def times(seconds):
    return np.arange(n_of(seconds)) / SR


def load(name):
    raw = subprocess.run([FFMPEG, '-v', 'error', '-i', str(HERE / name), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(float)
    return x / np.abs(x).max()


# ── Fuentes ──
def noise(rng, seconds, color=0.0):
    """Ruido blanco (0), rosa (1) o marrón (2)."""
    n = n_of(seconds)
    if not color:
        return rng.standard_normal(n) * .33
    spec = np.fft.rfft(rng.standard_normal(n + 4096))
    f = np.fft.rfftfreq(n + 4096, 1 / SR)
    spec *= 1 / np.maximum(f, 18) ** (color / 2)
    x = np.fft.irfft(spec)[:n]
    return x / (np.std(x) + 1e-9) * .33


def curve(points, seconds, kind='exp'):
    """Curva por puntos (tiempo, valor): exponencial para frecuencias, lineal para niveles."""
    t = times(seconds)
    x = [p[0] for p in points]
    y = np.array([p[1] for p in points], float)
    return np.exp(np.interp(t, x, np.log(np.maximum(y, 1e-6)))) if kind == 'exp' else np.interp(t, x, y)


def phase(freq, seconds=None, start=0.0):
    f = np.full(n_of(seconds), float(freq)) if np.isscalar(freq) else freq
    return start + np.cumsum(f) / SR


def sine(freq, seconds=None, start=0.0):
    return np.sin(TAU * phase(freq, seconds, start))


def _blep(p, dt):
    out = np.zeros_like(p)
    a = p < dt
    u = p[a] / dt[a]
    out[a] = u + u - u * u - 1
    b = p > 1 - dt
    u = (p[b] - 1) / dt[b]
    out[b] = u * u + u + u + 1
    return out


def saw(freq, seconds=None, start=0.0):
    f = np.full(n_of(seconds), float(freq)) if np.isscalar(freq) else freq
    p, dt = (start + np.cumsum(f) / SR) % 1, np.maximum(f / SR, 1e-6)
    return 2 * p - 1 - _blep(p, dt)


def pulse(freq, seconds=None, width=.5, start=0.0):
    f = np.full(n_of(seconds), float(freq)) if np.isscalar(freq) else freq
    p, dt = (start + np.cumsum(f) / SR) % 1, np.maximum(f / SR, 1e-6)
    q = (p + 1 - width) % 1
    return np.where(p < width, 1., -1.) + _blep(p, dt) - _blep(q, dt)


def supersaw(rng, freq, seconds, voices=7, spread=.012, width=.9):
    """Sierras desafinadas repartidas en estéreo."""
    out = np.zeros((2, n_of(seconds)))
    for i in range(voices):
        u = (i - (voices - 1) / 2) / max(1, (voices - 1) / 2)
        x = saw(freq * (1 + spread * u * (1 + .1 * rng.random())), seconds, rng.random())
        g = 1 if abs(u) < .01 else .72
        pan = u * width * (1 if i % 2 else -1)
        out += g * x * np.array([[np.cos((pan + 1) * np.pi / 4)], [np.sin((pan + 1) * np.pi / 4)]])
    return out / np.sqrt(voices)


# ── Envolventes ──
def perc(seconds, decay, attack=.0008, hold=0.0, power=1.0):
    t = times(seconds)
    e = np.where(t < attack, t / attack, np.exp(-np.maximum(0, t - attack - hold) / decay * 3) ** power)
    tail = min(n_of(.006), len(e))
    e[-tail:] *= np.linspace(1, 0, tail)
    return e


def swell(seconds, attack, release, curve_=1.5):
    t = times(seconds)
    return np.clip(t / attack, 0, 1) ** curve_ * np.clip((seconds - t) / release, 0, 1) ** curve_


# ── Filtros ──
def band(x, lo=None, hi=None, order=2):
    if lo and lo > 15:
        x = sosfilt(butter(order, lo, 'hp', fs=SR, output='sos'), x)
    if hi and hi < SR * .48:
        x = sosfilt(butter(order, hi, 'lp', fs=SR, output='sos'), x)
    return x


def peak(x, freq, q=2.0, gain=6.0):
    """Realce o recorte de campana, en decibelios."""
    a, w = 10 ** (gain / 40), TAU * freq / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a, -2 * np.cos(w), 1 - al * a])
    c = np.array([1 + al / a, -2 * np.cos(w), 1 - al / a])
    return lfilter(b / c[0], c / c[0], x)


def reso(x, freq, q):
    w = TAU * freq / SR
    al = np.sin(w) / (2 * q)
    a = np.array([1 + al, -2 * np.cos(w), 1 - al])
    return lfilter(np.array([al, 0, -al]) / a[0], a / a[0], x)


def sweep(x, freq, kind='lp', q=1.0, steps=18):
    """Filtro móvil: banco de cortes fijos entre los que se funde según `freq` (una muestra por valor)."""
    lo, hi = max(25, freq.min()), min(SR * .45, max(freq.max(), freq.min() * 1.02))
    grid = np.geomspace(lo, hi, steps)
    pos = np.clip(np.interp(np.log(np.clip(freq, lo, hi)), np.log(grid), np.arange(steps)), 0, steps - 1)
    out = np.zeros_like(x)
    for i, f in enumerate(grid):
        w = np.clip(1 - np.abs(pos - i), 0, 1)
        if not w.any():
            continue
        if kind == 'bp':
            y = reso(x, f, q)
        elif kind == 'hp':
            y = band(x, f, None)
        else:
            y = band(x, None, f)
            if q > 1:
                y = y + reso(x, f, q) * min(1.6, (q - 1) * .35)
        out += y * w
    return out


# ── Carácter ──
def drive(x, amount=2.0, bias=0.0):
    """Saturación con sobremuestreo: aprieta y añade armónicos sin aliasing."""
    y = resample_poly(x, 2, 1, axis=-1)
    y = np.tanh(y * amount + bias) - np.tanh(bias)
    return resample_poly(y, 1, 2, axis=-1)[..., :x.shape[-1]] / np.tanh(max(.5, amount))


def modal(rng, seconds, modes, strike=None):
    """Banco de resonancias golpeadas: metal, vidrio, madera. modes = [(Hz, nivel, caída s)]."""
    t = times(seconds)
    out = np.zeros(len(t))
    for hz, level, decay in modes:
        out += level * np.exp(-t / decay * 3) * np.sin(TAU * hz * t + rng.random() * TAU)
    k = n_of(.0009)
    out[:k] *= np.linspace(0, 1, k)
    if strike is not None:
        m = min(len(strike), len(out))
        out[:m] += strike[:m]
    return out


def plate(rng, base, count=14, decay=.5, stretch=1.0, bright=.7):
    """Modos inarmónicos de una plancha o viga."""
    return [(base * (1 + i * .74 * stretch + .22 * i ** 1.35) * (1 + .03 * rng.standard_normal()), bright ** i * (.6 + .6 * rng.random()), decay / (1 + i * .3)) for i in range(count) if base * (1 + i * .74 * stretch + .22 * i ** 1.35) < 15000]


def voice(rng, pitch, formants, rough=.25, breath=.12, sub=0.0):
    """Garganta: tren de pulsos con temblor, subarmónico y aire, a través de formantes [(Hz, Q, nivel)]."""
    n = len(pitch)
    wobble = np.interp(np.arange(n), np.arange(0, n + 400, 400), rng.standard_normal(n // 400 + 2))
    f = pitch * (1 + rough * .10 * wobble)
    src = saw(f) + .5 * pulse(f, width=.32)
    if sub:
        src += sub * pulse(f / 2, width=.4) + sub * .6 * saw(f / 3)
    am = 1 + rough * np.sin(TAU * phase(np.interp(np.arange(n), [0, n], [26, 39]) * (1 + .2 * wobble)))
    src = src * am + breath * rng.standard_normal(n) * 1.4
    src = band(src, 40, 7500)
    out = sum(g * reso(src, hz, q) for hz, q, g in formants)
    return drive(out / (np.std(out) + 1e-9) * .35, 1.8)


# ── Espacio ──
_rooms = {}


def room(kind):
    if kind in _rooms:
        return _rooms[kind]
    size, damp, early, wet_lo = {
        'calle': (1.5, 3400, [(.045, .5), (.083, .34), (.128, .3), (.19, .2), (.27, .16)], 110),
        'campo': (2.1, 2100, [(.12, .3), (.24, .24), (.41, .18)], 90),
        'nave': (2.6, 3000, [(.021, .5), (.037, .4), (.061, .36), (.094, .3)], 90),
        'cuarto': (.45, 5200, [(.007, .6), (.013, .5), (.021, .4)], 160),
        'metal': (1.1, 6500, [(.009, .6), (.017, .55), (.026, .5), (.041, .4)], 200),
        'abismo': (3.4, 900, [(.05, .4), (.11, .3)], 40),
        'sala': (2.8, 6000, [(.017, .35), (.029, .3), (.043, .28), (.067, .24)], 180),
    }[kind]
    rng = np.random.default_rng(sum(map(ord, kind)))
    t = times(size)
    ir = np.zeros((2, len(t)))
    for ch in range(2):
        x = np.zeros(len(t))
        # Los agudos mueren antes que los graves, como en un sitio de verdad.
        for lo, hi, life in ((60, 400, 1.0), (400, 1600, .78), (1600, damp, .55), (damp, 12000, .22)):
            if hi > lo:
                x += band(rng.standard_normal(len(t)), lo, hi) * np.exp(-t / (size * life) * 6.2)
        x *= np.clip(t / .018, 0, 1) * .10
        for at, level in early:
            i = n_of(at * (1 + .07 * rng.standard_normal()))
            k = min(180, len(x) - i)
            x[i:i + k] += band(rng.standard_normal(180), 200, damp)[:k] * np.exp(-np.arange(k) / 40) * level * .5
        ir[ch] = band(x, wet_lo)
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    _rooms[kind] = ir
    return ir


def place(x, kind, wet=.25, tail=None):
    """Pone un sonido (mono o estéreo) dentro de un espacio; devuelve estéreo con su cola."""
    ir = room(kind)
    x = np.vstack([x, x]) if x.ndim == 1 else x
    y = np.stack([fftconvolve(x[c], ir[c]) for c in range(2)]) * wet
    n = x.shape[1] + (n_of(tail) if tail is not None else ir.shape[1])
    out = np.zeros((2, n))
    out[:, :x.shape[1]] += x
    m = min(n, y.shape[1])
    out[:, :m] += y[:, :m]
    k = min(n, n_of(.12))
    out[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    return out


# ── Mezcla ──
def mix(*parts):
    """Suma piezas (señal, instante, nivel[, panorama]) y devuelve mono, o estéreo si alguna lo es."""
    parts = [p if isinstance(p, tuple) else (p, 0, 1) for p in parts]
    stereo = any(p[0].ndim == 2 or len(p) > 3 for p in parts)
    n = max(n_of(p[1]) - 1 + p[0].shape[-1] for p in parts)
    out = np.zeros((2, n) if stereo else n)
    for p in parts:
        x, i = p[0] * p[2], n_of(p[1]) - 1
        if stereo:
            if x.ndim == 1:
                a = ((p[3] if len(p) > 3 else 0) + 1) * np.pi / 4
                x = np.stack([x * np.cos(a), x * np.sin(a)]) * np.sqrt(2)
            out[:, i:i + x.shape[1]] += x
        else:
            out[i:i + len(x)] += x
    return out


def limit(x, ceiling=.92, look=.0025, release=.07):
    """Limitador con anticipación: sube el nivel medio sin recortar los picos."""
    env = np.abs(x).max(axis=0) if x.ndim == 2 else np.abs(x)
    step = 32
    need = np.maximum(0, 20 * np.log10(np.maximum(env, 1e-9) / ceiling))
    blocks = np.pad(need, (0, -len(need) % step)).reshape(-1, step).max(axis=1)
    if not blocks.any():
        return x
    ahead, fall, held = max(1, int(look * SR / step)), 8.7 * step / (release * SR), 0.
    peak_ = maximum_filter1d(blocks, 2 * ahead + 1)
    for i, v in enumerate(peak_):  # sube al instante y suelta poco a poco
        held = max(v, held - max(held * .02, fall))
        peak_[i] = held
    g = 10 ** (-np.interp(np.arange(len(env)), np.arange(len(peak_)) * step + step / 2, uniform_filter1d(peak_, ahead + 1)) / 20)
    return x * np.minimum(g, ceiling / np.maximum(env, 1e-9))


def loud(x):
    """Nivel percibido aproximado: potencia tras un filtro de oído, en los 300 ms más fuertes."""
    y = band(peak(x if x.ndim == 1 else x.mean(axis=0), 2600, .8, 4), 90)
    k = min(len(y), n_of(.3))
    s = np.concatenate([[0], np.cumsum(y ** 2)])
    p = (s[k:] - s[:-k]).max() / n_of(.3)
    return 10 * np.log10(p + 1e-12)


def presence(x):
    """Armónicos del grave para que el golpe se note también en altavoces pequeños."""
    low = band(x, None, 115)
    share = (low ** 2).sum() / ((x ** 2).sum() + 1e-12)
    if share < .4:
        return x
    k = min(1, (share - .4) / .5)
    push = np.abs(low).max() + 1e-9
    over = band(drive(low / push, 5, .35), 150, 900) * push
    return x - low * .5 * k + over * .9 * k + band(x, 180) * .9 * k


def master(x, level=-14.0, squeeze=1.0):
    """Lleva el sonido al nivel pedido; lo que no cabe se redondea con el limitador."""
    x = x - (x.mean() if x.ndim == 1 else x.mean(axis=1, keepdims=True))
    x = presence(band(x, 24))
    x = x / (np.abs(x).max() + 1e-9)
    if squeeze > 1:
        x = drive(x, squeeze)
    for _ in range(3):
        x = limit(x * 10 ** ((level - loud(x)) / 20))
    return x


def seamless(x, seconds, fade=.6):
    """Bucle sin costura: funde la cola sobrante con el principio."""
    n, k = n_of(seconds), n_of(fade)
    head, extra = x[..., :n].copy(), x[..., n:n + k]
    k = extra.shape[-1]
    u = np.linspace(0, 1, k)
    head[..., :k] = head[..., :k] * np.sin(u * np.pi / 2) + extra * np.cos(u * np.pi / 2)
    return head


# ── Hojas de sonido ──
LEAD = .25  # silencio inicial con una señal de ajuste en 0,1 s


def sheet(path, clips, quality=4, gap=.09, pad_loops=True):
    """Pega los sonidos en una sola pista mp3. Devuelve {nombre: [inicio, duración]}.

    La señal de ajuste permite al juego medir el retardo que cada navegador añade al descodificar.
    """
    parts, index, at = [np.zeros((2, n_of(LEAD)))], {}, n_of(LEAD)
    parts[0][:, n_of(.1):n_of(.1) + 24] = np.hanning(24) * .9
    for name, x, loop in clips:
        x = np.vstack([x, x]) if x.ndim == 1 else x
        if loop:  # el códec necesita ver la continuación a ambos lados del bucle
            k = n_of(.08)
            body = np.hstack([x[:, -k:], x, x[:, :k]])
            index[name] = [round((at + k) / SR, 5), round(x.shape[1] / SR, 5)]
        else:
            body = x
            index[name] = [round(at / SR, 5), round(x.shape[1] / SR, 5)]
        body = np.hstack([body, np.zeros((2, n_of(gap)))])
        parts.append(body)
        at += body.shape[1]
    y = np.clip(np.hstack(parts), -1, 1).T.astype('<f4')
    subprocess.run([FFMPEG, '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-q:a', str(quality), '-map_metadata', '-1', str(HERE / path)], input=y.tobytes(), check=True)
    return index


def save_atlas(**sections):
    """Actualiza audio-atlas.js, el índice que lee sound-bank.js."""
    import json
    path, head, tail = HERE.parent.parent / 'audio-atlas.js', '/* Generado por assets/audio/build-*.py: instante y duración de cada sonido en su hoja. */\n(function(root){const api=', ";if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeAudioAtlas=api;})(typeof window!=='undefined'?window:globalThis);\n"
    atlas = json.loads(path.read_text(encoding='utf8')[len(head):-len(tail)]) if path.exists() else {'lead': .1}
    atlas.update(sections)
    path.write_text(head + json.dumps(atlas, separators=(',', ':'), sort_keys=True) + tail, encoding='utf8', newline='\n')


def picture(x, path, title=''):
    """Espectrograma en PNG para revisar un sonido con la vista."""
    from PIL import Image, ImageDraw
    from scipy.signal import stft
    y = x if x.ndim == 1 else x.mean(axis=0)
    y = np.pad(y, (512, max(512, 4096 - len(y))))
    _, _, z = stft(y, SR, nperseg=1024, noverlap=768)
    db = np.clip((20 * np.log10(np.abs(z) + 1e-6) + 90) / 80, 0, 1)
    bins = np.clip((np.geomspace(40, 18000, 120) / SR * 1024), 0, 511)
    pic = np.stack([np.interp(bins, np.arange(db.shape[0]), db[:, i]) for i in range(db.shape[1])], 1)[::-1]
    im = Image.fromarray((pic * 255).astype('uint8')).resize((200, 120))
    rgb = Image.merge('RGB', [im, im.point(lambda v: int(v ** 1.6 / 255 ** .6)), im.point(lambda v: 90 - v // 4)])
    ImageDraw.Draw(rgb).text((3, 2), title, fill=(255, 255, 255))
    if path:
        rgb.save(path)
    return rgb
