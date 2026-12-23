// The web of galaxies: strands of light strung between empty bubbles, dotted with
// galaxies. Then the same strands draw together and stand up into
// the pillars of the cathedral, whose dust gathers around them.

import * as THREE from 'three';
import { createRandom } from './cathedral/lights.js';
import { PILLARS } from './cathedral/shape.js';

const SIZE = 560; // millions of light-years across the block that is filled
const STEPS = 12; // pieces in each strand
const COUNTS = {
  low: { nodes: 900, galaxies: 24000 }, medium: { nodes: 1700, galaxies: 64000 }, high: { nodes: 1700, galaxies: 100000 },
};

const between = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bell = (random) => random() + random() + random() - 1.5; // about -1.5 to 1.5, mostly near 0

/** Where galaxies gather, and the strands between those places. Our own is the first, in the middle. */
function* layOut(count, random) {
  const bubbles = [];
  while (bubbles.length < 95) {
    const at = [0, 0, 0].map(() => (random() - 0.5) * SIZE * 1.1);
    const radius = 34 + 44 * random();
    if (Math.hypot(...at) > radius + 5) bubbles.push({ at, radius });
  }
  const nodes = [[0, 0, 0]];
  for (let tries = 0; nodes.length < count && tries < count * 60; tries++) {
    if (tries % 400 === 0) yield;
    const at = [0, 0, 0].map(() => (random() - 0.5) * SIZE);
    if (bubbles.some((bubble) => between(at, bubble.at) < bubble.radius)) continue;
    if (nodes.some((node) => between(at, node) < 13)) continue;
    nodes.push(at);
  }
  const mass = nodes.map(() => Math.exp(bell(random) * 1.25));
  mass[0] = 1.6;
  // Two places are joined if no third place is nearer to both. That draws webs, not tangles.
  const strands = [];
  for (let i = 0; i < nodes.length; i++) {
    if (i % 12 === 0) yield;
    const near = nodes.map((node, j) => [between(nodes[i], node), j]).sort((a, b) => a[0] - b[0]).slice(1, 16);
    for (const [length, j] of near) {
      if (j < i || length > 95) continue;
      if (near.some(([other, k]) => other < length && between(nodes[j], nodes[k]) < length)) continue;
      strands.push({ from: i, to: j, length, weight: Math.min(3, Math.sqrt(mass[i] * mass[j])) });
    }
  }
  for (const strand of strands) {
    const [a, b] = [nodes[strand.from], nodes[strand.to]];
    const sway = [1, 2, 3].map((n) => [0, 1, 2].map(() => (bell(random) * strand.length * 0.13) / n));
    strand.at = (t) => a.map((x, k) => x + (b[k] - x) * t + sway.reduce((sum, wave, n) => sum + wave[k] * Math.sin((n + 1) * Math.PI * t), 0));
  }
  return { nodes, mass, strands };
}

const PLACE = `
  uniform float uFar, uShown, uGathered, uHeight;
  uniform vec3 uEye;  // the camera in the cathedral
  uniform mat3 uTurn; // from the cathedral's axes to the camera's
  attribute vec3 goal;
  // One by one, from the ground up, each part finds its place on a pillar.
  float settled(float seed) {
    float late = 0.34 * seed + 0.20 * smoothstep(-8.0, 24.0, goal.y);
    float m = clamp((uGathered - late) / 0.46, 0.0, 1.0);
    return m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
  }
  // Where its pillar is for the camera, brought to arm's length like the web.
  vec3 onPillar() { return uTurn * (goal - uEye) * 0.1; }
  vec3 between(vec3 web, vec3 pillar, float m, float seed) {
    return mix(web * 2.2, pillar, m) + sin(vec3(1.0, 1.7, 2.3) * (seed * 40.0) + m * 3.0) * 0.35 * m * (1.0 - m);
  }`;

const GALAXY_VERTEX = `
  ${PLACE}
  attribute vec4 kind; // how crowded its place is, brightness, seed, tilt
  varying vec3 vColor;
  varying vec3 vShape; // tilt, flatness, how much of its shape can be seen
  void main() {
    float m = settled(kind.z);
    vec3 web = position / uFar - vec3(0.0, 0.0, 1.0);
    float d = length(web);
    gl_Position = projectionMatrix * vec4(between(web, onPillar(), m, kind.z), 1.0);
    float scale = uHeight / 1080.0;
    float size = mix(clamp((0.8 + 1.7 * kind.y) / (0.25 + d), 0.9, 7.0), 1.4, m) * scale;
    float pixels = max(size, 1.3);
    gl_PointSize = pixels * 2.4 + 1.0;
    vec3 tint = mix(vec3(0.52, 0.60, 1.0), vec3(0.88, 0.72, 0.96), smoothstep(0.10, 0.5, kind.x));
    tint = mix(tint, vec3(1.0, 0.80, 0.54), smoothstep(0.5, 0.95, kind.x));
    tint = mix(tint, vec3(1.0, 0.70, 0.50), m);
    float depth = smoothstep(0.05, 0.30, d) * exp(-max(d - 0.6, 0.0) * 1.35);
    float light = mix((0.10 + 1.5 * kind.y * kind.y) * (0.55 + 1.1 * kind.x) * depth * 1.5, 0.05 + 0.5 * kind.y * kind.y, m);
    float faint = min(1.0, size / 1.3); // too small to draw: dimmer instead
    vColor = tint * light * faint * faint * uShown;
    vShape = vec3(kind.w * 6.2832, 0.35 + 0.65 * fract(kind.w * 7.7), smoothstep(3.0, 6.0, size) * (1.0 - m));
  }`;

const GALAXY_FRAGMENT = `
  varying vec3 vColor;
  varying vec3 vShape;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float c = cos(vShape.x), s = sin(vShape.x);
    vec2 q = vec2(c * p.x + s * p.y, (c * p.y - s * p.x) / mix(1.0, vShape.y, vShape.z));
    float d = dot(q, q);
    float light = exp(-d * 4.5) * mix(1.0, 0.45, vShape.z) + vShape.z * 1.2 * exp(-d * 40.0);
    gl_FragColor = vec4(vColor * light * smoothstep(1.0, 0.6, dot(p, p)), 1.0);
  }`;

const STRAND_VERTEX = `
  ${PLACE}
  attribute vec3 way;      // the way the strand runs here
  attribute vec3 goalWay;
  attribute vec4 kind;     // along (0 to 1), side (-1 or 1), weight, seed
  attribute vec2 wide;     // half its width: in the web, on the pillar
  varying vec4 vAt;        // along, side, weight, seed
  varying vec3 vColor;
  varying float vSettled;
  void main() {
    float m = settled(kind.w);
    vec3 web = position / uFar - vec3(0.0, 0.0, 1.0);
    float d = length(web);
    vec3 p = between(web, onPillar(), m, kind.w);
    vec3 run = normalize(mix(normalize(way), uTurn * goalWay, m) + 1e-4);
    vec3 side = normalize(cross(run, p) + 1e-5);
    float bow = sqrt(max(sin(3.1416 * kind.x), 0.0)); // narrow where strands meet
    // On the pillars, no strand is allowed to fill the picture as it passes the camera.
    p += side * kind.y * mix(min(wide.x / uFar, 0.03) * (0.4 + 0.6 * bow) * 2.2, min(wide.y, 0.022 * length(p)), m);
    float across = length(cross(run, normalize(p))); // 0 when seen from its end
    gl_Position = projectionMatrix * vec4(p, 1.0);
    // Gold where strands meet, violet along them, blue where they are thin.
    float ends = pow(abs(kind.x * 2.0 - 1.0), 3.0);
    float rich = smoothstep(0.5, 2.2, kind.z);
    vec3 tint = mix(vec3(0.20, 0.30, 0.80), vec3(0.58, 0.34, 0.72), rich);
    tint = mix(tint, vec3(1.0, 0.60, 0.38), ends * rich * 0.9);
    tint = mix(tint, vec3(0.95, 0.50, 0.32), m);
    float depth = smoothstep(0.25, 0.70, d) * exp(-max(d - 0.6, 0.0) * 1.15);
    vColor = tint * mix((0.035 + 0.085 * kind.z * kind.z) * (0.6 + 1.3 * ends) * depth * smoothstep(0.1, 0.6, across) * smoothstep(10.0, 60.0, uFar), 0.024, m);
    // As the web comes and goes, its strands do so one by one. Those that are gone cost nothing.
    float here = smoothstep(kind.w * 0.6, kind.w * 0.6 + 0.4, uShown);
    // Half are enough to draw the pillars; the rest go out as they arrive.
    float thin = smoothstep(0.68, 0.86, uGathered);
    here *= kind.w > 0.5 ? 1.0 - thin : 1.0 + 0.7 * thin;
    vColor *= here;
    if (here <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAt = kind;
    vSettled = m;
  }`;

const STRAND_FRAGMENT = `
  varying vec4 vAt;
  varying vec3 vColor;
  varying float vSettled;
  void main() {
    float u = vAt.x, s = vAt.y, seed = vAt.w * 40.0;
    // A soft glow around a few finer threads that wind past each other.
    float light = mix(0.16, 0.05, vSettled) * exp(-s * s * 5.0);
    int threads = vSettled > 0.98 ? 1 : 3; // on a pillar so many overlap that one thread each is enough
    if (threads == 1) light *= 1.9;
    for (int i = 0; i < threads; i++) {
      float k = float(i);
      float bow = sin(3.1416 * u);
      float at = bow * (0.26 * sin(u * (2.3 + 1.9 * k) + seed + k * 2.1) + 0.12 * sin(u * (7.0 + 3.0 * k) + seed * 1.7) + 0.05 * sin(u * (19.0 + 7.0 * k) + seed * 2.9));
      float off = s - at;
      light += (0.75 - 0.2 * k) * exp(-off * off * (110.0 + 120.0 * k)) * (0.6 + 0.25 * sin(u * 13.0 + seed + k * 4.0) + 0.15 * sin(u * 37.0 + seed * 3.0));
    }
    // Ends fade, so strands melt into the crowd where they meet and none is cut square.
    float end = mix(0.05, 0.14, vSettled);
    light *= smoothstep(1.0, 0.7, abs(s)) * smoothstep(0.0, end, u) * smoothstep(1.0, 1.0 - end, u);
    gl_FragColor = vec4(vColor * light, 1.0);
  }`;

/** A line running up the face of a pillar, in the cathedral's units, winding a little. See the pillars in cathedral/bake.js. */
function upPillar([x, z, radius, top, leanX, leanZ, phase], random) {
  const height = top + 8;
  const from = -8 + height * 0.7 * random() ** 1.4;
  const length = Math.min(top - from, height * (0.25 + 0.45 * random()));
  const around = random() * Math.PI * 2;
  const wind = (random() - 0.5) * 0.12;
  const deep = 0.55 + 0.45 * random();
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const y = from + (length * i) / STEPS;
    const h = Math.min(1, Math.max(0, (y + 6) / (top + 6)));
    const waist = Math.min(1, h / 0.6);
    const r = radius * deep * (1.75 - 1.03 * waist * waist * (3 - 2 * waist));
    const angle = around + wind * (y - from);
    return [
      x + leanX * h * 1.6 + 0.4 * radius * Math.sin(y * 0.42 + phase) + r * Math.cos(angle), y,
      z + leanZ * h * 1.6 + 0.4 * radius * Math.cos(y * 0.33 + phase * 1.7) + r * Math.sin(angle),
    ];
  });
}

// Roughly where the camera is as the strands draw together: in the web, and in the cathedral.
const WEB_AWAY = 270;
const AISLE_EYE = [0, 0, -5];
/** Where something is in the picture. What is beside or behind the camera is far out to the side. */
const inPicture = ([x, y, z], away) => {
  const depth = Math.max(-z, 0.25 * away);
  return [x / depth, y / depth];
};

/** The stretch of pillar that a strand reaches with the least crossing of others. */
function nearestStretch(strand, anyPillar, random) {
  const web = [0, 1].map((t) => { const at = strand.at(t); return inPicture([at[0], at[1], at[2] - WEB_AWAY], WEB_AWAY); });
  let best = null;
  let least = Infinity;
  for (let tries = 0; tries < 14; tries++) {
    let line = upPillar(anyPillar(), random);
    if (web[0][1] > web[1][1]) line = line.reverse();
    const ends = [line[0], line[STEPS]].map((at) => inPicture(at.map((x, k) => x - AISLE_EYE[k]), 20));
    const far = [0, 1].reduce((sum, i) => sum + Math.abs(ends[i][0] - web[i][0]) * 1.6 + Math.abs(ends[i][1] - web[i][1]) * 0.6, 0);
    if (far < least) { least = far; best = line; }
  }
  return best;
}

/**
 * Grows a little each time `next()` is called, and returns the finished web.
 */
export function* createWeb(quality) {
  const random = createRandom(404);
  const { nodes: nodeCount, galaxies: count } = COUNTS[quality] ?? COUNTS.medium;
  const { nodes, mass, strands } = yield* layOut(nodeCount, random);

  // Galaxies: in clusters, along the strands, and a few on their own
  const position = new Float32Array(count * 3);
  const goal = new Float32Array(count * 3);
  const kind = new Float32Array(count * 4);
  const shares = [];
  let total = 0;
  for (const strand of strands) shares.push(total += strand.length * strand.weight ** 1.6);
  // Big pillars gather more
  const shelves = PILLARS.flatMap((pillar) => Array(Math.ceil(pillar[2] * 5)).fill(pillar));
  const anyPillar = () => shelves[Math.floor(random() * shelves.length)];
  const strandAt = nodes.map(() => null); // one strand that ends at each node
  for (let n = 0; n < strands.length; n++) {
    if (n % 15 === 0) yield;
    const strand = strands[n];
    strand.stretch = nearestStretch(strand, anyPillar, random);
    strandAt[strand.from] = strandAt[strand.to] = strand;
  }
  const clusters = nodes.map((_, i) => i).filter((i) => mass[i] > 1.3);
  const pick = () => {
    const x = random() * total;
    let [low, high] = [0, shares.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (shares[middle] < x) low = middle + 1; else high = middle;
    }
    return strands[low];
  };
  for (let i = 0; i < count; i++) {
    if (i % 1500 === 0) yield;
    const lot = random();
    let at;
    let loose;
    let crowd;
    let strand;
    let step = Math.floor(random() * (STEPS + 1));
    if (lot < 0.16) {
      const n = clusters[Math.floor(random() * clusters.length)];
      at = nodes[n];
      strand = strandAt[n];
      loose = 0.8 + 7 * random() ** 3;
      crowd = 0.6 + 0.4 * random();
    } else if (lot < 0.95) {
      strand = pick();
      const t = 0.5 + 0.5 * Math.sign(random() - 0.5) * random() ** 0.75;
      at = strand.at(t);
      step = Math.round(t * STEPS);
      loose = 0.5 + 5.5 * random() ** 3;
      crowd = Math.min(0.75, 0.18 * strand.weight + 0.35 * Math.abs(t * 2 - 1) ** 3);
    } else {
      at = nodes[Math.floor(random() * nodes.length)];
      loose = 26;
      crowd = 0;
    }
    const rest = (strand ?? pick()).stretch[step];
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = at[k] + bell(random) * loose;
      goal[i * 3 + k] = rest[k] + bell(random) * 0.3;
    }
    kind.set([crowd, random() ** 3, random(), random()], i * 4);
  }
  const uniforms = {
    uFar: { value: 1 }, uShown: { value: 0 }, uGathered: { value: 0 }, uHeight: { value: 1080 },
    uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
  };
  const additive = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('goal', new THREE.BufferAttribute(goal, 3));
  geometry.setAttribute('kind', new THREE.BufferAttribute(kind, 4));
  const material = new THREE.ShaderMaterial({ ...additive, vertexShader: GALAXY_VERTEX, fragmentShader: GALAXY_FRAGMENT });
  yield;

  // Strands
  const lines = { position: [], way: [], goal: [], goalWay: [], kind: [], wide: [] };
  const index = [];
  const less = (a, b) => a.map((x, k) => x - b[k]);
  for (let n = 0; n < strands.length; n++) {
    if (n % 60 === 0) yield;
    const strand = strands[n];
    const path = Array.from({ length: STEPS + 1 }, (_, i) => strand.at(i / STEPS));
    const rest = strand.stretch;
    const seed = random();
    const width = 3.2 + 3.4 * Math.sqrt(strand.weight);
    const first = lines.position.length / 3;
    for (let i = 0; i <= STEPS; i++) {
      const [before, after] = [Math.max(0, i - 1), Math.min(STEPS, i + 1)];
      const run = new THREE.Vector3(...less(rest[after], rest[before])).normalize().toArray();
      for (const side of [-1, 1]) {
        lines.position.push(...path[i]);
        lines.way.push(...less(path[after], path[before]));
        lines.goal.push(...rest[i]);
        lines.goalWay.push(...run);
        lines.kind.push(i / STEPS, side, strand.weight, seed);
        lines.wide.push(width, 0.022);
      }
      if (i) {
        const a = first + (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const strandGeometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['way', 3], ['goal', 3], ['goalWay', 3], ['kind', 4], ['wide', 2]]) {
    strandGeometry.setAttribute(name, new THREE.Float32BufferAttribute(lines[name], size));
  }
  strandGeometry.setIndex(index);
  const strandMaterial = new THREE.ShaderMaterial({ ...additive, side: THREE.DoubleSide, vertexShader: STRAND_VERTEX, fragmentShader: STRAND_FRAGMENT });

  const m4 = new THREE.Matrix4();
  const group = new THREE.Group();
  for (const object of [new THREE.Mesh(strandGeometry, strandMaterial), new THREE.Points(geometry, material)]) {
    object.frustumCulled = false;
    group.add(object);
  }
  return {
    group,
    /** @param camera { x, y, z } in the cathedral @param turn the camera's tilt there */
    update({ megaLightYears, shown, gathered }, camera, turn, height) {
      group.visible = shown > 0;
      uniforms.uFar.value = megaLightYears;
      uniforms.uShown.value = shown;
      uniforms.uGathered.value = gathered;
      uniforms.uHeight.value = height;
      uniforms.uEye.value.set(camera.x, camera.y, camera.z);
      uniforms.uTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(turn)).transpose();
    },
    dispose() {
      for (const item of [geometry, material, strandGeometry, strandMaterial]) item.dispose();
    },
  };
}
