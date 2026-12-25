// The Last Journey: the game takes over, flies to the edge of what we can see, and brings the ship home.
//
// timeline.js says what happens when. path.js and fall.js say where the ship is. visuals/ draws what
// only the journey shows, and every other part of the app reads `ctx.journey` and follows. While
// `riding` is true, flight takes the ship's place from `at()` and nobody steers.

import { LEFT_HOME_KM } from '../core/atlas.js';
import { lookbackYears, redshiftAt, UNIVERSE_AGE_YEARS } from '../core/cosmology.js';
import { KM_PER_MPC, displacementKm, distanceKm } from '../core/frames.js';
import { galacticPlace } from '../core/navigation.js';
import { dot, normalize, rotate } from '../core/vec3.js';
import { EDGE_AXES } from '../universe/places/edge.js';
import { createFall } from './fall.js';
import { lightsAt as cityLightsAt } from './night-lights.js';
import { createWayOut } from './path.js';
import { createProgress } from './progress.js';
import { BREATH_SECONDS, MOMENTS, OUT_PARTS, breathAt, createJourneyClock } from './timeline.js';

const BEYOND_LY = 3.6e10; // from out here the way out starts at the wall, because the rest of it lies behind the ship
const HOME_SEEN = 0.25; // how bright the point of home must be to be clicked or flown to
const CLICK_PX = 56; // from it
const CLICK_MOVE_PX = 6; // a longer pull is a drag
const TOWARD = Math.cos((14 * Math.PI) / 180);
const TOWARD_SECONDS = 1.2;
const ROOM_MPC = [0.9, 1.5]; // how far from the resting place one can drift

/** ?journey starts it at once, ?journey=62 at that second, ?journey=still or home:12 there. For testing. */
export function journeyRequest(params) {
  if (params.get('at') === 'edge') return { phase: 'still', time: 0 };
  if (!params.has('journey')) return null;
  const [, phase = 'out', time = '0'] = /^(?:(out|still|home):?)?([\d.]+)?$/.exec(params.get('journey')) ?? [];
  return { phase, time: Number(time) || 0 };
}

export function createJourney(ctx) {
  const { atlas, flight, settings, events, view } = ctx;
  const [sun, earth, edge] = ['sun', 'earth', 'edge'].map((id) => atlas.get(id));
  const clock = createJourneyClock();
  const { state } = clock;
  const progress = createProgress(atlas);
  let way = null; // the path flown now
  let visuals = null;
  let loading = null;
  let phaseBefore = 'off';
  let partBefore = null;
  let cutsBefore = 0;
  let cut = false;
  let toward = 0; // seconds of flying toward home
  let away = false; // the viewer is in another window
  let breathing = 0; // seconds into a breath
  let leaving = false; // it ends because the ship goes elsewhere

  addEventListener('blur', () => { away = true; });
  for (const sign of ['focus', 'pointerdown', 'keydown']) addEventListener(sign, () => { away = false; }, true);

  const reduced = () => settings.get('reducedMotion');
  const isUnlocked = () => progress.earned || settings.get('unlockJourney');

  /** Fetches what draws the journey, before it is needed. */
  function load() {
    loading ??= import('./visuals/index.js').then(async ({ createVisuals }) => {
      const made = createVisuals(ctx);
      await view.compile(view.getLayer('universe'));
      visuals = made;
    }).catch((error) => { console.error('The Last Journey could not be drawn.', error); visuals = { update() {} }; });
    return loading;
  }
  const galaxiesAround = () => atlas.places.filter(({ kind, drawn, id }) => kind === 'galaxy' && (drawn || id === 'milky-way'));
  const wayOutFrom = (position) => createWayOut({
    position, orientation: flight.state.orientation, home: sun.position, rest: edge.position, axes: EDGE_AXES, around: galaxiesAround(),
  });
  function wayHome() {
    const { x, y, z, w } = ctx.system.orientationAt(earth, ctx.loop.frame.time);
    const lightsBelow = (direction) => {
      const d = rotate({ x: -x, y: -y, z: -z, w }, direction); // +X is longitude 0, +Y is north, -Z is 90 degrees east
      return cityLightsAt(Math.asin(Math.min(1, Math.max(-1, d.y))), Math.atan2(-d.z, d.x));
    };
    return createFall({ position: flight.state.position, orientation: flight.state.orientation, earth, sun, bodies: atlas.solidsIn('solar'), lightsBelow });
  }

  const journey = {
    /** See timeline.js for what these mean. */
    get phase() { return state.phase; },
    get part() { return state.part; },
    get time() { return state.time; },
    get dark() { return state.dark; },
    get lights() { return state.lights; },
    /** The game has taken over: nobody steers. */
    get riding() { return way !== null; },
    /** Seconds the viewer has spent in this phase. */
    get seconds() { return state.seconds; },
    /** Is the story standing still because the viewer left or something is loading? */
    get paused() { return state.phase !== 'off' && state.rate === 0; },
    /** Has the viewer left the window? */
    get away() { return state.phase !== 'off' && away; },
    /** 0 to 1, slowly in and out: what is alive in the quiet follows this one breath. */
    get breath() { return breathAt(breathing); },

    /** Earned, or unlocked in the settings. */
    get unlocked() { return isUnlocked(); },
    /** Can it be started here? Then the symbol shows. */
    get offered() { return state.phase === 'off' && isUnlocked() && galacticPlace(flight.state.position).isOutside && distanceKm(flight.state.position, sun.position) > LEFT_HOME_KM; },
    progress,

    /** From wherever the ship is. */
    start() {
      if (state.phase !== 'off') return false;
      const ly = atlas.lyFromHome(flight.state.position);
      load();
      way = wayOutFrom(ly > BEYOND_LY ? atlas.get('milky-way').position : flight.state.position);
      clock.start({ reduced: reduced(), time: ly > BEYOND_LY ? OUT_PARTS[2].start : 0 });
      cut = ly > BEYOND_LY;
      flight.ride(journey);
      announce({ from: flight.state.position });
      return true;
    },
    /** The way home from the place beyond the wall. False anywhere else: flight has other ways to go home. */
    goHome() {
      if (state.phase !== 'still') return false;
      way = wayHome();
      clock.goHome({ reduced: reduced() });
      flight.ride(journey);
      announce();
      return true;
    },
    /** On to the next part. False when there is none to skip to. */
    skip: () => clock.skip(),
    /** Where flight puts the ship while `riding`. `cut` is true for one frame when the story jumps. */
    at() {
      const isCut = cut;
      cut = false;
      return { ...way.at(state.time), cut: isCut };
    },
    /** In the stillness: how much of its speed the ship keeps in this direction, so that it does not wander off. */
    room(direction) {
      const out = displacementKm(edge.position, flight.state.position);
      const mpc = Math.hypot(out.x, out.y, out.z) / KM_PER_MPC;
      if (mpc < ROOM_MPC[0] || dot(out, direction) < 0) return 1;
      return Math.max(0, 1 - (mpc - ROOM_MPC[0]) / (ROOM_MPC[1] - ROOM_MPC[0]));
    },
    /** What can be seen from here if farther means older: for the pictures. */
    get past() {
      const ly = atlas.lyFromHome(flight.state.position);
      return { fromHomeLy: ly, redshift: redshiftAt(ly), ageYears: UNIVERSE_AGE_YEARS - lookbackYears(ly) };
    },
    /** Settles when everything the journey draws is there. For pictures and checks. */
    async whenReady() {
      await load();
      await ctx.galaxy.whenReady();
      await visuals.whenReady?.();
    },
    /** For tools: any moment, from wherever the ship is or was when it set off. */
    seek(phase, time = 0) {
      if (phase === 'out' && state.phase !== 'out') { if (state.phase !== 'off') journey.leave(); journey.start(); }
      if (phase === 'still' && state.phase !== 'still') settle();
      if (phase === 'home' && state.phase !== 'home') { if (state.phase !== 'still') settle(); journey.goHome(); }
      clock.seek(phase, time);
      cut = true;
      announce();
    },
    /** The ship has gone elsewhere. */
    leave() {
      if (state.phase === 'off') return;
      leaving = true;
      clock.leave();
      way = null;
      flight.ride(null);
      announce();
      leaving = false;
    },

    /** Before flight, which asks where the ship is. */
    update(frame) {
      if (state.phase === 'off') {
        const place = progress.update(flight.state, frame.dt);
        if (place) events.emit('journey:visited', { placeId: place.id, count: progress.galaxies.length });
        if (journey.offered) load();
      }
      clock.update(frame.dt, { away, ready: isReady });
      if (!away) breathing = (breathing + Math.min(frame.dt, 0.1)) % BREATH_SECONDS;
      if (state.cuts !== cutsBefore) { cutsBefore = state.cuts; cut = true; }
      if (way && (state.phase === 'still' || state.phase === 'off')) release();
      announce();
      if (state.phase === 'still') watchForHome(frame.dt);
    },
    /** After flight and the universe: the pictures. */
    draw(frame) { visuals?.update(frame, journey); },
  };

  /** What each part needs before it may begin. */
  function isReady(partId) {
    if (partId === 'back-in-time') return visuals !== null;
    if (partId === 'turn') return Boolean(ctx.galaxy.sceneOf('edge'));
    return true;
  }
  /** The ship is where the story has come to, and someone may steer again. */
  function release() {
    const last = { ...way.at(Infinity), cut };
    cut = false;
    way = null;
    flight.ride(null);
    flight.settleAt(last);
  }
  function settle() {
    load();
    way = null;
    flight.ride(null);
    flight.settleAt({ position: edge.position, orientation: wayOutFrom(atlas.get('milky-way').position).at(Infinity).orientation, cut: true });
    clock.settle();
    cutsBefore = state.cuts;
    announce();
  }
  function announce(details = {}) {
    const { phase, part } = state;
    if (phase !== phaseBefore) {
      const before = phaseBefore;
      phaseBefore = phase;
      if (phase === 'off') events.emit('journey:done', { home: before === 'home' && !leaving });
      else events.emit({ out: 'journey:started', still: 'journey:still', home: 'journey:home' }[phase], details);
    }
    if (part !== partBefore) {
      partBefore = part;
      if (part) events.emit('journey:part', { phase, part });
    }
  }

  // Once home is back, it can be clicked or flown to --------------------------------
  const homeShows = () => state.phase === 'still' && state.seconds > MOMENTS.still.homeReturns && state.lights.home > HOME_SEEN;
  function watchForHome(dt) {
    const { orientation, throttle, position } = flight.state;
    const ahead = rotate(orientation, { x: 0, y: 0, z: -1 });
    const isToward = homeShows() && throttle > 0.05 && dot(ahead, normalize(displacementKm(position, sun.position))) > TOWARD;
    toward = isToward ? toward + dt : 0;
    if (toward > TOWARD_SECONDS) { toward = 0; journey.goHome(); }
  }
  const isOverHome = ({ offsetX, offsetY }) => {
    if (!homeShows()) return false;
    const { x, y, inFront } = view.project(sun.position);
    return inFront && Math.hypot(x - offsetX, y - offsetY) < CLICK_PX;
  };
  let pressed = null;
  view.canvas.addEventListener('pointerdown', ({ offsetX, offsetY }) => { pressed = { offsetX, offsetY }; });
  view.canvas.addEventListener('pointerup', (event) => {
    if (pressed && Math.hypot(event.offsetX - pressed.offsetX, event.offsetY - pressed.offsetY) < CLICK_MOVE_PX && isOverHome(event)) journey.goHome();
    pressed = null;
  });
  let pointing = false;
  view.canvas.addEventListener('pointermove', (event) => {
    const over = isOverHome(event);
    if (over !== pointing) { pointing = over; view.canvas.style.cursor = over ? 'pointer' : ''; }
  });

  // Any other trip or jump ends it. A jump to the edge itself, which only tools and tests make, opens the stillness.
  events.on('flight:departed', () => journey.leave());
  events.on('flight:jumped', ({ targetId }) => {
    if (targetId === edge.id) { journey.leave(); settle(); } else journey.leave();
  });
  events.on('title:started', () => journey.leave());
  return journey;
}

