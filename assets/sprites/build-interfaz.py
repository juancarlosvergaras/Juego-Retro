"""Marcos, placas y botones de las interfaces, en la misma paleta y con el mismo óxido que los escenarios.

    python assets/sprites/build-interfaz.py     (también incrusta la letra de assets/fonts en pixel-ui.css)

  interfaz-marco.webp     60 × 60, corte 16: marco de hierro con remaches y cantoneras
  interfaz-placa.webp     28 × 28, corte 8: chapa fina para los indicadores de la partida
  interfaz-boton-*.webp   30 × 30, corte 9: normal, encima, oro (principal), oro-encima, hundido y peligro
  interfaz-chapa.webp     96 × 96: fondo de chapa oscura que se repite, con juntas y arañazos
  interfaz-tablon.webp    96 × 48: tablones que se repiten
"""
import base64
import re
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from modelo_pixel import noise, grain  # noqa: E402

HERE = Path(__file__).parent
INK = np.array((14, 12, 18.))


def texture(w, h, base, seed, rust=.4, rough=.3):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    c = np.array(base, float) * (1 - rough / 2 + rough * grain(xx / 5, yy / 4, seed))[..., None]
    streak = np.clip((noise(xx / 2.4, yy / 9, seed + 2) * .7 + noise(xx / 7, yy / 6, seed + 3) * .5 - (1.02 - .4 * rust)) * 6, 0, 1) * (rust > 0)
    c = c * (1 - streak[..., None]) + np.array((128, 66, 38)) * (.7 + .5 * noise(xx / 2, yy / 2, seed))[..., None] * streak[..., None]
    scratch = noise(xx / 1.1 + yy / 2, yy / 5, seed + 9) > .93
    return np.where(scratch[..., None], c * 1.3, c)


def bevel(a, x0, y0, x1, y1, light=1.45, dark=.5, wide=1):
    for k in range(wide):
        a[y0 + k, x0 + k:x1 - k] *= light
        a[y0 + k:y1 - k, x0 + k] *= light * .92
        a[y1 - 1 - k, x0 + k:x1 - k] *= dark
        a[y0 + k:y1 - k, x1 - 1 - k] *= dark * 1.1


def rivet(a, x, y, tone=(196, 184, 160)):
    a[y - 1:y + 3, x - 1:x + 3] = INK
    a[y:y + 2, x:x + 2] = np.array(tone) * .8
    a[y, x] = np.array(tone) * 1.2


def save(name, a, alpha=None):
    im = np.zeros((*a.shape[:2], 4), 'uint8')
    im[..., :3] = a.clip(0, 255)
    im[..., 3] = 255 if alpha is None else alpha
    Image.fromarray(im).save(HERE / ('interfaz-' + name + '.webp'), lossless=True, method=5)


def frame():
    n = 60
    a = texture(n, n, (112, 108, 100), 4, .75)
    a[0] = a[-1] = INK
    a[:, 0] = a[:, -1] = INK
    bevel(a, 1, 1, n - 1, n - 1, wide=2)
    a[11:n - 11, 11:n - 11] = INK
    a[10, 10:n - 10] = a[10:n - 10, 10] = a[n - 11, 10:n - 10] = a[10:n - 10, n - 11] = INK
    a[9, 9:n - 9] *= .55
    a[9:n - 9, 9] *= .6
    a[n - 10, 9:n - 9] *= 1.5
    a[9:n - 9, n - 10] *= 1.4
    # Cantoneras de latón envejecido.
    for sx in (0, 1):
        for sy in (0, 1):
            b = np.zeros((16, 16), bool)
            yy, xx = np.mgrid[0:16, 0:16]
            b[(xx + yy < 21) & (xx > 0) & (yy > 0)] = True
            t = texture(16, 16, (178, 136, 66), 7 + sx * 2 + sy, .5)
            t[1, 1:15] *= 1.4
            t[1:15, 1] *= 1.3
            edge = b & ~np.roll(np.roll(b, -1, 0), -1, 1)
            t[edge] = INK
            view = a[-16:, -16:] if sx and sy else a[-16:, :16] if sy else a[:16, -16:] if sx else a[:16, :16]
            tt, bb = t[:, ::-1] if sx else t, b[:, ::-1] if sx else b
            tt, bb = tt[::-1] if sy else tt, bb[::-1] if sy else bb
            view[bb] = tt[bb]
    for x in (5, n - 7):
        for y in (5, n - 7):
            rivet(a, x, y)
    alpha = np.full((n, n), 255)
    alpha[11:n - 11, 11:n - 11] = 0
    for x, y in ((0, 0), (n - 1, 0), (0, n - 1), (n - 1, n - 1)):
        alpha[y, x] = 0
    save('marco', a, alpha)


def plate():
    n = 28
    a = texture(n, n, (34, 35, 36), 11, .15, .22)
    alpha = np.full((n, n), 226)
    a[8:n - 8, 8:n - 8] = (33, 34, 34)
    a[:8, 8:n - 8] = a[:8, 8:n - 8].mean(1, keepdims=True)
    a[n - 8:, 8:n - 8] = a[n - 8:, 8:n - 8].mean(1, keepdims=True)
    a[8:n - 8, :8] = a[8:n - 8, :8].mean(0, keepdims=True)
    a[8:n - 8, n - 8:] = a[8:n - 8, n - 8:].mean(0, keepdims=True)
    rim = texture(n, n, (128, 120, 102), 5, .0, .1)
    m = np.zeros((n, n), bool)
    m[1:n - 1, 1:n - 1] = True
    m[3:n - 3, 3:n - 3] = False
    a[m] = rim[m]
    a[1, 1:n - 1] *= 1.35
    a[n - 2, 1:n - 1] *= .6
    a[0] = a[-1] = a[3, 3:n - 3] = INK
    a[:, 0] = a[:, -1] = a[3:n - 3, 3] = INK
    alpha[~m & (np.arange(n)[None] < 4)] = 255
    alpha[m] = 255
    alpha[0] = alpha[-1] = 255
    alpha[:, 0] = alpha[:, -1] = 255
    for x in (1, n - 5):
        for y in (1, n - 5):
            a[y:y + 4, x:x + 4] = texture(4, 4, (190, 146, 74), x + y, .3)
            a[y + 1:y + 3, x + 1:x + 3] = INK
            a[y + 1, x + 1] = (236, 206, 140)
    for x, y in ((0, 0), (n - 1, 0), (0, n - 1), (n - 1, n - 1)):
        alpha[y, x] = 0
    save('placa', a, alpha)


def button(name, tone, seed, down=False, rust=.4):
    n = 30
    a = texture(n, n, tone, seed, rust, .26)
    # El centro se estira con el botón: liso, para que no queden manchas alargadas.
    a[9:n - 9, :] = np.where((np.arange(n)[None, :, None] > 8) & (np.arange(n)[None, :, None] < n - 9), np.array(tone, float), a[9:n - 9, :])
    a[:9, 9:n - 9] = a[:9, 9:n - 9].mean(1, keepdims=True)
    a[n - 9:, 9:n - 9] = a[n - 9:, 9:n - 9].mean(1, keepdims=True)
    a[9:n - 9, :9] = a[9:n - 9, :9].mean(0, keepdims=True)
    a[9:n - 9, n - 9:] = a[9:n - 9, n - 9:].mean(0, keepdims=True)
    a[0] = a[-1] = a[:, 0] = INK
    a[:, -1] = INK
    if down:
        bevel(a, 1, 1, n - 1, n - 1, .5, 1.25, 2)
    else:
        bevel(a, 1, 1, n - 1, n - 1, 1.5, .52, 2)
        a[n - 4:n - 1, 1:n - 1] *= .7
    for x in (4, n - 6):
        for y in (4, n - 8 if not down else n - 6):
            a[y:y + 2, x:x + 2] = INK
            a[y, x] = np.array(tone) * 1.7
    alpha = np.full((n, n), 255)
    for x, y in ((0, 0), (n - 1, 0), (0, n - 1), (n - 1, n - 1)):
        alpha[y, x] = 0
    save('boton-' + name, a, alpha)


def tiles():
    n = 96
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    # Ruido que encaja al repetirse: se funde consigo mismo en los bordes.
    def loop(f):
        u, v = xx / n, yy / n
        return (f(xx, yy) * (1 - u) + f(xx - n, yy) * u) * (1 - v) + (f(xx, yy - n) * (1 - u) + f(xx - n, yy - n) * u) * v
    g = loop(lambda x, y: grain(x / 9 + 40, y / 7 + 40, 3))
    s = loop(lambda x, y: noise(x / 2 + 90, y / 22 + 90, 8))
    a = np.array((42, 41, 43.)) * (.78 + .5 * g)[..., None]
    a = a * (1 - .4 * np.clip((s - .62) * 4, 0, 1))[..., None] + np.array((92, 52, 36)) * (.4 * np.clip((s - .62) * 4, 0, 1))[..., None]
    for k in (0, 48):
        a[k] *= .45
        a[k + 1] *= 1.35
        off = 0 if k == 0 else 48
        a[k:k + 48, off] *= .45
        a[k:k + 48, (off + 1) % n] *= 1.3
        for x in (off + 5, (off + 42) % n + 48 * 0, (off + 90) % n):
            for y in (k + 5, k + 41):
                a[y:y + 2, x % n:(x % n) + 2] = (20, 18, 22)
                a[y, x % n] = (96, 92, 88)
    save('chapa', a)
    h = 48
    yy, xx = np.mgrid[0:h, 0:n].astype(float)
    row = np.floor(yy / 12)
    base = np.array((112, 78, 52.)) * (.78 + .3 * noise(row * 3.3, row * 1.7, 5))[..., None]
    u = xx / n
    fibre = noise(xx / 13 + row * 7, yy * 1.2, 6) * (1 - u) + noise((xx - n) / 13 + row * 7, yy * 1.2, 6) * u
    w = base * (.76 + .44 * fibre)[..., None]
    w[np.mod(yy, 12) < 1] *= .42
    w[(np.mod(yy, 12) >= 1) & (np.mod(yy, 12) < 2)] *= 1.22
    for r in range(4):
        x = (r * 37 + 11) % n
        w[r * 12 + 1:r * 12 + 12, x] *= .5
        for d in (4, -5):
            w[r * 12 + 5:r * 12 + 7, (x + d) % n] = (38, 28, 24)
    save('tablon', w)


def cork():
    n = 128
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    u, v = xx / n, yy / n
    f = lambda sx, sy, k: sum(noise((xx - a * n) / sx + 60, (yy - b * n) / sy + 60, k) * (u if a else 1 - u) * (v if b else 1 - v) for a in (0, 1) for b in (0, 1))
    c = np.array((176, 126, 78.)) * (.62 + .36 * f(9, 8, 3) + .4 * f(2.4, 2.1, 5))[..., None]
    c = np.where((f(1.5, 1.5, 9) > .7)[..., None], c * .66, c)
    c = np.where((f(1.7, 1.3, 12) > .72)[..., None], c * 1.28, c)
    save('corcho', c)


def embed():
    css = HERE.parent.parent / 'pixel-ui.css'
    s = css.read_text(encoding='utf-8')
    for weight, name in ((400, 'cap-dollar'), (700, 'cap-dollar-bold')):
        data = base64.b64encode((HERE.parent / 'fonts' / (name + '.woff2')).read_bytes()).decode()
        s = re.sub(r"(font-weight:%d;src:url\()[^)]*(\))" % weight, lambda m: m.group(1) + 'data:font/woff2;base64,' + data + m.group(2), s)
    css.write_text(s, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    frame()
    plate()
    button('normal', (92, 96, 78), 3)
    button('encima', (124, 128, 98), 3)
    button('oro', (206, 146, 58), 6, rust=.3)
    button('oro-encima', (236, 178, 82), 6, rust=.2)
    button('hundido', (74, 66, 48), 8, True)
    button('peligro', (150, 56, 44), 5, rust=.3)
    tiles()
    cork()
    embed()
