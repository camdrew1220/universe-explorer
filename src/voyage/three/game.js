// The rules of Chapter 3: the Crossing, the First Husk, the Silent Galaxy and the end of the game. No Three.js, sound
// or page here. Everything it shares with the other chapters is in rules/core.js; `createGame` returns the same as
// the one in rules/game.js, and takes the same input, plus `taps`: tap Space at the end instead of holding it.
//
// Here I begin fully grown, and give myself away: `heartOf` grows with each gift, and `looksOf` says what is left of me.

import { addScaled, distance, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { createCore, inSteps, KEEP } from '../rules/core.js';
import { fly } from '../rules/flight.js';
import { PARTS } from '../rules/map.js';
import { clamp, facing, mix, pitchOf, smooth, toward, turnTo, yawOf } from '../rules/math.js';
import { at, CENTERS, FIRST, FIRST_HUSK, FRIENDS, GROUPS, HUSK_AT, LAST_LIGHT, MOTES, PETALS, REACH, SHAPES, SILENT, STARTS, STONES, THINGS } from './map.js';
import { darkPetal, finishedPath, freshPath, isPathDone, lightsOf, nextFriend, tendPath } from './lanterns.js';
import { caughtAll, freshStones, tendStones } from './stones.js';
import { freshCradle, isWoven, ringShare, rootsGiven, speedNow, weave } from './cradle.js';
import { AFTER, freshEnd, givenAt, tendEnd } from './end.js';
import { freshSeed, growSeed, POD } from './seed.js';
import { goalOf, isBusy } from './path.js';
import { isTold, TALES } from './tales.js';

const MINE = [...KEEP, 'path', 'stones', 'cradle', 'end', 'arrived'];
const OLD_LESSONS = ['fly', 'steer', 'give', 'slow', 'wake', 'flowers', 'burst', 'pulse', 'seek', 'gift', 'aside', 'strengthen', 'pick'];
/** The poem's line after each place. */
const AFTER_LINES = { crossing: 'deep', first: 'noble', silent: 'taken' };

export const sizeIn = () => T.grownSize.whole;
/** In a scene that is seen again, my ship stays where it is. */
export const placeMine = () => {};

/** How much light is in my heart: it grows with everything I give. 0 to 1. */
export const heartOf = (state) => clamp(0.045 * (state.path.lanterns.length + state.path.pour * Number(!state.path.takes)) + 0.24 * state.stones.veil + 0.055 * rootsGiven(state) + 0.115 * Number(state.end.sunk));
/** What is left of my ship, by level from 0 to 3, and how bare it is at the end. */
export function looksOf(state) {
  const given = givenAt(state.end.held);
  const { lanterns, pour, takes } = state.path;
  const mine = lanterns.length + (takes ? -pour : pour); // flowers that have left me
  return {
    blossoms: 3 * (1 - smooth(FRIENDS.length - 1, FRIENDS.length, mine)),
    shield: 3 * (1 - state.stones.veil),
    roots: 3 * (1 - rootsGiven(state) / GROUPS.length) ** 0.8,
    leaves: mix(3, 1.35, state.end.part === 'far' ? 0 : state.end.part === 'sinks' ? smooth(0, T.last.sinking, state.end.seconds) : 1) * (1 - 0.999 * given.leaves),
  };
}

/** What a scene needs that is seen again: all seeds are at home. */
export const remembered = () => ({ cradle: { ...freshCradle(), tied: GROUPS.map((_, i) => ({ i, since: 1000, line: [] })) }, stones: freshStones(), path: freshPath(), end: freshEnd() });

export function createGame({ save = null, start = null, before = null, seed = 3141 } = {}) {
  const g = createCore({
    things: THINGS, motes: MOTES, faces: {}, centers: CENTERS, reach: REACH, first: FIRST, firstPlace: 'crossing',
    finished: () => true, // no wave finds anything here
    size: ({ phase }) => (phase === 'seed' ? T.last.small : T.grownSize.whole),
    goal: () => (state.phase === 'seed' ? null : goalOf(state)),
    isBusy: () => isBusy(state),
    isReady(_, entry, now) {
      if (now.awake || g.isHeld()) return false;
      if (entry.id === 'last-petal') return isPathDone(state);
      if (entry.id === 'first-ship') return state.stones.veil >= 1;
      return isWoven(state) && ringShare(state) > 0.97;
    },
    woke: (_, entry) => remember(entry.id),
    again() {},
    waitsFor: () => null,
    passOn() {},
    goesBackTo: backAt,
    drain: (_, base) => {
      if (state.done.silent || state.cradle.tied.length || state.cradle.thread || state.phase !== 'fly') return 0;
      if (state.done.crossing) return base;
      const dark = smooth(1 - T.lantern.spares, 0, state.path.lit);
      return dark > 0 ? T.lantern.drinks * dark : -T.lantern.fills;
    },
    isFarOut: () => false,
  }, { seed });
  const { state, ship, emit, thing, capacity, setPhase, line, lesson, learned, takeBack, push } = g;
  Object.assign(state, {
    phase: 'arriving', // then 'fly', 'dormant', 'after' and 'seed'
    done: { crossing: false, first: false, silent: false },
    arrived: false,
    path: freshPath(), stones: freshStones(), cradle: freshCradle(), end: freshEnd(), seed: null,
    toSay: null, // { id, in }: a line of the poem that waits
    told: 0, // seconds since the last scene
    chapter: 3,
  });
  for (const part of PARTS) state.grown[part] = T.growth.most;
  Object.assign(state.seen.lines, before?.seen?.lines ?? {}, { growth: true, dormant: true });
  for (const id of OLD_LESSONS) if (before) state.seen.lessons[id] = 'learned';
  state.light = capacity() * 0.9;
  ship.position = { ...FIRST, z: FIRST.z + 640 };

  /** Where I wake when my light runs out: beside the last flower that I gave, or where a place begins. */
  function backAt() {
    const look = (from, to) => ({ position: from, yaw: yawOf(sub(to, from)) });
    if (!state.done.crossing) {
      const last = lightsOf(state).at(-1).position;
      const dark = darkPetal(state);
      const to = PETALS[dark ?? PETALS.length - 1];
      return look(addScaled(last, normalize(sub(last, to)), 70), to);
    }
    if (!state.done.first) return look(addScaled(FIRST_HUSK.center, normalize(vec(0.1, 0.2, 1)), 1300), FIRST_HUSK.center);
    return look(addScaled(SILENT.center, normalize(vec(0, 0.4, 1)), 1900), SILENT.center);
  }

  // Moments -----------------------------------------------------------------------------------
  function remember(id) {
    state.echo = { id, seconds: -T.recall.lead, first: !state.done[thing(id) && THINGS.find((one) => one.id === id).place], staged: false };
    state.give.spent = true;
    emit('echo', { id });
  }
  function tell(dt, input) {
    const { echo } = state;
    const tale = TALES[echo.id];
    const last = echo.seconds;
    echo.seconds += dt;
    echo.staged = isTold(echo);
    for (const cue of tale.cues) if (cue.at > last && cue.at <= echo.seconds) emit('cue', { id: echo.id, ...cue });
    if (echo.seconds < tale.seconds && !(!echo.first && echo.seconds > 1 && input.thrust)) return;
    state.echo = null;
    state.told = 0;
    emit('echoed', { id: echo.id });
    if (state.done[tale.ends]) return;
    state.done[tale.ends] = true;
    state.light = Math.max(state.light, capacity());
    state.toSay = { id: AFTER_LINES[tale.ends], in: 1.6 };
    emit('finished', { place: tale.ends });
    emit('save');
  }

  // Places --------------------------------------------------------------------------------------
  function feel(dt) {
    const { weather } = state;
    const p = ship.position;
    let place = 'crossing';
    let nearest = Infinity;
    for (const id of Object.keys(CENTERS)) {
      const share = distance(p, CENTERS[id]) / REACH[id];
      if (share < 1 && share < nearest) { nearest = share; place = id; }
    }
    if (nearest < 1 && place !== state.place) { state.place = place; emit('place', { place }); }
    state.inPlace = nearest < 1 ? place : null;
    if (!state.echo) g.nameArea(state.inPlace, nearest);
    weather.dark = state.done.crossing ? 0 : 1 - state.path.lit;
    weather.wind = vec();
    // Until the first husk has told its story, a wind out of the silent galaxy turns me back.
    if (!state.done.first) {
      const from = sub(p, SILENT.center);
      const out = 1 - smooth(REACH.silent * 0.8, REACH.silent * 1.1, length(from));
      if (out > 0) weather.wind = scale(normalize(from), out * T.star.windOut * 2);
    }
  }
  /** What there is to do where I am. @returns is the key that gives used for it? */
  function tend(dt, gives) {
    if (!state.done.crossing) return tendPath(state, dt, gives && !state.give.target, emit);
    if (!state.done.first) return state.inPlace === 'first' ? tendStones(state, dt, gives && !state.give.target, emit) : false;
    if (!state.done.silent && state.inPlace === 'silent') return weave(state, dt, gives && !state.give.target, emit);
    for (const one of state.cradle.tied) one.since += dt;
    return false;
  }
  function bump() {
    if (state.place === 'crossing') for (const { center, radius } of SHAPES) push(center, radius);
    push(FIRST_HUSK.center, FIRST_HUSK.radius + 20);
    push(HUSK_AT, 20);
  }

  // One step --------------------------------------------------------------------------------------
  /** How I look now: my ship is drawn from this, and not from what has grown. */
  function seem() {
    state.looks = state.phase === 'seed' ? { roots: 0, leaves: 0, shield: 0, blossoms: 0 } : looksOf(state);
    const given = state.path.lanterns.some(({ who }) => who === 'slept');
    state.paired = given || state.phase === 'seed' ? null : { glow: 0 };
  }
  function once(dt, input) { live(dt, input); seem(); }
  function live(dt, input) {
    state.time += dt;
    state.since += dt;
    if (!state.over) state.played += dt;
    if (state.phase === 'dormant') { g.dormant(dt); return; }
    if (state.phase === 'arriving') { arrive(dt, input); return; }
    if (state.phase === 'after') { after(dt); return; }
    if (state.phase === 'seed') { beASeed(dt, input); return; }

    feel(dt);
    state.told += dt;
    const held = g.isHeld();
    const ends = !held && state.done.silent && tendEnd(state, dt, input, { taps: input.taps, emit, line });
    if (ends === 'lights') { light(); return; }
    const level = clamp(Math.ceil(3 * (1 - rootsGiven(state) / GROUPS.length) - 1e-6), 0, 3);
    if (!state.echo) Object.assign(state.grown, { roots: level, blossoms: state.path.lanterns.length === FRIENDS.length ? 0 : 3, shield: state.stones.veil >= 1 ? 0 : 3 });
    const full = T.flight.topSpeed[3] * T.grownSize.whole ** T.grownSize.faster;
    const nimble = 1 + 0.25 * state.stones.veil; // without the weight of the shield I turn more quickly
    const steer = ends ? { steerX: 0, steerY: 0 } : { steerX: input.steerX * nimble, steerY: input.steerY * nimble };
    if (ends) faceTheDark(dt);
    fly(state, held ? { ...input, thrust: false, brake: true, ...watch() } : ends ? { ...input, ...steer, thrust: false, brake: true } : { ...input, ...steer }, dt, { resting: false, wind: weather(), haste: speedNow(state, full) / T.flight.topSpeed[state.grown.roots] });
    if (ship.thrust > 0.5) learned('fly');
    if (Math.abs(ship.yawRate) + Math.abs(ship.pitchRate) > 0.5) state.steered = (state.steered ?? 0) + dt;
    if (state.steered > 0.8) learned('steer');
    if (input.burst && !held && g.startBurst()) learned('burst');
    if (input.pulse && !held) g.startPulse();
    give(dt, input, held ? false : tend(dt, input.give), ends);
    g.gatherMotes(dt);
    if (!state.echo) bump();
    g.tickThings(dt);
    g.tickPulse(dt);
    if (state.echo) tell(dt, input);
    teach(dt);
    if (state.toSay && (state.toSay.in -= dt) <= 0) { line(state.toSay.id); state.toSay = null; }
    g.useLight(dt);
    state.light = Math.min(state.light, capacity());
    g.moveGleam(dt);
    if (state.done.silent) state.gleam.strength = 0; // now it stands still, and is a place
  }
  const weather = () => state.weather.wind;

  /** The key that gives: into what can take light, or into what there is to do here. Nothing is ever lost into the empty dark. */
  function give(dt, input, used, ends) {
    const { give: now } = state;
    if (!used && !ends && (now.target || !input.give)) { g.giveLight(dt, input); return; }
    const on = ends ? state.end.on : Boolean(used && input.give);
    if (on !== now.on) emit('give', { on });
    Object.assign(now, { on, held: on ? now.held + dt : 0, rate: 0, bud: null, flow: clamp(now.flow + (on ? dt / T.give.swell : -dt / T.give.fadeOut)) });
    if (!on) { const { target } = now; g.giveLight(0, { ...input, give: false }); if (input.give && !target) now.target = null; }
  }

  function faceTheDark(dt) {
    const k = toward(dt, 0.5);
    ship.yaw += turnTo(ship.yaw, 0) * k; // toward -Z, as all of them at the Center
    ship.pitch += (0 - ship.pitch) * k;
    const to = sub(SILENT.center, ship.position);
    ship.position = addScaled(ship.position, to, k);
  }

  let waited = 0;
  function teach(dt) {
    const { lessons } = state.seen;
    const { path, stones, cradle, done } = state;
    const one = (wanted, all) => { for (const id of all) if (id !== wanted) takeBack(id); if (wanted && lessons[wanted] !== 'learned') lesson(wanted); };
    if (state.echo) { one(null, Object.keys(lessons)); return; }
    if (state.time < T.arriving.words && !lessons.steer && !before) return;
    const plants = FRIENDS.map((who) => `plant-${who}`);
    const inCrossing = ['drinks', 'petals', 'thread', 'near', 'takeBack', 'gap', 'petal', ...plants];
    const inFirst = ['stone', 'missed', 'veil', 'window'];
    const inSilent = ['tie', 'loop', 'loose', 'hollow', 'middle'];
    if (!done.crossing) {
      const next = nextFriend(state);
      waited += dt;
      let words = null;
      if (path.lit < 0.35) words = 'drinks';
      else if (path.refused === 'near') words = 'near';
      else if (isPathDone(state)) words = 'petal';
      else if (!next) words = 'gap';
      else if (!lessons.petals || (lessons.petals === 'shown' && waited < 9)) words = 'petals';
      else if (lessons.thread !== 'learned' && path.lanterns.length === 0 && distance(ship.position, LAST_LIGHT) < 700) words = 'thread';
      else words = `plant-${next}`;
      if (words !== 'petals' && lessons.petals === 'shown') learned('petals');
      if (path.lanterns.length && lessons.thread === 'shown') learned('thread');
      one(words, inCrossing);
      return;
    }
    one(null, inCrossing);
    if (!done.first) {
      const here = distance(ship.position, FIRST_HUSK.center) < T.stones.near;
      one(!here || state.toSay ? null : stones.veil >= 1 ? 'window' : caughtAll(state) ? (stones.burst?.seconds < 3 ? null : 'veil') : stones.trail && stones.caught.length < 3 ? 'missed' : stones.now && stones.caught.length < 4 ? 'stone' : null, inFirst);
      return;
    }
    one(null, inFirst);
    if (!done.silent) {
      const near = state.inPlace === 'silent' && distance(ship.position, SILENT.center) < 2400;
      one(!near ? null : isWoven(state) ? (ringShare(state) > 0.97 ? 'hollow' : null) : cradle.loose ? 'loose' : cradle.thread ? (cradle.tied.length < 2 ? 'loop' : null) : 'tie', inSilent);
      return;
    }
    one(state.end.part === 'far' && !state.toSay && state.told > 9 ? 'middle' : null, inSilent);
  }

  /** Steering while the ship is held: it turns to look at what remembers. */
  function watch() {
    if (!state.echo) return { steerX: 0, steerY: 0 };
    const away = sub(at(state.echo.id), ship.position);
    return { steerX: clamp(-turnTo(ship.yaw, yawOf(away)) * T.echo.turn, -1, 1), steerY: clamp((pitchOf(away) - ship.pitch) * T.echo.turn, -1, 1) };
  }

  /** Out of the last of the starlight, through an old arch, and on into the dark. */
  function arrive(dt, input) {
    ship.speed = 64;
    ship.velocity = vec(0, 0, -ship.speed);
    ship.position.z -= ship.speed * dt;
    ship.position.y += (FIRST.y - ship.position.y) * toward(dt, 0.4);
    if (state.since < 9 && !(state.since > 2.5 && input.thrust)) return;
    state.arrived = true;
    setPhase('fly');
    if (!before) { lesson('fly'); lesson('steer'); }
    emit('save');
  }

  // The end ----------------------------------------------------------------------------------------
  function light() {
    state.end.lit = 0;
    state.give.on = false;
    state.give.flow = 0;
    Object.assign(ship, { position: { ...SILENT.center }, velocity: vec(), yaw: 0, pitch: 0, roll: 0 });
    setPhase('after');
    emit('lights');
  }
  function after(dt) {
    const last = state.end.lit;
    state.end.lit += dt;
    ship.velocity = vec();
    ship.speed = ship.thrust = 0;
    if (last < T.last.alone && state.end.lit >= T.last.alone) emit('resolves');
    if (last < T.last.opens[0] && state.end.lit >= T.last.opens[0]) emit('opens');
    if (last < T.last.chorus && state.end.lit >= T.last.chorus) emit('chorus');
    if (last < T.last.morning[0] && state.end.lit >= T.last.morning[0]) emit('morning');
    if (last < T.last.back[0] && state.end.lit >= T.last.back[0]) emit('pullsAway');
    if (state.end.lit > AFTER) becomeSeed();
  }
  function becomeSeed() {
    state.seed = freshSeed();
    for (const part of PARTS) state.grown[part] = 0;
    state.light = T.light.atWaking;
    Object.assign(ship, { position: { ...POD.position }, velocity: vec(), yaw: POD.yaw, pitch: POD.pitch, roll: 0, yawRate: 0, pitchRate: 0, burst: 0, burstRest: 0 });
    setPhase('seed');
    emit('wakes');
  }
  function beASeed(dt, input) {
    const speed = growSeed(state, dt, input, emit);
    state.give.on = false;
    state.give.flow = 0;
    fly(state, { ...input, give: false, burst: false, thrust: input.thrust && state.seed.part === 'free', brake: input.brake || state.seed.part !== 'free' }, dt, { resting: false, wind: vec(), haste: speed });
    if (state.seed.part !== 'free') { ship.position = { ...POD.position }; ship.velocity = vec(); } else { push(SILENT.center, T.last.radius + 30); }
    state.light = Math.max(state.light, capacity() * 0.6);
    if (state.seed.over && !state.over) { state.over = true; emit('over'); }
  }

  // Loading -----------------------------------------------------------------------------------------
  const skip = (place) => {
    state.done[place] = true;
    for (const { id, place: where } of THINGS) if (where === place) thing(id).awake = true;
    if (place === 'crossing') state.path = { ...freshPath(), lanterns: finishedPath(), reached: PETALS.length };
    if (place === 'first') state.stones = { ...freshStones(), caught: STONES.map((_, i) => i), veil: 1 };
    if (place === 'silent') state.cradle = { ...freshCradle(), tied: GROUPS.map((_, i) => ({ i, since: 1000, line: [] })) };
  };
  if (save) {
    g.restore(save, MINE);
    for (const { id, place } of THINGS) if (thing(id).awake && !state.done[place]) Object.assign(thing(id), { awake: false, given: 0 }); // left in the middle of its scene: it is told again
    state.path = { ...freshPath(), lanterns: state.path.lanterns, reached: state.path.reached };
    state.stones = { ...freshStones(), caught: state.stones.caught, veil: state.stones.veil >= 1 ? 1 : 0 };
    state.cradle = { ...freshCradle(), tied: state.cradle.tied };
    state.end = { ...freshEnd(), sunk: state.end.sunk, asked: state.end.asked, part: state.end.sunk ? 'free' : 'far' };
    if (state.arrived) {
      state.phase = 'fly';
      const back = state.end.sunk ? { position: addScaled(SILENT.center, normalize(vec(0, 0.15, 1)), 420), yaw: 0 } : backAt();
      Object.assign(ship, { position: back.position, yaw: back.yaw, pitch: 0, velocity: vec() });
      state.place = !state.done.crossing ? 'crossing' : !state.done.first ? 'first' : 'silent';
      state.light = Math.max(state.light, capacity() * 0.6);
    }
  }
  if (start && start in STARTS) {
    for (const id of OLD_LESSONS) state.seen.lessons[id] = 'learned';
    if (start !== 'crossing') {
      state.phase = 'fly';
      state.arrived = true;
      const order = ['crossing', 'first', 'silent', 'end', 'after', 'seed'];
      for (const place of order.slice(0, Math.min(3, order.indexOf(start)))) skip(place);
      state.place = start === 'first' ? 'first' : 'silent';
      const back = backAt();
      const from = start === 'first' || start === 'silent' ? { position: addScaled(back.position, facing(back.yaw, 0), -500), yaw: back.yaw } : { position: addScaled(SILENT.center, normalize(vec(0, 0.2, 1)), 700), yaw: 0 };
      Object.assign(ship, { position: from.position, yaw: from.yaw, velocity: vec() });
      ship.pitch = pitchOf(sub(CENTERS[state.place], ship.position)) * 0.8;
      state.gleam.direction = facing(ship.yaw, 0);
      state.told = 100;
      if (start === 'after' || start === 'seed') { Object.assign(state.end, { part: 'gives', sunk: true, asked: true, held: start === 'after' ? T.last.whole - 9 : T.last.whole + T.last.hush, sung: 7, here: 1 }); ship.position = { ...SILENT.center }; ship.yaw = ship.pitch = 0; }
      if (start === 'seed') { state.end.lit = AFTER; becomeSeed(); }
      state.light = capacity();
    }
  }

  seem();

  return {
    chapter: 3, state, events: g.events, things: g.byId, isReady: (id) => g.isReady(g.byId.get(id)), isFinished: () => state.over,
    capacity, size: g.size,
    tally: () => {
      if (state.echo || state.phase !== 'fly') return null;
      if (!state.done.crossing) return { done: state.path.lanterns.length, of: FRIENDS.length };
      if (!state.done.first) return state.inPlace === 'first' && !caughtAll(state) ? { done: state.stones.caught.length, of: STONES.length } : null;
      if (!state.done.silent) return state.inPlace === 'silent' && !isWoven(state) ? { done: state.cradle.tied.length, of: GROUPS.length } : null;
      return null;
    },
    nextStep: () => goalOf(state), isOver: () => state.over,
    step: inSteps(once),
    // Once my star has lit, the story is told: whoever leaves then comes back to a chapter that is over.
    save: () => ({ ...g.keep(MINE), ended: ['after', 'seed'].includes(state.phase), cradle: { tied: state.cradle.tied.map(({ i, since, line: thread }) => ({ i, since, line: thread.filter((_, k) => k % 3 === 0) })) } }),
  };
}

