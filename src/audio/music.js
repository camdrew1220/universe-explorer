// Plays the score: slow overlapping pads, a low drone and a few distant bells.

import { createScore, frequency } from './score.js';

const ATTACK = 6;
const RELEASE = 9;
const AHEAD = 1.5; // seconds of notice before a chord starts

export function createMusic(context, destination, { random = Math.random, firstMove = null } = {}) {
  const score = createScore(random, firstMove);
  const output = new GainNode(context, { gain: 1 });
  output.connect(destination);
  let nextAt = context.currentTime + 0.3;

  const echo = new DelayNode(context, { maxDelayTime: 2, delayTime: 0.63 });
  const feedback = new GainNode(context, { gain: 0.42 });
  const echoLevel = new GainNode(context, { gain: 0.4 });
  echo.connect(feedback).connect(echo);
  echo.connect(echoLevel).connect(output);

  /** Swells in, holds, fades out, then disconnects itself. */
  function swell(at, hold, level, filterHz, pan) {
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: filterHz * 0.5, Q: 0.4 });
    filter.frequency.setTargetAtTime(filterHz, at, ATTACK);
    filter.frequency.setTargetAtTime(filterHz * 0.4, at + hold, RELEASE / 2);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + ATTACK);
    gain.gain.setValueAtTime(level, at + hold);
    gain.gain.linearRampToValueAtTime(0, at + hold + RELEASE);
    const panner = new StereoPannerNode(context, { pan });
    filter.connect(gain).connect(panner).connect(output);
    return { filter, panner };
  }

  function play(chain, at, until, oscillators) {
    const nodes = oscillators.map(({ level = 1, ...options }) => {
      const oscillator = new OscillatorNode(context, options);
      const gain = new GainNode(context, { gain: level });
      oscillator.connect(gain).connect(chain.filter);
      oscillator.start(at);
      oscillator.stop(until);
      return oscillator;
    });
    nodes[0].onended = () => chain.panner.disconnect();
  }

  function bell(at, note, strength) {
    const hz = frequency(note);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.04 * strength, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(1e-5, at + 5);
    const panner = new StereoPannerNode(context, { pan: random() * 1.4 - 0.7 });
    gain.connect(panner);
    panner.connect(output);
    panner.connect(echo);
    [[1, 1, 5], [2.01, 0.28, 2.2], [3.98, 0.1, 0.9]].forEach(([ratio, level, seconds], i) => {
      const oscillator = new OscillatorNode(context, { frequency: hz * ratio });
      const partial = new GainNode(context, { gain: level });
      partial.gain.setValueAtTime(level, at);
      partial.gain.exponentialRampToValueAtTime(1e-4, at + seconds);
      oscillator.connect(partial).connect(gain);
      oscillator.start(at);
      oscillator.stop(at + 5);
      if (i === 0) oscillator.onended = () => panner.disconnect();
    });
  }

  return {
    /** Queue whatever starts soon. Call every frame. */
    update(mood) {
      if (context.currentTime + AHEAD < nextAt) return;
      const at = Math.max(nextAt, context.currentTime + 0.05);
      const { seconds, notes, bells } = score.next(mood);
      const until = at + seconds + RELEASE + 0.1;
      notes.forEach((note, i) => {
        const hz = frequency(note);
        const pan = i === 0 ? 0 : (i % 2 ? -1 : 1) * 0.16 * i;
        const chain = swell(at + i * 0.7, seconds - i * 0.7, [0.05, 0.062, 0.056, 0.05, 0.034][i], 420 + 1500 * mood.brightness, pan);
        play(chain, at, until, [
          { type: 'sawtooth', frequency: hz, detune: -6 - random() * 3, level: 0.5 },
          { type: 'sawtooth', frequency: hz, detune: 6 + random() * 3, level: 0.5 },
          { type: 'sine', frequency: hz, level: 0.9 },
        ]);
      });
      play(swell(at, seconds, 0.03, 200, 0), at, until, [{ type: 'sine', frequency: frequency(notes[0] - 12 < 28 ? notes[0] : notes[0] - 12) }]);
      for (const { after, note, strength } of bells) bell(at + after, note, strength);
      nextAt = at + seconds;
    },
    /** Fades out for good. Notes already queued end by themselves. */
    stop(seconds = 3) {
      output.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
      setTimeout(() => output.disconnect(), seconds * 3000);
    },
  };
}
