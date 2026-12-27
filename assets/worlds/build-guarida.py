"""Pasillo y guarida del nivel secreto de «La obra»: guarida-arana.webp (3560 × 640).

    python assets/worlds/build-guarida.py

La imagen empieza en y=120 del mundo local; el suelo está en y=620 (fila 500). Hasta x=2440, pasillo con el techo en
y=420; después, la guarida, con el techo en y=150. Los cascos de los capullos salen de la hoja de los obreros.
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / 'sprites'))
from modelo_pixel import Scene, masonry, paint, flat, glow, rgb, noise, grain, blend  # noqa: E402

W, H, FLOOR, TOP, SPLIT, CEIL, HIGH = 3560, 640, 500, 120, 2440, 300, 30
LOOK = dict(sun=(-.2, .82, .54), warm=(1.0, .92, .8), cool=(.5, .5, .66), rim=(.5, .5, .8))
VENTS = [360, 620, 900, 1180, 1440, 1700, 1960, 2220]
LAMPS = [200, 780, 1320, 2060]
LEDGES = [(2580, 500, 160), (2920, 420, 160), (3270, 500, 160)]
rng = np.random.default_rng(23)


def surface(x0, x1, y0, y1, mat, shade=1.0):
    """Plano de frente con material: se evalúa por píxel y se agrupa en bloques, sin pasar por la malla."""
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(float)
    p = np.column_stack([xx.ravel(), (FLOOR - yy).ravel(), np.zeros(xx.size)])
    n = np.zeros_like(p)
    n[:, 2] = 1
    return (mat(p, n).reshape(y1 - y0, x1 - x0, 3) * shade).clip(0, 255)


def web(d, cx, cy, r, a0, a1, spokes, rings, tone, wide=1, sag=.07):
    pts = []
    for i in range(spokes):
        a = a0 + (a1 - a0) * i / (spokes - 1) + rng.uniform(-.03, .03)
        long = r * (1 + .09 * math.sin(i * 1.7 + cx) + rng.uniform(-.02, .02))
        pts.append((a, long))
        d.line([(cx, cy), (cx + math.cos(a) * long, cy + math.sin(a) * long)], fill=tone, width=wide)
    for k in range(1, rings + 1):
        q = (k / rings) ** 1.15
        for (a, l), (b, m) in zip(pts, pts[1:]):
            x0, y0, x1, y1 = cx + math.cos(a) * l * q, cy + math.sin(a) * l * q, cx + math.cos(b) * m * q, cy + math.sin(b) * m * q
            mx, my = (x0 + x1) / 2 + (cx - (x0 + x1) / 2) * sag, (y0 + y1) / 2 + (cy - (y0 + y1) / 2) * sag
            if rng.random() > .06:
                d.line([(x0, y0), (mx, my), (x1, y1)], fill=tone, width=1)


def cocoon(tall, helmet, seed):
    w, h = round(tall * .62), tall + 60
    sc = Scene(w, h, (w / 2, h - 6), yaw=14, pitch=5, **LOOK)

    def silk(p, n):
        c = rgb(178, 174, 170) * (.7 + .5 * noise(p[:, 0] / 3 + p[:, 1] / 5, p[:, 1] / 2.6 - p[:, 0] / 4, seed))[:, None]
        wrap = np.abs(np.mod(p[:, 1] * .9 + p[:, 0] * .55 + 4 * noise(p[:, 0] / 9, p[:, 1] / 9, seed), 9) - 4.5)
        return np.where((wrap < .9)[:, None], c * .55, c)
    rows = []
    for u in np.linspace(0, 1, 15):
        r = tall * .235 * math.sin(math.pi * (.06 + .9 * u)) ** .62 * (1.0 - .16 * u)
        rows.append([(r * math.cos(a), u * tall, r * .8 * math.sin(a)) for a in np.linspace(0, math.tau, 21)])
    sc.grid(rows, silk)
    im = sc.finish(60, ink=(16, 13, 20))
    if helmet:
        src = Image.open(HERE.parent / 'sprites' / 'trabajadores-descanso-huida-v3.png').convert('RGBA')
        cw, ch = src.width // 4, src.height // 4
        head = src.crop((0, ch * (1 if seed % 2 else 0), cw, ch * (1 if seed % 2 else 0) + round(ch * .47)))
        head = head.crop(head.getbbox())
        k = tall * .47 / head.width
        head = head.resize((round(head.width * k), round(head.height * k)), Image.LANCZOS)
        a = np.array(head)
        a[..., 3] = np.where(a[..., 3] > 120, 255, 0)
        a[..., :3] = (a[..., :3] * .82).astype('uint8')
        face = Image.fromarray(a)
        x, y = (w - face.width) // 2, round(h - tall * .97)
        base = im.copy()
        im.alpha_composite(face, (x, y))
        # Las hebras cruzan por delante de la cara.
        low = base.crop((0, y + round(face.height * .72), w, h))
        im.alpha_composite(low, (0, y + round(face.height * .72)))
        d = ImageDraw.Draw(im)
        for i in range(5):
            yy = y + round(face.height * (.46 + i * .1))
            d.line([(x + 2, yy), (x + face.width - 2, yy + rng.integers(-3, 4))], fill=(206, 202, 196, 255), width=1)
    return im


def main():
    brick, deep = masonry((86, 78, 84), (112, 86, 74), (26, 12), seed=14), masonry((58, 54, 64), (72, 60, 62), (34, 16), seed=31)
    a = np.zeros((H, W, 3))
    # Pasillo y guarida.
    a[CEIL:FLOOR, :SPLIT] = surface(0, SPLIT, CEIL, FLOOR, brick)
    a[:CEIL, :SPLIT] = surface(0, SPLIT, 0, CEIL, deep, .5)
    a[HIGH:FLOOR, SPLIT:] = surface(SPLIT, W, HIGH, FLOOR, deep, .92)
    a[:HIGH, SPLIT:] = surface(SPLIT, W, 0, HIGH, deep, .42)
    # Suelo: losa y tierra húmeda.
    yy, xx = np.mgrid[FLOOR:H, 0:W].astype(float)
    ground = rgb(92, 84, 86) * (.62 + .5 * grain(xx / 9, yy / 5, 5))[..., None]
    ground = np.where((np.mod(xx, 118) < 2)[..., None], ground * .5, ground)
    wet = np.clip((noise(xx / 70, yy / 16, 9) - .56) * 5, 0, 1)[..., None]
    ground = ground * (1 - wet * .45) + np.array((54, 70, 88)) * wet * .45
    ground *= np.clip(1.06 - (yy - FLOOR) / 170, .35, 1.06)[..., None]
    ground[:3] = ground[:3] * 1.5
    ground[3:5] *= .5
    a[FLOOR:] = ground
    # Humedad, hollín y oscuridad hacia el techo.
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    stain = np.clip((noise(xx / 26, yy / 70, 3) * .7 + noise(xx / 9, yy / 34, 6) * .4 - .62) * 3, 0, 1)
    a *= (1 - .42 * stain)[..., None]
    a[HIGH:FLOOR, SPLIT:] *= np.linspace(.62, 1.06, FLOOR - HIGH)[:, None, None]
    img = Image.fromarray(a.clip(0, 255).astype('uint8')).convert('RGBA')
    # Hierros: arcos, tuberías y borde del techo.
    iron, rust, pale = paint((96, 92, 104), 0, rust=.5, seed=4), paint((132, 74, 54), 34, rust=.7, seed=8), paint((120, 114, 122), 28, rust=.35, seed=6)
    for part in range(3):
        x0 = part * 820
        sc = Scene(840, H, (0, FLOOR), yaw=0, pitch=6, **LOOK)
        sc.box((-10, 850), (200, 210), (0, 16), pale)
        sc.tube((-10, 178, 10), (850, 178, 10), 7, rust, sides=16)
        sc.tube((-10, 160, 8), (850, 160, 8), 4, iron, sides=12)
        for x in (205, 615):
            sc.box((x - 13, x + 13), (0, 200), (0, 14), pale)
            sc.box((x - 17, x + 17), (0, 12), (0, 18), iron)
            sc.box((x - 17, x + 17), (188, 200), (0, 18), iron)
        for x in range(60, 840, 132):
            sc.tube((x, 178, 10), (x + 9, 178, 10), 9.4, iron, sides=16)
        art = sc.finish(90, ink=(13, 11, 18)).crop((0, 0, min(820, SPLIT - x0), H))
        img.alpha_composite(art, (x0, 0))
    # La tela del fondo va detrás de los andamios y sus tirantes llegan a las paredes, al techo o al suelo.
    d = ImageDraw.Draw(img, 'RGBA')
    web(d, 3010, 236, 190, 0, math.tau, 25, 13, (206, 210, 222, 165), 1, .05)
    for a in np.linspace(.2, math.tau + .2, 9)[:-1]:
        cx, cy = math.cos(a), math.sin(a)
        far = min((SPLIT + 40 - 3010 if cx < 0 else W - 42 - 3010) / cx, (HIGH + 12 - 236 if cy < 0 else FLOOR - 236) / cy)
        d.line([(3010 + cx * 180, 236 + cy * 180), (3010 + cx * far, 236 + cy * far)], fill=(190, 194, 208, 120), width=1)
    sc = Scene(W - SPLIT, H, (0, FLOOR), yaw=0, pitch=6, **LOOK)
    for x in (8, W - SPLIT - 40):
        sc.box((x, x + 32), (0, 470), (0, 18), pale)
        sc.box((x - 6, x + 38), (0, 14), (0, 24), iron)
    sc.box((-10, W - SPLIT + 10), (458, 470), (0, 20), pale)
    sc.box((0, 40), (200, 212), (0, 24), iron)
    for x, y, w in LEDGES:
        x -= SPLIT
        h = 620 - y
        sc.box((x, x + w), (h - 12, h), (4, 26), paint((150, 104, 66), 22, rust=.4, seed=5))
        for k in (x + 14, x + w - 14):
            sc.line([(k, h - 12, 12), (k, 460, 12)], 1.8, iron)
    img.alpha_composite(sc.finish(90, ink=(13, 11, 18)), (SPLIT, 0))
    d = ImageDraw.Draw(img, 'RGBA')
    # Telas: pocas al entrar y cada vez más; al fondo, la grande.
    for x in range(120, SPLIT, 96):
        k = x / SPLIT
        if rng.random() < .25 + .75 * k:
            side = rng.random() < .5
            web(d, x, CEIL + 2, 34 + 70 * k * rng.uniform(.6, 1.1), .1 if side else 1.3, 1.6 if side else 3.0, 6, 5, (196, 200, 212, int(60 + 80 * k)))
    for x, a0, a1 in ((SPLIT + 44, 0, 1.5), (W - 46, 1.7, 3.14)):
        web(d, x, HIGH + 12, 210, a0, a1, 8, 9, (200, 204, 216, 140))
        web(d, x, FLOOR - 2, 120, -a1, -a0, 7, 6, (190, 194, 208, 110))
    # Capullos: los obreros que nunca salieron.
    for i, (x, tall, helmet) in enumerate([(1080, 62, 0), (1560, 74, 1), (1760, 66, 0), (2120, 80, 1), (2330, 70, 1), (2510, 84, 1), (2790, 74, 0), (2860, 92, 1), (3170, 90, 1), (3240, 70, 0), (3480, 88, 1)]):
        art = cocoon(tall, helmet, 40 + i)
        roof = CEIL if x < SPLIT else HIGH + 12
        y = roof + (26 if x < SPLIT else 70 + (i * 37) % 60)
        for k in (-6, 0, 7):
            d.line([(x + k, roof), (x + k // 3, y + art.height - tall + 4)], fill=(196, 198, 208, 200), width=1)
        img.alpha_composite(art, (x - art.width // 2, y))
    out = img.convert('RGB')
    out.save(HERE / 'guarida-arana.webp', quality=92, method=5)
    print(out.size, (HERE / 'guarida-arana.webp').stat().st_size)
    # Rejilla de ventilación: cerrada, temblando y caída; y capullo suelto que se abre.
    sheet = Image.new('RGBA', (3 * 88, 40))
    for i in range(3):
        sc = Scene(88, 40, (44, 14), yaw=0, pitch=-24, **LOOK)
        sc.box((-36, 36), (-3, 5), (-14, 14), flat(rgb(20, 18, 28)))
        for z in (-14, 12):
            sc.box((-38, 38), (-5, 5), (z, z + 4), pale)
        for x in (-38, 34):
            sc.box((x, x + 4), (-5, 5), (-14, 16), pale)
        if i < 2:
            for x in range(-28, 32, 10):
                sc.box((x, x + 4), (-6 - i * 2 * (x > 0), -2 - i * 2 * (x > 0)), (-11, 12), iron)
        sheet.paste(sc.finish(40, ink=(12, 10, 16)), (i * 88, 0))
    sheet.save(HERE.parent / 'sprites' / 'guarida-rejilla-3.webp', lossless=True)


if __name__ == '__main__':
    main()
