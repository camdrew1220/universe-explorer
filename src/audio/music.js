// Plays the score: slow overlapping pads, a low drone and a few distant bells.

import { FADE_SECONDS as RELEASE, createScore, frequency } from './score.js';

const ATTACK = 6;
const AHEAD = 1.5; // seconds of notice before a chord starts
const CHANGE = 2.4; // seconds for the old chord to sink away when the place changes, unless the new mood has an `ease`

/** What each voice is made of: a waveform, how many times the note's pitch, and how loud. */
const VOICES = {
  strings: [['sawtooth', 1, 0.5, -7.5], ['sawtooth', 1, 0.5, 7.5], ['sine', 1, 0.9, 0]],
  organ: [['sine', 1, 1, -2], ['sine', 2, 0.55, 2], ['sine', 3, 0.3, 0], ['sine', 4, 0.2, 0], ['triangle', 0.5, 0.25, 0]],
  pure: [['sine', 1, 1, -3], ['sine', 1, 0.7, 3], ['sine', 2, 0.14, 0]],
};
const SPARSE_LEVEL = 0.085; // of a single note

export function createMusic(context, destination, { random = Math.random, firstMove = null } = {}) {
  const score = createScore(random, firstMove);
  const output = new GainNode(context, { gain: 1 });
  output.connect(destination);
  let nextAt = context.currentTime + 0.3;
  let phrase = null; // everything queued for a chord goes through here: { bus, send }
  let before = null; // the chord before it, which may still be sounding
  let playing = null; // its mood

  const echo = new DelayNode(context, { maxDelayTime: 2, delayTime: 0.63 });
  const feedback = new GainNode(context, { gain: 0.42 });
  const echoLevel = new GainNode(context, { gain: 0.4 });
  echo.connect(feedback).connect(echo);
  echo.connect(echoLevel).connect(output);

  /** Swells in, holds, fades out, then disconnects itself. @param sink how much of it is lost while it holds, 0 to 1 */
  function swell(at, hold, level, filterHz, pan, sink = 0) {
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: filterHz * 0.5, Q: 0.4 });
    filter.frequency.setTargetAtTime(filterHz, at, ATTACK);
    filter.frequency.setTargetAtTime(filterHz * 0.4, at + hold, RELEASE / 2);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + ATTACK);
    if (sink) gain.gain.linearRampToValueAtTime(level * (1 - sink), at + hold);
    else gain.gain.setValueAtTime(level, at + hold);
    gain.gain.linearRampToValueAtTime(0, at + hold + RELEASE);
    const panner = new StereoPannerNode(context, { pan });
    filter.connect(gain).connect(panner).connect(phrase.bus);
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
    panner.connect(phrase.bus);
    panner.connect(phrase.send);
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

  /** High tones that swell and fade one after another, like light moving over glass. */
  function shimmer(at, seconds, note, level, i) {
    const chain = swell(at + 1 + i * 1.3, Math.max(ATTACK, seconds - 2 - i * 1.3), level, 5200, (i % 2 ? -1 : 1) * 0.55);
    const pulse = new GainNode(context, { gain: 0.6 });
    const mover = new OscillatorNode(context, { frequency: 0.07 + 0.05 * random() });
    mover.connect(new GainNode(context, { gain: 0.4 })).connect(pulse.gain);
    const until = at + seconds + RELEASE + 2;
    mover.start(at);
    mover.stop(until);
    pulse.connect(chain.filter);
    play({ filter: pulse, panner: chain.panner }, at, until, [
      { type: 'sine', frequency: frequency(note), detune: -4 },
      { type: 'sine', frequency: frequency(note), detune: 4 },
      { type: 'sine', frequency: 2 * frequency(note), level: 0.18 },
    ]);
  }

  /** Two low notes a hair apart, so they beat against each other, this many times a second. */
  function depths(at, seconds, note, level, beat = 0.23) {
    const hz = frequency(note);
    play(swell(at, seconds, level, 260, 0), at, at + seconds + RELEASE + 0.1, [
      { type: 'triangle', frequency: hz }, { type: 'triangle', frequency: hz + beat }, { type: 'sine', frequency: hz * 1.5 + 0.11, level: 0.4 },
    ]);
  }

  /** The place has changed: let the old chord sink, and start the new one soon. */
  function turn(ease = CHANGE) {
    const now = context.currentTime;
    for (const old of [before, phrase]) {
      old?.bus.gain.setTargetAtTime(0, now, ease / 2);
      old?.send.gain.setTargetAtTime(0, now, ease / 2);
    }
    nextAt = Math.min(nextAt, now + ease);
  }

  return {
    /** Queue whatever starts soon. Call every frame. A new mood takes over within a few seconds. */
    update(mood) {
      if (playing && mood !== playing) { turn(mood.ease); playing = mood; }
      if (context.currentTime + AHEAD < nextAt) return;
      const at = Math.max(nextAt, context.currentTime + 0.05);
      const { seconds, notes, starts, holds, bells } = score.next(mood);
      const { glass = 0, depth = 0, beat, embers = 0, sparse } = mood;
      const until = at + seconds + RELEASE + 0.1;
      playing = mood;
      before = phrase;
      phrase = { bus: new GainNode(context, { gain: 1 }), send: new GainNode(context, { gain: 1 }) };
      phrase.bus.connect(output);
      phrase.send.connect(echo);
      notes.forEach((note, i) => {
        const hz = frequency(note);
        const pan = i === 0 ? 0 : (i % 2 ? -1 : 1) * 0.16 * i;
        const level = sparse ? SPARSE_LEVEL : [0.05, 0.062, 0.056, 0.05, 0.034][i];
        const chain = swell(at + starts[i], holds[i], level, 420 + 1500 * mood.brightness, sparse ? random() - 0.5 : pan, embers);
        play(chain, at, until, VOICES[mood.voice ?? 'strings'].map(([type, times, loudness, detune]) => (
          { type, frequency: hz * times, detune: detune * (0.8 + 0.4 * random()), level: loudness })));
      });
      nextAt = at + seconds;
      if (sparse) return;
      play(swell(at, seconds, 0.03, 200, 0), at, until, [{ type: 'sine', frequency: frequency(notes[0] - 12 < 28 ? notes[0] : notes[0] - 12) }]);
      if (glass) notes.slice(2).forEach((note, i) => shimmer(at, seconds, note + 24 > 88 ? note + 12 : note + 24, 0.017 * glass, i));
      if (depth) depths(at, seconds, notes[0], 0.075 * depth, beat);
      for (const { after, note, strength } of bells) bell(at + after, note, strength);
    },
    /** Fades out for good. Notes already queued end by themselves. */
    stop(seconds = 3) {
      output.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
      setTimeout(() => output.disconnect(), seconds * 3000);
    },
  };
}
