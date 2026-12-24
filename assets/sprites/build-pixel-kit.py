"""Personajes secundarios y retratos de radio, siempre a partir del reparto jugable.

Regla de estilo del juego: cabeza grande, cuerpo compacto, contorno negro grueso y
sombreado por bloques, como soldado-v2.png. Ningún personaje se dibuja aparte ni se
toma de ilustraciones con proporciones realistas: se viste y se recolorea a uno que
ya existe en la partida.

    python assets/sprites/build-pixel-kit.py

Genera:
  ines-carrera-6.webp      Inés, la mecánica de Quimera (carrera de seis pasos)
  nadia-carrera-6.webp     Nadia, la guardagujas del Expreso 13 (misma carrera)
  retratos-radio-v2.webp   retratos 64×64: una fila por personaje, boca cerrada / abierta
  rey-piedra-guardia.webp  el rey de piedra en reposo, para el plano de la cripta (misión 2)
"""
import colorsys
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
SIZE = 64
BACK, SCAN = (18, 34, 46, 255), (25, 48, 60, 255)


def sheet(name):
    image = Image.open(HERE / name).convert('RGBA')
    image.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return image


def cell(image, cols, rows, index):
    w, h = image.width / cols, image.height / rows
    c, r = index % cols, index // cols
    return image.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))


def recolor(image, rules, box=None):
    """rules: [(prueba(h, s, v, x, y), (tono, saturación, factor de luz))]. Conserva el sombreado."""
    out = image.copy()
    px = out.load()
    x0, y0, x1, y1 = box or (0, 0, out.width, out.height)
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            for test, (hue, sat, light) in rules:
                if test(h * 360, s, v, x, y):
                    nr, ng, nb = colorsys.hsv_to_rgb(hue / 360, sat, min(1, v * light))
                    px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
                    break
    return out


# ── Inés: la civil de la coleta con mono de trabajo ──
def ines(frame):
    image = cell(sheet('civiles-huyendo-v2.png'), 6, 4, 6 + frame)
    red = lambda h, s, v, x, y: (h > 338 or h < 12) and s > .45 and v > .18 and y > image.height * .42
    denim = lambda h, s, v, x, y: 190 < h < 250 and s > .16 and v > .14
    return recolor(image, [(red, (38, .82, 1.42)), (denim, (36, .74, 1.35))])


def nadia(frame):
    """Nadia, la guardagujas del Expreso 13: coleta oscura, chaqueta naranja y gorra de la estación."""
    source = sheet('civiles-huyendo-v2.png')
    image = cell(source, 6, 4, 6 + frame)
    jacket = lambda h, s, v, x, y: (h > 338 or h < 12) and s > .45 and v > .18 and y > image.height * .36
    denim = lambda h, s, v, x, y: 190 < h < 250 and s > .16 and v > .14
    hair = lambda h, s, v, x, y: 8 < h < 34 and s > .3 and v < .42 and y < image.height * .42
    out = alone(recolor(image, [(jacket, (22, .88, 1.75)), (denim, (222, .5, 1.0)), (hair, (246, .28, .8))]))
    worker = alone(cell(source, 6, 4, 12 + frame))
    wx, wy, *_ = worker.getbbox()
    cap = worker.crop((wx + 12, wy, wx + 126, wy + 41))
    mustard = lambda h, s, v, x, y: 28 < h < 52 and s > .5
    cap = recolor(cap, [(mustard, (222, .58, .74))])
    px = cap.load()
    for y in range(cap.height):
        for x in range(cap.width):
            r, g, b, a = px[x, y]
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            # Solo la gorra: fuera pelo, piel y cejas del original.
            if a and not (215 < h * 360 < 230 and s > .5) and (v > .24 or y < 34 and x > 20 and v > .1):
                px[x, y] = (0, 0, 0, 0)
    ox, oy, *_ = out.getbbox()
    out.alpha_composite(cap, (max(0, ox + 14), max(0, oy - 3)))
    return out


def alone(image):
    """Deja solo la figura mayor: las celdas vecinas asoman por los bordes."""
    alpha = image.getchannel('A').load()
    seen, best = set(), []
    for y in range(0, image.height, 3):
        for x in range(0, image.width, 3):
            if not alpha[x, y] or (x, y) in seen:
                continue
            stack, part = [(x, y)], []
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                part.append((cx, cy))
                for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= n[0] < image.width and 0 <= n[1] < image.height and n not in seen and alpha[n]:
                        seen.add(n)
                        stack.append(n)
            if len(part) > len(best):
                best = part
    out, src = Image.new('RGBA', image.size), image.load()
    dst = out.load()
    for spot in best:
        dst[spot] = src[spot]
    return out


def build_strip(who, name):
    frames = [alone(who(i)) for i in range(6)]
    boxes = [f.getbbox() for f in frames]
    top, bottom = min(b[1] for b in boxes), max(b[3] for b in boxes)
    left, right = min(b[0] for b in boxes), max(b[2] for b in boxes)
    strip = Image.new('RGBA', ((right - left) * 6, bottom - top))
    for i, frame in enumerate(frames):
        strip.paste(frame.crop((left, top, right, bottom)), (i * (right - left), 0))
    # El juego dibuja a los personajes mirando a la derecha.
    flipped = Image.new('RGBA', strip.size)
    for i in range(6):
        w = right - left
        flipped.paste(strip.crop((i * w, 0, i * w + w, strip.height)).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (i * w, 0))
    flipped.save(HERE / name, lossless=True, quality=100, method=6)
    return flipped


# ── Retratos ──
def card(face):
    base = Image.new('RGBA', (SIZE, SIZE), BACK)
    d = ImageDraw.Draw(base)
    for y in range(1, SIZE, 4):
        d.line((0, y, SIZE, y), fill=SCAN)
    base.alpha_composite(face)
    return base


def head(image, box):
    """Recorte cuadrado de la cabeza, reducido por vecino más cercano sobre bloques promediados."""
    face = image.crop(box)
    small = face.resize((SIZE, SIZE), Image.Resampling.BOX)
    alpha = small.getchannel('A').point(lambda a: 255 if a >= 120 else 0)
    flat = small.convert('RGB').quantize(56, dither=Image.Dither.NONE).convert('RGBA')
    flat.putalpha(alpha)
    return flat


MOUTH, TONGUE = (52, 16, 16, 255), (150, 46, 40, 255)


def speak(face, x, y, w=5, h=4):
    """Boca abierta sobre el rostro ya reducido, con la lengua en la última línea."""
    out = face.copy()
    d = ImageDraw.Draw(out)
    d.rectangle((x, y, x + w - 1, y + h - 1), fill=MOUTH)
    d.rectangle((x + 1, y + h - 1, x + w - 2, y + h - 1), fill=TONGUE)
    return out


def hush(face, box, skin, line):
    """Cierra una boca abierta: piel sobre el hueco y una línea para los labios."""
    out = face.copy()
    d = ImageDraw.Draw(out)
    d.rectangle(box, fill=skin)
    d.line((box[0] + 1, box[1] + 3, box[2] - 1, box[1] + 3), fill=line)
    return out


def nod(face):
    """Los que no enseñan la boca hablan con un cabeceo de un píxel."""
    out = Image.new('RGBA', face.size)
    out.alpha_composite(face, (0, 1))
    return out


CAPTAIN = (58, 24, 122, 88)
FOREMAN = (1866, 248, 1930, 312)


def portraits():
    """Una fila por voz: (boca cerrada, boca abierta). Las cajas encuadran la cabeza."""
    police = sheet('nueva-york-policias-soldados-v1.png')
    navy = lambda h, s, v, x, y: 195 < h < 260 and s > .22 and v < .72
    clear = lambda h, s, v, x, y: 180 < h < 260 and v >= .5
    olive = [(clear, (178, .55, 1.0)), (navy, (74, .46, 1.35))]
    vega = [recolor(cell(police, 4, 4, i), olive) for i in (4, 7)]
    # El escudo es del antidisturbios: Vega no lleva.
    for image, edge in zip(vega, (232, 207)):
        image.paste((0, 0, 0, 0), (edge, 94, image.width, image.height))
        image.paste((8, 12, 16, 255), (edge - 3, 104, edge, image.height))
    cap = cell(sheet('soldado-desembarco-v1.png'), 4, 2, 7)
    chief = cell(sheet('comandante-nueva-york-v1.png'), 4, 4, 0)
    crew = [cell(sheet('trabajadores-descanso-huida-v3.png'), 4, 4, i) for i in (4, 5)]
    wolf, black = sheet('lobo-patadas-v1.png'), sheet('lobo-negro-jefe-v1.png')
    woman = ines(0).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    officer = cell(police, 4, 4, 0)
    faces = [(vega[0], (136, 18, 264, 146)), (vega[1], (119, 14, 247, 142))]
    still = {
        'cap': (cap, (112, 48, 272, 208)),
        'capataz': (wolf, (60, 194, 200, 334)),
        'negro': (black, (88, 50, 268, 230)),
        'comandante': (chief, (78, 30, 208, 160)),
        'ines': (woman, (60, 18, 200, 158)),
        'policia': (officer, (126, 10, 256, 138)),
    }
    rows = [('vega', [card(head(i, b)) for i, b in faces])]
    for name, (image, box) in still.items():
        face = head(image, box)
        if name == 'cap':
            pair = face, speak(face, 40, 41)
        elif name == 'policia':
            pair = face, speak(face, 43, 44)
        elif name == 'ines':
            pair = hush(face, (31, 34, 38, 41), (246, 166, 108, 255), (120, 58, 40, 255)), face
        else:
            pair = face, nod(face)
        rows.append((name, [card(image) for image in pair]))
    rows.append(('obrero', [card(head(crew[0], (88, 8, 258, 178))), card(head(crew[1], (76, 8, 246, 178)))]))
    # Las voces de la misión 2 salen de sus propios jefes.
    king = cell(sheet('rey-piedra-v2.png'), 6, 5, 0)
    rotten = cell(sheet('rey-zombi-marcha-v4.png'), 6, 1, 5)
    herald = cell(sheet('zombi-electrico-v1.png'), 6, 6, 0)
    stone, flesh = head(king, (95, 62, 159, 126)), head(rotten, (180, 190, 308, 318))
    rows.append(('rey', [card(stone), card(nod(stone))]))
    rows.append(('reyvivo', [card(flesh), card(nod(flesh))]))
    rows.append(('voz', [card(shade(flesh, eye)) for eye in ((72, 150, 66, 255), (190, 255, 120, 255))]))
    storm = head(herald, (94, 13, 158, 77))
    rows.append(('heraldo', [card(storm), card(nod(storm))]))
    # El Centinela (misión 3): el visor se enciende al hablar.
    sentry = head(cell(sheet('mecha-aereo-v1.png'), 4, 3, 0), (100, 50, 190, 140))
    rows.append(('centinela', [card(visor(sentry, .62)), card(visor(sentry, 1.18))]))
    # El jefe del convoy (misión 4): el motorista de gafas y pañuelo rojo de la escolta.
    rider = sheet('enemigos-motorizados-v3.webp').transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    boss = head(rider, (rider.width - 306, 186, rider.width - 178, 314))
    rows.append(('convoy', [card(boss), card(nod(boss))]))
    # El Capitán del Abismo (misión 5): la gorra y la barba de su propia hoja de combate.
    deep = sheet('capitan-abismo-combate.webp')
    skipper = head(deep, CAPTAIN).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    rows.append(('capitan', [card(skipper), card(nod(skipper))]))
    # La megafonía del centro comercial (misión 6): su cámara de seguridad; el piloto se enciende al hablar.
    rows.append(('megafonia', [card(watcher(on)) for on in (False, True)]))
    # El Soberano del Vacío (misión 7): la cabeza de su propia hoja; al hablar abre las fauces.
    void = sheet('soberano-horror-v2.png')
    mask = lambda box: head(void.crop(box), (0, 0, box[2] - box[0], box[3] - box[1])).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    rows.append(('soberano', [card(mask(box)) for box in ((74, 134, 214, 274), (70, 590, 200, 720))]))
    # El Contramaestre (misión 9): el casco y el bigote de su propia hoja.
    worker = sheet('delta-contramaestre.webp')
    foreman = head(worker, FOREMAN).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    rows.append(('contramaestre', [card(foreman), card(nod(foreman))]))
    # Misión 10: el núcleo de la fortaleza, que se enciende al hablar, y una testigo del convoy.
    core = head(sheet('vehiculos-horizonte.webp'), (708, 512, 804, 608))
    rows.append(('cenit', [card(iris(core, .62)), card(iris(core, 1.3))]))
    witness = alone(cell(sheet('civiles-huyendo-v2.png'), 6, 4, 18)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    left, top, right, _ = witness.getbbox()
    talk = head(witness, (left + 34, top - 6, left + 164, top + 124))
    rows.append(('testigo', [card(hush(talk, (43, 40, 49, 46), (196, 130, 88, 255), (92, 44, 32, 255))), card(talk)]))
    # Fuga del Sol: el Notario, con la cabeza de su propia hoja.
    clerk = sheet('fuga-notario-8.webp')
    rows.append(('notario', [card(head(clerk, box)) for box in ((21, 7, 53, 39), (101, 86, 133, 118))]))
    # Expreso 13: Hollín y la guardagujas que habla desde la torre.
    driver = sheet('tren-maquinista.webp')
    dirty = head(driver, (28, 112, 76, 160))
    rows.append(('hollin', [card(dirty), card(nod(dirty))]))
    signal = nadia(0).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    left, top, right, _ = signal.getbbox()
    call = head(signal, (left + 56, top - 8, left + 186, top + 122))
    rows.append(('nadia', [card(hush(call, (33, 39, 40, 46), (246, 166, 108, 255), (120, 58, 40, 255))), card(call)]))
    # Puerto Cobalto: el Leviatán, con el visor apagado y encendido.
    rows.append(('comprador', [card(leviathan(on)) for on in (False, True)]))
    return rows


def leviathan(on):
    """La cabeza del Leviatán, con el mismo casco y visor que su modelo de puerto-jefe.js."""
    from modelo_pixel import Scene, flat, glow, paint
    steel, orange = paint((122, 132, 156), 15, rust=.25, seed=5), paint((226, 122, 48), 13, rust=.2, seed=8)
    dark = flat((44, 48, 62))
    sc = Scene(SIZE, SIZE, (31, 60), yaw=-26, pitch=6, scale=.92)
    sc.tube((0, -4, 0), (0, 8, 0), 13, dark, sides=16)
    sc.box((-23, 23), (4, 38), (-20, 20), steel, taper=5)
    sc.box((-18, 18), (4, 13), (18, 24), dark, taper=2)
    for x in (-13, -6, 1, 8):
        sc.box((x, x + 4), (5, 11), (24, 25), steel)
    sc.box((-6, 6), (36, 47), (-16, 18), orange, taper=3)
    for s in (-1, 1):
        sc.tube((s * 21, 20, -4), (s * 29, 20, -4), 7, dark, sides=14)
        sc.tube((s * 27, 24, -4), (s * 31, 50, -8), 3.4, orange, r2=1.2, sides=9)
    sc.box((-21, 21), (27, 31), (17, 25), orange)
    sc.box((-21, 21), (13, 16), (17, 25), orange)
    sc.box((-18, 18), (16, 27), (17, 23), glow((255, 176, 92)) if on else flat((112, 40, 30)))
    if on:
        sc.box((-15, 15), (20, 24), (23, 24), glow((255, 246, 214)))
    return sc.finish(56)


def watcher(on):
    """La cámara de seguridad del centro mira a quien escucha."""
    eye = cell(sheet('cine-camara-8.webp'), 8, 1, 0)
    eye = eye.crop(eye.getbbox())
    k = 58 / max(eye.size)
    small = eye.resize((round(eye.width * k), round(eye.height * k)), Image.Resampling.BOX)
    small.putalpha(small.getchannel('A').point(lambda a: 255 if a >= 120 else 0))
    out = Image.new('RGBA', (SIZE, SIZE))
    out.alpha_composite(small, ((SIZE - small.width) // 2, (SIZE - small.height) // 2 - 4))
    d = ImageDraw.Draw(out)
    d.rectangle((26, 53, 37, 60), fill=(8, 12, 16, 255))
    d.rectangle((28, 55, 35, 58), fill=(255, 72, 54, 255) if on else (84, 26, 22, 255))
    if on:
        d.rectangle((29, 55, 31, 56), fill=(255, 214, 200, 255))
    return out


def iris(face, light):
    """El ojo violeta del Cénit: solo cambia la luz del núcleo."""
    out, px = face.copy(), face.load()
    dst = out.load()
    for y in range(face.height):
        for x in range(face.width):
            r, g, b, a = px[x, y]
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if a and 235 < h * 360 < 335 and v > .3:
                dst[x, y] = tuple(min(255, round(n * light)) for n in (r, g, b)) + (a,)
    return out


def visor(face, light):
    """Atenúa o aviva solo los naranjas del visor y de los sensores."""
    glow = lambda h, s, v, x, y: (h < 58 or h > 345) and s > .5 and v > .35
    out, px = face.copy(), face.load()
    dst = out.load()
    for y in range(face.height):
        for x in range(face.width):
            r, g, b, a = px[x, y]
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if a and glow(h * 360, s, v, x, y):
                dst[x, y] = tuple(min(255, round(n * light)) for n in (r, g, b)) + (a,)
    return out


def shade(face, eye):
    """La voz bajo la tierra: solo la silueta coronada y los ojos, que se encienden al hablar."""
    out = Image.new('RGBA', face.size, (6, 11, 15, 255))
    out.putalpha(face.getchannel('A'))
    d = ImageDraw.Draw(out)
    d.rectangle((35, 27, 37, 28), fill=eye)
    d.rectangle((41, 27, 42, 28), fill=eye)
    return out


def build_king():
    king = cell(sheet('rey-piedra-v2.png'), 6, 5, 0)
    king.crop(king.getbbox()).save(HERE / 'rey-piedra-guardia.webp', lossless=True, quality=100, method=6)


if __name__ == '__main__':
    build_strip(ines, 'ines-carrera-6.webp')
    build_strip(nadia, 'nadia-carrera-6.webp')
    build_king()
    rows = portraits()
    page = Image.new('RGBA', (SIZE * 2, SIZE * len(rows)))
    for y, (name, pair) in enumerate(rows):
        for x, face in enumerate(pair):
            page.paste(face, (x * SIZE, y * SIZE))
    page.save(HERE / 'retratos-radio-v2.webp', lossless=True, quality=100, method=6)
    print([name for name, _ in rows])
