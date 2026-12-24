"""Grows the Modeled cosmic web: a small gravity simulation of a block of the universe that repeats.

    python3 tools/universe/grow-web.py <folder>

Matter starts out nearly even, with the ripples that the cosmic microwave background shows (Planck 2018),
and gravity alone gathers it into threads, knots and empty bubbles up to today. 17 million pieces of
matter, on a mesh of 512 x 512 x 512 (a particle-mesh simulation). Needs numba. Takes a few minutes.
Writes <folder>/matter.npz, in which build-galaxies.py places galaxies so that their number, brightness
and crowding match the counts of real surveys.
"""
import sys
import time
from pathlib import Path

import numba
import numpy as np
import scipy.fft as fft

BOX = 400.0  # megaparsecs, 1.3 billion light-years
SIDE = 256  # pieces of matter along each side
MESH = 512
STEPS = 28
START = 0.04  # size of the universe at the start, today being 1
H = 0.6766
MATTER = 0.3111
BARYONS = 0.0490
TILT = 0.9665
SIGMA8 = 0.8102

random = np.random.default_rng(20261224)


def transfer(k):
    """Eisenstein and Hu 1998, without the small wiggles. k in 1/Mpc."""
    theta = 2.7255 / 2.7
    om, ob = MATTER * H * H, BARYONS * H * H
    s = 44.5 * np.log(9.83 / om) / np.sqrt(1 + 10 * ob ** 0.75)
    alpha = 1 - 0.328 * np.log(431 * om) * ob / om + 0.38 * np.log(22.3 * om) * (ob / om) ** 2
    gamma = MATTER * H * (alpha + (1 - alpha) / (1 + (0.43 * k * s) ** 4))
    q = k / H * theta ** 2 / gamma
    l0 = np.log(2 * np.e + 1.8 * q)
    return l0 / (l0 + (14.2 + 731 / (1 + 62.5 * q)) * q * q)


def power(k):
    return np.where(k > 0, k ** TILT * transfer(np.maximum(k, 1e-9)) ** 2, 0)


def amplitude():
    k = np.logspace(-4, 2, 20000)
    x = k * 8 / H
    window = 3 * (np.sin(x) - x * np.cos(x)) / x ** 3
    integral = np.trapezoid(k ** 3 * power(k) * window ** 2 / (2 * np.pi ** 2), np.log(k))
    return SIGMA8 ** 2 / integral


def hubble(a):
    return np.sqrt(MATTER / a ** 3 + 1 - MATTER)


def growth(a):
    def one(x):
        s = np.linspace(1e-4, x, 4000)
        return hubble(x) * np.trapezoid(1 / (s * hubble(s)) ** 3, s)
    return one(a) / one(1.0)


@numba.njit(parallel=True, fastmath=True)
def spread(x, mesh, slabs):
    """Adds every piece to the eight mesh points around it, in slabs that never touch each other."""
    n = mesh.shape[0]
    count = np.zeros(slabs, np.int64)
    which = np.empty(len(x), np.int32)
    for i in range(len(x)):
        which[i] = int(x[i, 0]) * slabs // n
        count[which[i]] += 1
    starts = np.zeros(slabs + 1, np.int64)
    for s in range(slabs):
        starts[s + 1] = starts[s] + count[s]
    order = np.empty(len(x), np.int64)
    at = starts[:-1].copy()
    for i in range(len(x)):
        order[at[which[i]]] = i
        at[which[i]] += 1
    for odd in range(2):
        for half in numba.prange(slabs // 2):
            s = half * 2 + odd
            for j in range(starts[s], starts[s + 1]):
                i = order[j]
                a, b, c = int(x[i, 0]), int(x[i, 1]), int(x[i, 2])
                u, v, w = x[i, 0] - a, x[i, 1] - b, x[i, 2] - c
                a1, b1, c1 = (a + 1) % n, (b + 1) % n, (c + 1) % n
                mesh[a, b, c] += (1 - u) * (1 - v) * (1 - w)
                mesh[a, b, c1] += (1 - u) * (1 - v) * w
                mesh[a, b1, c] += (1 - u) * v * (1 - w)
                mesh[a, b1, c1] += (1 - u) * v * w
                mesh[a1, b, c] += u * (1 - v) * (1 - w)
                mesh[a1, b, c1] += u * (1 - v) * w
                mesh[a1, b1, c] += u * v * (1 - w)
                mesh[a1, b1, c1] += u * v * w


@numba.njit(parallel=True, fastmath=True)
def gather(x, mesh):
    n = mesh.shape[0]
    out = np.empty(len(x), np.float32)
    for i in numba.prange(len(x)):
        a, b, c = int(x[i, 0]), int(x[i, 1]), int(x[i, 2])
        u, v, w = x[i, 0] - a, x[i, 1] - b, x[i, 2] - c
        a1, b1, c1 = (a + 1) % n, (b + 1) % n, (c + 1) % n
        out[i] = ((1 - u) * ((1 - v) * ((1 - w) * mesh[a, b, c] + w * mesh[a, b, c1]) + v * ((1 - w) * mesh[a, b1, c] + w * mesh[a, b1, c1]))
                  + u * ((1 - v) * ((1 - w) * mesh[a1, b, c] + w * mesh[a1, b, c1]) + v * ((1 - w) * mesh[a1, b1, c] + w * mesh[a1, b1, c1])))
    return out


def waves(n):
    k = (2 * np.pi * np.fft.fftfreq(n)).astype('f4')
    return k[:, None, None], k[None, :, None], (2 * np.pi * np.fft.rfftfreq(n)).astype('f4')[None, None, :]


def density(x):
    mesh = np.zeros((MESH,) * 3, 'f4')
    spread(x, mesh, 64)
    mesh *= MESH ** 3 / len(x)
    return mesh


def pull(x):
    """Gravity on every piece, in mesh units, for a potential with a source of 1."""
    waved = fft.rfftn(density(x), workers=4)
    kx, ky, kz = waves(MESH)
    waved *= -1 / np.maximum((2 * np.sin(kx / 2)) ** 2 + (2 * np.sin(ky / 2)) ** 2 + (2 * np.sin(kz / 2)) ** 2, 1e-9)
    waved[0, 0, 0] = 0
    potential = fft.irfftn(waved, s=(MESH,) * 3, workers=4)
    return np.stack([gather(x, (np.roll(potential, 1, axis) - np.roll(potential, -1, axis)) / 2) for axis in range(3)], 1)


def simulate():
    # Ripples at the start, and how far each has carried the matter (Zel'dovich)
    noise = fft.rfftn(random.standard_normal((SIDE,) * 3).astype('f4'), workers=4)
    kx, ky, kz = [k * SIDE / BOX for k in waves(SIDE)]
    k2 = kx * kx + ky * ky + kz * kz
    noise *= np.sqrt(amplitude() * power(np.sqrt(k2)) / (BOX / SIDE) ** 3).astype('f4')
    k2[0, 0, 0] = 1
    shift = [fft.irfftn(1j * k * noise / k2, s=(SIDE,) * 3, workers=4).ravel() / BOX * MESH for k in (kx, ky, kz)]
    grid = np.stack(np.meshgrid(*[np.arange(SIDE, dtype='f4') * MESH / SIDE] * 3, indexing='ij'), -1).reshape(-1, 3)
    shift = np.stack(shift, 1).astype('f4')
    x = np.mod(grid + shift * growth(START), MESH).astype('f4')
    # Momentum is a^2 dx/dt, with time in units of 1/H0
    small = START * 1e-3
    rate = (growth(START + small) - growth(START - small)) / (2 * small)
    p = shift * rate * START ** 3 * hubble(START)
    ages = np.linspace(START ** 0.5, 1, STEPS + 1) ** 2

    def drift(a, b):
        s = np.linspace(a, b, 200)
        return np.trapezoid(1 / (s ** 3 * hubble(s)), s)

    def kick(a, b):
        s = np.linspace(a, b, 200)
        return np.trapezoid(1 / (s ** 2 * hubble(s)), s) * 1.5 * MATTER

    force = pull(x)
    for i in range(STEPS):
        a, b = ages[i], ages[i + 1]
        middle = (a + b) / 2
        p += force * kick(a, middle)
        x = np.mod(x + p * drift(a, b), MESH).astype('f4')
        x[x >= MESH] = 0
        force = pull(x)
        p += force * kick(middle, b)
        print(f'size {b:.3f}, moved {np.abs(p).mean():.3f}', flush=True)
    return x


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    started = time.time()
    x = simulate()
    crowd = gather(x, density(x))
    np.savez(folder / 'matter.npz', x=(x / MESH).astype('f4'), crowd=crowd)
    print(f'{time.time() - started:.0f} s. Crowding, by share of matter:', np.percentile(crowd, [5, 25, 50, 75, 95, 99]).round(2))


main()
