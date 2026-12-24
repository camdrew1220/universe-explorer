"""Reads galaxies from the public archives on Amazon Web Services, for bake-maps.py.

Everything ends up on a grid with north up (row 0 is the south) around one point of the sky:
WISE and GALEX tiles, Pan-STARRS cells, Hubble mosaics and Webb pictures. Overlapping
pictures are leveled to agree, then averaged. The lists of what lies where take a few minutes
to make and are kept in the working folder.
"""

import gzip, io, json, os, re, time, urllib.error, urllib.parse, urllib.request
import concurrent.futures as cf
import numpy as np
from astropy.io import fits
from astropy.wcs import WCS

ST = 'https://stpubdata.s3.us-east-1.amazonaws.com'
IR = 'https://nasa-irsa-wise.s3.us-west-2.amazonaws.com'


def get(url, rng=None, tries=5):
    for k in range(tries):
        try:
            r = urllib.request.Request(url.replace('+', '%2B'), headers={'Range': 'bytes=%d-%d' % rng} if rng else {})
            return urllib.request.urlopen(r, timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 416):
                raise
            time.sleep(1 + k)
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(1 + k)


def ls(bucket, prefix, folders=False):
    out, tok = [], ''
    while True:
        u = f'{bucket}/?list-type=2&prefix={urllib.parse.quote(prefix)}' + ('&delimiter=/' if folders else '')
        if tok:
            u += '&continuation-token=' + urllib.parse.quote(tok, safe='')
        p = get(u).decode()
        out += (
            re.findall(r'<CommonPrefixes><Prefix>([^<]+)</Prefix>', p)
            if folders
            else re.findall(r'<Key>([^<]+)</Key>', p)
        )
        if folders:
            out += [k for k in re.findall(r'<Key>([^<]+)</Key>', p)]
        m = re.search(r'<NextContinuationToken>([^<]+)', p)
        if not m:
            return out
        tok = m[1]


def headers(b):
    """all FITS headers found at start of bytes (skips nothing: returns list of (header, dataoffset) for first two)"""
    out = []
    o = 0
    for _ in range(2):
        s = o
        while True:
            blk = b[o : o + 2880]
            o += 2880
            if len(blk) < 2880:
                return out
            if re.search(rb'END {77}', blk):
                break
        h = fits.Header.fromstring(b[s:o].decode('latin1'))
        out.append((h, o))
        if h.get('NAXIS', 0):
            break
    return out


def grid(ra, dec, half, n):
    """TAN grid, north up when row 0 is the SOUTH (fits style). half in arcmin"""
    g = WCS(naxis=2)
    g.wcs.ctype = ['RA---TAN', 'DEC--TAN']
    g.wcs.crval = [ra, dec]
    g.wcs.crpix = [n / 2 + 0.5] * 2
    g.wcs.cdelt = [-half / 30 / n, half / 30 / n]
    return g


class Sum:
    def __init__(s, g, n):
        s.g = g
        s.n = n
        s.t = np.zeros((n, n))
        s.w = np.zeros((n, n))

    def add(s, wcs, data, ok, weight=1.0, bin=1, interp=False):
        """adds a picture, binned by `bin`; splats bilinearly, or if the grid is finer than the pixels samples it instead"""
        n = s.n
        ny, nx = data.shape
        ny //= bin
        nx //= bin
        d = np.where(ok, data, 0)[: ny * bin, : nx * bin].reshape(ny, bin, nx, bin).sum((1, 3))
        c = ok[: ny * bin, : nx * bin].reshape(ny, bin, nx, bin).sum((1, 3))
        d = d / np.maximum(c, 1)
        c = c / bin / bin
        if interp:
            from scipy import ndimage as nd

            yy, xx = np.mgrid[0:n, 0:n]
            sky = s.g.all_pix2world(np.c_[xx.ravel(), yy.ravel()], 0)
            p = wcs.all_world2pix(sky, 0)
            x = (p[:, 0] + 0.5) / bin - 0.5
            y = (p[:, 1] + 0.5) / bin - 0.5
            cc = nd.map_coordinates(c, [y, x], order=1, cval=0).reshape(n, n)
            dd = nd.map_coordinates(d * c, [y, x], order=1, cval=0).reshape(n, n)
            m = cc > 0.6
            s.t[m] += (dd / np.maximum(cc, 0.01) * weight)[m]
            s.w[m] += weight
            return
        yy, xx = np.mgrid[0:ny, 0:nx]
        sky = wcs.all_pix2world(np.c_[(xx.ravel() + 0.5) * bin - 0.5, (yy.ravel() + 0.5) * bin - 0.5], 0)
        x, y = s.g.all_world2pix(sky, 0).T
        g = c.ravel() > 0.5
        x, y, v = x[g], y[g], d.ravel()[g]
        for dx in (0, 1):
            for dy in (0, 1):
                ix, iy = np.floor(x).astype(int) + dx, np.floor(y).astype(int) + dy
                w = (1 - abs(x - ix)) * (1 - abs(y - iy)) * weight
                i = (ix >= 0) & (iy >= 0) & (ix < n) & (iy < n)
                np.add.at(s.t, (iy[i], ix[i]), (w * v)[i])
                np.add.at(s.w, (iy[i], ix[i]), w[i])

    def done(s, least=0.05):
        return np.where(s.w > least, s.t / np.maximum(s.w, least), np.nan).astype('f4')


def near(ra, dec, r0, d0):
    a, b, c, d = map(np.radians, (ra, dec, r0, d0))
    return np.degrees(np.arccos(np.clip(np.sin(b) * np.sin(d) + np.cos(b) * np.cos(d) * np.cos(a - c), -1, 1)))


def unz(b):
    return gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b


def wise_tiles(ra, dec, half):
    r = half / 60 * 1.42 + 1.1
    decs = abs(dec) + half / 60 * 1.42
    span = min(180, r / np.cos(np.radians(min(decs, 88))))
    out = []
    base = 'wise/allwise/images/p3am_cdd/'
    want = {'%02d' % (int(a) % 360 // 10) for a in np.arange(ra - span, ra + span + 1, 1)}
    dirs = []
    with cf.ThreadPoolExecutor(16) as ex:
        for l in ex.map(lambda p: ls(IR, base + p + '/', True), sorted(want)):
            dirs += l
        dirs = [d for d in dirs if near(int(d.split('/')[-2]) / 10, dec, ra, dec) < span + 1.2 or decs > 75]
        for l in ex.map(lambda p: ls(IR, p, True), dirs):
            for t in l:
                name = t.split('/')[-2]
                a = int(name[:4]) / 10
                b = int(name[5:8]) / 10 * (1 if name[4] == 'p' else -1)
                if near(a, b, ra, dec) < r:
                    out.append(t + name)
    return out


def level(items, g, n, k=None):
    """offsets that make overlapping pictures agree"""
    k = k or max(1, n // 256)
    m = n // k
    gg = g.deepcopy()
    gg.wcs.crpix = [m / 2 + 0.5] * 2
    gg.wcs.cdelt = np.array(g.wcs.cdelt) * k
    maps = []
    for w, d, ok in items:
        s = Sum(gg, m)
        b = max(1, int(gg.wcs.cdelt[1] / abs(np.linalg.det(w.pixel_scale_matrix)) ** 0.5 / 2))
        s.add(w, d, ok, bin=b)
        maps.append(s.done())
    N = len(maps)
    A = []
    B = []
    for i in range(N):
        for j in range(i):
            both = np.isfinite(maps[i]) & np.isfinite(maps[j])
            c = both.sum()
            if c > 20:
                r = np.zeros(N)
                r[i], r[j] = 1, -1
                wt = c**0.5
                A.append(r * wt)
                B.append(np.median(maps[i][both] - maps[j][both]) * wt)
    A.append(np.ones(N) * 1e-3)
    B.append(0)
    return np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]


def mosaic(items, ra, dec, half, n, bins=None, interp=False, leveled=True):
    g = grid(ra, dec, half, n)
    off = level(items, g, n) if leveled and len(items) > 1 else np.zeros(len(items))
    s = Sum(g, n)
    for (w, d, ok), o in zip(items, off):
        px = abs(np.linalg.det(w.pixel_scale_matrix)) ** 0.5 * 3600
        s.add(w, d - o, ok, bin=bins or max(1, int(half * 120 / n / px)), interp=interp)
    return s.done()


def wise_items(ra, dec, half, band, k=1):
    def one(p):
        b = unz(get(f'{IR}/{p}-w{band}-int-3.fits'))
        h = fits.open(io.BytesIO(b))[0]
        d = h.data.astype('f4')
        w = WCS(h.header, naxis=2)
        if k > 1:
            m = d.shape[0] // k
            d = np.nanmedian(d[: m * k, : m * k].reshape(m, k, m, k).transpose(0, 2, 1, 3).reshape(m, m, k * k), 2)
            u = w.deepcopy()
            u.wcs.crpix = (np.array(w.wcs.crpix) - 0.5) / k + 0.5
            u.wcs.cdelt = np.array(w.wcs.cdelt) * k
            w = u
        return w, d, np.isfinite(d)

    with cf.ThreadPoolExecutor(6) as ex:
        return list(ex.map(one, wise_tiles(ra, dec, half)))


def galex_items(pattern, band, least=0):
    out = []
    jobs = []
    for key, names in kept('galex.json', list_galex).items():
        rel, v = key[:3], key[3:]
        for x in names:
            if re.fullmatch(pattern, x):
                jobs.append(f'galex/{rel}/pipe/{v}/{x}/d/01-main/')

    def one(p):
        r = []
        for k in ls(ST, p):
            if k.endswith(f'-{band}d-int.fits.gz'):
                h = fits.open(io.BytesIO(unz(get(f'{ST}/{k}'))))[0]
                d = h.data.astype('f4')
                ny, nx = d.shape
                yy, xx = np.ogrid[:ny, :nx]
                rr = np.hypot(xx - h.header['CRPIX1'], yy - h.header['CRPIX2']) * abs(h.header['CDELT2'])
                r.append((WCS(h.header, naxis=2), d, (rr < 0.55) & np.isfinite(d), h.header.get('EXPTIME', 0), k))
        return r

    with cf.ThreadPoolExecutor(6) as ex:
        for r in ex.map(one, jobs):
            out += r
    out = [o for o in out if o[3] >= least]
    print('galex', band, [(o[4].split('/')[-1], round(o[3])) for o in out], flush=True)
    return [o[:3] for o in out]


def ps1_items(ra, dec, half, band, shrink=4, most=99):
    cand = sorted(
        (near(c[0], c[1], ra, dec), p) for p, c in kept('ps1grid.json', list_ps1).items() if c and c[0] is not None
    )
    items = []
    for dist, p in cand[:1]:

        def head(s):
            try:
                b = get(f'{ST}/{PS1}{p}/{s:03d}/rings.v3.skycell.{p}.{s:03d}.stk.{band}.unconv.fits', (0, 40000))
            except urllib.error.HTTPError:
                return None
            h = headers(b)[-1][0]
            h['NAXIS1'], h['NAXIS2'] = h['ZNAXIS1'], h['ZNAXIS2']
            for k in ('ZIMAGE',):
                del h[k]
            return s, h

        with cf.ThreadPoolExecutor(32) as ex:
            hs = [x for x in ex.map(head, range(100)) if x]
        want = []
        for s, h in hs:
            w = WCS(naxis=2)
            w.wcs.ctype = ['RA---TAN', 'DEC--TAN']
            w.wcs.crval = [h['CRVAL1'], h['CRVAL2']]
            w.wcs.crpix = [h['CRPIX1'], h['CRPIX2']]
            w.wcs.cdelt = [-h['CDELT1'], h['CDELT2']]
            x, y = w.all_world2pix([[ra, dec]], 0)[0]
            m = half * 240
            if -m < x < h['ZNAXIS1'] + m and -m < y < h['ZNAXIS2'] + m:
                want.append((s, w))

        def one(a):
            s, w = a
            b = get(f'{ST}/{PS1}{p}/{s:03d}/rings.v3.skycell.{p}.{s:03d}.stk.{band}.unconv.fits')
            h = fits.open(io.BytesIO(b))[1]
            d = h.data.astype('f4')
            H = h.header
            if 'BSOFTEN' in H:
                e = 2.5 / np.log(10)
                d = H['BOFFSET'] + H['BSOFTEN'] * 2 * np.sinh(d / e)
            d = d / H.get('EXPTIME', 1)
            k = shrink
            ny, nx = d.shape[0] // k, d.shape[1] // k
            ok = np.isfinite(d)[: ny * k, : nx * k].reshape(ny, k, nx, k).mean((1, 3))
            d = np.where(np.isfinite(d), d, 0)[: ny * k, : nx * k].reshape(ny, k, nx, k).mean((1, 3)) / np.maximum(
                ok, 0.01
            )
            v = WCS(naxis=2)
            v.wcs.ctype = w.wcs.ctype
            v.wcs.crval = w.wcs.crval
            v.wcs.cdelt = np.array(w.wcs.cdelt) * k
            v.wcs.crpix = (np.array(w.wcs.crpix) - 0.5) / k + 0.5
            return v, d, ok > 0.7

        with cf.ThreadPoolExecutor(3) as ex:
            items += list(ex.map(one, want))
        print('ps1', band, p, dist, [s for s, _ in want], flush=True)
    return items


FOLDER = '.'


def kept(name, make):
    """a list that is slow to make, from the working folder if it is there"""
    path = os.path.join(FOLDER, name)
    if not os.path.exists(path):
        json.dump(make(), open(path, 'w'))
    return json.load(open(path))


PS1 = 'panstarrs/ps1/public/rings.v3.skycell/'


def list_ps1():
    """where each of the 2,600 fields of Pan-STARRS is on the sky"""

    def one(p):
        for s in ('055', '045', '054', '010', '090'):
            try:
                b = get(f'{ST}/{PS1}{p}/{s}/rings.v3.skycell.{p}.{s}.stk.i.unconv.fits', (0, 40000))
            except Exception:
                continue
            h = headers(b)[-1][0]
            return p, (h.get('CRVAL1'), h.get('CRVAL2'))
        return p, None

    with cf.ThreadPoolExecutor(48) as ex:
        return dict(ex.map(one, [p.split('/')[-2] for p in ls(ST, PS1, True)]))


def list_galex():
    return {
        r + v: [x.split('/')[-2] for x in ls(ST, f'galex/{r}/pipe/{v}/', True)]
        for v in ('01-vsn', '02-vsn')
        for r in ('GR6', 'GR7')
    }


def list_hst():
    """which folders hold each program of the Advanced Camera for Surveys"""

    def one(f):
        try:
            return {m[1] for x in ls(ST, f, True) if (m := re.search(r'hst_(\d+)_', x))}, f
        except Exception:
            return set(), f

    found = {}
    with cf.ThreadPoolExecutor(32) as ex:
        for programs, f in ex.map(one, [p for p in ls(ST, 'hst/public/', True) if re.search(r'/j[89a-f]\w\w/$', p)]):
            for q in programs:
                found.setdefault(q, []).append(f)
    return found


def files(prog, band):
    o = []
    for f in kept('hstidx.json', list_hst)[prog]:
        for x in ls(ST, f, True):
            if f'hst_{prog}_' in x:
                o += [k for k in ls(ST, x) if re.search(rf'_acs_wfc_{band}_\w+_dr[cz]\.fits$', k)]
    return o


def hst(prog, band, ra, dec, half, n):
    ks = files(prog, band)
    # keep one level: visit mosaics
    ks = [k for k in ks if re.search(rf'_{band}_\w{{6}}_dr', k)] or ks
    print(prog, band, len(ks), ks[:3], flush=True)

    def one(k):
        h = fits.open(io.BytesIO(get(f'{ST}/{k}')))
        e = h[1] if len(h) > 1 else h[0]
        d = e.data.astype('f4')
        w = WCS(e.header, h)
        w = WCS(e.header, naxis=2)
        px = abs(np.linalg.det(w.pixel_scale_matrix)) ** 0.5 * 3600
        b = max(1, int(half * 120 / n / px))
        ny, nx = d.shape[0] // b, d.shape[1] // b
        d = d[: ny * b, : nx * b].reshape(ny, b, nx, b)
        ok = (d != 0) & np.isfinite(d)
        c = ok.mean((1, 3))
        v = np.where(ok, d, 0).sum((1, 3)) / np.maximum(ok.sum((1, 3)), 1)
        u = w.deepcopy()
        u.wcs.crpix = (np.array(w.wcs.crpix) - 0.5) / b + 0.5
        if w.wcs.has_cd():
            u.wcs.cd = w.wcs.cd * b
        else:
            u.wcs.cdelt = np.array(w.wcs.cdelt) * b
        u.sip = None
        return u, v, c > 0.7

    with cf.ThreadPoolExecutor(3) as ex:
        it = list(ex.map(one, ks))
    return mosaic(it, ra, dec, half, n, bins=1)


def jwst(key, ra, dec, half, n):
    b = get(f'{ST}/{key}')
    h = fits.open(io.BytesIO(b))['SCI']
    w = WCS(h.header, naxis=2)
    d = h.data.astype('f4')
    return mosaic(
        [(w, d, (d != 0) & np.isfinite(d))],
        ra,
        dec,
        half,
        n,
        interp=abs(np.linalg.det(w.pixel_scale_matrix)) ** 0.5 * 3600 > half * 120 / n,
    )
