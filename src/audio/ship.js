// Ship sounds, as heard from inside the cabin: space itself is silent.
// A steady engine that follows speed, and short cues for things that happen.

import { speedEffort as engineEffort } from '../core/speeds.js';

export { engineEffort };

function createNoise(context, seconds = 4) {
  const length = context.sampleRate * seconds;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createShipSound(context, output) {
  const noise = createNoise(context);
  const engine = new GainNode(context, { gain: 0 });
  engine.connect(output);
  const sources = []; // everything that runs all the time
  const loop = (frequency, type, q) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type, frequency, Q: q });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(filter).connect(gain).connect(engine);
    source.start();
    sources.push(source);
    return { filter, gain };
  };
  const hum = (frequency, type) => {
    const oscillator = new OscillatorNode(context, { type, frequency });
    const gain = new GainNode(context, { gain: 0 });
    oscillator.connect(gain).connect(engine);
    oscillator.start();
    sources.push(oscillator);
    return { oscillator, gain, frequency };
  };
  const rumble = loop(90, 'lowpass', 0.6);
  const air = loop(900, 'bandpass', 0.8);
  const shimmer = loop(2600, 'bandpass', 6);
  const hums = [hum(46, 'sine'), hum(69.3, 'triangle'), hum(92.4, 'sine')];
  engine.gain.setTargetAtTime(1, context.currentTime, 1.5);
  let current = null;
  let presence = 1;

  /** How much of the engine is heard: 0 for silence, 1 as usual. */
  function setPresence(value) {
    if (Math.abs(value - presence) < 0.01 && value !== 0 && value !== 1) return;
    if (value === presence) return;
    presence = value;
    engine.gain.setTargetAtTime(value, context.currentTime, 0.8);
  }

  function setEngine(speedKmS, fasterThanLight) {
    const effort = engineEffort(speedKmS);
    if (current && Math.abs(current.effort - effort) < 0.002 && current.fasterThanLight === fasterThanLight) return;
    current = { effort, fasterThanLight };
    const now = context.currentTime;
    const glide = (param, value) => param.setTargetAtTime(value, now, 0.35);
    const moving = Math.min(1, effort * 5);
    glide(rumble.gain.gain, 0.10 + 0.32 * moving);
    glide(rumble.filter.frequency, 80 + 260 * effort);
    glide(air.gain.gain, 0.004 + 0.028 * effort);
    glide(air.filter.frequency, 500 + 900 * effort);
    glide(shimmer.gain.gain, fasterThanLight ? 0.05 : 0);
    hums.forEach(({ oscillator, gain, frequency }, i) => {
      glide(oscillator.frequency, frequency * (1 + 0.8 * effort));
      glide(gain.gain, [0.05, 0.012, 0.016][i] * (0.4 + 1.2 * moving));
    });
  }

  function tone(hz, { after = 0, seconds = 0.25, level = 0.05, type = 'sine', to = hz }) {
    const at = context.currentTime + 0.01 + after;
    const oscillator = new OscillatorNode(context, { type, frequency: hz });
    oscillator.frequency.setValueAtTime(hz, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(0.02, seconds / 4));
    gain.gain.exponentialRampToValueAtTime(1e-4, at + seconds);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + seconds);
    oscillator.onended = () => gain.disconnect();
  }
  function rush(from, to, { seconds, level, peak = 0.4 }) {
    const at = context.currentTime + 0.01;
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: from, Q: 1.1 });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + seconds * peak);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    source.connect(filter).connect(gain).connect(output);
    source.start(at);
    source.stop(at + seconds);
    source.onended = () => gain.disconnect();
  }

  const cues = {
    speed({ step = 0 } = {}) {
      const hz = 300 * 2 ** (step / 6);
      tone(hz, { seconds: 0.09, level: 0.07, type: 'triangle' });
      tone(hz * 1.5, { after: 0.07, seconds: 0.16, level: 0.07, type: 'triangle' });
    },
    target() {
      tone(1174.7, { seconds: 0.08, level: 0.055 });
      tone(1174.7, { after: 0.11, seconds: 0.14, level: 0.055 });
    },
    departed() {
      rush(120, 1300, { seconds: 2.4, level: 0.16, peak: 0.7 });
      tone(55, { seconds: 2.2, level: 0.12, to: 130 });
    },
    arrived() {
      [587.3, 740, 880, 1174.7].forEach((hz, i) => tone(hz, { after: i * 0.17, seconds: 1.6, level: 0.07 }));
      rush(900, 120, { seconds: 1.8, level: 0.09, peak: 0.1 });
    },
    canceled() {
      tone(587.3, { seconds: 0.2, level: 0.07, type: 'triangle' });
      tone(440, { after: 0.14, seconds: 0.35, level: 0.07, type: 'triangle' });
    },
    blocked() {
      tone(90, { seconds: 0.5, level: 0.22, to: 45 });
      for (const after of [0.05, 0.3]) tone(392, { after, seconds: 0.2, level: 0.05, type: 'triangle' });
    },
    jumped() {
      rush(300, 3200, { seconds: 1.1, level: 0.14, peak: 0.6 });
      tone(160, { after: 0.55, seconds: 1.2, level: 0.16, to: 40 });
    },
    found() {
      [[880, 0.4, 0.05], [1318.5, 1.5, 0.026], [880, 3.4, 0.028]].forEach(([hz, after, level]) => tone(hz, { after, seconds: 4.5, level }));
    },
    camera() {
      tone(700, { seconds: 0.06, level: 0.04, type: 'triangle' });
    },
  };
  /** Fades out for good. */
  function stop() {
    engine.gain.setTargetAtTime(0, context.currentTime, 0.5);
    for (const source of sources) source.stop(context.currentTime + 4);
  }
  return { setEngine, setPresence, stop, cue: (name, details) => cues[name](details) };
}
