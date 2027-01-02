// The Dark Moon: a ball of black glass, broken like flint into wide shallow bowls, with shards of the
// same glass standing on it. It gives no light and keeps none. Only what I bring, or wake, stands in it.

import * as THREE from 'three';
import { CLIFFS, MOON, SPIRES } from '../../rules/map.js';
import { isStaged } from '../../rules/echoes.js';
import { createRandom, smooth } from '../../rules/math.js';
import { merge } from '../shapes.js';
import { glassMaterial } from './glass.js';
import { createBeam } from './mirrors.js';

const R = MOON.radius;
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);

/** The ball, cut by many bowls. Around the garden, on top, it stays round: things stand on it there. */
function ground() {
  const random = createRandom(9);
  const bowls = Array.from({ length: 190 }, () => {
    const at = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return { at, deep: 1.5 + 6 * random(), bend: 330 * (0.45 + 1.1 * random()) };
  });
  const geometry = new THREE.SphereGeometry(1, 256, 160);
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    let height = 0;
    for (const { at, deep, bend } of bowls) height = Math.min(height, (1 - at.dot(v)) * bend - deep);
    v.multiplyScalar(R + 0.5 + height * smooth(0.3, 0.52, Math.acos(Math.min(1, v.y))));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** One tall shard with smaller ones at its foot. It is 1 high and about 1 wide, and stands on 0. */
export function shardGeometry(seed) {
  const random = createRandom(seed * 17 + 3);
  const shard = (sides, wide, tall, x, z, lean) => {
    const cut = 0.62 + 0.25 * random();
    const points = [[0, 0], [0.86, 0], [1, 0.1], [0.72 + 0.1 * random(), cut * 0.7], [0.4 + 0.14 * random(), cut], [0, 1]].map(([r, y]) => new THREE.Vector2(r * wide, y * tall));
    const one = new THREE.LatheGeometry(points, sides, random() * 6);
    const { position } = one.attributes;
    // Uneven sides and a slanted tip, so that no two look turned on a wheel.
    const a = random() * 6.28;
    for (let i = 0; i < position.count; i++) {
      const t = position.getY(i) / tall;
      const angle = Math.atan2(position.getZ(i), position.getX(i));
      const k = 0.78 + 0.3 * Math.sin(angle * 2 + a) + 0.12 * Math.sin(angle * 3 + a * 2);
      position.setXYZ(i, position.getX(i) * k + x + lean.x * t * tall, position.getY(i) * (1 - 0.1 * Math.cos(angle + a) * t), position.getZ(i) * k + z + lean.z * t * tall);
    }
    const flat = one.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
  };
  const parts = [shard(5 + (seed % 3), 1, 1, 0, 0, { x: 0, z: 0 })];
  for (let k = 0; k < 6; k++) {
    const a = k + random();
    const far = 0.7 + 0.5 * random();
    parts.push(shard(4 + Math.floor(3 * random()), 0.32 + 0.3 * random(), 0.16 + 0.34 * random() ** 1.5, Math.cos(a) * far, Math.sin(a) * far, { x: Math.cos(a) * 2.2 * random(), z: Math.sin(a) * 2.2 * random() }));
  }
  return merge(parts);
}

export function createMoon() {
  const object = new THREE.Group();
  object.position.copy(three(MOON.center));
  const ball = new THREE.Mesh(ground(), glassMaterial({ scale: 0.012, waves: 0.05, tint: [0.02, 0.024, 0.03], rim: [0.006, 0.011, 0.013] }));
  const glass = glassMaterial({ scale: 0.035, waves: 0.05, tint: [0.03, 0.036, 0.046], rim: [0.016, 0.03, 0.034], flat: true });
  const KINDS = 5;
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const own = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const stand = (list, seed) => {
    const meshes = Array.from({ length: KINDS }, (_, kind) => {
      const mesh = new THREE.InstancedMesh(shardGeometry(kind + seed), glass, Math.ceil(list.length / KINDS));
      mesh.frustumCulled = false;
      mesh.count = 0;
      object.add(mesh);
      return mesh;
    });
    list.forEach(({ foot, tip, radius }, i) => {
      const mesh = meshes[i % KINDS];
      const a = three(foot);
      const along = three(tip).sub(a);
      turn.setFromUnitVectors(up, along.clone().normalize()).multiply(own.setFromAxisAngle(up, i * 2.4));
      mesh.setMatrixAt(mesh.count++, matrix.compose(a.sub(object.position), turn, new THREE.Vector3(radius * 1.15, along.length() * 1.05, radius * 1.15)));
    });
    return meshes;
  };
  const spires = stand(SPIRES, 1);
  const cliffs = stand(CLIFFS, 6);
  const beam = createBeam();
  object.add(beam.group);
  // From afar: a hole in the stars, with the thinnest line of light where its edge catches the fire.
  const edge = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 } },
    vertexShader: `varying vec3 vN, vV;
      void main() { vec4 at = modelMatrix * vec4(position, 1.0); vN = normalize(position); vV = normalize(cameraPosition - at.xyz); gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `varying vec3 vN, vV; uniform float uPower;
      void main() {
        float f = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float lit = smoothstep(-0.5, 0.9, dot(normalize(vN), normalize(vec3(-0.4, 0.25, -0.88))));
        vec3 c = mix(vec3(0.1, 0.24, 0.3), vec3(0.85, 0.5, 0.36), lit * lit);
        gl_FragColor = vec4(c * (pow(f, 9.0) * (0.5 + 1.6 * lit) + 0.1 * pow(f, 3.0)) * uPower, 1.0);
      }`,
  }));
  object.add(ball, edge);
  return {
    object, fall: beam.fall, center: MOON.center, size: MOON.radius * 1.3, within: 9000,
    update({ state, dt, far }) {
      edge.material.uniforms.uPower.value = (1 - 0.6 * state.weather.dark) * smooth(R * 1.25, R * 2.2, far);
      edge.visible = edge.material.uniforms.uPower.value > 0.01;
      for (const mesh of spires) mesh.visible = far < 2600;
      for (const mesh of cliffs) mesh.visible = far < 4000 && !isStaged(state.echo); // the garden's past looks out over open ground
      beam.update({ state, dt });
    },
  };
}
