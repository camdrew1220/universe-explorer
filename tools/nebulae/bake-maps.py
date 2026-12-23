"""Bakes the pictures in assets/nebulae/ from Hubble and Webb observations.

Usage: python3 tools/nebulae/bake-maps.py orion|carina|pillars|crab|ring ...
Needs numpy, scipy, astropy and Pillow. Streams up to a few gigabytes. Only for making the
maps again; the app never runs this.

The maps are guides for the 3D clouds, not pictures to look at: stars are taken out, detector
edges are filled in, and brightness is squeezed so that 8 bits hold it. North is up, except in
`pillars`. Everything comes from the public copy of the archive that the Space Telescope
Science Institute keeps on Amazon Web Services. For `orion` it also prints the brightest stars
it took out, which are in src/galaxy/nebulae/orion-stars.js.
"""
import io, os, re, sys, urllib.parse, urllib.request
import concurrent.futures as cf
import numpy as np
from astropy.io import fits
from astropy.wcs import WCS
from PIL import Image
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
BUCKET = 'https://stpubdata.s3.us-east-1.amazonaws.com'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'nebulae')

# ---------- reading the archive ----------

def listing(prefix, folders):
    found, token = [], ''
    while True:
        url = f'{BUCKET}/?list-type=2&prefix={prefix}' + ('&delimiter=/' if folders else '')
        if token: url += '&continuation-token=' + urllib.parse.quote(token, safe='')
        page = urllib.request.urlopen(url, timeout=60).read().decode()
        found += re.findall(r'<Prefix>([^<]+/)</Prefix></CommonP', page) + re.findall(r'<Key>([^<]+)</Key>', page)
        more = re.search(r'<NextContinuationToken>([^<]+)', page)
        if not more: return found
        token = more[1]

def read_header(stream):
    block = b''
    while not re.search(rb'END {77}', block[-2880:]):
        more = stream.read(2880)
        if not more: raise EOFError('no end to this header')
        block += more
    return fits.Header.fromstring(block.decode('latin1'))

def hubble(program, band, ra, dec, half_arcmin, size=2048):
    """All of a program's ACS pictures in one band, each shrunk 8 times by its median, on one grid."""
    keys = []
    for folder in listing(f'hst/public/{PROGRAM_FOLDERS[program]}/', True):
        if f'hst_{program}_' in folder:
            keys += [k for k in listing(folder, False) if re.search(rf'hst_{program}_\w+_acs_wfc_{band}_\w{{6}}_drc\.fits$', k)]
    grid = WCS(naxis=2)
    grid.wcs.ctype = ['RA---TAN', 'DEC--TAN']
    grid.wcs.crval, grid.wcs.crpix = [ra, dec], [size / 2 + .5] * 2
    grid.wcs.cdelt = [-half_arcmin / 30 / size, half_arcmin / 30 / size]
    total, weight = np.zeros((size, size)), np.zeros((size, size))

    def one(key, n=8):
        with urllib.request.urlopen(f'{BUCKET}/{key}', timeout=300) as stream:
            read_header(stream)
            head = read_header(stream)
            nx, ny = head['NAXIS1'], head['NAXIS2']
            data = np.frombuffer(stream.read(nx * ny * 4), dtype='>f4').reshape(ny, nx).astype('f4')
        tiles = data[:ny // n * n, :nx // n * n].reshape(ny // n, n, nx // n, n).transpose(0, 2, 1, 3).reshape(ny // n, nx // n, -1)
        ok = (tiles != 0) & np.isfinite(tiles)
        middle = np.nanmedian(np.where(ok, tiles, np.nan), axis=2)
        yy, xx = np.mgrid[0:ny // n, 0:nx // n]
        sky = WCS(head).all_pix2world(np.c_[(xx.ravel() + .5) * n - .5, (yy.ravel() + .5) * n - .5], 0)
        x, y = grid.all_world2pix(sky, 0).T
        good = ok.sum(2).ravel() > n * n * .8
        return x[good], y[good], middle.ravel()[good]

    with cf.ThreadPoolExecutor(6) as pool:
        for x, y, value in pool.map(one, keys):
            for dx in (0, 1):
                for dy in (0, 1):
                    ix, iy = np.floor(x).astype(int) + dx, np.floor(y).astype(int) + dy
                    w = (1 - abs(x - ix)) * (1 - abs(y - iy))
                    inside = (ix >= 0) & (iy >= 0) & (ix < size) & (iy < size)
                    np.add.at(total, (iy[inside], ix[inside]), (w * value)[inside])
                    np.add.at(weight, (iy[inside], ix[inside]), w[inside])
    return np.where(weight > .05, total / np.maximum(weight, .05), np.nan).astype('f4')

PROGRAM_FOLDERS = {}

def find_programs(wanted):
    """The archive files Hubble's pictures by visit, so look for the folders of a program first."""
    folders = [p for p in listing('hst/public/', True) if re.search(r'/j[89]\w\w/$', p)]
    def programs(folder):
        inside = listing(folder, True)
        return {m[1] for f in inside if (m := re.search(r'hst_(\d+)_', f))}, folder
    with cf.ThreadPoolExecutor(24) as pool:
        for found, folder in pool.map(programs, folders):
            for program in found & wanted: PROGRAM_FOLDERS[program] = folder.split('/')[-2]

def webb(key, ra, dec, up, half_x, half_y, width):
    """One Webb mosaic, from its preview, centered on a point with position angle `up` at the top. Half sizes in arcminutes."""
    key = f'{BUCKET}/jwst/public/{key}'
    start = io.BytesIO(urllib.request.urlopen(urllib.request.Request(key + '.fits', headers={'Range': 'bytes=0-120000'})).read())
    head = read_header(start)
    while head.get('EXTNAME') != 'SCI': head = read_header(start)
    wcs, nx = WCS(head, naxis=2), head['NAXIS1']
    picture = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(key + '.jpg').read())).convert('L'), dtype='f4')[::-1]
    shrunk = picture.shape[1] / nx
    pixel = 3600 * abs(wcs.proj_plane_pixel_scales()[0].value)
    k = max(1, int(half_x * 120 / width / pixel * shrunk))
    ny, nx = picture.shape[0] // k, picture.shape[1] // k
    picture = picture[:ny * k, :nx * k].reshape(ny, k, nx, k).mean((1, 3))
    height = int(width * half_y / half_x)
    yy, xx = np.mgrid[0:height, 0:width]
    x, y = ((xx + .5) / width * 2 - 1) * half_x / 60, (1 - (yy + .5) / height * 2) * half_y / 60
    a = np.radians(up)
    north, east = y * np.cos(a) + x * np.sin(a), y * np.sin(a) - x * np.cos(a)
    grid = WCS(naxis=2)
    grid.wcs.ctype = ['RA---TAN', 'DEC--TAN']
    grid.wcs.crval, grid.wcs.crpix, grid.wcs.cdelt = [ra, dec], [1, 1], [1, 1]
    at = wcs.all_world2pix(grid.all_pix2world(np.c_[east.ravel(), north.ravel()], 0), 0)
    return nd.map_coordinates(picture, [(at[:, 1] + .5) * shrunk / k - .5, (at[:, 0] + .5) * shrunk / k - .5], order=1, cval=0).reshape(height, width)

# ---------- taking stars out and filling gaps ----------

def fill(a, ok):
    """Fills what is not ok from its surroundings, smoothly at every size."""
    a, w = np.where(ok, a, 0).astype('f4'), ok.astype('f4')
    levels = [(a, w)]
    while levels[-1][0].shape[0] > 4:
        a, w = levels[-1]
        n = a.shape[0] // 2
        total, count = (a * w).reshape(n, 2, n, 2).sum((1, 3)), w.reshape(n, 2, n, 2).sum((1, 3))
        levels.append((total / np.maximum(count, 1e-6), np.minimum(count / 2, 1)))
    x = levels[-1][0]
    for a, w in levels[-2::-1]:
        x = a * w + nd.zoom(x, 2, order=1, mode='nearest', grid_mode=True) * (1 - w)
    return x

def median(a, k):
    """A wide median, worked out at a quarter of the size."""
    n = a.shape[0] // 4
    small = np.median(a.reshape(n, 4, n, 4).transpose(0, 2, 1, 3).reshape(n, n, 16), 2)
    return nd.zoom(nd.median_filter(small, k), 4, order=1, mode='nearest', grid_mode=True)

blur = lambda mask, s: nd.gaussian_filter(mask.astype('f4'), s)
from_middle = lambda n: np.hypot(*np.ogrid[-n // 2:n - n // 2, -n // 2:n - n // 2])

def save(name, channels, size=None, quality=86):
    im = np.clip(np.dstack(channels) if len(channels) > 1 else channels[0], 0, 255).astype('u1')
    im = Image.fromarray(im)
    (im.resize(size, 3) if size else im).save(os.path.join(OUT, name + '.webp'), quality=quality, method=6)

# ---------- the maps. Masks and levels were set by eye ----------

def orion():
    """Hydrogen, green and blue light: Hubble program 10246 (M. Robberto), 34 arcminutes across."""
    find_programs({'10246'})
    bands = [hubble('10246', band, 83.8221, -5.3911, 17) for band in ('f658n', 'f555w', 'f435w')]
    ok = np.all([np.isfinite(b) for b in bands], axis=0)
    bad = ~nd.binary_erosion(ok, iterations=12)
    red, green, blue = [fill(b, ~bad) for b in bands]
    star = (blue > median(blue, 7) * 1.22 + .004) | (green > median(green, 7) * 1.25 + .004)
    ratio = blue / np.maximum(red, 1e-4)
    star |= ratio > 1.35 * median(ratio, 11)
    star = nd.binary_opening(star)
    star = nd.binary_dilation(star, iterations=4) | nd.binary_dilation(star, np.ones((1, 3)), iterations=14)
    extra = np.where(star, green - median(green, 7), 0)
    peaks = np.argwhere((extra == nd.maximum_filter(extra, 15)) & (extra > .02))
    light = [extra[max(0, y - 4):y + 5, max(0, x - 4):x + 5].sum() for y, x in peaks]
    print('stars [west, north, light], in light-years:', [[round(float((x + .5) / 2048 - .5) * 13.292, 3), round(float((y + .5) / 2048 - .5) * 13.292, 3), round(float(v))]
        for v, (y, x) in sorted(zip(light, peaks.tolist()), reverse=True)[:300]])
    far = nd.distance_transform_edt(bad)
    out = []
    for band in (red, green, blue):
        low = np.percentile(band[ok], .3)
        x = np.exp(fill(np.log(np.maximum(band - low, 0) + .02), ~(bad | star))) - .02
        x = np.maximum(x, 0) * np.exp(-far / 170)
        out.append(255 * np.log1p(x / np.percentile(x, 99.97) * 400) / np.log(401) + .5)
    save('orion', [c[::-1] for c in out], (1536, 1536), 93)

def carina():
    """Hydrogen: Hubble programs 10241 and 10475 (N. Smith), 40 arcminutes across. Red is brightness, green how sure it is, blue fine contrast."""
    find_programs({'10241', '10475'})
    a, b = [hubble(program, 'f658n', 161.265, -59.684, 20) for program in ('10241', '10475')]
    a = np.where(np.isfinite(a), a, b)
    ok = nd.binary_erosion(np.isfinite(a), iterations=26)
    f = fill(np.where(ok, a, 0), ok)
    m = median(f, 9)
    star = nd.binary_dilation(f > m * 1.45 + .05, iterations=3) | nd.binary_dilation(f > m * 2.5, iterations=9)
    g = np.maximum(np.exp(fill(np.log(np.maximum(f, 0) + .02), ok & ~star)) - .02, 0)
    e = np.clip(np.log1p(g / np.percentile(g[ok], 99.95) * 60) / np.log1p(60), 0, 1)
    sure = np.clip(1 - nd.distance_transform_edt(~ok) / 110, 0, 1)
    fine = np.clip(.5 + (e - nd.gaussian_filter(e, 40)) * 1.1, 0, 1)
    save('carina', [255 * c[::-1] for c in (e, sure, fine)], (1536, 1536))

def pillars():
    """Soot (F335M) and hydrogen (F187N): Webb program 2739 (K. Pontoppidan). 6 by 7.2 arcminutes, 30 degrees west of north at the top."""
    key = 'jw02739/L3/t/o001/jw02739-o001_t001_nircam_clear-f335m_i2d', 'jw02739/L3/t/o001/jw02739-o001_t001_nircam_clear-f187n_i2d'
    a = [webb(k, 274.726, -13.840, -30, 3.0, 3.6, 1000) for k in key]
    foot = (a[0] > 1) & (a[1] > 1) & ~(nd.uniform_filter((a[0] >= 250).astype('f4'), 9) > .6)
    foot[260:360, 380:580] = 1
    hole = ~nd.binary_erosion(nd.binary_closing(foot, iterations=6), iterations=16)
    tip = np.zeros_like(hole)  # the pillars' own bright tips are not stars
    tip[270:350, 400:570] = tip[380:480, 600:660] = 1
    out = []
    for x in a:
        m = nd.median_filter(x, 17)
        star = nd.binary_dilation(x > m + 14 + .25 * m, iterations=2) & ~tip
        wide = nd.zoom(nd.median_filter(x[::4, ::4], 13), 4, order=1)
        y = np.where(star, np.where(nd.uniform_filter(star.astype('f4'), 17) > .5, wide, m), x)
        y = np.where(hole, nd.gaussian_filter(np.where(hole, 0, y), 40) / (blur(~hole, 40) + 1e-3), y)
        out.append(nd.gaussian_filter(y, .7))
    save('pillars', [*out, out[0] * 0], (800, 960), 88)

def crab():
    """Filaments (MIRI F1800W) and fog (NIRCam F480M): Webb program 1714 (T. Temim), 7.2 arcminutes across."""
    a = webb('jw01714/L3/t/o001/jw01714-o001_t001_miri_f1800w_i2d', 83.6332, 22.0145, 0, 3.6, 3.6, 960)
    b = webb('jw01714/L3/t/o006/jw01714-o006_t005_nircam_clear-f480m_i2d', 83.6332, 22.0145, 0, 3.6, 3.6, 960)
    hole = np.zeros_like(a, bool)  # dead spots of the detector
    for x0, x1, y0, y1 in ((600, 840, 429, 475), (552, 578, 126, 290), (576, 602, 585, 640), (348, 374, 753, 782), (573, 600, 748, 780), (600, 619, 510, 535)):
        hole[y0:y1, x0:x1] = 1
    foot = nd.binary_erosion(nd.binary_opening((a > 1) & ~(nd.uniform_filter((a >= 250).astype('f4'), 9) > .7), iterations=2) | hole, iterations=8)
    foot[758:] = 0
    x = np.where(hole, nd.gaussian_filter(np.where(hole, 0, a), 9) / (blur(~hole, 9) + 1e-4), a)
    x = np.maximum(x - np.percentile(a[foot], 8), 0) * np.clip(blur(nd.binary_erosion(foot, iterations=16), 12), 0, 1)
    x = np.maximum(x - .75 * nd.gaussian_filter(x, 30), 0)  # filaments only
    foot = nd.binary_erosion(nd.binary_opening((b > 1) & (b < 253) | (nd.uniform_filter(b, 5) > 200) & (from_middle(960) < 250), iterations=2), iterations=8)
    y = np.maximum(b - np.percentile(b[foot], 15), 0)
    m = nd.median_filter(y, 9)
    star = nd.binary_dilation((y > m + 18) & (from_middle(960) > 12), iterations=2)
    y = np.where(star, m, y) * np.clip(blur(foot, 14) * 2 - 1, 0, 1)
    save('crab', [(x - 14) * 1.7, y * 1.05, x * 0])

def ring():
    """Soot (F335M): Webb program 1558 (M. Barlow), 2.3 arcminutes across."""
    r = webb('jw01558/L3/t/o005/jw01558-o005_t001_nircam_clear-f335m_i2d', 283.3962, 33.0292, 0, 1.15, 1.15, 960)
    foot = nd.binary_erosion((r > 0) & ~(nd.uniform_filter((r >= 252).astype('f4'), 25) > .9), iterations=6)
    away = from_middle(960)
    star = nd.binary_dilation(r > nd.median_filter(r, 7) + 38, iterations=2) & ~((away > 150) & (away < 330) & (r < 200))
    save('ring', [np.where(star, nd.median_filter(r, 13), r) * np.clip(blur(foot, 14) * 2 - 1, 0, 1)], quality=84)

if __name__ == '__main__':
    for name in sys.argv[1:]: {'orion': orion, 'carina': carina, 'pillars': pillars, 'crab': crab, 'ring': ring}[name]()
