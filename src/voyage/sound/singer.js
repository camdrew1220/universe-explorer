// Sings the unfinished song: a voice of wood and breath. One throat for the whole phrase, so that
// it slides from note to note as a voice does. The notes come from story.js, through the conductor.

import { frequency } from '../../audio/score.js';

/** `singers` are a little apart in pitch, `open` is the highest tone that comes through, `low` how much of an octave below sounds with it. */
const MANNERS = {
  far: { singers: 2, open: 780, low: 0.1, breath: 0.05, level: 0.34, swell: 0.22 }, // through the hull of a sleeping ship
  alive: { singers: 4, open: 2100, low: 0.3, breath: 0.035, level: 0.34, swell: 0.16 },
  star: { singers: 6, open: 2900, low: 0.6, breath: 0.03, level: 0.5, swell: 0.2 },
  mine: { singers: 3, open: 1700, low: 0.12, breath: 0.03, level: 0.3, swell: 0.5 },
  lit: { singers: 7, open: 3400, low: 0, breath: 0.022, level: 0.5, swell: 2.6 }, // my star, with its one note
  own: { singers: 2, open: 1200, low: 0, breath: 0.02, level: 0.16, swell: 1.2 },
};
// The hollow of the ship rings at these heights: [hertz, sharpness, strength].
const HOLLOW = [[290, 1.4, 1], [520, 2.2, 0.8], [1080, 3.5, 0.42], [2450, 5, 0.12]];

// Each ship of Chapter 2 hums in its own way, wherever it is met: these are laid over the manner of the moment. `open`
// and `breath` are times what the manner has, `apart` puts the singers to the two sides, `shake` is how much the voice trembles.
const VOICES = {
  held: { singers: 2, open: 0.8, low: 0, shake: 3 }, // cold and still
  turned: { singers: 5, open: 0.9, low: 0.55, shake: 6 }, // broad
  slept: { singers: 2, apart: 0.35, open: 0.42, low: 0, shake: 4, breath: 2 }, // two, in their sleep
  small: { open: 1.9, low: 0, shake: 15, breath: 1.4 }, // light and quick
  twins: { apart: 1, singers: 2, open: 1.2, shake: 7 }, // one on each side
  know: { singers: 1, open: 0.62, low: 0, shake: 1.5, breath: 3 }, // thin, straight and full of air
  carried: { singers: 2, apart: 0.2, open: 0.5, low: 0.85, shake: 9, breath: 2.6 }, // deep, and very tired
  stayed: { open: 0.55, low: 0.7, shake: 11, breath: 2.4 }, // old
  choir: { singers: 7, apart: 0.9, open: 1.3, low: 0.4 },
};

export function createSinger(context, noise) {
  const glottis = new PeriodicWave(context, { real: new Float32Array(24), imag: new Float32Array(24).map((_, i) => (i ? i ** -1.35 : 0)) });

  /**
   * @param song `[[note, seconds], ...]` @param low an octave below joins in more @param level
   * @returns {{ output: GainNode, until: number }} connect `output` to hear it
   */
  return function sing({ song, manner, at, level = 1, low = false, like = null }) {
    const base = MANNERS[manner] ?? MANNERS.alive;
    const own = VOICES[like] ?? {};
    const how = { ...base, singers: own.singers ?? base.singers, open: base.open * (own.open ?? 1), low: own.low ?? base.low, breath: base.breath * (own.breath ?? 1) };
    const output = new GainNode(context, { gain: 1 });
    const open = new BiquadFilterNode(context, { type: 'lowpass', frequency: how.open, Q: -2 });
    open.connect(output);
    const throat = new GainNode(context, { gain: 1 });
    throat.connect(new GainNode(context, { gain: 0.5 })).connect(open);
    for (const [hz, Q, strength] of HOLLOW) throat.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: hz, Q })).connect(new GainNode(context, { gain: strength })).connect(open);
    const total = song.reduce((sum, [, seconds]) => sum + seconds, 0);
    const until = at + total;

    // It swells into each note and hardly lets go between them; the last one is held, and left open.
    const voice = new GainNode(context, { gain: 0 });
    voice.connect(throat);
    const loud = how.level * level;
    let time = at;
    song.forEach(([, seconds], i) => {
      const last = i === song.length - 1;
      const rise = Math.min(how.swell, seconds * 0.4);
      voice.gain.setTargetAtTime(loud * (last ? 1.05 : i % 2 ? 0.9 : 1), time, rise / 2);
      if (last) voice.gain.setTargetAtTime(0, time + seconds * 0.62, seconds * 0.12);
      else voice.gain.setTargetAtTime(loud * 0.62, time + seconds * 0.8, seconds * 0.07);
      time += seconds;
    });

    const vibrato = new OscillatorNode(context, { frequency: 4.6 });
    const depth = new GainNode(context, { gain: own.shake ?? 7 });
    vibrato.connect(depth);
    const sources = [vibrato];
    const add = (times, detune, strength, pan) => {
      const source = new OscillatorNode(context, { type: 'custom', periodicWave: glottis, frequency: frequency(song[0][0]) * times, detune });
      let when = at;
      song.forEach(([note, seconds], i) => {
        if (i) source.frequency.setTargetAtTime(frequency(note) * times, when - 0.03, 0.035);
        when += seconds;
      });
      depth.connect(source.detune);
      source.connect(new GainNode(context, { gain: strength })).connect(new StereoPannerNode(context, { pan })).connect(voice);
      sources.push(source);
    };
    for (let i = 0; i < how.singers; i++) {
      const off = how.singers > 1 ? (2 * i) / (how.singers - 1) - 1 : 0;
      add(1, 9 * off + 2 * Math.sin(i * 5), 1 / Math.sqrt(how.singers), (own.apart ?? 0.5) * off);
    }
    const under = how.low + (low ? 0.3 : 0);
    if (under) add(0.5, 3, under, 0);
    const air = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    air.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: 1300, Q: 1.2 })).connect(new GainNode(context, { gain: how.breath })).connect(voice);
    sources.push(air);
    for (const source of sources) { source.start(at); source.stop(until + 1.5); }
    sources[0].onended = () => output.disconnect();
    return { output, until };
  };
}
