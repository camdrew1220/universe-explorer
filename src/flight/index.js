// Flight: moves the ship, runs the autopilot and drives the camera. The public
// API (state, commands and events) is described in CLAUDE.md.

import { SUNLIT_WHITE } from '../engine/sunlight.js';
import { DEFAULT_FOV } from '../engine/view.js';
import { Color, Vector3 } from 'three';
import { getSpeed, speedEffort, speedsFor } from '../core/speeds.js';
import { LEFT_HOME_KM, directionTo } from '../core/atlas.js';
import { clearanceRadiusKm, distanceToSphere } from '../core/collision.js';
import { CRUISE_SECONDS, createCruise } from '../core/cruise.js';
import { KM_PER_LIGHT_YEAR, directionFromGalactic, displacementKm, distanceKm, moveKm } from '../core/frames.js';
import { cruiseEnds, currentPlace, galacticPlace, nearestBody, realmAt, sunlitPoint, viewingDistanceKm, wayTo } from '../core/navigation.js';
import { starlightAt } from '../core/starlight.js';
import { OLDEST_LIGHT_LY } from '../core/cosmology.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { add, dot, normalize, quatLookAlong, rotate, scale, vec } from '../core/vec3.js';
import { bestSpot, upAt } from './arrival.js';
import { createCameras, inCockpitView } from './cameras.js';
import { createControls } from './controls.js';
import { createDust } from './dust.js';
import { SUNRISE_SECONDS, createFall } from './fall.js';
import { lightsAt } from './night-lights.js';
import { approach, createHandling, headingOf, moveShip, sunVisibility } from './handling.js';
import { arrivalSpot, planRoute } from './route.js';
import { createTelescope } from './telescope.js';
import { createThrottle } from './throttle.js';
import { createShips } from '../ship/index.js';
import { starColor } from '../sky/star-catalog.js';

const TURN = { pitch: 0.95, yaw: 0.8, roll: 1.5 }; // radians per second
const FINE_FACTOR = 0.1; // speed while Shift is held
const FINE_TURN = 0.35;
const LOOK_AT_TARGET_SECONDS = 3; // face the destination this long before arriving
const LOOK_FROM_VIEWINGS = 5; // or, between stars, from this many viewing distances away
const LOOK_BACK_LY = 1500; // rising out of the galaxy, turn to see it from this high
// On a trip to another galaxy, watch our own shrink to a point before turning to what is ahead.
const WATCH_HOME = Object.freeze({ aboveLy: 500, toLy: 8e6, share: 0.55, untilLeft: 0.3 }); // `share` of the way, and of the time that must be left
const EMPTY_LY = [40000, 150000]; // from the center: where the drifting dust thins out
const GO_HOME_SECONDS = 30; // unless another Cruise is chosen
const FALL_FROM_LY = OLDEST_LIGHT_LY * 0.6; // from farther than this, the way home is the fall (fall.js)
// At the edge of everything, with nobody steering, the ship drifts in a slow circle: half an hour for one turn around.
const DRIFT = Object.freeze({ kmS: 1.2e16, turn: 0.0032, sway: 0.0011 });
const LONG_WAIT_S = 1800; // a place picked through the telescope is reached by Cruise if the chosen speed would take longer
const NO_AIM = Object.freeze({ pitch: 0, yaw: 0, dragYaw: 0, dragPitch: 0, lookYaw: 0, lookPitch: 0, looking: false, dragging: false, wheel: 0 });
const SKIM_LIMIT_KM_S = 192; // faster than this, touching the safety limit always stops the ship
const MIN_CRUISE_S = 5; // never squeeze the rest of a trip into less than this
const STACKED_WIDTH = 1060; // pixels; matches css/ui.css, where the speed controls move above the rest
// The number row, left to right: one key for each speed that is offered here, except the fine ones.
const SPEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const DEEP_SPACE_LIGHT = 0.2; // on the ship between the stars, as a share of daylight near one
const RISE = 1.3; // half lengths of the ship that the camera rises for the telescope
const SUN_COLOR_INDEX = 0.65;
const GALACTIC_NORTH = directionFromGalactic(0, 90);
const GALACTIC_CENTER = Object.freeze({ x: 0, y: 0, z: 0, frame: 'galaxy' });

export function createFlight(ctx) {
  const { view, system, atlas, settings, events, input, params } = ctx;
  const { bodies } = atlas; // everything solid, near and far
  const sun = atlas.get('sun');
  const startBody = atlas.get(atlas.has(params.get('at')) ? params.get('at') : 'earth');

  const state = {
    position: { ...vec(), frame: 'solar' },
    orientation: { x: 0, y: 0, z: 0, w: 1 },
    speedKmS: 0, // actual speed right now
    speedId: 'orbital', // selected speed
    throttle: 0, // share of the selected speed, manual flight only: 1 full ahead, -1 full reverse
    reverse: false, // flying, or set to fly, backward
    mode: 'manual', // 'manual' | 'autopilot'
    cameraMode: 'chase', // 'chase' | 'cockpit'
    targetId: null,
    speeds: [], // the ids of the speeds worth offering here, slowest first (core/speeds.js)
    trip: null, // see CLAUDE.md
    drifting: false, // adrift at the ending, see src/universe/ending/
    looking: false, // free look is turned away from the usual view
    keepInViewId: null, // the world the camera is locked on
    freeCam: false, // free look stays where it is left
    telescope: null, // or { placeId, power, isOn }: what it is aimed at, and how many times larger things look
    nearestId: startBody.id,
    altitudeKm: 0,
  };
  // The active trip: { targetId, route, cruise, leg }. Progress comes from the clock, never
  // from adding up frames. A new leg starts when the speed or the trip length changes.
  let plan = null;
  let clock = 0;
  // While the title plays, a trip stands still: null, 'now', or 'last' for the frame it ends on.
  let standing = null;
  let goal = null; // orientation to settle into, or null when the player is steering
  let blockedBy = null; // the body we are already resting against

  const throttle = createThrottle();
  const handling = createHandling();
  const cameras = createCameras(DEFAULT_FOV);
  const telescope = createTelescope({ atlas, view });
  let telescopeKept = false; // on without holding its key
  const ship = createShips(view.renderer, settings);
  let backing = 0; // 0 forward to 1 reverse, eased for the ship's look
  const dust = createDust();
  view.getLayer('space').scene.add(ship.root, dust.object);

  // The ship's position is always kept in the frame that suits the place it is in.
  const setPosition = (position) => { state.position = { frame: 'solar', ...atlas.rehome(position) }; };
  const isAway = () => distanceKm(state.position, sun.position) > LEFT_HOME_KM;
  /** Look along a direction with ecliptic north up, or the ship's own up if that is nearly overhead. */
  const lookAlong = (direction, up = vec(0, 0, 1)) => quatLookAlong(direction,
    Math.abs(dot(normalize(direction), up)) > 0.98 ? rotate(state.orientation, vec(0, 1, 0)) : up);
  const lookAt = (body) => lookAlong(directionTo(state.position, body.position), upAt(body));

  /** Cut to a new place: no turning, no camera swing. */
  function appear(position, body) {
    setPosition(position);
    state.orientation = lookAt(body);
    goal = null;
    blockedBy = null;
    handling.reset();
    cameras.snap();
  }

  function showThrottle() {
    state.throttle = throttle.value;
    state.reverse = throttle.backward;
  }

  function endTrip(eventName, payload) {
    const finished = { ...state.trip };
    plan = null;
    state.trip = null;
    state.mode = 'manual';
    throttle.reset();
    showThrottle();
    state.speedKmS = 0;
    events.emit(eventName, { ...finished, ...payload });
  }

  function reportTrip(here, legSeconds) {
    const { route, targetId, cruise, leg } = plan;
    state.speedKmS = here.speedKmS;
    state.trip = {
      targetId,
      elapsedSeconds: leg.earlierSeconds + Math.min(legSeconds, leg.seconds),
      totalSeconds: leg.earlierSeconds + leg.seconds,
      remainingSeconds: Math.max(0, leg.seconds - legSeconds),
      remainingKm: here.remainingKm,
      distanceKm: route.distanceKm,
      aroundIds: route.aroundIds,
      cruise,
      topSpeedKmS: leg.topSpeedKmS,
      skippable: Boolean(plan.fall),
    };
  }

  /** Fly the rest of the route from here, at the selected speed or as a timed cruise. */
  function startLeg() {
    const { route } = plan;
    const cruiseSeconds = plan.ownSeconds ?? cruiseLength();
    const startKm = state.trip ? state.trip.distanceKm - state.trip.remainingKm : 0;
    const legKm = route.distanceKm - startKm;
    const earlierSeconds = state.trip?.elapsedSeconds ?? 0;
    const common = { startedAt: clock, startKm, earlierSeconds };
    if (cruiseSeconds) {
      // Changing one cruise for another keeps the time already flown.
      const seconds = plan.cruise ? Math.max(MIN_CRUISE_S, cruiseSeconds - earlierSeconds) : cruiseSeconds;
      const cruise = createCruise({
        distanceKm: legKm, seconds, startKmS: state.trip ? state.speedKmS : 0,
        ...cruiseEnds(state.position, atlas.get(plan.targetId), atlas),
      });
      plan.leg = { ...common, seconds, topSpeedKmS: cruise.topSpeedKmS, at: cruise.at };
    } else {
      const speedKmS = getSpeed(state.speedId).kmPerSecond;
      plan.leg = {
        ...common, seconds: legKm / speedKmS, topSpeedKmS: speedKmS,
        at(elapsed) {
          const traveledKm = Math.min(legKm, speedKmS * elapsed);
          return { traveledKm, remainingKm: legKm - traveledKm, speedKmS };
        },
      };
    }
    plan.cruise = cruiseSeconds > 0;
    reportTrip(plan.leg.at(0), 0);
  }

  /** Seconds for a timed trip, or 0 for exact speed. */
  const cruiseLength = () => {
    const seconds = settings.get('cruiseSeconds');
    return CRUISE_SECONDS.includes(seconds) ? seconds : 0;
  };

  const commands = {
    selectSpeed(id) {
      getSpeed(id); // throws on a bad id
      if (state.speedId === id) return;
      state.speedId = id;
      if (plan && !plan.cruise) startLeg();
      events.emit('flight:speed', { speedId: id });
    },
    setThrottle(value) {
      if (plan || !Number.isFinite(value)) return;
      throttle.set(value);
      showThrottle();
    },
    /** Swap forward and reverse. */
    flipDirection() {
      if (plan) return;
      throttle.flip();
      showThrottle();
    },
    /** Marks a world. A trip already under way carries on to its own destination. */
    setTarget(id) {
      if (id !== null) atlas.get(id); // throws on a bad id
      state.targetId = id;
      events.emit('flight:target', { targetId: id });
    },
    /** Done with a place: nothing is marked, nothing holds the camera, and a trip to it ends here. */
    unselect() {
      if (!state.targetId) return;
      const wasGoingThere = plan?.targetId === state.targetId;
      commands.keepInView(null);
      commands.setTarget(null);
      if (wasGoingThere) commands.cancelAutopilot();
    },
    /** @param seconds a Cruise of this length for one trip, whatever the setting says */
    engageAutopilot({ seconds = null } = {}) {
      if (!state.targetId || plan?.targetId === state.targetId) return false;
      const target = atlas.get(state.targetId);
      cameras.recenter();
      if (target.solid === false ? wayTo(state.position, target).here : distanceKm(state.position, target.position) <= viewingDistanceKm(target) * 1.001) {
        if (plan) return false;
        throttle.reset();
        showThrottle();
        goal = lookAt(target); // already here
        return false;
      }
      const spot = target.galactic ? bestSpot(state.position, target, atlas) : arrivalSpot(state.position, target, sun, bodies);
      const route = planRoute(state.position, spot, bodies, target.position);
      plan = {
        targetId: target.id, route, cruise: false, leg: null, ownSeconds: seconds,
        fromHome: !galacticPlace(state.position).isBeyond, farLy: route.distanceKm / KM_PER_LIGHT_YEAR,
      };
      blockedBy = null;
      state.mode = 'autopilot';
      state.trip = null;
      throttle.reset();
      showThrottle();
      startLeg();
      events.emit('flight:departed', { ...state.trip });
      return true;
    },
    /** Look through the telescope until told otherwise, as if its key were held. */
    setTelescope(on) { telescopeKept = on; },
    /** Mark a place and set off at once. A Cruise takes over where the chosen speed would take very long. */
    flyTo(id) {
      commands.setTelescope(false);
      telescopeSpent = true;
      if (id !== state.targetId) commands.setTarget(id);
      const wait = wayTo(state.position, atlas.get(id)).remainingKm / getSpeed(state.speedId).kmPerSecond;
      return commands.engageAutopilot({ seconds: cruiseLength() || (wait > LONG_WAIT_S ? GO_HOME_SECONDS : null) });
    },
    /** Back to Earth from anywhere, always as a Cruise, because an exact speed could take years. */
    goHome() {
      if (plan?.fall) return false;
      commands.setTarget('earth');
      if (atlas.lyFromHome(state.position) > FALL_FROM_LY) return fallHome();
      return commands.engageAutopilot({ seconds: cruiseLength() || GO_HOME_SECONDS });
    },
    /** On the fall home: go straight to the sunrise at its end, or if it has begun, to when it is over. */
    skipTrip() {
      if (!plan?.fall) return;
      const goneBy = clock - plan.leg.startedAt;
      plan.leg.startedAt = clock - (goneBy < SUNRISE_SECONDS ? SUNRISE_SECONDS : plan.leg.seconds);
      const here = plan.fall.at(clock - plan.leg.startedAt);
      setPosition(here.position);
      state.orientation = here.orientation;
      handling.reset();
      cameras.snap();
    },
    cancelAutopilot() {
      if (!plan) return;
      goal = null;
      endTrip('flight:canceled');
    },
    /** Lock the camera on a world while the ship flies any way it likes, or null to let go. */
    keepInView(id) {
      if (id !== null) atlas.get(id); // throws on a bad id
      if (state.keepInViewId === id) return;
      if (id !== null) commands.setFreeCam(false); // only one of them can aim the camera
      state.keepInViewId = id;
      cameras.recenter();
      events.emit('flight:view', { bodyId: id });
    },
    /** Look anywhere and stay there while the ship carries on, or glide back to the usual view. */
    setFreeCam(on) {
      if (state.freeCam === on) return;
      if (on) commands.keepInView(null);
      state.freeCam = on;
      cameras.setFree(on);
      events.emit('flight:free-cam', { on });
    },
    jumpTo(id) {
      const target = atlas.get(id);
      commands.cancelAutopilot();
      if (state.keepInViewId) commands.keepInView(id); // or the arrival would be behind you
      appear(safeSunlitPoint(target), target);
      throttle.reset();
      showThrottle();
      state.speedKmS = 0;
      state.targetId = id;
      events.emit('flight:jumped', { targetId: id });
    },
    setCameraMode(mode, keepingId = null) {
      if (mode !== 'chase' && mode !== 'cockpit') throw new Error(`Unknown camera: ${mode}`);
      state.cameraMode = mode;
      cameras.snap();
      events.emit('flight:camera', { cameraMode: mode, keepingId });
    },
  };

  /** Home from the far end of everything, in one unbroken fall. */
  function fallHome() {
    const earth = atlas.get('earth');
    const { x, y, z, w } = system.orientationAt(earth, ctx.loop.frame.time);
    const toEarth = { x: -x, y: -y, z: -z, w };
    const lightsBelow = (direction) => {
      const d = rotate(toEarth, direction); // +X is longitude 0, +Y is north, -Z is 90 degrees east
      return lightsAt(Math.asin(Math.min(1, Math.max(-1, d.y))), Math.atan2(-d.z, d.x));
    };
    const fall = createFall({ position: state.position, orientation: state.orientation, earth, sun, bodies: atlas.solidsIn('solar'), lightsBelow });
    commands.keepInView(null);
    cameras.recenter();
    const { seconds, topSpeedKmS, distanceKm: wayKm } = fall;
    const at = (elapsed) => {
      const { remainingKm, speedKmS } = fall.at(elapsed);
      return { traveledKm: wayKm - remainingKm, remainingKm, speedKmS };
    };
    plan = {
      targetId: earth.id, fall, cruise: true, ownSeconds: seconds, route: { distanceKm: wayKm, aroundIds: [] },
      leg: { startedAt: clock, startKm: 0, earlierSeconds: 0, seconds, topSpeedKmS, at },
    };
    blockedBy = null;
    state.mode = 'autopilot';
    throttle.reset();
    showThrottle();
    reportTrip(at(0), 0);
    events.emit('flight:departed', { ...state.trip });
    return true;
  }

  function flyFall(axes, dt) {
    const legSeconds = Math.max(0, clock - plan.leg.startedAt);
    const here = plan.fall.at(legSeconds);
    setPosition(here.position);
    reportTrip(plan.leg.at(legSeconds), legSeconds);
    plan.direction = here.direction;
    goal = here.orientation;
    state.orientation = handling.step(state.orientation, dt, { goal });
    cameras.look(axes.lookYaw + axes.dragYaw, axes.lookPitch + axes.dragPitch, axes.dragging);
    if (legSeconds >= plan.leg.seconds) endTrip('flight:arrived');
  }

  /** The usual sunlit viewpoint, moved around the body if a moon is in the way. */
  function safeSunlitPoint(target) {
    const star = atlas.starOf(target);
    if (target.galactic) return bestSpot(state.position, target, atlas);
    const isClear = (point) => bodies.every((body) => body === target
      || (distanceKm(point, body.position) > clearanceRadiusKm(body) * 1.5
        && distanceToSphere(point, directionTo(point, target.position), body.position, body.radiusKm)
          > distanceKm(point, target.position)));
    for (const phase of [50, 35, 65, 20, -35, -50, -65]) {
      const point = sunlitPoint(target, star, phase);
      if (isClear(point)) return point;
    }
    return sunlitPoint(target, star);
  }

  const stepSpeed = (step) => {
    const id = state.speeds[state.speeds.indexOf(state.speedId) + step];
    if (id) commands.selectSpeed(id);
  };
  const mainSpeeds = () => state.speeds.filter((id) => !id.startsWith('fine'));
  /** Which speeds suit this place and the target. A new list only when they change. */
  function offerSpeeds() {
    const target = state.targetId ? atlas.get(state.targetId) : null;
    const ids = speedsFor({
      realm: realmAt(state.position, state.altitudeKm), selectedId: state.speedId,
      targetKm: target ? wayTo(state.position, target).remainingKm : null,
    }).map(({ id }) => id);
    if (ids.join() !== state.speeds.join()) state.speeds = Object.freeze(ids);
  }
  const stepTarget = (step) => {
    // Around home, the worlds of the solar system; among the stars, everything in our galaxy; between the galaxies, those.
    const { isBeyond } = galacticPlace(state.position);
    const choices = !isAway() ? system.bodies
      : [isBeyond ? atlas.get('milky-way') : sun, ...atlas.places.filter(({ drawn, extragalactic }) => drawn && extragalactic === isBeyond)];
    const index = choices.findIndex((body) => body.id === state.targetId);
    const next = index < 0 && step < 0 ? choices.length - 1 : (index + step + choices.length) % choices.length;
    commands.setTarget(choices[next].id);
  };
  const stop = (command) => {
    commands.cancelAutopilot();
    throttle[command]();
    showThrottle();
  };
  const toggleKeepInView = () => commands.keepInView(
    state.keepInViewId ? null : state.targetId ?? currentPlace(state, atlas).body.id);
  let telescopeSpent = false; // its key is still down after setting off, and has to be let go first
  const seenPlace = () => (telescope.isOn ? telescope.state.placeId : null);
  const controls = createControls(view.canvas, input, settings, ({ code, shiftKey }) => {
    if (code === 'KeyY') { telescopeKept = false; telescopeSpent = false; }
    else if (code === 'KeyG' && seenPlace()) commands.flyTo(seenPlace());
    else if (code === 'KeyJ' && seenPlace()) {
      const id = seenPlace();
      commands.setTelescope(false);
      telescopeSpent = true;
      commands.jumpTo(id);
    } else if (SPEED_KEYS.includes(code)) {
      const id = mainSpeeds()[SPEED_KEYS.indexOf(code)];
      if (id) commands.selectSpeed(id);
    }
    else if (code === 'BracketLeft') stepSpeed(-1);
    else if (code === 'BracketRight') stepSpeed(1);
    else if (code === 'KeyT') stepTarget(shiftKey ? -1 : 1);
    else if (code === 'KeyU') commands.unselect();
    else if (code === 'KeyG') {
      if (plan && (!state.targetId || plan.targetId === state.targetId)) commands.cancelAutopilot();
      else commands.engageAutopilot();
    } else if (code === 'KeyN') {
      const lengths = [0, ...CRUISE_SECONDS];
      settings.set('cruiseSeconds', lengths[(lengths.indexOf(cruiseLength()) + 1) % lengths.length]);
    } else if (code === 'Home') commands.goHome();
    else if (code === 'KeyB') commands.flipDirection();
    else if (code === 'KeyV') toggleKeepInView();
    else if (code === 'KeyZ') commands.setFreeCam(!state.freeCam);
    else if (code === 'KeyJ' && state.targetId) commands.jumpTo(state.targetId);
    else if (code === 'KeyC') commands.setCameraMode(state.cameraMode === 'chase' ? 'cockpit' : 'chase');
    else if (code === 'KeyX') stop('reset');
    else if (code === 'Space') stop(plan || state.throttle !== 0 ? 'pause' : 'go');
    else if (code === 'KeyF' && state.targetId && !plan) {
      goal = lookAt(atlas.get(state.targetId));
      cameras.recenter();
    } else if (code === 'KeyR' && !plan) {
      goal = lookAlong(headingOf(state.orientation), isAway() ? GALACTIC_NORTH : undefined);
      cameras.recenter();
    }
  }, () => state.freeCam);

  /** Between the galaxies there is nothing to pass, so only a trace of the dust is left to show motion. */
  function dustShare() {
    const [full, thin] = EMPTY_LY;
    const out = Math.max(0, Math.min(1, (galacticPlace(state.position).centerLy - full) / (thin - full)));
    return 1 - 0.88 * out;
  }

  /** Leaving for another galaxy, is this the stretch where the Milky Way shrinks behind the ship? */
  function isWatchingHome(position, target) {
    if (!target.extragalactic || !plan.fromHome) return false;
    const { centerLy, aboveLy, isOutside } = galacticPlace(position);
    const { trip } = state;
    return (isOutside || Math.abs(aboveLy) > WATCH_HOME.aboveLy) && centerLy < WATCH_HOME.toLy && centerLy < WATCH_HOME.share * plan.farLy
      && trip.remainingSeconds > WATCH_HOME.untilLeft * trip.totalSeconds;
  }

  function flyAutopilot(axes, dt) {
    if (plan.fall) { flyFall(axes, dt); return; }
    const { route, leg, targetId } = plan;
    const legSeconds = Math.max(0, clock - leg.startedAt);
    const arrived = legSeconds >= leg.seconds;
    const here = arrived ? leg.at(Infinity) : leg.at(legSeconds);
    const target = atlas.get(targetId);
    const { position, direction } = route.at(arrived ? route.distanceKm : leg.startKm + here.traveledKm, here.remainingKm);

    if (!route.clear) {
      // No way around was found, so check the straight line as we go.
      const from = state.position;
      const step = moveShip(from, direction, distanceKm(from, position), bodies, false);
      if (step.hit) {
        setPosition(step.position);
        endTrip('flight:blocked', { bodyId: step.hit.id });
        return;
      }
    }
    setPosition(position);
    reportTrip(here, legSeconds);
    const lookingBack = target.id === 'milky-way' && Math.abs(galacticPlace(position).aboveLy) > LOOK_BACK_LY;
    const watching = isWatchingHome(position, target);
    const swinging = route.swingKm > 0 && here.remainingKm < Math.max(route.swingKm, viewingDistanceKm(target) * LOOK_FROM_VIEWINGS);
    // At the end of everything it turns the right way up long before, so that nothing moves on arrival.
    const lookAtTarget = arrived || swinging || lookingBack || target.group === 'edge' || state.trip.remainingSeconds < LOOK_AT_TARGET_SECONDS;
    plan.direction = direction;
    goal = watching ? lookAlong(directionTo(position, atlas.get('milky-way').position), GALACTIC_NORTH) : lookAtTarget ? lookAt(target) : lookAlong(direction);
    state.orientation = handling.step(state.orientation, dt, { goal });
    // The ship steers itself, so any drag looks around.
    cameras.look(axes.lookYaw + axes.dragYaw, axes.lookPitch + axes.dragPitch, axes.dragging);
    if (arrived) {
      // Watching the world you left would hide the one you came for.
      if (state.keepInViewId && state.keepInViewId !== targetId) commands.keepInView(null);
      cameras.recenter();
      endTrip('flight:arrived');
    }
  }

  /** Turns of the ship at the ending while nobody steers: slowly to the right, with a sway like a boat's. */
  function driftTurn(calm) {
    const share = calm * (settings.get('reducedMotion') ? 0.4 : 1);
    return vec(share * DRIFT.sway * Math.sin(clock * 0.083), -share * DRIFT.turn, share * DRIFT.sway * Math.sin(clock * 0.061 + 1));
  }

  function flyManually(axes, dt) {
    const steering = axes.pitch || axes.yaw || axes.roll || axes.dragYaw || axes.dragPitch;
    const calm = ctx.universe?.ending.calm ?? 0;
    state.drifting = calm > 0 && !axes.throttle && throttle.value === 0;
    if (steering || state.drifting) goal = null;
    cameras.look(axes.lookYaw, axes.lookPitch, axes.looking);
    const ease = axes.fine ? FINE_TURN : 1;
    state.orientation = handling.step(state.orientation, dt, {
      goal,
      wanted: state.drifting && !steering ? driftTurn(calm) : vec(axes.pitch * TURN.pitch * ease, axes.yaw * TURN.yaw * ease, axes.roll * TURN.roll * ease),
      dragTurn: vec(axes.dragPitch * ease, axes.dragYaw * ease, 0),
    });
    throttle.update(axes.throttle, dt);
    showThrottle();

    if (state.drifting) {
      state.speedKmS = DRIFT.kmS * calm;
      setPosition(moveKm(state.position, headingOf(state.orientation), state.speedKmS * dt));
      return;
    }
    const share = state.throttle * (axes.fine ? FINE_FACTOR : 1); // negative in reverse
    state.speedKmS = getSpeed(state.speedId).kmPerSecond * Math.abs(share);
    if (state.speedKmS === 0 || dt === 0) return;
    // The nose keeps pointing the same way; only the direction of travel flips.
    const travel = scale(headingOf(state.orientation), Math.sign(share));
    const result = moveShip(state.position, travel, state.speedKmS * dt, bodies, state.speedKmS <= SKIM_LIMIT_KM_S);
    setPosition(result.position);
    if (result.hit) {
      throttle.reset(); // so after backing into something, "go" flies away from it
      showThrottle();
      state.speedKmS = 0;
      // Holding W against a planet should not repeat the warning every frame.
      if (blockedBy !== result.hit) events.emit('flight:blocked', { bodyId: result.hit.id, backward: share < 0 });
      blockedBy = result.hit;
    } else {
      state.speedKmS = result.movedKm / dt; // a little less while sliding along the limit
      blockedBy = null;
    }
  }

  const colors = new Map(bodies.map((body) => [body.id, new Color(body.color)]));
  const bounceDirection = new Vector3();
  // The Sun counts as white. Other stars color the ship the way they would look beside it.
  const sunTint = starColor(SUN_COLOR_INDEX);
  const starTints = new Map(atlas.stars.map(({ id, star }) => {
    const tint = starColor(star?.colorIndex ?? SUN_COLOR_INDEX).map((channel, i) => channel / sunTint[i]);
    return [id, tint.map((channel) => channel / Math.max(...tint))];
  }));

  /** Starlight reaching the ship, and light bounced off the nearest world. */
  function shipLight(position = state.position, body = atlas.get(state.nearestId)) {
    const { star, direction, km: starKm, strength: day } = starlightAt(position, atlas.stars);
    const km = Math.max(body.radiusKm, distanceKm(position, body.position));
    const toShip = directionTo(body.position, position);
    bounceDirection.set(-toShip.x, -toShip.y, -toShip.z);
    let strength = 0;
    if (body !== star) {
      const toStar = directionTo(body.position, star.position);
      const lit = ((1 + toShip.x * toStar.x + toShip.y * toStar.y + toShip.z * toStar.z) / 2) ** 2;
      const falloff = (starKm / distanceKm(body.position, star.position)) ** 2;
      strength = SUNLIT_WHITE * lit * falloff * (body.radiusKm / km) ** 2 * day;
    }
    const { r, g, b } = colors.get(body.id);
    // Between the stars, the glow of the galaxy's center takes over from the last star.
    const glow = DEEP_SPACE_LIGHT * (1 - day);
    const from = day === 1 ? direction
      : normalize(add(scale(direction, day), scale(normalize(displacementKm(position, GALACTIC_CENTER)), glow)));
    const shine = starTints.get(star.id);
    return {
      sunlit: day * sunVisibility(position, star, atlas.solidsIn(star.position.frame)) + glow,
      sunDirection: new Vector3().copy(from),
      sunColor: shine.map((channel) => 1 + (channel - 1) * day),
      bounceDirection,
      bounceColor: [r * strength, g * strength, b * strength],
    };
  }

  events.on('title:started', () => {
    standing = 'now';
    commands.setTelescope(false);
    if (!state.freeCam) return;
    commands.setFreeCam(false);
    cameras.snap(); // the title lands on the usual view
  });
  events.on('title:done', () => { standing = 'last'; });
  events.on('settings:changed', ({ key }) => {
    if (key !== 'cruiseSeconds' || !plan || plan.fall) return;
    plan.ownSeconds = null;
    startLeg();
  });
  appear(safeSunlitPoint(startBody), startBody);

  return {
    /** Read-only for other systems. */
    state,
    ship,
    /** Light on the ship if it were at `position`, near `body`. For the title sequence. */
    lightAt: shipLight,
    ...commands,
    update({ time, dt }) {
      if (standing && plan) plan.leg.startedAt += time - dt - clock;
      if (standing === 'last') standing = null;
      clock = time;
      let axes = controls.read();
      if (!axes.telescope) telescopeSpent = false;
      telescope.set((axes.telescope && !telescopeSpent) || telescopeKept);
      if (telescope.isOn) {
        telescope.steer(axes, dt);
        axes = { ...axes, ...NO_AIM }; // the ship and its camera stay as they are
      }
      cameras.zoom(axes.wheel);
      state.drifting = false;
      if (state.mode === 'autopilot') flyAutopilot(axes, dt);
      else flyManually(axes, dt);

      const nearest = nearestBody(state.position, bodies);
      state.nearestId = nearest.body.id;
      state.altitudeKm = nearest.altitudeKm;
      offerSpeeds();

      const calm = ctx.universe?.ending.calm ?? 0;
      const effort = state.drifting ? 0 : speedEffort(state.speedKmS); // adrift, nothing works
      const selected = getSpeed(state.speedId).kmPerSecond;
      // Faster settings burn brighter. A cruise has no setting, so it follows the real speed.
      const power = state.drifting ? 0 : plan?.cruise
        ? Math.min(1, effort * 3) * (0.35 + 0.65 * effort)
        : Math.min(1, state.speedKmS / selected) * (0.35 + 0.65 * speedEffort(selected));
      const reducedMotion = settings.get('reducedMotion');
      backing += ((state.reverse ? 1 : 0) - backing) * approach(dt, 0.3);
      let lookDirection = null;
      if (state.keepInViewId) {
        lookDirection = directionTo(state.position, atlas.get(state.keepInViewId).position);
        // The pilot can't see straight behind, so step outside to keep the promise.
        if (state.cameraMode === 'cockpit' && !inCockpitView(state.orientation, lookDirection)) {
          commands.setCameraMode('chase', state.keepInViewId);
        }
      }
      const backward = state.reverse && state.speedKmS > 0;
      const usualView = cameras.update(dt, state.orientation, {
        mode: state.cameraMode, framing: ship.framing, power, effort, backward, time, lookDirection, reducedMotion,
        aspect: view.size.width / view.size.height, stacked: view.size.width <= STACKED_WIDTH,
      });
      state.looking = cameras.isLooking;
      const cameraView = telescope.apply(dt, usualView, ship.framing.hull.halfLength * RISE);
      state.telescope = telescope.state;
      view.setCamera({ anchor: state.position, ...cameraView });
      const light = shipLight();
      view.place(dust.object, state.position);
      const heading = headingOf(state.orientation);
      const along = state.trip && plan.direction ? dot(heading, plan.direction) : backward ? -1 : 1;
      dust.update({
        dt, effort, heading, along, share: dustShare() / (state.telescope?.power ?? 1) ** 3, cameraOffset: cameraView.offset,
        hull: ship.framing.hull, sunlit: light.sunlit, enabled: !reducedMotion,
      });
      view.place(ship.root, state.position);
      ship.root.quaternion.copy(state.orientation);
      ship.update({
        dt, time, power, effort, calm, ftl: state.speedKmS > LIGHT_SPEED_KM_S && !state.drifting,
        speedKmS: state.speedKmS, throttle: state.throttle, reverse: backing, reducedMotion,
        inCockpit: state.cameraMode === 'cockpit', light,
      });
    },
  };
}
