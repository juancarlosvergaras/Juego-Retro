"""Modelador de pixel art: piezas en 3D con material pintado, luz de atardecer y contorno de tinta.

Sirve para vehículos y estructuras que deben convivir con los fondos ilustrados. Cada pieza
se describe con volúmenes sencillos y un material (una función que recibe puntos del objeto y
devuelve color). `Scene.finish` los convierte en píxeles: luz por bloques, contorno oscuro entre
piezas, canto iluminado y paleta corta.
Ejes: x hacia la proa (derecha), y hacia arriba, z hacia quien mira.
"""
import math
import numpy as np
from PIL import Image

SS = 3


def rgb(*c):
    return np.array(c, dtype=float)


def _hash(ix, iy, seed):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 144665) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


def noise(u, v, seed=0):
    """Ruido suave de 0 a 1 sobre una rejilla de una unidad."""
    iu, iv = np.floor(u), np.floor(v)
    fu, fv = u - iu, v - iv
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    a, b = _hash(iu, iv, seed), _hash(iu + 1, iv, seed)
    c, d = _hash(iu, iv + 1, seed), _hash(iu + 1, iv + 1, seed)
    return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv


def grain(u, v, seed=0):
    return .6 * noise(u, v, seed) + .3 * noise(u * 2.3, v * 2.3, seed + 7) + .1 * noise(u * 5, v * 5, seed + 13)


def blend(a, b, k):
    k = np.clip(k, 0, 1)[:, None]
    return a * (1 - k) + b * k


# ── Materiales ──
def paint(base, seams=24, rivets=True, rust=.5, seed=1, axis=0, top=None):
    """Chapa pintada: juntas, remaches, desconchones y óxido que escurre hacia abajo."""
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, axis], p[:, 1]
        c = base * (.9 + .2 * grain(u / 13, v / 9, seed))[:, None]
        if seams:
            at = np.mod(u, seams)
            c = np.where((at < .9)[:, None], c * .55, c)
            c = np.where(((at >= .9) & (at < 1.9))[:, None], c * 1.2, c)
            if rivets:
                c = np.where(((np.abs(at - 3.4) < .75) & (np.mod(v, 7) < 1.4))[:, None], c * 1.38, c)
        streak = noise(u / 2.2, v / 34, seed + 3) * .75 + noise(u / 6, v / 20, seed + 5) * .45
        c = blend(c, rgb(122, 62, 34) * (.75 + .5 * grain(u / 3, v / 3, seed))[:, None], (streak - (1.02 - .36 * rust)) * 7 * (rust > 0))
        chip = grain(u / 4.2, v / 3.4, seed + 21)
        c = blend(c, rgb(92, 70, 62) * np.ones((len(u), 1)), (chip - (.86 - .1 * rust)) * 16 * (rust > 0))
        return c
    return mat


def planks(base, width=5, axis=2, length=46, seed=2):
    base = np.array(base, float)

    def mat(p, n):
        w, l = p[:, axis], p[:, 0 if axis != 0 else 2]
        row = np.floor(w / width)
        shift = _hash(row, row * 0, seed) * length
        c = base * (.8 + .36 * _hash(row, np.floor((l + shift) / length), seed + 1))[:, None]
        c *= (.86 + .28 * noise(l / 9, w * 1.4, seed + 2))[:, None]
        c = np.where((np.mod(w, width) < .8)[:, None], c * .5, c)
        return np.where((np.mod(l + shift, length) < .9)[:, None], c * .55, c)
    return mat


def flat(base, seed=3, rough=.16):
    base = np.array(base, float)
    return lambda p, n: base * (1 - rough / 2 + rough * grain(p[:, 0] / 5 + p[:, 2] / 5, p[:, 1] / 5, seed))[:, None]


def glow(base):
    """Superficie con luz propia: no recibe sombra."""
    mat = flat(base, rough=0)
    mat.lit = True
    return mat


def stripes(a, b, width=9, slant=1, axis=0):
    a, b = np.array(a, float), np.array(b, float)

    def mat(p, n):
        k = np.mod(p[:, axis] + slant * p[:, 1], width * 2) < width
        return np.where(k[:, None], a, b) * (.85 + .25 * grain(p[:, axis] / 6, p[:, 1] / 5, 4))[:, None]
    return mat


def masonry(tone=(128, 118, 118), warm=(170, 134, 98), block=(24, 17), moss=0, seed=50):
    """Sillares a matajunta, con llaga oscura, canto iluminado y, si se pide, verdín en el pie."""
    tone, warm, (bw, bh) = np.array(tone, float), np.array(warm, float), block

    def mat(p, n):
        u = np.where(np.abs(n[:, 0]) > .7, p[:, 2], p[:, 0])
        row = np.floor(p[:, 1] / bh)
        shift = np.mod(row, 2) * bw / 2
        col = np.floor((u + shift) / bw)
        c = tone * (.76 + .38 * _hash(row, col, seed))[:, None] * (.84 + .3 * grain(u / 6, p[:, 1] / 5, seed + 1))[:, None]
        c = blend(c, warm * np.ones((len(u), 1)), (_hash(col + 9, row, seed) - .62) * 1.8)
        a, b = np.mod(p[:, 1], bh), np.mod(u + shift, bw)
        c = np.where(((a < 1.5) | (b < 1.4))[:, None], c * .5, c)
        c = np.where(((a >= bh - 1.6) & (b >= 1.4))[:, None], c * 1.25, c)
        if moss:
            m = grain(u / 8, p[:, 1] / 14, seed + 3) + np.clip((66 - p[:, 1]) / 90, -.5, .5)
            c = blend(c, rgb(74, 108, 62) * (.7 + .6 * noise(u / 2, p[:, 1] / 2, seed + 5))[:, None], (m - .72) * 6 * moss)
        return c
    return mat


def stone(base, vein=0, seed=60):
    """Hormigón o, con vetas, mármol."""
    base = np.array(base, float)

    def mat(p, n):
        u, v = p[:, 0] + p[:, 2] * .7, p[:, 1]
        c = base * (.82 + .34 * grain(u / 5, v / 5, seed))[:, None]
        pore = noise(u / 1.3, v / 1.3, seed + 2)
        c = np.where((pore > .9)[:, None], c * .72, c)
        line = np.abs(noise(u / 14 + noise(u / 5, v / 5, seed + 4), v / 11, seed + 3) - .5)
        return blend(c, base * 1.5 + 20, (.035 - line) * 30 * vein)
    return mat


def picture(image, corner, right, down, base=None):
    """Rótulo o cartel pegado a una pieza: `corner` es la esquina superior izquierda de la imagen y
    `right`/`down` son los vectores del objeto que ocupa cada píxel."""
    art = np.array(image.convert('RGBA')).astype(float)
    o, r, d = (np.array(v, float) for v in (corner, right, down))

    def mat(p, n):
        q = p - o
        x = np.clip(np.floor(q @ r / (r @ r)), 0, art.shape[1] - 1).astype(int)
        y = np.clip(np.floor(q @ d / (d @ d)), 0, art.shape[0] - 1).astype(int)
        c = art[y, x]
        under = base(p, n) if base else c[:, :3]
        return np.where((c[:, 3] > 127)[:, None], c[:, :3], under)
    return mat


class Scene:
    def __init__(self, width, height, origin, yaw=24, pitch=13, scale=1.0,
                 sun=(-.52, .62, .58), warm=(1.16, 1.0, .82), cool=(.36, .42, .56), rim=(1.0, .5, .3)):
        self.w, self.h, self.scale = width, height, scale
        self.ox, self.oy = origin
        a, b = math.radians(yaw), math.radians(pitch)
        # Filas: pantalla x, pantalla y (hacia arriba), cercanía.
        self.m = np.array([[math.cos(a), 0, -math.sin(a)],
                           [-math.sin(a) * math.sin(b), math.cos(b), -math.cos(a) * math.sin(b)],
                           [math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)]])
        H, W = height * SS, width * SS
        self.color = np.zeros((H, W, 3))
        self.depth = np.full((H, W), -1e9)
        self.part = np.zeros((H, W), int)
        self.up = np.zeros((H, W))
        self.sun = np.array(sun) / np.linalg.norm(sun)
        self.warm, self.cool, self.rim = map(np.array, (warm, cool, rim))
        self.count = 0

    def project(self, p):
        q = np.asarray(p, float) @ self.m.T
        return np.column_stack([(self.ox + q[:, 0] * self.scale) * SS, (self.oy - q[:, 1] * self.scale) * SS, q[:, 2]])

    def shade(self, base, p, n):
        view = n @ self.m.T                       # normal vista desde la cámara
        lit = np.clip(view @ self.sun, 0, 1)
        lit = np.floor(lit * 6 + .35) / 6          # luz por bloques, como en los sprites
        sky = .5 + .5 * n[:, 1]
        edge = np.clip(1 - np.abs(view[:, 2]), 0, 1) ** 3 * np.clip(-view[:, 0] * .8 + n[:, 1] * .5, 0, 1)
        return base * (self.cool * (.62 + .5 * sky)[:, None] + self.warm * (.86 * lit)[:, None]) + 95 * edge[:, None] * self.rim

    def tri(self, a, b, c, na, nb, nc, mat, part):
        P = np.array([a, b, c], float)
        N = np.array([na, nb, nc], float)
        s = self.project(P)
        x0, x1 = max(0, int(s[:, 0].min())), min(self.w * SS - 1, int(s[:, 0].max()) + 1)
        y0, y1 = max(0, int(s[:, 1].min())), min(self.h * SS - 1, int(s[:, 1].max()) + 1)
        if x0 > x1 or y0 > y1:
            return
        d = (s[1, 0] - s[0, 0]) * (s[2, 1] - s[0, 1]) - (s[2, 0] - s[0, 0]) * (s[1, 1] - s[0, 1])
        if abs(d) < 1e-6:
            return
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        u = ((X - s[0, 0]) * (s[2, 1] - s[0, 1]) - (s[2, 0] - s[0, 0]) * (Y - s[0, 1])) / d
        v = ((s[1, 0] - s[0, 0]) * (Y - s[0, 1]) - (X - s[0, 0]) * (s[1, 1] - s[0, 1])) / d
        z = s[0, 2] + u * (s[1, 2] - s[0, 2]) + v * (s[2, 2] - s[0, 2])
        old = self.depth[y0:y1 + 1, x0:x1 + 1]
        ok = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1 + 1e-4) & (z > old)
        if not ok.any():
            return
        uu, vv = u[ok][:, None], v[ok][:, None]
        p = P[0] + uu * (P[1] - P[0]) + vv * (P[2] - P[0])
        n = N[0] + uu * (N[1] - N[0]) + vv * (N[2] - N[0])
        n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
        n = np.where((n @ self.m[2] < 0)[:, None], -n, n)
        base = mat(p, n)
        col = base if getattr(mat, 'lit', False) else self.shade(base, p, n)
        yy, xx = np.nonzero(ok)
        yy, xx = yy + y0, xx + x0
        self.color[yy, xx] = col
        self.depth[yy, xx] = z[ok]
        self.part[yy, xx] = part
        self.up[yy, xx] = n[:, 1]

    def new(self):
        self.count += 1
        return self.count

    def quad(self, a, b, c, d, mat, part=None, normals=None):
        part = part or self.new()
        if normals is None:
            n = np.cross(np.subtract(b, a), np.subtract(d, a)).astype(float)
            if np.linalg.norm(n) < 1e-9:
                n = np.cross(np.subtract(c, b), np.subtract(d, b)).astype(float)
            n /= max(1e-9, np.linalg.norm(n))
            normals = [n] * 4
        self.tri(a, b, c, normals[0], normals[1], normals[2], mat, part)
        self.tri(a, c, d, normals[0], normals[2], normals[3], mat, part)
        return part

    def grid(self, pts, mat, part=None):
        """Superficie curva a partir de una rejilla de puntos [i][j]."""
        g = np.array(pts, float)
        du, dv = np.gradient(g, axis=0), np.gradient(g, axis=1)
        n = np.cross(du, dv)
        n /= np.maximum(1e-9, np.linalg.norm(n, axis=2))[:, :, None]
        part = part or self.new()
        for i in range(len(g) - 1):
            for j in range(len(g[0]) - 1):
                self.quad(g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1], mat, part, [n[i, j], n[i + 1, j], n[i + 1, j + 1], n[i, j + 1]])
        return part

    def box(self, x, y, z, mat, top=None, front=None, taper=0, part=None):
        """Caja entre pares (x, y, z). `taper` mete la tapa hacia dentro; `front` viste la cara de proa."""
        (x0, x1), (y0, y1), (z0, z1), t = x, y, z, taper
        part = part or self.new()
        lo = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]
        hi = [(x0 + t, y1, z0 + t), (x1 - t, y1, z0 + t), (x1 - t, y1, z1 - t), (x0 + t, y1, z1 - t)]
        self.quad(lo[3], lo[2], hi[2], hi[3], mat, part)
        self.quad(lo[2], lo[1], hi[1], hi[2], front or mat, part)
        self.quad(lo[0], lo[3], hi[3], hi[0], mat, part)
        self.quad(lo[1], lo[0], hi[0], hi[1], mat, part)
        self.quad(hi[3], hi[2], hi[1], hi[0], top or mat, part if top is None else self.new())
        return part

    def tube(self, a, b, r, mat, r2=None, sides=10, part=None, cap=True):
        a, b = np.array(a, float), np.array(b, float)
        r2 = r if r2 is None else r2
        d = b - a
        d /= np.linalg.norm(d)
        side = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])
        side /= np.linalg.norm(side)
        other = np.cross(d, side)
        part = part or self.new()
        ring = [math.cos(k * math.tau / sides) * side + math.sin(k * math.tau / sides) * other for k in range(sides + 1)]
        for k in range(sides):
            n, m = ring[k], ring[k + 1]
            self.quad(a + n * r, a + m * r, b + m * r2, b + n * r2, mat, part, [n, m, m, n])
            if cap:
                self.tri(b, b + n * r2, b + m * r2, d, d, d, mat, part)
                self.tri(a, a + n * r, a + m * r, -d, -d, -d, mat, part)
        return part

    def line(self, points, r, mat, part=None):
        part = part or self.new()
        for a, b in zip(points, points[1:]):
            self.tube(a, b, r, mat, sides=6, part=part, cap=False)
        return part

    def ring(self, center, normal, radius, r, mat, part=None, steps=18, sides=8, squash=1):
        """Aro: neumático de defensa o salvavidas."""
        n = np.array(normal, float)
        n /= np.linalg.norm(n)
        u = np.cross(n, [0, 1, 0])
        u /= np.linalg.norm(u)
        v = np.cross(u, n)
        rows = []
        for i in range(steps + 1):
            t = i * math.tau / steps
            out = math.cos(t) * u + math.sin(t) * v
            rows.append([np.array(center) + out * (radius + r * math.cos(k * math.tau / sides)) + n * r * squash * math.sin(k * math.tau / sides) for k in range(sides + 1)])
        return self.grid(rows, mat, part)

    def ball(self, center, r, mat, part=None):
        rows = [[np.array(center) + r * np.array([math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)])
                 for b in np.linspace(0, math.tau, 11)] for a in np.linspace(.01, math.pi - .01, 7)]
        return self.grid(rows, mat, part)

    def cutout(self, image, at, tint=(1, 1, 1)):
        """Personaje del juego de pie en un punto de la escena; lo tapan las piezas más cercanas."""
        sx, sy, z = self.project([at])[0]
        a = np.array(image.convert('RGBA'))
        x0, y0, part = round(sx / SS - a.shape[1] / 2), round(sy / SS - a.shape[0]), self.new()
        for y in range(a.shape[0]):
            for x in range(a.shape[1]):
                X, Y = (x0 + x) * SS, (y0 + y) * SS
                if a[y, x, 3] < 128 or not (0 <= X < self.w * SS and 0 <= Y < self.h * SS):
                    continue
                spot = (slice(Y, Y + SS), slice(X, X + SS))
                ok = self.depth[spot] < z
                self.color[spot][ok] = a[y, x, :3] * np.array(tint)
                self.depth[spot][ok] = z
                self.part[spot][ok] = -part
                self.up[spot][ok] = 0

    def finish(self, colors=170, ink=(17, 15, 26)):
        H, W = self.h, self.w
        solid = self.part != 0
        blocks = lambda a: a.reshape(H, SS, W, SS, *a.shape[2:]).swapaxes(1, 2).reshape(H, W, SS * SS, *a.shape[2:])
        cover = blocks(solid).sum(2)
        col = blocks(self.color * solid[..., None]).sum(2) / np.maximum(1, cover)[..., None]
        mid = SS // 2
        part, depth, up = (a[mid::SS, mid::SS] for a in (self.part, self.depth, self.up))
        alpha = cover >= (SS * SS + 1) // 2
        part = np.where(alpha, part, 0)
        # Contorno entre piezas: se oscurece el lado que queda detrás.
        dark, light = np.zeros((H, W)), np.zeros((H, W))
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            other, near = np.roll(part, (dy, dx), (0, 1)), np.roll(depth, (dy, dx), (0, 1))
            people = (part < 0) & (other < 0)
            step = (other != part) & (other != 0) & (part != 0) & (near > depth + .4) & ~people
            dark = np.maximum(dark, np.where(step, np.clip((near - depth) / 9, .3, .72), 0))
            if dy == 1:
                light = np.where((other != part) & (part > 0) & (near <= depth + .4), 1, light)
        col = col * (1 - dark)[..., None]
        col = np.where((light > 0)[..., None], col * 1.22 + rgb(16, 9, 4), col)
        # Silueta de tinta alrededor de todo.
        ring = np.zeros_like(alpha)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            ring |= np.roll(alpha, (dy, dx), (0, 1))
        # `roll` da la vuelta: lo que toca un borde no debe asomar por el contrario.
        for edge, inner in ((0, 1), (H - 1, H - 2)):
            ring[edge] &= alpha[inner]
        for edge, inner in ((0, 1), (W - 1, W - 2)):
            ring[:, edge] &= alpha[:, inner]
        ring &= ~alpha
        col = np.where(ring[..., None], np.array(ink, float), col)
        out = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), 'RGB')
        keep = alpha | ring
        flatten = np.array(out)
        flatten[~keep] = ink
        out = Image.fromarray(flatten).quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
        out.putalpha(Image.fromarray((keep * 255).astype(np.uint8)))
        return out
