// The rules of Chapter 1: what the ship, its light and every place do from moment to
// moment. No Three.js, sound or page here, so Node can play the whole chapter. What it shares
// with Chapter 2 (light, Give, resting, growing) is in core.js.
//
// `createGame({ save, start })` returns `{ state, step(dt, input), events, save() }`.
// `input` is `{ steerX, steerY, thrust, brake, give, burst, pulse }`: steering from -1 to 1
// (right and up), held keys as true or false, `burst` and `pulse` true for the one step in
// which they are pressed. At a shelter a short tap of `give` moves on to the next bud.
// `events` collects what happened, as `{ type, ... }`; whoever draws or plays sound empties it.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { ECHOES } from './echoes.js';
import { createCore, inSteps } from './core.js';
import { sizeOf } from './growth.js';
import { fly } from './flight.js';
import { CENTERS, CLIFFS, FACES, GROWS, HUSK, ICE, MOON, MOTES, PLACES, REACH, SOLID, SPIRES, STAR, STARTS, THINGS } from './map.js';
import { clamp, facing, mix, nearestOn, pitchOf, smooth, toward, turnTo, yawOf } from './math.js';
import { flowersOf, goalOf, isOver, nextStep, tallyOf } from './path.js';
import { AWAKE } from './waking.js';
import { endOf, freshGlass, GARDEN, isDark, moveGlass, restoreGlass } from './glass.js';
import { freshRace, isRacing, moveRace, startOf } from './race.js';
import { stormAt, windAt } from './weather.js';

const SHARDS_AT = THINGS.filter(({ kind }) => kind === 'shard');
const SEEDS = ['moon-seed-1', 'moon-seed-2'];

export function createGame({ save = null, start = null, seed = 1842 } = {}) {
  const g = createCore({
    things: THINGS, motes: MOTES, faces: FACES, centers: CENTERS, reach: REACH, first: vec(0, 0, -34), firstPlace: 'husk',
    finished: ({ done }) => PLACES.every((place) => done[place]), size: sizeOf,
    goal: ({ finished: all }) => goalOf(state, all()),
    isReady(_, entry, now) {
      // What a lost ship remembers can be seen again.
      if (now.awake && (entry.kind === 'lost' || (entry.kind === 'garden' && state.done.moon))) return !g.isHeld() && !state.rest.at;
      if (entry.kind === 'star' && !finished()) return false;
      if (entry.kind === 'shard') return isDark(state) && !now.awake; // one that shines is turned instead (glass.js)
      if (entry.id === GARDEN && !now.awake) return isDark(state) && endOf(state) !== GARDEN;
      return undefined;
    },
    woke(_, entry) {
      if (entry.kind === 'lost') remember(entry);
      if (entry.kind === 'garden') { state.safe = entry.id; line('garden'); remember(entry); }
      if (entry.kind === 'seed' && SEEDS.every((id) => thing(id).awake)) remember(BY_ID.get(SEEDS[0])); // the first waits for the other
      if (entry.kind === 'star') setPhase('blaze');
    },
    again: (_, entry) => remember(entry),
    // Of the canyon and the glass nothing more must be shown than what they show themselves.
    isBusy: () => isRacing(state) || state.race.caught !== null || Boolean(state.glass.turning),
    waitsFor(_, { id, kind }) {
      if (startOf(state, id)) return [startOf(state, id)];
      if (id === 'ring-lost' && flowersOf(state).missing > 0) return flowersOf(state).asleep;
      if (kind === 'seed' && isDark(state)) return [GARDEN];
      return kind === 'shard' || id === GARDEN ? [endOf(state)] : null; // only what the star sends stays there
    },
    passOn: (_, from, to) => passOn(from, to),
    drain(_, base, lamps) {
      const { weather } = state;
      let drain = base;
      drain += weather.storm * T.storm.drain * (1 - T.shield.storm[state.grown.shield]) * (isRacing(state) ? T.race.drain : 1);
      drain += weather.dark * T.moon.drain * (1 - T.moon.lampSaves * lamps);
      drain += weather.heat * T.star.drain * (1 - T.shield.heat[state.grown.shield]);
      return drain;
    },
    isFarOut: (position) => length(position) > T.light.farOut,
  }, { seed });
  const { state, ship, byId: BY_ID, random, emit, thing, capacity, finished, mercy, push, spend, setPhase, line, lesson, learned, takeBack, grow, settle } = g;
  Object.assign(state, {
    phase: 'husk', // inside the shell. Later 'fly', 'dormant', 'blaze' (the star's last light), 'dark' (after it) and 'end'
    done: { ring: false, storm: false, moon: false },
    crack: 0,
    strike: null, // { position, seconds, struck }
    nextStrike: 2,
    race: freshRace(), // through the storm: race.js
    glass: freshGlass(), // the light on the Dark Moon: glass.js
  });
  Object.assign(ship.position, HUSK.center);

  // Moments ------------------------------------------------------------------
  function finish(place) {
    if (state.done[place]) return;
    state.done[place] = true;
    grow(GROWS[place], T.growth.seconds);
    state.light = Math.max(state.light, capacity()); // what I am given there is enough for the way to the next world
    emit('finished', { place });
    emit('save');
  }

  /** A lost ship, or the garden, shows what happened to it. */
  function remember(entry) {
    state.echo = { id: entry.id, seconds: -(ECHOES[entry.id].lead ?? T.echo.lead), first: !state.done[entry.place] };
    state.give.spent = true;
    state.strike = null;
    emit('echo', { id: entry.id });
  }

  /** What cannot keep my light yet sends it on to what it waits for. */
  function passOn(from, to) {
    thing(from).given = 0;
    state.give.spent = true;
    emit('passed', { from, to });
    if (from.startsWith('storm-')) { takeBack('through'); lesson('through'); return; }
    if (from.startsWith('glass-') || from === GARDEN) { takeBack('dark'); lesson('dark'); return; }
    if (from !== 'ring-lost') return;
    if (state.seen.lessons.flowers === 'learned') delete state.seen.lessons.flowers;
    lesson('flowers');
  }

  // Places -------------------------------------------------------------------
  function feelWeather(dt) {
    const { weather } = state;
    const p = ship.position;
    let place = 'husk';
    let nearest = Infinity;
    for (const id of Object.keys(CENTERS)) {
      const share = distance(p, CENTERS[id]) / REACH[id];
      if (share < 1 && share < nearest) { nearest = share; place = id; }
    }
    if (nearest < 1 && place !== state.place) { state.place = place; emit('place', { place }); }
    state.inPlace = nearest < 1 ? place : null;
    g.nameArea(state.inPlace, nearest);
    weather.storm = stormAt(p, THINGS.filter(({ id }) => id.startsWith('storm-') && (id === 'storm-lost' || thing(id).awake || BY_ID.get(id).kind === 'shelter')))
      * (state.done.storm ? T.storm.after : 1);
    weather.wind = windAt(p, state.time, weather.storm * (isRacing(state) ? T.race.wind : 1));
    weather.dark = 1 - smooth(MOON.dark * 0.82, MOON.dark, distance(p, MOON.center));
    const toStar = distance(p, STAR.center);
    weather.heat = (1 - smooth(STAR.heat * 0.86, STAR.heat, toStar)) * (thing('star').awake ? 0 : 1);
    // Until it is ready, the wind of the star turns the ship away.
    if (!finished()) {
      const push = 1 - smooth(1500, STAR.reach, toStar);
      weather.wind = addScaled(weather.wind, normalize(sub(p, STAR.center)), push * T.star.windOut);
    } else if (toStar < STAR.reach && state.phase === 'fly') line('star');
    if (state.echo || state.growing) { weather.wind = vec(); state.strike = null; } // nothing may disturb these
    else if (weather.storm > 0.4 && !isRacing(state)) strike(dt);
    else if (state.strike) state.strike = null;
  }

  function strike(dt) {
    const S = T.storm;
    if (!state.strike) {
      state.nextStrike -= dt;
      if (state.nextStrike > 0) return;
      // A little ahead, so that a straight line is the only wrong answer.
      const lead = addScaled(ship.position, ship.velocity, S.warning * (0.8 + 0.5 * random()));
      const off = addScaled(vec((random() - 0.5) * 70, (random() - 0.5) * 40, (random() - 0.5) * 70), facing(ship.yaw, ship.pitch), S.strikeAhead);
      state.strike = { position: add(lead, off), seconds: 0, struck: false };
      emit('warning', { position: state.strike.position });
      return;
    }
    const now = state.strike;
    now.seconds += dt;
    if (!now.struck && now.seconds >= S.warning) {
      now.struck = true;
      const away = sub(ship.position, now.position);
      const far = length(away);
      const hit = far < S.strikeReach;
      if (hit) {
        spend(S.strikeCost * mercy() * (1 - T.shield.storm[state.grown.shield]));
        ship.velocity = addScaled(ship.velocity, normalize(far > 0.1 ? away : vec(0, 1, 0)), S.strikePush);
      }
      emit('strike', { position: now.position, hit });
    }
    if (now.seconds > S.warning + 0.5) {
      state.strike = null;
      state.nextStrike = mix(...S.strikeEvery, random());
    }
  }

  /** Keep the ship out of anything solid. */
  function bump() {
    for (const { center, radius } of SOLID) push(center, radius);
    if (state.place === 'ring') for (const { position, radius } of ICE) push(position, radius * 0.9);
    if (state.place === 'moon') {
      for (const { foot, tip, radius } of CLIFFS) push(nearestOn(foot, tip, ship.position), radius * 0.85);
      for (const { position } of SHARDS_AT) push(position, 13);
      for (const { foot, tip, radius } of SPIRES) {
        if (Math.abs(foot.x - ship.position.x) > 120 || Math.abs(foot.z - ship.position.z) > 120) continue;
        push(nearestOn(foot, tip, ship.position), radius * 0.7);
      }
    }
  }

  function live(dt, input) {
    g.tickThings(dt);
    g.tickPulse(dt);
    g.remind(dt);
    if (state.echo) {
      const { id, first } = state.echo;
      const { seconds, cues, ends } = ECHOES[id];
      const before = state.echo.seconds;
      state.echo.seconds += dt;
      const now = state.echo.seconds;
      for (const cue of cues) {
        if (cue.at <= before || cue.at > now) continue;
        emit('cue', { id, ...cue });
        if (cue.cue === 'still') { for (const seed of SEEDS) thing(seed).still = true; emit('still'); }
      }
      const spark = first && ends ? T.echo.spark : 0;
      if (before < seconds && now >= seconds && spark) emit('spark', { id });
      // Once it is over, its last spark crosses to me. Seen again, it may be left at any time.
      if (now >= seconds + spark || (!first && now > 1 && input.thrust)) {
        state.echo = null;
        emit('echoed', { id });
        if (ends) finish(ends);
      }
    }
    g.tickGrowing(dt);
  }

  // One step -------------------------------------------------------------------
  function once(dt, input) {
    state.time += dt;
    state.since += dt;
    if (state.phase !== 'end') state.played += dt;
    if (state.phase === 'husk') { inHusk(dt, input); return; }
    if (state.phase === 'dormant') { g.dormant(dt); return; }
    if (state.phase === 'blaze' || state.phase === 'dark' || state.phase === 'end') { ending(dt, input); return; }

    feelWeather(dt);
    const resting = g.rest(dt, input);
    const held = g.isHeld();
    const carry = moveRace(g, dt);
    input = moveGlass(g, dt, input);
    if (state.race.caught !== null) { g.moveGleam(dt); return; } // the storm has me for a moment
    fly(state, held ? { ...input, thrust: false, brake: true, ...watch() } : input, dt, {
      resting, wind: state.weather.wind, carry,
    });
    if (ship.thrust > 0.5 && state.time > 1) learned('fly');
    if (Math.abs(ship.yawRate) + Math.abs(ship.pitchRate) > 0.5) state.turned = (state.turned ?? 0) + dt;
    if (state.turned > 0.8) learned('steer');
    if (input.burst && !held && g.startBurst()) learned('burst');
    if (input.pulse && !held && g.startPulse()) learned('pulse');
    if (!input.holds) g.giveLight(dt, input);
    if (state.phase !== 'fly') return; // the star has everything now
    g.gatherMotes(dt);
    bump();
    live(dt, input);
    if (isRacing(state)) state.light = Math.max(state.light, T.race.spare); // here only the storm can end a run
    g.useLight(dt);
    g.feelFull(dt);
    g.moveGleam(dt);
    if (state.give.target && state.light > 12) lesson('give');
    teachWaking(dt);
  }

  /** Steering while the ship is held: it turns to look at the lost ship that remembers. */
  function watch() {
    if (!state.echo) return { steerX: 0, steerY: 0 };
    const away = sub(BY_ID.get(state.echo.id).position, ship.position);
    return {
      steerX: clamp(-turnTo(ship.yaw, yawOf(away)) * T.echo.turn, -1, 1),
      steerY: clamp((pitchOf(away) - ship.pitch) * T.echo.turn, -1, 1),
    };
  }

  /** Nobody can know that a wreck, or a star, may be given light, so beside one the words come back until one was woken. */
  function teachWaking(dt) {
    const { beside } = state;
    const id = THINGS.find((entry) => (entry.kind === 'lost' || (entry.kind === 'star' && finished() && thing('star').given === 0))
      && !thing(entry.id).awake && distance(entry.position, ship.position) < T.things[entry.kind].range)?.id ?? null;
    beside.seconds = id === beside.id ? beside.seconds + dt : 0;
    if (id !== beside.id && !id) { // flown past: take the words away, and offer them again
      takeBack('wake');
    }
    beside.id = id;
    if (id && beside.seconds > T.echo.teach && !state.give.on && state.seen.lessons.give === 'learned') lesson('wake');
  }

  /** Inside the shell: hold to push, and it cracks in stages. */
  function inHusk(dt, input) {
    g.nameArea('husk', 0);
    if (state.time > 0.4) line('waking');
    ship.yawRate += (-input.steerX * 0.4 - ship.yawRate) * toward(dt, 4);
    ship.pitchRate += (input.steerY * 0.3 - ship.pitchRate) * toward(dt, 4);
    ship.yaw = clamp(ship.yaw + ship.yawRate * dt, -0.5, 0.5);
    ship.pitch = clamp(ship.pitch + ship.pitchRate * dt, -0.35, 0.35);
    if (state.since < AWAKE) return;
    lesson('fly');
    const pushing = input.thrust;
    ship.thrust += ((pushing ? 1 : 0) - ship.thrust) * toward(dt, 5);
    const before = Math.floor(state.crack * T.husk.cracks);
    if (pushing) state.crack = Math.min(1, state.crack + dt / T.husk.pushSeconds);
    // It strains forward against the shell.
    const strain = pushing ? 2.5 + 3.5 * state.crack : 0;
    ship.position.z += (-strain - ship.position.z) * toward(dt, 3);
    const after = Math.floor(state.crack * T.husk.cracks);
    if (after > before && state.crack < 1) emit('crack', { step: after });
    if (state.crack >= 1) {
      ship.velocity = scale(facing(ship.yaw, ship.pitch), T.husk.kick);
      learned('fly');
      setPhase('fly');
      emit('hatch');
      lesson('steer');
    }
  }

  /** The star's last light, the dark after it, and the gleam of the next chapter. */
  function ending(dt, input) {
    const S = T.star;
    thing('star').since += dt;
    state.give.on = false;
    state.give.flow = Math.max(0, state.give.flow - dt / 1.5);
    state.weather.heat = 0;
    const away = normalize(sub(ship.position, STAR.center));
    state.gleam.strength *= Math.exp(-dt * 1.5);
    if (state.phase === 'blaze') {
      // It pushes the ship gently back, and gives a little of the light back.
      ship.velocity = add(scale(ship.velocity, Math.exp(-dt * 1.4)), scale(away, dt * S.push * smooth(0.4, 3, state.since)));
      state.light = Math.min(capacity(), state.light + dt * 6);
      if (state.since > S.blaze) setPhase('dark');
    } else {
      ship.velocity = scale(ship.velocity, Math.exp(-dt * 0.35));
      if (state.phase === 'dark') {
        if (state.since > S.dark) ship.velocity = addScaled(ship.velocity, facing(ship.yaw, ship.pitch), dt * 5);
        if (state.since > S.line) line('end');
        if (state.since > S.dark + S.end) { setPhase('end'); emit('save'); }
      } else {
        const { push, flies } = T.finale;
        ship.velocity = addScaled(ship.velocity, facing(ship.yaw, ship.pitch), dt * push * smooth(0.5, 4, state.since));
        if (state.since > flies && !state.over) { state.over = true; emit('over'); }
      }
    }
    ship.position = addScaled(ship.position, ship.velocity, dt);
    // The next chapter was always there, beside the star, and hidden only by its light. It never moves.
    const ahead = scale(away, -1);
    if (!state.far && state.phase === 'dark') {
      const left = normalize(cross(vec(0, 1, 0), ahead));
      const side = normalize(add(scale(left, 0.87), scale(cross(ahead, left), 0.5)));
      const angle = Math.asin(Math.min(1, STAR.radius / distance(ship.position, STAR.center))) + S.beside;
      state.far = add(scale(ahead, Math.cos(angle)), scale(side, Math.sin(angle)));
    }
    if (state.phase === 'dark') state.dawn = smooth(...S.eyes, state.since);
    if (state.far) {
      state.gleam.direction = state.far;
      state.gleam.goal = 'far';
      state.gleam.strength = Math.max(state.gleam.strength, 0.8 * smooth(0.75, 1, state.dawn));
    }
    // The ship turns to it slowly, and wholly when it leaves.
    const turned = state.phase === 'end' ? 1 : state.phase === 'dark' ? 0.72 * smooth(S.dark, S.dark + 9, state.since) : 0;
    const look = turned ? normalize(add(scale(ahead, 1 - turned), scale(state.far, turned))) : ahead;
    const k = toward(dt, state.phase === 'blaze' ? 1.2 : 0.5);
    ship.yaw += turnTo(ship.yaw, yawOf(look)) * k;
    ship.pitch += (pitchOf(look) - ship.pitch) * k;
    ship.roll += (0 - ship.roll) * k;
    ship.yawRate = ship.pitchRate = 0;
    ship.speed = length(ship.velocity);
    ship.thrust += ((state.phase === 'end' ? 1 : state.phase === 'dark' && state.since > S.dark ? 0.35 : 0) - ship.thrust) * toward(dt, 1);
    void input;
  }

  // Loading --------------------------------------------------------------------
  if (save) {
    g.restore(save);
    state.race.through = [...save.through ?? []];
    // A chapter left in the middle of an echo or of the seeds going still picks up after it.
    for (const { id, place, kind } of THINGS) {
      if (thing(id).awake && kind === 'lost') state.done[place] ||= true;
    }
    if (SEEDS.every((id) => thing(id).awake)) { state.done.moon ||= true; for (const id of SEEDS) thing(id).still = true; }
    for (const place of PLACES) if (state.done[place] && !state.grown[GROWS[place]]) state.grown[GROWS[place]] = 1;
    // Left while the star blazed: a little more light, and its moment can be seen again.
    if (thing('star').awake) Object.assign(thing('star'), { awake: false, given: T.things.star.needs - 18, since: 0 });
    if (save.hatched) {
      state.phase = 'fly';
      state.crack = 1;
      if (state.safe) settle(state.safe);
      else ship.position = vec(0, 0, -34);
      state.light = Math.max(state.light, capacity() * 0.4);
    }
  }
  if (start && start !== 'husk') {
    state.phase = 'fly';
    state.crack = 1;
    for (const id of ['fly', 'steer', 'give', 'slow', 'strengthen']) state.seen.lessons[id] = 'learned';
    state.seen.lines.waking = true;
    if (start === 'star') {
      for (const place of PLACES) { state.done[place] = true; state.grown[GROWS[place]] = 1; }
      state.grown.leaves = 1;
      Object.assign(state.seen.lines, { growth: true, garden: true });
      Object.assign(state.seen.lessons, { burst: 'learned' });
      for (const id of ['husk-shelter', 'storm-1', 'storm-2', 'storm-4', 'storm-3']) thing(id).awake = true;
      settle('storm-3');
      ship.position = addScaled(STAR.center, normalize(sub(BY_ID.get('star-shelter').position, STAR.center)), STAR.reach + 160);
      ship.yaw = 0;
      lesson('pulse');
    } else {
      thing('husk-shelter').awake = true;
      state.safe = 'husk-shelter';
      settle('husk-shelter');
      const target = BY_ID.get(STARTS[start]).position;
      const from = normalize(sub(ship.position, target));
      ship.position = addScaled(target, from, 330);
      const look = scale(from, -1);
      ship.yaw = yawOf(look);
      ship.pitch = pitchOf(look);
    }
    state.rest.at = null;
    state.light = capacity();
  }
  restoreGlass(state, save?.glass);

  return {
    state,
    events: g.events,
    things: BY_ID,
    isReady: (id) => g.isReady(BY_ID.get(id)),
    isFinished: finished,
    capacity,
    size: g.size,
    nextStep: (place) => nextStep(state, place),
    isOver: () => isOver(state),
    tally: () => tallyOf(state),
    step: inSteps(once),
    /** Everything worth keeping, as plain data. */
    save() {
      const kept = g.keep();
      kept.through = [...state.race.through];
      kept.glass = { ...state.glass.aims };
      kept.hatched = state.phase !== 'husk';
      kept.ended = state.phase === 'end';
      return kept;
    },
  };
}
