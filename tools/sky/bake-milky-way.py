"""Draws assets/sky/milky-way-*.jpg from the totals made by sum-gaia.py.

Usage: python3 tools/sky/bake-milky-way.py <folder with gaia-sums.npy>
Needs numpy, scipy, healpy and Pillow.

The maps are cylindrical, in galactic coordinates, with the galactic center in the
middle and longitude growing to the left. "light" holds brightness to the power
1/3; "color" holds the tint alone, at low resolution, because it changes slowly.
"""
import os, sys
import healpy as hp
import numpy as np
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'sky')
W, H, NSIDE = 8192, 4096, 2048
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def draw(sums):
    """Averages the sky pixels under each map pixel, two by two samples."""
    turn = hp.Rotator(coord=['G', 'C'])
    out = np.zeros((3, H, W), np.float32)
    lon = np.pi - (np.arange(W * 2) + .5) / (W * 2) * 2 * np.pi
    for top in range(0, H, 128):
        polar = (np.arange(top * 2, (top + 128) * 2) + .5) / (H * 2) * np.pi
        t, l = np.meshgrid(polar, lon, indexing='ij')
        at = hp.vec2pix(NSIDE, *(turn.mat @ np.array(hp.ang2vec(t.ravel(), l.ravel()).T)), nest=True)
        for k in range(3): out[k, top:top + 128] = sums[k][at].reshape(128, 2, W, 2).mean((1, 3))
    return out


def shrink(a, k): return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3))


def blur(a, px):
    k = 1
    while px / k > 4: k *= 2
    small = nd.gaussian_filter(shrink(a, k) if k > 1 else a, px / k, mode=('nearest', 'wrap'))
    if k == 1: return small
    big = nd.zoom(np.pad(small, ((0, 0), (2, 2)), 'wrap'), (k, k), order=1, grid_mode=True, mode='nearest')
    return big[:, 2 * k:-2 * k]


def calm(light, stars, wanted=2600):
    """Blurs each place only as much as it takes to gather enough stars to hide the grain."""
    out, level = None, None
    before = None
    for px in (0, .8, 1.5, 2.8, 5, 9, 16, 28):
        now = [blur(a, px) if px else a for a in light]
        gathered = blur(stars, max(px, 2)) * (1 if not px else 4 * np.pi * px * px)
        enough = smooth(.55, 1.1, gathered / wanted)
        if out is None: out, left = [a * enough for a in now], 1 - enough
        else:
            out = [o + a * left * enough for o, a in zip(out, now)]
            left = left * (1 - enough)
        before = now
    return [o + a * left for o, a in zip(out, before)]


if __name__ == '__main__':
    cache = os.path.join(sys.argv[1], 'gaia-drawn.npy')
    if os.path.exists(cache): drawn = np.load(cache)
    else:
        drawn = draw(np.load(os.path.join(sys.argv[1], 'gaia-sums.npy')))
        np.save(cache, drawn)
    blue, red = calm(drawn[:2], drawn[2])
    light = .45 * blue + .55 * red
    print('light percentiles', np.percentile(light[::4, ::4], [1, 25, 50, 75, 90, 99, 99.9, 100]))
    # Bring out the edges of the dust that the pixels soften a little.
    k = light / np.maximum(blur(light, 2.4), 1e-6)
    light = light * np.clip(k, .7, 1.4) ** .4
    peak = np.percentile(light[::4, ::4], 99.998)
    level = np.clip(light / peak, 0, 1) ** (1 / 3)
    grey = Image.fromarray((level * 255 + .5).astype(np.uint8))
    grey.save(f'{OUT}/milky-way-light-8k.jpg', quality=86, optimize=True)
    grey.resize((W // 2, H // 2), Image.LANCZOS).save(f'{OUT}/milky-way-light-4k.jpg', quality=88, optimize=True)
    ratio = np.log2(np.maximum(shrink(blur(red, 5), 8), 1e-6) / np.maximum(shrink(blur(blue, 5), 8), 1e-6))
    print('color percentiles', np.percentile(ratio, [1, 25, 50, 75, 90, 99]))
    # Blue-white for open sky, cream for the old stars of the bulge, amber where dust reddens them.
    stops = [(1.30, (.84, .91, 1.0)), (1.60, (1.0, .97, .93)), (2.20, (1.0, .87, .72)), (3.20, (1.0, .75, .54))]
    tint = np.stack([np.interp(ratio, [s[0] for s in stops], [s[1][k] for s in stops]) for k in range(3)], -1)
    Image.fromarray((tint.clip(0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/milky-way-color-1k.jpg', quality=92, subsampling=0)
