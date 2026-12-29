"""Escultor de personajes: volúmenes suaves que se funden entre sí y se convierten en una malla con huesos.

Cada pieza es una función de distancia (elipsoides, cápsulas, cajas redondeadas) que se pasa a triángulos.
Color, material y peso de cada hueso se calculan en cada vértice, así que el cuerpo es una sola piel.
Ejes: x a la izquierda del personaje, y arriba, z hacia delante. Medidas en metros.
"""
import gzip
import json
import struct
import numpy as np
import fast_simplification
from skimage.measure import marching_cubes

LEAN = .26  # parte de los triángulos que se conserva: el sombreado no la necesita toda
SPAN = 3.0  # metros que abarca la coordenada entera más grande
V = lambda *a: np.array(a, dtype=np.float32)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def length(q):
    return np.sqrt((q * q).sum(-1))


def rot(ax=0, ay=0, az=0):
    c, s = np.cos, np.sin
    rx = np.array([[1, 0, 0], [0, c(ax), -s(ax)], [0, s(ax), c(ax)]])
    ry = np.array([[c(ay), 0, s(ay)], [0, 1, 0], [-s(ay), 0, c(ay)]])
    rz = np.array([[c(az), -s(az), 0], [s(az), c(az), 0], [0, 0, 1]])
    return (ry @ rx @ rz).astype(np.float32)


def ell(p, c, r, m=None):
    q = p - V(*c)
    if m is not None:
        q = q @ m
    r = V(*r)
    k0, k1 = length(q / r), length(q / (r * r))
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -r.min())


def cap(p, a, b, r1, r2=None):
    a, b = V(*a), V(*b)
    r2 = r1 if r2 is None else r2
    h = np.clip(((p - a) @ (b - a)) / max(1e-9, float((b - a) @ (b - a))), 0, 1)
    return length(p - a - h[..., None] * (b - a)) - (r1 + (r2 - r1) * h)


def box(p, c, half, r=.01, m=None):
    q = p - V(*c)
    if m is not None:
        q = q @ m
    q = np.abs(q) - (V(*half) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def torus(p, c, big, small, m=None, squash=(1, 1, 1)):
    q = (p - V(*c)) / V(*squash)
    if m is not None:
        q = q @ m
    return np.hypot(np.hypot(q[..., 0], q[..., 2]) - big, q[..., 1]) - small


def cyl(p, a, b, r, soft=.008):
    a, b = V(*a), V(*b)
    n = (b - a) / np.linalg.norm(b - a)
    q = p - a
    t = q @ n
    d = length(q - t[..., None] * n) - (r - soft)
    e = np.maximum(-t, t - np.linalg.norm(b - a)) + soft
    return np.minimum(np.maximum(d, e), 0) + np.hypot(np.maximum(d, 0), np.maximum(e, 0)) - soft


def U(*d):
    out = d[0]
    for x in d[1:]:
        out = np.minimum(out, x)
    return out


def S(k, *d):
    """Unión blanda: las piezas se funden como arcilla."""
    out = d[0]
    for x in d[1:]:
        h = np.clip(.5 + .5 * (x - out) / k, 0, 1)
        out = x + (out - x) * h - k * h * (1 - h)
    return out


def cut(a, b, k=0.0):
    """Quita b de a."""
    if not k:
        return np.maximum(a, -b)
    h = np.clip(.5 - .5 * (a + b) / k, 0, 1)
    return a + (-b - a) * h + k * h * (1 - h)


def _hash(i):
    n = (i[..., 0] * 374761393 + i[..., 1] * 668265263 + i[..., 2] * 144665) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


def noise(p, f=10, seed=0):
    q = p * f + seed * 17.3
    i = np.floor(q).astype(np.int64)
    u = q - i
    u = u * u * (3 - 2 * u)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2])
                out = out + w * _hash(i + np.array([a, b, c]))
    return out


# Materiales que entiende velada-motor.js.
PAINT, CLOTH, SKIN, METAL, LEATHER, HAIR, GLOW, HAWAII, ROT, STRIPE, GLASS, PLAID, WOOL = range(13)


class Body:
    def __init__(self, name, bones):
        """bones: {nombre: (padre, (x,y,z))}; el orden es el de la malla."""
        self.name, self.bones, self.order = name, bones, list(bones)
        self.parts, self.sockets = [], {}

    def tail(self, name):
        kids = [n for n in self.order if self.bones[n][0] == name and not n.startswith('_')]
        here = np.array(self.bones[name][1], float)
        return np.mean([self.bones[k][1] for k in kids], axis=0) if kids else here + np.array([0, -.04, .02])

    def add(self, fn, color, mat=PAINT, bones='hips', lo=None, hi=None, cell=.0075, keep=.5, sharp=5, shade=0, seed=0, stretch=None):
        self.parts.append(dict(fn=fn, color=color, mat=mat, bones=[bones] if isinstance(bones, str) else list(bones), lo=lo, hi=hi, cell=cell, keep=min(1, keep * LEAN if keep < .75 else keep * .7), sharp=sharp, shade=shade, seed=seed))

    def bounds(self, fn):
        """Caja de la pieza: se busca primero con una rejilla gruesa."""
        s = .03
        g = np.stack(np.meshgrid(np.arange(-1.3, 1.3, s), np.arange(-.2, 2.7, s), np.arange(-.9, .9, s), indexing='ij'), -1).astype(np.float32)
        d = fn(g.reshape(-1, 3)).reshape(g.shape[:3])
        on = np.argwhere(d < s * 1.1)
        assert len(on), 'pieza vacía en ' + self.name
        return g[tuple(on.min(0))] - s, g[tuple(on.max(0))] + s

    def mesh(self, part, number=0):
        fn, s = part['fn'], part['cell']
        lo, hi = (np.array(part['lo'], float), np.array(part['hi'], float)) if part['lo'] is not None else self.bounds(fn)
        axes = [np.arange(lo[i], hi[i] + s, s, dtype=np.float32) for i in range(3)]
        g = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
        d = np.concatenate([fn(row.reshape(-1, 3)) for row in g]).reshape(g.shape[:3])
        v, f, _, _ = marching_cubes(d, 0, spacing=(s, s, s))
        v = (v + lo).astype(np.float32)
        f = f[:, ::-1]
        if part['keep'] < 1 and len(f) > 60:
            v, f = fast_simplification.simplify(v, f.astype(np.int32), target_reduction=1 - part['keep'], agg=2)
            v = v.astype(np.float32)
        e = s * .6
        n = np.stack([fn(v + V(*(e * np.eye(3)[k]))) - fn(v - V(*(e * np.eye(3)[k]))) for k in range(3)], -1)
        n /= np.maximum(length(n), 1e-6)[:, None]
        # Que cada cara mire hacia donde mira la superficie.
        flip = (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]) * n[f].sum(1)).sum(1) < 0
        f[flip] = f[flip][:, ::-1]
        c = part['color']
        c = np.broadcast_to(c(v, n) if callable(c) else rgb(c), v.shape).copy()
        if part['shade']:
            c *= (1 - part['shade'] / 2 + part['shade'] * noise(v, 14, part['seed'] + 3))[:, None]
        w = np.zeros((len(v), len(part['bones'])))
        for i, b in enumerate(part['bones']):
            a, t = np.array(self.bones[b][1], float), self.tail(b)
            w[:, i] = 1 / np.maximum(cap(v, a, t, 0), .004) ** part['sharp']
        w /= w.sum(1, keepdims=True)
        idx = np.argsort(-w, 1)[:, :4]
        top = np.take_along_axis(w, idx, 1)
        pad = 4 - top.shape[1]
        ids = np.array([self.order.index(b) for b in part['bones']])[idx]
        if pad > 0:
            top, ids = np.pad(top, ((0, 0), (0, pad))), np.pad(ids, ((0, 0), (0, pad)))
        top /= top.sum(1, keepdims=True)
        return v, n, c.clip(0, 255), np.full(len(v), part['mat'] | (number % 15 + 1) << 4), ids, top, f

    def build(self):
        out, base = [[] for _ in range(7)], 0
        for number, part in enumerate(self.parts):
            m = self.mesh(part, number)
            for k in range(6):
                out[k].append(m[k])
            out[6].append(m[6] + base)
            base += len(m[0])
        v, n, c, mat, ids, w, f = [np.concatenate(o) for o in out]
        wi = np.round(w * 255).astype(int)
        wi[:, 0] += 255 - wi.sum(1)
        rec = np.zeros(len(v), dtype=[('p', '<i2', 3), ('pad', '<i2'), ('n', 'i1', 4), ('c', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4)])
        rec['p'] = np.round(v / SPAN * 32767)
        rec['n'][:, :3], rec['c'][:, :3], rec['c'][:, 3], rec['b'], rec['w'] = np.round(n * 127), np.round(c), mat, ids, wi
        print(self.name, len(v), 'vértices', len(f), 'caras', len(self.order), 'huesos')
        return dict(name=self.name, verts=len(v), index=len(f) * 3, bones=[[b, self.order.index(self.bones[b][0]) if self.bones[b][0] else -1, [round(float(x), 4) for x in self.bones[b][1]]] for b in self.order]), rec.tobytes(), f.astype('<u2').tobytes() + b'\0' * (len(f) * 6 % 4)


def lighter(body, keep=.24):
    """La misma figura con menos triángulos, para verla de lejos y para sus sombras. Conserva huesos, color y normales."""
    from scipy.spatial import cKDTree
    info, verts, faces = body
    old = np.frombuffer(verts, dtype=[('p', '<i2', 3), ('pad', '<i2'), ('rest', 'u1', 16)])
    f = np.frombuffer(faces, dtype='<u2')[:info['index']].reshape(-1, 3).astype(np.int32)
    p = old['p'].astype(np.float32) / 32767 * SPAN
    v, g = fast_simplification.simplify(p, f, target_reduction=1 - keep, agg=6)
    near = cKDTree(p).query(v)[1]
    new = old[near].copy()
    new['p'] = np.round(v / SPAN * 32767)
    print(info['name'], 'de lejos:', len(g), 'caras')
    return {**info, 'name': info['name'] + '-lejos', 'verts': len(v), 'index': len(g) * 3}, new.tobytes(), g.astype('<u2').tobytes() + b'\0' * (len(g) * 6 % 4)


def write(path, bodies):
    """Un solo archivo: longitud del índice, índice en JSON y después los datos de cada malla."""
    head, blob, at = [], b'', 0
    for info, verts, faces in bodies:
        info = {**info, 'at': at, 'faces': at + len(verts)}
        head.append(info)
        blob += verts + faces
        at += len(verts) + len(faces)
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    path.write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + blob, 9, mtime=0))
    print(path.name, path.stat().st_size // 1024, 'KB')
