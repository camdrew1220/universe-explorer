// Flight: moves the ship, runs the autopilot and drives the camera. The public
// API (state, commands and events) is described in CLAUDE.md.

import { SUNLIT_WHITE } from '../engine/sunlight.js';
import { DEFAULT_FOV } from '../engine/view.js';
import { Color, Vector3 } from 'three';
import { FINE_SPEEDS, SPEEDS, getSpeed, speedEffort } from '../core/speeds.js';
import { clearanceRadiusKm, distanceToSphere } from '../core/collision.js';
import { nearestBody, sunlitPoint, viewingDistanceKm } from '../core/navigation.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { distance, normalize, quatLookAlong, rotate, sub, vec } from '../core/vec3.js';
import { createCameras } from './cameras.js';
import { createControls } from './controls.js';
import { approach, createHandling, headingOf, moveShip, sunVisibility } from './handling.js';
import { arrivalSpot, planRoute } from './route.js';
import { createShips } from '../ship/index.js';

const TURN = { pitch: 0.95, yaw: 0.8, roll: 1.5 }; // radians per second
const FINE_FACTOR = 0.1; // speed while Shift is held
const FINE_TURN = 0.35;
const LOOK_AT_TARGET_SECONDS = 3; // face the destination this long before arriving
const SKIM_LIMIT_KM_S = 192; // faster than this, touching the safety limit always stops the ship
const ALL_SPEEDS = [...FINE_SPEEDS, ...SPEEDS];

export function createFlight({ view, system, settings, events, input, params }) {
  const { bodies } = system;
  const sun = system.get('sun');
  const startBody = bodies.find((body) => body.id === params.get('at')) ?? system.get('earth');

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
    trip: null, // { targetId, elapsedSeconds, totalSeconds, remainingSeconds, remainingKm, distanceKm, aroundIds }
    nearestId: startBody.id,
    altitudeKm: 0,
  };
  // The active trip. Progress is worked out from the clock, never added up:
  // traveled = legStartKm + speed * (clock - legStart). A new leg starts when the speed changes.
  let plan = null;
  let clock = 0;
  let goal = null; // orientation to settle into, or null when the player is steering
  let blockedBy = null; // the body we are already resting against

  const handling = createHandling();
  const cameras = createCameras(DEFAULT_FOV);
  const ship = createShips(view.renderer, settings);
  let backing = 0; // 0 forward to 1 reverse, eased for the ship's look
  view.getLayer('space').scene.add(ship.root);

  const setPosition = (position) => { state.position = { ...position, frame: 'solar' }; };
  /** Look along a direction with ecliptic north up, or the ship's own up if that is nearly overhead. */
  const lookAlong = (direction) => quatLookAlong(direction,
    Math.abs(normalize(direction).z) > 0.98 ? rotate(state.orientation, vec(0, 1, 0)) : undefined);
  const lookAt = (point) => lookAlong(sub(point, state.position));

  /** Cut to a new place: no turning, no camera swing. */
  function appear(position, body) {
    setPosition(position);
    state.orientation = lookAt(body.position);
    goal = null;
    blockedBy = null;
    handling.reset();
    cameras.snap();
  }

  function endTrip(eventName, payload) {
    const finished = { ...state.trip };
    plan = null;
    state.trip = null;
    state.mode = 'manual';
    state.throttle = 0;
    state.speedKmS = 0;
    events.emit(eventName, { ...finished, ...payload });
  }

  function reportTrip(traveledKm, legSeconds) {
    const { route, speedKmS, earlierSeconds, legStartKm } = plan;
    const legTotal = (route.distanceKm - legStartKm) / speedKmS;
    state.trip = {
      targetId: state.targetId,
      elapsedSeconds: earlierSeconds + Math.min(legSeconds, legTotal),
      totalSeconds: earlierSeconds + legTotal,
      remainingSeconds: Math.max(0, legTotal - legSeconds),
      remainingKm: route.distanceKm - traveledKm,
      distanceKm: route.distanceKm,
      aroundIds: route.aroundIds,
    };
  }

  function startLeg(legStartKm, earlierSeconds) {
    Object.assign(plan, {
      legStart: clock, legStartKm, earlierSeconds, speedKmS: getSpeed(state.speedId).kmPerSecond,
    });
    state.speedKmS = plan.speedKmS;
    reportTrip(legStartKm, 0);
  }

  const commands = {
    selectSpeed(id) {
      getSpeed(id); // throws on a bad id
      if (state.speedId === id) return;
      state.speedId = id;
      if (plan) startLeg(state.trip.distanceKm - state.trip.remainingKm, state.trip.elapsedSeconds);
      events.emit('flight:speed', { speedId: id });
    },
    setThrottle(value) {
      if (state.mode === 'autopilot' || !Number.isFinite(value)) return;
      state.throttle = Math.min(1, Math.max(0, value));
    },
    setTarget(id) {
      if (id !== null) system.get(id); // throws on a bad id
      if (state.mode === 'autopilot' && id !== state.targetId) commands.cancelAutopilot();
      state.targetId = id;
      events.emit('flight:target', { targetId: id });
    },
    engageAutopilot() {
      if (!state.targetId || state.mode === 'autopilot') return false;
      const target = system.get(state.targetId);
      cameras.recenter();
      if (distance(state.position, target.position) <= viewingDistanceKm(target) * 1.001) {
        state.throttle = 0;
        goal = lookAt(target.position); // already here
        return false;
      }
      const route = planRoute(state.position, arrivalSpot(state.position, target, sun, bodies), bodies);
      plan = { route };
      blockedBy = null;
      state.mode = 'autopilot';
      state.throttle = 0;
      startLeg(0, 0);
      events.emit('flight:departed', { ...state.trip });
      return true;
    },
    cancelAutopilot() {
      if (state.mode !== 'autopilot') return;
      goal = null;
      endTrip('flight:canceled');
    },
    jumpTo(id) {
      const target = system.get(id);
      commands.cancelAutopilot();
      appear(safeSunlitPoint(target), target);
      state.throttle = 0;
      state.speedKmS = 0;
      state.targetId = id;
      events.emit('flight:jumped', { targetId: id });
    },
    setCameraMode(mode) {
      if (mode !== 'chase' && mode !== 'cockpit') throw new Error(`Unknown camera: ${mode}`);
      state.cameraMode = mode;
      cameras.snap();
      events.emit('flight:camera', { cameraMode: mode });
    },
  };

  /** The usual sunlit viewpoint, moved around the body if a moon is in the way. */
  function safeSunlitPoint(target) {
    const isClear = (point) => bodies.every((body) => body === target
      || (distance(point, body.position) > clearanceRadiusKm(body) * 1.5
        && distanceToSphere(point, normalize(sub(target.position, point)), body.position, body.radiusKm)
          > distance(point, target.position)));
    for (const phase of [50, 35, 65, 20, -35, -50, -65]) {
      const point = sunlitPoint(target, sun, phase);
      if (isClear(point)) return point;
    }
    return sunlitPoint(target, sun);
  }

  const stepSpeed = (step) => {
    const index = ALL_SPEEDS.findIndex((speed) => speed.id === state.speedId) + step;
    if (ALL_SPEEDS[index]) commands.selectSpeed(ALL_SPEEDS[index].id);
  };
  const stepTarget = (step) => {
    const index = bodies.findIndex((body) => body.id === state.targetId);
    const next = index < 0 && step < 0 ? bodies.length - 1 : (index + step + bodies.length) % bodies.length;
    commands.setTarget(bodies[next].id);
  };
  const stop = () => {
    commands.cancelAutopilot();
    commands.setThrottle(0);
  };
  const controls = createControls(view.canvas, input, settings, ({ code, shiftKey }) => {
    if (/^Digit[1-9]$/.test(code)) commands.selectSpeed(SPEEDS[code.at(-1) - 1].id);
    else if (code === 'BracketLeft') stepSpeed(-1);
    else if (code === 'BracketRight') stepSpeed(1);
    else if (code === 'KeyT') stepTarget(shiftKey ? -1 : 1);
    else if (code === 'KeyG') (state.mode === 'autopilot' ? commands.cancelAutopilot : commands.engageAutopilot)();
    else if (code === 'KeyJ' && state.targetId) commands.jumpTo(state.targetId);
    else if (code === 'KeyC') commands.setCameraMode(state.cameraMode === 'chase' ? 'cockpit' : 'chase');
    else if (code === 'KeyX') stop();
    else if (code === 'Space') {
      if (state.mode === 'autopilot' || state.throttle > 0) stop();
      else commands.setThrottle(1);
    } else if (code === 'KeyF' && state.targetId && !plan) {
      goal = lookAt(system.get(state.targetId).position);
      cameras.recenter();
    } else if (code === 'KeyR' && !plan) {
      goal = lookAlong(headingOf(state.orientation));
      cameras.recenter();
    }
  });

  function flyAutopilot(axes, dt) {
    const legSeconds = Math.max(0, clock - plan.legStart);
    const { route, legStartKm, speedKmS } = plan;
    const traveledKm = Math.min(route.distanceKm, legStartKm + speedKmS * legSeconds);
    const arrived = traveledKm >= route.distanceKm;
    const target = system.get(state.targetId);
    const { position, direction } = route.at(traveledKm);

    if (!route.clear) {
      // No way around was found, so check the straight line as we go.
      const from = state.position;
      const step = moveShip(from, direction, distance(from, position), bodies, false);
      if (step.hit) {
        setPosition(step.position);
        endTrip('flight:blocked', { bodyId: step.hit.id });
        return;
      }
    }
    setPosition(position);
    reportTrip(traveledKm, legSeconds);
    const lookAtTarget = arrived || state.trip.remainingSeconds < LOOK_AT_TARGET_SECONDS;
    goal = lookAtTarget ? lookAt(target.position) : lookAlong(direction);
    state.orientation = handling.step(state.orientation, dt, { goal });
    // The ship steers itself, so a plain drag looks around too.
    cameras.look(axes.lookYaw + axes.dragYaw, axes.lookPitch + axes.dragPitch);
    if (arrived) {
      cameras.recenter();
      endTrip('flight:arrived');
    }
  }

  function flyManually(axes, dt) {
    const steering = axes.pitch || axes.yaw || axes.roll || axes.dragYaw || axes.dragPitch;
    if (steering) {
      goal = null;
      cameras.recenter();
    }
    cameras.look(axes.lookYaw, axes.lookPitch);
    const ease = axes.fine ? FINE_TURN : 1;
    state.orientation = handling.step(state.orientation, dt, {
      goal,
      wanted: vec(axes.pitch * TURN.pitch * ease, axes.yaw * TURN.yaw * ease, axes.roll * TURN.roll * ease),
      dragTurn: vec(axes.dragPitch * ease, axes.dragYaw * ease, 0),
    });
    if (axes.throttle) commands.setThrottle(state.throttle + axes.throttle * Math.min(dt, 0.1) * 0.9);

    state.speedKmS = getSpeed(state.speedId).kmPerSecond * state.throttle * (axes.fine ? FINE_FACTOR : 1);
    if (state.speedKmS === 0 || dt === 0) return;
    const result = moveShip(state.position, headingOf(state.orientation), state.speedKmS * dt, bodies,
      state.speedKmS <= SKIM_LIMIT_KM_S);
    setPosition(result.position);
    if (result.hit) {
      state.throttle = 0;
      state.speedKmS = 0;
      // Holding W against a planet should not repeat the warning every frame.
      if (blockedBy !== result.hit) events.emit('flight:blocked', { bodyId: result.hit.id });
      blockedBy = result.hit;
    } else {
      state.speedKmS = result.movedKm / dt; // a little less while sliding along the limit
      blockedBy = null;
    }
  }

  const colors = new Map(bodies.map((body) => [body.id, new Color(body.color)]));
  const bounceDirection = new Vector3();

  /** Sunlight reaching the ship, and sunlight bounced off the nearest world. */
  function shipLight() {
    const body = system.get(state.nearestId);
    const away = sub(state.position, body.position);
    const km = Math.max(body.radiusKm, distance(state.position, body.position));
    const toShip = normalize(away);
    bounceDirection.set(-toShip.x, -toShip.y, -toShip.z);
    let strength = 0;
    if (body !== sun) {
      const toSun = normalize(sub(sun.position, body.position));
      const lit = ((1 + toShip.x * toSun.x + toShip.y * toSun.y + toShip.z * toSun.z) / 2) ** 2;
      const falloff = (distance(state.position, sun.position) / distance(body.position, sun.position)) ** 2;
      strength = SUNLIT_WHITE * lit * falloff * (body.radiusKm / km) ** 2;
    }
    const { r, g, b } = colors.get(body.id);
    return {
      sunlit: sunVisibility(state.position, sun, bodies),
      sunDirection: new Vector3().copy(normalize(sub(sun.position, state.position))),
      bounceDirection,
      bounceColor: [r * strength, g * strength, b * strength],
    };
  }

  appear(safeSunlitPoint(startBody), startBody);

  return {
    /** Read-only for other systems. */
    state,
    ship,
    ...commands,
    update({ time, dt }) {
      clock = time;
      const axes = controls.read();
      cameras.zoom(axes.wheel);
      if (state.mode === 'autopilot') flyAutopilot(axes, dt);
      else flyManually(axes, dt);

      const nearest = nearestBody(state.position, bodies);
      state.nearestId = nearest.body.id;
      state.altitudeKm = nearest.altitudeKm;

      const speed = getSpeed(state.speedId);
      const share = Math.min(1, state.speedKmS / speed.kmPerSecond);
      const power = share * (0.35 + 0.65 * speedEffort(speed.kmPerSecond)); // faster settings burn brighter
      const reducedMotion = settings.get('reducedMotion');
      backing += ((state.reverse ? 1 : 0) - backing) * approach(dt, 0.3);
      view.setCamera({
        anchor: state.position, ...cameras.update(dt, state.orientation, state.cameraMode, power, ship.framing, view.size.width / view.size.height),
      });
      view.place(ship.root, state.position);
      ship.root.quaternion.copy(state.orientation);
      ship.update({
        dt, time, power, effort: speedEffort(state.speedKmS), ftl: state.speedKmS > LIGHT_SPEED_KM_S,
        speedKmS: state.speedKmS, throttle: state.throttle, reverse: backing, reducedMotion,
        inCockpit: state.cameraMode === 'cockpit', light: shipLight(),
      });
    },
  };
}
