"""Collects every galaxy with a measured redshift from DESI's group catalog into <folder>/spec.npz, and
counts how many of all the galaxies in each part of the sky have one, by brightness.

    python3 tools/universe/find-galaxies.py <folder>

The source is the extended halo-based group catalog of DESI DR1 (CC BY 4.0), which adds DESI's own
redshifts to those of earlier surveys: 135 million rows in two files, 11 GB. Only the rows that are
needed are kept, so nothing large is stored. It takes a few minutes. Then run build-galaxies.py.
"""
import concurrent.futures as cf
import sys
import threading
import time
import urllib.request
from pathlib import Path

import numpy as np

BASE = 'https://desidata.s3.amazonaws.com/dr1/vac/dr1/gfinder/v1.0/'
GALAXY = np.dtype([('id', '>i8'), ('ra', '>f8'), ('dec', '>f8'), ('z', '>f4'), ('zerr', '>f4'), ('source', '>i8'),
                   ('mag', '>f8'), ('kcorr', '>f4'), ('release', '>i2'), ('brick', '>i4'), ('object', '>i4')])
MEMBER = np.dtype([('id', '>i8'), ('group', '>i8'), ('rank', '>i8')])
ROWS = 1_000_000
SKY = (180, 90)  # parts of the sky: right ascension by the sine of declination, so all are the same size
MAGNITUDES = np.arange(12, 21.01, 0.25)


def fetch(name, start, end):
    for attempt in range(6):
        try:
            request = urllib.request.Request(BASE + name, headers={'Range': f'bytes={start}-{end - 1}'})
            data = urllib.request.urlopen(request, timeout=120).read()
            if len(data) == end - start:
                return data
        except OSError:
            pass
        time.sleep(2 ** attempt)
    raise RuntimeError(f'{name} could not be read')


def layout(name):
    """Where the table starts, and how many rows it has."""
    head = fetch(name, 0, 28800)
    ends = 0
    rows = 0
    for at in range(0, len(head), 80):
        card = head[at:at + 80].decode('ascii', 'replace')
        if ends == 1 and card.startswith('NAXIS2'):
            rows = int(card[10:30])
        if card.rstrip() == 'END':
            ends += 1
            if ends == 2:
                return (at // 2880 + 1) * 2880, rows
    raise RuntimeError(f'{name} has an unexpected header')


def scan(name, dtype, pick, workers=8):
    offset, rows = layout(name)
    found = {}

    def one(first):
        last = min(rows, first + ROWS)
        table = np.frombuffer(fetch(name, offset + first * dtype.itemsize, offset + last * dtype.itemsize), dtype)
        return first, pick(first, table)

    with cf.ThreadPoolExecutor(workers) as pool:
        for first, part in pool.map(one, range(0, rows, ROWS)):
            found[first] = part
            if (first // ROWS) % 20 == 0:
                print(f'{name}: {first / rows:.0%}', flush=True)
    return np.concatenate([found[first] for first in sorted(found)])


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    lock = threading.Lock()

    counts = np.zeros((2, *SKY, len(MAGNITUDES) - 1), 'i8')  # all, and those with a redshift

    def with_redshift(first, table):
        places = [table['ra'] % 360 / 360, (np.sin(np.radians(table['dec'])) + 1) / 2, table['mag']]
        bins = [np.linspace(0, 1, SKY[0] + 1), np.linspace(0, 1, SKY[1] + 1), MAGNITUDES]
        measured = table['source'] > 0
        every = np.histogramdd(np.stack(places, 1), bins)[0].astype('i8')
        those = np.histogramdd(np.stack(places, 1)[measured], bins)[0].astype('i8')
        with lock:
            counts[0] += every
            counts[1] += those
        keep = np.flatnonzero((table['source'] > 0) & (table['z'] > 0.001) & (table['z'] < 0.6))
        out = np.empty(len(keep), [('id', 'i8'), ('ra', 'f8'), ('dec', 'f8'), ('z', 'f4'), ('source', 'i2'), ('mag', 'f4'), ('kcorr', 'f4')])
        for field in out.dtype.names:
            out[field] = table[field][keep]
        return out

    galaxies = scan('DESIDR9.y1.v1_galaxy.fits', GALAXY, with_redshift)
    print(len(galaxies), 'galaxies with a measured redshift')
    np.savez(folder / 'counts.npz', counts=counts, magnitudes=MAGNITUDES)
    np.savez(folder / 'spec.npz', galaxies=galaxies)

    wanted = galaxies['id']  # in order; the two files hold the same galaxies, but not row by row

    def groups(first, table):
        at = np.minimum(np.searchsorted(wanted, table['id']), len(wanted) - 1)
        rows = table[wanted[at] == table['id']]
        return np.stack([rows['id'], rows['group']], 1).astype('i8')

    members = scan('iDESIDR9.y1.v1_1.fits', MEMBER, groups)
    members = members[np.argsort(members[:, 0])]
    assert (members[:, 0] == wanted).all()
    np.savez(folder / 'spec.npz', galaxies=galaxies, members=members)


main()
