// Leads the music and sounds of Voyage: reads the state and the events of each frame and says
// which chord sounds, how loud every part is, and what to play when. No Web Audio in here, so
// Node can listen to the whole chapter (tests/voyage/sound.test.js).

import { distance, length, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { HUM, HUM_BEAT_SECONDS } from '../story.js';
import { THINGS } from '../rules/map.js';
import { capacityOf } from '../rules/growth.js';
import { clamp, createRandom, smooth } from '../rules/math.js';
import { ANSWERS, CUES } from './answers.js';
import {
  CYCLE, END_FROM, END_SONG, HARMONY, SINGS, STEPS, blazeMoment, dormantMoment, endMoment, growMoment, levelsOf, lostMoment, memoryMoment, moodOf, playBeat, stepAt,
} from './score.js';

/**
 * What is particular to Chapter 1. two/music.js has the same for Chapter 2, which also has `color`, to lean a moment to
 * what happens in a place, and `createBand` for more players, asked once a beat (two/band.js). three/music.js also has
 * `momentOf`, for moods that only Chapter 3 has, and who answers each note of its ending.
 */
const FIRST = Object.freeze({
  things: THINGS, hums: THINGS.filter(({ kind }) => kind === 'lost'), moodOf, memoryOf: memoryMoment, sings: SINGS, manners: Object.freeze({}),
});
const AHEAD = 0.16; // seconds of notice for everything that keeps time
const HUM_REST = 7; // seconds of silence where the last note should be
const BESIDE_LOST = 300; // meters from a lost ship that still sleeps, where the music makes room for its song
const HUM_AGAIN = 45; // once its story is told, a lost ship hums only now and then
const SETTLE = 2; // a place must last this long before the music follows
const SETTLE_REST = 0.8; // and a rest, or its end, this long
const RESTED = 3; // leaving after a shorter rest is not worth a sound
const SONG = Object.freeze(HUM.map(([note, beats]) => Object.freeze([note, beats * HUM_BEAT_SECONDS])));
export const SONG_SECONDS = SONG.reduce((sum, [, seconds]) => sum + seconds, 0);

const MISSING = 74; // D5: see “The song” in VOYAGE.md
const HEARTBEAT = 1.2; // seconds between two beats of mine
const GLOW = 2.4; // how quickly what sleeps glows and fades; see BEATS in view/things.js
/** Each place stirs by itself now and then: [fewest seconds, most, what]. */
const STIRS = {
  husk: [3, 6, (random) => ({ tool: 'creak', level: 0.1 + 0.14 * random(), rate: 0.55 + 0.3 * random() })],
  ring: [2, 5, (random) => ({ tool: 'crack', level: 0.04 + 0.08 * random(), rate: 2 + 1.4 * random() })],
  storm: [4, 9, (random, { weather }) => ({ tool: 'thunder', level: (0.08 + 0.14 * random()) * (0.5 + 0.5 * weather.storm), rate: 0.5 + 0.25 * random() })],
  shore: [4, 9, (random) => ({ tool: 'creak', level: 0.05 + 0.08 * random(), rate: 0.4 + 0.2 * random() })],
  nursery: [5, 10, (random) => ({ tool: 'bowl', level: 0.05 + 0.05 * random(), rate: [0.75, 1.125, 1.5][Math.floor(3 * random())] })],
  slow: [6, 12, (random) => ({ tool: 'bowl', level: 0.08 + 0.06 * random(), rate: [0.375, 0.5][Math.floor(2 * random())] })],
  stay: [5, 11, (random) => ({ tool: 'creak', level: 0.06 + 0.1 * random(), rate: 0.3 + 0.15 * random() })],
  crossing: [5, 12, (random) => ({ tool: 'bowl', level: 0.05 + 0.06 * random(), rate: [0.375, 0.5, 0.5625][Math.floor(3 * random())] })],
  first: [4, 10, (random) => ({ tool: 'crack', level: 0.03 + 0.06 * random(), rate: 0.9 + 0.9 * random() })],
  silent: [7, 15, (random) => ({ tool: 'bowl', level: 0.04 + 0.05 * random(), rate: [0.5, 0.75][Math.floor(2 * random())] })],
  moon: [6, 13, (random) => ({ tool: 'bowl', level: 0.05 + 0.05 * random(), rate: [0.5, 0.75, 1.125][Math.floor(3 * random())] })],
};

/** Where something is heard, from -1 (left) to 1 (right). */
export function panOf(ship, position) {
  const to = sub(position, ship.position);
  const far = Math.hypot(length(to), 12);
  return clamp(((to.x * Math.cos(ship.yaw) - to.z * Math.sin(ship.yaw)) / far) * 0.75, -1, 1);
}

export function createConductor({ seed = 11, chapter = FIRST } = {}) {
  const BY_ID = new Map(chapter.things.map((thing) => [thing.id, thing]));
  const LOST = chapter.hums;
  const random = createRandom(seed);
  const band = chapter.createBand?.() ?? null;
  let mood = null;
  let next = { mood: null, since: 0 };
  let origin = null; // when the slow song began, on a whole second
  let beat = null; // the next beat to be written
  let fresh = null; // { part, until }
  let quietUntil = -1; // no D before then: a lost ship is singing, or has just stopped
  let voice = null; // { id, from, until, near } who sings now
  let nextHum = 0;
  let blazeSung = false;
  let endSung = false;
  let dark = 0; // seconds since the star went out
  let restedFor = 0;
  let hearts = 0; // how many times the sleepers' heartbeat has come
  let ownBeat = 0;
  let stirAt = 3; // the next small sound of the place itself
  const runs = { mote: { count: 0, at: -9 }, called: { count: 0, at: -9 } };

  function sing(play, now, id, manner, song = SONG, level = 1) {
    const from = now + AHEAD;
    const until = from + song.reduce((sum, [, seconds]) => sum + seconds, 0);
    voice = { id, manner, from, until };
    quietUntil = until + HUM_REST;
    nextHum = quietUntil;
    play.push({ tool: 'song', at: from, song, manner, low: id === 'storm-lost' || id === 'star', glassy: id === 'ring-lost', like: chapter.manners[id], level });
  }

  return {
    get mood() { return mood; },
    /** Is the song heard now, or may it still be in the ear? */
    singing: (now) => now < quietUntil,
    /**
     * @param now seconds, on the clock of whoever plays; it must never run backward
     * @returns {{ chord, pads, play: object[], voice: { level, pan } }} `at` in `play` is on the same clock
     */
    step(now, { state, happened, ready = () => false }) {
      const play = [];
      const { ship } = state;
      const light = clamp(state.light / capacityOf(state));

      // Lost ships ----------------------------------------------------------------
      let near = null;
      if (state.phase === 'fly' && !state.echo) {
        for (const { id, kind, position } of LOST) { const far = distance(position, ship.position); if (far < T.heartbeat[kind] && (!near || far < near.far)) near = { id, position, far }; }
      }
      origin ??= Math.ceil(now);
      const hush = () => { if (voice) play.push({ tool: 'hush', at: now }); voice = null; };
      for (const { type, phase, part } of happened) {
        if (type === 'echo' || type === 'dormant' || type === 'replay') hush();
        if (type === 'phase' && phase === 'leaving') { hush(); beat = now; dark = now - END_FROM + 3; endSung = false; } // I sing as I sail away
        if (type === 'phase' && phase === 'blaze') { hush(); blazeSung = false; }
        if (type === 'phase' && phase === 'dark') { hush(); dark = beat = now; endSung = false; } // the end keeps its own time
        if (type === 'echoed') nextHum = Math.max(nextHum, now + HUM_REST);
        if (type === 'grow') fresh = { part, until: now + 45 };
        if (type === 'grown' || type === 'echoed' || type === 'moved') origin = Math.ceil(Math.max(now, quietUntil));
      }

      // What sounds now -------------------------------------------------------------
      const singing = now < quietUntil;
      const beside = near !== null && near.far < BESIDE_LOST && !state.things[near.id].awake;
      const wanted = chapter.moodOf(state, { singing: singing && state.phase === 'fly', beside });
      if (wanted !== next.mood) next = { mood: wanted, since: now };
      const drifts = mood in HARMONY && wanted in HARMONY && mood !== 'husk'; // anything else happens at once
      if (mood === null || !drifts || now - next.since >= (wanted === 'rest' || mood === 'rest' ? SETTLE_REST : SETTLE)) {
        if (mood === 'lost' && wanted !== 'lost') origin = Math.ceil(now);
        mood = wanted;
      }

      const quiet = state.rest.at ? smooth(T.rest.quietAfter, T.rest.quietAfter + T.rest.quietOver, state.rest.seconds) : 0;
      const target = state.give.on ? state.give.target : null;
      const flow = state.give.on ? state.give.flow : 0;
      const share = target ? clamp(state.things[target].given / T.things[BY_ID.get(target).kind].needs) : state.give.bud ? clamp(state.buds[state.give.bud] / T.growth.cost) : 0;
      const place = chapter.things.filter((entry) => entry.place === state.place && !entry.hidden && entry.kind !== 'lost' && entry.kind !== 'star');
      const woken = place.length ? place.filter(({ id }) => state.things[id].awake).length / place.length : 0;
      const { grown } = state;
      /** The music at any time: also a little ahead, for the players. */
      const plain = (time) => {
        const later = time - now;
        const own = chapter.momentOf?.(mood, { state, later });
        if (own) return own;
        if (mood === 'memory') return chapter.memoryOf(state.echo.id, state.echo.seconds + later);
        if (mood === 'blaze') return blazeMoment(state.since + later);
        if (mood === 'end') return endMoment(time - dark);
        if (mood === 'grow') return growMoment(state.growing.seconds + later, state.growing.length);
        if (mood === 'dormant') return dormantMoment(state.since + later);
        if (mood === 'lost') return lostMoment(light);
        const slow = stepAt(Math.max(0, time - origin));
        return { chord: HARMONY[mood][slow.step], ...slow, ...levelsOf({ mood, grown, light, flow, share, woken, quiet, storm: state.weather.storm, fresh: fresh && now < fresh.until ? fresh.part : null }) };
      };
      const at = chapter.color ? (time) => chapter.color(plain(time), { state, mood }) : plain;
      const moment = at(now);

      // The players write one beat at a time, a little ahead ---------------------------
      if (beat === null || beat < now - 1) beat = Math.ceil(now - 1e-6);
      while (beat < now + AHEAD) {
        const then = at(beat + 1e-4);
        const start = mood in HARMONY && beat >= origin ? beatOfStep(beat, origin) : mood === 'end' && then.step >= 0 ? { step: then.step, into: Math.floor(then.into + 0.01), long: [...END_SONG.map(([, seconds]) => seconds), 9][then.step] } : { step: null, into: 1 };
        for (const { at: after, ...one } of playBeat({ beat: Math.round(beat), ...start, chord: then.chord, players: then.players, grown, random })) {
          if (mood === 'end' && at(beat + after).step !== then.step) continue; // two notes of my song change between beats: nobody plays on in the old chord
          play.push({ ...one, at: beat + after, music: true });
        }
        // More players, for as long as nobody has to be heard alone. A `D` never comes from them.
        const seconds = mood === 'memory' ? state.echo.seconds + beat - now : mood === 'end' ? beat - dark : 0;
        for (const { at: after, ...one } of band?.({ beat: Math.round(beat), ...start, chord: then.chord, mood, state, seconds, light, humming: Boolean(voice), panOf: (position) => panOf(ship, position) }) ?? []) {
          if (mood === 'end' && at(beat + after).step !== then.step) continue;
          play.push({ ...one, at: beat + after, music: true });
        }
        beat += 1;
      }

      // The song ------------------------------------------------------------------------
      for (const { type, cue, id } of happened) if (type === 'cue' && chapter.sings[id] === cue) sing(play, now, id, 'alive', SONG, 0.9);
      // A ship that only says who it is: the first notes, in its own voice.
      for (const { type, hums } of happened) if (type === 'cue' && hums) play.push({ tool: 'song', at: now + AHEAD, song: SONG.slice(0, 4), manner: 'alive', low: hums === 'turned', glassy: hums === 'held', like: hums, level: 0.6 });
      // One note of it, from the place of whoever hums it (two/song.js).
      for (const { type, i, id } of happened) if (type === 'sings' || type === 'answers') {
        const { note, seconds } = chapter.notes[i];
        const { who, position } = BY_ID.get(id);
        play.push({ tool: 'song', at: now + 0.02, song: [[note, seconds + 0.2]], manner: 'alive', low: who === 'turned', glassy: who === 'held', like: who === 'blue' || who === 'green' ? 'twins' : who, level: type === 'answers' ? 0.85 : 0.7, pan: panOf(ship, position) });
        quietUntil = Math.max(quietUntil, now + seconds + HUM_REST);
        nextHum = Math.max(nextHum, quietUntil);
      }
      // The end of Chapter 3. I sing each note, and far off along the Crossing a lantern answers in the voice of whoever taught it to me.
      for (const { type, i, note, seconds } of happened) {
        if (type === 'note') {
          const who = chapter.answerers[i];
          play.push({ tool: 'song', at: now + 0.02, song: [[note, seconds + 0.4]], manner: 'mine', level: 0.95 });
          play.push({ tool: 'song', at: now + 0.9, song: [[note, seconds - 0.4]], manner: 'alive', low: who === 'turned', glassy: who === 'held', like: who, level: 0.6, pan: panOf(ship, chapter.lanternOf(state, who)) });
        }
        // The note that was always missing. It is heard here for the first time; nothing may sound with it.
        if (type === 'lights') play.push({ tool: 'song', at: now, song: [[MISSING, T.last.alone + 21]], manner: 'lit', level: 1 });
        // Then the young ones sing all of it together, and my star answers with the end of it as the morning comes.
        if (type === 'chorus') play.push({ tool: 'song', at: now, song: HUM.map(([one, beats]) => [one, beats * T.last.chorusBeat]), manner: 'alive', like: 'choir', level: 0.85 });
        if (type === 'morning') play.push({ tool: 'song', at: now, song: [[MISSING, 19]], manner: 'lit', level: 0.8 });
        if (type === 'hum') play.push({ tool: 'song', at: now + 0.9, song: [[note, 5]], manner: 'mine', level: 1 }); // the first note, by someone new
      }
      if (state.phase === 'blaze' && !blazeSung && state.since >= T.star.song - AHEAD) { blazeSung = true; sing(play, now, 'star', 'star', SONG, 1); }
      if (mood === 'end' && !endSung && now - dark >= END_FROM - AHEAD) { endSung = true; sing(play, now, 'mine', 'mine', END_SONG, 0.75); }
      if (state.phase === 'fly' && near && !state.growing && now >= nextHum && !voice && mood === 'lost' && now - next.since > 2.5) {
        sing(play, now, near.id, 'far');
      } else if (near && state.things[near.id].awake && !state.growing && !voice && !state.rest.at && now >= nextHum + HUM_AGAIN) {
        nextHum = now;
        quietUntil = now + 4; // the music makes room first
      }
      if (voice && now > voice.until + 0.5) voice = null;
      let heard = { level: 1, pan: 0 };
      if (voice?.manner === 'far') {
        const { position } = BY_ID.get(voice.id);
        const far = distance(position, ship.position);
        heard = { level: 0.1 + 0.9 * (1 - smooth(70, T.heartbeat.lost * 1.2, far)), pan: panOf(ship, position) };
      }

      // Heartbeats: that of whatever sleeps nearby, together with its glow, and mine as my light runs low.
      const beats = Math.floor(state.time / HEARTBEAT);
      if (state.phase === 'fly' && !state.echo) {
        let closest = null;
        for (const { id, kind, position } of chapter.things) {
          if (!ready(id) || state.things[id].awake || kind === 'ring') continue;
          const reach = kind === 'star' ? T.things.star.range : T.things[kind].range * 1.6;
          const nearness = 1 - distance(position, ship.position) / reach;
          if (nearness > 0 && (!closest || nearness > closest.nearness)) closest = { nearness, position };
        }
        if (closest) {
          const count = Math.floor((state.time * GLOW + closest.position.x - Math.PI / 2) / (2 * Math.PI)); // it glows brightest then
          if (count !== hearts && !state.give.on) {
            const level = 0.1 + 0.22 * smooth(0, 0.6, closest.nearness);
            for (const [after, part] of [[0, 1], [0.24, 0.55]]) play.push({ tool: 'heart', at: now + 0.01 + after, level: level * part, rate: 1.3, pan: panOf(ship, closest.position) });
          }
          hearts = count;
        }
        const low = 1 - smooth(0.05, T.light.low, light);
        if (beats !== ownBeat && low > 0.05) for (const [after, part] of [[0, 1], [0.22, 0.6]]) play.push({ tool: 'heart', at: now + 0.01 + after, level: 0.75 * low * part });
      }
      ownBeat = beats;
      if (now > stirAt) {
        const [least, most, sound] = STIRS[state.phase === 'husk' ? 'husk' : state.inPlace] ?? [3, 3, null];
        stirAt = now + least + (most - least) * random();
        if (sound && !state.echo && state.end?.part !== 'gives' && ['husk', 'fly'].includes(state.phase)) play.push({ ...sound(random, state), at: now + 0.01, pan: 1.6 * random() - 0.8 });
      }

      // Answers ------------------------------------------------------------------------------
      const { tones } = moment.chord;
      const free = tones.length ? tones : [9, 4, 1];
      for (const { type, ...details } of happened) {
        if (type === 'leave' && restedFor < RESTED) continue;
        const run = runs[type];
        if (run) { run.count = now - run.at < 2.2 ? run.count + 1 : 0; run.at = now; details.run = run.count; }
        const list = type === 'cue' ? CUES[details.cue]?.(details, { tones: free }) : ANSWERS[type]?.(details, { tones: free });
        if (!list) continue;
        const position = details.position ?? (details.id && type !== 'echo' && type !== 'cue' ? BY_ID.get(details.id)?.position : null);
        const pan = position ? panOf(ship, position) : 0;
        // Things far away answer more quietly.
        const far = type === 'called' && position ? 1 - 0.6 * smooth(200, 1500, distance(position, ship.position)) : 1;
        for (const one of list) play.push({ pan, ...one, at: now + 0.01 + (one.at ?? 0), level: one.level * far });
      }
      restedFor = state.rest.at ? state.rest.seconds : 0;
      return { ...moment, play, voice: heard, flow, share };
    },
  };
}

/** Where a beat falls in the slow song, in whole beats. */
function beatOfStep(beat, origin) {
  let into = Math.round(beat - origin) % CYCLE;
  let step = 0;
  while (into >= STEPS[step]) { into -= STEPS[step]; step += 1; }
  return { step, into, long: STEPS[step] };
}
