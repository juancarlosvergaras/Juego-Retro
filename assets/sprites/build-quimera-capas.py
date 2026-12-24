"""Capas del puerto de Quimera: separa las fachadas pintadas del cielo, el agua y el remolcador.

    python assets/sprites/build-quimera-capas.py

  ../worlds/quimera-fachadas.webp   las dos franjas de quimera-puerto-dique.webp con el fondo transparente
  quimera-remolcador.webp           remolcador y bolardos recortados de la primera franja
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
WORLDS = HERE.parent / 'worlds'
source = Image.open(WORLDS / 'quimera-puerto-dique.webp').convert('RGB')
W, H = source.width, source.height // 2
rgb = np.array(source).astype(int)


def area(*polygons, top=0):
    mask = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(mask)
    for p in polygons:
        d.polygon(p, fill=255)
    return np.array(mask) > 0


def dusk(a):
    """Tonos del cielo, el agua y la ciudad lejana: azul o morado por encima del verde."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return ((b > g * 1.32 + 6) & (b >= r * .93)) | ((b > 96) & (b > g * 1.42) & (r > g * 1.3))


def clean(mask, size=3):
    """Quita motas sueltas sin comerse barandillas ni cables."""
    im = Image.fromarray((mask * 255).astype(np.uint8))
    return np.array(im.filter(ImageFilter.MedianFilter(size))) > 127


def islands(keep, least):
    """Borra las manchas opacas menores que `least` píxeles."""
    keep, seen = keep.copy(), np.zeros_like(keep)
    for y, x in zip(*np.nonzero(keep)):
        if seen[y, x]:
            continue
        seen[y, x], group, stack = True, [(y, x)], [(y, x)]
        while stack:
            a, b = stack.pop()
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < H and 0 <= d < W and keep[c, d] and not seen[c, d]:
                    seen[c, d] = True
                    group.append((c, d))
                    stack.append((c, d))
        if len(group) < least:
            for a, b in group:
                keep[a, b] = False
    return keep


# ── Franja 1: lonja. El hueco va del toldo azul a la caseta de madera ──
top = rgb[:H]
hollow = area([(776, 0), (1660, 0), (1652, 30), (1572, 58), (1572, 76), (1524, 126), (1540, 132), (1540, 196), (1518, 200), (1508, 249), (920, 249), (920, 228), (890, 228),
               (888, 148), (897, 134), (893, 108), (884, 98), (828, 88), (776, 70)])
tug = area([(1062, 252), (1108, 206), (1114, 176), (1124, 168), (1150, 158), (1222, 58), (1236, 12), (1262, 12), (1272, 52), (1306, 84), (1306, 50), (1328, 50), (1330, 86), (1338, 0), (1350, 0), (1356, 66),
            (1384, 158), (1396, 164), (1396, 190), (1440, 192), (1456, 208), (1452, 220), (1486, 252)])
posts = area([(954, 268), (954, 246), (962, 240), (956, 230), (962, 222), (988, 222), (996, 232), (992, 242), (1006, 252), (1008, 268)],
             [(1098, 268), (1098, 246), (1106, 240), (1100, 230), (1106, 222), (1132, 222), (1140, 232), (1136, 242), (1150, 252), (1152, 268)],
             [(1408, 268), (1408, 246), (1416, 240), (1410, 230), (1416, 222), (1442, 222), (1450, 232), (1446, 242), (1462, 252), (1464, 268)])
far = dusk(top)
blue = (top[..., 2] > top[..., 0] * 1.12) & (top[..., 2] > top[..., 1] * 1.15)
boat = tug & ~(far & ~area([(1118, 176), (1456, 206), (1444, 250), (1144, 250)], [(1212, 128), (1316, 128), (1316, 200), (1212, 190)], [(1328, 168), (1394, 168), (1394, 206), (1328, 206)]))
boat |= area([(1301, 100), (1303, 90), (1328, 90), (1329, 100), (1328, 190), (1304, 190)], [(1313, 60), (1324, 60), (1324, 92), (1313, 92)], [(1308, 53), (1318, 49), (1326, 53), (1326, 60), (1308, 60)])
boat &= ~area([(1056, 180), (1111, 180), (1111, 256), (1056, 256)], [(1455, 200), (1492, 200), (1492, 256), (1455, 256)])
# Entre las jarcias quedan ventanas y luces de la otra orilla.
glint = (top[..., 0] > 150) & (top[..., 2] < 120)
boat &= ~(glint & area([(1062, 252), (1108, 206), (1116, 178), (1130, 250)], [(1150, 158), (1212, 70), (1212, 160)], [(1356, 60), (1420, 60), (1420, 188), (1396, 188), (1396, 150), (1356, 150)]))
clear1 = hollow & ~posts & ~(~far & area([(776, 0), (930, 0), (930, 130), (776, 130)]) & area([(776, 60), (900, 84), (900, 130), (776, 130)]))
clear1 |= area([(690, 0), (780, 0), (780, 84), (690, 44)], [(1560, 0), (1690, 0), (1690, 80), (1560, 80)], [(1490, 60), (1580, 60), (1536, 136), (1490, 136)], [(1492, 190), (1532, 190), (1524, 252), (1492, 252)], [(880, 84), (912, 84), (912, 150), (880, 150)]) & far & (top[..., 2] > 50)
clear1 |= posts & blue
clear1 |= area([(776, 60), (870, 60), (870, 84), (776, 72)]) & (top[..., 0] > 140)

# ── Franja 2: dique. Huecos del puente y cielo entre las barandillas ──
low = rgb[H:]
farlow = dusk(low)
gaps = area([(362, 96), (568, 96), (576, 184), (570, 246), (366, 246), (364, 184)], [(664, 96), (826, 96), (834, 184), (828, 246), (662, 246), (660, 184)], [(924, 96), (1018, 96), (1008, 110), (1008, 246), (920, 246), (920, 184)])
rail = area([(300, 218), (1030, 218), (1030, 225), (300, 225)], *[[(x - 5, 214), (x + 6, 214), (x + 6, 250), (x - 5, 250)] for x in (316, 394, 469, 528, 611, 695, 769, 851, 895, 970, 1025)])
yellow = (low[..., 0] > low[..., 2] * 1.25) & (low[..., 0] > 40)
shade = low.max(2) < 46
sky = area([(0, 0), (1100, 0), (1100, 50), (0, 50)], [(200, 92), (278, 92), (278, 200), (244, 160)], [(284, 100), (344, 100), (344, 184), (284, 184)], [(592, 100), (656, 100), (656, 184), (592, 184)], [(852, 100), (912, 100), (912, 184), (852, 184)])
clear2 = (gaps & ~(rail & (yellow | shade))) | (sky & farlow)
clear2 |= area([(1100, 0), (1640, 0), (1640, 110), (1100, 110)]) & farlow & (low[..., 2] > 84)
clear2 |= area([(340, 92), (372, 92), (372, 190), (340, 190)], [(560, 92), (592, 92), (592, 190), (560, 190)], [(652, 92), (670, 92), (670, 190), (652, 190)], [(820, 92), (852, 92), (852, 190), (820, 190)], [(910, 92), (930, 92), (930, 190), (910, 190)], [(1000, 92), (1026, 92), (1026, 130), (1000, 130)]) & (farlow & (low[..., 2] > 62) | (low[..., 0] > 140) & (low[..., 2] > 84) & (low[..., 1] < 130))

# Las barandillas del puente se pierden entre tonos parecidos: se repasan enteras.
for y0, y1, tone in ((23, 26, (96, 52, 60)), (37, 39, (74, 40, 52))):
    clear2[y0:y1, 0:1066] = False
    low[y0:y1, 0:1066] = np.where((low[y0:y1, 0:1066].max(2) > 118)[..., None] | farlow[y0:y1, 0:1066, None], tone, low[y0:y1, 0:1066])
alpha = np.vstack([islands(~(clean(clear1) | (clear1 & far)), 60), islands(~(clear2 & (clean(clear2) | farlow)), 60)])
out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(WORLDS / 'quimera-fachadas.webp', 'WEBP', quality=94, alpha_quality=100, method=6)
boat = islands(clean(boat) | (boat & ~far), 24)
cut = np.dstack([top, boat * 255]).astype(np.uint8)[0:256, 1056:1492]
Image.fromarray(cut, 'RGBA').save(HERE / 'quimera-remolcador.webp', 'WEBP', lossless=True, method=5)
for f in (WORLDS / 'quimera-fachadas.webp', HERE / 'quimera-remolcador.webp'):
    print(f.name, Image.open(f).size, f.stat().st_size)
