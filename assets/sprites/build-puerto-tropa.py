"""Reparto de Puerto Cobalto: hojas nuevas hechas con los dibujos del propio juego.

    python assets/sprites/build-puerto-tropa.py [soldado guardia jet alien capitan zombi obrero electrico robot centinela civiles policias cap]
    python assets/sprites/build-puerto-tropa.py muestra soldado zombi   # hoja de contacto en $S/tropa.png

Nada se modela en tres dimensiones. De frente (caminar hacia la cámara, apuntar, disparar, golpes y caídas)
cada personaje se dibuja con `tinta.py` y `frente.py`; de perfil (cuando cruza corriendo) sale de sus viñetas
originales, que anima `marioneta.py`. Cada hoja `puerto-<nombre>.webp` tiene 16 columnas de 128×128 y el
apoyo de los pies está en (64, 118). El perfil mira a la derecha; el juego lo refleja.
`puerto-atlas.js` guarda dónde empieza cada movimiento y dónde está la boca del arma.
"""
import json
import math
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from marioneta import *  # noqa: E402,F403
import frente as F  # noqa: E402
from tinta import Piece, place  # noqa: E402

cv2.setNumThreads(1)
SOL, NY, ESC, ALI = 'soldado-enemigo-v1.png', 'nueva-york-policias-soldados-v1.png', 'enemigos-estilo-soldado-v2.png', 'aliens-tripulacion-v1.png'
ROB, ZOM, ZEX = 'robot-combate-v1.png', 'zombi-soldado-v1.png', 'zombi-soldado-extra-v1.png'
ELE, EEX, CIV, WOR = 'zombi-electrico-v1.png', 'zombi-electrico-extra-v1.png', 'civiles-huyendo-v2.png', 'trabajadores-descanso-huida-v3.png'


# ── Ayudas de pose ──
def settle(a, x=None):
    """Apoya la figura en el suelo y, si se pide, la centra."""
    ys, xs = np.where(a[..., 3] > 120)
    return move(a, 0 if x is None else x - (xs.min() + xs.max()) / 2, BASE - ys.max())


def flutter(a, x, y0, y1, phase, amp=5, reach=60, side=-1):
    """Ondea lo que cuelga a un lado de `x`: bufandas, capas y faldones."""
    d = np.clip((x - X) * -side * -1 if side > 0 else (x - X), 0, 400)
    band = smooth((Y - y0) / 14) * smooth((y1 - Y) / 14)
    k = np.clip(d / reach, 0, 1.3) * band
    return warp(a, X, Y - amp * np.sin(phase - d / 20) * k)


def toward(a, x, k=.7, drop=.2):
    """Acerca el arma a la cámara: el cañón se acorta y baja un poco, como apuntando al frente."""
    d = np.maximum(0, X - x)
    return warp(a, np.where(X > x, x + d / k, X), Y - d * drop)


def recolor(a, where, color, ref=None):
    """Cambia el color de una zona y conserva sus luces y su contorno."""
    lum = a[..., :3] @ np.float32([.3, .59, .11])
    zone = where & (a[..., 3] > 0)
    ref = ref or max(1, np.percentile(lum[zone], 70)) if zone.any() else 1
    out = a.copy()
    out[..., :3] = np.where(zone[..., None], np.clip(lum[..., None] / ref * np.float32(color), 0, a[..., 3:]), a[..., :3])
    return out


def hsv(a):
    c = np.where(a[..., 3:] > 1, a[..., :3] * 255 / np.maximum(a[..., 3:], 1), 0).clip(0, 255).astype(np.uint8)
    h = cv2.cvtColor(c, cv2.COLOR_RGB2HSV)
    return h[..., 0].astype(int), h[..., 1].astype(int), h[..., 2].astype(int)


def ramp(n, loop=False):
    return [i / n if loop else i / (n - 1) for i in range(n)]


# ── De perfil ── solo la carrera: el tronco dibujado y las piernas en marcha.
def sprint(rig, n=20, wave=None, upper=None, **o):
    k = {**dict(span=118, lift=34, support=.4, lean=.15, bob=10), **o}
    return [rig.gait(t, upper=wave(rig.torso, TAU * t) if wave else None, **k) for t in ramp(n, True)]


class InkLegs(Rig):
    """El tronco de la viñeta con piernas de perfil dibujadas aparte: para las láminas donde la pierna no se puede recortar."""

    def __init__(self, art, hip, seam, keep=(), wide=1., overlap=5):
        super().__init__(art, hip, seam, legs=[[(seam, hip)] * 4] * 2, keep=keep, overlap=overlap)
        tone = lambda y0, y1: (lambda q: tuple(np.percentile(q[..., :3][(q[..., 3] > 200) & (q[..., :3].max(-1) > 34)], 62, axis=0)))(sum(self.parts)[int(y0):int(y1)])
        cloth, leather = tone(self.hip + 12, BASE - 66), tone(BASE - 34, BASE)
        root, foot = (BASE - self.hip) / K + 1.5, 8.
        self.bone_ = (root - foot) / 2 + 1.1
        l = self.bone_
        self.legs = [[(self.seam + s * 11, self.hip - 5), (self.seam + s * 11 + 8, (self.hip + BASE - 24) / 2), (self.seam + s * 11, BASE - 24), (self.seam + s * 11 + 30, BASE - 24)] for s in (-1, 1)]
        self.ink = []
        for k in (.72, 1.):
            c, b = F.mul(cloth, k), F.mul(leather, k)
            shin = F.limb(c, 5.2 * wide, 4.4 * wide, length=l)
            boot = Piece().blob([(-4.8, 5.4), (4.4, 5.4), (4.8, .6), (9.6, -2.2), (11.4, -5.2), (11, -6.8), (-5.4, -6.8), (-5.6, -1)], b, 4.4, 1.3, .2, soft=False)
            boot.blob([(-5.8, -5.8), (11.4, -5.8), (11, -8), (-5.6, -8)], F.mul((38, 32, 34), k), 1.2, .8, soft=False).line([(4.6, 1), (8.6, -1.8)], F.mul(b, .5), .8, soft=False)
            for y in (3.6, 1.2):
                boot.line([(1.6, y), (4.6, y - .6)], F.mul(b, .45), .8, soft=False)
            self.ink.append((F.limb(c, 6.8 * wide, 5.6 * wide, length=l), shin, boot))

    def leg(self, i, ankle, hip, roll=0, rest=0.):
        cellwise = lambda q: np.array([(q[0] - CX) / K, (BASE - q[1]) / K])
        h, a, l = cellwise(hip), cellwise(ankle), self.bone_
        d = a - h
        n = math.hypot(*d)
        if n > 2 * l * .995:
            a = h + d / n * 2 * l * .995
            d, n = a - h, 2 * l * .995
        knee = (h + a) / 2 + math.sqrt(max(0, l * l - n * n / 4)) * np.array([-d[1], d[0]]) / n
        turn = lambda u, v: -math.atan2(v[0] - u[0], u[1] - v[1])
        thigh, shin, boot = self.ink[i]
        return over(place(boot, *a, roll), place(shin, *knee, turn(knee, a)), place(thigh, *h, turn(h, knee)))


def soldado():
    art = Art(cut(SOL, (687, 63, 213, 241)), 288 / 241, 92)
    x, y = art(50, 0)[0], art(0, 96)[1]
    return sprint(Rig(art, 164, 98), wave=lambda u, t: flutter(u, x, y - 34, y + 30, t, 7, 46))


def granadero():
    keep = [[(0, 112), (70, 112), (96, 134), (102, 178), (62, 182), (0, 170)]]
    return sprint(InkLegs(Art(cut(NY, (104, 783, 153, 220)), 288 / 220, 84), 152, 92, keep=keep), span=108)


def guardia():
    return sprint(InkLegs(Art(cut(ESC, (50, 433, 207, 252)), 288 / 252, 108), 158, 92, keep=[[(140, 80), (207, 80), (207, 205), (150, 205)]]))


def jet():
    low = Art(cut(ESC, (370, 130, 205, 238)), 288 / 262, 96, base=BASE - 10).a
    flame = lambda a, t: warp(a, X + 3 * np.sin(t * 3 + Y / 7) * smooth((Y - 262) / 40) * (X < 150), Y - (7 * math.sin(t * 2) - 3) * smooth((Y - 262) / 60) * (X < 150))
    return [move(flame(flutter(low, 108, 120, 178, TAU * t, 5, 40), TAU * t), 0, 5 * math.sin(TAU * t), .26 + .03 * math.sin(TAU * t), (CX, 200)) for t in ramp(16, True)]


def alien():
    return sprint(InkLegs(Art(cut(ALI, (71, 321, 238, 241)), 288 / 252, 100), 158, 100))


def capitan():
    art = Art(cut(ALI, (42, 829, 233, 264)), 288 / 254, 122)
    cape = [(0, 60), (62, 100), (66, 150), (58, 232), (0, 232)]
    x, y = art(64, 0)[0], art(0, 120)[1]
    return sprint(Rig(art, 176, 124, keep=[cape, [(100, 110), (233, 110), (233, 188), (165, 184)]]), wave=lambda u, t: flutter(u, x, y, BASE + 10, t, 6, 60), span=100)


def robot():
    return sprint(Rig(Art(cut(ROB, (29, 528, 212, 235)), 288 / 240, 92), 122, 88), span=128, lean=.12)


def zombi():
    hands = [[(0, 70), (40, 70), (50, 110), (46, 158), (0, 158)], [(82, 70), (120, 70), (120, 158), (80, 150)]]
    return sprint(Rig(Art(cut(ZOM, (480, 16, 120, 209)), 288 / 209, 62), 128, 66, keep=hands), span=100, lean=.28)


def electrico():
    hands = [[(0, 70), (44, 70), (52, 104), (50, 146), (34, 150), (30, 178), (0, 178)], [(90, 70), (128, 70), (128, 148), (90, 144)]]
    return sprint(Rig(Art(cut(ELE, (456, 15, 128, 202)), 288 / 202, 74), 126, 72, keep=hands), span=96, lean=.26)


# ── El estibador y los civiles ── el trabajador presta el cuerpo; cada civil pone su cabeza y su ropa.
WK = 288 / 296
WPOSE = {'still': ((92, 328, 161, 296), 82), 'up': ((369, 635, 233, 290), 118), 'back': ((652, 645, 249, 281), 118), 'point': ((979, 328, 232, 296), 84), 'fear': ((81, 644, 177, 280), 84), 'run': ((36, 945, 248, 283), 126), 'jump': ((81, 644, 177, 280), 84)}


def worker(name):
    box, cx = WPOSE[name]
    return Art(cut(WOR, box), WK, cx)


def rot(a, grime=True):
    """El estibador ya no está vivo: piel verdosa, ojos encendidos y la ropa sucia."""
    h, s, v = hsv(a)
    skin = (h >= 7) & (h <= 17) & (s > 80) & (s < 190) & (v > 120)
    out = recolor(a, skin, (142, 168, 138), 175)
    white = (s < 40) & (v > 225) & (Y < BASE - TALL * .52) & (Y > BASE - TALL * .86) & (X > CX + 8)
    out[..., :3] = np.where(white[..., None], np.float32([120, 255, 244]) * a[..., 3:] / 255, out[..., :3])
    if grime:
        rng = np.random.default_rng(5)
        n = cv2.resize(rng.random((40, 40)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC)
        m = cv2.resize(rng.random((90, 90)).astype(np.float32), (N, N), interpolation=cv2.INTER_NEAREST)
        dirt = ((n > .62) | (m > .93)) & (Y > BASE - TALL * .66)
        out[..., :3] = np.where((dirt & ~white & ~skin)[..., None], out[..., :3] * np.float32([.62, .56, .5]), out[..., :3])
    return out


def obrero():
    """Corre con los brazos por delante: el gesto de señalar sirve de zarpa."""
    art = worker('point')
    art.a = rot(art.a)
    return sprint(InkLegs(art, 196, 78, keep=[[(0, 130), (60, 130), (84, 168), (84, 206), (0, 206)]]), span=116, lean=.2)


PEOPLE = {'oficinista': (54, 27, 199, 229), 'secretaria': (54, 278, 198, 232), 'capataz': (52, 529, 202, 226), 'cocinera': (52, 772, 199, 240)}
RUNNER = 1.2


def civilian(name):
    if name == 'estibador':
        art = worker('run')
        rig = InkLegs(art, 166, 108)
        k = dict(span=130, lift=40)
    else:
        box = PEOPLE[name]
        art = Art(cut(CIV, box), RUNNER, 88, box[3] - 6, True)
        h = box[3]
        rig = InkLegs(art, .62 * h, 108)
        k = dict(span=124, lift=38)
    return [rig.gait(t, support=.4, lean=0, bob=12, low=0, **k) for t in ramp(20, True)]


def policia():
    keep = [[(30, 120), (92, 120), (98, 216), (72, 216), (30, 176)]]
    return sprint(InkLegs(Art(cut(NY, (106, 15, 149, 245)), 288 / 245, 86), 168, 88, keep=keep), span=112)


def antidisturbios():
    return sprint(Rig(Art(cut(NY, (104, 285, 179, 237)), 288 / 241, 86), 156, 80, keep=[[(112, 60), (179, 60), (179, 232), (118, 226)]]), span=112)


# ── De frente ──
TIP = [62.4, 74.]
walker = lambda arms: lambda d, t: F.walk(d, t, arms=arms)
GUNS = [('advance', F.walk, 20, 1), ('aim', F.aim, 16, 1), ('fire', F.fire, 8, 0), ('rise', F.rise, 12, 0), ('hit', F.hit, 9, 0), ('back', F.back, 22, 0), ('side', F.side, 22, 0), ('drop', F.landing, 16, 0)]
FLY = [('aim', F.hover, 16, 1), ('fire', lambda d, t: F.hover(d, 0, math.exp(-t * 4)), 8, 0), ('hit', F.hit, 9, 0), ('back', F.spiral, 24, 0)]
UNDEAD = [('advance', walker(F.grope), 24, 1), ('charge', lambda d, t: F.walk(d, t, arms=F.charge, lift=13, lean=.8, bob=3, sway=2.6), 20, 1), ('aim', lambda d, t: F.walk(d, 0, arms=lambda q, _: F.grope(q, t), hip=(0, 28.6 + .5 * math.sin(TAU * t)), feet=[(-9.6, 1, .98), (9.6, 0, 1.)]), 16, 1),
          ('claw', F.claw, 20, 0), ('rise', F.emerge, 24, 0), ('hit', F.jolt, 10, 0), ('back', lambda d, t: F.back(d, t, 'claw'), 22, 0), ('side', lambda d, t: F.side(d, t, 'claw'), 22, 0)]
PEACE = [('aim', F.surrender, 16, 1), ('cower', F.cower, 16, 1), ('wave', F.cheer, 16, 1), ('back', F.tumble, 20, 0)]
COPS = [('aim', F.watch, 16, 1), ('fire', F.volley, 8, 0), ('rise', F.crouched, 12, 0), ('side', F.side, 20, 0)]
MECH = [('advance', F.mech_walk, 24, 1), ('aim', F.mech_aim, 16, 1), ('fire', F.mech_fire, 8, 0), ('rise', lambda m, t: F.mech_low(m, 1 - sm(t)), 12, 0), ('hit', F.mech_hit, 9, 0), ('back', F.mech_down, 24, 0),
        ('drop', lambda m, t: F.mech_low(m, 0 if t < .3 else math.sin(math.pi * (t - .3) / .7)), 16, 0)]
CAP = [('rope', F.climbdown, 24, 1), ('land', F.touchdown, 18, 0), ('run', lambda d, t: F.walk(d, t, arms=F.swing(16, 32), lift=13, lean=.4, bob=3.2), 20, 1), ('aim', F.ready, 16, 1), ('walk', lambda d, t: F.walk(d, t, arms=F.swing(6, 27), lift=6), 24, 1)]
CAPF = [('lift', F.lift_front, 30, 0), ('triumph', F.glory, 16, 1)]
# quién: (movimientos de frente, de espaldas, carrera de perfil)
CASTING = {**{n: (GUNS, False, globals()[n]) for n in ('soldado', 'granadero', 'guardia', 'alien', 'capitan', 'robot')}, 'jet': (FLY, False, jet),
           **{n: (UNDEAD, False, globals()[n]) for n in ('zombi', 'obrero', 'electrico')},
           **{n: (PEACE, False, lambda n=n: civilian(n)) for n in ('oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz')},
           'policia': (COPS, True, policia), 'antidisturbios': (COPS, True, antidisturbios), 'centinela': (MECH, False, None), 'cap': (CAP, True, None)}
SHEETS = {**{n: [n] for n in ('soldado', 'granadero', 'guardia', 'jet', 'alien', 'capitan', 'zombi', 'obrero', 'electrico', 'robot', 'centinela')},
          'civiles': ['oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz'], 'policias': ['policia', 'antidisturbios'], 'cap': ['cap']}


def light(frames):
    q = np.concatenate([f[f[..., 3] > 0][:, :3] for f in frames[::4]]).astype(np.float32)
    lum = q @ np.float32([.3, .59, .11])
    return lum[lum > 40].mean()


def toned(cells, gain):
    """Lleva los cuadros de frente a la luz del perfil para que sean la misma persona; las luces propias se respetan."""
    if gain > .985:
        return cells
    out = []
    for c in cells:
        q = c.astype(np.float32)
        top = q[..., :3].max(-1, keepdims=True)
        keep = smooth((top - 205) / 45)
        q[..., :3] *= gain + (1 - gain) * keep
        out.append(q.round().astype(np.uint8))
    return out


def bake(name):
    cv2.setNumThreads(1)
    moves, behind, dash = CASTING[name]
    out = {}
    if dash:
        out['run'] = ([cell(f) for f in dash()], 1)
    d = F.Mech() if name == 'centinela' else F.Doll(name, behind)
    if name == 'granadero':
        moves = moves + [('throw', F.throw, 22, 0)]
    for m, fn, n, loop in moves:
        out[m] = ([cell(f) for f in F.series(fn, d, n, loop)], loop)
    if name == 'cap':
        front = F.Doll(name)
        for m, fn, n, loop in CAPF:
            out[m] = ([cell(f) for f in F.series(fn, front, n, loop)], loop)
    if dash:
        front = [m for m in out if m != 'run']
        gain = max(.74, min(1, light(out['run'][0]) / light(sum((out[m][0] for m in front[:3]), []))) ** .8)
        for m in front:
            out[m] = (toned(out[m][0], gain), out[m][1])
    if behind and name != 'cap':
        out['wave'] = ([cell(f) for f in F.series(F.cheer, F.Doll(name), 16, True)], 1)
    tip = {'centinela': [32., 74.], 'jet': [62.4, 68.], 'robot': [54., 66.6], 'guardia': [70.4, 73.]}.get(name, TIP)
    return name, out, tip


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['muestra']:
        with Pool(12) as pool:
            done = pool.map(bake, args[1:], chunksize=1)
        rows = [(n, m, f) for n, moves, _ in done for m, (f, _) in moves.items()]
        page = Image.new('RGB', (12 * CELL, len(rows) * CELL), (96, 104, 124))
        for y, (n, m, f) in enumerate(rows):
            for x in range(12):
                im = Image.fromarray(f[x * len(f) // 12 if len(f) > 12 else min(x, len(f) - 1)])
                page.paste(im, (x * CELL, y * CELL), im)
        page.save(Path(os.environ['S']) / 'tropa.png')
        print([(n, m, len(f)) for n, m, f in rows])
        sys.exit()
    names = args or list(SHEETS)
    atlas = HERE.parent.parent / 'puerto-atlas.js'
    text = atlas.read_text(encoding='utf8')
    data = json.loads(text[text.index('/*{*/') + 5:text.index('/*}*/')])
    with Pool(max(2, (os.cpu_count() or 8) - 2)) as pool:
        done = {n: (moves, tip) for n, moves, tip in pool.imap_unordered(bake, [a for s in names for a in SHEETS[s]], chunksize=1)}
    ready = []
    for s in names:
        cells = []
        for actor in SHEETS[s]:
            moves, tip = done[actor]
            index = {}
            for m, (frames, loop) in moves.items():
                index[m] = [len(cells), len(frames), loop]
                cells += frames
            data[actor] = dict(sheet=s, moves=index, tip=tip)
        ready.append((s, cells))
    with ThreadPoolExecutor(7) as pool:
        for (s, cells), size in zip(ready, pool.map(lambda q: sheet_out(q[1], f'puerto-{q[0]}.webp'), ready)):
            print(s, len(cells), size, (HERE / f'puerto-{s}.webp').stat().st_size, flush=True)
    body = json.dumps(data, separators=(',', ':'), sort_keys=True)
    atlas.write_text("(function(root){\n  'use strict';\n  // Lo escribe assets/sprites/build-puerto-tropa.py: primer cuadro, cuántos son y si se repite; `tip`, la boca del arma.\n  const api=/*{*/" + body + "/*}*/;\n  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoAtlas=api;\n})(typeof window!=='undefined'?window:globalThis);\n", encoding='utf8', newline='\n')
