"""Makes the pictures and knots in assets/galaxies/ from telescope archives.

Usage: python3 tools/galaxies/bake-maps.py <folder> andromeda|large-magellanic-cloud|small-magellanic-cloud|cigar|cartwheel|antennae ...
Needs numpy, scipy, astropy, Pillow, pyarrow and healpy. The folder keeps what was read (about 1 GB), so a second
run takes seconds. Streams up to tens of gigabytes. Only for making the maps again; the app never runs this.
Afterwards take the small pictures again: node tools/galaxies/portraits.mjs

Each galaxy is turned with its measured tilt until we look straight down on it. A map has the disk's X axis
(its long side) to the right and Y up, as `diskAxes` in src/universe/tilt.js has them, so it must use the tilt in
src/universe/places/galaxies.js. Red, green and blue hold gas and dust, young stars and old stars, as square roots
of the light. In the Cigar red is a logarithm and green the depth of the dust.
Knots are single clusters or stars, 10 bytes each (src/universe/galaxies/knots.js).
"""

import importlib.util, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import archive
from archive import galex_items, grid, hst, jwst, mosaic, ps1_items, wise_items

OUT = os.path.join(HERE, '../../assets/galaxies')


def data(name, make):
    """what was read before, or reads it"""
    path = os.path.join(archive.FOLDER, name + '.npz')
    if not os.path.exists(path):
        np.savez(path, **make())
    return np.load(path)


def knots(name, xyz, span, light, size, color, pink):
    """x y z as 16-bit shares of `span`; light and size on a log scale, 2 decades... light 0.01..10, size 0.001..10 of a unit"""
    a = np.zeros(len(light), np.dtype([('p', '<i2', 3), ('l', 'u1'), ('s', 'u1'), ('c', 'u1'), ('h', 'u1')]))
    a['p'] = np.clip(np.round(np.asarray(xyz) / span * 32767), -32767, 32767)
    a['l'] = np.clip(np.round((np.log10(np.maximum(light, 1e-9)) + 2) * 85), 0, 255)
    a['s'] = np.clip(np.round((np.log10(size) + 3) * 63.75), 0, 255)
    a['c'] = np.clip(np.round(color * 255), 0, 255)
    a['h'] = np.clip(np.round(pink * 255), 0, 255)
    a.tofile(f'{OUT}/{name}.bin')
    print(name, 'knots', len(a), a.nbytes)


def save(name, ch, q=88):
    im = Image.fromarray(np.dstack([np.clip(c + 0.5, 0, 255).astype("u1")[::-1] for c in ch]))
    im.save(f'{OUT}/{name}.webp', quality=q, method=6)
    print(name, os.path.getsize(f'{OUT}/{name}.webp'))


def fill(a, ok):
    """fills what is not ok from its surroundings, smoothly at every size"""
    n0 = a.shape
    n = 1
    while n < max(n0):
        n *= 2
    A = np.zeros((n, n), 'f4')
    W = np.zeros((n, n), 'f4')
    A[: n0[0], : n0[1]] = np.where(ok, a, 0)
    W[: n0[0], : n0[1]] = ok
    L = [(A, W)]
    while L[-1][0].shape[0] > 4:
        a_, w = L[-1]
        k = a_.shape[0] // 2
        t = (a_ * w).reshape(k, 2, k, 2).sum((1, 3))
        c = w.reshape(k, 2, k, 2).sum((1, 3))
        L.append((t / np.maximum(c, 1e-6), np.minimum(c / 2, 1)))
    x = L[-1][0]
    for a_, w in L[-2::-1]:
        x = a_ * w + nd.zoom(x, 2, order=1, mode='nearest', grid_mode=True) * (1 - w)
    return x[: n0[0], : n0[1]]


def cloud(name, ra0, dec0, LY, half, PA, INC, N, R, pm):
    d = data(
        name,
        lambda: {
            'w3': mosaic(
                wise_items(ra0, dec0, half, 3, max(1, int(half * 120 / 2048 / 1.375 / 1.5))), ra0, dec0, half, 2048
            )
        },
    )
    n = d['w3'].shape[0]
    am = half * 2 / n / 60 * np.pi / 180 * LY
    c = np.cos(np.radians(INC))
    pa = np.radians(PA)
    g = grid(ra0, dec0, half, n)
    a = gaia(name, ra0, dec0)
    a = a[:, np.isfinite(a[7])]
    p = g.all_world2pix(np.c_[a[0], a[1]].astype('f8'), 0)
    m, col = a[6], a[7]
    yy, xx = np.mgrid[0:n, 0:n]
    north = (yy - n / 2 + 0.5) * am
    east = -(xx - n / 2 + 0.5) * am
    rr = np.hypot(north * np.cos(pa) + east * np.sin(pa), (-north * np.sin(pa) + east * np.cos(pa)) / c)

    def hist(k, w=None):
        return np.histogram2d(p[k, 1], p[k, 0], bins=n, range=[[-0.5, n - 0.5]] * 2, weights=w)[0].astype('f4')

    blue = (col < 0.35) & (m > 12.5) & (m < 18.3)
    flux = 10 ** (-0.4 * (m - 16))
    young = hist(blue, np.minimum(flux[blue], 6))
    old = hist((col > 0.8) & (m > 17.5))
    w3 = fill(np.nan_to_num(d['w3']), np.isfinite(d['w3']))
    m3 = nd.median_filter(w3, 5)
    w3 = (
        np.where(w3 > m3 * 1 + 3 * np.median(np.abs(w3 - m3)) * 6, np.minimum(w3, m3 * 1.15), w3)
        if name == 'smc'
        else w3
    )
    out = rr > R * 0.98
    P = np.stack(
        [
            np.ones_like(xx),
            (xx - n / 2) / n,
            (yy - n / 2) / n,
            ((xx - n / 2) / n) ** 2,
            ((yy - n / 2) / n) ** 2,
            (xx - n / 2) * (yy - n / 2) / n / n,
        ],
        -1,
    )
    s = (slice(None, None, 8),) * 2
    lo = np.median(w3[out])
    k = out[s] & (np.abs(w3[s] - lo) < 2.5 * np.std(np.clip(w3[s][out[s]], *np.percentile(w3[out], [2, 98]))))
    w3 = w3 - P @ np.linalg.lstsq(P[s][k], w3[s][k], rcond=None)[0]
    return dict(n=n, am=am, c=c, pa=pa, p=p, m=m, col=col, young=young, old=old, w3=w3, rr=rr, north=north, east=east)


def top(img, z, N, R, s=0):
    v, u = np.mgrid[0:N, 0:N]
    u = (u + 0.5) / N * 2 * R - R
    v = (v + 0.5) / N * 2 * R - R
    k = u * np.cos(z['pa']) - v * z['c'] * np.sin(z['pa'])
    e = u * np.sin(z['pa']) + v * z['c'] * np.cos(z['pa'])
    return nd.map_coordinates(
        nd.gaussian_filter(img, s) if s else img,
        [k / z['am'] + z['n'] / 2 - 0.5, -e / z['am'] + z['n'] / 2 - 0.5],
        order=1,
        mode='constant',
    ), np.hypot(u, v)


def gaia(name, ra0, dec0):
    """members of a Magellanic Cloud, told by their motion: ra, dec, parallax, its error, two motions, magnitude, color"""
    path = os.path.join(archive.FOLDER, name + '-gaia.npy')
    if not os.path.exists(path):
        spec = importlib.util.spec_from_file_location('clusters', os.path.join(HERE, '../stars/find-clusters.py'))
        clusters = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(clusters)
        clusters.COLUMNS[:] = ['ra', 'dec', 'parallax', 'parallax_error', 'pmra', 'pmdec', 'phot_g_mean_mag', 'bp_rp']
        east, north = {'lmc': (1.86, 0.35), 'smc': (0.76, -1.26)}[name]

        def keep(a, d, p, pe, mx, my, m, c):
            return (
                (np.abs(p) < 4 * pe + 0.02)
                & (np.hypot(mx - east, my - north) < np.where(m < 18, 0.9, 2.2))
                & (m < 20.3)
            )

        np.save(path, clusters.around(clusters.gaia.list_files(), ra0, dec0, 15, keep).astype('f4'))
    return np.load(path)


def stars(name, z, LY, R, span, most, thick, rng, zed=None):
    m, col, p = z['m'], z['col'], z['p']
    north = (p[:, 1] - z['n'] / 2 + 0.5) * z['am']
    east = -(p[:, 0] - z['n'] / 2 + 0.5) * z['am']
    u = north * np.cos(z['pa']) + east * np.sin(z['pa'])
    v = (-north * np.sin(z['pa']) + east * np.cos(z['pa'])) / z['c']
    k = np.nonzero(
        ((col < 0.45) | (col > 1.55) & (m < 15.2) | (m < 13.2) & (col < 0.2)) & (np.hypot(u, v) < R) & (m > 9.5)
    )[0]
    k = k[np.argsort(m[k])][:most]
    h = rng.normal(0, thick, len(k))
    # keep each where it is on the sky: moving up means moving across the disk
    Z = h
    v2 = v[k] + 0 * Z
    if zed is not None:
        Z = zed(u[k], v[k], rng)
    li = np.clip(1.5 * 10 ** (-0.4 * (m[k] - 12.5) * 0.55), 0.05, 3)
    sz = np.clip(0.016 * 10 ** (-0.4 * (m[k] - 13) * 0.3), 0.008, 0.03)
    red = np.clip((col[k] - 0.35) / 2.2, 0, 1)
    red = np.where(col[k] < 0.45, np.clip((col[k] + 0.25) * 0.3, 0, 0.2), 0.55 + red * 0.45)
    knots(name, np.c_[u[k], v2, Z] / 1000, span, li, sz, red, red * 0)


shade = lambda a, hi, g=0.5: 255 * np.clip(a / hi, 0, 1) ** g


def large_cloud():
    """Glowing dust from WISE, young and old stars from Gaia, and the 26,000 brightest young stars one by one."""
    LY = 161700.0
    N, R = 2048, 20000.0
    z = cloud('lmc', 80.5, -69.4, LY, 365, 130, 34, N, R, None)
    w3, q = top(z['w3'], z, N, R, 0.6)
    y1, _ = top(z['young'], z, N, R, 1.3)
    y2, _ = top(z['young'], z, N, R, 6)
    o, _ = top(z['old'], z, N, R, 5)

    rim = np.clip((19500 - q) / 5000, 0, 1)
    rim = rim * rim * (3 - 2 * rim)
    r_ = shade(np.maximum(w3 - 1.6, 0), 55) * rim
    g_ = shade(y1 * 0.65 + y2 * 0.35, 0.75) * rim
    b_ = shade(np.maximum(o - 0.25, 0), 8.2) * rim
    save('large-magellanic-cloud', (r_, g_, b_), 88)
    stars('large-magellanic-cloud', z, LY, 17500, 24, 26000, 180, np.random.default_rng(5))


def small_cloud():
    """The same for the Small Cloud. Two star clusters of our own galaxy in front of it are taken out."""
    LY = 203700.0
    N, R = 1536, 10500.0
    z = cloud('smc', 14.5, -72.8, LY, 190, 45, 0, N, R, None)
    n = z['n']
    g = grid(14.5, -72.8, 190, n)
    yy, xx = np.mgrid[0:n, 0:n]
    bad = np.zeros((n, n), bool)
    for ra, dec, s in ((6.02, -72.08, 28), (15.81, -70.85, 11)):
        x, y = g.all_world2pix([[ra, dec]], 0)[0]
        bad |= np.hypot(xx - x, yy - y) < s * n / 380
    w = fill(z['w3'], ~bad)
    w = nd.median_filter(w, 3)
    small = nd.zoom(nd.percentile_filter(w[::8, ::8], 25, 41), 8, order=1)[:n, :n]
    w = w - small
    w3, q = top(w, z, N, R, 0.6)
    y1, _ = top(z['young'], z, N, R, 1.6)
    y2, _ = top(z['young'], z, N, R, 8)
    o, _ = top(z['old'], z, N, R, 7)
    body = np.clip(nd.gaussian_filter(y2, 20) / 0.02, 0, 1)

    rim = np.clip((10300 - q) / 3500, 0, 1)
    rim = rim * rim * (3 - 2 * rim)
    r_ = shade(np.maximum(w3 - 0.35, 0), np.percentile(w3, 99.9)) * rim * body
    g_ = shade(y1 * 0.6 + y2 * 0.4, np.percentile(y1, 99.8)) * rim
    b_ = shade(np.maximum(o - np.percentile(o[q < 10000], 8), 0), o.max()) * rim
    save('small-magellanic-cloud', (r_, g_, b_), 88)

    def zed(u, v, rng):
        return 0.75 * u + rng.normal(0, 2300, len(u))

    stars('small-magellanic-cloud', z, LY, 10000, 24, 9000, 0, np.random.default_rng(6), zed)


def andromeda():
    """Dust and gas from WISE at 12 micrometers, young stars and their clusters from GALEX in ultraviolet."""

    def read():
        return {
            **{f'w{b}': mosaic(wise_items(10.6847, 41.2687, 100, b), 10.6847, 41.2687, 100, 2048) for b in (1, 3)},
            **{
                b: mosaic(
                    galex_items(r'\d+-(NGA_M31_MOS\d+|NGA_M31_F\d|PS_M31_MOS\d+)', b, 800), 10.6847, 41.2687, 100, 2048
                )
                for b in 'nf'
            },
        }


    d = data('m31', read)
    w1, w3, nuv, fuv = [np.nan_to_num(d[k], nan=float(np.nanmedian(d[k]))) for k in ('w1', 'w3', 'n', 'f')]
    n = 2048
    half = 100.0
    PA, INC, LY = 38, 77.5, 2.5e6
    bg = lambda a: np.median(a[np.r_[0:200, -200:0]][:, np.r_[0:300, -300:0]])

    def star(a, k, t):
        m = nd.median_filter(a, k)
        hot = a > m + t * (np.abs(m - bg(a)) + 1.5 * np.std((a - m)[np.abs(a - m) < np.percentile(np.abs(a - m), 90)]))
        hot = nd.binary_dilation(hot, iterations=2)
        return np.where(hot, m, a)

    w1s = star(w1 - bg(w1), 13, 0.35)
    yy, xx = np.mgrid[0:n, 0:n]
    north = (yy - n / 2 + 0.5) * half * 2 / n
    east = -(xx - n / 2 + 0.5) * half * 2 / n
    pa = np.radians(PA)
    u = north * np.cos(pa) + east * np.sin(pa)
    v = (-north * np.sin(pa) + east * np.cos(pa)) / np.cos(np.radians(INC))
    r = np.hypot(u, v) * 727 / 1000.0
    # foreground dust: a smooth plane fitted outside the disk
    out = r > 95

    def flat(a):
        P = np.stack([np.ones_like(u), u, v * 0.2, u * u / 100, v * v / 2500, u * v / 500], -1)
        s = (slice(None, None, 8),) * 2
        m = out[s] & (np.abs(a[s] - np.median(a[s][out[s]])) < 4 * np.std(a[s][out[s]]))
        c = np.linalg.lstsq(P[s][m], a[s][m], rcond=None)[0]
        return a - P @ c

    w3s = flat(star(w3, 9, 0.6))
    w3s -= w1s * np.median((w3s / np.maximum(w1s, 1e-3))[(r < 2.5)]) * 0.9
    f = flat(fuv)
    nn = flat(nuv)
    w1, w3, nuv = w1s.astype('f4'), w3s, nn
    n = 2048
    half = 100.0
    PA, INC, LY = 38, 77.5, 2.5e6
    YS = 1
    N, R = 1536, 88000.0
    am = half * 2 / n / 60 * np.pi / 180 * LY  # ly per pixel
    yy, xx = np.mgrid[0:n, 0:n]
    north = (yy - n / 2 + 0.5) * am
    east = -(xx - n / 2 + 0.5) * am
    pa = np.radians(PA)
    U = north * np.cos(pa) + east * np.sin(pa)
    V = YS * (-north * np.sin(pa) + east * np.cos(pa)) / np.cos(np.radians(INC))
    rr = np.hypot(U, V)
    # companions and a bright star of our own out
    bad = np.zeros((n, n), bool)
    for ra, dec, size in ((10.0921, 41.6853, 11), (10.6743, 40.8652, 4.5)):
        e = (ra - 10.6847) * np.cos(np.radians(dec)) * np.pi / 180 * LY
        k = (dec - 41.2687) * np.pi / 180 * LY
        bad |= np.hypot(east - e, north - k) < size / 60 * np.pi / 180 * LY
    g = nd.gaussian_filter(f, 6) * (rr > 50000)
    i = np.unravel_index(np.argmax(np.where(bad, 0, g)), g.shape)
    bad |= np.hypot(yy - i[0], xx - i[1]) < 75
    f, w3, nuv = [fill(a, ~bad) for a in (f, w3, nuv)]
    # the old heart glows in ultraviolet too
    prof = np.array([np.percentile(f[(rr > a) & (rr < a + 600)], 30) for a in range(0, 16000, 600)])
    f2 = f - np.interp(rr, np.arange(0, 16000, 600) + 300, prof) * (rr < 16000)

    def top(img):
        v, u = np.mgrid[0:N, 0:N]
        u = (u + 0.5) / N * 2 * R - R
        v = (v + 0.5) / N * 2 * R - R
        c = YS * np.cos(np.radians(INC))
        k = u * np.cos(pa) - v * c * np.sin(pa)
        e = u * np.sin(pa) + v * c * np.cos(pa)
        return nd.gaussian_filter1d(
            nd.map_coordinates(img, [k / am + n / 2 - 0.5, -e / am + n / 2 - 0.5], order=1, mode='nearest'), 1.8, axis=1
        ), np.hypot(u, v)

    w3c = nd.gaussian_filter(w3, 0.7)
    w3c = np.where(rr < 0, np.minimum(w3c, np.median(w3c[(rr > 2600) & (rr < 4000)])), w3c)
    dust, q = top(np.maximum(w3c, 0))
    young, _ = top(np.maximum(nd.gaussian_filter(f2, 0.6), 0))
    ang = lambda a: np.interp(
        q, np.arange(0, 9000, 300) + 150, [a[(q >= t) & (q < t + 300)].mean() for t in range(0, 9000, 300)]
    )
    core = np.clip((q - 2500) / 4500, 0, 1)
    dust = dust * core + np.minimum(ang(dust), 6) * (1 - core)
    young = young * core
    rim = np.clip((86000 - q) / 14000, 0, 1)

    D = 255 * np.sqrt(np.clip((dust - 0.8) / 46, 0, 1)) * rim
    Y = 255 * np.sqrt(np.clip((young - 0.00016) / 0.022, 0, 1)) * rim
    save('andromeda', (D, Y, Y * 0), 90)
    # knots: real peaks in the ultraviolet
    s = nd.gaussian_filter(f2, 0.8) - nd.gaussian_filter(f2, 4)
    pk = (s == nd.maximum_filter(s, 3)) & (s > 0.0011) & (rr < 82000) & (rr > 5000)
    y, x = np.nonzero(pk)
    st = s[y, x]
    o = np.argsort(-st)[:9000]
    y, x, st = y[o], x[o], st[o]
    rng = np.random.default_rng(3)
    u = U[y, x] + rng.normal(0, 30, len(o))
    v = V[y, x] + rng.normal(0, 130, len(o))
    hot = np.clip(w3[y, x] / 18, 0, 1)
    pink = (rng.random(len(o)) < 0.08 + 0.38 * hot) * (0.55 + 0.45 * rng.random(len(o)))
    li = np.clip(0.55 * (st / st[60]) ** 0.6, 0.05, 2.2)
    sz = np.clip(0.05 * (st / st[60]) ** 0.25, 0.018, 0.09)
    knots(
        'andromeda',
        np.c_[u, v, rng.normal(0, 130, len(o))] / 1000,
        90,
        li * np.where(pink > 0, 0.7, 1),
        sz * np.where(pink > 0, 1.6, 1),
        rng.random(len(o)) * 0.25,
        pink,
    )


def cigar():
    """Hydrogen's red light and the reddening by dust, from Hubble. Not turned: we see it from the side."""
    d = data(
        'm82-hst',
        lambda: {b: hst('10776', b, 148.9685, 69.6797, 4.2, 2048) for b in ('f814w', 'f658n', 'f555w', 'f435w')},
    )
    n = 2048
    half = 4.2
    LY = 11.8e6
    PA = 66
    N, R = 1536, 14000.0
    i, v, b, h = [np.where(np.isfinite(d[k]), d[k], 0) for k in ('f814w', 'f555w', 'f435w', 'f658n')]
    ok = np.isfinite(d['f435w']) & np.isfinite(d['f814w']) & np.isfinite(d['f658n'])
    i, v, b, h = [nd.median_filter(a, 3) for a in (i, v, b, h)]
    sk = lambda a: np.percentile(a[ok], 3)
    i, v, b, h = [a - sk(a) * 1.0 for a in (i, v, b, h)]
    am = half * 2 / n / 60 * np.pi / 180 * LY
    yy, xx = np.mgrid[0:n, 0:n]
    north = (yy - n / 2 + 0.5) * am
    east = -(xx - n / 2 + 0.5) * am
    pa = np.radians(PA)
    U = north * np.cos(pa) + east * np.sin(pa)
    W = north * np.sin(pa) - east * np.cos(pa)  # W: PA 336, 'up' the far northern cone
    c = np.sqrt(np.maximum(i, 1e-4) * np.maximum(v, 1e-4))
    far = (np.abs(U) > 5200) & (np.abs(W) < 1200) & ok
    k = np.median(h[far] / c[far])
    gas = nd.gaussian_filter(h - k * c, 1.6)
    star = (
        nd.gaussian_filter(
            (i > nd.median_filter(i[::2, ::2], 15).repeat(2, 0).repeat(2, 1) * 1.8 + 0.06).astype('f4'), 1
        )
        > 0.35
    )
    star &= np.hypot(U, W) > 2500
    star = nd.binary_dilation(star, iterations=4)
    bright = np.hypot(xx - 1395, yy - (2048 - 1475)) < 150
    bright |= np.hypot(xx - 1658, yy - (2048 - 1680)) < 60
    gas = fill(gas, ok & ~bright & ~star) - 0.0078
    soft = nd.gaussian_filter(gas, 4)
    wide = nd.gaussian_filter(gas, 9)
    a = np.clip(soft / 0.02, 0, 1)
    gas = gas * a + soft * (1 - a)
    a = np.clip(wide / 0.006, 0, 1)
    gas = gas * a + wide * (1 - a)
    gas *= np.clip(np.hypot(W, 1) / 1, 0, 1)
    red = np.log(np.maximum(nd.gaussian_filter(i, 1.2), 0.02) / np.maximum(nd.gaussian_filter(b, 1.2), 0.008))
    good = ok & ~bright & ~star & (i > 0.12)
    base = np.median(red[far & good])
    red = nd.gaussian_filter(fill(np.where(good, red - base, 0), good | ~ok | (i <= 0.12)), 0.8)

    def turn(a):
        w, u = np.mgrid[0:N, 0:N]
        u = (u + 0.5) / N * 2 * R - R
        w = (w + 0.5) / N * 2 * R - R
        e = u * np.sin(pa) - w * np.cos(pa)
        q = u * np.cos(pa) + w * np.sin(pa)
        return nd.map_coordinates(a, [q / am + n / 2 - 0.5, -e / am + n / 2 - 0.5], order=1, mode='constant'), u, w

    g, u, w = turn(gas)
    r_, _, _ = turn(red)
    L, _, _ = turn(np.where(ok, i, 0))
    cov, _, _ = turn(nd.gaussian_filter(nd.binary_erosion(ok, iterations=30).astype('f4'), 14))
    edge = np.clip(cov, 0, 1) * np.clip((R * 1.0 - np.hypot(u, w)) / 3000, 0, 1)

    G = 255 * np.clip(np.log1p(np.maximum(g - 0.0006, 0) * edge / 0.004) / np.log1p(1.2 / 0.004), 0, 1)
    D = 255 * np.clip(r_ / 1.5, 0, 1) * edge
    save('cigar', (G, D, 255 * np.clip(L / np.percentile(L, 99.95), 0, 1) ** 0.4 * edge), 88)


def cartwheel():
    """Dust from Webb at 7.7 micrometers, young stars at 0.9 and old ones at 3.6; the wheel and its companion."""

    def read():
        got = {
            b: jwst(
                f'jwst/public/jw02727/L3/t/o002/jw02727-o002_t062_nircam_clear-{b}_i2d.fits',
                9.4213,
                -33.7163,
                1.3,
                1600,
            )
            for b in ('f090w', 'f200w', 'f356w')
        }
        return {
            **got,
            'f770w': jwst(
                'jwst/public/jw02727/L3/t/o007/jw02727-o007_t062_miri_f770w_i2d.fits', 9.4213, -33.7163, 1.3, 1600
            ),
        }

    d = data('cart', read)
    n = 1600
    s = 2.6 * 60 / n
    K = 420e6 * np.pi / 180 / 3600 / 1000  # kly per arcsecond
    raw = {k: d[k] for k in d.files}
    ok = np.isfinite(raw['f090w']) & np.isfinite(raw['f200w']) & np.isfinite(raw['f356w'])
    yy, xx = np.mgrid[0:n, 0:n]

    def P(x, y):
        return x * 1.6, (1000 - y) * 1.6

    bad = ~ok
    for x, y, r in ((767, 548, 34), (154, 690, 50), (570, 340, 5), (582, 340, 6)):
        X, Y = P(x, y)
        bad |= np.hypot(xx - X, yy - Y) < r * 1.6
    I = {}
    for k in ('f090w', 'f200w', 'f356w', 'f770w'):
        a = np.where(np.isfinite(raw[k]), raw[k], 0)
        m = np.isfinite(raw[k])
        E = np.hypot(xx - P(558, 504)[0], yy - P(558, 504)[1])
        sky = m & (E > 300 * 1.6) & (E < 400 * 1.6) & (xx > P(420, 0)[0])
        t = np.stack([np.ones_like(xx), (xx - 800) / 800, (yy - 800) / 800], -1)
        v = a[sky]
        g = np.abs(v - np.median(v)) < 2 * np.percentile(np.abs(v - np.median(v)), 60)
        a = a - t @ np.linalg.lstsq(t[sky][g], v[g], rcond=None)[0]
        I[k] = fill(a, ~(bad | ~m))

    def cut(a, cx, cy, INC, PA, R, N):
        c = np.cos(np.radians(INC))
        pa = np.radians(PA)
        v, u = np.mgrid[0:N, 0:N]
        u = ((u + 0.5) / N * 2 - 1) * R / K
        v = ((v + 0.5) / N * 2 - 1) * R / K
        k = u * np.cos(pa) - v * c * np.sin(pa)
        e = u * np.sin(pa) + v * c * np.cos(pa)
        return nd.map_coordinates(a, [cy + k / s, cx - e / s], order=1, mode='constant'), np.hypot(u, v) * K

    E = np.hypot(xx - P(505, 503)[0], yy - P(505, 503)[1])
    ratio = nd.gaussian_filter(I['f356w'], 1.5) / np.maximum(nd.gaussian_filter(I['f090w'], 1.5), 0.02)
    peak = (
        nd.gaussian_filter(I['f356w'], 1.5)
        - nd.median_filter(nd.gaussian_filter(I['f356w'], 1)[::3, ::3], 15).repeat(3, 0).repeat(3, 1)[:n, :n]
        if n % 3 == 0
        else nd.gaussian_filter(I['f356w'], 1.5)
        - nd.zoom(nd.median_filter(nd.gaussian_filter(I['f356w'], 1)[::4, ::4], 13), 4, order=1)
    )
    red = (ratio > 1.05) & (peak > 0.05) & (E > 95 * 1.6)
    red = nd.binary_dilation(red, iterations=6)
    for k in I:
        I[k] = fill(I[k], ~red)
    x0, y0 = grid(9.4213, -33.7163, 1.3, n).all_world2pix([[9.4213, -33.7163]], 0)[0]
    sq = lambda a, h, g=0.5: 255 * np.clip(a / h, 0, 1) ** g

    def bake(name, cx, cy, inc, pa, R, N, h, rim0):
        a = {k: cut(I[k], cx, cy, inc, pa, R, N)[0] for k in I}
        q = cut(I['f090w'], cx, cy, inc, pa, R, N)[1]
        # patches of background galaxies are red points: leave them
        old = nd.gaussian_filter(a['f356w'], 2.2)
        young = np.maximum(a['f090w'] - 0.30 * nd.gaussian_filter(a['f356w'], 1.2), 0)
        gas = np.maximum(a['f770w'] - 0.35 * a['f356w'], 0)
        rim = np.clip((R * 0.995 - q) / (R * rim0), 0, 1)
        rim = rim * rim * (3 - 2 * rim)

        save(name, (sq(gas - h[3], h[0]) * rim, sq(young - h[4], h[1]) * rim, sq(old - h[5], h[2]) * rim), 90)

    bake('cartwheel', x0, y0, 40, 129, 100, 1536, (4.0, 0.5, 2.5, 0.06, 0.02, 0.02), 0.10)
    # The brightest clusters, one by one, in the wheel and in its companion.
    fine = nd.gaussian_filter(I['f090w'], 0.7)
    fine -= nd.zoom(nd.median_filter(I['f090w'][::2, ::2], 9), 2, order=1)[:n, :n]
    v, u = np.nonzero((fine == nd.maximum_filter(fine, 5)) & (fine > 0.05) & (E > 9 * 1.6))
    c, pa = np.cos(np.radians(40)), np.radians(129)
    north, east = (v - y0) * s * K, -(u - x0) * s * K
    x, y = north * np.cos(pa) + east * np.sin(pa), (-north * np.sin(pa) + east * np.cos(pa)) / c
    keep = (np.hypot(x, y) < 88) | (np.hypot(x + 20, y + 149.6) < 26)
    x, y, light = x[keep], y[keep], fine[v, u][keep]
    dusty = np.clip(I['f770w'][v, u][keep] / 6, 0, 1)
    rng = np.random.default_rng(7)
    print('clusters', len(x), np.percentile(light, [50, 90, 99]))
    pink = (rng.random(len(x)) < 0.15 + 0.4 * dusty) * (0.4 + 0.4 * rng.random(len(x)))
    place = np.c_[x, y, rng.normal(0, 0.35, len(x))]
    knots('cartwheel', place, 170, np.clip(light, 0.03, 4) ** 0.7 * 1.2, 0.22 * (light / 0.2) ** 0.2, rng.random(len(x)) * 0.35, pink)
    bake('cartwheel-companion', *P(322, 180), 40, 129, 32, 512, (4.0, 0.5, 2.5, 0.06, 0.012, 0.02), 0.25)


def antennae():
    """Gas, young and old stars, dust and clusters from Hubble; Pan-STARRS continues the glow past the picture's edge. Not turned."""
    d = data(
        'antennae-hst',
        lambda: {b: hst('10188', b, 180.4730, -18.8780, 1.9, 1600) for b in ('f814w', 'f658n', 'f550m', 'f435w')},
    )
    n = 1600
    s = 3.8 * 60 / n
    K = 69e6 * np.pi / 180 / 3600 / 1000
    am = s * K
    R, N = 42.0, 1536
    I, V, B, H = [np.where(np.isfinite(d[k]), d[k], 0) for k in ('f814w', 'f550m', 'f435w', 'f658n')]
    ok = (
        np.isfinite(d['f435w'])
        & np.isfinite(d['f814w'])
        & np.isfinite(d['f658n'])
        & (d['f814w'] != 0)
        & (d['f435w'] != 0)
    )
    ok = nd.binary_erosion(nd.binary_opening(ok, iterations=3), iterations=8)
    I, V, B, H = [nd.median_filter(a, 3) * 0.6 + a * 0.4 for a in (I, V, B, H)]
    yy, xx = np.mgrid[0:n, 0:n]
    sky = lambda a: np.percentile(a[ok], 0.7)
    I, V, B, H = [a - sky(a) for a in (I, V, B, H)]
    p = data(
        'antennae-ps1',
        lambda: {
            'i': mosaic(
                ps1_items(180.48, -18.90, 14, 'i', max(1, int(14 * 120 / 1400 / 0.25 / 1.4))), 180.48, -18.90, 14, 1400
            )
        },
    )
    i_ = nd.gaussian_filter(np.nan_to_num(p['i']), 1.5)
    pn = 1400
    ps = 28 * 60 / pn
    e = -(xx - n / 2 + 0.5) * s
    q = (yy - n / 2 + 0.5) * s
    dx = (180.4730 - 180.48) * np.cos(np.radians(18.9)) * 3600
    dy = (18.90 - 18.878) * 3600
    W = nd.map_coordinates(i_, [(q + dy) / ps + pn / 2 - 0.5, -(e + dx) / ps + pn / 2 - 0.5], order=1)
    si = nd.gaussian_filter(I, 3)
    m = ok & (si > 0.1) & (si < 0.6)
    f = np.median(si[m] / np.maximum(W[m], 1e-3))
    print('ps1 scale', f, np.percentile((si / np.maximum(W, 1e-3))[m], [10, 90]))
    soft = np.clip(nd.gaussian_filter(nd.binary_erosion(ok, iterations=25).astype('f4'), 12), 0, 1)
    W = nd.gaussian_filter(nd.minimum_filter(nd.median_filter(W[::4, ::4], 21), 5), 5).repeat(4, 0).repeat(4, 1)
    W = np.clip(W * f, 0, 0.5)
    Iall = np.where(ok, I, 0) * soft + W * (1 - soft)
    # foreground star and its like: Gaia-bright points far from the center
    for X, Y, r in ((250, 338, 9), (494, 943, 9), (800, 158, 42), (770, 172, 30)):
        b = np.hypot(xx - X * 1.6, yy - (1000 - Y) * 1.6) < r * 1.6
        Iall = fill(Iall, ~b)
        I = fill(I, ~b)
        B = fill(B, ~b)
        H = fill(H, ~b)
        V = fill(V, ~b)
    g = nd.gaussian_filter
    c = np.sqrt(np.maximum(I, 1e-4) * np.maximum(V, 1e-4))
    smooth = ok & (g(I, 3) > 0.12) & (g(I, 3) < 0.35)
    k = np.median((g(H, 2) / g(c, 2))[smooth])
    gas = np.maximum(g(H - k * c, 1.0) - 0.003, 0) * soft
    red = np.log(np.maximum(g(I, 1.0), 0.03) / np.maximum(g(B, 1.0), 0.008))
    base = np.median(red[smooth])
    w = np.clip((g(I, 4) - 0.05) / 0.15, 0, 1) * soft
    red = np.clip(red - base, -1.5, 2.2) * w
    rs = g(red, 0.8)
    dust = np.maximum(
        np.minimum(rs, nd.median_filter(rs[::2, ::2], 11).repeat(2, 0).repeat(2, 1) * 1.5 + 0.12) - 0.06, 0
    )
    lo = nd.zoom(nd.median_filter(Iall[::4, ::4], 11), 4, order=1)
    core = (
        np.minimum(np.hypot(xx - 540 * 1.6, yy - (1000 - 340) * 1.6), np.hypot(xx - 505 * 1.6, yy - (1000 - 625) * 1.6))
        < 60
    )
    point = ~core & (g(Iall, 1.5) > lo * 1.35 + 0.02)
    Iold = np.where(nd.binary_dilation(point, iterations=3), lo, Iall)
    old = g(Iold, 3.5)
    young = np.maximum(g(B, 0.6) - g(I, 0.9) * np.exp(-base) * 0.92 - 0.012, 0) * soft

    def turn(a):
        v, u = np.mgrid[0:N, 0:N]
        u = (u + 0.5) / N * 2 * R - R
        v = (v + 0.5) / N * 2 * R - R
        return nd.map_coordinates(a, [u / am + n / 2 - 0.5, -v / am + n / 2 - 0.5], order=1, mode='constant'), np.hypot(
            u, v
        )

    sq = lambda a, h: 255 * np.sqrt(np.clip(a / h, 0, 1))
    r = turn(old)[1]
    rim = np.clip((R * 0.99 - r) / (R * 0.18), 0, 1)
    rim = rim * rim * (3 - 2 * rim)
    T = lambda a: turn(a)[0] * rim
    save('antennae', (sq(T(gas), 0.6), sq(T(young), 1.2), sq(T(old), 2.5)), 90)
    im = Image.fromarray(np.clip(T(dust) / 1.8 * 255 + 0.5, 0, 255).astype('u1')[::-1]).resize(
        (1024, 1024), Image.LANCZOS
    )
    im.save(f'{OUT}/antennae-dust.webp', quality=86, method=6)
    # single clusters
    top = g(B, 0.8) - nd.median_filter(g(B, 0.8)[::2, ::2], 9).repeat(2, 0).repeat(2, 1)
    top = np.where(np.hypot(xx - 790 * 1.6, yy - 840 * 1.6) < 75, 0, top)
    lone = (g(red, 1) > 0.25) & (g(Iold, 8) < 0.16)
    top[lone] = 0
    pk = (top == nd.maximum_filter(top, 5)) & (top > 0.03) & (soft > 0.9) & (g(I, 6) > 0.09)
    Y, X = np.nonzero(pk)
    L = top[Y, X]
    o = np.argsort(-L)[:3500]
    Y, X, L = Y[o], X[o], L[o]
    x = (Y - n / 2 + 0.5) * am
    y = -(X - n / 2 + 0.5) * am
    own = gas[Y, X] / np.maximum(L, 0.02)
    hue = g(red, 1)[Y, X]

    pink = np.clip(own * 1.6 - 0.05, 0, 0.85)
    heat = np.clip(0.25 + hue * 0.5, 0, 1)
    knots(
        'antennae', np.c_[x, y, 0 * x], 42.0, np.clip(L, 0.02, 12) ** 0.75 * 0.5, 0.10 * (L / 0.1) ** 0.22, heat, pink
    )


MAKE = {
    'andromeda': andromeda,
    'large-magellanic-cloud': large_cloud,
    'small-magellanic-cloud': small_cloud,
    'cigar': cigar,
    'cartwheel': cartwheel,
    'antennae': antennae,
}
if __name__ == '__main__':
    archive.FOLDER = sys.argv[1]
    for name in sys.argv[2:]:
        MAKE[name]()
