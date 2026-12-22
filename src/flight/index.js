// Phase 1 flight: a marker ship, chase and cockpit views, manual flying and a
// straight-line autopilot. Owned by the flight thread. Keep the public API
// (state, commands and events) described in CLAUDE.md.

import * as THREE from 'three';
import { FINE_SPEEDS, SPEEDS, getSpeed } from '../core/speeds.js';
import { createTrip } from '../core/travel.js';
import { sweep } from '../core/collision.js';
import { arrivalPoint, nearestBody, sunlitPoint, viewingDistanceKm } from '../core/navigation.js';
import {
  distance, normalize, quatFromAxisAngle, quatLookAlong, quatMultiply, quatNormalize, rotate, sub, vec,
} from '../core/vec3.js';
import { createControls } from './controls.js';

const FORWARD = vec(0, 0, -1);
const CHASE_OFFSET = vec(0, 0.013, 0.05); // km: 50 m behind, 13 m above
const TURN_RATE = 0.9; // radians per second
const ALL_SPEEDS = [...FINE_SPEEDS, ...SPEEDS];

export function createFlight({ view, system, settings, events, input, params }) {
  const { bodies } = system;
  const startBody = bodies.find((body) => body.id === params.get('at')) ?? system.get('earth');

  const state = {
    position: { ...vec(), frame: 'solar' },
    orientation: { x: 0, y: 0, z: 0, w: 1 },
    speedKmS: 0, // actual speed right now
    speedId: 'orbital', // selected speed
    throttle: 0, // 0 to 1 share of the selected speed, manual flight only
    mode: 'manual', // 'manual' | 'autopilot'
    cameraMode: 'chase', // 'chase' | 'cockpit'
    targetId: null,
    trip: null, // { targetId, elapsedSeconds, totalSeconds, remainingSeconds, remainingKm, distanceKm }
    nearestId: startBody.id,
    altitudeKm: 0,
  };
  let plan = null; // the active createTrip result and when it began
  let clock = 0;

  const ship = new THREE.Mesh(
    new THREE.ConeGeometry(0.0025, 0.012, 20).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xcfd6df, roughness: 0.6 }),
  );
  view.getLayer('space').scene.add(ship);

  const setPosition = (position) => { state.position = { ...position, frame: 'solar' }; };
  const faceToward = (point) => {
    state.orientation = quatLookAlong(sub(point, state.position));
  };

  function endTrip(eventName, payload) {
    const finished = { ...state.trip };
    plan = null;
    state.trip = null;
    state.mode = 'manual';
    state.throttle = 0;
    state.speedKmS = 0;
    events.emit(eventName, { ...finished, ...payload });
  }

  function beginLeg(carriedSeconds = 0) {
    const target = system.get(state.targetId);
    const trip = createTrip(state.position, arrivalPoint(state.position, target), getSpeed(state.speedId).kmPerSecond);
    plan = { trip, startedAt: clock, carriedSeconds };
    state.mode = 'autopilot';
    faceToward(target.position);
    reportTrip(trip.at(0), 0);
  }

  function reportTrip(progress, legSeconds) {
    const elapsedSeconds = plan.carriedSeconds + legSeconds;
    state.trip = {
      targetId: state.targetId,
      elapsedSeconds,
      totalSeconds: plan.carriedSeconds + plan.trip.totalSeconds,
      remainingSeconds: progress.remainingSeconds,
      remainingKm: progress.remainingKm,
      distanceKm: plan.trip.distanceKm,
    };
  }

  const commands = {
    selectSpeed(id) {
      getSpeed(id); // throws on a bad id
      if (state.speedId === id) return;
      state.speedId = id;
      if (state.mode === 'autopilot') beginLeg(state.trip.elapsedSeconds);
      events.emit('flight:speed', { speedId: id });
    },
    setThrottle(value) {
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
      if (distance(state.position, target.position) <= viewingDistanceKm(target) * 1.001) {
        faceToward(target.position);
        return false;
      }
      beginLeg();
      events.emit('flight:departed', { ...state.trip });
      return true;
    },
    cancelAutopilot() {
      if (state.mode === 'autopilot') endTrip('flight:canceled');
    },
    jumpTo(id) {
      const target = system.get(id);
      commands.cancelAutopilot();
      setPosition(sunlitPoint(target, system.get('sun')));
      faceToward(target.position);
      state.throttle = 0;
      state.speedKmS = 0;
      state.targetId = id;
      events.emit('flight:jumped', { targetId: id });
    },
    setCameraMode(mode) {
      state.cameraMode = mode;
      events.emit('flight:camera', { cameraMode: mode });
    },
  };

  const stepSpeed = (step) => {
    const index = ALL_SPEEDS.findIndex((speed) => speed.id === state.speedId) + step;
    if (ALL_SPEEDS[index]) commands.selectSpeed(ALL_SPEEDS[index].id);
  };
  const stepTarget = (step) => {
    const index = bodies.findIndex((body) => body.id === state.targetId);
    commands.setTarget(bodies[(index + step + bodies.length) % bodies.length].id);
  };
  const controls = createControls(view.canvas, input, settings, (code) => {
    if (/^Digit[1-9]$/.test(code)) commands.selectSpeed(SPEEDS[code.at(-1) - 1].id);
    else if (code === 'BracketLeft') stepSpeed(-1);
    else if (code === 'BracketRight') stepSpeed(1);
    else if (code === 'KeyT') stepTarget(1);
    else if (code === 'KeyG') (state.mode === 'autopilot' ? commands.cancelAutopilot : commands.engageAutopilot)();
    else if (code === 'KeyJ' && state.targetId) commands.jumpTo(state.targetId);
    else if (code === 'KeyC') commands.setCameraMode(state.cameraMode === 'chase' ? 'cockpit' : 'chase');
    else if (code === 'KeyX') { commands.cancelAutopilot(); commands.setThrottle(0); }
  });

  function flyAutopilot() {
    const legSeconds = clock - plan.startedAt;
    const progress = plan.trip.at(legSeconds);
    const stepKm = distance(state.position, progress.position);
    const { position, hit } = sweep(state.position, plan.trip.direction, stepKm, bodies);
    state.speedKmS = plan.trip.speedKmS;
    reportTrip(progress, Math.min(legSeconds, plan.trip.totalSeconds));
    if (hit) {
      setPosition(position);
      endTrip('flight:blocked', { bodyId: hit.id });
      return;
    }
    setPosition(progress.position);
    if (progress.arrived) endTrip('flight:arrived');
  }

  function flyManually(dt) {
    const turnTime = Math.min(dt, 0.1); // steering only; travel always uses the full step
    const axes = controls.read();
    const turn = (axis, angle) => {
      if (angle) state.orientation = quatMultiply(state.orientation, quatFromAxisAngle(axis, angle));
    };
    turn(vec(1, 0, 0), axes.pitch * TURN_RATE * turnTime + axes.dragPitch);
    turn(vec(0, 1, 0), axes.yaw * TURN_RATE * turnTime + axes.dragYaw);
    turn(vec(0, 0, 1), axes.roll * TURN_RATE * turnTime);
    state.orientation = quatNormalize(state.orientation);
    commands.setThrottle(state.throttle + axes.throttle * turnTime);

    state.speedKmS = getSpeed(state.speedId).kmPerSecond * state.throttle;
    if (state.speedKmS === 0) return;
    const direction = normalize(rotate(state.orientation, FORWARD));
    const { position, hit } = sweep(state.position, direction, state.speedKmS * dt, bodies);
    setPosition(position);
    if (hit) {
      state.throttle = 0;
      state.speedKmS = 0;
      events.emit('flight:blocked', { bodyId: hit.id });
    }
  }

  setPosition(sunlitPoint(startBody, system.get('sun')));
  faceToward(startBody.position);

  return {
    /** Read-only for other systems. */
    state,
    ...commands,
    update(frame) {
      clock = frame.time;
      if (state.mode === 'autopilot') flyAutopilot();
      else flyManually(frame.dt);

      const nearest = nearestBody(state.position, bodies);
      state.nearestId = nearest.body.id;
      state.altitudeKm = nearest.altitudeKm;

      const chase = state.cameraMode === 'chase';
      view.setCamera({
        anchor: state.position,
        offset: chase ? rotate(state.orientation, CHASE_OFFSET) : vec(),
        orientation: state.orientation,
      });
      ship.visible = chase;
      view.place(ship, state.position);
      ship.quaternion.copy(state.orientation);
    },
  };
}
