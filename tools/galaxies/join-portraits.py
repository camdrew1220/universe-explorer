"""Joins the pictures from portraits.mjs into one: python3 join-portraits.py <folder> <tile> <id> ..."""

import os, sys
import numpy as np
from PIL import Image

folder, tile, ids = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ACROSS = 4
out = os.path.join(os.path.dirname(__file__), '../../assets/galaxies/portraits.webp')
rows = -(-len(ids) // ACROSS)
sheet = np.zeros((rows * tile, ACROSS * tile, 3), 'u1')
y, x = np.mgrid[0:tile, 0:tile]
edge = np.maximum(abs(x + 0.5 - tile / 2), abs(y + 0.5 - tile / 2)) / (tile / 2)
fade = np.clip((0.97 - edge) / 0.12, 0, 1)[..., None]  # so that no tile shows its own edge
for n, name in enumerate(ids):
    a = np.asarray(Image.open(f'{folder}/{name}.png').convert('RGB').resize((tile, tile), Image.BOX), 'f4') / 255
    light = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    light = np.maximum(light - np.percentile(light, 2, axis=(0, 1)) - 0.0004, 0) * fade
    if name == 'cartwheel':  # its companions lie partly outside the picture
        light *= np.clip((1.02 - np.hypot(x + 0.5 - tile / 2, y + 0.5 - tile / 2) / (tile / 2)) / 0.1, 0, 1)[..., None]
    row, column = divmod(n, ACROSS)
    sheet[row * tile : (row + 1) * tile, column * tile : (column + 1) * tile] = np.clip(
        np.sqrt(light) * 255 + 0.5, 0, 255
    )
Image.fromarray(sheet).save(out, quality=88, method=6)
print(out, os.path.getsize(out), sheet.shape)
