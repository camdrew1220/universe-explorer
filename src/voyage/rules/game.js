// The rules of Chapter 1: what the ship, its light and every place do from moment to
// moment. No Three.js, sound or page here, so Node can play the whole chapter.
//
// `createGame({ save, start })` returns `{ state, step(dt, input), events, save() }`.
// `input` is `{ steerX, steerY, thrust, brake, give, burst, pulse }`: steering from -1 to 1
// (right and up), held keys as true or false, `burst` and `pulse` true for the one step in
// which they are pressed. At a shelter a short tap of `give` moves on to the next bud.
// `events` collects what happened, as `{ type, ... }`; whoever draws or plays sound empties it.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { ECHOES } from './echoes.js';
import { canStrengthen, capacityOf, sizeOf } from './growth.js';
import { fly } from './flight.js';
import { CENTERS, FACES, GROWS, HUSK, ICE, MOON, MOTES, PARTS, PLACES, REACH, SOLID, SPIRES, STAR, STARTS, THINGS } from './map.js';
import { clamp, createRandom, facing, mix, nearestOn, pitchOf, smooth, toward, turnTo, yawOf } from './math.js';
import { flowersOf, goalOf, isOver, nextStep } from './path.js';
import { stormAt, windAt } from './weather.js';

const STEP = 1 / 60;
const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));

function freshState() {
  return {
    time: 0,
    /** 'husk' (inside the shell), 'fly', 'dormant', 'blaze' (the star's last light), 'dark' (after it) or 'end'. */
    phase: 'husk',
    since: 0, // seconds in this phase
    ship: { position: { ...HUSK.center }, velocity: vec(), yaw: 0, pitch: 0, roll: 0, yawRate: 0, pitchRate: 0, burst: 0, burstRest: 0, thrust: 0, brake: 0 },
    light: T.light.atWaking,
    grown: { roots: 0, leaves: 0, shield: 0, blossoms: 0 },
    buds: { roots: 0, leaves: 0, shield: 0, blossoms: 0 }, // light poured into the next level so far
    things: Object.fromEntries(THINGS.map(({ id, hidden = false, stock }) => [id, { given: 0, awake: false, hidden, stock, since: 0, still: false, called: 0 }])), // `called`: seconds it goes on glowing after a pulse
    motes: MOTES.map((position) => ({ position: { ...position }, gone: 0, pulled: false })),
    done: { ring: false, storm: false, moon: false },
    safe: null, // the last shelter
    mercy: 0, // times the light ran out since something new woke
    crack: 0,
    far: null, // the way to the far galaxy at the very end, and how much of it can be seen
    dawn: 0,
    over: false, // the picture goes dark
    give: { on: false, flow: 0, rate: 0, held: 0, target: null, bud: null, spent: false }, // `spent`: the key must be let go first
    beside: { id: null, seconds: 0 }, // a lost ship in reach that still sleeps
    rest: { at: null, seconds: 0, choice: 0 },
    pulse: { age: Infinity, from: vec(), reach: 0, calls: 0, rest: 0 },
    echo: null, // { id, seconds }
    visit: { id: null, low: false, rested: false }, // the shelter whose light I am in, and how I came there
    growing: null, // { part, seconds, length, level }
    strike: null, // { position, seconds, struck }
    nextStrike: 2,
    gleam: { direction: vec(0, 0, -1), strength: 0, goal: null },
    place: 'husk',
    area: null, // where I am, for the name on the screen; null between the places
    weather: { storm: 0, heat: 0, dark: 0, wind: vec() },
    seen: { lines: {}, lessons: {} },
    idle: 0, // seconds since something woke or the pulse was used
    played: 0,
  };
}

/** What is worth keeping between visits. */
const KEEP = ['light', 'grown', 'buds', 'done', 'safe', 'mercy', 'seen', 'played'];

const SEEDS = ['moon-seed-1', 'moon-seed-2'];
/** The flowers that only the pulse can find. */
const isGift = ({ kind, hidden }) => kind === 'blossom' && Boolean(hidden);

export function createGame({ save = null, start = null, seed = 1842 } = {}) {
  const state = freshState();
  const events = [];
  const random = createRandom(seed);
  const emit = (type, details = {}) => events.push({ type, ...details });
  const { ship } = state;

  // Lookups ------------------------------------------------------------------
  const thing = (id) => state.things[id];
  const capacity = () => capacityOf(state);
  const size = () => sizeOf(state);
  const finished = () => PLACES.every((place) => state.done[place]);

  /** Can this be given light now? */
  function isReady(entry) {
    const now = thing(entry.id);
    // What a lost ship remembers can be seen again.
    if (now.awake && (entry.kind === 'lost' || (entry.kind === 'garden' && state.done.moon))) return !state.echo && !state.growing && !state.rest.at;
    if (now.awake || now.hidden || now.still) return false;
    if (entry.kind === 'star') return finished();
    return true;
  }

  // Moments ------------------------------------------------------------------
  function setPhase(phase) {
    state.phase = phase;
    state.since = 0;
    emit('phase', { phase });
  }
  function line(id) {
    if (state.seen.lines[id]) return;
    state.seen.lines[id] = true;
    emit('line', { id });
  }
  function lesson(id) {
    if (state.seen.lessons[id]) return;
    state.seen.lessons[id] = 'shown';
    emit('lesson', { id });
  }
  function learned(id) {
    if (state.seen.lessons[id] === 'learned') return;
    const shown = state.seen.lessons[id];
    state.seen.lessons[id] = 'learned';
    if (shown) emit('learned', { id });
  }
  /** Words that no longer fit here go away, and come back the next time they do. */
  function takeBack(id) {
    if (state.seen.lessons[id] !== 'shown') return;
    emit('learned', { id });
    delete state.seen.lessons[id];
  }
  function grow(part, seconds) {
    state.grown[part] = Math.min(T.growth.most, state.grown[part] + 1);
    state.growing = { part, seconds: 0, length: seconds, level: state.grown[part] };
    emit('grow', { part, level: state.grown[part], big: seconds >= T.growth.seconds });
  }
  function finish(place) {
    if (state.done[place]) return;
    state.done[place] = true;
    grow(GROWS[place], T.growth.seconds);
    state.light = Math.max(state.light, capacity()); // what I am given there is enough for the way to the next world
    emit('finished', { place });
    emit('save');
  }
  function goDormant() {
    state.light = 0;
    state.mercy += 1;
    state.give.target = state.give.bud = null;
    state.strike = null;
    setPhase('dormant');
    emit('dormant');
  }

  /** Put the ship in its safe place, facing the way on. */
  function settle(id) {
    const { position } = BY_ID.get(id);
    ship.velocity = vec();
    ship.burst = ship.yawRate = ship.pitchRate = ship.roll = 0;
    state.place = BY_ID.get(id).place;
    const goal = goalOf(state, finished());
    const direction = goal ? normalize(sub(goal.position, position)) : vec(0, 0, -1);
    ship.yaw = yawOf(direction);
    ship.pitch = clamp(pitchOf(direction), -0.5, 0.5);
    if (id in FACES) { // in front of the arch, looking through it, from the side that is nearer to the way on
      const turned = Math.abs(turnTo(FACES[id], ship.yaw)) > Math.PI / 2;
      ship.yaw = FACES[id] + (turned ? Math.PI : 0);
      ship.pitch = 0;
    }
    ship.position = id in FACES ? addScaled(position, facing(ship.yaw, 0), -T.rest.before) : { ...position };
    state.gleam.direction = direction;
    Object.assign(state.rest, { at: id, seconds: 0 });
  }

  // Light --------------------------------------------------------------------
  function spend(amount) {
    state.light -= amount;
  }

  function wake(entry) {
    const now = thing(entry.id);
    now.awake = true;
    now.given = T.things[entry.kind].needs;
    now.since = 0;
    state.mercy = 0;
    emit('wake', { id: entry.id, kind: entry.kind, place: entry.place });
    state.idle = 0;
    takeBack('seek');
    if (entry.kind === 'blossom') learned('flowers');
    if (isGift(entry)) { // found with the pulse: it grows one part of my choice, for nothing
      now.stock = 1;
      state.give.spent = true;
      learned('found');
      if (PARTS.some((part) => canStrengthen(state, part))) lesson('gift');
    }
    if (entry.kind === 'shelter') {
      state.safe = entry.id;
      state.give.spent = true; // so that nobody grows something without meaning to
      lesson('slow');
    }
    if (entry.kind === 'lost') remember(entry);
    if (entry.kind === 'garden') { state.safe = entry.id; line('garden'); remember(entry); }
    if (entry.kind === 'seed' && SEEDS.every((id) => thing(id).awake)) remember(BY_ID.get(SEEDS[0])); // the first waits for the other
    if (entry.kind === 'star') setPhase('blaze');
    if (entry.kind !== 'star') emit('save');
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
    if (from !== 'ring-lost') return;
    if (state.seen.lessons.flowers === 'learned') delete state.seen.lessons.flowers;
    lesson('flowers');
  }

  /** The nearest thing in reach and roughly ahead that still needs light. */
  function chooseTarget() {
    const ahead = facing(ship.yaw, ship.pitch);
    let best = null;
    for (const entry of THINGS) {
      if (!isReady(entry)) continue;
      const away = sub(entry.position, ship.position);
      const far = length(away);
      if (far > T.things[entry.kind].range) continue;
      const inLine = far < 12 ? 1 : dot(away, ahead) / far;
      if (inLine < T.give.lineUp - 0.5 * (state.give.target === entry.id ? 1 : 0) && far > 30) continue;
      const score = far * (1.6 - inLine) + (thing(entry.id).awake ? 1e4 : 0); // sleepers first
      if (!best || score < best.score) best = { id: entry.id, score };
    }
    return best?.id ?? null;
  }

  function budsHere() {
    const at = state.rest.at;
    if (!at || state.rest.seconds < 0.8 || thing(at).stock <= 0) return [];
    return PARTS.filter((part) => canStrengthen(state, part));
  }

  function giveLight(dt, input) {
    const { give } = state;
    if (!input.give) give.spent = false;
    const wanted = input.give && !give.spent && !state.growing && !state.echo;
    if (wanted && !give.on) emit('give', { on: true });
    if (!wanted && give.on) emit('give', { on: false });
    // At a shelter, a tap moves on to the next bud and holding pours light into it.
    const buds = budsHere();
    if (!wanted && give.on && !give.target && buds.length && give.held < T.rest.tap) { state.rest.choice = (state.rest.choice + 1) % buds.length; emit('choose'); }
    give.held = wanted ? give.held + dt : 0;
    give.on = wanted;
    give.flow = wanted ? Math.min(1, give.flow + dt / T.give.swell) : Math.max(0, give.flow - dt / T.give.fadeOut);
    let target = chooseTarget();
    if (state.rest.at && buds.length && isGift(BY_ID.get(state.rest.at)) && target && thing(target).awake) target = null;
    if (!wanted) { give.target = target; give.bud = null; give.rate = 0; return; }
    give.target = target;
    if (!target && buds.length && give.held < T.rest.tap) { give.bud = null; give.rate = give.flow = 0; return; }
    give.bud = !target && buds.length ? buds[state.rest.choice % buds.length] : null;
    const rate = give.target || give.bud ? mix(T.give.slow, T.give.fast, smooth(0, 1, give.flow)) : T.give.intoNothing * give.flow;
    give.rate = rate;
    let amount = Math.min(rate * dt, state.light);
    if (give.target) {
      const entry = BY_ID.get(give.target);
      const now = thing(entry.id);
      const { needs } = T.things[entry.kind];
      if (entry.kind === 'star') amount = Math.min(amount, Math.max(0, state.light - T.star.spare));
      learned('give');
      if (now.awake) { // a lost ship, once more
        now.again = (now.again ?? 0) + amount;
        spend(amount);
        if (now.again >= T.echo.again) { now.again = 0; remember(entry); }
        return;
      }
      if (entry.kind === 'lost' || entry.kind === 'star') learned('wake');
      const waitsFor = entry.id === 'ring-lost' && flowersOf(state).missing > 0 ? flowersOf(state).asleep : entry.kind === 'seed' && !thing('moon-garden').awake ? ['moon-garden'] : null;
      if (waitsFor) { // it cannot keep it yet
        now.given = Math.min(T.ring.passesOn, now.given + amount);
        spend(amount);
        if (now.given >= T.ring.passesOn) passOn(entry.id, waitsFor);
        return;
      }
      amount = Math.min(amount, needs - now.given);
      now.given += amount;
      spend(amount);
      const all = entry.kind === 'star' && now.given >= T.star.enough && state.light <= T.star.spare + 0.01;
      if (now.given >= needs - 1e-6 || all) wake(entry);
    } else if (give.bud) {
      const free = isGift(BY_ID.get(state.rest.at));
      amount = Math.min(free ? rate * dt * T.growth.giftHaste : amount, T.growth.cost - state.buds[give.bud]);
      state.buds[give.bud] += amount;
      if (!free) spend(amount);
      if (state.buds[give.bud] >= T.growth.cost - 1e-6) {
        learned(buds.length > 1 ? 'pick' : 'strengthen');
        state.buds[give.bud] = 0;
        give.spent = true;
        thing(state.rest.at).stock -= 1;
        grow(give.bud, T.growth.strengthenSeconds);
        emit('save');
      }
    } else spend(amount);
  }

  /** How strongly lit things shine on the ship here, in light a second. */
  function lightHere() {
    let returns = 0;
    let lamps = 0;
    for (const entry of THINGS) {
      if (!thing(entry.id).awake) continue;
      const kind = T.things[entry.kind];
      const far = distance(entry.position, ship.position);
      if (far >= kind.glow) continue;
      const share = 1 - smooth(kind.glow * 0.55, kind.glow, far);
      returns = Math.max(returns, kind.returns * share);
      if (entry.kind === 'lamp' || entry.kind === 'garden') lamps = Math.max(lamps, share);
    }
    return { returns, lamps };
  }

  const mercy = () => Math.max(1 - T.mercy.most, 1 - T.mercy.each * state.mercy);

  function useLight(dt) {
    const { weather } = state;
    const { returns, lamps } = lightHere();
    let drain = T.light.drain + T.light.thrustDrain * ship.thrust;
    drain += weather.storm * T.storm.drain * (1 - T.shield.storm[state.grown.shield]);
    drain += weather.dark * T.moon.drain * (1 - T.moon.lampSaves * lamps);
    drain += weather.heat * T.star.drain * (1 - T.shield.heat[state.grown.shield]);
    if (length(ship.position) > T.light.farOut) drain += T.light.farDrain;
    drain *= mercy();
    const held = state.echo || state.growing || state.phase !== 'fly' || (state.give.target === 'star' && state.give.on);
    state.light = clamp(state.light + (returns - (held || returns > 2 ? 0 : drain)) * dt, 0, capacity());
    state.shine = returns;
    if (state.light <= 0 && state.phase === 'fly' && !state.echo && !state.growing) goDormant();
  }

  /** Coming to a shelter with little light and resting until there is no more room: that is said, once. Nothing else is. */
  function feelFull() {
    const { visit } = state;
    const near = THINGS.find(({ id, kind, position }) => (kind === 'shelter' || kind === 'garden') && thing(id).awake
      && distance(position, ship.position) < T.things[kind].glow * (visit.id === id ? 1.3 : 1))?.id ?? null;
    if (near !== visit.id) Object.assign(visit, { id: near, low: near !== null && state.light < capacity() * T.rest.low, rested: false });
    if (visit.low && state.rest.at && state.light >= capacity() - 1e-6) { visit.low = false; emit('full'); }
  }

  function gatherMotes(dt) {
    const p = ship.position;
    state.motes.forEach((mote, i) => {
      if (mote.gone > 0) {
        mote.gone -= dt;
        if (mote.gone <= 0) { mote.position = { ...MOTES[i] }; mote.pulled = false; }
        return;
      }
      const away = sub(p, mote.position);
      const far = length(away);
      if (far < T.light.moteReach) mote.pulled = true;
      if (!mote.pulled) return;
      if (far < 4 + length(ship.velocity) * dt) {
        mote.gone = T.light.moteReturns;
        state.light = Math.min(capacity(), state.light + T.light.mote);
        emit('mote', { index: i });
        return;
      }
      const speed = length(ship.velocity) + 46;
      mote.position = addScaled(mote.position, away, Math.min(1, (speed * dt) / far));
    });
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
    nameArea(state.inPlace, nearest);
    weather.storm = stormAt(p, THINGS.filter(({ id }) => id.startsWith('storm-') && (id === 'storm-lost' || thing(id).awake || BY_ID.get(id).kind === 'shelter')))
      * (state.done.storm ? T.storm.after : 1);
    weather.wind = windAt(p, state.time, weather.storm);
    weather.dark = 1 - smooth(MOON.dark * 0.82, MOON.dark, distance(p, MOON.center));
    const toStar = distance(p, STAR.center);
    weather.heat = (1 - smooth(STAR.heat * 0.86, STAR.heat, toStar)) * (thing('star').awake ? 0 : 1);
    // Until it is ready, the wind of the star turns the ship away.
    if (!finished()) {
      const push = 1 - smooth(1500, STAR.reach, toStar);
      weather.wind = addScaled(weather.wind, normalize(sub(p, STAR.center)), push * T.star.windOut);
    } else if (toStar < STAR.reach && state.phase === 'fly') line('star');
    if (state.echo || state.growing) { weather.wind = vec(); state.strike = null; } // nothing may disturb these
    else if (weather.storm > 0.4) strike(dt);
    else if (state.strike) state.strike = null;
  }

  /** Tells each time I come into an area, but not again and again while I drift along its edge. */
  function nameArea(place, share) {
    const now = state.area ? distance(ship.position, CENTERS[state.area]) / REACH[state.area] : Infinity;
    if (place && place !== state.area && (now > 1 || share < now - T.area.nearer)) { state.area = place; emit('entered', { place }); }
    else if (now !== Infinity && now > T.area.leave) state.area = null;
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
    const reach = 2.4 * size();
    const push = (center, radius) => {
      const away = sub(ship.position, center);
      const far = length(away);
      const least = radius + reach;
      if (far >= least) return;
      const out = far > 1e-6 ? scale(away, 1 / far) : vec(0, 1, 0);
      ship.position = addScaled(center, out, least);
      const inward = dot(ship.velocity, out);
      if (inward >= 0) return;
      ship.velocity = addScaled(ship.velocity, out, -inward * (1 + T.flight.bounce));
      if (inward < -14) {
        spend(T.light.bumpCost * clamp(-inward / 60, 0.3, 1.5));
        emit('bump', { force: clamp(-inward / 60) });
      }
    };
    for (const { center, radius } of SOLID) push(center, radius);
    if (state.place === 'ring') for (const { position, radius } of ICE) push(position, radius * 0.9);
    if (state.place === 'moon') {
      for (const { foot, tip, radius } of SPIRES) {
        if (Math.abs(foot.x - ship.position.x) > 120 || Math.abs(foot.z - ship.position.z) > 120) continue;
        push(nearestOn(foot, tip, ship.position), radius * 0.7);
      }
    }
  }

  function live(dt, input) {
    for (const entry of THINGS) {
      const now = thing(entry.id);
      if (now.awake) now.since += dt;
      now.called = Math.max(0, now.called - dt);
      if (now.hidden && entry.kind === 'shelter' && distance(entry.position, ship.position) < 240) { now.hidden = false; emit('revealed', { id: entry.id }); }
    }

    const { pulse } = state;
    pulse.rest = Math.max(0, pulse.rest - dt);
    if (pulse.age * T.pulse.speed < pulse.calls + 60) {
      const before = pulse.age * T.pulse.speed;
      pulse.age += dt;
      const edge = pulse.age * T.pulse.speed;
      for (const entry of THINGS) {
        const now = thing(entry.id);
        const far = distance(entry.position, pulse.from);
        if (now.hidden && far < Math.min(edge, pulse.reach)) {
          now.hidden = false;
          emit('revealed', { id: entry.id });
          if (isGift(entry)) { delete state.seen.lessons.found; lesson('found'); now.called = T.pulse.glow; }
        }
        // Everything that still sleeps answers as the wave passes. The next step answers from any distance.
        const heard = entry.id === state.gleam.goal ? Math.min(far, pulse.calls * 0.9) : far;
        if (isReady(entry) && !now.awake && heard >= before && heard < Math.min(edge, pulse.calls)) { now.called = T.pulse.glow; emit('called', { id: entry.id }); }
      }
    }
    state.idle += dt;
    if (state.idle > T.pulse.remind && state.grown.blossoms && !state.echo && !state.growing && !finished()) { delete state.seen.lessons.seek; state.idle = 0; lesson('seek'); }
    const { position: found } = THINGS.find((entry) => isGift(entry) && !thing(entry.id).hidden && !thing(entry.id).awake) ?? {};
    if (state.seen.lessons.found === 'shown' && (!found || distance(found, ship.position) > T.pulse.calls[1])) takeBack('found');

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
    if (state.growing) {
      state.growing.seconds += dt;
      if (state.growing.seconds >= state.growing.length) {
        const { part, level } = state.growing;
        state.growing = null;
        emit('grown', { part, level });
        line('growth');
        if (part === 'roots' && level === 1) lesson('burst');
        if (part === 'blossoms' && level === 1) lesson('pulse');
      }
    }
  }

  /** Near a shelter a slow ship rests: it stops where it is, fills with light and turns as it likes. Thrust ends it. */
  function rest(dt, input) {
    const { rest: now } = state;
    let here = null;
    for (const { id, kind, position } of THINGS) {
      if (thing(id).awake && (kind === 'shelter' || kind === 'garden' || (isGift(BY_ID.get(id)) && (thing(id).stock > 0 || (now.at === id && state.growing)))) && distance(position, ship.position) < T.rest.radius) here = id;
    }
    const gift = Boolean(here) && isGift(BY_ID.get(here));
    if (here && !gift && state.safe !== here) { state.safe = here; emit('save'); }
    if (!here || input.thrust || state.echo || (state.time < now.again && !input.brake) || (now.at !== here && length(ship.velocity) > (input.brake ? T.rest.brakeSpeed : T.rest.speed))) {
      if (now.at) {
        emit('leave', { id: now.at });
        now.again = state.time + T.rest.again; // letting go of W for a moment on the way out is not a wish to stay
        for (const id of ['strengthen', 'pick']) takeBack(id);
      }
      now.at = null;
      now.seconds = 0;
      return false;
    }
    if (now.at !== here) { now.at = here; now.seconds = 0; emit('rest', { id: here, first: !state.visit.rested }); state.visit.rested = true; learned('slow'); if (gift) learned('gift'); }
    now.seconds += dt;
    const buds = budsHere();
    if (buds.length) {
      now.choice = Math.min(now.choice, buds.length - 1);
      if (gift || state.light > capacity() * 0.6) lesson(buds.length > 1 ? 'pick' : 'strengthen');
    }
    now.buds = buds;
    return true;
  }

  /** Always farther off: the way on. */
  function moveGleam(dt) {
    const { gleam } = state;
    const goal = goalOf(state, finished());
    gleam.goal = goal?.id ?? null;
    let wanted = 0;
    if (goal) {
      const away = sub(goal.position, ship.position);
      const far = length(away);
      const direction = normalize(away);
      const k = toward(dt, T.gleam.turn);
      gleam.direction = normalize(add(scale(gleam.direction, 1 - k), scale(direction, k)));
      wanted = smooth(T.gleam.near * 0.6, T.gleam.near * 1.6, far);
    }
    if (state.echo || state.growing || state.phase !== 'fly') wanted = 0;
    gleam.strength += (wanted - gleam.strength) * toward(dt, 0.9);
  }

  // One step -------------------------------------------------------------------
  function once(dt, input) {
    state.time += dt;
    state.since += dt;
    if (state.phase !== 'end') state.played += dt;
    if (state.phase === 'husk') { inHusk(dt, input); return; }
    if (state.phase === 'dormant') { dormant(dt); return; }
    if (state.phase === 'blaze' || state.phase === 'dark' || state.phase === 'end') { ending(dt, input); return; }

    feelWeather(dt);
    const resting = rest(dt, input);
    const held = Boolean(state.growing || state.echo);
    fly(state, held ? { ...input, thrust: false, brake: true, ...watch() } : input, dt, {
      resting, wind: state.weather.wind,
    });
    if (ship.thrust > 0.5 && state.time > 1) learned('fly');
    if (Math.abs(ship.yawRate) + Math.abs(ship.pitchRate) > 0.5) state.turned = (state.turned ?? 0) + dt;
    if (state.turned > 0.8) learned('steer');
    if (input.burst && !held && startBurst()) learned('burst');
    if (input.pulse && !held && startPulse()) learned('pulse');
    giveLight(dt, input);
    if (state.phase !== 'fly') return; // the star has everything now
    gatherMotes(dt);
    bump();
    live(dt, input);
    useLight(dt);
    feelFull();
    moveGleam(dt);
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

  function startBurst() {
    const level = state.grown.roots;
    if (!level || ship.burstRest > 0 || state.light < T.burst.cost + 1) return false;
    ship.burst = T.burst.seconds[level];
    ship.burstRest = T.burst.rest + ship.burst;
    spend(T.burst.cost);
    emit('burst');
    return true;
  }
  function startPulse() {
    const level = state.grown.blossoms;
    if (!level || state.pulse.rest > 0 || state.light < T.pulse.cost + 1) return false;
    Object.assign(state.pulse, { age: 0, from: { ...ship.position }, reach: T.pulse.reach[level], calls: T.pulse.calls[level], rest: T.pulse.rest });
    state.idle = 0;
    learned('seek');
    spend(T.pulse.cost);
    emit('pulse');
    return true;
  }

  /** Inside the shell: hold to push, and it cracks in stages. */
  function inHusk(dt, input) {
    nameArea('husk', 0);
    if (state.time > 0.4) line('waking');
    ship.yawRate += (-input.steerX * 0.4 - ship.yawRate) * toward(dt, 4);
    ship.pitchRate += (input.steerY * 0.3 - ship.pitchRate) * toward(dt, 4);
    ship.yaw = clamp(ship.yaw + ship.yawRate * dt, -0.5, 0.5);
    ship.pitch = clamp(ship.pitch + ship.pitchRate * dt, -0.35, 0.35);
    if (state.since < T.husk.wakeSeconds) return;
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

  function dormant(dt) {
    const D = T.dormant;
    ship.velocity = scale(ship.velocity, Math.exp(-dt * 0.5));
    ship.position = addScaled(ship.position, ship.velocity, dt);
    ship.pitch += (-0.25 - ship.pitch) * toward(dt, 0.3);
    ship.roll += (0.5 - ship.roll) * toward(dt, 0.25);
    ship.thrust = 0;
    state.give.on = false;
    state.give.flow = 0;
    state.gleam.strength *= Math.exp(-dt * 2);
    if (state.since >= D.fade + D.drift * 0.5 && !state.moved) {
      state.moved = true;
      if (state.safe) settle(state.safe);
      else { // before the first shelter: back beside the shell
        ship.position = vec(0, 0, -34);
        ship.velocity = vec();
        ship.yaw = ship.pitch = ship.roll = 0;
        state.place = 'husk';
      }
      state.motes.forEach((mote, i) => { mote.gone = 0; mote.pulled = false; mote.position = { ...MOTES[i] }; });
      emit('moved');
    }
    if (state.moved) state.light = mix(0, capacity() * T.light.afterDormant, smooth(D.fade + D.drift, D.fade + D.drift + D.wake, state.since));
    if (state.since >= D.fade + D.drift + D.wake) {
      state.moved = false;
      setPhase('fly');
      line('dormant');
      emit('save');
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
    for (const key of KEEP) if (save[key] !== undefined) state[key] = structuredClone(save[key]);
    for (const [id, kept] of Object.entries(save.things ?? {})) if (state.things[id]) Object.assign(state.things[id], kept);
    for (const now of Object.values(state.things)) if (now.awake) now.since = 1000;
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
      thing('husk-shelter').awake = thing('storm-1').awake = thing('storm-3').awake = true;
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

  return {
    state,
    events,
    things: BY_ID,
    isReady: (id) => isReady(BY_ID.get(id)),
    isFinished: finished,
    capacity,
    size,
    nextStep: (place) => nextStep(state, place),
    isOver: () => isOver(state),
    /** Move on by `dt` seconds. Long frames are cut into short steps, so the game is the same at any frame rate. */
    step(dt, input) {
      const count = Math.max(1, Math.ceil(dt / STEP - 0.01));
      let now = input;
      for (let i = 0; i < count; i++) {
        once(dt / count, now);
        if (i === 0 && (input.burst || input.pulse)) now = { ...input, burst: false, pulse: false };
      }
    },
    /** Everything worth keeping, as plain data. */
    save() {
      const kept = Object.fromEntries(KEEP.map((key) => [key, structuredClone(state[key])]));
      kept.things = Object.fromEntries(Object.entries(state.things).map(([id, { given, awake, hidden, stock, still }]) => [id, { given, awake, hidden, stock, still }]));
      kept.hatched = state.phase !== 'husk';
      kept.ended = state.phase === 'end';
      return kept;
    },
  };
}
