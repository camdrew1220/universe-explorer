// Plays the title music: pipe-like tones, a distant wordless choir and a very
// long echo. Every sound is made here. `title-score.js` decides the notes.

import { frequency } from './score.js';
import { LANDING } from './title-score.js';

// Seconds to swell in and to die away, and loudness, for one note of each part.
const PARTS = {
  pedal: { attack: 2.2, release: 2.6, level: 0.16 },
  organ: { attack: 1.8, release: 2, level: 0.05 },
  choir: { attack: 2.6, release: 3, level: 0.13 },
  glass: { attack: 2.4, release: 4, level: 0.036 },
};
const SINGERS = 3; // for each note

// Resonances of the throat, from "oo" to "ah": frequency and strength of each.
const FORMANTS = [
  { oo: [360, 1], ah: [720, 1], q: 3.2 },
  { oo: [760, 0.35], ah: [1180, 0.62], q: 4 },
  { oo: [2300, 0.03], ah: [2650, 0.16], q: 6 },
  { oo: [3200, 0.012], ah: [3400, 0.07], q: 7 },
];

/** An echo that takes about ten seconds to fade: eight delays that feed each other. */
function createHall(context, output, seconds = 10) {
  const input = new BiquadFilterNode(context, { type: 'highpass', frequency: 70, Q: -3 });
  const lead = new DelayNode(context, { delayTime: 0.07 });
  const mix = new GainNode(context, { gain: 1 });
  const left = new GainNode(context, { gain: 1 });
  const right = new GainNode(context, { gain: 1 });
  const merger = new ChannelMergerNode(context, { numberOfInputs: 2 });
  const mono = new GainNode(context, { gain: 1, channelCount: 1, channelCountMode: 'explicit' });
  input.connect(mono).connect(lead);
  const lengths = [0.0571, 0.0683, 0.0797, 0.0929, 0.1063, 0.1217, 0.1373, 0.1511];
  const movers = [];
  // Each delay hears itself minus a quarter of the sum of all eight. That mix
  // neither gains nor loses energy, so only `keep` decides how long it lasts.
  const share = new GainNode(context, { gain: -2 / lengths.length });
  mix.connect(share);
  lengths.forEach((delayTime, i) => {
    const delay = new DelayNode(context, { delayTime, maxDelayTime: 0.2 });
    const keep = new GainNode(context, { gain: 10 ** ((-3 * delayTime) / seconds) });
    // High notes die first, as they do in a great stone room.
    const damp = new BiquadFilterNode(context, { type: 'highshelf', frequency: 2600, gain: -1.1 });
    lead.connect(delay);
    delay.connect(damp).connect(keep);
    keep.connect(delay);
    keep.connect(mix);
    share.connect(delay);
    // A slow drift keeps the tail from ringing on one note.
    const mover = new OscillatorNode(context, { frequency: 0.11 + 0.047 * i });
    const reach = new GainNode(context, { gain: 0.00035 });
    mover.connect(reach).connect(delay.delayTime);
    mover.start();
    movers.push(mover);
    keep.connect(i % 2 ? left : right);
  });
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(output);
  return { input, stop: () => movers.forEach((mover) => mover.stop()) };
}

/** Harmonics by strength, starting from the note itself. */
function wave(context, strengths) {
  const imag = new Float32Array([0, ...strengths]);
  return new PeriodicWave(context, { real: new Float32Array(imag.length), imag });
}

export function createTitleMusic(context, output, random = Math.random) {
  const out = new GainNode(context, { gain: 1 });
  out.connect(output);
  const hallOut = new GainNode(context, { gain: 0.34 });
  hallOut.connect(out);
  const hall = createHall(context, hallOut);

  // Parts ------------------------------------------------------------------
  const part = (dry, wet) => {
    const gain = new GainNode(context, { gain: 0 });
    gain.connect(new GainNode(context, { gain: dry })).connect(out);
    gain.connect(new GainNode(context, { gain: wet })).connect(hall.input);
    return gain;
  };
  const buses = { pedal: part(0.8, 0.12), organ: part(0.55, 0.5), choir: part(0.16, 1), glass: part(0.2, 1) };
  const shutters = new BiquadFilterNode(context, { type: 'lowpass', frequency: 400, Q: -3 });
  shutters.connect(buses.organ);
  const throat = new GainNode(context, { gain: 1 });
  const formants = FORMANTS.map(({ oo, q }) => {
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: oo[0], Q: q });
    const gain = new GainNode(context, { gain: oo[1] });
    throat.connect(filter).connect(gain).connect(buses.choir);
    return { filter, gain };
  });
  const inputs = { pedal: buses.pedal, organ: shutters, choir: throat, glass: buses.glass };

  const pipes = wave(context, [1, 0.62, 0.3, 0.34, 0.06, 0.16, 0.03, 0.12]);
  const pedals = wave(context, [1, 0.5, 0.34, 0.16, 0.08, 0.05]);
  const voice = wave(context, Array.from({ length: 40 }, (_, i) => (i + 1) ** -1.25));
  const crystal = wave(context, [1, 0.12, 0.05, 0.02]);

  // Notes ------------------------------------------------------------------
  const sounding = new Map(); // 'part:note' -> release()
  const spread = (amount) => (random() * 2 - 1) * amount;

  function startNote(name, note, pace) {
    const { attack, release, level } = PARTS[name];
    const at = context.currentTime + 0.02 + (name === 'pedal' ? 0 : random() * 0.25 * pace);
    const gain = new GainNode(context, { gain: 0 });
    // High pipes and voices carry further, so they are sung more softly.
    const balance = Math.min(1.3, 2 ** ((62 - note) / 30));
    gain.gain.setTargetAtTime(level * balance, at, (attack * pace) / 3);
    gain.connect(inputs[name]);
    const sources = [];
    const add = (periodicWave, detune, pan, wobble) => {
      const oscillator = new OscillatorNode(context, { type: 'custom', periodicWave, frequency: frequency(note), detune });
      oscillator.connect(new StereoPannerNode(context, { pan })).connect(gain);
      oscillator.start(at);
      sources.push(oscillator);
      if (!wobble) return;
      const vibrato = new OscillatorNode(context, { frequency: wobble.hz });
      const depth = new GainNode(context, { gain: 0 });
      depth.gain.setTargetAtTime(wobble.cents, at + 0.6, 0.8); // singers settle into it
      vibrato.connect(depth).connect(oscillator.detune);
      vibrato.start(at);
      sources.push(vibrato);
    };
    if (name === 'choir') {
      for (let i = 0; i < SINGERS; i++) {
        add(voice, spread(11), (i - 1) * 0.6 + spread(0.2), { hz: 4.7 + random() * 1.1, cents: 9 + random() * 9 });
      }
    } else if (name === 'organ') {
      const side = spread(0.45);
      add(pipes, -2.5 - random() * 2, side - 0.25);
      add(pipes, 2.5 + random() * 2, side + 0.25);
    } else if (name === 'pedal') {
      add(pedals, 0, 0);
    } else {
      add(crystal, spread(2), spread(0.5), { hz: 0.23 + random() * 0.2, cents: 4 });
    }
    sounding.set(`${name}:${note}`, (over = release) => {
      const now = context.currentTime;
      gain.gain.setTargetAtTime(0, Math.max(now, at), over / 3);
      for (const source of sources) source.stop(Math.max(now, at) + over * 2.7);
      sources[0].onended = () => gain.disconnect();
    });
  }

  // Following the picture ----------------------------------------------------
  let chord = null;
  const last = new Map(); // the last value sent to each control
  function glide(key, param, value, seconds) {
    if (Math.abs((last.get(key) ?? -1) - value) < 0.004 * Math.max(1, value)) return;
    last.set(key, value);
    param.setTargetAtTime(value, context.currentTime, seconds);
  }
  function follow(moment, pace) {
    if (moment.chord !== chord) {
      chord = moment.chord;
      const wanted = new Set(Object.keys(PARTS).flatMap((name) => chord[name].map((note) => `${name}:${note}`)));
      for (const [id, release] of sounding) {
        if (wanted.has(id)) continue;
        release();
        sounding.delete(id);
      }
      for (const id of wanted) {
        const [name, note] = id.split(':');
        if (!sounding.has(id)) startNote(name, Number(note), pace);
      }
    }
    const { levels } = moment;
    const seconds = 0.35 * pace;
    for (const name of Object.keys(PARTS)) glide(name, buses[name].gain, levels[name], seconds);
    glide('open', shutters.frequency, 320 * 2 ** (3 * levels.open), seconds);
    FORMANTS.forEach(({ oo, ah }, i) => {
      const between = (index) => oo[index] + (ah[index] - oo[index]) * levels.vowel;
      glide(`formant ${i}`, formants[i].filter.frequency, between(0), seconds);
      glide(`strength ${i}`, formants[i].gain.gain, between(1), seconds);
    });
  }

  /** The rush of the dive: wind that climbs, and a low note that lands at the ship. */
  function dive(seconds, strength = 1) {
    const at = context.currentTime + 0.02;
    const buffer = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    const wind = new AudioBufferSourceNode(context, { buffer, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 90, Q: 0.7 });
    filter.frequency.setValueAtTime(90, at);
    filter.frequency.exponentialRampToValueAtTime(620, at + seconds * 0.85);
    filter.frequency.exponentialRampToValueAtTime(110, at + seconds + 2);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.16 * strength, at + seconds * 0.82);
    gain.gain.linearRampToValueAtTime(0, at + seconds + 2);
    wind.connect(filter).connect(gain);
    gain.connect(out);
    gain.connect(new GainNode(context, { gain: 0.4 })).connect(hall.input);
    wind.start(at);
    wind.stop(at + seconds + 2);
    wind.onended = () => gain.disconnect();

    const deep = new OscillatorNode(context, { frequency: 55 });
    const land = at + seconds * LANDING;
    deep.frequency.setValueAtTime(55, at);
    deep.frequency.exponentialRampToValueAtTime(36.7, land);
    const weight = new GainNode(context, { gain: 0 });
    weight.gain.setValueAtTime(0, at);
    weight.gain.linearRampToValueAtTime(0.26 * strength, land);
    weight.gain.setTargetAtTime(0, land + 0.6, 1.4);
    deep.connect(weight).connect(out);
    deep.start(at);
    deep.stop(land + 9);
    deep.onended = () => weight.disconnect();
  }

  return {
    /** Call every frame. A smaller `pace` makes notes answer faster. */
    follow: (moment, pace = 1) => follow(moment, pace),
    dive,
    /** Lets every note go, waits for the echo to fade, then frees everything. */
    finish(fadeSeconds = 5) {
      for (const release of sounding.values()) release(fadeSeconds);
      sounding.clear();
      const end = new ConstantSourceNode(context, { offset: 0 }); // a clock that stops with the sound
      end.connect(out);
      end.start();
      end.stop(context.currentTime + fadeSeconds * 2.7 + 10);
      end.onended = () => { hall.stop(); out.disconnect(); };
    },
  };
}
