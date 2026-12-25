// The pilot's view: out through a knot-hole in the living hull, sealed by a
// film of clear resin. It shows no numbers; the interface owns every readout.

import * as THREE from 'three';
import { cabinPoint, EYE, OPENING, rimAt } from './cabin.js';
import { add, createRandom, mix, smooth, unit } from './growth.js';
import { createBeads, createBlossoms, createLeaves, createWood, createWoodMaterial } from './parts.js';
import { createMaterial } from './shading.js';
import { createWoodBuilder } from './wood.js';

/** Clear resin: seen only as a sheen near the rim, and by the light it catches. */
function createResin(shared) {
  const geometry = new THREE.PlaneGeometry(2.2, 1.6);
  geometry.translate(EYE[0], EYE[1], EYE[2] - 1.02);
  const plane = new THREE.Mesh(geometry, createMaterial(shared, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertex: `
      varying vec3 vP;
      void main() {
        vec3 p = position; vP = p;
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP;
      void main() {
        //DEPTH
        vec2 q = vP.xy - vec2(${EYE[0].toFixed(2)}, ${EYE[1].toFixed(2)});
        vec2 size = vec2(${OPENING.side.toFixed(2)}, q.y > 0.0 ? ${OPENING.top.toFixed(2)} : ${OPENING.bottom.toFixed(2)});
        float d = length(q / size);
        float edge = smoothstep(0.72, 1.05, d);
        vec3 c = vec3(1.0, 0.62, 0.28) * edge * edge * (0.035 + 0.10 * uSunlit * max(-uSun.z, 0.0));
        // The shield outside shimmers past the window at speed.
        vec2 ray = normalize(q + 1e-4);
        float flow = noise(vec3(ray * 13.0, log(d + 0.02) * 1.3 - uFlow * 1.6 * mix(1.0, -1.0, uReverse)));
        c += uSap * pow(flow, 6.0) * smoothstep(0.5, 1.15, d) * uGust * uGust * 0.22;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  plane.frustumCulled = false;
  plane.renderOrder = 15;
  return plane;
}

export function createTreeCockpit(shared, bark) {
  const group = new THREE.Group();
  const random = createRandom(77);
  const wood = createWoodBuilder();
  const rows = 110;
  const columns = 220;
  wood.sheet(rows, columns, (i, j) => {
    const angle = -(j / columns) * Math.PI * 2; // this way round, faces point inward
    const k = i / rows;
    const { point, strand } = cabinPoint(angle, k);
    return {
      point, uv: [(j / columns) * 6, k * 2.6], ao: mix(0.4, 1, smooth(0, 0.5, strand)),
      moss: smooth(-0.1, -0.9, Math.sin(angle)) * 1.2,
    };
  }, { closed: true });

  const leaves = [];
  const blossoms = [];
  const beads = [];
  const leaf = (point, axis, normal, size) => leaves.push({
    point, axis: unit(axis), normal: unit(normal), size, phase: random() * 6.28, tint: random(),
  });
  /** A spot on the inner side of the rim. */
  const onRim = (angle, k = 0.17) => {
    const { point } = cabinPoint(angle, k);
    const [x, y] = rimAt(angle);
    return { point, inward: unit([-x, -y, 0]) };
  };

  // Vines follow the rim and carry the leaves.
  for (const [from, to, offset, thickness] of [[0.25, 2.2, 0.2, 0.013], [2.9, 0.95, 0.12, 0.011], [3.5, 5.1, 0.2, 0.012], [-0.4, -1.9, 0.14, 0.012]]) {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const angle = mix(from, to, i / 40);
      const { point, inward } = onRim(angle, offset + 0.045 * Math.sin(i * 0.5 + from));
      points.push(add(point, inward, 0.012));
    }
    wood.tube(points, () => thickness, { sides: 6, seed: from, moss: 1 });
    for (let i = 1; i < 40; i++) {
      const angle = mix(from, to, i / 40);
      const upper = smooth(0.1, 0.8, Math.sin(angle));
      if (random() > 0.35 + 0.5 * upper) continue;
      const { inward } = onRim(angle);
      const along = unit(add(points[i + 1], points[i - 1], -1));
      const side = random() < 0.5 ? 1 : -1;
      leaf(points[i], add(add(inward.map((x) => x * 0.35), along, side * 0.8), [0, -0.35 * upper, 0.25]), [inward[0] * 0.4, inward[1] * 0.4 + 0.3, 1], random.between(0.05, 0.1) * (1 + 0.35 * upper));
    }
  }
  // More vines run back along the walls, for a look over the shoulder.
  for (const angle of [0.35, 1.2, 2.0, 2.75, 3.35, -0.25]) {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const k = mix(0.3, 0.93, i / 40);
      const { point } = cabinPoint(angle + 0.14 * Math.sin(k * 11 + angle * 3), k);
      const inward = unit([EYE[0] - point[0], EYE[1] - point[1], 0]);
      points.push(add(point, inward, 0.012));
      if (i < 2) continue;
      const along = unit(add(points[i], points[i - 1], -1));
      const side = i % 2 ? 1 : -1;
      const across = [along[1] * inward[2] - along[2] * inward[1], along[2] * inward[0] - along[0] * inward[2], 0];
      if (random() < 0.75) leaf(points[i], add(add(along, across, side), inward, 0.3), inward, random.between(0.09, 0.17));
      if (i % 9 === 5) blossoms.push({ point: add(points[i], inward, 0.02), axis: inward, size: random.between(0.05, 0.085) });
      if (i % 7 === 3) beads.push({ point: add(points[i], inward, 0.03), size: random.between(0.012, 0.02), kind: i % 2 });
    }
    wood.tube(points, () => 0.014, { sides: 6, seed: angle, moss: 1 });
  }
  // Flowers in the corners and a row of lantern buds.
  for (const [angle, size, k] of [[0.62, 0.085, 0.2], [0.8, 0.06, 0.13], [2.78, 0.085, 0.2], [2.95, 0.05, 0.13], [3.8, 0.06, 0.22], [-0.62, 0.065, 0.22], [0.3, 0.05, 0.22]]) {
    const { point, inward } = onRim(angle, k);
    blossoms.push({ point: add(point, inward, 0.01), axis: unit(add(inward.map((x) => x * 0.7), [0, 0, 1], 0.9)), size });
  }
  for (let i = 0; i < 9; i++) {
    const angle = mix(0.5, 2.64, (i + 0.5) / 9) + random.between(-0.08, 0.08);
    const { point } = onRim(angle, 0.16);
    const drop = random.between(0.05, 0.15) * (Math.abs(Math.cos(angle)) + 0.1);
    const end = add(point, [0, -drop, 0.02]);
    wood.tube([point, add(point, [0.004, -drop * 0.5, 0.012]), end], () => 0.0018, { sides: 4 });
    beads.push({ point: add(end, [0, -0.012, 0]), size: random.between(0.008, 0.014), kind: random() < 0.6 ? 1 : 0 });
  }
  // Glowing caps in the moss along the lower sill.
  for (let i = 0; i < 26; i++) {
    const angle = mix(3.5, 5.92, random());
    const { point, inward } = onRim(angle, random.between(0.13, 0.33));
    beads.push({ point: add(point, inward, 0.008), size: random.between(0.006, 0.015), kind: random() < 0.25 ? 1 : 0 });
  }

  const lights = [...blossoms.map(({ point, size }) => ({ point, size: size * 0.9 })), ...beads.map(({ point, size }) => ({ point, size: size }))];
  group.add(createWood(createWoodMaterial(shared, bark, THREE.DoubleSide), wood, lights),
    createLeaves(shared, leaves), createBlossoms(shared, blossoms), createBeads(shared, beads), createResin(shared));
  return { group, blossoms: blossoms.map(({ point }) => point) };
}
