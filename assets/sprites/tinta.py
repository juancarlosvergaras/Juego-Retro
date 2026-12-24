"""Pincel de pixel art: piezas dibujadas en dos dimensiones con el trazo del reparto.

Cada pieza es una silueta con contorno de tinta, luz desde arriba a la derecha y pocos tonos con los
bordes en escalera, igual que las hojas originales. No hay volúmenes: el sombreado sale de la distancia
al borde. Las medidas van en puntos de la celda final (un punto = 3 del lienzo) con el origen en el
centro de la pieza y la vertical hacia arriba.
"""
import math
import cv2
import numpy as np
from marioneta import K, N, X, Y, CX, BASE, TAU, over, move, smooth

SIZE = 270
MID = SIZE // 2
PY, PX = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
LIGHT = np.float32([.42, -.66, .62])
INK = np.float32([14, 11, 16])
_rng = np.random.default_rng(11)
GRAIN = cv2.resize(_rng.random((SIZE // 3, SIZE // 3)).astype(np.float32), (SIZE, SIZE), interpolation=cv2.INTER_NEAREST)
SOFT = cv2.resize(_rng.random((14, 14)).astype(np.float32), (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)


def curve(points, closed=True, steps=10):
    """Trazo suave que pasa por todos los puntos."""
    p = np.array(points, float)
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + j) % n] if closed else p[min(n - 1, max(0, i + j))] for j in (-1, 0, 1, 2))
        for t in np.arange(steps) / steps:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


def _pix(p):
    return np.round((np.array(p, float) * [K, -K] + MID) * 16).astype(np.int32)


def area(points, soft=True):
    m = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillPoly(m, [_pix(curve(points) if soft else points)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def oval(x, y, rx, ry, angle=0, power=2.):
    c, s = math.cos(angle), math.sin(angle)
    return [(x + rx * c * u - ry * s * v, y + rx * s * u + ry * c * v) for u, v in ((math.copysign(abs(math.cos(t)) ** (2 / power), math.cos(t)), math.copysign(abs(math.sin(t)) ** (2 / power), math.sin(t))) for t in np.linspace(0, TAU, 21)[:-1])]


def ramp_of(color, shine=0.):
    """Seis tonos: la sombra se enfría y la luz se calienta, como en las láminas."""
    c = np.float32(color)
    cool, warm = np.float32([.90, .92, 1.12]), np.float32([1.06, 1.02, .92])
    tones = [c * .30 * cool, c * .52 * cool, c * .76, c * 1.0, c * 1.22 * warm, c * (1.42 + shine) * warm + 30 * shine]
    return np.clip(np.array(tones), 0, 255)


class Piece:
    """Dibujo por capas: cada mancha tapa a las anteriores y puede llevar su propio contorno."""

    def __init__(self):
        self.a = np.zeros((SIZE, SIZE, 4), np.float32)

    def _put(self, m, rgb):
        m = m[..., None]
        self.a[..., :3] = rgb * m + self.a[..., :3] * (1 - m)
        self.a[..., 3:] = 255 * m + self.a[..., 3:] * (1 - m)

    def blob(self, points, color, round=6, ink=1.35, shine=0., rough=.10, soft=True, dark=0., clip=None, bias=0.):
        """Mancha con volumen pintado. `round`: anchura del borde que se oscurece; `ink`: contorno en puntos."""
        m = area(points, soft) if not isinstance(points, np.ndarray) or points.ndim == 2 and points.shape[1] == 2 else points
        if clip is not None:
            m = m * clip
        if ink:
            r = max(1, int(round_(ink * K)))
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
            self._put(cv2.dilate(m, k), INK)
        d = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5)
        t = np.clip(d / (round * K), 0, 1)
        h = cv2.GaussianBlur(np.sqrt(np.maximum(0, 1 - (1 - t) ** 2)) * round * K, (0, 0), 2.4)
        gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(h, cv2.CV_32F, 0, 1, scale=.125)
        n = np.sqrt(gx * gx + gy * gy + 1)
        l = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) / n + rough * (GRAIN - .5) + .16 * (SOFT - .5) - dark + bias
        l = cv2.resize(l[1::3, 1::3], (SIZE, SIZE), interpolation=cv2.INTER_NEAREST)
        i = np.digitize(l, [.02, .26, .50, .80, .965 if shine else .985])
        self._put(m, ramp_of(color, shine)[i])
        return self

    def flat(self, points, color, soft=True, alpha=1., clip=None):
        m = area(points, soft)
        self._put(m * alpha * (1 if clip is None else clip), np.float32(color))
        return self

    def line(self, points, color=INK, width=1., soft=True, alpha=1.):
        m = np.zeros((SIZE, SIZE), np.uint8)
        cv2.polylines(m, [_pix(curve(points, False) if soft else points)], False, 255, max(1, int(round_(width * K))), cv2.LINE_AA, 4)
        inside = self.a[..., 3] / 255
        self._put(m.astype(np.float32) / 255 * alpha * inside, np.float32(color))
        return self

    def glow(self, x, y, r, color):
        d = np.hypot(PX - MID - x * K, PY - MID + y * K) / (r * K)
        k = np.clip(1 - d, 0, 1)[..., None] * (self.a[..., 3:] / 255)
        self.a[..., :3] = np.clip(self.a[..., :3] + k * np.float32(color) * .8, 0, 255)
        return self

    def paste(self, image, x, y, k):
        """Coloca un recorte premultiplicado (de una lámina) con su centro en (x, y)."""
        h, w = image.shape[:2]
        m = np.float32([[k, 0, MID + x * K - w * k / 2], [0, k, MID - y * K - h * k / 2]])
        s = cv2.GaussianBlur(image, (0, 0), .3 / k) if k < 1 else image
        a = np.clip(cv2.warpAffine(s, m, (SIZE, SIZE), flags=cv2.INTER_CUBIC), 0, 255)
        self.a = a + self.a * (1 - a[..., 3:] / 255)
        return self


def round_(v):
    return math.floor(v + .5)


def place(piece, x, y, angle=0, sx=1, sy=1, pivot=(0, 0), shade=1.):
    """Pone una pieza en el lienzo: `pivot` (en puntos de la pieza) cae en (x, y), medidos desde los pies."""
    if piece is None:
        return None
    a = piece.a if isinstance(piece, Piece) else piece
    c, s = math.cos(angle), math.sin(angle)
    px, py = MID + pivot[0] * K, MID - pivot[1] * K
    m = np.float32([[c * sx, -s * sy, 0], [s * sx, c * sy, 0]])  # positivo: hacia la derecha, como `move`
    m[0, 2] = CX + x * K - m[0, 0] * px - m[0, 1] * py
    m[1, 2] = BASE - y * K - m[1, 0] * px - m[1, 1] * py
    out = cv2.warpAffine(a, m, (N, N), flags=cv2.INTER_LINEAR)
    if shade != 1:
        out[..., :3] *= shade
    return out
