// Plays Voyage. conductor.js says what sounds and when; here are the instruments: the title's
// organ, choir and deep notes under everything, plucked and struck sounds from samples.js, bowed
// strings, the voice of the ships (singer.js), and the air, fire and warmth around my own ship.
// The mixer is Explore's.

import { createMixer } from '../../audio/mixer.js';
import { createTitleMusic } from '../../audio/title-music.js';
import { frequency } from '../../audio/score.js';
import { TUNING as T } from '../tuning.js';
import { capacityOf } from '../rules/growth.js';
import { clamp, smooth } from '../rules/math.js';
import { createConductor } from './conductor.js';
import { RATE, makeSamples } from './samples.js';
import { mayPlay, SILENCE } from './score.js';
import { createSinger } from './singer.js';

/** How loud each instrument is, in the music and as an answer to something. */
const LOUD = {
  harp: [0.15, 0.3], bass: [0.3, 0.42], bell: [0.3, 0.32], chime: [0.1, 0.2], drum: [0.42, 0.5], bowl: [0.3, 0.42],
  heart: [0.6, 0.6], thud: [0.6, 0.62], crack: [0.5, 0.42], creak: [0.5, 0.34], thunder: [0.9, 0.95],
};
const STRINGS = 0.05;
const AIR = 0.95;
const OPEN = ({ sampleRate }) => Math.min(19000, sampleRate * 0.48); // a filter that lets everything through
const NOTHING = Object.freeze({ pedal: 0, organ: 0, choir: 0, glass: 0, vowel: 0, open: 0 });
const LATE = 0.06; // seconds; whatever is later than this is left out, so a slow frame never ends in a clatter

/** Everything that sounds, for one AudioContext. tools/voyage-sound.mjs uses it to record. */
/** @param chapter what the conductor needs to know about a chapter other than the first */
export function createPlayer(context, mixer, samples, chapter) {
  const conductor = createConductor({ chapter });
  const { around: surround = null } = chapter ?? {}; // what else is around my ship: two/around.js
  // In the dust and deep beside the black hole the music comes from behind a wall.
  const wall = surround ? new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN(context), Q: -2 }) : null;
  wall?.connect(mixer.music);
  const stage = wall ?? mixer.music;
  const music = createTitleMusic(context, stage);
  const bufferOf = (data) => {
    const buffer = new AudioBuffer({ length: data.length, sampleRate: RATE });
    buffer.copyToChannel(data, 0);
    return buffer;
  };
  const tools = Object.fromEntries(Object.entries(samples.tools).map(([name, list]) => [name, list.map(({ data, note }) => ({ note, buffer: bufferOf(data) }))]));
  const noise = bufferOf(samples.loops.noise);
  const sing = createSinger(context, noise);
  let song = null; // what is being sung

  // Struck, plucked and blown -------------------------------------------------
  function strike({ tool, note, at, level, pan = 0, rate = 1, music: inMusic = false, out: own = null }) {
    if (note !== undefined && !mayPlay(note)) return;
    const list = tools[tool];
    const { note: tuned, buffer } = note === undefined ? list[0] : list.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a));
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: note === undefined || tuned === undefined ? rate : 2 ** ((note - tuned) / 12) });
    // High notes carry farther, so they are played more softly.
    const balance = note === undefined ? 1 : Math.min(1.25, 2 ** ((66 - note) / 36));
    const gain = new GainNode(context, { gain: level * balance * LOUD[tool][inMusic ? 0 : 1] });
    const out = own ?? (inMusic ? stage : mixer.effects);
    if (pan) source.connect(gain).connect(new StereoPannerNode(context, { pan })).connect(out);
    else source.connect(gain).connect(out);
    source.start(at);
    source.onended = () => gain.disconnect();
  }
  function blow({ hz, to, seconds, level, q, at, pan = 0 }) {
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: hz, Q: q });
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * AIR, at + seconds * 0.3);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    source.connect(filter).connect(gain).connect(new StereoPannerNode(context, { pan })).connect(mixer.effects);
    source.start(at, (at * 7.3) % 2.5);
    source.stop(at + seconds + 0.02);
    source.onended = () => gain.disconnect();
  }
  /** Bowed: it swells, leans back and overlaps the next chord. */
  function bow({ note, at, level, seconds, out = stage }) {
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 420, Q: -1 });
    filter.frequency.setTargetAtTime(700 + 900 * level, at, seconds * 0.22);
    filter.frequency.setTargetAtTime(420, at + seconds * 0.7, 1);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.setTargetAtTime(level * STRINGS, at, Math.min(1.1, seconds * 0.2));
    gain.gain.setTargetAtTime(level * STRINGS * 0.7, at + seconds * 0.55, 1.2);
    gain.gain.setTargetAtTime(0, at + seconds, 0.6);
    filter.connect(gain).connect(out);
    [[-8, -0.55], [7, 0.55], [1, 0]].forEach(([detune, pan], i) => {
      const source = new OscillatorNode(context, { type: 'sawtooth', frequency: frequency(note), detune });
      source.connect(new StereoPannerNode(context, { pan })).connect(filter);
      source.start(at);
      source.stop(at + seconds + 3.4);
      if (i === 0) source.onended = () => gain.disconnect();
    });
  }
  function play(one) {
    if (one.tool === 'hush') { song?.output.gain.setTargetAtTime(0, one.at, 0.25); song = null; return; }
    if (one.at < context.currentTime - LATE && one.tool !== 'song') return;
    const at = Math.max(one.at, context.currentTime);
    if (one.tool === 'song') {
      song = sing({ ...one, at });
      song.output.connect(stage);
      song.shown = null;
      // The ship in the ice: a thin ring of glass on each note.
      if (one.glassy) { let when = at; for (const [note, seconds] of one.song) { strike({ tool: 'chime', note: note + 12 === 74 ? note : note + 12, at: when + 0.04, level: 0.22 * one.level, music: true }); when += seconds; } }
      return;
    }
    if (one.tool === 'own') { sing({ song: [[one.note, one.seconds]], manner: 'own', at, level: one.level }).output.connect(stage); return; }
    if (one.tool === 'air') blow({ ...one, at });
    else if (one.tool === 'strings') bow({ ...one, at });
    else strike({ ...one, at });
  }

  // What never stops ----------------------------------------------------------------
  const loop = (buffer, type, hz, Q) => {
    const source = new AudioBufferSourceNode(context, { buffer, loop: true });
    const filter = new BiquadFilterNode(context, { type, frequency: hz, Q });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(filter).connect(gain).connect(mixer.effects);
    source.start();
    return { filter, gain };
  };
  const tone = (type, note, output) => {
    const source = new OscillatorNode(context, { type, frequency: frequency(note) });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(gain).connect(output);
    source.start();
    return { source, gain, note };
  };
  const around = {
    push: loop(noise, 'lowpass', 160, 0.5), air: loop(noise, 'bandpass', 1500, 0.9), leaves: loop(noise, 'bandpass', 3400, 1.4),
    wind: loop(noise, 'bandpass', 420, 0.9), whistle: loop(noise, 'bandpass', 900, 9), fire: loop(bufferOf(samples.loops.fire), 'lowpass', 1800, 0),
  };
  const wood = [tone('triangle', 33, mixer.effects), tone('triangle', 40.05, mixer.effects)];
  // Give: a warm chord that opens as it flows, over a deep swell. It follows the harmony.
  const warmth = new BiquadFilterNode(context, { type: 'lowpass', frequency: 300, Q: 0.4 });
  warmth.connect(mixer.effects);
  const gift = [['sine', 33], ['sawtooth', 45], ['sawtooth', 45.08], ['triangle', 52], ['triangle', 57], ['sine', 64], ['sine', 69]].map(([type, note]) => tone(type, note, warmth));
  // Light that flows into my ship from something awake.
  const filling = new GainNode(context, { gain: 0 });
  filling.connect(mixer.effects);
  const flows = [57, 64, 69, 76].map((note, i) => {
    const one = tone('sine', note, filling);
    const wave = new OscillatorNode(context, { frequency: 0.31 + 0.23 * i });
    wave.connect(new GainNode(context, { gain: 0.35 })).connect(one.gain.gain);
    one.gain.gain.value = 0.5;
    wave.start();
    return one;
  });
  let hushed = 0; // 1 while not even my own wood may be heard
  const more = surround ? createSurround() : null;
  /** Wind in open leaves, the light inside a beam, and the black hole: `surround` says how much of each. */
  function createSurround() {
    const glow = new GainNode(context, { gain: 0 });
    glow.connect(mixer.effects);
    const inside = [64, 69, 76, 81].map((note, i) => {
      const one = tone('sine', note, glow);
      one.gain.gain.value = [0.6, 0.6, 0.34, 0.2][i];
      const wave = new OscillatorNode(context, { frequency: 0.9 + 0.37 * i });
      wave.connect(new GainNode(context, { gain: 0.16 })).connect(one.gain.gain);
      wave.start();
      return one;
    });
    // Two low notes that are nearly the same: they beat against each other, faster the deeper I am.
    const deep = [28, 28].map((note) => tone('triangle', note, mixer.effects));
    return { glow, inside, deep, sail: loop(noise, 'bandpass', 700, 1.1), hole: loop(noise, 'lowpass', 70, 2) };
  }
  function follow(state, chord) {
    const { sail, flutter, beam, deep, wall: behind, still = 0 } = surround(state);
    hushed = still;
    glide(more.sail.gain.gain, 0.085 * sail * (0.82 + 0.18 * Math.sin(state.time * 1.7)) + 0.05 * flutter * (0.5 + 0.5 * Math.sin(state.time * 31)), 0.12);
    glide(more.sail.filter.frequency, 420 + 760 * sail + 160 * Math.sin(state.time * 0.6), 0.3);
    glide(more.glow.gain, 0.042 * beam, 0.35);
    if (chord.tones.length > 1) more.inside.forEach(({ source }, i) => glide(source.frequency, frequency(nearest(chord, [64, 69, 76, 81][i])), 0.4));
    glide(more.hole.gain.gain, 0.5 * deep ** 1.6, 0.6);
    glide(more.hole.filter.frequency, 48 + 60 * deep, 0.8);
    more.deep.forEach(({ source, gain }, i) => { glide(gain.gain, 0.1 * deep ** 1.4, 0.6); glide(source.detune, i ? 12 + 90 * deep : 0, 0.8); });
    glide(wall.frequency, OPEN(context) * (420 / OPEN(context)) ** behind, 0.5);
  }
  const last = new Map();
  function glide(param, value, seconds = 0.12) {
    if (Math.abs((last.get(param) ?? Infinity) - value) < 1e-4 * Math.max(1, Math.abs(value))) return;
    last.set(param, value);
    param.setTargetAtTime(value, context.currentTime, seconds);
  }
  /** The note of a chord nearest to this one. Never a D. */
  const nearest = (chord, note) => { for (let away = 0; away < 12; away++) for (const n of [note + away, note - away]) if (chord.tones.includes(((n % 12) + 12) % 12) && mayPlay(n, true)) return n; return note; };
  let tuned = null;
  /** The gift and the inflowing light take their notes from the chord that sounds. */
  function tune(chord) {
    if (chord === tuned || chord.tones.length < 2) return;
    tuned = chord;
    const near = (note) => nearest(chord, note);
    const root = chord.pedal[0] % 12 === 2 ? 45 : chord.pedal[0] + 12; // never a D
    const notes = [root - 12, root, root + 0.08, near(root + 7), near(root + 12), near(root + 19), near(root + 24)];
    gift.forEach(({ source }, i) => glide(source.frequency, frequency(notes[i]), 0.18));
    flows.forEach(({ source }, i) => glide(source.frequency, frequency(near([57, 64, 69, 76][i])), 0.4));
  }

  // The Memories page: the game is silent, and whoever I point at brings back a little of its music.
  let recalled = null; // where the last one sounds, to fade out when another comes
  function recall(who) {
    const now = context.currentTime;
    if (recalled) { const { out } = recalled; out.gain.setTargetAtTime(0, now, 0.22); setTimeout(() => out.disconnect(), 2500); recalled = null; }
    for (const { gain } of [...Object.values(around), ...wood, ...gift, ...(more ? [...more.deep, more.sail, more.hole] : [])]) glide(gain.gain, 0, 0.1);
    glide(filling.gain, 0);
    if (more) { glide(more.glow.gain, 0); glide(wall.frequency, OPEN(context), 0.1); }
    if (!who) { music.follow({ chord: SILENCE, levels: NOTHING }, 0.6); return; }
    const out = new GainNode(context, { gain: 0.85 });
    out.connect(mixer.music);
    recalled = { out };
    music.follow({ chord: who.chord, levels: { ...NOTHING, pedal: 0.2, organ: 0.12, choir: 0.16, glass: 0.16, vowel: 0.2, open: 0.2 } }, 0.8);
    for (const one of who.notes) { if (one.tool === 'strings') bow({ ...one, at: now + 0.12 + one.at, out }); else strike({ ...one, at: now + 0.12 + one.at, music: true, out }); }
    if (who.song) sing({ ...who.song, manner: 'alive', at: now + 0.5, level: 0.5 }).output.connect(out);
  }

  return {
    recall,
    get mood() { return conductor.mood; },
    /** @param ready can this be given light now? */
    update({ state, happened, ready }) {
      const now = conductor.step(context.currentTime, { state, happened, ready });
      music.follow({ chord: now.chord, levels: now.pads }, 0.8);
      now.play.forEach(play);
      if (song) glide(song.output.gain, now.voice.level, 0.4);

      if (more) follow(state, now.chord);
      const { ship, weather } = state;
      const light = clamp(state.light / capacityOf(state));
      const speed = clamp((ship.speed ?? 0) / 130);
      const awake = state.phase === 'dormant' ? 0 : 1;
      const burst = clamp(ship.burst * 3);
      const turn = clamp(Math.hypot(ship.yawRate, ship.pitchRate) / 1.4);
      const fade = (state.echo ? 0.25 : 1) * (1 - hushed); // the past has the stage
      glide(around.push.gain.gain, awake * fade * (0.1 * ship.thrust + 0.2 * burst));
      glide(around.push.filter.frequency, 110 + 240 * speed + 320 * burst);
      glide(around.air.gain.gain, awake * fade * (0.03 * speed ** 1.4 + 0.03 * ship.brake * Math.min(1, 3 * speed)));
      glide(around.air.filter.frequency, 900 + 1100 * speed);
      glide(around.leaves.gain.gain, awake * fade * (0.5 + 0.5 * Math.sin(state.time * 23) * Math.sin(state.time * 14.2)) * (0.018 * turn * (0.3 + speed) + 0.05 * ship.brake * Math.min(1, 3 * speed)), 0.03);
      wood.forEach(({ source, gain }, i) => {
        glide(source.detune, 100 * (7 * speed + 5 * burst) + 6 * i, 0.3);
        glide(gain.gain, awake * fade * (0.02 + 0.05 * ship.thrust * (0.4 + 0.6 * speed)) * [1, 0.5][i] * (0.4 + 0.6 * light), 0.2);
      });
      const gust = 0.5 + 0.5 * Math.sin(state.time * 0.7) * Math.sin(state.time * 0.43 + 1);
      const chased = state.race?.run != null ? smooth(190, 20, state.race.s - state.race.front) : 0; // the storm roars behind me, and louder the nearer it is
      glide(around.wind.gain.gain, (0.2 * weather.storm * (0.55 + 0.45 * gust) + 0.34 * chased) * fade, 0.25);
      glide(around.wind.filter.frequency, (280 + 420 * gust) * (1 - 0.6 * chased), 0.4);
      glide(around.whistle.gain.gain, 0.1 * weather.storm * gust ** 2 * fade, 0.3);
      glide(around.whistle.filter.frequency, 640 + 520 * gust, 0.5);
      glide(around.fire.gain.gain, state.phase === 'dark' || state.phase === 'end' ? 0 : state.phase === 'blaze' ? 0.8 * smooth(T.star.blaze, T.star.song - 1, state.since) + 0.12 : 0.26 * weather.heat, state.phase === 'dark' ? 1.2 : 0.4);
      glide(around.fire.filter.frequency, state.phase === 'blaze' ? 2600 : 900 + 900 * weather.heat, 0.5);

      // The gift. It rises as the sleeper fills, so the last of it feels like an arrival, and a
      // ship with little left gives with a thinner voice.
      tune(now.chord);
      const { flow, share } = now;
      const weight = state.give.target === 'star' ? 1.35 : state.give.target || state.give.bud ? 1 : 0.45;
      const level = flow * weight * (0.65 + 0.35 * light) * (1 - hushed);
      [0.3, 0.04, 0.04, 0.09, 0.07 * share + 0.03, 0.075 * share ** 1.5, 0.05 * share ** 3].forEach((part, i) => glide(gift[i].gain.gain, level * part, flow ? 0.1 : 0.22));
      glide(warmth.frequency, 240 + 760 * flow + 1500 * share * flow, 0.12);
      gift.forEach(({ source }, i) => glide(source.detune, i > 3 ? 5 * Math.sin(state.time * (3 + i)) * flow : 0, 0.05));

      const room = 1 - light;
      glide(filling.gain, state.phase === 'fly' && state.shine > 0 && room > 0.005 && !state.echo ? 0.045 * Math.min(1, state.shine / 20) * (0.5 + 0.5 * smooth(0, 0.3, room)) : 0, 0.4);
      flows.forEach(({ source }) => glide(source.detune, 30 * light, 0.3));
    },
  };
}

export function createSound(settings, chapter = undefined) {
  let samples = null;
  let context = null;
  let mixer = null;
  let player = null;
  let held = false; // the game is paused
  let ending = false; // the chapter is over
  let sleeping = 0;

  return {
    get running() { return context?.state === 'running'; },
    get mood() { return player?.mood ?? null; },
    /** Works out the instruments. Call it while loading, so the first key press doesn't have to wait. */
    prepare() { samples ??= makeSamples(); },
    /** Only works inside a click or a key press. */
    start() {
      if (held) return;
      try {
        if (!context) {
          this.prepare();
          context = new AudioContext({ latencyHint: 'interactive' });
          mixer = createMixer(context);
          mixer.setVolumes(settings.all(), 1.5);
          player = createPlayer(context, mixer, samples, chapter);
          samples = null; // the instruments have their own copies
        }
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch (error) {
        console.error('Sound is not available.', error);
      }
    },
    /** Fades out and stops, or comes back. */
    pause(on) {
      held = on;
      if (!context) return;
      clearTimeout(sleeping);
      if (on) {
        mixer.setVolumes({ ...settings.all(), muted: true }, 0.09);
        sleeping = setTimeout(() => context.suspend().catch(() => {}), document.hidden ? 0 : 450);
      } else {
        context.resume().catch(() => {});
        mixer.setVolumes({ ...settings.all(), ...(ending && { muted: true }) }, 0.25);
      }
    },
    /**
     * While the game is paused: a trace of somebody's music (recallOf in two/band.js) and nothing else, or silence with null.
     * The game's own sound comes back with `pause(false)`.
     */
    recall(who) {
      if (!context || !held) return;
      clearTimeout(sleeping);
      player.recall(who);
      if (!who) { this.pause(true); return; }
      context.resume().catch(() => {});
      mixer.setVolumes(settings.all(), 0.12);
    },
    /** Everything goes quiet for good, in about so many seconds. */
    fadeOut(seconds) { ending = true; mixer?.setVolumes({ ...settings.all(), muted: true }, seconds / 2.5); },
    setVolumes() { if (!held && !ending) mixer?.setVolumes(settings.all()); },
    update(frame) { if (context?.state === 'running' && !held) player.update(frame); },
  };
}
