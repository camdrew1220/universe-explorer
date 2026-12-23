"""Finds the best distance for every star in assets/sky/stars.bin.

Usage: python3 tools/stars/find-distances.py <stars.14.json> <hip2.dat> <gaia-bright.npy> <out.json>
stars.14.json is from d3-celestial 0.7.35, hip2.dat from the Python package hipparcos-catalog
0.1.0, and gaia-bright.npy from find-gaia.py. Then run tools/build-star-distances.mjs on the result.

Each star gets the more precise parallax of the two missions. Where its error is under a
fifth of its size, the distance is simply one over it. Otherwise that would be wildly wrong,
so it is the most likely distance given the measurement and how stars are spread through the
galaxy (Bailer-Jones 2015), and never so far that the star would outshine the brightest known.
Those are marked as estimates.
"""
import json, sys
import numpy as np

LY_PER_PC = 3.261563777
SPREAD_PC = 500        # length scale of the prior; stars this bright are mostly within 1,000 pc
BRIGHTEST = -8.5       # absolute magnitude of the most luminous supergiants
GAIA_OFFSET = 0.03     # Gaia's parallaxes are about this much too small (Lindegren and others 2021), in mas
OFFSET_ERROR = 0.02    # how well that is known
GOOD = 5               # parallax over error


def main():
    stars_file, hip_file, gaia_file, out_file = sys.argv[1:]
    features = json.load(open(stars_file))['features']
    features.sort(key=lambda f: f['properties']['mag'])  # the order of stars.bin
    hip_ids = np.array([f['id'] for f in features])
    ra, dec = np.array([f['geometry']['coordinates'] for f in features]).T
    ra = ra % 360
    mag = np.array([f['properties']['mag'] for f in features])
    n = len(features)

    hip = np.genfromtxt(hip_file, usecols=(0, 6, 11))
    row = {int(h): k for k, h in enumerate(hip[:, 0])}
    at = np.array([row.get(int(h), -1) for h in hip_ids])
    parallax = np.where(at >= 0, hip[at, 1], np.nan)
    error = np.where(at >= 0, hip[at, 2], np.nan)
    source = np.where(at >= 0, 1, 0)

    # Match Gaia stars, moved back from 2016 to 2000, within 1.5 seconds of arc.
    gaia = np.unique(np.load(gaia_file), axis=1)
    g_ra, g_dec, g_plx, g_err, pm_ra, pm_dec, g_mag, ruwe = gaia[:8]
    g_dec0 = g_dec - np.nan_to_num(pm_dec) * 16 / 3.6e6
    g_ra0 = g_ra - np.nan_to_num(pm_ra) * 16 / 3.6e6 / np.cos(np.radians(g_dec))
    xyz = lambda a, d: np.stack([np.cos(np.radians(d)) * np.cos(np.radians(a)), np.cos(np.radians(d)) * np.sin(np.radians(a)), np.sin(np.radians(d))], 1)
    g_xyz, s_xyz = xyz(g_ra0, g_dec0), xyz(ra, dec)
    order = np.argsort(g_xyz[:, 2]); g_xyz = g_xyz[order]; z = g_xyz[:, 2]
    reach = np.radians(1.5 / 3600)
    matched = 0
    for i in range(n):
        lo, hi = np.searchsorted(z, [s_xyz[i, 2] - reach, s_xyz[i, 2] + reach])
        if lo == hi: continue
        apart = np.linalg.norm(g_xyz[lo:hi] - s_xyz[i], axis=1)
        near = order[lo:hi]
        fits = (apart < reach) & (np.abs(g_mag[near] - mag[i]) < 1.5) & np.isfinite(g_plx[near])
        if not fits.any(): continue
        j = near[np.where(fits, apart, 9).argmin()]
        matched += 1
        # A poor Gaia fit (large ruwe) is usually a double star, so its error is larger than stated.
        e = np.hypot(g_err[j] * max(1.0, ruwe[j] if np.isfinite(ruwe[j]) else 2), OFFSET_ERROR)
        if not np.isfinite(error[i]) or e < error[i]:
            parallax[i], error[i], source[i] = g_plx[j] + GAIA_OFFSET, e, 2

    pc = np.empty(n); estimated = np.zeros(n, bool)
    grid = np.geomspace(1, 30000, 6000)
    prior = 2 * np.log(grid) - grid / SPREAD_PC
    for i in range(n):
        furthest = 10 ** ((mag[i] - BRIGHTEST + 5) / 5)
        if np.isfinite(error[i]) and parallax[i] > GOOD * error[i]:
            pc[i] = 1000 / parallax[i]
            continue
        estimated[i] = True
        fit = prior.copy()
        if np.isfinite(error[i]): fit -= 0.5 * ((parallax[i] - 1000 / grid) / error[i]) ** 2
        pc[i] = min(grid[fit.argmax()], furthest)

    print(f'{n} stars: {matched} matched in Gaia; distance from Gaia {np.sum(source == 2)}, Hipparcos {np.sum(source == 1)}, neither {np.sum(source == 0)}')
    print(f'estimates: {estimated.sum()} ({np.sum(estimated & (mag < 6.5))} of the {np.sum(mag < 6.5)} brighter than 6.5)')
    print('distance percentiles in light-years', np.percentile(pc * LY_PER_PC, [0, 1, 10, 50, 90, 99, 100]).round(1))
    json.dump([[round(d * LY_PER_PC, 4), int(e)] for d, e in zip(pc, estimated)], open(out_file, 'w'))


main()
