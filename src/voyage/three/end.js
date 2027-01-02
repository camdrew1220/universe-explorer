// The end of the game. Pure. Everything about its time is here, so that pictures, music and signs agree.
//
// `state.end.part`: 'far' the gleam stands still in the middle of the ring; 'sinks' into me; 'free' I may fly as long
// as I like; 'asks' I rest in the middle and the sign for Space is there; 'gives' I have begun. Then the phases 'after'
// (the star has lit; nobody steers) and 'seed' (a new one wakes) of the game itself.
//
// `end.held` is how far I have given myself: it only goes on while I hold the key, and never goes back, except in the
// dark after the eighth note. Whoever lets go there is back just before that note.

import { distance } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, smooth, toward } from '../rules/math.js';
import { HUM } from '../story.js';
import { SILENT } from './map.js';

const L = T.last;
/** The eight notes: `{ note, at, seconds }` on the clock of `held`. */
export const NOTES = Object.freeze((() => {
  let beats = 0;
  return HUM.map(([note, long], i) => {
    const at = L.first + beats * L.beat;
    beats += long;
    return Object.freeze({ note, at, seconds: (i === HUM.length - 1 ? L.whole : L.first + beats * L.beat) - at });
  });
})());
/** The one that was always missing. */
export const MISSING = 74;
/** When the star lights, on the clock of `held`. */
export const LIGHTS = L.whole + L.hush;

export const freshEnd = () => ({
  part: 'far', seconds: 0, // in this part
  sunk: false, asked: false, // for good: the gleam is in me; the last line has been shown
  held: 0, on: false, flow: 0, // `flow`: 0 to 1, how much is flowing now, eased
  sung: 0, // notes so far
  let: 0, // seconds since I let go
  was: false, // the key was down
  here: 0, // 0 to 1: how far I am in my place, seen from outside
  lit: 0, // seconds since my star lit, or 0
  answers: -99, // the last note, on the clock of `held`
});

/** What changes while I give myself away, each 0 to 1, from the clock of `held`. */
export const givenAt = (held) => ({
  light: smooth(0, 30, held), // goes out to the seeds
  leaves: smooth(14, 50, held), // open, and drift away
  roots: smooth(22, 66, held), // my body spreads, and roots itself in light
  glow: smooth(4, 62, held) * (1 - smooth(L.whole - 0.6, L.whole + 1.3, held)),
  dark: smooth(L.whole - 0.8, L.whole + 1.2, held), // the silence
});
/** How strongly the lantern of the last note answers just now: `[friend's number, 0 to 1]`. */
export const answerAt = ({ held }) => {
  const i = NOTES.findLastIndex(({ at }) => at <= held);
  if (i < 0 || held > L.whole) return [-1, 0];
  const t = held - NOTES[i].at;
  return [i, smooth(0, 0.7, t) * (1 - 0.75 * smooth(1.2, NOTES[i].seconds, t))];
};
export const isHush = ({ held }) => held >= L.whole && held < LIGHTS;

/** One step while the game is in 'fly' and the cradle is done. @param taps tap instead of hold @returns does the end have the ship? */
export function tendEnd(state, dt, input, { taps, emit, line }) {
  const { end, ship } = state;
  const far = distance(ship.position, SILENT.center);
  const pressed = input.give && !end.was;
  end.was = input.give;
  end.seconds += dt;
  const to = (part) => { end.part = part; end.seconds = 0; };
  if (end.part === 'far') { if (far < L.sinks) { to('sinks'); emit('sinks'); } return false; }
  if (end.part === 'sinks') {
    if (end.seconds > L.sinking) { to('free'); end.sunk = true; end.rest = 0; emit('save'); }
    return false;
  }
  if (end.part === 'free') {
    const rests = far < L.place && ship.speed < L.slow && !input.thrust;
    end.rest = rests ? (end.rest ?? 0) + dt : 0;
    end.here += (0 - end.here) * toward(dt, 1);
    end.flow += (0 - end.flow) * toward(dt, L.eases);
    if (end.rest > L.rests) { to('asks'); if (!end.asked) { end.asked = true; end.first = true; line('yield'); } else end.first = false; }
    return false;
  }
  // I rest in the middle. Until I begin, and whenever I have let go for a moment, I may still leave.
  const settled = end.part === 'asks';
  const ready = settled && (!end.first || end.seconds > L.line * 0.35);
  if (taps) { if (pressed && (ready || !settled)) end.on = !end.on; } else end.on = input.give && (ready || !settled);
  if (settled && end.on) { to('gives'); emit('begins', { again: end.held > 0 }); }
  end.let = end.on ? 0 : end.let + dt;
  if (!end.on && input.thrust && (settled || end.let > L.leaves) && end.held < L.whole) { to('free'); end.rest = 0; emit('leaves'); return false; }
  if (end.part !== 'gives') { end.here += (0 - end.here) * toward(dt, 1); return true; }

  end.here += (1 - end.here) * toward(dt, 0.55);
  end.flow += ((end.on ? 1 : 0) - end.flow) * toward(dt, L.eases);
  const before = end.held;
  if (end.on) end.held += dt;
  else if (end.waits !== true && end.held > 0 && end.held < L.whole) { end.waits = true; emit('waits'); }
  if (end.on && end.waits) { end.waits = false; emit('goesOn'); }
  NOTES.forEach(({ at, note, seconds }, i) => { if (before < at && end.held >= at) { end.sung = i + 1; emit('note', { i, note, seconds }); } });
  if (before < L.whole && end.held >= L.whole) { emit('hush'); if (taps) end.on = false; end.chosen = !taps; }
  if (taps && before >= L.whole && pressed && end.on) end.chosen = true;
  if (isHush(end) && !end.on && (end.chosen || !taps)) { // let go in the dark: back, warm and safe
    end.held = L.before; end.sung = 7; end.chosen = false; end.waits = true;
    emit('returns');
  }
  if (end.held >= LIGHTS) { end.held = LIGHTS; return 'lights'; }
  return true;
}

/** What is seen after the star has lit, each 0 to 1, from the seconds since then. */
export const afterAt = (t) => ({
  star: smooth(0, 3.2, t), // how far it has grown
  flash: smooth(0, 0.5, t) * (1 - smooth(0.6, 5, t)),
  seeds: clamp((t - L.opens[0]) / (L.opens[1] - L.opens[0])),
  morning: smooth(L.morning[0] + 1, L.morning[1] - 3, t),
  back: clamp((t - L.back[0]) / (L.back[1] - L.back[0])),
  closed: Math.max(smooth(L.far, L.far + L.fades, t), // to black at the end, and for a blink between two views
    ...[L.morning[0], L.back[0]].map((at) => smooth(0, 1, 1 - Math.min(1, Math.abs(t - at) / 1.1)))),
  view: t < L.morning[0] ? 'star' : t < L.back[0] ? 'world' : 'back',
});
export const AFTER = L.far + L.fades + L.dark;
/** When seed number `i` of `count` opens: first one, then a few, then hundreds. */
export const opensAt = (i, count) => {
  const k = i / count;
  const first = [0, 3.4, 5.2, 6.4, 8, 9, 9.7][i];
  return L.opens[0] + (first ?? 10 + (L.opens[1] - L.opens[0] - 12) * Math.sqrt(k));
};
