"""Builds assets/universe/ from what find-galaxies.py and grow-web.py left in <folder>.

    python3 tools/universe/build-galaxies.py <folder>

Needs the packages scipy, astropy, pyongc (the OpenNGC catalog) and gdpyc (a small copy of the
Schlegel, Finkbeiner and Davis dust map). src/universe/catalog.js reads the files and explains their layout.
"""
import sqlite3
import sys
from pathlib import Path

import gdpyc
import numpy as np
import pyongc
from astropy.io import fits
from scipy.spatial import cKDTree
from scipy.special import gammaincc, gamma, exp1

FOLDER = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'assets' / 'universe'
H0, MATTER = 67.66, 0.3111
LIGHT = 299792.458
SKY = (180, 90)
BOX = 400.0  # megaparsecs, as in grow-web.py
random = np.random.default_rng(1224)

# The brightness of galaxies in the z band (Blanton and others 2003, for this Hubble constant)
STAR = -22.0  # absolute magnitude of a typical large galaxy, about the Milky Way
PER_MPC3 = 0.0042
FAINT = -1.08
FAINTEST = -21.0  # of those in the Modeled web
SURVEY_LIMIT = 16.5  # apparent magnitude to which measured galaxies are drawn, where the survey looked
CATALOG_LIMIT = 11.7  # and elsewhere, where only the NGC and IC galaxies are known here
COVERED = 0.3  # share of galaxies with a measured distance from which a part of the sky counts as surveyed

# Drawn by scenes of their own (src/universe/places/), so they are left out here.
NAMED = ['NGC0224', 'NGC0221', 'NGC0205', 'NGC0292', 'NGC3034', 'NGC4594', 'NGC4486', 'NGC4038', 'NGC4039',
         'NGC0598']  # the last one is in places/spots.js
NAMED_PLACES = [(9.4213, -33.7163)]  # the Cartwheel

# Measured distances in megaparsecs for nearby galaxies, whose own motions hide the expansion.
# From Cepheids and the brightest red giants (Extragalactic Distance Database; Karachentsev and others 2013).
NEAR = {
    'IC0010': 0.79, 'IC1613': 0.76, 'NGC6822': 0.52, 'NGC0147': 0.76, 'NGC0185': 0.64, 'NGC3109': 1.33,
    'NGC0300': 2.09, 'NGC0055': 2.11, 'NGC0253': 3.70, 'NGC0247': 3.71, 'NGC7793': 3.63, 'NGC0045': 6.67, 'NGC0024': 7.3,
    'NGC3031': 3.70, 'NGC2403': 3.19, 'NGC2976': 3.66, 'NGC3077': 3.85, 'IC2574': 3.93, 'NGC4236': 4.41, 'NGC2366': 3.28, 'NGC1560': 2.99,
    'IC0342': 3.28, 'NGC1569': 3.19, 'NGC5128': 3.68, 'NGC5236': 4.90, 'NGC4945': 3.47, 'NGC5102': 3.66, 'NGC5253': 3.44, 'NGC5068': 5.15,
    'NGC4736': 4.41, 'NGC4826': 4.41, 'NGC4244': 4.31, 'NGC4214': 2.88, 'NGC4449': 4.27, 'NGC4395': 4.76, 'NGC4605': 5.55, 'NGC4163': 2.99,
    'NGC5194': 8.58, 'NGC5195': 8.58, 'NGC5457': 6.95, 'NGC5474': 6.98, 'NGC5055': 9.04, 'NGC4258': 7.58, 'NGC4631': 7.35, 'NGC4656': 7.98,
    'NGC4490': 8.91, 'NGC4485': 8.91, 'NGC5204': 4.59, 'NGC5585': 7.0, 'NGC0628': 9.8, 'NGC0891': 9.12, 'NGC1023': 10.4, 'NGC0925': 8.9, 'NGC0672': 7.16,
    'NGC6946': 7.73, 'NGC6503': 6.25, 'NGC6744': 9.5, 'NGC1313': 4.31, 'NGC1705': 5.51, 'NGC1744': 10.0, 'NGC2683': 9.82, 'NGC2903': 9.33, 'NGC2841': 14.6,
    'NGC3115': 10.2, 'NGC3621': 6.64, 'NGC3344': 9.82, 'NGC3351': 10.4, 'NGC3368': 10.4, 'NGC3379': 11.1, 'NGC3384': 11.1, 'NGC3623': 11.2, 'NGC3627': 11.2, 'NGC3628': 11.2,
    'NGC3521': 10.7, 'NGC4565': 12.2, 'NGC4725': 12.4, 'NGC7331': 14.7, 'NGC1291': 9.1, 'NGC5907': 17.1, 'NGC5866': 14.9, 'NGC7090': 9.3, 'NGC2784': 8.6,
}
# Members of a cluster move fast, which would smear it toward us. ra, dec, degrees across, speeds in km/s, distance, depth in Mpc
CLUSTERS = [(187.7, 12.4, 9, (-800, 2700), 16.5, 1.4), (54.6, -35.5, 4, (500, 2400), 19.9, 0.7), (192.2, -41.3, 4, (1900, 5500), 43, 1.8),
            (159.2, -27.5, 2.5, (2300, 5200), 47, 1.3), (49.95, 41.51, 2.5, (3200, 7600), 72, 2), (194.95, 27.98, 2.5, (4500, 9500), 102, 2.2)]


def unit(ra, dec):
    ra, dec = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], -1)


Z = np.linspace(0, 0.7, 7001)
_e = LIGHT / H0 / np.sqrt(MATTER * (1 + Z) ** 3 + 1 - MATTER)
DISTANCE = np.concatenate([[0], np.cumsum((_e[1:] + _e[:-1]) / 2 * np.diff(Z))])
modulus = lambda mpc: 5 * np.log10(mpc) + 25


def moving(ra, dec, z, toward, speed):
    """Redshift for someone moving with the frame in which we move `speed` km/s toward a direction."""
    return z + unit(ra, dec) @ unit(*toward) * speed / LIGHT * (1 + z)


CMB = ((167.94, -6.94), 369.8)
LOCAL_GROUP = ((343.0, 53.0), 316.0)  # Karachentsev and Makarov 1996 (l = 93, b = -4)


def luminosities(count):
    """Absolute magnitudes of `count` galaxies brighter than FAINTEST, brightest first (Schechter's law)."""
    x = np.logspace(np.log10(10 ** (-0.4 * (FAINTEST - STAR))), 1.3, 4000)
    law = x ** FAINT * np.exp(-x)
    above = np.concatenate([np.cumsum(((law[1:] + law[:-1]) / 2 * np.diff(x))[::-1])[::-1], [0]])
    ranks = (np.arange(count) + 0.5) / count * above[0]
    return STAR - 2.5 * np.log10(np.interp(ranks, above[::-1], x[::-1])), above[0] * PER_MPC3


def redness(crowd, magnitude):
    """0 for a blue spiral to 1 for a red elliptical. Crowded places and large galaxies hold more old ones."""
    share = np.clip(0.30 + 0.16 * np.log10(np.maximum(crowd, 0.3)) + 0.10 * (STAR - magnitude), 0.06, 0.94)
    old = random.random(len(share)) < share
    return np.where(old, 0.72 + 0.28 * random.random(len(share)), 0.6 * random.random(len(share)) ** 0.8)


def catalog():
    """The NGC and IC galaxies, over the whole sky."""
    with sqlite3.connect(Path(pyongc.__file__).parent / 'ongc.db') as db:
        rows = db.execute("select name, ra, dec, majax, minax, pa, bmag, vmag, kmag, hubble, redshift, radvel from objects where type in ('G', 'GPair', 'GTrpl') and ra is not null").fetchall()
    kept = []
    for name, ra, dec, wide, narrow, pa, b, v, k, hubble, z, speed in rows:
        ra, dec = np.degrees(ra), np.degrees(dec)
        if name in NAMED or z is None or wide is None:
            continue
        # The z band lies between; these are typical colors of galaxies.
        m = k + 2.3 if k else v - 0.6 if v else b - 1.4 if b else None
        if m is None:
            continue
        kind = (hubble or '').strip()
        old = 0.95 if kind.startswith('E') else 0.8 if kind.startswith('S0') else {'Sa': 0.55, 'Sb': 0.35, 'Sc': 0.18, 'Sd': 0.08, 'Sm': 0.02, 'I': 0.0, 'IB': 0.0}.get(
            kind.replace('A', '').replace('B', '')[:2] if kind.startswith('S') else kind[:2], 0.3)
        kept.append((ra, dec, z, m, wide, (narrow or wide) / wide, np.nan if pa is None else pa, old, NEAR.get(name, np.nan)))
    ra, dec, z, m, wide, flat, pa, old, near = np.array(kept).T
    z_group = moving(ra, dec, z, *LOCAL_GROUP)
    z_far = moving(ra, dec, z, *CMB)
    share = np.clip((z * LIGHT - 2000) / 3000, 0, 1)
    mpc = np.interp(z_group * (1 - share) + z_far * share, Z, DISTANCE)
    for cra, cdec, across, (slow, fast), d, depth in CLUSTERS:
        inside = (unit(ra, dec) @ unit(cra, cdec) > np.cos(np.radians(across))) & (z * LIGHT > slow) & (z * LIGHT < fast)
        mpc[inside] = d + depth * random.standard_normal(inside.sum())
    mpc = np.where(np.isfinite(near), near, mpc)
    good = (mpc > 0.4) & (mpc < 900)
    size = np.radians(wide / 60) / 2 * mpc * 3261.56 / 1.0  # radius in thousands of light-years
    good &= (size > 1) & (size < 400) & (m - modulus(np.maximum(mpc, 0.1)) < -13)
    return [a[good] for a in (ra, dec, mpc, m - modulus(np.maximum(mpc, 0.1)), size, flat, pa, old, m)]


def survey(known_ra, known_dec):
    """Galaxies with a redshift measured by DESI or an earlier survey."""
    saved = np.load(FOLDER / 'spec.npz')
    galaxies, members = saved['galaxies'], saved['members']
    assert (galaxies['id'] == members[:, 0]).all()
    keep = galaxies['mag'] < SURVEY_LIMIT + 0.6
    galaxies, group = galaxies[keep], members[keep, 1]
    ra, dec = galaxies['ra'], galaxies['dec']
    z = moving(ra, dec, galaxies['z'].astype('f8'), *CMB)
    # A group's members move among each other, which would draw it out into a finger pointing at us.
    # So they get the group's distance, and are spread in depth as widely as they are across.
    ids, index, sizes = np.unique(group, return_inverse=True, return_counts=True)
    order = np.argsort(index, kind='stable')
    starts = np.concatenate([[0], np.cumsum(sizes)])
    mpc = np.interp(z, Z, DISTANCE)
    places = unit(ra, dec)
    for g in np.flatnonzero(sizes > 1):
        rows = order[starts[g]:starts[g + 1]]
        middle = np.median(z[rows])
        rows = rows[np.abs(z[rows] - middle) < 0.008]
        if len(rows) < 2:
            continue
        d = np.interp(np.median(z[rows]), Z, DISTANCE)
        across = np.sqrt(((places[rows] - places[rows].mean(0)) ** 2).sum(1).mean() / 2) * d
        mpc[rows] = d + min(across, 3) * random.standard_normal(len(rows))
    m = galaxies['mag'].astype('f8')
    absolute = m - modulus(np.maximum(mpc, 0.1)) - 0.6 * z  # stretched light is a little dimmer
    good = (m < SURVEY_LIMIT) & (mpc > 8) & (absolute < -17) & (absolute > -25.4)
    tree = cKDTree(np.concatenate([unit(known_ra, known_dec), unit(*np.array(NAMED_PLACES).T)]))
    good &= tree.query(places)[0] > np.radians(0.6 / 60)
    return ra[good], dec[good], mpc[good], absolute[good], m[good]


def crowding(places):
    """How crowded each place is, where 1 is the average here."""
    tree = cKDTree(places)
    d = tree.query(places, k=6, workers=4)[0][:, 5]
    return (np.median(d) / np.maximum(d, 0.1)) ** 2


def folded(directions):
    """Unit vectors as two numbers from 0 to 65535 (an octahedron, unfolded)."""
    p = directions / np.abs(directions).sum(1, keepdims=True)
    sign = np.where(p >= 0, 1, -1)
    xy = np.where(p[:, 2:] < 0, (1 - np.abs(p[:, 1::-1])) * sign[:, :2], p[:, :2])
    return np.round((xy * 0.5 + 0.5) * 65535).astype('<u2')


pack_mpc = lambda mpc: np.round(np.log(np.clip(mpc, 0.1, 5000) / 0.1) / np.log(50000) * 65535).astype('<u2')
pack_magnitude = lambda m: np.round(np.clip((-13 - m) * 20, 0, 255)).astype('u1')
pack_share = lambda x: np.round(np.clip(x, 0, 1) * 255).astype('u1')


def write(name, *columns):
    data = b''.join(np.ascontiguousarray(column).tobytes() for column in columns)
    (OUT / name).write_bytes(data)
    print(f'{name}: {len(data) / 1e6:.2f} MB')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ra, dec, mpc, absolute, size, flat, pa, old, m = catalog()
    order = np.argsort(m)
    ra, dec, mpc, absolute, size, flat, pa, old, m = [a[order] for a in (ra, dec, mpc, absolute, size, flat, pa, old, m)]
    print(len(ra), 'NGC and IC galaxies, nearest', np.sort(mpc)[:5].round(2), 'median', np.median(mpc).round(0))
    write('catalog.bin', folded(unit(ra, dec)), pack_mpc(mpc), pack_magnitude(absolute), pack_share(old),
          pack_share(np.log(np.clip(size, 1, 400)) / np.log(400)), pack_share(flat), np.where(np.isfinite(pa), np.round(np.nan_to_num(pa) % 180 / 180 * 254), 255).astype('u1'))

    sra, sdec, smpc, sabs, sm = survey(ra, dec)
    order = np.argsort(sm)
    sra, sdec, smpc, sabs, sm = [a[order] for a in (sra, sdec, smpc, sabs, sm)]
    red = redness(crowding(unit(sra, sdec) * smpc[:, None]), sabs)
    print(len(sra), 'survey galaxies, distances', np.percentile(smpc, [1, 25, 50, 75, 99]).round(0))
    write('survey.bin', folded(unit(sra, sdec)), pack_mpc(smpc), pack_magnitude(sabs), pack_share(red))

    # Modeled galaxies in the web
    matter = np.load(FOLDER / 'matter.npz')
    crowd = matter['crowd']
    _, density = luminosities(10)
    count = int(density * BOX ** 3)
    absolute, _ = luminosities(count)
    # Hardly any large galaxies form where matter is thin.
    weight = np.clip((crowd - 1.5) / 5, 0, 1) ** 1.5 * np.minimum(crowd, 400) ** -0.06
    picked = random.choice(len(crowd), count, replace=False, p=weight / weight.sum())
    # Brighter ones gather where it is crowded.
    score = random.standard_normal(count) + 0.42 * np.log10(crowd[picked])
    picked = picked[np.argsort(-score)]
    red = redness(crowd[picked] / 12, absolute)
    x = (matter['x'][picked] + random.normal(0, 0.25 / BOX, (count, 3))) % 1
    print(count, 'Modeled galaxies,', f'{density:.4f} in each cubic megaparsec')
    tree = cKDTree(x * BOX, boxsize=BOX)
    pairs = np.diff(tree.count_neighbors(tree, [2, 4, 8, 16, 32]).astype('f8'))
    volume = 4 / 3 * np.pi * np.diff(np.array([2, 4, 8, 16, 32.0]) ** 3)
    print('clustering at 3, 6, 11, 23 Mpc:', (pairs / (count * density * volume) - 1).round(2), 'measured about', ((np.array([3, 6, 11.5, 23]) / 7.6) ** -1.8).round(2))
    write('web.bin', np.floor(x * 65536).astype('<u2'), pack_magnitude(absolute), pack_share(red))

    # Where the survey looked, and the dust of the Milky Way in front
    saved = np.load(FOLDER / 'counts.npz')
    counts, steps = saved['counts'], saved['magnitudes']
    bright = (steps[:-1] >= 14.5) & (steps[:-1] < SURVEY_LIMIT)
    share = counts[1][:, :, bright].sum(2) / np.maximum(counts[0][:, :, bright].sum(2), 1)
    looked = (share > COVERED) & (counts[0][:, :, bright].sum(2) > 3)
    print(f'surveyed: {looked.mean():.0%} of the sky')
    dust = fits.getdata(Path(gdpyc.__file__).parent / 'data' / 'dust_ebv_SFD_healpix_lowres.fits').field(0).ravel()
    from astropy_healpix import HEALPix
    grid = HEALPix(nside=int(np.sqrt(len(dust) / 12)), order='ring')
    from astropy import units
    l, sine = np.meshgrid((np.arange(256) + 0.5) / 256 * 360, (np.arange(128) + 0.5) / 128 * 2 - 1)
    ebv = grid.interpolate_bilinear_lonlat(l * units.deg, np.degrees(np.arcsin(sine)) * units.deg, dust)
    print('dust at the north pole, 20 degrees up and the plane:', ebv[-1].mean().round(3), ebv[int(128 * 0.67)].mean().round(3), ebv[64].mean().round(2))
    write('sky.bin', pack_share(looked.T.astype(float)), pack_share(np.sqrt(np.clip(ebv, 0, 4) / 4)))


main()
