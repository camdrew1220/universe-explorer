"""Bakes the maps in assets/worlds/ from the public sources listed in CREDITS.md.

Usage: python3 tools/worlds/bake-maps.py <source folder> [body ...]
Needs numpy, scipy and Pillow. Only for making the maps again; the app never runs this.

Every output is a cylindrical map with longitude 0 in the middle and east to the
right. Color maps hold relative brightness; MAPS in src/worlds/looks.js scales them
to each world's measured albedo. "-n" maps hold ground slope (east in red, north in
green, 0.5 = flat, full range +-0.8), at true relief unless marked as estimated.
"""
import os, sys, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'worlds')
TAU = 2 * np.pi

# ---------- helpers ----------

lin = lambda s: np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= 0.0031308, l * 12.92, 1.055 * np.maximum(l, 1e-9) ** (1 / 2.4) - 0.055)
luma = lambda c: c @ np.array([0.2126, 0.7152, 0.0722], np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
half_turn = lambda a: np.roll(a, a.shape[1] // 2, 1)


def picture(name, width=4096):
    """An sRGB picture as linear light."""
    image = Image.open(os.path.join(SRC, name)).convert('RGB')
    if image.width != width: image = image.resize((width, width // 2), Image.LANCZOS)
    return lin(np.asarray(image, np.float32) / 255).astype(np.float32)


def raw(name): return np.load(os.path.join(SRC, name + '.npy'))


def resize(a, w):
    if a.shape[1] == w: return a
    bands = a if a.ndim == 3 else a[..., None]
    out = [np.asarray(Image.fromarray(bands[..., k].astype(np.float32)).resize((w, w // 2), Image.BICUBIC)) for k in range(bands.shape[2])]
    return np.stack(out, -1) if a.ndim == 3 else out[0]


def blur(a, px):
    """Gaussian blur; wide ones run on a smaller copy."""
    k = 1
    while px / k > 6: k *= 2
    small = resize(a, a.shape[1] // k) if k > 1 else a
    s = px / k
    small = nd.gaussian_filter(small, (s, s) + (0,) * (a.ndim - 2), mode=('nearest', 'wrap') + ('nearest',) * (a.ndim - 2))
    return resize(small, a.shape[1]) if k > 1 else small


def fill(a, hole, detail=None):
    """Fills unmapped ground from its surroundings, coarse to fine, plus made-up detail."""
    bands = a if a.ndim == 3 else a[..., None]
    levels = [(np.where(hole[..., None], 0, bands), (~hole).astype(np.float32)[..., None])]
    while levels[-1][0].shape[0] > 2:
        c, w = levels[-1]
        box = lambda x: x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).sum((1, 3))
        cs, ws = box(c * w), box(w)
        levels.append((cs / np.maximum(ws, 1e-6), np.minimum(ws, 1)))
    c = levels[-1][0]
    for fine, w in reversed(levels[:-1]):
        up = nd.gaussian_filter(np.repeat(np.repeat(c, 2, 0), 2, 1), (1, 1, 0), mode=('nearest', 'wrap', 'nearest'))
        c = fine * w + up * (1 - w)
    if detail is not None: c = c * (1 + detail[..., None])
    edge = np.clip(nd.distance_transform_edt(~hole) / 40, 0, 1)[..., None]
    out = np.where(hole[..., None], c, mix(c, bands, edge) if detail is None else bands)
    return out if a.ndim == 3 else out[..., 0]


def sphere(w):
    lon = (np.arange(w) + 0.5) / w * TAU - np.pi
    lat = np.pi / 2 - (np.arange(w // 2) + 0.5) / (w // 2) * np.pi
    lon, lat = np.meshgrid(lon.astype(np.float32), lat.astype(np.float32))
    return lon, lat, np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)])


def noise(p, freq, seed, octaves=5, gain=0.5, ridged=False):
    """Fractal 3D noise at points p, about -1 to 1, seamless on a sphere."""
    rng = np.random.default_rng(seed)
    cube = rng.random((48, 48, 48)).astype(np.float32) * 2 - 1
    total, amp, norm = np.zeros(p.shape[1:], np.float32), 1.0, 0.0
    for k in range(octaves):
        q = p * freq * 2.03 ** k + rng.random(3)[:, None, None] * 48
        n = nd.map_coordinates(cube, [c.ravel() for c in q], order=2, mode='grid-wrap', prefilter=False).reshape(p.shape[1:]) * 1.9
        total += amp * ((1 - 2 * np.abs(n)) if ridged else n)
        norm += amp
        amp *= gain
    return total / norm


def craters(w, count, seed, small, large, fresh=0.12, power=2.0, depth=0.18):
    """Height in crater radii-relative units (radians) and bright-ray strength."""
    rng = np.random.default_rng(seed)
    height, rays = np.zeros((w // 2, w), np.float32), np.zeros((w // 2, w), np.float32)
    px = TAU / w
    u = rng.random(count)
    size = (small ** -power + u * (large ** -power - small ** -power)) ** (-1 / power)
    for r in np.sort(size)[::-1]:
        lat0, lon0 = np.arcsin(rng.uniform(-1, 1)), rng.uniform(-np.pi, np.pi)
        is_fresh = rng.random() < fresh
        reach = r * (5 if is_fresh else 2.2)
        y0, y1 = max(0, int((np.pi / 2 - lat0 - reach) / px)), min(w // 2, int((np.pi / 2 - lat0 + reach) / px) + 2)
        span = min(w // 2, int(reach / max(np.cos(min(abs(lat0) + reach, 1.55)), 0.02) / px) + 2)
        xs = np.arange(int((lon0 + np.pi) / px) - span, int((lon0 + np.pi) / px) + span)
        lat = np.pi / 2 - (np.arange(y0, y1) + 0.5) * px
        dlon = (xs + 0.5) * px - np.pi - lon0
        cosd = np.sin(lat0) * np.sin(lat)[:, None] + np.cos(lat0) * np.cos(lat)[:, None] * np.cos(dlon)[None]
        d = np.arccos(np.clip(cosd, -1, 1)) / r
        bowl = np.where(d < 1, d ** 2.6 - 1, 0) * depth
        rim = 0.05 * np.exp(-((d - 1) / 0.18) ** 2) + np.where(d > 1, 0.05 * np.maximum(d, 1) ** -3.5, 0.0)
        peak = 0.05 * np.exp(-(d / 0.16) ** 2) if r > 0.05 else 0
        old = rng.uniform(0.35, 1)
        block = np.ix_(range(y0, y1), xs % w)
        inside = np.clip(1 - d / 0.95, 0, 1) ** 0.3 * 0.6
        level0 = height[min(w // 2 - 1, int((np.pi / 2 - lat0) / px)), int((lon0 + np.pi) / px) % w]  # dig from the local ground
        bowl = bowl * min(1, (0.03 / r) ** 0.4)  # wide craters are shallower for their size
        height[block] = mix(height[block], level0, inside) + (bowl + rim * smooth(2.2, 1.2, d) + peak) * r * old
        if is_fresh:
            angle = np.arctan2(dlon[None] * np.cos(lat0), lat[:, None] - lat0)
            streak = 0.55 + 0.45 * np.sin(angle * rng.integers(7, 15) + 3 * np.sin(angle * 3 + rng.random() * 6))
            rays[block] = np.maximum(rays[block], np.exp(-d * 0.9) * mix(1, streak, smooth(0.8, 2, d)) * smooth(5, 2, d))
    return height, rays


# ---------- output ----------

def save(name, rgb, width, quality=84):
    rgb = np.clip(srgb(np.clip(rgb, 0, 1)), 0, 1)
    if rgb.ndim == 2: rgb = np.repeat(rgb[..., None], 3, 2)
    image = Image.fromarray((resize(rgb, width).clip(0, 1) * 255 + 0.5).astype(np.uint8))
    while True:
        image.save(f'{OUT}/{name}-{image.width // 1024}k.webp', quality=quality, method=5)
        if image.width <= 1024: break
        image = image.resize((image.width // 2, image.height // 2), Image.LANCZOS)


def save_slopes(name, east, north, width):
    pack = np.stack([east, north, np.zeros_like(east)], -1)
    pack = resize(pack, width) if pack.shape[1] != width else pack
    while True:
        image = Image.fromarray(((0.5 + pack / 1.6).clip(0, 1) * 255 + 0.5).astype(np.uint8))
        image.save(f'{OUT}/{name}-n-{width // 1024}k.jpg', quality=88 if width > 2048 else 90, subsampling=0, optimize=True)
        if width <= 1024: break
        width //= 2
        pack = pack.reshape(width // 2, 2, width, 2, 3).mean((1, 3))


def slopes(height, radius=1.0):
    """Ground slope from height in the same unit as radius."""
    h, w = height.shape
    lat = np.pi / 2 - (np.arange(h) + 0.5) / h * np.pi
    step = TAU / w * radius
    east = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * step * np.maximum(np.cos(lat), 0.04)[:, None])
    north = -np.gradient(height, axis=0) / step
    return east.astype(np.float32), north.astype(np.float32)


def estimated(name, gray, width=2048, strength=0.10):
    """Relief guessed from brightness, for worlds with no height map."""
    g = resize(gray, width)
    g = np.log(np.maximum(g, 0.02))
    band = blur(g, 0.8) - blur(g, 12)
    band /= max(np.percentile(np.abs(band), 95), 1e-3)
    east, north = slopes(band * TAU / width)
    lat = np.abs(np.linspace(90, -90, width // 2))[:, None]
    k = strength * smooth(84, 70, lat) / 0.35
    save_slopes(name, east * k, north * k, width)


def level(gray, percentile=99.5, top=0.85):
    return gray / np.nanpercentile(gray[::4, ::4], percentile) * top


def ramp(x, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(x, xs, [s[1][k] for s in stops]) for k in range(3)], -1).astype(np.float32)


def flatten(gray, px, amount=0.8):
    """Evens out brightness differences between the photos in a mosaic."""
    wide = blur(gray, px)
    return gray * mix(1, np.mean(wide) / np.maximum(wide, 1e-3), amount)


# ---------- worlds with real maps ----------

def moon():
    g = lin(raw('moon_c') / 255)
    save('moon', level(g), 4096)
    e, n = slopes(raw('moon_h') * 0.0005, 1737.4)
    save_slopes('moon', e, n, 4096)


def mercury():
    c = raw('mercury_c'); hole = np.isnan(c[..., 0]); lon, lat, p = sphere(4096)
    c = fill(np.nan_to_num(c) / 255, hole, noise(p, 60, 2, 4) * 0.12)
    g = luma(c)
    g = mix(g, blur(g, 5), smooth(70, 80, np.abs(np.degrees(lat))) * 0.7)
    tint = blur(c, 6) / np.maximum(blur(g, 6), 0.02)[..., None]
    save('mercury', level(lin(g))[..., None] * mix(np.array([1.0, 0.95, 0.88]), tint, 0.22).astype(np.float32), 4096)
    e, n = slopes(half_turn(raw('mercury_h')) * 0.0005, 2439.4)
    save_slopes('mercury', e, n, 4096)


def mars():
    c = raw('mars_c') / 255
    g = lin(c[..., 0])
    ice = smooth(0.34, 0.62, c[..., 2])
    ground = ramp(g / np.percentile(g[::4, ::4], 97), [(0, (.035, .024, .02)), (.25, (.12, .066, .044)), (.6, (.34, .175, .088)), (1, (.56, .315, .16)), (1.4, (.72, .48, .30))])
    own = lin(c) * 0.62
    out = mix(mix(ground, own, 0.18), np.array([0.92, 0.88, 0.84], np.float32) * (0.55 + 0.45 * g / g.max())[..., None], ice[..., None])
    save('mars', out, 4096)
    e, n = slopes(raw('mars_h') * 0.001, 3389.5)
    save_slopes('mars', e, n, 4096)


def io():
    c = lin(raw('io_c') / 255); g = luma(c)
    save('io', level(mix(g[..., None], c, 1.0) * np.array([1.0, 0.95, 0.90], np.float32)), 4096)
    estimated('io', g, strength=0.07)


def europa():
    a = raw('europa_c'); hole = np.isnan(a); _, _, p = sphere(4096)
    g = half_turn(fill(np.nan_to_num(a) / 255, hole, noise(p, 40, 5, 5) * 0.10))
    wide = blur(g, 14)
    stain = np.clip((np.percentile(wide, 85) - wide) * 1.7 + (wide - g) * 2.4, 0, 1)
    save('europa', level(lin(g), 99)[..., None] * mix(np.array([.98, .97, .94]), np.array([.92, .66, .44]), smooth(0, .7, stain)[..., None]).astype(np.float32), 4096)
    estimated('europa', g, 2048, 0.09)


def ganymede():
    c = raw('ganymede_c'); hole = np.isnan(c[..., 0]); _, _, p = sphere(4096)
    c = half_turn(fill(np.nan_to_num(c) / 255, hole, noise(p, 40, 6, 5) * 0.12))
    g = lin(luma(c)); x = g / np.percentile(g[::4, ::4], 98)
    tone = ramp(x, [(0, (.03, .025, .02)), (.3, (.24, .195, .15)), (.6, (.50, .44, .37)), (1, (.84, .81, .76)), (1.6, (1, .99, .97))])
    save('ganymede', mix(tone, lin(c) / np.percentile(g[::4, ::4], 98) * .8, 0.2), 4096)
    estimated('ganymede', g, 2048)


def callisto():
    a = raw('callisto_c'); hole = np.isnan(a) | (a < 3); _, _, p = sphere(4096)
    g = half_turn(fill(np.nan_to_num(a) / 255, hole, noise(p, 60, 7, 5) * 0.25))
    g = flatten(g, 260, 0.55); g = lin(g); x = g / np.percentile(g[::4, ::4], 99.3)
    save('callisto', ramp(x, [(0, (.035, .028, .022)), (.25, (.20, .165, .13)), (.6, (.47, .41, .35)), (1, (.86, .82, .77))]), 4096)
    estimated('callisto', g, 2048, 0.13)


def ceres():
    a = raw('ceres_c'); hole = np.isnan(a); lon, lat, p = sphere(4096)
    g = half_turn(fill(np.nan_to_num(a) / 255, hole, noise(p, 60, 8, 5) * 0.2))
    h = half_turn(raw('ceres_h')) * 0.001
    ellipsoid = 482.0 * 445.9 / np.sqrt((445.9 * np.cos(lat)) ** 2 + (482.0 * np.sin(lat)) ** 2) - 470
    # The photo mosaic is mostly slope shading, so soften it and keep true bright spots.
    bright = smooth(0.80, 0.97, g) * smooth(75, 60, np.abs(np.degrees(lat)))
    dust = noise(p, 3, 81, 5) * 0.12
    flat = 0.30 * (1 + dust) * (1 + 0.55 * (g - blur(g, 30)))
    save('ceres', flat + bright * 0.6, 4096)
    e, n = slopes(h - ellipsoid, 470)
    save_slopes('ceres', e, n, 4096)


def pluto():
    c = half_turn(picture('pluto-4k.jpg')); g = lin(half_turn(np.nan_to_num(raw('pluto_g'))) / 255)
    hole = nd.binary_dilation(half_turn(np.isnan(raw('pluto_g'))), iterations=12) | (luma(blur(c, 2)) < 0.004)
    _, lat, p = sphere(4096)
    y = luma(c); c = c * np.clip(mix(1, g / np.maximum(blur(g, 6), .01), 0.35), .6, 1.5)[..., None]
    c = fill(c, hole, noise(p, 9, 9, 7, .6) * 0.45)
    save('pluto', level(mix(luma(c)[..., None], c, 0.78) * np.array([1.0, .975, .93], np.float32)), 4096)
    h = half_turn(raw('pluto_h')) * 0.001; hh = np.isnan(h)
    made, _ = craters(2048, 1500, 91, 0.006, 0.12); _, _, q = sphere(2048)
    h = np.where(hh, 0, h); soft = np.clip(nd.distance_transform_edt(hh) / 30, 0, 1)
    h = mix(h - 0, made * 1188 * 0.35 + noise(q, 8, 92, 6) * 1.0, soft)
    e, n = slopes(blur(h, 0.7), 1188.3); jump = nd.binary_dilation(hh, iterations=4) & ~nd.binary_erosion(hh, iterations=12)
    save_slopes('pluto', np.where(jump, blur(np.where(jump, 0, e), 3), e), np.where(jump, blur(np.where(jump, 0, n), 3), n), 2048)


def charon():
    a = raw('charon_c'); hole = nd.binary_dilation(np.isnan(a), iterations=10); lon, lat, p = sphere(4096)
    made, rays = craters(4096, 2600, 95, 0.006, 0.12)
    e, n = slopes(made)
    g = fill(np.nan_to_num(a) / 255, hole, noise(p, 7, 10, 6, .6) * 0.2 + (e - n) * 0.35)
    g = level(lin(np.clip(g, 0.05, 1)), 99.5)
    # The side facing Pluto was only seen from far away. Its blotches are blur, so calm them.
    sharp = smooth(.25, .8, blur(np.abs(g - blur(g, 2)), 60) / np.percentile(np.abs(g - blur(g, 2))[::4, ::4], 75))
    calm = blur(g, 60) * (1 + noise(p, 6, 97, 7, .6) * .22 + (e - n) * .5) + .15 * (g - blur(g, 60))
    g = np.maximum(mix(calm, g, sharp), 0.10)
    pole = smooth(58, 82, np.degrees(lat) + noise(p, 4, 96, 4) * 9)
    tint = mix(np.array([1, .97, .94]), np.array([.72, .47, .36]), pole[..., None] * 0.85)
    save('charon', g[..., None] * tint.astype(np.float32), 4096)
    estimated('charon', g, 2048, 0.14)


def triton():
    c = lin(np.nan_to_num(raw('triton_c')) / 255); hole = nd.binary_dilation(np.isnan(raw('triton_c')[..., 0]), iterations=12)
    _, lat, p = sphere(4096)
    c = fill(c, hole, noise(p, 9, 11, 7, .65) * 0.4)
    g = luma(c); x = g / np.percentile(g[::4, ::4], 97)
    tone = ramp(x, [(0, (.10, .075, .06)), (.35, (.36, .285, .25)), (.7, (.72, .635, .595)), (1.1, (.93, .88, .86)), (1.5, (1, .97, .96))])
    save('triton', tone, 4096)
    estimated('triton', g, 2048, 0.10)


def saturn_moon(name, chroma, turn=True, tint=(1, 1, 1), strength=0.12):
    c = picture(f'{name}-4k.jpg')
    if turn: c = half_turn(c)
    g = luma(c)
    save(name, level(mix(g[..., None], c, chroma) * np.array(tint, np.float32), 99.7), 4096)
    estimated(name, g, 2048, strength)


def mimas(): saturn_moon('mimas', 0, False, strength=.2)
def enceladus(): saturn_moon('enceladus', .28, tint=(.99, 1, 1.01))
def tethys(): saturn_moon('tethys', .22, tint=(1.02, .985, .985))
def dione(): saturn_moon('dione', .22, tint=(1.01, .99, .99))
def rhea(): saturn_moon('rhea', .25, tint=(1.03, .98, .955))
def iapetus(): saturn_moon('iapetus', .75, tint=(1, .97, .92))


def phobos():
    a = raw('phobos_c'); g = lin(np.where(np.isnan(a), np.nanmean(a), a) / 255); g = flatten(g, 60, 0.5)
    save('phobos', level(mix(g, blur(g, 30), .35))[..., None] * np.array([1.0, .94, .88], np.float32), 2048)
    estimated('phobos', g, 2048, 0.28)
    h = raw('phobos_h'); h = np.where(np.isnan(h), np.nanmean(h), h) / 1000
    radius = 11.1 + h
    small = np.asarray(Image.fromarray(nd.gaussian_filter(radius, 0.8, mode=('nearest', 'wrap'))).resize((180, 90), Image.BOX))
    save_shape('phobos', small, (13, 11.4, 9.1))


def save_shape(name, radius, radii):
    """Radius as a share of the smooth ellipsoid: byte / 255 * 0.6 + 0.6."""
    lat = np.pi / 2 - (np.arange(90) + 0.5) / 90 * np.pi; lon = (np.arange(180) + 0.5) / 180 * TAU - np.pi
    lon, lat = np.meshgrid(lon, lat)
    a, b, c = radii
    smooth_r = 1 / np.sqrt((np.cos(lat) * np.cos(lon) / a) ** 2 + (np.cos(lat) * np.sin(lon) / b) ** 2 + (np.sin(lat) / c) ** 2)
    share = radius / smooth_r
    print(name, 'shape share', share.min().round(3), share.max().round(3))
    ((share - 0.6) / 0.6 * 255).clip(0, 255).round().astype(np.uint8).tofile(f'{OUT}/{name}-shape.bin')


def earth():
    day = picture('bmng.jpg', 4096)
    water = np.asarray(Image.open(os.path.join(SRC, 'water.png')).convert('L').resize((4096, 2048), Image.LANCZOS), np.float32) / 255
    deep = np.array([0.004, 0.014, 0.040], np.float32)
    sea = day * 0.32 + deep
    out = mix(day * np.array([1.0, 0.97, 0.94], np.float32) * 1.05, sea, water[..., None])
    save('earth', out, 4096, 88)
    clouds = np.asarray(Image.open(os.path.join(SRC, 'clouds.jpg')).convert('L'), np.float32) / 255
    _, lat, _ = sphere(4096); deg = np.degrees(lat)
    clouds *= mix(1, 0.35, smooth(-66, -76, deg)) * mix(1, 0.6, smooth(76, 86, deg))
    lights = np.asarray(Image.open(os.path.join(SRC, 'night.jpg')).convert('RGB').resize((4096, 2048)), np.float32) / 255
    lights = np.clip(lights[..., 0] - lights[..., 2] * 0.42 - 0.03, 0, 1) * 1.6
    # One picture carries three masks: clouds, city lights, open water.
    mask = np.stack([clouds, lights.clip(0, 1), water], -1)
    for w in (4096, 2048, 1024):
        m = np.asarray(Image.fromarray((mask.clip(0, 1) * 255).astype(np.uint8)).resize((w, w // 2), Image.LANCZOS))
        Image.fromarray(m).save(f'{OUT}/earth-masks-{w // 1024}k.jpg', quality=86, subsampling=0, optimize=True)
    h = np.asarray(Image.open(os.path.join(SRC, 'topography.png')).convert('L').resize((4096, 2048), Image.BICUBIC), np.float32) / 255 * 6.4
    e, n = slopes(blur(h, 1.0), 6371); save_slopes('earth', e, n, 2048)


def jupiter():
    c = picture('jupiter-2k.jpg', 4096); lon, lat, p = sphere(4096); g = luma(c)
    # Finer cloud streaks than the 2k source holds, following its own pattern.
    q = p * np.array([1, 1, 5], np.float32)[:, None, None]
    fine = noise(q + noise(p, 26, 21, 3)[None] * 0.05, 42, 22, 4, .55)
    contrast = np.clip(blur(np.abs(g - blur(g, 5)), 6) / 0.02, 0.15, 1.2)
    c = c * (1 + fine * 0.075 * contrast)[..., None]
    y = luma(c)[..., None]
    c = mix(y, c, 1.12) * (np.maximum(y, .01) / .45) ** .3 * np.array([1.0, .93, .83], np.float32)
    save('jupiter', c * 0.92, 4096, 88)


def saturn():
    c = picture('saturn-2k.jpg', 4096); lon, lat, p = sphere(4096); deg = np.degrees(lat)
    rng = np.random.default_rng(31)
    bands = nd.gaussian_filter1d(rng.normal(size=2048), 5) * 3 + nd.gaussian_filter1d(rng.normal(size=2048), 1.6)
    streak = noise(p * np.array([1, 1, 22], np.float32)[:, None, None] + noise(p, 9, 33, 3)[None] * 0.10, 5, 32, 5, .6)
    c = c * (1 + bands[:, None] * 0.012 + streak * 0.022)[..., None]
    # The six-sided jet stream around the north pole, at 78 degrees north (Cassini).
    side = np.mod(lon, TAU / 6) - TAU / 12
    edge = (90 - deg) * np.cos(side) / np.cos(TAU / 24)
    inside = smooth(12.3, 11.7, edge)
    c = mix(c, np.array([.50, .47, .30], np.float32) * (0.9 + 0.12 * np.sin(edge * 3.1) + streak * .05)[..., None], inside[..., None] * 0.55)
    c = c * (1 - 0.22 * np.exp(-((edge - 12) / 0.5) ** 2) - 0.75 * np.exp(-((90 - deg) / 1.3) ** 2))[..., None]
    c = c * (1 - 0.6 * np.exp(-((90 + deg) / 1.6) ** 2))[..., None]
    y = luma(c)[..., None]
    save('saturn', mix(y, c, 1.0) * (y / .6) ** .4 * np.array([1.0, .97, .91], np.float32) * 0.95, 4096, 90)


# ---------- worlds without a usable map ----------

def carry(p, lon_speed, puffs, steps, reach):
    """Follows the wind backward from every point, to draw cloud out into streaks.
    lon_speed(z) turns with height z = sin(latitude); puffs are (seed, frequency, strength) of swirls."""
    q = p.copy()
    for k in range(steps):
        turn = lon_speed(q[2]) * reach / steps
        c, s = np.cos(turn), np.sin(turn)
        q = np.stack([q[0] * c + q[1] * s, q[1] * c - q[0] * s, q[2]])
        for seed, freq, strength in puffs:
            # Flow along the level lines of a noise field: it swirls but never piles up.
            e = .02 / freq
            f0 = noise(q, freq, seed, 2)
            grad = np.stack([noise(q + np.array(d, np.float32)[:, None, None] * e, freq, seed, 2) - f0 for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]) / e
            q = q - np.cross(q, grad, axis=0) * strength * reach / steps
        q /= np.sqrt((q ** 2).sum(0))
    return q


def venus():
    """Cloud tops as ultraviolet cameras see them: a dark sideways Y, bright polar
    collars, streaks swept toward the poles, and puffy cells near the equator."""
    lon, lat, p = sphere(1024)
    z = p[2]; deg = np.degrees(lat)
    q = carry(p, lambda z: 3.4 * np.abs(z) ** 1.4, [(401, 2.1, .075), (402, 5.5, .027), (403, 13, .010)], 12, 1.0)
    q = np.stack([resize(c, 4096) for c in q]); q /= np.sqrt((q ** 2).sum(0))
    lon, lat, p = sphere(4096); deg = np.degrees(lat); z = p[2]
    flat = np.array([1, 1, 2.4], np.float32)[:, None, None]
    wide = noise(q * flat, 1.7, 411, 5, .55)
    threads = noise(q * flat, 9, 412, 6, .62)
    fine = noise(q * np.array([1, 1, 3], np.float32)[:, None, None], 34, 413, 5, .6)
    # The Y: an equatorial dark band that forks into two arms swept back from the wind.
    L = np.degrees(np.arctan2(q[1], q[0])); bent = np.degrees(np.arcsin(np.clip(q[2], -1, 1)))
    fork = smooth(-120, 100, L) * smooth(178, 130, L)
    arm = np.exp(-((np.abs(bent) - 6 - 30 * fork) / (9 + 5 * fork)) ** 2)
    stem = np.exp(-(bent / 12) ** 2) * smooth(60, -60, L) * smooth(-178, -120, L)
    dark = np.maximum(arm * (.45 + .55 * fork), stem) * smooth(62, 40, np.abs(deg))
    # Cells where the noon Sun stirs the clouds, seen as mottling at low latitude.
    cells = noise(p + noise(p, 8, 421, 3)[None] * .05, 26, 422, 4, .55, ridged=True)
    low = smooth(34, 8, np.abs(deg))
    collar = np.exp(-((np.abs(deg) - 60 - wide * 7) / 9) ** 2); cap = smooth(68, 84, np.abs(deg))
    v = .66 - .46 * dark * (.8 + 1.1 * threads) + .20 * wide + .26 * threads * (1 - .35 * low) + .10 * fine + .07 * (cells - .2) * low + .16 * collar - .10 * cap
    v = np.clip(v, .05, 1)
    tone = ramp(v, [(.05, (.30, .165, .075)), (.3, (.50, .325, .17)), (.5, (.72, .54, .33)), (.7, (.88, .76, .56)), (.88, (.97, .92, .80)), (1, (1, .98, .93))])
    print('venus mean', luma(tone).mean(1) @ np.cos(lat[:, 0]) / np.cos(lat[:, 0]).sum())
    save('venus', tone, 4096, 88)


def titan():
    lon, lat, p = sphere(1024); deg = np.degrees(lat)
    v = 0.8 + 0.05 * smooth(-10, 10, deg) - 0.10 * smooth(55, 75, deg) + noise(p * np.array([1, 1, 4], np.float32)[:, None, None], 2, 44, 3) * .01
    save('titan', v[..., None] * np.array([1.0, .62, .24], np.float32), 1024, 92)


def uranus():
    lon, lat, p = sphere(2048); deg = np.degrees(lat)
    v = 0.74 + 0.09 * smooth(38, 58, deg) + 0.02 * np.cos(np.radians(deg * 7)) - 0.03 * np.exp(-(deg / 9) ** 2)
    v += noise(p * np.array([1, 1, 14], np.float32)[:, None, None], 2.5, 45, 5) * .012
    spots = np.clip(noise(p * np.array([1, 1, 5], np.float32)[:, None, None], 9, 46, 4) - .42, 0, 1) * np.exp(-((deg - 32) / 7) ** 2)
    c = v[..., None] * mix(np.array([.60, .90, .96]), np.array([.72, .95, .96]), smooth(35, 60, deg)[..., None]) + spots[..., None] * .5
    save('uranus', c.astype(np.float32), 2048, 92)


def neptune():
    lon, lat, p = sphere(2048); deg = np.degrees(lat); L = np.degrees(lon)
    q = p * np.array([1, 1, 11], np.float32)[:, None, None]
    v = 0.70 + 0.035 * np.cos(np.radians(deg * 6 + 20)) - 0.05 * smooth(-50, -72, deg) + noise(q, 2.2, 47, 5) * .03
    dx, dy = (L - 25) * np.cos(np.radians(-20)), deg + 20 + noise(p, 6, 48, 3) * 1.4
    d = np.sqrt((dx / 13.5) ** 2 + (dy / 6.2) ** 2)
    v *= 1 - 0.24 * smooth(1.15, .7, d)
    streak = np.clip(noise(p * np.array([1, 1, 7], np.float32)[:, None, None] + noise(p, 7, 49, 3)[None] * .08, 6, 50, 6, .58) - .12, 0, 1) * 2.6
    where = np.exp(-((deg + 28 + 2 * np.sin(np.radians(L * 2))) / 2.4) ** 2) * smooth(60, 20, np.abs(L - 25)) * 1.1 \
        + np.exp(-((deg - 27) / 3) ** 2) * .5 + np.exp(-((deg + 43) / 3.4) ** 2) * .55 + np.exp(-((deg + 71) / 1.6) ** 2) * .35
    c = v[..., None] * mix(np.array([.44, .74, .98]), np.array([.38, .66, .96]), smooth(1.2, .6, d)[..., None])
    c = mix(c, np.array([.95, .98, 1.0]), np.clip(streak * where, 0, .85)[..., None])
    save('neptune', c.astype(np.float32), 2048, 92)


def cratered(name, tint, count, base_noise=.12, ray=.5, fresh=.1, large=.16, relief=1.0, extra=None, width=2048):
    seed = zlib.crc32(name.encode()) % 100000
    lon, lat, p = sphere(width)
    h, rays = craters(width, int(count * 1.6), seed, .0035, large, fresh, power=2.15)
    # Old ground is never flat between craters: broad swells, then rough hummocks.
    h += noise(p, 3, seed + 1, 9, .56) * .020 + noise(p, 24, seed + 4, 6, .62) * .0030
    tone = 0.5 + noise(p, 2.2, seed + 2, 8, .65) * base_noise * 3.0 + noise(p, 30, seed + 3, 5) * .09
    # Slopes shed dark dust and show clean ice; hollows collect the dust.
    hollow = h - blur(h, 10); hollow /= np.percentile(np.abs(hollow), 97)
    tone += hollow.clip(-1, 1) * .07
    # A few young impacts splashed bright ice across the old surface.
    _, splash = craters(width, 60, seed + 6, .014, .045, 1.0, power=1.6)
    splash *= .55 + .9 * noise(p, 12, seed + 7, 5, .6)
    tone += rays * ray * .5 + splash.clip(0, 1) * ray * .55
    tint = np.broadcast_to(np.array(tint, np.float32), tone.shape + (3,))
    if extra: h, tone, tint = extra(lon, lat, p, h, tone, tint)
    save(name, np.clip(tone, .03, 1)[..., None] * tint, width)
    print(name, 'mean', luma(np.clip(tone, .03, 1)[..., None] * tint).mean(axis=1) @ np.cos(lat[:, 0]) / np.cos(lat[:, 0]).sum())
    e, n = slopes(h * relief); save_slopes(name, e, n, width)


def angle_to(lon, lat, lon0, lat0):
    lon0, lat0 = np.radians(lon0), np.radians(lat0)
    return np.arccos(np.clip(np.sin(lat0) * np.sin(lat) + np.cos(lat0) * np.cos(lat) * np.cos(lon - lon0), -1, 1))


def canyon(lon, lat, p, a, b, width, seed, wobble=.07):
    """Distance-based trough along the great circle from a to b (degrees)."""
    v = lambda q: np.array([np.cos(np.radians(q[1])) * np.cos(np.radians(q[0])), np.cos(np.radians(q[1])) * np.sin(np.radians(q[0])), np.sin(np.radians(q[1]))])
    A, B = v(a), v(b); N = np.cross(A, B); N /= np.linalg.norm(N); M = (A + B) / np.linalg.norm(A + B)
    off = np.abs(np.tensordot(N, p, 1) + noise(p, 5, seed, 5) * wobble)
    along = np.arccos(np.clip(np.tensordot(M, p, 1), -1, 1)); reach = np.arccos(np.clip(A @ B, -1, 1)) / 2
    return smooth(width, width * .35, off) * smooth(reach, reach * .6, along)


def deimos():
    cratered('deimos', (1, .93, .85), 1500, .10, .25, .1, .2, .35, width=1024)
    _, _, p = sphere(180)
    lon, lat, _ = sphere(180); a, b, c = 7.8, 6.0, 5.1
    r = 1 / np.sqrt((np.cos(lat) * np.cos(lon) / a) ** 2 + (np.cos(lat) * np.sin(lon) / b) ** 2 + (np.sin(lat) / c) ** 2)
    save_shape('deimos', r * (1 + noise(p, 1.3, 61, 3) * .07 - .13 * np.exp(-(angle_to(lon, lat, 180, -60) / .55) ** 2)), (a, b, c))


def proteus():
    def basin(lon, lat, p, h, tone, tint):
        d = angle_to(lon, lat, -10, -20) / np.radians(35)  # the great crater Pharos
        return h - .05 * smooth(1.05, .7, d) + .02 * np.exp(-((d - 1.05) / .12) ** 2), tone, tint
    cratered('proteus', (1, .96, .92), 9000, .08, .2, .04, .2, .8, basin)
    lon, lat, p = sphere(180); a, b, c = 218, 208, 201
    r = 1 / np.sqrt((np.cos(lat) * np.cos(lon) / a) ** 2 + (np.cos(lat) * np.sin(lon) / b) ** 2 + (np.sin(lat) / c) ** 2)
    d = angle_to(lon, lat, -10, -20) / np.radians(35)
    save_shape('proteus', r * (1 - .035 * np.abs(noise(p, 1.6, 62, 2)) * 2 - .035 * smooth(1.05, .7, d)), (a, b, c))


def miranda():
    def coronae(lon, lat, p, h, tone, tint):
        # Each oval: place, size, how square, and a rough bright middle. The last two are invented.
        for lon0, lat0, size, square, jumble, seed in ((30, -72, .40, .10, 1, 1), (75, -28, .52, .30, .3, 2), (-105, -30, .56, .22, .6, 3), (-40, 48, .46, .28, .5, 4), (110, 40, .5, .15, .8, 5)):
            d = angle_to(lon, lat, lon0, lat0)
            a, b = np.radians(lon0), np.radians(lat0)
            east = np.cos(lat) * np.sin(lon - a)
            north = np.cos(b) * np.sin(lat) - np.sin(b) * np.cos(lat) * np.cos(lon - a)
            turn = np.arctan2(east, north)
            d = d * (1 + square * .5 * np.cos(4 * turn + seed) ** 3 + .10 * np.cos(turn * 2 + seed * 2)) + noise(p, 3, seed + 70, 5, .55) * .07
            inside = smooth(size * 1.03, size * .95, d); belt = smooth(size * .42, size * .62, d + noise(p, 5, seed + 60, 4) * .08)
            # Grooves of uneven width and height, broken along their length.
            rng = np.random.default_rng(seed + 900); s = np.linspace(0, 1.2, 1200)
            line = nd.gaussian_filter1d(rng.normal(size=1200), 5); line += .8 * nd.gaussian_filter1d(rng.normal(size=1200), 11) * 1.5
            line = (line / line.std()).clip(-2, 2); shade = nd.gaussian_filter1d(rng.normal(size=1200), 14); shade /= shade.std()
            groove = np.interp(d + noise(p, 16, seed + 73, 4) * .006, s, line) * (.65 + .5 * noise(p, 6, seed + 74, 4))
            rough = noise(p, 13, seed + 75, 6, .62, ridged=True)
            floor = groove * .0032 * belt + rough * .006 * jumble * (1 - belt) + noise(p, 24, seed + 77, 5, .6) * .002 - .010
            h = mix(h, h * .30 + floor, inside)
            tone = mix(tone, .50 + np.interp(d, s, shade) * .075 * belt + groove * .04 * belt + rough * .07 * jumble * (1 - belt) + noise(p, 20, seed + 76, 5) * .06, inside * .9)
        # The bright chevron in Inverness Corona.
        ax, ay = np.degrees(lat) + 74, (np.degrees(lon) - 40) * np.cos(lat)
        chevron = smooth(1.6, .5, np.abs(ax + np.abs(ay) * .9 - 3 + noise(p, 12, 88, 4) * 1.2)) * smooth(9, 6, np.abs(ay))
        tone = tone + .22 * chevron
        gorge = np.maximum(canyon(lon, lat, p, (-20, -10), (50, 55), .06, 79), canyon(lon, lat, p, (150, 5), (60, 70), .045, 78))
        gorge = np.maximum(gorge, .6 * canyon(lon, lat, p, (-28, -14), (44, 60), .03, 77))
        return h - gorge * .020, tone + gorge * (.05 + noise(p, 26, 90, 4) * .05), tint
    cratered('miranda', (1, .985, .97), 14000, .07, .3, .02, .10, 1.0, coronae)


def ariel():
    def rifts(lon, lat, p, h, tone, tint):
        for k, (a, b, w) in enumerate([((-40, -10), (60, -35), .045), ((0, 20), (30, -60), .035), ((60, 10), (130, -40), .05), ((-120, -30), (-50, 25), .04), ((150, 30), (-150, -40), .04), ((20, 50), (100, 30), .03), ((-90, 50), (-20, 10), .035), ((-10, 62), (70, 15), .04), ((120, 65), (175, 5), .035), ((-170, 55), (-95, 18), .04), ((10, 35), (55, 60), .022), ((-60, 40), (0, 68), .025)]):
            c = canyon(lon, lat, p, a, b, w * 1.5, 800 + k, .09); floor = noise(p, 14, 840 + k, 4) * .0012 + .0022 * smooth(.7, 1, c) * smooth(.4, 1, noise(p, 5, 860 + k, 3) + .6)
            h = mix(h, floor - .013, c); tone = mix(tone, .56 + noise(p, 18, 880 + k, 4) * .05, c * .7)
        return h, tone, tint
    cratered('ariel', (1, .985, .965), 15000, .07, .75, .05, .07, 1.0, rifts)


def umbriel():
    def wunda(lon, lat, p, h, tone, tint):
        d = angle_to(lon, lat, 86, -8) / np.radians(6.5)
        return h, tone + .5 * np.exp(-((d - .7) / .22) ** 2) * (1 + noise(p, 25, 82, 3) * .5), tint
    cratered('umbriel', (1, .985, .98), 20000, .05, .12, .015, .18, 1.0, wunda)


def titania():
    def messina(lon, lat, p, h, tone, tint):
        for k, (a, b, w) in enumerate([((-50, 10), (20, -55), .04), ((10, 20), (60, -20), .03), ((-150, 40), (-90, -30), .035), ((-20, 60), (50, 15), .04), ((90, 20), (150, 55), .03), ((-110, 65), (-50, 25), .028)]):
            c = canyon(lon, lat, p, a, b, w * 1.4, 830 + k, .09); h = h * (1 - .7 * c) - c * .011; tone = mix(tone, .60 + noise(p, 18, 870 + k, 4) * .06, c * .6)
        return h, tone, tint
    cratered('titania', (1, .945, .90), 18000, .09, .5, .04, .13, 1.0, messina)


def oberon():
    def dark_floors(lon, lat, p, h, tone, tint):
        dark = np.zeros_like(tone)
        for lon0, lat0, r in ((46, -46, 7.5), (120, -10, 4), (-60, 25, 5), (170, -55, 4.5), (-130, -20, 3.5), (20, 38, 6), (95, 52, 4), (-95, 58, 5), (-20, 12, 3)):  # the last four are invented
            d = angle_to(lon, lat, lon0, lat0) / np.radians(r)
            h = h - .35 * np.radians(r) * .4 * smooth(1.05, .7, d) + .05 * np.radians(r) * np.exp(-((d - 1.05) / .15) ** 2)
            dark = np.maximum(dark, smooth(.85, .5, d + noise(p, 14, 85, 4) * .3)); tone = tone + .28 * np.exp(-((d - 1.4) / .7) ** 2)
        return h, mix(tone, .16, dark), tint
    cratered('oberon', (1, .90, .83), 20000, .08, .6, .04, .17, 1.0, dark_floors)


def fill_blur(name, seed, count, large, tone_amount, cells=0.0, limits=(.012, .030), depth=1.0):
    """Adds made-up ground to the parts of a baked map that no spacecraft saw sharply.
    Reads the finished maps back, so it can also run alone, but it needs the 4k and 2k files."""
    c = lin(np.asarray(Image.open(f'{OUT}/{name}-4k.webp').convert('RGB'), np.float32) / 255).astype(np.float32)
    _, lat, p = sphere(4096)
    g = luma(c); soft = blur(g, 2.5)
    sharp = blur(np.abs(g - soft) / np.maximum(soft, .02), 34)
    print(name, 'sharpness', np.percentile(sharp[::8, ::8], [5, 25, 50, 75, 95]).round(4))
    need = smooth(limits[1], limits[0], sharp)
    made, rays = craters(4096, count, seed, .0028, large, .035, 2.2)
    rough = noise(p, 14, seed + 1, 8, .6)
    height = made + rough * .0045
    tone = noise(p, 5, seed + 2, 9, .64) + .35 * noise(p, 46, seed + 3, 4, .6)
    if cells:
        # Dimpled ground, like the skin of a cantaloupe melon.
        pits = noise(p + noise(p, 20, seed + 4, 3)[None] * .012, 34, seed + 5, 3, .5, ridged=True)
        height += pits * .0035 * cells; tone += (pits - .3) * .5 * cells
    out = c * (1 + need * (tone * tone_amount + rays * .35)).clip(.4, 1.8)[..., None]
    save(name, out, 4096)
    packed = np.asarray(Image.open(f'{OUT}/{name}-n-2k.jpg').convert('RGB'), np.float32) / 255
    e, n = slopes(resize(height, 2048) * depth); k = resize(need, 2048) * smooth(86, 78, np.abs(np.linspace(90, -90, 1024)))[:, None]
    save_slopes(name, mix((packed[..., 0] - .50196) * 1.6, e, k), mix((packed[..., 1] - .50196) * 1.6, n, k), 2048)


def charon_fill(): fill_blur('charon', 501, 14000, .10, .42, limits=(.022, .05), depth=1.5)
def pluto_fill(): fill_blur('pluto', 531, 5000, .05, .34, limits=(.016, .045), depth=1.0)
def triton_fill(): fill_blur('triton', 511, 900, .02, .22, cells=1.0)
def mimas_fill(): fill_blur('mimas', 521, 16000, .06, .16, limits=(.075, .105), depth=1.2)


ALL = 'moon mercury mars io europa ganymede callisto ceres pluto charon triton mimas enceladus tethys dione rhea iapetus phobos earth jupiter saturn venus titan uranus neptune deimos proteus miranda ariel umbriel titania oberon'.split()

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(3) as pool:
        jobs = {name: pool.submit(globals()[name]) for name in (sys.argv[2:] or ALL)}
        for name in ('pluto', 'charon', 'triton', 'mimas'):  # these start from the finished maps
            if name in jobs: jobs[name].result(); jobs[name + '_fill'] = pool.submit(globals()[name + '_fill'])
        for name, job in jobs.items():
            error = job.exception()
            print(name, 'ok' if not error else f'FAILED {error!r}', flush=True)
