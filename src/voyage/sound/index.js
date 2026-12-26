// Placeholder sound for Voyage. The title's instruments play slow chords (score.js), and a
// handful of simple sounds answer what the ship does. The mixer is Explore's.

import { createMixer } from '../../audio/mixer.js';
import { createTitleMusic } from '../../audio/title-music.js';
import { frequency } from '../../audio/score.js';
import { HUM, HUM_BEAT_SECONDS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { THINGS } from '../rules/map.js';
import { capacityOf } from '../rules/growth.js';
import { clamp, smooth } from '../rules/math.js';
import { CHORDS, CHORD_SECONDS, levelsOf, moodOf } from './score.js';

const LOST = THINGS.filter(({ kind }) => kind === 'lost');
const HUM_REST = 7; // seconds of silence where the last note should be

export function createSound(settings) {
  let context = null;
  let mixer = null;
  let music = null;
  let parts = null;
  let mood = null;
  let moodSince = 0;
  let nextHum = 0;
  let humming = null; // the gain of the song now heard
  let pausedByUs = false;

  function build() {
    context = new AudioContext({ latencyHint: 'interactive' });
    mixer = createMixer(context);
    mixer.setVolumes(settings.all(), 1.5);
    music = createTitleMusic(context, mixer.music);
    const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const loop = (type, hz, q) => {
      const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
      const filter = new BiquadFilterNode(context, { type, frequency: hz, Q: q });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(filter).connect(gain).connect(mixer.effects);
      source.start();
      return { filter, gain };
    };
    const tone = (type, hz) => {
      const source = new OscillatorNode(context, { type, frequency: hz });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(gain);
      source.start();
      return { source, gain };
    };
    // Give: a warm fifth that opens as it flows, over a deep swell.
    const warmth = new BiquadFilterNode(context, { type: 'lowpass', frequency: 300, Q: 0.8 });
    warmth.connect(mixer.effects);
    const give = [[110, 'sawtooth'], [110.6, 'sawtooth'], [164.8, 'triangle'], [220.4, 'triangle'], [55, 'sine']].map(([hz, type]) => {
      const one = tone(type, hz);
      one.gain.connect(warmth);
      return one;
    });
    const heart = tone('sine', 52);
    heart.gain.connect(mixer.effects);
    parts = { noise, wind: loop('bandpass', 420, 0.6), push: loop('lowpass', 160, 0.5), air: loop('bandpass', 1900, 1.2), give, warmth, heart };
  }

  const glide = (param, value, seconds = 0.12) => param.setTargetAtTime(value, context.currentTime, seconds);

  /** One soft struck note. */
  function chime(note, { at = 0, level = 0.12, seconds = 3, type = 'sine', bus = mixer.effects } = {}) {
    const start = context.currentTime + 0.01 + at;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(1e-4, start + seconds);
    gain.connect(bus);
    [[1, 1], [2.004, 0.25], [3.01, 0.08]].forEach(([times, share], i) => {
      const source = new OscillatorNode(context, { type, frequency: frequency(note) * times });
      source.connect(new GainNode(context, { gain: share })).connect(gain);
      source.start(start);
      source.stop(start + seconds);
      if (i === 0) source.onended = () => gain.disconnect();
    });
  }
  function rush({ hz, to, seconds, level, q = 0.7 }) {
    const start = context.currentTime + 0.01;
    const source = new AudioBufferSourceNode(context, { buffer: parts.noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: hz, Q: q });
    filter.frequency.setValueAtTime(hz, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(0.06, seconds * 0.2));
    gain.gain.exponentialRampToValueAtTime(1e-4, start + seconds);
    source.connect(filter).connect(gain).connect(mixer.effects);
    source.start(start);
    source.stop(start + seconds + 0.05);
    source.onended = () => gain.disconnect();
  }

  /** The unfinished song, as if through wood and a long way off. */
  function hum(level) {
    let at = context.currentTime + 0.1;
    const out = new GainNode(context, { gain: level });
    const throat = new BiquadFilterNode(context, { type: 'lowpass', frequency: 900, Q: 0.6 });
    throat.connect(out).connect(mixer.music);
    humming = out;
    let last = null;
    for (const [note, beats] of HUM) {
      const long = beats * HUM_BEAT_SECONDS;
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.13, at + 0.18);
      gain.gain.setValueAtTime(0.13, at + long * 0.75);
      gain.gain.linearRampToValueAtTime(0, at + long + 0.35);
      gain.connect(throat);
      for (const detune of [-5, 6]) {
        const voice = new OscillatorNode(context, { type: 'triangle', frequency: frequency(note), detune });
        voice.connect(gain);
        voice.start(at);
        voice.stop(at + long + 0.4);
        last = voice;
      }
      at += long;
    }
    last.onended = () => out.disconnect();
    return at - context.currentTime;
  }

  // What is heard in a memory, besides the song. Never a D: see VOYAGE.md.
  const CUES = {
    arrive: () => { rush({ hz: 180, to: 1300, seconds: 5.4, level: 0.4 }); [57, 64, 69, 73, 76, 81].forEach((note, i) => chime(note, { at: 0.5 + 0.45 * i, level: 0.09, seconds: 6 })); },
    flee: () => rush({ hz: 130, to: 700, seconds: 5.6, level: 0.6 }),
    falter: () => [69, 64, 57].forEach((note, i) => chime(note, { at: 0.55 * i, level: 0.08, seconds: 5 })),
    offer: () => [57, 61, 64, 69, 73].forEach((note, i) => chime(note, { at: 0.35 * i, level: 0.07, seconds: 4 })),
    starOut: () => { chime(33, { level: 0.24, seconds: 6 }); rush({ hz: 500, to: 50, seconds: 3, level: 0.35 }); },
    close: () => rush({ hz: 420, to: 120, seconds: 2.4, level: 0.18 }),
    freeze: () => { rush({ hz: 2600, to: 5200, seconds: 6, level: 0.05, q: 5 }); [85, 88, 93, 97, 90, 100].forEach((note, i) => chime(note, { at: 0.9 * i, level: 0.025, seconds: 2 })); },
    lampOut: ({ i }) => chime([69, 66, 64, 61, 57, 52][i] ?? 52, { level: 0.09, seconds: 2.6 }),
    bolt: () => rush({ hz: 1500, to: 45, seconds: 2.8, level: 1 }),
    shield: () => { rush({ hz: 90, to: 420, seconds: 2, level: 0.5 }); [45, 52, 57, 64].forEach((note, i) => chime(note, { at: 0.12 * i, level: 0.12, seconds: 6 })); },
    // The garden, and the two seeds.
    past: () => rush({ hz: 1500, to: 200, seconds: 1.8, level: 0.2, q: 1.4 }),
    dawn: () => { rush({ hz: 90, to: 700, seconds: 8, level: 0.28 }); [45, 52, 57, 61, 64, 69].forEach((note, i) => chime(note, { at: 1.1 * i, level: 0.08, seconds: 7 })); },
    open: ({ i }) => { rush({ hz: 700, to: 300, seconds: 0.5, level: 0.14 }); chime([69, 73, 76, 78, 81, 85, 88, 90][i % 8], { at: 0.5, level: 0.05, seconds: 3 }); },
    flyOut: () => { rush({ hz: 160, to: 1500, seconds: 4.5, level: 0.45 }); [57, 64, 69, 73, 76, 81, 85].forEach((note, i) => chime(note, { at: 0.22 * i, level: 0.08, seconds: 6 })); },
    lastOne: () => { rush({ hz: 200, to: 700, seconds: 3, level: 0.18 }); [73, 69].forEach((note, i) => chime(note, { at: 0.5 * i, level: 0.07, seconds: 4 })); },
    alone: () => [61, 64].forEach((note, i) => chime(note, { at: 0.8 * i, level: 0.08, seconds: 5 })), // the notes the two seeds answer with
    hope: () => [49, 57, 61, 64, 69, 73].forEach((note, i) => chime(note, { at: 0.75 * i, level: 0.075, seconds: 6 })),
    beat: ({ i }) => { const level = i < 5 ? 0.16 + 0.03 * i : 0.26 - 0.05 * (i - 4); chime(33, { level, seconds: 0.9 }); chime(33, { at: 0.24, level: level * 0.6, seconds: 0.8 }); },
    fail: ({ i }) => chime([64, 61][i], { level: 0.1, seconds: 5 }),
    rise: () => { rush({ hz: 200, to: 1600, seconds: 3.5, level: 0.3 }); [64, 69, 73, 76, 81, 88].forEach((note, i) => chime(note, { at: 0.3 * i, level: 0.08, seconds: 5 })); },
  };

  const ANSWERS = {
    crack: () => { rush({ hz: 500, to: 90, seconds: 0.5, level: 0.5 }); chime(42, { level: 0.2, seconds: 1.2 }); },
    hatch: () => { rush({ hz: 900, to: 60, seconds: 2.2, level: 0.8 }); [54, 59, 66, 71].forEach((note, i) => chime(note, { at: 0.1 * i, level: 0.13, seconds: 5 })); },
    mote: () => chime([78, 81, 83, 85, 88][Math.floor(Math.random() * 5)], { level: 0.05, seconds: 1.6 }),
    burst: () => rush({ hz: 180, to: 1100, seconds: 1.1, level: 0.6 }),
    pulse: () => [66, 73, 78].forEach((note, i) => chime(note, { at: 0.09 * i, level: 0.09, seconds: 4 })),
    bump: ({ force }) => { rush({ hz: 260, to: 60, seconds: 0.35, level: 0.35 * force + 0.1 }); chime(33, { level: 0.16 * force + 0.05, seconds: 0.7 }); },
    warning: () => rush({ hz: 2200, to: 3800, seconds: T.storm.warning, level: 0.06, q: 6 }),
    strike: ({ hit }) => { rush({ hz: 1400, to: 45, seconds: hit ? 2.6 : 2, level: hit ? 1.1 : 0.6 }); },
    wake: ({ kind }) => {
      const notes = { shelter: [45, 57, 64, 69, 73], blossom: [57, 66, 69, 76], lamp: [54, 61, 66], garden: [42, 54, 61, 66, 69, 78, 85], seed: [61, 64], lost: [43, 55, 59] }[kind] ?? [];
      notes.forEach((note, i) => chime(note, { at: 0.11 * i, level: 0.11, seconds: 5 }));
      chime(33, { level: 0.22, seconds: 1.4 });
    },
    rest: ({ first }) => first && [57, 64, 69].forEach((note, i) => chime(note, { at: 0.16 * i, level: 0.09, seconds: 4 })),
    choose: () => chime(76, { level: 0.05, seconds: 1.2 }),
    full: () => [69, 73, 81].forEach((note, i) => chime(note, { at: 0.12 * i, level: 0.08, seconds: 4 })),
    // The song starts over, alone, as the ship comes in out of the past.
    echo: ({ id }) => {
      if (!LOST.some((one) => one.id === id)) return; // the garden never learned the song
      rush({ hz: 1500, to: 200, seconds: T.echo.lead + 0.6, level: 0.2, q: 1.4 });
      humming?.gain.setTargetAtTime(0, context.currentTime, 0.25);
      nextHum = context.currentTime + T.echo.lead + 1.4;
    },
    cue: ({ cue, ...details }) => CUES[cue]?.(details),
    // Its last spark crosses over, and arrives as the new part begins to grow.
    spark: () => [61, 64, 69, 73, 76, 81].forEach((note, i) => chime(note, { at: 0.5 + 0.4 * i, level: 0.08, seconds: 3.5 })),
    echoed: () => { nextHum = context.currentTime + HUM_REST; },
    phase: ({ phase }) => { if (phase === 'blaze') { rush({ hz: 60, to: 900, seconds: 3.4, level: 0.9 }); humming?.gain.setTargetAtTime(0, context.currentTime, 0.4); nextHum = context.currentTime + T.star.song; } },
    passed: () => [61, 64, 69, 76, 81].forEach((note, i) => chime(note, { at: 0.22 * i, level: 0.09, seconds: 4 })),
    still: () => chime(33, { level: 0.14, seconds: 6 }),
    grow: ({ big }) => (big ? [47, 54, 59, 66, 71, 78] : [57, 64, 69]).forEach((note, i) => chime(note, { at: (big ? 0.42 : 0.15) * i, level: 0.11, seconds: 5 })),
    dormant: () => [57, 52, 45, 40].forEach((note, i) => chime(note, { at: 0.5 * i, level: 0.1, seconds: 4 })),
    called: () => chime([73, 76, 78, 81, 85, 88][Math.floor(Math.random() * 6)], { level: 0.045, seconds: 2.4 }),
    revealed: () => [71, 78].forEach((note, i) => chime(note, { at: 0.3 + 0.2 * i, level: 0.07, seconds: 4 })),
  };

  return {
    get running() { return context?.state === 'running'; },
    /** Only works inside a click or a key press. */
    start() {
      if (pausedByUs) return;
      try {
        if (!context) build();
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch (error) {
        console.error('Sound is not available.', error);
      }
    },
    pause(on) {
      pausedByUs = on;
      if (!context) return;
      (on ? context.suspend() : context.resume()).catch(() => {});
    },
    setVolumes() { mixer?.setVolumes(settings.all()); },
    get mood() { return mood; },
    update({ state, dt, happened }) {
      if (context?.state !== 'running') return;
      for (const { type, ...details } of happened) ANSWERS[type]?.(details);
      const now = moodOf(state);
      moodSince += dt;
      if (now !== mood) { mood = now; moodSince = 0; }
      const chords = CHORDS[mood];
      const quiet = state.rest.at ? smooth(T.rest.quietAfter, T.rest.quietAfter + T.rest.quietOver, state.rest.seconds) : 0;
      const light = state.light / capacityOf(state);
      const flow = state.give.on ? state.give.flow : 0;
      music.follow({
        chord: chords[Math.floor(moodSince / CHORD_SECONDS) % chords.length],
        levels: levelsOf({ grown: state.grown, phase: state.phase, mood, light, flow, quiet, since: state.since }),
      }, 0.8);

      const { ship, weather } = state;
      const speed = clamp((ship.speed ?? 0) / 130);
      const awake = state.phase === 'dormant' ? 0 : 1;
      glide(parts.push.gain.gain, awake * (0.16 * ship.thrust + 0.3 * clamp(ship.burst * 3)));
      glide(parts.push.filter.frequency, 120 + 260 * speed + 300 * clamp(ship.burst * 3));
      glide(parts.air.gain.gain, awake * (0.028 * speed ** 1.4 + 0.05 * ship.brake * Math.min(1, 3 * speed)));
      glide(parts.wind.gain.gain, 0.24 * weather.storm + 0.1 * weather.heat, 0.4);
      glide(parts.wind.filter.frequency, 330 + 260 * Math.sin(state.time * 0.7) * weather.storm, 0.4);
      // The gift: it rises as the sleeper fills, so the last of it feels like an arrival.
      const target = state.give.target;
      const share = target ? state.things[target].given / T.things[THINGS.find(({ id }) => id === target).kind].needs : state.give.bud ? state.buds[state.give.bud] / T.growth.cost : 0;
      parts.give.forEach(({ gain }, i) => glide(gain.gain, flow * [0.05, 0.05, 0.075, 0.05 * share + 0.01, 0.17][i], flow ? 0.1 : 0.16));
      glide(parts.warmth.frequency, 220 + 700 * flow + 1100 * share * flow);
      parts.give.forEach(({ source }, i) => glide(source.detune, 40 * share + (i === 1 ? 6 : 0), 0.3));
      // The heartbeat comes up as the light runs low.
      const low = state.phase === 'fly' ? 1 - smooth(0.05, T.light.low, light) : 0;
      const beat = Math.max(0, Math.sin(state.time * 5.2)) ** 14 + 0.6 * Math.max(0, Math.sin(state.time * 5.2 - 1.05)) ** 14;
      glide(parts.heart.gain.gain, 0.5 * low * beat, 0.02);

      if (context.currentTime > nextHum && state.phase === 'blaze' && state.since > T.star.song - 0.5 && state.since < T.star.song + 3) nextHum = context.currentTime + hum(1.7) + HUM_REST;
      if (context.currentTime > nextHum && ['fly'].includes(state.phase) && !state.growing) {
        const near = Math.min(...LOST.map(({ position }) => Math.hypot(position.x - ship.position.x, position.y - ship.position.y, position.z - ship.position.z)));
        const sings = LOST.some(({ id }) => id === state.echo?.id);
        if (sings || (near < 330 && !state.echo)) nextHum = context.currentTime + hum(sings ? 1 : 0.75 * (1 - smooth(120, 330, near)) + 0.05) + HUM_REST;
      }
    },
  };
}
