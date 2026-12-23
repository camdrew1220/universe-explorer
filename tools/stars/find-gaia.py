"""Finds the Gaia DR3 measurements of every star bright enough to match the star map.

Usage: python3 tools/stars/find-gaia.py <output folder>
Needs numpy and pyarrow. It streams the public copy of Gaia DR3 on Amazon S3 (about
80 GB, 25 minutes) and keeps stars brighter than magnitude 13. Then run build-distances.py.
"""
import importlib.util, os, sys, time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
import numpy as np
import pyarrow.parquet as pq

spec = importlib.util.spec_from_file_location('sum_gaia', os.path.join(os.path.dirname(__file__), '..', 'sky', 'sum-gaia.py'))
gaia = importlib.util.module_from_spec(spec); spec.loader.exec_module(gaia)
COLUMNS = ['ra', 'dec', 'parallax', 'parallax_error', 'pmra', 'pmdec', 'phot_g_mean_mag', 'ruwe', 'source_id']
FAINTEST = 13


def bright(item):
    key, size = item
    tail_at = max(0, size - 3_000_000)
    tail = gaia.get(key, tail_at, size)
    meta = pq.read_metadata(gaia.Pieces(size, [(tail_at, tail)]))
    def spans(names):
        out = []
        for g in range(meta.num_row_groups):
            for c in range(meta.row_group(g).num_columns):
                column = meta.row_group(g).column(c)
                if column.path_in_schema in names:
                    start = column.dictionary_page_offset or column.data_page_offset
                    out.append((start, start + column.total_compressed_size))
        return out
    wanted = spans(COLUMNS)
    with ThreadPoolExecutor(12) as pool:
        data = list(pool.map(lambda s: gaia.get(key, *s), wanted))
    source = gaia.Pieces(size, [(tail_at, tail)] + [(s[0], d) for s, d in zip(wanted, data)])
    table = pq.ParquetFile(source, metadata=meta, pre_buffer=False).read(columns=COLUMNS, use_threads=False)
    keep = np.nan_to_num(table['phot_g_mean_mag'].to_numpy(), nan=99) < FAINTEST
    return np.stack([table[name].to_numpy().astype(np.float64)[keep] for name in COLUMNS]), len(keep)


if __name__ == '__main__':
    files = sorted(gaia.list_files(), key=lambda f: -f[1])
    if len(sys.argv) > 2: files = files[:int(sys.argv[2])]
    found, rows, began = [], 0, time.time()
    with ProcessPoolExecutor(6) as pool:
        jobs = [pool.submit(bright, f) for f in files]
        for i, job in enumerate(as_completed(jobs)):
            part, n = job.result()
            jobs[jobs.index(job)] = None
            found.append(part); rows += n
            if i % 50 == 0 or i == len(files) - 1:
                print(f'{i + 1}/{len(files)} files, {rows / 1e6:.0f} million stars, {time.time() - began:.0f} s', flush=True)
    os.makedirs(sys.argv[1], exist_ok=True)
    np.save(os.path.join(sys.argv[1], 'gaia-bright.npy'), np.concatenate(found, axis=1))
