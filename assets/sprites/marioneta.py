"""Marioneta de recortes: anima con muchos cuadros los dibujos del reparto sin volver a dibujarlos.

Cada personaje parte de sus propias viñetas de las hojas del juego. El cuerpo se corta en tronco y dos
piernas; las piernas giran por cadera, rodilla y tobillo sin perder su contorno, y el tronco respira,
se inclina o retrocede. Entre dos viñetas distintas se calcula el movimiento de cada punto y se reparte
en los cuadros intermedios, siempre con un solo dibujo a la vez (nunca dos superpuestos).

El lienzo mide 384×384 y se reduce a la celda de 128×128 con los pies en (64, 118).
"""
import math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
CELL, K = 128, 3
N, CX, BASE, TALL = CELL * K, 64 * K, 118 * K, 96 * K
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
_sheets = {}
smooth = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))
sm = lambda t: float(smooth(t))
lerp = lambda a, b, t: a + (b - a) * t


# ── Viñetas ──
def sheet(name):
    if name not in _sheets:
        _sheets[name] = np.array(Image.open(HERE / name).convert('RGBA'))
    return _sheets[name]


def cut(name, box, only=True):
    """Recorta una viñeta y deja solo la figura principal: fuera chispas y casquillos sueltos."""
    x, y, w, h = box
    a = np.zeros((h + 8, w + 8, 4), np.uint8)
    a[4:-4, 4:-4] = sheet(name)[y:y + h, x:x + w]
    if only:
        n, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((a[..., 3] > 70).astype(np.uint8), np.ones((3, 3))))
        big = 1 + int(np.argmax(st[1:, 4]))
        a[l != big] = 0
    return a


class Art:
    """Viñeta colocada en el lienzo, con la función que lleva sus coordenadas originales al lienzo."""

    def __init__(self, image, k, cx, foot=None, flip=False, base=BASE, x=CX):
        if flip:
            image = image[:, ::-1]
            cx = image.shape[1] - cx
        foot = image.shape[0] - 4 if foot is None else foot
        m = np.float32([[k, 0, x - cx * k], [0, k, base - foot * k]])
        p = image.astype(np.float32)
        p[..., :3] *= p[..., 3:] / 255
        small = k < 1
        if small:
            p = cv2.GaussianBlur(p, (0, 0), .32 / k)
        self.a = np.clip(cv2.warpAffine(p, m, (N, N), flags=cv2.INTER_CUBIC), 0, 255)
        self.m, self.k, self.flip, self.w = m, k, flip, image.shape[1]

    def __call__(self, x, y):
        x = self.w - (x + 4) if self.flip else x + 4
        return self.m[0, 0] * x + self.m[0, 2], self.m[1, 1] * (y + 4) + self.m[1, 2]


def warp(a, sx, sy):
    return cv2.remap(a, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)


def move(a, dx=0, dy=0, angle=0, pivot=(CX, BASE), sx=1, sy=1):
    """Gira (positivo: hacia delante, a la derecha), estira y desplaza alrededor de un punto."""
    c, s = math.cos(angle), math.sin(angle)
    u, v = X - pivot[0] - dx, Y - pivot[1] - dy
    return warp(a, pivot[0] + (c * u + s * v) / sx, pivot[1] + (-s * u + c * v) / sy)


def over(*layers):
    out = np.zeros((N, N, 4), np.float32)
    for l in layers:
        if l is not None:
            out = l + out * (1 - l[..., 3:] / 255)
    return out


def mask(polygons):
    im = Image.new('L', (N, N))
    for p in polygons:
        ImageDraw.Draw(im).polygon([tuple(q) for q in p], fill=255)
    return np.array(im) > 0


def cell(a):
    """Del lienzo a la celda: reduce por áreas, afila y deja el borde duro, como el resto del reparto."""
    s = cv2.resize(a, (CELL, CELL), interpolation=cv2.INTER_AREA)
    al = s[..., 3:]
    c = np.where(al > 1, s[..., :3] * 255 / np.maximum(al, 1), 0)
    soft = cv2.GaussianBlur(s, (0, 0), .9)
    blur = np.where(soft[..., 3:] > 1, soft[..., :3] * 255 / np.maximum(soft[..., 3:], 1), c)
    c = np.clip(c + .55 * (c - blur), 0, 255)
    hard = al[..., 0] > 118
    # Fuera motas sueltas y púas de un solo punto.
    hard &= cv2.filter2D(hard.astype(np.float32), -1, np.ones((3, 3), np.float32), borderType=cv2.BORDER_CONSTANT) > 3.5
    n, lab, st, _ = cv2.connectedComponentsWithStats(hard.astype(np.uint8), connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 14:
            hard[lab == i] = False
    # Contorno de tinta: el borde exterior nunca queda claro.
    edge = hard & (cv2.erode(hard.astype(np.uint8), np.uint8([[0, 1, 0], [1, 1, 1], [0, 1, 0]]), borderValue=1) == 0)
    lum = c @ np.float32([.3, .59, .11])
    c = np.where((edge & (lum > 60))[..., None], c * .42, c)
    return np.dstack([np.where(hard[..., None], c, 0), hard * 255]).round().astype(np.uint8)


# ── Piernas ──
def _bone(a, b, c, d):
    s, t = np.subtract(b, a), np.subtract(d, c)
    dl, sl = math.hypot(*t), math.hypot(*s)
    u = ((X - c[0]) * t[0] + (Y - c[1]) * t[1]) / (dl * dl)
    v = ((Y - c[1]) * t[0] - (X - c[0]) * t[1]) / dl
    return a[0] + u * s[0] - v * s[1] / sl, a[1] + u * s[1] + v * s[0] / sl


class Rig:
    """Tronco y dos piernas de una viñeta. `legs`: ((cadera, rodilla, tobillo, punta) trasera, delantera)."""

    def __init__(self, art, hip, seam, legs=None, keep=(), overlap=5, split=None):
        a = art.a
        self.hip, self.seam = art(0, hip)[1], art(seam, 0)[0]
        held = mask([[art(*q) for q in p] for p in keep])
        low = (Y >= self.hip) & ~held
        side = X >= self.seam if split is None else mask([[art(*q) for q in split]])
        self.torso = a * ((~low) | (Y <= self.hip + overlap))[..., None]
        self.parts = [a * (low & ~side)[..., None], a * (low & side)[..., None]]
        self.cuts = {}
        if legs:
            self.legs = [[art(*q) for q in l] for l in legs]
        else:
            self.legs = []
            for i, p in enumerate(self.parts):
                foot = p[BASE - 22:BASE - 5, :, 3].max(0) > 120
                xs = np.where(foot)[0]
                heel, toe = xs.min(), xs.max()
                an = (heel + min(16, .34 * (toe - heel)), BASE - 24)
                ky = (self.hip + BASE - 24) / 2
                ks = np.where(p[int(ky), :, 3] > 120)[0]
                hp = (self.seam + (-15 if i == 0 else 15), self.hip)
                self.legs.append([hp, (ks.mean() if len(ks) else (hp[0] + an[0]) / 2, ky), an, (an[0] + 30, an[1])])

    def leg(self, i, ankle, hip, roll=0, rest=0.):
        """Pierna i con el tobillo y la cadera donde se pide; `rest` conserva la rodilla del dibujo."""
        a, b, c, toe = [np.array(q, float) for q in self.legs[i]]
        end, root = np.array(ankle, float), np.array(hip, float)
        l1, l2 = math.dist(a, b), math.dist(b, c)
        d = end - root
        dist = max(1., math.hypot(*d))
        if dist > (l1 + l2) * 1.06:
            end = root + d / dist * (l1 + l2) * 1.06
            d = end - root
            dist = math.hypot(*d)
        along = np.clip((l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), 0, dist)
        bend = math.sqrt(max(0, l1 * l1 - along * along))
        knee = root + (along * d + bend * np.array([d[1], -d[0]])) / dist
        knee = knee * (1 - rest) + (b + (root - a + end - c) / 2) * rest
        base = math.atan2(toe[1] - c[1], toe[0] - c[0])
        tip = end + 30 * np.array([math.cos(roll), math.sin(roll)])
        src = c + 30 * np.array([math.cos(base), math.sin(base)])
        tx, ty = _bone(a, b, root, knee)
        hx, hy = _bone(b, c, knee, end)
        fx, fy = _bone(c, src, end, tip)
        return over(*[warp(q, x, y) for q, (x, y) in zip(self._pieces(i), ((tx, ty), (hx, hy), (fx, fy)))])

    def _pieces(self, i):
        """Muslo, caña y bota por separado, con las uniones redondas para que nunca se abra un hueco."""
        if i not in self.cuts:
            a, b, c, toe = [np.array(q, float) for q in self.legs[i]]
            p = self.parts[i]
            along = lambda o, d: ((X - o[0]) * d[0] + (Y - o[1]) * d[1]) / max(1, math.hypot(*d))
            u1, u2 = (b - a) / max(1, math.dist(a, b)), (c - b) / max(1, math.dist(b, c))
            row = np.where(p[int(np.clip(b[1], 0, N - 1)), :, 3] > 120)[0]
            r = min(32, max(16, .5 * (row.max() - row.min()))) if len(row) else 24
            cap = np.hypot(X - b[0], Y - b[1]) < r
            k = along(b, u1 + u2)
            sole = (toe - c) / max(1, math.dist(toe, c))
            f = along(c, np.array([-sole[1], sole[0]]) * (1 if sole[0] * u2[1] - sole[1] * u2[0] > 0 else -1)) + 8
            self.cuts[i] = [p * (((k < 3) | cap) & (f < 0))[..., None], p * (((k > -3) | cap) & (f < 9))[..., None], p * (f > -3)[..., None]]
        return self.cuts[i]

    def pose(self, feet=None, dx=0, dy=0, lean=0, rest=0., upper=None, breathe=0, far=1):
        """Cuerpo entero. `feet`: (x, y, giro) de cada tobillo; la cadera se mueve (dx, dy)."""
        feet = feet or [(*self.legs[i][2], self.toe(i)) for i in (0, 1)]
        drawn = []
        for i in (far, 1 - far):
            x, y, *r = feet[i]
            h = self.legs[i][0]
            drawn.append(self.leg(i, (x, y), (h[0] + dx, h[1] + dy), r[0] if r else 0, rest))
        t = self.torso if upper is None else upper
        if breathe:
            t = warp(t, X, Y + breathe * np.clip((self.hip - Y) / 110, 0, 1))
        return over(*drawn, move(t, dx, dy, lean, (self.seam, self.hip)))

    def toe(self, i):
        c, t = self.legs[i][2:4]
        return math.atan2(t[1] - c[1], t[0] - c[0])

    def crouch(self, k, lean=.25, back=8, **o):
        """Dobla las rodillas con los pies clavados: k de 0 (en pie) a 1 (agachado)."""
        b, f = self.legs[0][2], self.legs[1][2]
        feet = [(b[0] - 22 * k, b[1] - 9 * k, .5 * k), (f[0] + 8 * k, f[1], 0)]
        return self.pose(feet, dx=-back * k, dy=44 * k, lean=lean * k, rest=max(0, 1 - 4 * k), **o)

    def gait(self, t, span=84, lift=22, support=.5, lean=0., bob=6, upper=None, sway=.02, wide=14, low=0):
        """Paso continuo: el pie apoyado retrocede a velocidad constante y el otro pasa por el aire."""
        feet = []
        for i in (0, 1):
            p = (t + .5 * i) % 1
            if p < support:
                r, h, roll = span * (.5 - p / support), 0, 0
            else:
                q = (p - support) / (1 - support)
                v = (1 - support) / support
                r = span * (-.5 + (1 + v) * sm(q) - v * q)
                h = math.sin(math.pi * q) ** 1.5
                roll = .75 * math.sin(math.pi * min(1, q * 1.5)) - .38 * max(0, math.sin(math.pi * (q * 1.6 - .6)))
            feet.append((self.seam + (-wide if i == 0 else wide) - 10 + r, BASE - 24 - lift * h - (8 if h and roll > .3 else 0), roll))
        w = math.sin(2 * TAU * t)
        fly = support < .5
        dy = low + (-bob * abs(math.sin(TAU * t + (0 if fly else 0))) if not fly else -bob * .5 * (1 + math.cos(2 * TAU * (t - support / 2 - .25))))
        return self.pose(feet, dx=2 * math.sin(TAU * t), dy=dy, lean=lean + sway * w, upper=upper)


TAU = math.tau


# ── Entre dos viñetas ──
def _moments(a):
    m = cv2.moments(a[..., 3])
    return m['m10'] / m['m00'], m['m01'] / m['m00']


def flow(a, b):
    """Movimiento de cada punto de `a` hasta `b`: primero el del cuerpo entero y después el detalle."""
    ca, cb = _moments(a), _moments(b)
    s = np.array(cb) - np.array(ca)
    moved = move(a, s[0], s[1])
    g = lambda q: np.clip(q[..., :3].mean(2) * .72 + q[..., 3] * .28, 0, 255).astype(np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    f = dis.calc(cv2.GaussianBlur(g(moved), (0, 0), 3), cv2.GaussianBlur(g(b), (0, 0), 3), None)
    f = cv2.GaussianBlur(np.clip(f, -80, 80), (0, 0), 9)
    return f + np.float32(s)


def between(a, b, n, ease=True, ends=(True, False), f=None, swap=.5):
    """n cuadros de `a` hacia `b` (sin incluir `b` salvo que se pida)."""
    f = flow(a, b) if f is None else f
    out = []
    for i in range(n):
        u = (i + (0 if ends[0] else 1)) / (n - (1 if ends[1] else 0) + (0 if ends[0] else 0) or 1)
        u = sm(u) if ease else u
        if u < swap:
            out.append(warp(a, X - f[..., 0] * u, Y - f[..., 1] * u))
        else:
            out.append(warp(b, X + f[..., 0] * (1 - u), Y + f[..., 1] * (1 - u)))
    return out


def paletted(page, colors=128):
    q = np.array(page)
    flat = page.convert('RGB').quantize(colors, method=Image.Quantize.MEDIANCUT, kmeans=2, dither=Image.Dither.NONE).convert('RGB')
    q[..., :3] = np.where(q[..., 3:] > 0, np.array(flat), 0)
    return Image.fromarray(q)


def sheet_out(frames, name, cols=16):
    page = Image.new('RGBA', (cols * CELL, -(-len(frames) // cols) * CELL))
    for i, a in enumerate(frames):
        page.paste(Image.fromarray(a), (i % cols * CELL, i // cols * CELL))
    # Una paleta por hoja, sin tramado: es pixel art y así pesa la mitad.
    page = paletted(page)
    page.save(HERE / name, 'WEBP', lossless=True, quality=90, method=5)
    return page.size
