// The struck and plucked sounds of Voyage, worked out once as plain numbers: strings that ring
// after a pluck, wooden and glass bells, a deep bowl, a drum, breaking ice, thunder. Pure, so
// Node can check them. sound/index.js plays them, faster or slower for other notes.

import { createRandom } from '../rules/math.js';

export const RATE = 32000;
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const noteOf = (hz) => 69 + 12 * Math.log2(hz / 440);
const TAU = 2 * Math.PI;

/** Makes the loudest moment `level`, and the start and the end silent. */
function finish(data, level = 1, fade = 0.03) {
  let most = 0;
  for (const value of data) most = Math.max(most, Math.abs(value));
  const out = Math.floor(fade * RATE);
  for (let i = 0; i < data.length; i++) data[i] *= (level / most) * Math.min(1, i / 24, (data.length - 1 - i) / out);
  return data;
}

/** A plucked string: a burst of noise that goes around and around, and loses its edge each time. */
function pluck(note, { seconds, dark, ring, where = 0.21, soft = 0.4, body = 0 }, random) {
  const hz = hertz(note);
  const around = Math.max(2, Math.round(RATE / hz - dark));
  const line = new Float32Array(around);
  let smooth = 0;
  for (let i = 0; i < around; i++) { smooth += (random() * 2 - 1 - smooth) * soft; line[i] = smooth; }
  // Plucked away from the middle, some overtones are missing.
  const shift = Math.max(1, Math.round(around * where));
  const start = line.map((value, i) => value - line[(i + around - shift) % around]);
  line.set(start);
  const true_ = RATE / (around + dark);
  const keep = 10 ** (-3 / (ring * true_)); // a thousandth after `ring` seconds
  const data = new Float32Array(Math.floor(seconds * RATE));
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const k = i % around;
    const now = line[k];
    data[i] = now;
    line[k] = keep * ((1 - dark) * now + dark * last);
    last = now;
  }
  if (body) { // the warmth of the note itself, under the string
    finish(data);
    for (let i = 0; i < data.length; i++) { const t = i / RATE; data[i] += body * Math.sin(TAU * true_ * t) * Math.exp(-t / (ring * 0.2)) * Math.min(1, t * 90); }
  }
  return { data: finish(data, 1, 0.25), note: noteOf(true_) };
}

/** A bell: overtones as [times the note, strength, seconds until it is much quieter]. */
function bell(note, seconds, partials, random, tick = 0) {
  const data = new Float32Array(Math.floor(seconds * RATE));
  const hz = hertz(note);
  for (const [times, strength, fades] of partials) {
    const phase = random() * TAU;
    const step = (TAU * hz * times) / RATE;
    if (hz * times > RATE * 0.46) continue;
    const down = Math.exp(-1 / (fades * RATE));
    let level = strength;
    for (let i = 0; i < data.length; i++) { data[i] += level * Math.sin(phase + step * i); level *= down; }
  }
  if (tick) for (let i = 0; i < RATE * 0.02; i++) data[i] += tick * (random() * 2 - 1) * Math.exp(-i / (RATE * 0.004));
  // Struck by something soft.
  for (let i = 0; i < RATE * 0.004; i++) data[i] *= i / (RATE * 0.004);
  return { data: finish(data, 1, 0.3), note };
}

/** Noise that keeps to the low side of `hz`, which may change over time. */
function rumble(data, random, level, hertzAt, sharp = 1) {
  let a = 0;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE;
    const k = 1 - Math.exp((-TAU * hertzAt(t)) / RATE);
    a += (random() * 2 - 1 - a) * k;
    b += (a - b) * k;
    data[i] += (sharp ? b : a) * level(t);
  }
}
function clicks(data, random, count, level, spread) {
  for (let n = 0; n < count; n++) {
    const at = Math.floor(spread(random()) * RATE);
    const size = level * (0.3 + 0.7 * random());
    const hz = 900 + 3800 * random();
    const long = 0.002 + 0.012 * random();
    for (let i = 0; i < long * 6 * RATE && at + i < data.length; i++) data[at + i] += size * Math.sin((TAU * hz * i) / RATE) * Math.exp(-i / (long * RATE)) * (0.6 + 0.8 * random());
  }
}
const fall = (t, from, seconds) => (t < from ? 0 : Math.exp(-(t - from) / seconds) * Math.min(1, (t - from) * 60));

const MAKERS = {
  // Leaves: a small harp.
  *harp(random) { for (const note of [52, 59, 65, 71, 78, 85]) yield pluck(note, { seconds: 3.2, dark: 0.34 - (note - 52) * 0.0082, ring: 4.6 - (note - 52) * 0.05, soft: 0.34 }, random); },
  // Roots: a low string, as thick as a branch.
  *bass(random) { for (const note of [33, 40, 47, 54]) yield pluck(note, { seconds: 2.6, dark: 0.5, ring: 5, where: 0.3, soft: 0.14, body: 0.7 }, random); },
  // My own voice from the start: wood, struck softly.
  *bell(random) { for (const note of [52, 61, 70, 80]) yield bell(note, 3.4, [[1, 1, 0.95], [1.003, 0.24, 1.2], [2.01, 0.16, 0.4], [3.93, 0.17, 0.12], [6.7, 0.05, 0.05], [0.5, 0.1, 0.5]], random, 0.05); },
  // Blossoms, sparks and ice: glass.
  *chime(random) { for (const note of [70, 82, 94]) yield bell(note, 3.6, [[1, 1, 0.9], [1.0025, 0.28, 1.1], [2.756, 0.18, 0.42], [5.404, 0.08, 0.16], [2, 0.12, 0.6]], random, 0.02); },
  *bowl(random) { yield bell(45, 6.5, [[1, 1, 2.4], [1.004, 0.4, 2.6], [2.71, 0.5, 1.6], [2.716, 0.35, 1.7], [5.15, 0.2, 0.8], [8.1, 0.07, 0.35]], random); },
  *drum(random) {
    const data = new Float32Array(1.5 * RATE);
    let phase = 0;
    for (let i = 0; i < data.length; i++) { const t = i / RATE; phase += (TAU * (62 + 46 * Math.exp(-t / 0.03))) / RATE; data[i] = Math.sin(phase) * Math.exp(-t / 0.34) + 0.25 * Math.sin(phase * 1.59) * Math.exp(-t / 0.16); }
    rumble(data, random, (t) => 2.2 * Math.exp(-t / 0.03), () => 500);
    yield { data: finish(data), note: 40 };
  },
  *heart() {
    const data = new Float32Array(0.7 * RATE);
    let phase = 0;
    for (let i = 0; i < data.length; i++) { const t = i / RATE; phase += (TAU * (54 + 30 * Math.exp(-t / 0.025))) / RATE; data[i] = (Math.sin(phase) + 0.3 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase)) * Math.exp(-t / 0.13); }
    yield { data: finish(data) };
  },
  *thud(random) {
    const data = new Float32Array(1.6 * RATE);
    let phase = 0;
    for (let i = 0; i < data.length; i++) { const t = i / RATE; phase += (TAU * (48 + 70 * Math.exp(-t / 0.04))) / RATE; data[i] = 0.9 * (Math.sin(phase) + 0.2 * Math.sin(2.7 * phase)) * Math.exp(-t / 0.28); }
    rumble(data, random, (t) => 3.5 * Math.exp(-t / 0.09), (t) => 180 + 500 * Math.exp(-t / 0.04));
    yield { data: finish(data) };
  },
  /** Ice or an old shell giving way. */
  *crack(random) {
    const data = new Float32Array(1.3 * RATE);
    clicks(data, random, 26, 0.7, (x) => 0.55 * x ** 2.6);
    rumble(data, random, (t) => 2.4 * Math.exp(-t / 0.05) + 0.8 * fall(t, 0.11, 0.05), () => 1500);
    yield { data: finish(data) };
  },
  /** Old wood that bends: many small slips, closer and closer together. */
  *creak(random) {
    const data = new Float32Array(1.5 * RATE);
    const ringing = [190, 340, 560, 910].map((hz) => ({ step: (TAU * hz) / RATE, a: 0, b: 0 }));
    let next = 0.02;
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE;
      let kick = 0;
      if (t > next && t < 1.05) { kick = 0.4 + 0.6 * random(); next = t + (0.034 - 0.02 * Math.sin(t * 3)) * (0.7 + 0.6 * random()); }
      for (const [n, one] of ringing.entries()) { // four small resonances of the wood
        const now = kick * (1 - 0.18 * n) + 2 * Math.cos(one.step * (1 + 0.12 * t)) * 0.9965 * one.a - 0.9965 ** 2 * one.b;
        one.b = one.a;
        one.a = now;
        data[i] += now * one.step;
      }
      data[i] *= Math.sin(Math.min(1, t / 1.35) * Math.PI) ** 0.7;
    }
    yield { data: finish(data) };
  },
  /** It splits the air, and then rolls away. */
  *thunder(random) {
    const data = new Float32Array(5 * RATE);
    clicks(data, random, 40, 0.35, (x) => 0.16 * x * x);
    rumble(data, random, (t) => 2.6 * Math.exp(-t / 0.09), () => 2600);
    const rolls = Array.from({ length: 9 }, (_, i) => [0.1 + 0.42 * i * (0.7 + 0.6 * random()), 0.24 + 0.3 * random(), (0.5 + 0.5 * random()) * Math.exp(-i * 0.24)]);
    rumble(data, random, (t) => 9 * rolls.reduce((sum, [from, seconds, level]) => sum + level * fall(t, from, seconds), 0), (t) => 70 + 380 * Math.exp(-t / 0.7));
    yield { data: finish(data, 1, 0.8) };
  },
};

/** What never stops: air, and fire. Their ends meet their beginnings. */
function loops(random) {
  const round = (data, over) => { // the last moment melts into the first
    const kept = data.slice(0, data.length - over);
    for (let i = 0; i < over; i++) { const t = i / over; kept[i] = data[i] * Math.sqrt(t) + data[kept.length + i] * Math.sqrt(1 - t); }
    return kept;
  };
  const noise = new Float32Array(3 * RATE).map(() => random() * 2 - 1);
  const fire = new Float32Array(6 * RATE);
  rumble(fire, random, (t) => 5 * (0.75 + 0.25 * Math.sin(t * 5.1) * Math.sin(t * 3.3 + 1)), (t) => 150 + 60 * Math.sin(t * 2.2));
  rumble(fire, random, (t) => 0.7 * (0.6 + 0.4 * Math.sin(t * 7.3) * Math.sin(t * 1.9)), () => 1300);
  clicks(fire, random, 90, 0.16, (x) => x * 5.9);
  const burning = round(fire, RATE);
  const most = burning.reduce((sum, value) => Math.max(sum, Math.abs(value)), 0);
  return { noise, fire: burning.map((value) => value / most) };
}

/** Everything, by name: `{ data, note }[]` for each instrument, and the loops. Takes about a tenth of a second. */
export function makeSamples(seed = 1842) {
  const tools = Object.fromEntries(Object.entries(MAKERS).map(([name, make], i) => [name, [...make(createRandom(seed + i))]]));
  return { tools, loops: loops(createRandom(seed + 50)) };
}
