"""Adds up the light of 1.8 billion Gaia DR3 stars into a map of the whole sky.

Usage: python3 tools/sky/sum-gaia.py <output folder> [number of files, for a trial]
Needs numpy and pyarrow. It streams about 30 GB from the public copy of Gaia DR3
on Amazon S3 and keeps only the totals. Run bake-milky-way.py on the result.

Each total is per HEALPix pixel (nested, order 11, 1.7 arcminutes wide):
blue light (BP), red light (RP) and the number of stars. Stars brighter than
magnitude 9 are left out, because the app draws those itself.
No star counts for more than one of magnitude 14.5, so single stars do not show.
"""
import io, os, sys, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from xml.etree import ElementTree
import numpy as np
import pyarrow.parquet as pq

HOST = 'https://stpubdata.s3.amazonaws.com/'
FOLDER = 'gaia/gaia_dr3/public/hats/gaia/dataset/Norder='
COLUMNS = ['source_id', 'phot_g_mean_mag', 'bp_rp']
ORDER = 11
PIXELS = 12 * 4 ** ORDER


def get(key, start=None, end=None):
    headers = {} if start is None else {'Range': f'bytes={start}-{end - 1}'}
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(HOST + key, headers=headers), timeout=60) as reply:
                return reply.read()
        except Exception:
            if attempt == 5: raise
            time.sleep(2 ** attempt)


def list_files():
    files, token = [], ''
    while True:
        page = ElementTree.fromstring(get(f'?list-type=2&prefix={FOLDER}{token}'))
        ns = page.tag[:page.tag.index('}') + 1]
        files += [(item.find(ns + 'Key').text, int(item.find(ns + 'Size').text)) for item in page.iter(ns + 'Contents')]
        after = page.find(ns + 'NextContinuationToken')
        if after is None: return [f for f in files if f[0].endswith('.parquet')]
        token = '&continuation-token=' + urllib.request.quote(after.text, safe='')


class Pieces(io.RawIOBase):
    """A file of which only some byte ranges were downloaded."""
    def __init__(self, size, pieces): self.size, self.pieces, self.at = size, pieces, 0
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.at
    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at
    def read(self, n=-1):
        if n < 0: n = self.size - self.at
        for start, data in self.pieces:
            if start <= self.at and self.at + n <= start + len(data):
                out = data[self.at - start:self.at - start + n]
                self.at += n
                return out
        raise IOError(f'{self.at}+{n} was not downloaded')


def total(item):
    key, size = item
    tail_at = max(0, size - 3_000_000)
    tail = get(key, tail_at, size)
    meta = pq.read_metadata(Pieces(size, [(tail_at, tail)]))
    spans = []
    for g in range(meta.num_row_groups):
        group = meta.row_group(g)
        for c in range(group.num_columns):
            column = group.column(c)
            if column.path_in_schema in COLUMNS:
                start = column.dictionary_page_offset or column.data_page_offset
                spans.append((start, start + column.total_compressed_size))
    with ThreadPoolExecutor(10) as pool:
        data = list(pool.map(lambda s: get(key, *s), spans))
    source = Pieces(size, [(tail_at, tail)] + [(s[0], d) for s, d in zip(spans, data)])
    table = pq.ParquetFile(source, metadata=meta, pre_buffer=False).read(columns=COLUMNS, use_threads=False)
    pixel = table['source_id'].to_numpy() >> (35 + 2 * (12 - ORDER))
    g = table['phot_g_mean_mag'].to_numpy()
    color = np.nan_to_num(np.clip(table['bp_rp'].to_numpy(), -0.5, 5), nan=1.2)
    keep = g > 9
    # This copy of the catalog lists about a million stars twice.
    _, once = np.unique(table['source_id'].to_numpy(), return_index=True)
    single = np.zeros(len(g), bool); single[once] = True
    keep &= single
    pixel, g, color = pixel[keep], np.maximum(g[keep], 14.5), color[keep]
    light = 10 ** (-0.4 * (g - 14.5))
    red = 10 ** (0.4 * color)  # RP over BP, in units where a white star is 1
    first = int(pixel.min()); span = int(pixel.max()) - first + 1
    pixel = pixel - first
    share = 2 / (1 + red)
    add = lambda w: np.bincount(pixel, w, span).astype(np.float32)
    return first, add(light * share), add(light * share * red), np.bincount(pixel, minlength=span).astype(np.float32), int(single.sum())


if __name__ == '__main__':
    out = sys.argv[1]
    files = list_files()
    files.sort(key=lambda f: -f[1])
    if len(sys.argv) > 2: files = files[:int(sys.argv[2])]
    sums = np.zeros((3, PIXELS), np.float32)
    began, rows = time.time(), 0
    with ProcessPoolExecutor(5) as pool:
        jobs = [pool.submit(total, f) for f in files]
        for i, job in enumerate(as_completed(jobs)):
            first, *parts, n = job.result()
            jobs[jobs.index(job)] = None
            rows += n
            for k, part in enumerate(parts): sums[k, first:first + len(part)] += part
            if i % 50 == 0 or i == len(files) - 1:
                print(f'{i + 1}/{len(files)} files, {rows / 1e6:.0f} million stars, {time.time() - began:.0f} s', flush=True)
    os.makedirs(out, exist_ok=True)
    np.save(os.path.join(out, 'gaia-sums.npy'), sums)
