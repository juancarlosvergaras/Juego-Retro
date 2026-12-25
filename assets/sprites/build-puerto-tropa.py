"""Reparto de Puerto Cobalto: hojas nuevas hechas con los dibujos del propio juego.

    python assets/sprites/build-puerto-tropa.py [soldado guardia jet alien capitan zombi obrero electrico robot centinela civiles policias cap]
    python assets/sprites/build-puerto-tropa.py muestra soldado zombi   # hoja de contacto en $S/tropa.png

Nada se modela en tres dimensiones ni se inventa otra cara: todo sale de las viñetas de los enemigos del
juego. `rostros.py` les da la cabeza de frente, `reparto.py` arma cada movimiento y `marioneta.py` anima el
recorte; aquí está la carrera de perfil, cuando cruzan de lado. Cada hoja `puerto-<nombre>.webp` tiene 16 columnas de 128×128 y el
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
import reparto as R  # noqa: E402
from tinta import Piece, place  # noqa: E402

cv2.setNumThreads(1)
SOL, NY, ESC, ALI = 'soldado-enemigo-v1.png', 'nueva-york-policias-soldados-v1.png', 'enemigos-estilo-soldado-v2.png', 'aliens-tripulacion-v1.png'
ROB, ZOM, ZEX = 'robot-combate-v1.png', 'zombi-soldado-v1.png', 'zombi-soldado-extra-v1.png'
ELE, EEX, CIV, WOR = 'zombi-electrico-v1.png', 'zombi-electrico-extra-v1.png', 'civiles-huyendo-v2.png', 'trabajadores-descanso-huida-v3.png'


# ── Ayudas de pose ──
def flutter(a, x, y0, y1, phase, amp=5, reach=60, side=-1):
    """Ondea lo que cuelga a un lado de `x`: bufandas, capas y faldones."""
    d = np.clip((x - X) * -side * -1 if side > 0 else (x - X), 0, 400)
    band = smooth((Y - y0) / 14) * smooth((y1 - Y) / 14)
    k = np.clip(d / reach, 0, 1.3) * band
    return warp(a, X, Y - amp * np.sin(phase - d / 20) * k)


def ramp(n, loop=False):
    return [i / n if loop else i / (n - 1) for i in range(n)]


# ── De perfil ── solo la carrera: el tronco dibujado y las piernas en marcha.
def sprint(rig, n=20, wave=None, upper=None, **o):
    k = {**dict(span=118, lift=34, support=.4, lean=.15, bob=10), **o}
    return [rig.gait(t, upper=wave(rig.torso, TAU * t) if wave else None, **k) for t in ramp(n, True)]


def mul(color, k):
    return tuple(min(255, v * k) for v in color)


def limb(color, a, b, length):
    """Muslo o caña: `a` de ancho en la cadera y `b` en la punta, con un pliegue."""
    p = Piece().blob([(-a, 0), (-a * .7, a * .8), (0, a), (a * .7, a * .8), (a, 0), (b * 1.04, -length * .55), (b, -length), (0, -length - b * .7), (-b, -length), (-b * 1.04, -length * .55)], color, 4.8, 1.35, 0)
    return p.line([(-a * .5, -length * .36), (a * .1, -length * .5), (a * .6, -length * .4)], mul(color, .55), .8)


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
            c, b = mul(cloth, k), mul(leather, k)
            shin = limb(c, 5.2 * wide, 4.4 * wide, length=l)
            boot = Piece().blob([(-4.8, 5.4), (4.4, 5.4), (4.8, .6), (9.6, -2.2), (11.4, -5.2), (11, -6.8), (-5.4, -6.8), (-5.6, -1)], b, 4.4, 1.3, .2, soft=False)
            boot.blob([(-5.8, -5.8), (11.4, -5.8), (11, -8), (-5.6, -8)], mul((38, 32, 34), k), 1.2, .8, soft=False).line([(4.6, 1), (8.6, -1.8)], mul(b, .5), .8, soft=False)
            for y in (3.6, 1.2):
                boot.line([(1.6, y), (4.6, y - .6)], mul(b, .45), .8, soft=False)
            self.ink.append((limb(c, 6.8 * wide, 5.6 * wide, length=l), shin, boot))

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


def obrero():
    """Cruza corriendo con la cara muerta vuelta hacia la cámara."""
    shot = R.Shot(WOR, (37, 946, 246, 281), WK, 126, R.H.obrero(), (180, 108), 1.42, paint=R.rot, erase=[[(92, -4), (232, -4), (232, 76), (200, 108), (120, 100), (92, 70)]])
    rig = InkLegs(shot.art, 166, 108)
    return [rig.gait(t, upper=shot.whole(1.5 * math.sin(TAU * t), 3 * math.sin(2 * TAU * t + .7), .05 * math.sin(TAU * t), rig.torso), span=118, lift=34, support=.4, lean=.1, bob=10) for t in ramp(20, True)]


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


# ── Reparto ── quién lleva qué hoja; la carrera de perfil sale de aquí y todo lo demás de `reparto.py`.
RUNS = {**{n: globals()[n] for n in ('soldado', 'granadero', 'guardia', 'jet', 'alien', 'capitan', 'zombi', 'obrero', 'electrico', 'robot', 'policia', 'antidisturbios')},
        **{n: (lambda n=n: civilian(n)) for n in ('oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz')}}
SHEETS = {**{n: [n] for n in ('soldado', 'granadero', 'guardia', 'jet', 'alien', 'capitan', 'zombi', 'obrero', 'electrico', 'robot', 'centinela')},
          'civiles': ['oficinista', 'secretaria', 'estibador', 'cocinera', 'capataz'], 'policias': ['policia', 'antidisturbios'], 'cap': ['cap']}
LOOPS = {'run', 'advance', 'charge', 'aim', 'cower', 'wave', 'rope', 'walk', 'triumph'}
# La boca del arma o la mano que ataca, cuando no la da la viñeta.
TIPS = {'granadero': [100., 56.], 'electrico': [100., 62.], 'centinela': [9., 66.]}


def bake(name):
    cv2.setNumThreads(1)
    actor = R.BASES[name]()
    moves = {'run': RUNS[name]()} if name in RUNS else {}
    moves.update(actor.moves())
    clean = lambda a: a if name == 'centinela' else R.tidy(a, .012)
    out = {m: ([cell(clean(f)) for f in frames], int(m in LOOPS)) for m, frames in moves.items()}
    shot = getattr(actor, 's', None)
    tip = TIPS.get(name) or ([round(float(v) / K, 1) for v in shot.tip] if shot is not None and shot.tip else [62.4, 74.])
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
            # `face`: hacia dónde mira el dibujo (-1, a la izquierda).
            data[actor] = dict(sheet=s, moves=index, tip=tip, **({'face': -1} if actor == 'centinela' else {}))
        ready.append((s, cells))
    with ThreadPoolExecutor(7) as pool:
        for (s, cells), size in zip(ready, pool.map(lambda q: sheet_out(q[1], f'puerto-{q[0]}.webp'), ready)):
            print(s, len(cells), size, (HERE / f'puerto-{s}.webp').stat().st_size, flush=True)
    body = json.dumps(data, separators=(',', ':'), sort_keys=True)
    atlas.write_text("(function(root){\n  'use strict';\n  // Lo escribe assets/sprites/build-puerto-tropa.py: primer cuadro, cuántos son y si se repite; `tip`, la boca del arma.\n  const api=/*{*/" + body + "/*}*/;\n  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PuertoAtlas=api;\n})(typeof window!=='undefined'?window:globalThis);\n", encoding='utf8', newline='\n')
