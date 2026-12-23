// Scenes 1 and 2, and the landing: the real ship beside the real Earth, drawn by
// the game itself at true scale. Only the camera and the ship's place are the film's.

import * as THREE from 'three';
import { createBlossoms } from '../ship/tree/parts.js';
import { createRandom } from './cathedral/lights.js';
import { createCurve, homeAt, smooth } from './path.js';

const METER = 0.001;
const EARTH_BELOW = (31 * Math.PI) / 180; // how far above Earth's center the camera looks
const EXTRA_BUDS = 340;
const START_KM = homeAt(0).earthKm;

export function createHome({ system, view, flight, sunlight }) {
  const earth = system.get('earth');
  const sun = system.get('sun');
  const tree = flight.ship.useTree(true);
  const { shared, outside, grown } = tree;

  // Directions, all in the solar system's axes
  const earthAt = new THREE.Vector3().copy(earth.position);
  const toSun = new THREE.Vector3().copy(sun.position).sub(earthAt).normalize();
  const upward = new THREE.Vector3(0, 0, 1).addScaledVector(toSun, -toSun.z).normalize();
  const touching = Math.asin(earth.radiusKm / START_KM); // the Sun meets Earth's edge at this angle from its center
  const toEarth = (climb, out) => {
    const angle = touching + climb;
    return out.copy(toSun).multiplyScalar(Math.cos(angle)).addScaledVector(upward, -Math.sin(angle));
  };
  const forward = toEarth(0, new THREE.Vector3());
  const up = upward.clone().addScaledVector(forward, -upward.dot(forward)).normalize();
  forward.multiplyScalar(Math.cos(EARTH_BELOW)).addScaledVector(up, Math.sin(EARTH_BELOW)).normalize();
  up.addScaledVector(forward, -up.dot(forward)).normalize();
  const right = new THREE.Vector3().crossVectors(forward, up);
  /** The camera's direction through the whole film. */
  const facing = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, forward.clone().negate()));

  // The ship flies toward the camera, turned a little to show its side.
  const shipTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.10, (Math.PI * 147) / 180, 0.04, 'YXZ'));
  // The first blossom: high on the crown, on the side the camera sees.
  const toVector = ([x, y, z]) => new THREE.Vector3(x, y, z);
  const seen = new THREE.Vector3();
  const seenFrom = new THREE.Vector3();
  const across = new THREE.Vector3();
  const toCamera = new THREE.Vector3(0, 0, 1).applyQuaternion(shipTurn.clone().invert());
  let first = null;
  let best = -Infinity;
  for (const blossom of grown.blossoms) {
    if (blossom.point[1] < 3) continue; // only the ones out on the branches
    seen.set(...blossom.point).applyQuaternion(shipTurn);
    const faces = new THREE.Vector3(...blossom.axis).applyQuaternion(shipTurn).z;
    // Leaves and wood in the way would spoil the first picture.
    let blocked = 0;
    const check = (point) => {
      across.set(...point).sub(seenFrom.set(...blossom.point));
      const ahead = across.dot(toCamera);
      if (ahead < 0.05 || ahead > 2) return;
      if (across.addScaledVector(toCamera, -ahead).length() < 0.42) blocked += 1;
    };
    for (const leaf of grown.leaves) check(leaf.point);
    const score = seen.y * 0.15 + faces * 1.5 - blocked * 0.35;
    if (score > best) { best = score; first = blossom; }
  }
  // Clear the leaves in front of it while the film runs.
  const cleared = [];
  grown.leaves.forEach((leaf, i) => {
    const leafAt = across.set(...leaf.point).addScaledVector(toVector(leaf.axis), leaf.size * 0.5).sub(seenFrom.set(...first.point));
    const ahead = leafAt.dot(toCamera);
    if (ahead < -0.1 || ahead > 3) return;
    if (leafAt.addScaledVector(toCamera, -ahead).length() > 0.42 + 0.25 * leaf.size) return;
    cleared.push([i, leaf.size]);
    tree.leafSizes.setW(i, 0);
  });
  tree.leafSizes.needsUpdate = true;
  const firstAt = new THREE.Vector3(...first.point);
  shared.uWakeAt.value.copy(firstAt);

  // Hundreds of small buds among the leaves, only for the film. They fold away in the dive.
  const random = createRandom(9);
  const buds = [];
  while (buds.length < EXTRA_BUDS) {
    const { point, normal, axis } = grown.leaves[Math.floor(random() * grown.leaves.length)];
    if (Math.hypot(...point.map((x, i) => x - first.point[i])) < 0.6) continue;
    buds.push({ point: point.map((x, i) => x + normal[i] * 0.12), axis: normal.map((x, i) => x + axis[i] * 0.3), size: 0.12 + 0.14 * random() });
  }
  const extra = createBlossoms(shared, buds);
  const budWake = { value: 0 };
  extra.traverse(({ material }) => { if (material) material.uniforms.uWake = budWake; });
  outside.add(extra);

  // Darkness between the ship and everything behind it.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uDark: { value: 1 } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uDark;
      void main() {
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(0.0, 0.0, 0.0, uDark);
      }`,
  }));
  veil.frustumCulled = false;
  // After worlds and their air, and before the ship's glow, which moves up to make room.
  const ABOVE_AIR = 20;
  veil.renderOrder = ABOVE_AIR + 1;
  const glowing = [];
  outside.traverse((part) => { if (part.renderOrder > 0) glowing.push(part); });
  for (const part of glowing) part.renderOrder += ABOVE_AIR;
  view.getLayer('space').scene.add(veil);

  const pose = { ship: new THREE.Vector3(), offset: new THREE.Vector3(), camera: new THREE.Quaternion(), turn: new THREE.Quaternion() };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  /** The ship's center seen from the camera, in meters. */
  function shipSeen({ shipMeters, shipFocus }, out) {
    out.copy(firstAt).multiplyScalar(-(1 - shipFocus)).applyQuaternion(shipTurn);
    out.z -= shipMeters;
    out.y += (-0.035 * smooth(40, 900, shipMeters) - 0.05 * smooth(20, 60, shipMeters) * (1 - smooth(60, 600, shipMeters))) * shipMeters;
    return out;
  }

  /** Where the camera and ship are at a story time. */
  function storyPose(time, turnDown) {
    const now = homeAt(time);
    toEarth((now.sunClimb * Math.PI) / 180, a).multiplyScalar(-START_KM);
    pose.ship.copy(earthAt).add(a).addScaledVector(forward, -(now.earthKm - START_KM));
    pose.camera.copy(facing).multiply(turnDown);
    pose.offset.copy(shipSeen(now, b)).multiplyScalar(-METER).applyQuaternion(facing);
    pose.turn.copy(facing).multiply(shipTurn);
    return now;
  }

  // The landing ---------------------------------------------------------------
  const end = { ship: new THREE.Vector3(), offset: new THREE.Vector3(), camera: new THREE.Quaternion(), turn: new THREE.Quaternion() };
  function readGameView() {
    const { camera } = view;
    end.ship.copy(flight.state.position);
    end.offset.copy(camera.offset);
    end.camera.copy(camera.orientation);
    end.turn.copy(flight.state.orientation);
  }
  const plain = ({ x, y, z, w }) => ({ x, y, z, w });
  function showGameView() {
    veil.visible = false;
    view.setCamera({ anchor: flight.state.position, offset: end.offset, orientation: plain(end.camera) });
    view.place(flight.ship.root, flight.state.position);
    flight.ship.root.quaternion.copy(end.turn);
  }
  const between = (from, to, t, out) => { // turn one direction into another, at an even pace
    const spin = new THREE.Quaternion().setFromUnitVectors(from, to);
    return out.copy(from).applyQuaternion(new THREE.Quaternion().slerp(spin, t));
  };
  const back = new THREE.Vector3(0, 0, 1);

  function land({ home, together }) {
    const s = home * home * home * (home * (home * 6 - 15) + 10);
    if (together) {
      // The ship swings around Earth into the daylight, and the camera falls in behind it.
      const fromEarth = a.copy(pose.ship).sub(earthAt);
      const r0 = fromEarth.length();
      const from = fromEarth.clone().normalize();
      const to = b.copy(end.ship).sub(earthAt).clone();
      const r1 = to.length();
      const seen0 = pose.offset.clone().applyQuaternion(pose.camera.clone().invert());
      const seen1 = end.offset.clone().applyQuaternion(end.camera.clone().invert());
      pose.camera.slerp(end.camera, s);
      const [m0, m1] = [seen0.length(), seen1.length()];
      const wide = 1 + 0.5 * Math.sin(Math.PI * s); // give the turn a little room
      pose.offset.copy(between(seen0.normalize(), seen1.normalize(), s, new THREE.Vector3()))
        .multiplyScalar(Math.exp(Math.log(m0) * (1 - s) + Math.log(m1) * s) * wide).applyQuaternion(pose.camera);
      pose.ship.copy(between(from, to.normalize(), s, new THREE.Vector3()))
        .multiplyScalar(Math.exp(Math.log(r0) * (1 - s) + Math.log(r1) * s)).add(earthAt);
      pose.turn.slerp(end.turn, s);
    } else {
      // Fall from far away toward the game's own view, turning on the way.
      const start = a.copy(pose.ship).sub(end.ship).add(pose.offset).sub(end.offset).clone();
      const km = start.length();
      const local = start.normalize().applyQuaternion(pose.camera.clone().invert());
      const turned = smooth(0, 0.72, home);
      pose.camera.slerp(end.camera, turned);
      const far = Math.log(km);
      const fall = createCurve([
        [0, far], [0.2, Math.min(far - 1, Math.log(3e6))], [0.5, Math.min(far - 2, Math.log(5e4))],
        [0.72, Math.log(900)], [0.9, Math.log(0.12)], [1, Math.log(0.004)],
      ]);
      const left = Math.max(0, Math.exp(fall(home)) - 0.004 * smooth(0.6, 1, home));
      pose.offset.copy(between(local, back, smooth(0, 0.6, home), new THREE.Vector3())).multiplyScalar(left)
        .applyQuaternion(pose.camera).add(end.offset);
      pose.ship.copy(end.ship);
      pose.turn.copy(end.turn);
    }
    if (home >= 1) {
      pose.offset.copy(end.offset);
      pose.camera.copy(end.camera);
      pose.ship.copy(end.ship);
      pose.turn.copy(end.turn);
    }
    return s;
  }

  return {
    facing,
    readGameView,
    showGameView,
    /**
     * The wood near the first blossom, seen from the film's first picture, in meters:
     * { points: [x, y, z, ...], limbs: [{ points: [[x, y, z], ...], radius }] }.
     */
    branchesSeen() {
      const from = shipSeen(homeAt(0), new THREE.Vector3());
      const { wood, triangles } = grown;
      const pick = createRandom(31);
      const out = [];
      const near = [];
      for (let i = 0; i < triangles.length; i += 3) {
        const v = triangles[i] * 3;
        const away = Math.hypot(wood[v] - first.point[0], wood[v + 1] - first.point[1], wood[v + 2] - first.point[2]);
        if (away < 5) near.push(i);
      }
      for (let n = 0; n < 9000; n++) {
        const i = near[Math.floor(pick() * near.length)];
        const [u, w] = [pick(), pick()];
        const weights = [1 - Math.sqrt(u), Math.sqrt(u) * (1 - w), Math.sqrt(u) * w];
        a.set(0, 0, 0);
        weights.forEach((weight, k) => a.addScaledVector(b.fromArray(wood, triangles[i + k] * 3), weight));
        a.applyQuaternion(shipTurn).add(from);
        if (a.z < -0.3) out.push(a.x, a.y, a.z);
      }
      const limbs = [];
      for (const { points, radius } of grown.limbs) {
        const seenAt = points.map((point) => a.set(...point).applyQuaternion(shipTurn).add(from).toArray());
        const inView = seenAt.filter(([x, y, z]) => z < -0.6 && z > -9 && Math.abs(x) < -0.8 * z && Math.abs(y) < -0.5 * z);
        if (inView.length > 2 && seenAt.every(([, , z]) => z < -0.3)) limbs.push({ points: seenAt, radius });
      }
      return { points: out, limbs };
    },
    /**
     * Set the camera, then the ship's place. Call before sunlight and worlds update.
     * @param landing { home, together } from path.js, or null while the film runs
     */
    place(time, turnDown, landing) {
      const now = storyPose(time, turnDown);
      const s = landing ? land(landing) : 0;
      const far = pose.ship.distanceTo(earthAt);
      view.setCamera({ anchor: { x: pose.ship.x, y: pose.ship.y, z: pose.ship.z }, offset: pose.offset, orientation: plain(pose.camera) });
      return { ...now, landed: s, far };
    },
    /** Where Earth and the Sun are for the camera just set: directions, and the angle from Earth's middle to its edge. */
    horizon(out) {
      a.copy(pose.ship).add(pose.offset);
      const undo = pose.camera.clone().invert();
      out.earth.copy(earthAt).sub(a);
      out.edge = Math.asin(Math.min(1, earth.radiusKm / out.earth.length()));
      out.earth.normalize().applyQuaternion(undo);
      out.sun.copy(sun.position).sub(a).normalize().applyQuaternion(undo);
    },
    updateShip({ dt, time }, now, landing) {
      const { ship } = flight;
      const position = { x: pose.ship.x, y: pose.ship.y, z: pose.ship.z };
      view.place(ship.root, position);
      ship.root.quaternion.copy(pose.turn);
      const home = landing ? (landing.together ? now.landed : 1) : 0;
      const toOne = (x) => x + (1 - x) * home;
      ship.update({
        dt, time, power: now.power * (1 - home), effort: 0, ftl: false, speedKmS: 0, throttle: 0, reverse: 0,
        reducedMotion: false, inCockpit: false, light: flight.lightAt(position, earth),
        wake: { front: now.wake + 60 * home, spark: toOne(now.spark), starlight: toOne(now.starlight), sap: toOne(now.sap) },
      });
      budWake.value = landing && !landing.together ? 0 : now.wake * (1 - smooth(0.3, 0.8, landing ? landing.home : 0));
      const dark = Math.max(now.veil, 1 - now.shown) * (1 - (landing ? smooth(0, 0.25, landing.home) : 0));
      veil.visible = dark > 0;
      veil.material.uniforms.uDark.value = dark;
      const km = 3;
      veil.position.set(0, 0, -km).applyQuaternion(pose.camera);
      veil.quaternion.copy(pose.camera);
      veil.scale.setScalar(km * 8);
      sunlight.update();
    },
    dispose() {
      flight.ship.useTree(false);
      for (const part of glowing) part.renderOrder -= ABOVE_AIR;
      for (const [i, size] of cleared) tree.leafSizes.setW(i, size);
      tree.leafSizes.needsUpdate = true;
      outside.remove(extra);
      extra.traverse(({ geometry, material }) => { geometry?.dispose(); material?.dispose(); });
      veil.removeFromParent();
      veil.geometry.dispose();
      veil.material.dispose();
    },
  };
}
