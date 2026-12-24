"""Esclusa del submarino (misión 05) en ocho fotogramas, a partir de la lámina naval.

    python assets/sprites/build-esclusa-abismo.py

Genera esclusa-abismo-8.webp, una fila de ocho celdas de 384×288 con el centro del aro en
(144, 144): cerrada, tres giros de la rueda, tres pasos de la puerta y abierta.
"""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
CELL, R = (384, 288), 144


def hard(image):
    image = image.convert('RGBA')
    image.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return image


def disc(image, center, radius):
    mask = Image.new('L', image.size, 0)
    x, y = center
    ImageDraw.Draw(mask).ellipse((x - radius, y - radius, x + radius, y + radius), fill=255)
    out = Image.new('RGBA', image.size, (0, 0, 0, 0))
    out.paste(image, (0, 0), mask)
    return Image.composite(out, Image.new('RGBA', image.size, (0, 0, 0, 0)), image.getchannel('A'))


def place(image, ring_width):
    """Centra el aro de la izquierda de la figura en (R, R)."""
    cell = Image.new('RGBA', CELL, (0, 0, 0, 0))
    cell.alpha_composite(image, (R - ring_width // 2, R - image.height // 2))
    return cell


def build():
    naval = hard(Image.open(HERE / 'enemigos-marinos-v1.png'))
    w, h = naval.size
    top = round(h * 2 / 3)
    shut = naval.crop((round(w * .4), top, round(w * .59), h))
    wide = naval.crop((round(w * .595), top, round(w * .85), h))
    shut, wide = shut.crop(shut.getbbox()), wide.crop(wide.getbbox())
    ring = shut.width
    closed, opened = place(shut, ring), place(wide, ring)
    center = (R, R)
    frames = [closed]
    # La rueda central gira por su eje; el aro y la puerta no se mueven.
    wheel = disc(closed, center, 42)
    for turn in (30, 60, 90):
        frame = closed.copy()
        frame.alpha_composite(disc(wheel.rotate(-turn, Image.Resampling.NEAREST, center=center), center, 42))
        frames.append(frame)
    # El hueco sale de la lámina abierta; la puerta gira sobre la bisagra de la derecha.
    hole = 88
    frame_only = closed.copy()
    frame_only.paste((0, 0, 0, 0), (0, 0), Image.new('L', CELL, 0))
    inside = disc(opened, center, hole)
    door = disc(closed, center, hole + 6).crop((R - hole - 6, R - hole - 6, R + hole + 6, R + hole + 6))
    for part in (.74, .4, .12):
        frame = frame_only.copy()
        dark = Image.new('RGBA', CELL, (0, 0, 0, 0))
        ImageDraw.Draw(dark).ellipse((R - hole, R - hole, R + hole, R + hole), fill=(6, 12, 20, 255))
        frame.alpha_composite(dark)
        frame.alpha_composite(inside)
        # La parte del hueco que tapaba la puerta abierta queda en sombra.
        shade = Image.new('RGBA', CELL, (0, 0, 0, 0))
        ImageDraw.Draw(shade).rectangle((R + 56, 0, CELL[0], CELL[1]), fill=(9, 17, 26, 255))
        frame.alpha_composite(disc(shade, center, hole - 2))
        slim = door.resize((max(6, round(door.width * part)), door.height), Image.Resampling.NEAREST)
        frame.alpha_composite(slim, (R + hole + 6 - slim.width, R - hole - 6))
        frames.append(frame)
    frames.append(opened)
    page = Image.new('RGBA', (CELL[0] * len(frames), CELL[1]))
    for i, frame in enumerate(frames):
        page.paste(frame, (i * CELL[0], 0))
    page.save(HERE / 'esclusa-abismo-8.webp', lossless=True, quality=100, method=6)
    print(ring, shut.size, wide.size, page.size)


if __name__ == '__main__':
    build()
