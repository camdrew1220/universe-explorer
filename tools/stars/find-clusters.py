"""Finds the stars of the Pleiades and Omega Centauri in Gaia DR3, and lists the galaxy's
globular clusters.

Usage: python3 tools/stars/find-clusters.py <named_objects.json>
Needs numpy, pyarrow and healpy. named_objects.json is from galpy 1.12.2 (galpy/orbit/).
Streams about 1 GB. Writes assets/stars/pleiades.bin, assets/stars/omega-centauri.bin and
src/galaxy/milky-way/globulars.js, and moves the Pleiades in assets/sky/star-distances.bin
to where the cluster is, so run it after build-star-distances.mjs.

Pleiades: members share the cluster's motion across the sky. A parallax is a little uncertain,
which would stretch the cluster into a cigar pointing at us, so each distance is the most
likely one given the parallax and the cluster's own size.
Omega Centauri: only the place on the sky is good enough. Depth is filled in by the app.
"""
import importlib.util, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import healpy, numpy as np, pyarrow.parquet as pq

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
spec = importlib.util.spec_from_file_location('sum_gaia', os.path.join(HERE, '..', 'sky', 'sum-gaia.py'))
gaia = importlib.util.module_from_spec(spec); spec.loader.exec_module(gaia)
COLUMNS = ['ra', 'dec', 'parallax', 'parallax_error', 'pmra', 'pmdec', 'phot_g_mean_mag', 'bp_rp', 'ruwe', 'source_id']
LY_PER_PC = 3.261563777
PLEIADES = dict(ra=56.601, dec=24.114, ly=444, spread=9)  # spread: of the stars along the line of sight, in light-years
# Too bright for Gaia to measure well, so each is put at the middle of the cluster's depth.
TOO_BRIGHT = [(56.8711, 24.1051, 2.87, -0.09)]  # Alcyone
OMEGA = dict(ra=201.697, dec=-47.4795, ly=17700, dimmed=0.37, reddened=0.12)
FILE = np.dtype([('x', '<f4'), ('y', '<f4'), ('z', '<f4'), ('mag', 'u1'), ('color', 'u1'), ('tier', 'u1'), ('spare', 'u1')])
LEVELS = [9000, 41000, 118000]  # stars drawn at each quality level (src/engine/quality.js)


def around(files, ra, dec, degrees, keep):
    middle = healpy.ang2vec(ra, dec, lonlat=True)
    def wanted(key):
        order, pixel = map(int, re.search(r'Norder=(\d+)/.*Npix=(\d+)', key).groups())
        return pixel in healpy.query_disc(2 ** order, middle, np.radians(degrees), inclusive=True, nest=True)
    def read(item):
        key, size = item
        tail_at = max(0, size - 3_000_000)
        tail = gaia.get(key, tail_at, size)
        meta = pq.read_metadata(gaia.Pieces(size, [(tail_at, tail)]))
        spans = []
        for g in range(meta.num_row_groups):
            for c in range(meta.row_group(g).num_columns):
                column = meta.row_group(g).column(c)
                if column.path_in_schema in COLUMNS:
                    start = column.dictionary_page_offset or column.data_page_offset
                    spans.append((start, start + column.total_compressed_size))
        with ThreadPoolExecutor(8) as pool: data = list(pool.map(lambda s: gaia.get(key, *s), spans))
        source = gaia.Pieces(size, [(tail_at, tail)] + [(s[0], d) for s, d in zip(spans, data)])
        table = pq.ParquetFile(source, metadata=meta, pre_buffer=False).read(columns=COLUMNS, use_threads=False)
        rows = np.stack([table[name].to_numpy().astype(np.float64) for name in COLUMNS])
        return rows[:, keep(*rows)]
    with ThreadPoolExecutor(3) as pool: parts = list(pool.map(read, [f for f in files if wanted(f[0])]))
    return np.unique(np.concatenate(parts, axis=1), axis=1)


def direction(ra, dec):
    """Unit vectors in the app's axes (J2000 ecliptic)."""
    tilt, ra, dec = np.radians(84381.448 / 3600), np.radians(ra), np.radians(dec)
    x, y, z = np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)
    return np.stack([x, np.cos(tilt) * y + np.sin(tilt) * z, -np.sin(tilt) * y + np.cos(tilt) * z], -1)


def look(g, bp_rp):
    """Gaia's magnitude and color as V and B-V (Riello and others 2021, simplified)."""
    c = np.nan_to_num(bp_rp, nan=1.0)
    return g + 0.02704 - 0.01424 * c + 0.2156 * c ** 2 - 0.01426 * c ** 3, np.where(c < 0.3, c * 0.9, 0.05 + 0.75 * c)


byte = lambda values: np.clip(np.round(values), 0, 255).astype(np.uint8)
coded = lambda v, bv: (byte((v + 2) * 12), byte((bv + 0.5) * 80))  # read by src/galaxy/stars/clusters.js


def pleiades(files):
    p = PLEIADES
    ra, dec, plx, err, _, _, g, color, ruwe, _ = around(files, p['ra'], p['dec'], 6, lambda ra, dec, plx, err, pmra, pmdec, g, color, ruwe, sid:
        (plx > 5.5) & (plx < 9.5) & (np.hypot(pmra - 19.9, pmdec + 45.5) < np.where(g < 5, 9, 4.5)) & (g < 17.5))
    err = np.hypot(err * np.maximum(1, ruwe), 0.02)
    measured = 1000 / (plx + 0.03) * LY_PER_PC
    blur = measured * err / plx
    share = p['spread'] ** 2 / (p['spread'] ** 2 + blur ** 2)
    ly = p['ly'] + (measured - p['ly']) * share
    offset = direction(ra, dec) * ly[:, None] - direction(p['ra'], p['dec']) * p['ly']
    fits = np.abs(measured - p['ly']) < 25 + 3 * blur
    inside = (np.linalg.norm(offset, axis=1) < 42) & fits
    offset, ly, g, color, ra, dec = offset[inside], ly[inside], g[inside], color[inside], ra[inside], dec[inside]

    for one_ra, one_dec, one_v, one_bv in TOO_BRIGHT:
        if np.hypot(ra - one_ra, dec - one_dec).min() < 10 / 3600: continue
        ra, dec, ly = np.append(ra, one_ra), np.append(dec, one_dec), np.append(ly, p['ly'])
        g, color = np.append(g, one_v), np.append(color, one_bv)
        offset = np.vstack([offset, (direction(one_ra, one_dec) - direction(p['ra'], p['dec'])) * p['ly']])

    # The app's catalog already has the bright ones: give them the same distances.
    stars = np.fromfile(f'{ROOT}/assets/sky/stars.bin', np.dtype([('d', '<i2', 3), ('mag', 'u1'), ('color', 'u1')]))
    path = f'{ROOT}/assets/sky/star-distances.bin'
    codes = np.fromfile(path, '<u2')
    towards = stars['d'] / np.linalg.norm(stars['d'].astype(float), axis=1)[:, None]
    v, bv = look(g, color)
    tier = np.full(len(g), 3, np.uint8)
    for i, d in enumerate(direction(ra, dec)):
        near = np.linalg.norm(towards - d, axis=1) + 99 * (np.abs(stars['mag'] / 16 - 2 - v[i]) > 1)
        at = near.argmin()
        if near[at] > np.radians(30 / 3600): continue
        tier[i] = np.searchsorted(LEVELS, at, 'right')
        codes[at] = (codes[at] & 0x8000) | round(np.log(ly[i]) / np.log(1e5) * 32767)
        v[i], bv[i] = stars['mag'][at] / 16 - 2, stars['color'][at] / 80 - 0.5
    codes.tofile(path)
    out = np.zeros(len(g), FILE)
    out['x'], out['y'], out['z'] = offset.T
    out['mag'], out['color'] = coded(v, bv)
    out['tier'] = tier
    out = out[np.argsort(v)]
    out.tofile(f'{ROOT}/assets/stars/pleiades.bin')
    print(f'Pleiades: {len(out)} stars, {np.sum(tier < 3)} of them in the catalog; half are within '
          f'{np.median(np.linalg.norm(offset, axis=1)):.1f} light-years; depth spread {np.std(ly):.1f}')


def omega(files):
    o = OMEGA
    ra, dec, _, _, _, _, g, color, _, _ = around(files, o['ra'], o['dec'], 0.75, lambda ra, dec, plx, err, pmra, pmdec, g, color, ruwe, sid:
        (np.hypot(pmra + 3.25, pmdec + 6.746) < np.where(g < 16, 1.0, 1.3)) & (g < 17.5) & (plx < 0.8)
        & (np.hypot((ra - o['ra']) * np.cos(np.radians(dec)), dec - o['dec']) < 0.7))
    v, bv = look(g, color)
    east = np.radians((ra - o['ra']) * np.cos(np.radians(dec))) * o['ly']
    north = np.radians(dec - o['dec']) * o['ly']
    order = np.argsort(v)
    out = np.zeros(len(g), np.dtype([('east', '<i2'), ('north', '<i2'), ('mag', 'u1'), ('color', 'u1')]))
    out['east'], out['north'] = np.round(east * 100), np.round(north * 100)
    # Dust on the way dims and reddens them; up close they would not be.
    out['mag'], out['color'] = coded(v - o['dimmed'], bv - o['reddened'])
    out = out[order]
    out.tofile(f'{ROOT}/assets/stars/omega-centauri.bin')
    print(f'Omega Centauri: {len(out)} stars; half are within {np.median(np.hypot(east, north)):.1f} light-years on the sky')


def globulars(path):
    known = json.load(open(path))
    names = {key: known[key] for key in known['_collections']['MWglobularclusters'] if key != 'NGC5139'}
    rows = [f"  ['{key}', {c['ra']:.3f}, {c['dec']:.3f}, {c['distance'] * 1000 * LY_PER_PC:.0f}],"
            for key, c in sorted(names.items(), key=lambda item: item[1]['distance'])]
    with open(f'{ROOT}/src/galaxy/milky-way/globulars.js', 'w') as file:
        file.write('// Globular clusters: balls of old stars that swarm around the galaxy. Measured places from\n'
                   '// E. Vasiliev and H. Baumgardt (2021), written by tools/stars/find-clusters.py.\n'
                   '// Omega Centauri is left out, because it is a place of its own.\n\n'
                   '/** Name, right ascension and declination in degrees, light-years from the Sun. */\n'
                   'export const GLOBULARS = Object.freeze([\n' + '\n'.join(rows) + '\n]);\n')
    print(f'{len(rows)} globular clusters')


os.makedirs(f'{ROOT}/assets/stars', exist_ok=True)
globulars(sys.argv[1])
found = gaia.list_files()
pleiades(found)
omega(found)
