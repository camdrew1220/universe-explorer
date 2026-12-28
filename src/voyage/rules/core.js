// What both chapters of Voyage share: the ship's light, Give, resting, growing, the wave, going dormant
// and coming back. No Three.js, sound or page here, so Node can play a whole chapter.
//
// `createCore(chapter, { seed })` returns `g`, the state and everything that can happen to it. A chapter
// adds its own places and moments in its own `createGame` (rules/game.js, two/game.js). `chapter` is:
//   things, motes, faces, centers, reach   from its map
//   first, firstPlace                      where the ship wakes when there is no shelter yet
//   finished(state), size(state)           is everything done that the last place needs? how large is the ship?
//   goal(g)                                what the gleam leads to
//   isBusy(g)                              in the middle of what there is to do in a place, so that no sign shows the way (optional)
//   isReady(g, entry, now)                 can this be given light? undefined leaves it to the usual rule
//   woke(g, entry), again(g, entry)        something woke, or was given light once more
//   waitsFor(g, entry), passOn(g, from, to)  what cannot keep my light yet, and where it goes instead
//   takes(g, entry)                        light a second that it takes at most just now (optional)
//   goesBackTo()                           where I wake again while there is no shelter: `{ position, yaw }` (optional)
//   drain(g, drain, lamps), isFarOut(position)  adds the light lost to the weather of a place; is this beyond all of them?

import { add, addScaled, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { freshCue, moveCue } from './cue.js';
import { canStrengthen, capacityOf } from './growth.js';
import { PARTS } from './map.js';
import { clamp, createRandom, facing, mix, pitchOf, smooth, toward, turnTo, yawOf } from './math.js';

const STEP = 1 / 60;
/** The flowers that only the pulse can find. */
export const isGift = ({ kind, hidden }) => kind === 'blossom' && Boolean(hidden);

/** What is worth keeping between visits. */
export const KEEP = ['light', 'grown', 'buds', 'done', 'safe', 'mercy', 'seen', 'played'];

/** The state that every chapter begins with. It may add more. */
export function freshState({ things, motes, first, firstPlace }) {
  return {
    time: 0,
    phase: 'fly', // or 'dormant', or one of the chapter's own
    since: 0, // seconds in this phase
    ship: { position: { ...first }, velocity: vec(), yaw: 0, pitch: 0, roll: 0, yawRate: 0, pitchRate: 0, burst: 0, burstRest: 0, thrust: 0, brake: 0 },
    light: T.light.atWaking,
    grown: { roots: 0, leaves: 0, shield: 0, blossoms: 0 },
    buds: { roots: 0, leaves: 0, shield: 0, blossoms: 0 }, // light poured into the next level so far
    things: Object.fromEntries(things.map(({ id, hidden = false, stock }) => [id, { given: 0, awake: false, hidden, stock, since: 0, still: false, called: 0 }])), // `called`: seconds it goes on glowing after a pulse
    motes: motes.map((position) => ({ position: { ...position }, gone: 0, pulled: false })),
    done: {}, // which places are finished
    safe: null, // the last shelter
    mercy: 0, // times the light ran out since something new woke
    far: null, // the way to the far galaxy, and how much of it can be seen
    dawn: 0,
    over: false, // the picture goes dark
    give: { on: false, flow: 0, rate: 0, held: 0, target: null, bud: null, spent: false }, // `spent`: the key must be let go first
    beside: { id: null, seconds: 0 }, // a lost ship in reach that still sleeps
    rest: { at: null, seconds: 0, choice: 0, nothing: null }, // `nothing`: why this arch has no part to offer, 'grown' or 'used'
    pulse: { age: Infinity, from: vec(), reach: 0, calls: 0, rest: 0 },
    echo: null, // { id, seconds }
    visit: { id: null, low: false, rested: false }, // the shelter whose light I am in, and how I came there
    growing: null, // { part, seconds, length, level }
    gleam: { direction: vec(0, 0, -1), strength: 0, goal: null },
    cue: freshCue(),
    place: firstPlace,
    area: null, // where I am, for the name on the screen; null between the places
    weather: { storm: 0, heat: 0, dark: 0, wind: vec() },
    seen: { lines: {}, lessons: {} },
    idle: 0, // seconds since something woke or the pulse was used
    played: 0,
  };
}

export function createCore(chapter, { seed = 1842 } = {}) {
  const { things, motes, faces, centers, reach } = chapter;
  const byId = new Map(things.map((one) => [one.id, one]));
  const state = freshState(chapter);
  const events = [];
  const random = createRandom(seed);
  const emit = (type, details = {}) => events.push({ type, ...details });
  const { ship } = state;

  // Lookups ------------------------------------------------------------------
  const thing = (id) => state.things[id];
  const capacity = () => capacityOf(state);
  const size = () => chapter.size(state);
  const finished = () => chapter.finished(state);
  /** Nothing may be done or lost while something is shown. */
  const isHeld = () => Boolean(state.echo || state.growing);

  /** Can this be given light now? */
  function isReady(entry) {
    const now = thing(entry.id);
    const special = chapter.isReady(g, entry, now);
    if (special !== undefined) return special;
    return !(now.awake || now.hidden || now.still);
  }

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
    const { position } = byId.get(id);
    ship.velocity = vec();
    ship.burst = ship.yawRate = ship.pitchRate = ship.roll = 0;
    state.place = byId.get(id).place;
    const goal = chapter.goal(g);
    const direction = goal ? normalize(sub(goal.position, position)) : vec(0, 0, -1);
    ship.yaw = yawOf(direction);
    ship.pitch = clamp(pitchOf(direction), -0.5, 0.5);
    if (id in faces) { // in front of the arch, looking through it, from the side that is nearer to the way on
      const turned = Math.abs(turnTo(faces[id], ship.yaw)) > Math.PI / 2;
      ship.yaw = faces[id] + (turned ? Math.PI : 0);
      ship.pitch = 0;
    }
    ship.position = id in faces ? addScaled(position, facing(ship.yaw, 0), -T.rest.before) : { ...position };
    state.gleam.direction = direction;
    Object.assign(state.rest, { at: id, seconds: 0 });
  }

  const mercy = () => Math.max(1 - T.mercy.most, 1 - T.mercy.each * state.mercy);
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
    chapter.woke(g, entry);
    if (entry.kind !== 'star') emit('save');
  }

  /** The nearest thing in reach and roughly ahead that still needs light. */
  function chooseTarget() {
    const ahead = facing(ship.yaw, ship.pitch);
    let best = null;
    for (const entry of things) {
      if (!isReady(entry)) continue;
      const away = sub(entry.position, ship.position);
      const far = length(away);
      if (far > T.things[entry.kind].range) continue;
      const inLine = far < 12 ? 1 : dot(away, ahead) / far;
      const song = entry.kind === 'ring'; // of its places (two/song.js) the one I point at counts, near or far
      if (inLine < (song ? T.song.aims : T.give.lineUp - 0.5 * (state.give.target === entry.id ? 1 : 0)) && (song || far > 30)) continue;
      const score = song ? 1 - inLine : far * (1.6 - inLine) + (thing(entry.id).awake ? 1e4 : 0); // sleepers first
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
    if (state.rest.at && buds.length && isGift(byId.get(state.rest.at)) && target && thing(target).awake) target = null;
    if (!wanted) { give.target = target; give.bud = null; give.rate = 0; return; }
    give.target = target;
    if (!target && buds.length && give.held < T.rest.tap) { give.bud = null; give.rate = give.flow = 0; return; }
    give.bud = !target && buds.length ? buds[state.rest.choice % buds.length] : null;
    const rate = give.target || give.bud ? mix(T.give.slow, T.give.fast, smooth(0, 1, give.flow)) : T.give.intoNothing * give.flow;
    give.rate = rate;
    let amount = Math.min(rate * dt, state.light);
    if (give.target) {
      const entry = byId.get(give.target);
      const now = thing(entry.id);
      const { needs } = T.things[entry.kind];
      if (entry.kind === 'star') amount = Math.min(amount, Math.max(0, state.light - T.star.spare));
      learned('give');
      if (now.awake && entry.kind === 'ring') return; // a note of the song costs nothing (two/song.js)
      if (now.awake) { // a lost ship, once more
        now.again = (now.again ?? 0) + amount;
        spend(amount);
        if (now.again >= T.echo.again) { now.again = 0; chapter.again(g, entry); }
        return;
      }
      if (entry.kind === 'lost' || entry.kind === 'star') learned('wake');
      const waitsFor = chapter.waitsFor(g, entry);
      if (waitsFor) { // it cannot keep it yet
        now.given = Math.min(T.ring.passesOn, now.given + amount);
        spend(amount);
        if (now.given >= T.ring.passesOn) chapter.passOn(g, entry.id, waitsFor);
        return;
      }
      if (chapter.takes) { const most = chapter.takes(g, entry); if (most !== Infinity) { give.rate = most; amount = Math.min(most * dt, state.light); } }
      amount = Math.min(amount, needs - now.given);
      now.given += amount;
      spend(amount);
      const all = entry.kind === 'star' && now.given >= T.star.enough && state.light <= T.star.spare + 0.01;
      if (now.given >= needs - 1e-6 || all) wake(entry);
    } else if (give.bud) {
      const free = isGift(byId.get(state.rest.at));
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
    for (const entry of things) {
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

  function useLight(dt) {
    const { returns, lamps } = lightHere();
    let drain = chapter.drain(g, T.light.drain + T.light.thrustDrain * ship.thrust, lamps);
    if (chapter.isFarOut(ship.position)) drain += T.light.farDrain;
    drain *= mercy();
    const held = isHeld() || state.phase !== 'fly' || (state.give.target === 'star' && state.give.on);
    state.light = clamp(state.light + (returns - (held || returns > 2 ? 0 : drain)) * dt, 0, capacity());
    state.shine = returns;
    if (state.light <= 0 && state.phase === 'fly' && !state.echo && !state.growing) goDormant();
  }

  /** Whoever flies on beside an arch that could still make them grow is told to stop there. */
  let passing = 0; // seconds beside it
  function tellToStop(dt) {
    const near = !state.rest.at && !isHeld() && !chapter.isBusy?.(g) && things.some(({ id, kind, position }) => kind === 'shelter' && thing(id).awake && thing(id).stock > 0 && distance(position, ship.position) < T.rest.radius * 1.5)
      && PARTS.some((part) => canStrengthen(state, part));
    passing = near ? passing + dt : 0;
    if (passing > T.rest.tell && state.seen.lessons.slow === 'learned') lesson('stop');
    if (!near) takeBack('stop');
  }

  /** Coming to a shelter with little light and resting until there is no more room: that is said, once. Nothing else is. */
  function feelFull(dt) {
    tellToStop(dt);
    const { visit } = state;
    const near = things.find(({ id, kind, position }) => (kind === 'shelter' || kind === 'garden') && thing(id).awake
      && distance(position, ship.position) < T.things[kind].glow * (visit.id === id ? 1.3 : 1))?.id ?? null;
    if (near !== visit.id) Object.assign(visit, { id: near, low: near !== null && state.light < capacity() * T.rest.low, rested: false });
    if (visit.low && state.rest.at && state.light >= capacity() - 1e-6) { visit.low = false; emit('full'); }
  }

  function gatherMotes(dt) {
    const p = ship.position;
    state.motes.forEach((mote, i) => {
      if (mote.gone > 0) {
        mote.gone -= dt;
        if (mote.gone <= 0) { mote.position = { ...motes[i] }; mote.pulled = false; }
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

  /** Tells each time I come into an area, but not again and again while I drift along its edge. */
  function nameArea(place, share) {
    const now = state.area ? distance(ship.position, centers[state.area]) / reach[state.area] : Infinity;
    if (place && place !== state.area && (now > 1 || share < now - T.area.nearer)) { state.area = place; emit('entered', { place }); }
    else if (now !== Infinity && now > T.area.leave) state.area = null;
  }

  /** Near a shelter a slow ship rests: it stops where it is, fills with light and turns as it likes. Thrust ends it. */
  function rest(dt, input) {
    const { rest: now } = state;
    let here = null;
    for (const { id, kind, position } of things) {
      if (thing(id).awake && (kind === 'shelter' || kind === 'garden' || (isGift(byId.get(id)) && (thing(id).stock > 0 || (now.at === id && state.growing)))) && distance(position, ship.position) < T.rest.radius) here = id;
    }
    const gift = Boolean(here) && isGift(byId.get(here));
    if (here && !gift && state.safe !== here) { state.safe = here; emit('save'); }
    if (!here || input.thrust || state.echo || (state.time < now.again && !input.brake) || (now.at !== here && length(ship.velocity) > (input.brake ? T.rest.brakeSpeed : T.rest.speed))) {
      if (now.at) {
        emit('leave', { id: now.at });
        now.again = state.time + T.rest.again; // letting go of W for a moment on the way out is not a wish to stay
        for (const id of ['strengthen', 'pick']) takeBack(id);
      }
      now.at = null;
      now.seconds = 0;
      now.nothing = null;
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
    const { kind, stock } = byId.get(here);
    now.nothing = kind !== 'shelter' || !stock ? null : !PARTS.some((part) => canStrengthen(state, part)) ? 'grown' : thing(here).stock <= 0 ? 'used' : null;
    return true;
  }

  /** Always farther off: the way on. */
  function moveGleam(dt) {
    const { gleam } = state;
    const goal = chapter.goal(g);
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
    moveCue(state, goal, chapter.isBusy?.(g) ?? false, dt);
    // The first time, a few words say what that light is.
    if (state.cue.share > 0.7) lesson('aside');
    if (state.seen.lessons.aside === 'shown' && (state.cue.share < 0.1 || state.cue.seconds > 12)) learned('aside');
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
        const { position, yaw } = chapter.goesBackTo?.() ?? { position: chapter.first, yaw: 0 };
        ship.position = { ...position };
        ship.velocity = vec();
        ship.yaw = yaw;
        ship.pitch = ship.roll = 0;
        state.place = chapter.firstPlace;
      }
      state.motes.forEach((mote, i) => { mote.gone = 0; mote.pulled = false; mote.position = { ...motes[i] }; });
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

  // Every step ------------------------------------------------------------------
  /** Keeps the ship out of a solid ball. */
  function push(center, radius) {
    const away = sub(ship.position, center);
    const far = length(away);
    const least = radius + 2.4 * size();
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
  }

  function tickThings(dt) {
    for (const entry of things) {
      const now = thing(entry.id);
      if (now.awake) now.since += dt;
      now.called = Math.max(0, now.called - dt);
      if (now.hidden && entry.kind === 'shelter' && distance(entry.position, ship.position) < 240) { now.hidden = false; emit('revealed', { id: entry.id }); }
    }
  }

  /** The wave goes out, and what sleeps answers. */
  function tickPulse(dt) {
    const { pulse } = state;
    pulse.rest = Math.max(0, pulse.rest - dt);
    if (pulse.age * T.pulse.speed < pulse.calls + 60) {
      const before = pulse.age * T.pulse.speed;
      pulse.age += dt;
      const edge = pulse.age * T.pulse.speed;
      for (const entry of things) {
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
  }

  /** When nothing woke for long, the words about the wave come back. */
  function remind(dt) {
    state.idle += dt;
    if (state.idle > T.pulse.remind && state.grown.blossoms && !state.echo && !state.growing && !finished()) { delete state.seen.lessons.seek; state.idle = 0; lesson('seek'); }
    const { position: found } = things.find((entry) => isGift(entry) && !thing(entry.id).hidden && !thing(entry.id).awake) ?? {};
    if (state.seen.lessons.found === 'shown' && (!found || distance(found, ship.position) > T.pulse.calls[1])) takeBack('found');
  }

  function tickGrowing(dt) {
    if (!state.growing) return;
    state.growing.seconds += dt;
    if (state.growing.seconds < state.growing.length) return;
    const { part, level } = state.growing;
    state.growing = null;
    emit('grown', { part, level });
    line('growth');
    if (part === 'roots' && level === 1) lesson('burst');
    if (part === 'blossoms' && level === 1) lesson('pulse');
  }

  /** Keeps what is worth keeping. */
  function keep(keys = KEEP) {
    const kept = Object.fromEntries(keys.map((key) => [key, structuredClone(state[key])]));
    kept.things = Object.fromEntries(Object.entries(state.things).map(([id, { given, awake, hidden, stock, still }]) => [id, { given, awake, hidden, stock, still }]));
    return kept;
  }
  /** Takes up what was kept. */
  function restore(save, keys = KEEP) {
    for (const key of keys) if (save[key] !== undefined) state[key] = structuredClone(save[key]);
    for (const [id, kept] of Object.entries(save.things ?? {})) if (state.things[id]) Object.assign(state.things[id], kept);
    for (const now of Object.values(state.things)) if (now.awake) now.since = 1000;
  }

  const g = {
    state, ship, events, byId, random, emit, thing, capacity, size, finished, isHeld, mercy, push, tickThings, tickPulse, tickGrowing, remind, keep, restore,
    setPhase, line, lesson, learned, takeBack, grow, goDormant, settle, spend, giveLight, lightHere, useLight, feelFull, gatherMotes, nameArea, rest, moveGleam, startBurst, startPulse, dormant, wake,
    /** @param entry a thing of the map */
    isReady,
  };
  return g;
}

/** Moves on by `dt` seconds. Long frames are cut into short steps, so the game is the same at any frame rate. */
export const inSteps = (once) => (dt, input) => {
  const count = Math.max(1, Math.ceil(dt / STEP - 0.01));
  let now = input;
  for (let i = 0; i < count; i++) {
    once(dt / count, now);
    if (i === 0 && (input.burst || input.pulse)) now = { ...input, burst: false, pulse: false };
  }
};
