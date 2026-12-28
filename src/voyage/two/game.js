// The rules of Chapter 2: sailing, stars that tug, slow time, the two lights to fly with, and when
// each ship remembers. No Three.js, sound or page here. Everything it shares with Chapter 1 is in
// rules/core.js; `createGame` returns the same as the one in rules/game.js, and takes the same input.

import { addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { createCore, inSteps, KEEP } from '../rules/core.js';
import { between, ECHOES, trackAt } from '../rules/echoes.js';
import { fly } from '../rules/flight.js';
import { canStrengthen } from '../rules/growth.js';
import { PARTS } from '../rules/map.js';
import { clamp, facing, nearestOn, pitchOf, smooth, toward, turnTo, yawOf } from '../rules/math.js';
import { at, CENTER, CENTERS, CROWN, FACES, FIRST, GATES, GROWS, MOTES, OPEN, PILLARS, PLACES, REACH, SLOW, SOLID, STARTS, STAY, THINGS, twinAt, TWINS, turned } from './map.js';
import { freshSail, freshSwing, pull, sail, starsOf } from './sail.js';
import { beforeOf, isTold, pouredAt, TALES } from './tales.js';
import { goalOf, leadOn, lightsAt, nextStep } from './path.js';
import { anchorOf, carried, CHAIN, drift, feelBeams, isNext, isRiding, partnerOf } from './beams.js';
import { catchUp, caughtOf, crossRings, drinks, feelMurk, follow, freshClimb, freshPlay, holdsMe, isPrepared, keepTime, leap, nearestOf, PLAYED, ROOTS, SEEDS, tallyOf } from './play.js';
import { answer, isMyTurn, isSinging, ORDER, PHRASES, singOn } from './song.js';

const MINE = [...KEEP, 'gone', 'sawGone', 'turned', 'arrived', ...PLAYED];
/** The ship of whoever has not played Chapter 1. */
const WELL_GROWN = Object.freeze({ roots: 2, leaves: 2, shield: 2, blossoms: 2 });
const OLD_LESSONS = ['fly', 'steer', 'give', 'slow', 'wake', 'flowers', 'burst', 'pulse', 'seek', 'gift'];

/** How large I was when a scene took place, for whoever plays it again. */
export const sizeIn = (id) => ({ 'stay-ship': T.grownSize.open[3], 'center-heart': T.grownSize.whole })[id] ?? T.grownSize.open[1];

/** Puts my own ship where a tale has it, looking at the one it is with. */
export function placeMine(ship, id, now) {
  const { mine, seconds } = TALES[id];
  if (!mine || now < mine.from || now >= seconds) return;
  const position = at(id);
  const { x, y, z } = TALES[id].arc ? turned(between(mine.moments, now)) : between(mine.moments, now);
  ship.position = { x: position.x + x, y: position.y + y, z: position.z + z };
  const to = sub(position, ship.position);
  Object.assign(ship, { velocity: vec(), yaw: yawOf(to), pitch: clamp(pitchOf(to), -0.3, 0.3), roll: 0, yawRate: 0, pitchRate: 0, thrust: 0 });
}

/**
 * @param save a chapter to go on with @param start a place to start at, for testing
 * @param before what Chapter 1 left: `{ grown, seen }`, or null for somebody who has not played it
 */
export function createGame({ save = null, start = null, before = null, seed = 2718 } = {}) {
  const openDone = ({ done }) => OPEN.every((place) => done[place]);
  const g = createCore({
    things: THINGS, motes: MOTES, faces: FACES, centers: CENTERS, reach: REACH, first: FIRST, firstPlace: 'shore',
    finished: ({ done }) => Boolean(done.stay), // nothing sleeps after that
    size: ({ done }) => (done.stay ? T.grownSize.whole : T.grownSize.open[OPEN.filter((place) => done[place]).length]),
    goal: () => goalOf(state),
    isBusy() { // the beam itself shows the way, or in the dust the heartbeat, or my own memory of a song
      if (isRiding(state) && (state.ride.inside > 0.2 || state.ride.heads > 0.5)) return true;
      if (isMyTurn(state)) return true;
      const root = state.murk > 0.1 ? nearestOf(state, ROOTS) : null;
      return Boolean(root) && distance(byId.get(root).position, ship.position) > 170;
    },
    isReady(_, entry, now) {
      if (entry.kind === 'dead') return !g.isHeld() && isNext(state, entry);
      if (entry.kind === 'gather' && (!state.done.stay || thing(ORDER.at(-1)).since < T.song.gathers)) return false; // first they go to their places in the arc
      if (['elder', 'root'].includes(entry.kind) && !openDone(state)) return false;
      if (entry.kind === 'ring') return !g.isHeld() && isMyTurn(state);
      if (!now.awake && !isPrepared(state, entry.id)) return false;
      if (entry.kind === 'soul' && now.awake) return !g.isHeld() && !state.rest.at; // it can be remembered again
      return undefined;
    },
    woke(_, entry) {
      if (['soul', 'elder', 'gather'].includes(entry.kind)) remember(entry.id);
      if (entry.kind === 'memory') { learned('lights'); lesson('follow'); state.dance = { u: 0, position: lightsAt(0, state.turned), far: 0 }; emit('dance', { id: entry.id }); }
      if (entry.kind === 'dead') { emit('glimpse', { id: entry.id, position: entry.position }); }
      if (entry.kind === 'seedling') { leap(state, entry.id); emit('leaps', { i: state.flock.length - 1 }); }
      if (entry.kind === 'root') emit('stirs', { i: ROOTS.filter((id) => thing(id).awake).length - 1 });
      if (entry.id === 'shore-shelter' && !before && !save) lesson('burst');
      if (partnerOf(entry.id) && !thing(partnerOf(entry.id)).awake) state.passes = { id: partnerOf(entry.id), seconds: T.ride.opens + 1.2 };
    },
    again: (_, entry) => remember(entry.id),
    waitsFor: () => null,
    passOn() {},
    takes: (_, entry) => (entry.kind === 'root' ? drinks(state, entry) : entry.kind === 'ring' ? 0 : Infinity),
    goesBackTo: () => { const from = thing(CHAIN[0]).awake ? anchorOf(state) : null; return from && { position: addScaled(from, vec(0, 0.35, 1), 75), yaw: 0 }; },
    drain: (_, base) => base,
    isFarOut: (position) => distance(position, vec(0, 0, -4700)) > T.light.farOut,
  }, { seed });
  const { state, ship, byId, emit, thing, capacity, spend, setPhase, line, lesson, learned, takeBack, settle, push } = g;
  Object.assign(state, {
    phase: 'arriving', // then 'fly', 'dormant', 'leaving' and 'end'
    done: Object.fromEntries(PLACES.map((place) => [place, false])),
    paired: { glow: 0 }, // my two pale flowers are always there now
    arrived: false,
    gone: 0, // how much of the crown of stars has gone out, 0 to 1
    sawGone: false,
    turned: 0.6, // how far the two stars have gone around each other
    dance: null, // { u, position, far }: the two lights
    waves: [], // of heat: { from, radius, met }
    nextWave: 3,
    sail: freshSail(),
    swing: freshSwing(),
    slow: { fast: 1, depth: 0, turned: 0 }, // how many times faster all else goes, and how far the sky has turned
    ...freshPlay(),
    passes: null, // { id, seconds }: what lights up by itself, beside what I lit
    toSay: null, // a line of the poem that waits
  });
  state.grown = { ...(before?.grown ?? WELL_GROWN) };
  for (const part of PARTS) state.grown[part] = clamp(state.grown[part] ?? 0, 1, T.growth.most);
  Object.assign(state.seen.lines, before?.seen?.lines ?? {}, { growth: true }); // that line belongs to Chapter 1
  for (const id of before ? OLD_LESSONS : []) state.seen.lessons[id] = 'learned';
  state.light = capacity() * 0.8;
  ship.position = { ...FIRST, z: FIRST.z + T.arriving.from };

  // Moments -----------------------------------------------------------------------------------
  function remember(id) {
    const tale = TALES[id];
    state.echo = { id, seconds: -(beforeOf(tale) + T.recall.lead), first: !state.done[byId.get(id)?.place], staged: false };
    state.give.spent = true;
    emit('echo', { id });
  }

  function finish(place) {
    if (state.done[place]) return;
    state.done[place] = true;
    let part = GROWS[place];
    if (place === 'stay') { // all the light it was saving
      for (const each of PARTS) state.grown[each] = T.growth.most;
      state.growing = { part: 'whole', seconds: 0, length: T.growth.seconds + 1, level: T.growth.most };
      emit('grow', { part: 'whole', level: T.growth.most, big: true });
    } else if (part) {
      if (state.grown[part] >= T.growth.most) part = PARTS.find((each) => canStrengthen(state, each));
      if (part) g.grow(part, T.growth.seconds);
    }
    state.light = Math.max(state.light, capacity());
    if (place === 'slow') Object.assign(state, { swing: freshSwing(), climb: freshClimb() }); // I begin my way out at rest
    emit('finished', { place });
    emit('save');
  }

  const AFTER = { nursery: 'nursery', twins: 'twins', stay: 'stay' }; // the poem's line, once its scene is over
  function tell(dt, input) {
    const { echo } = state;
    const tale = TALES[echo.id];
    const last = echo.seconds;
    echo.seconds += dt;
    echo.staged = isTold(echo);
    const now = echo.seconds;
    for (const cue of tale.cues) if (cue.at > last && cue.at <= now) emit('cue', { id: echo.id, ...cue });
    if (tale.recall) { // what happened in the earlier scene is heard and seen again
      const shift = tale.recall.from + beforeOf(tale);
      if (now >= -beforeOf(tale) && last < -tale.hold) for (const cue of ECHOES[tale.recall.of].cues) if (cue.at > last + shift && cue.at <= Math.min(now, -tale.hold) + shift) emit('cue', { ...cue, id: tale.recall.of });
      if (last < -tale.hold && now >= -tale.hold) emit('cue', { id: echo.id, cue: 'melts' });
    }
    if (tale.sky && now > tale.crown[0][0]) lesson('ages');
    if (tale.line && last < tale.line.at && now >= tale.line.at) line(tale.line.id);
    if (tale.crown && now > 0 && now < tale.seconds && tale.sky) state.gone = 1;
    if (tale.pair) state.paired.glow = now > 0 ? trackAt(tale.pair, now) : 0;
    placeMine(ship, echo.id, now);
    if (tale.pours && now > 0) state.light = capacity() * (1 - pouredAt(echo.id, now));
    if (now < tale.seconds && !(!echo.first && now > -beforeOf(tale) + 1 && input.thrust)) return;
    state.echo = null;
    state.paired.glow = 0;
    emit('echoed', { id: echo.id });
    if (tale.sky) { state.sawGone = true; state.gone = 1; learned('ages'); line('slow'); emit('save'); return; }
    if (tale.ends) {
      const fresh = !state.done[tale.ends];
      finish(tale.ends);
      if (fresh) state.toSay = AFTER[tale.ends] ?? null; // once the new part has grown
      if (tale.ends === 'center' && fresh) lesson('turn');
    }
  }

  // Places --------------------------------------------------------------------------------------
  let stars = starsOf(state);
  function feel(dt) {
    const { weather, slow } = state;
    const p = ship.position;
    let place = 'shore';
    let nearest = Infinity;
    for (const id of Object.keys(CENTERS)) {
      const share = distance(p, CENTERS[id]) / REACH[id];
      if (share < 1 && share < nearest) { nearest = share; place = id; }
    }
    if (nearest < 1 && place !== state.place) { state.place = place; emit('place', { place }); }
    state.inPlace = nearest < 1 ? place : null;
    if (!state.echo) g.nameArea(state.inPlace, nearest);
    if (state.echo?.id !== 'twins-memory') state.turned += (dt * Math.PI * 2) / TWINS.seconds;
    stars = starsOf(state);
    weather.wind = state.echo || state.growing ? vec() : pull(state, dt, stars, emit);
    const hot = Math.min(...[0, 1].map((which) => distance(p, twinAt(which, state.turned)) / TWINS.radii[which]));
    weather.heat = 0.8 * (1 - smooth(1.5, 2.6, hot));

    // Time.
    const far = distance(p, SLOW.center);
    slow.depth = 1 - smooth(T.slow.to, T.slow.from, far);
    slow.fast = 1 + (T.slow.most - 1) * slow.depth ** 3.2;
    slow.turned += state.echo ? 0 : dt * T.slow.wheel * slow.fast;
    if (state.done.slow && !state.sawGone && far > T.slow.outside && (far > T.slow.latest || Math.acos(clamp(dot(scale(sub(SLOW.center, p), 1 / far), CROWN), -1, 1)) > T.slow.clear) && state.phase === 'fly' && !g.isHeld() && !state.rest.at) remember('slow-after');

    feelBeams(state, dt, emit);
    singOn(state, dt, emit);
    feelMurk(state, dt, emit);

    // Until their time has come, a wind out of the last two places turns the ship away.
    for (const [id, open] of [['stay', openDone(state)], ['center', state.done.stay]]) {
      if (open) continue;
      const from = sub(p, CENTERS[id]);
      const out = 1 - smooth(REACH[id] * 0.75, REACH[id] * 1.15, length(from));
      if (out > 0) weather.wind = addScaled(weather.wind, normalize(from), out * T.star.windOut);
    }
  }

  /** The two lights, and the heat that comes out of both stars in waves. */
  function dance(dt) {
    const W = T.twins;
    const near = distance(ship.position, TWINS.center) < TWINS.reach;
    const step = state.dance && state.dance.far < W.step && !state.echo;
    if (state.dance && !state.done.twins && !state.echo) {
      leadOn(state, dt);
      if (step) state.light = Math.min(capacity(), state.light + W.fills * dt);
      if (state.dance.u > 0.3) learned('follow');
      if (state.dance.u >= 2) { state.dance = { ...state.dance, over: true }; remember('twins-memory'); }
    }
    state.nextWave -= dt;
    if (state.nextWave <= 0 && near && !g.isHeld()) {
      const from = state.lastWave = state.lastWave ? 0 : 1;
      state.waves.push({ from, radius: TWINS.radii[from], met: false });
      emit('heatWave', { position: twinAt(from, state.turned) });
      state.nextWave = W.every;
    }
    for (const wave of state.waves) {
      wave.radius += W.wave * dt;
      const center = twinAt(wave.from, state.turned);
      const away = sub(ship.position, center);
      const far = length(away);
      if (wave.met || g.isHeld() || wave.radius < far) continue;
      wave.met = true;
      if (far > W.dies) continue;
      const strong = 1 - far / W.dies;
      if (step || state.rest.at) { emit('heatHit', { hit: false }); continue; }
      spend(W.cost * strong * (1 - T.shield.heat[state.grown.shield]) * g.mercy());
      ship.velocity = addScaled(ship.velocity, away, (W.push * strong) / Math.max(1, far));
      emit('heatHit', { hit: true, force: strong });
    }
    state.waves = state.waves.filter(({ radius }) => radius < W.dies);
  }

  /** Out of everything solid, and never into the black hole. */
  function bump() {
    for (const { center, radius } of SOLID) push(center, radius);
    for (const which of [0, 1]) push(twinAt(which, state.turned), TWINS.radii[which] + 14);
    if (state.place === 'nursery') for (const { foot, tip, radius } of PILLARS) push(nearestOn(foot, tip, ship.position), radius * 0.86);
    const away = sub(ship.position, SLOW.center);
    const far = length(away);
    if (far < SLOW.floor * 1.35) { // space itself flows around it: nothing hard, only no way down
      const out = scale(away, 1 / Math.max(1, far));
      const down = -(ship.velocity.x * out.x + ship.velocity.y * out.y + ship.velocity.z * out.z);
      const near = 1 - smooth(SLOW.floor, SLOW.floor * 1.35, far);
      if (down > 0) ship.velocity = addScaled(ship.velocity, out, down * near);
      if (far < SLOW.floor) ship.position = addScaled(SLOW.center, out, SLOW.floor);
    }
    if (state.done.stay && !state.echo) push(STAY.center, 40);
  }

  // One step --------------------------------------------------------------------------------------
  function once(dt, input) {
    state.time += dt;
    state.since += dt;
    if (state.phase !== 'end') state.played += dt;
    if (state.phase === 'dormant') { g.dormant(dt); return; }
    if (state.phase === 'arriving') { arrive(dt, input); return; }
    if (state.phase === 'leaving' || state.phase === 'end') { depart(dt); return; }

    feel(dt);
    const resting = g.rest(dt, input);
    const held = g.isHeld();
    const carry = carried(state, sail(state, dt, stars, { held }));
    if (!held) { keepTime(state, dt, input.give, emit); answer(state, input.give, emit); }
    fly(state, held ? { ...input, thrust: false, brake: true, ...watch() } : input, dt, { resting, wind: state.weather.wind, carry: held ? null : carry, haste: g.size() ** T.grownSize.faster });
    if (!held && !resting) drift(state, dt);
    if (ship.thrust > 0.5) learned('fly');
    if (Math.abs(ship.yawRate) + Math.abs(ship.pitchRate) > 0.5) state.steered = (state.steered ?? 0) + dt;
    if (state.steered > 0.8) learned('steer');
    if (input.burst && !held && g.startBurst()) learned('burst');
    if (input.pulse && !held && g.startPulse()) learned('pulse');
    if (!held && !resting) state.light = Math.min(capacity(), state.light + (T.sail.fills * state.sail.power * (1 - state.ride.inside) + T.ride.fills * state.ride.inside) * dt);
    if (isRiding(state)) state.light = Math.max(state.light, capacity() * T.ride.ember); // nobody goes out between two beams
    if (holdsMe(state)) state.light = Math.max(state.light, capacity() * T.climb.ember); // nor on the way out of the black hole
    if (isSinging(state)) state.light = Math.max(state.light, capacity() * T.song.keeps);
    teach(dt);
    g.giveLight(dt, state.heart.pours > 0 || state.song.pours > 0 ? { ...input, give: true } : input); // beside a root or a place of the song a short press is enough
    g.gatherMotes(dt);
    if (!state.echo) { bump(); if (state.place === 'slow') crossRings(state, dt, g.size(), emit); }
    follow(state, dt, g.size(), emit);
    g.tickThings(dt);
    if (state.passes && (state.passes.seconds -= dt) <= 0) { const { id } = state.passes; state.passes = null; Object.assign(thing(id), { awake: true, given: T.things[byId.get(id).kind].needs, since: 0 }); emit('wake', { id, kind: byId.get(id).kind, place: byId.get(id).place }); if (byId.get(id).kind === 'dead') emit('glimpse', { id, position: byId.get(id).position }); }
    for (const { id, kind } of THINGS) if (kind === 'dead' && thing(id).awake && thing(id).since >= T.flare.after && thing(id).since - dt < T.flare.after) emit('flares', { near: 1 - clamp(distance(byId.get(id).position, ship.position) / 1200) });
    g.tickPulse(dt);
    g.remind(dt);
    dance(dt);
    if (state.echo) tell(dt, input);
    g.tickGrowing(dt);
    if (state.toSay && !state.growing) { line(state.toSay); state.toSay = null; }
    g.useLight(dt);
    g.feelFull(dt);
    g.moveGleam(dt);
    if (state.murk > 0.1) { const root = nearestOf(state, ROOTS); if (!root || distance(byId.get(root).position, ship.position) > 170) state.gleam.strength *= 1 - state.murk; } // here its heartbeat leads
    if (state.done.center && !g.isHeld() && state.phase === 'fly' && distance(ship.position, CENTER.center) > T.leaving.from) leave();
  }

  function teach(dt) {
    const { lessons } = state.seen;
    const onBeams = isRiding(state) && thing(CHAIN[0]).awake;
    if (state.inPlace === 'shore' && !onBeams && !state.echo && state.sail.light > 0.4 && state.time > T.arriving.words && lessons.steer !== 'shown' && lessons.fly !== 'shown' && lessons.into !== 'shown' && state.sail.turn > 0) { if (!lessons.sail) state.sail.good = 0; lesson('sail'); }
    if (lessons.sail === 'shown' && state.sail.good > T.sail.learned) learned('sail'); // never before the words were there
    if (state.inPlace === 'shore' && !onBeams && state.sail.wrong > T.sail.wrong && lessons.sail && !lessons.into) { takeBack('sail'); lesson('into'); }
    if (lessons.into === 'shown' && state.sail.turn > 0.2) learned('into');
    twinWords(dt);
    slowWords(dt);
    playWords(dt);
    if (state.inPlace === 'center' && state.done.stay && !thing('center-heart').awake) { if (isPrepared(state, 'center-heart')) { learned('listen'); learned('repeat'); lesson('place'); } }
    if (thing('center-heart').awake) learned('place');
    if (state.swing.charge > 0.75 && lessons.swing) learned('swing');
    if (state.give.target && state.light > 12) lesson('give');
    if (lessons.burst === 'learned' && !before && !lessons.pulse && state.things['shore-shelter'].awake) lesson('pulse');
    if (state.done.center && distance(ship.position, CENTER.center) > 260) learned('turn');
  }

  /** At the Twins one thing after the other: find the two, follow them, and only then the swing around a star. */
  let behind = 0; // seconds that they have waited for me
  function twinWords(dt) {
    const { lessons } = state.seen;
    const { dance } = state;
    const here = state.inPlace === 'twins';
    if (here && !dance && !state.done.twins && !state.rest.at && distance(ship.position, byId.get('twins-memory').position) < T.twins.seen) lesson('lights');
    if (!here && !dance) takeBack('lights');
    const lost = here && dance && !dance.over && dance.far > T.twins.waits * 0.8;
    behind = lost ? behind + dt : 0;
    if (lost && behind > T.twins.lost && lessons.follow === 'learned') lesson('behind');
    if (!dance || dance.over || dance.far < T.twins.step) takeBack('behind');
    if (here && state.done.twins && !state.growing && !state.toSay) lesson('swing');
    if (!here) takeBack('swing');
  }

  /** What there is to do in a place, once, when I am there. */
  let ridden = 0; // seconds in beams
  function rideWords(dt) {
    const { lessons } = state.seen;
    if (!isRiding(state)) { for (const id of ['dead', 'ride', 'calm', 'cross']) takeBack(id); return; }
    const { ride } = state;
    if (ride.inside > 0.5) ridden += dt;
    const first = thing(CHAIN[0]).awake;
    if (!first && distance(ship.position, at(CHAIN[0])) < 330) lesson('dead');
    if (first) { for (const id of ['dead', 'sail', 'into']) learned(id); lesson('ride'); }
    if (ridden > 9) learned('ride');
    if (thing('shore-5').awake && thing('shore-4').awake) { learned('ride'); lesson('cross'); }
    if (state.calm > 0.7 && ride.fell && state.time - ride.fell < 4) lesson('calm');
    if (ride.inside > 0.5 && lessons.calm === 'shown') learned('calm');
    if (state.calm < 0.05 && lessons.calm === 'shown') takeBack('calm');
  }
  /** The song at the center: first listen, then repeat it. */
  function songWords() {
    const { part, again } = state.song;
    const far = part === 'waits' && distance(ship.position, CENTER.center) > T.song.near; // first come nearer
    if (!isSinging(state)) { takeBack('listen'); takeBack('repeat'); takeBack('slip'); return; }
    if (part === 'slips') { takeBack('repeat'); lesson('slip'); } else if (part === 'mine') takeBack('slip');
    if (part === 'mine') { takeBack('listen'); lesson('repeat'); } else if (!again && !far && part !== 'slips' && part !== 'rings') { takeBack('repeat'); lesson('listen'); }
    if (thing(ORDER[PHRASES[0]]).awake) { learned('repeat'); if (part === 'mine') learned('listen'); }
  }
  function playWords(dt) {
    const { lessons } = state.seen;
    const { inPlace, done } = state;
    rideWords(dt);
    songWords();
    const here = inPlace === 'nursery' && !done.nursery && !state.rest.at;
    const runs = state.flock.some(({ run }) => run);
    const all = caughtOf(state) === SEEDS.length;
    if (here && !runs && !all && !state.flock.length) lesson('seeds'); else if (!here) { takeBack('seeds'); takeBack('bring'); takeBack('catch'); }
    if (state.flock.length) learned('seeds');
    if (here && runs && caughtOf(state) < 2) lesson('catch');
    if (caughtOf(state) >= 2) learned('catch');
    if (here && all && !lessons.bring) lesson('bring');
    if (isPrepared(state, 'nursery-star')) { learned('seeds'); learned('bring'); }
    const far = distance(ship.position, SLOW.center);
    if (inPlace === 'slow' && !done.slow && !state.rest.at && far < T.gates.words && state.gates < GATES.length) lesson('gates'); else if (inPlace !== 'slow') takeBack('gates');
    if (state.gates >= 2) learned('gates');
    if (holdsMe(state) && !state.growing) lesson('climb');
    if (state.sawGone) learned('climb');
    if (inPlace === 'stay' && openDone(state) && !done.stay && !state.rest.at) {
      const root = nearestOf(state, ROOTS);
      const found = !root || ROOTS.some((id) => thing(id).awake) || distance(byId.get(root).position, ship.position) < 260;
      if (!found) lesson('heartbeat'); else { learned('heartbeat'); if (root) lesson('roots'); }
      if (!root) learned('roots');
    } else { takeBack('heartbeat'); takeBack('roots'); }
  }

  /** At the black hole: first what it does to time, and then who has been there all along. */
  let read = 0; // seconds that the words about time have been there
  function slowWords(dt) {
    const { lessons } = state.seen;
    const here = state.inPlace === 'slow' && !state.done.slow && !thing('slow-ship').awake && state.gates >= GATES.length;
    if (here) lesson('slowly');
    if (lessons.slowly === 'shown') { read += dt; if (read > T.slow.words.seconds || !here) learned('slowly'); }
    if (here && lessons.slowly === 'learned') lesson('edge');
    if (!here) takeBack('edge');
  }

  /** Steering while the ship is held: it turns to look at the one that remembers, or back at the sky. */
  function watch() {
    if (!state.echo) return { steerX: 0, steerY: 0 };
    const to = byId.get(state.echo.id)?.position;
    const away = to ? sub(to, ship.position) : CROWN;
    return { steerX: clamp(-turnTo(ship.yaw, yawOf(away)) * T.echo.turn, -1, 1), steerY: clamp((pitchOf(away) - ship.pitch) * T.echo.turn, -1, 1) };
  }

  /** Out of the dark, past the last star that burns, and on in its light. */
  function arrive(dt, input) {
    const A = T.arriving;
    const filled = smooth(A.opens, A.seconds, state.since); // the light takes hold of the leaves
    ship.speed = A.speed[0] + (A.speed[1] - A.speed[0]) * filled;
    ship.velocity = vec(0, 0, -ship.speed);
    ship.position.z -= ship.speed * dt;
    ship.thrust = 0;
    sail(state, dt, stars, { held: state.since < A.opens });
    if (state.since > A.line) line('shore');
    if (state.since < A.seconds && !(state.since > 2.5 && input.thrust)) return;
    state.arrived = true;
    setPhase('fly');
    if (!before) { lesson('fly'); lesson('steer'); }
    emit('save');
  }

  function leave() {
    setPhase('leaving');
    emit('save');
  }
  /** Past them all, out of the galaxy, and into the dark that lies ahead. */
  function depart(dt) {
    const L = T.leaving;
    state.give.on = false;
    state.give.flow = Math.max(0, state.give.flow - dt);
    state.gleam.strength *= Math.exp(-dt * 1.5);
    state.weather.heat = 0;
    state.sail.open += (1 - state.sail.open) * toward(dt, 0.8); // all sails set
    const k = toward(dt, 0.7);
    ship.yaw += turnTo(ship.yaw, 0) * k;
    ship.pitch += (0.04 - ship.pitch) * k;
    ship.roll += (0 - ship.roll) * k;
    ship.yawRate = ship.pitchRate = 0;
    ship.velocity = addScaled(scale(ship.velocity, Math.exp(-dt * 0.35)), facing(ship.yaw, ship.pitch), dt * L.push);
    ship.position = addScaled(ship.position, ship.velocity, dt);
    ship.speed = length(ship.velocity);
    ship.thrust += (0.7 - ship.thrust) * toward(dt, 1);
    if (state.phase === 'leaving') {
      if (state.since > L.line) line('leave');
      if (state.since > L.seconds) { setPhase('end'); emit('save'); }
    } else if (state.since > T.finale.flies && !state.over) { state.over = true; emit('over'); }
  }

  // Loading -----------------------------------------------------------------------------------------
  if (save) {
    g.restore(save, MINE);
    const ends = { 'nursery-star': 'nursery', 'twins-memory': null, 'slow-ship': 'slow', 'stay-ship': 'stay' };
    for (const [id, place] of Object.entries(ends)) if (place && thing(id).awake) state.done[place] = true; // left in the middle of its scene
    if (thing('twins-memory').awake && !state.done.twins) Object.assign(thing('twins-memory'), { awake: false, given: 0 });
    if (state.done.stay) for (const part of PARTS) state.grown[part] = T.growth.most;
    if (state.done.center) { state.done.center = false; state.seen.lines.leave = undefined; } // the end is seen as a whole
    Object.assign(thing('center-heart'), { awake: false, given: 0 });
    catchUp(state);
    if (state.arrived) {
      state.phase = 'fly';
      if (state.safe) settle(state.safe); else ship.position = { ...(anchorOf(state) && thing(CHAIN[0]).awake ? addScaled(anchorOf(state), vec(0, 0.35, 1), 75) : FIRST) };
      if (state.done.slow && !state.sawGone) { // still down there, whatever shelter I rested at last
        const out = normalize(sub(at('slow-ship'), SLOW.center));
        Object.assign(ship, { position: addScaled(SLOW.center, out, T.climb.low), velocity: vec(), yaw: yawOf(cross(vec(0, 1, 0), out)), pitch: 0, roll: 0 });
        state.place = 'slow';
      }
      state.light = Math.max(state.light, capacity() * 0.4);
    }
  }
  if (start) {
    for (const id of [...OLD_LESSONS, 'fly', 'steer']) state.seen.lessons[id] = 'learned';
    if (start !== 'shore') {
      state.phase = 'fly';
      state.seen.lines.shore = true;
      thing('shore-shelter').awake = thing('shore-1').awake = true;
      const wake = (place) => { state.done[place] = true; for (const { id, place: where, kind } of THINGS) if (where === place && kind !== 'blossom') thing(id).awake = true; };
      if (start === 'stay' || start === 'center') { for (const place of OPEN) wake(place); state.gone = 1; state.sawGone = true; }
      if (start === 'center') { wake('stay'); for (const part of PARTS) state.grown[part] = T.growth.most; }
      for (const now of Object.values(state.things)) if (now.awake) now.since = 1000;
      catchUp(state);
      const target = at(STARTS[start]);
      const from = start === 'center' ? vec(0, 0.02, 1) : normalize({ ...sub(at('shore-shelter'), target), y: 0 });
      state.safe = start === 'center' ? 'stay-shelter' : 'shore-shelter';
      ship.position = addScaled(target, from, start === 'center' ? 900 : 330);
      ship.velocity = vec();
      ship.yaw = yawOf(scale(from, -1));
      ship.pitch = 0;
      state.place = byId.get(STARTS[start]).place;
      state.gleam.direction = scale(from, -1);
      state.light = capacity();
    }
  }

  return {
    chapter: 2,
    state,
    events: g.events,
    things: byId,
    isReady: (id) => g.isReady(byId.get(id)),
    isFinished: g.finished,
    capacity,
    size: g.size,
    tally: () => tallyOf(state),
    nextStep: (place) => nextStep(state, place),
    isOver: () => state.phase === 'end',
    step: inSteps(once),
    save() {
      const kept = g.keep(MINE);
      kept.ended = state.phase === 'end';
      return kept;
    },
  };
}
