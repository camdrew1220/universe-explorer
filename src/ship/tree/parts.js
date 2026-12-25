// The living ship's meshes and their shaders: wood, roots, leaves, blossoms,
// the dewdrop window, light streaming from the roots, and the shield.

import * as THREE from 'three';
import { createMaterial } from './shading.js';
import { END_FLOATS, ROOT_STEPS, rootEnds } from './root-motion.js';

const float = (array, size) => new THREE.Float32BufferAttribute(array, size);
const instanced = (array, size) => new THREE.InstancedBufferAttribute(new Float32Array(array), size);

function mesh(geometry, material, order = 0) {
  const result = new THREE.Mesh(geometry, material);
  result.frustumCulled = false; // shaders move the points, so bounds would be wrong
  result.renderOrder = order;
  return result;
}

const WOOD_FRAGMENT = `
  uniform sampler2D uBark;
  uniform sampler2D uRelief;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vAlong;
  varying vec2 vUv;
  varying vec3 vShade; // hollows, moss, light from nearby blossoms
  varying vec2 vTip; // progress to the root's tip, and which root
  void main() {
    //DEPTH
    vec4 bark = texture2D(uBark, vUv);
    vec3 relief = texture2D(uRelief, vUv).xyz * 2.0 - 1.0;
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 along = normalize(vAlong - n * dot(vAlong, n));
    vec3 around = cross(along, n);
    vec3 v = normalize(uEye - vP);
    vec3 bumped = normalize(n + (around * relief.x + along * relief.y) * 0.9);

    vec3 dark = vec3(0.030, 0.019, 0.012);
    vec3 warm = vec3(0.300, 0.172, 0.088);
    vec3 pale = vec3(0.420, 0.335, 0.240);
    vec3 albedo = mix(dark, mix(warm, pale, smoothstep(0.35, 0.8, bark.b)), smoothstep(0.12, 0.85, bark.r));
    float patches = noise(vP * 0.55 + 4.0);
    albedo *= 0.75 + 0.5 * patches;
    #ifdef ROOT
      albedo *= vec3(0.78, 0.74, 0.66);
    #endif
    // Moss keeps to the upper side and the sheltered hollows.
    float moss = smoothstep(0.52, 0.72, bark.a + 0.24 * n.y + 0.22 * (patches - 0.5)) * vShade.y;
    albedo = mix(albedo, mix(vec3(0.050, 0.085, 0.022), vec3(0.150, 0.215, 0.050), bark.r), moss * 0.85);
    float ao = vShade.x * (0.45 + 0.55 * bark.r);

    vec3 c = light(albedo, bumped, v, vP, sunAt(vP + n * 0.05), ao, 0.12 * (1.0 - moss));
    c += albedo * uBloom * vShade.z * awake(vP) * shine(vP) * (0.8 + 0.2 * sin(uPulse)) * mix(1.6, 0.9, uInside);

    // Sap glows down in the cracks, in slow waves that run from nose to roots.
    float crack = 1.0 - smoothstep(0.0, 0.4, bark.g);
    float wave = 0.5 + 0.5 * sin(vP.z * 0.9 - uFlow * 2.2 + patches * 5.0);
    float sap = crack * smoothstep(0.42, 0.75, noise(vP * 0.7 + 9.0)) * (0.25 + wave * wave);
    c += uSap * sap * (0.22 + 0.9 * uPower) * (1.0 - moss);
    #ifdef ROOT
      float facing = max(dot(n, v), 0.0);
      float hot = pow(smoothstep(mix(0.3, 0.08, uPower), 1.0, vTip.x), 1.5);
      float beat = 0.72 + 0.28 * sin(vTip.x * 15.0 - uFlow * 5.0 + vTip.y * 6.28);
      float veins = mix(crack * 1.1 + 0.05 + 0.25 * smoothstep(0.75, 0.3, bark.r), 1.0, hot * mix(0.45, 0.8, uPower));
      float level = (0.85 + 1.5 * uPower) * mix(1.0, 0.8, uReverse);
      vec3 deep = uSap * mix(vec3(1.0), uSap / max(uSap.r, max(uSap.g, uSap.b)), 0.5); // stays colorful when bright
      c += deep * hot * beat * veins * (0.35 + 0.65 * facing) * level;
      c += deep * crack * smoothstep(0.02, 0.4, vTip.x) * (0.15 + 1.1 * uPower) * beat;
    #endif
    gl_FragColor = vec4(c, 1.0);
  }`;

export function createWoodMaterial(shared, bark, side = THREE.FrontSide) {
  return createMaterial(shared, {
    side,
    uniforms: { uBark: { value: bark.surface }, uRelief: { value: bark.relief } },
    vertex: `
      attribute vec3 along;
      attribute vec3 shade;
      varying vec3 vP; varying vec3 vN; varying vec3 vAlong; varying vec2 vUv; varying vec3 vShade; varying vec2 vTip;
      void main() {
        vec3 p = position;
        vP = p; vN = normal; vAlong = along; vUv = uv; vShade = shade; vTip = vec2(0.0);
        //PROJECT
      }`,
    fragment: WOOD_FRAGMENT,
  });
}

/** @param lights blossom positions that tint the wood near them */
export function createWood(material, { data, index }, lights) {
  const count = data.position.length / 3;
  const shade = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let glow = 0;
    for (const { point, size } of lights) {
      const d2 = (point[0] - data.position[i * 3]) ** 2 + (point[1] - data.position[i * 3 + 1]) ** 2
        + (point[2] - data.position[i * 3 + 2]) ** 2;
      glow += (size * size * 0.4) / (0.05 + d2 + 2 * d2 * d2);
    }
    shade.set([data.shade[i * 2], data.shade[i * 2 + 1], Math.min(1.5, glow)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', float(data.position, 3));
  geometry.setAttribute('normal', float(data.normal, 3));
  geometry.setAttribute('along', float(data.along, 3));
  geometry.setAttribute('uv', float(data.uv, 2));
  geometry.setAttribute('shade', float(shade, 3));
  geometry.setIndex(index);
  return mesh(geometry, material);
}

/**
 * Roots bend on the GPU around center lines worked out in root-motion.js. Every step of every
 * root is one copy of a short tube, whose two ends arrive as plain vertex data. (They used to be
 * read from a texture that was replaced in every frame, and in Safari the roots could vanish.)
 */
export function createRoots(shared, bark, roots) {
  const sides = 8;
  const position = []; // x: turn around the root, y: which end
  const index = [];
  for (const end of [0, 1]) for (let j = 0; j <= sides; j++) position.push((j / sides) * Math.PI * 2, end, 0);
  for (let j = 0; j < sides; j++) index.push(j, j + 1, j + sides + 1, j + 1, j + sides + 2, j + sides + 1);
  const extra = []; // thickness, tangent direction (cos, sin of the root's angle), phase
  const step = [];
  for (const root of roots) {
    for (let i = 0; i < ROOT_STEPS; i++) {
      extra.push(root.thickness, Math.cos(root.angle), Math.sin(root.angle), root.phase / 6.2832);
      step.push(i);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', float(position, 3));
  geometry.setIndex(index);
  geometry.setAttribute('extra', instanced(extra, 4));
  geometry.setAttribute('step_', instanced(step, 1));
  const ends = new THREE.InstancedInterleavedBuffer(new Float32Array(step.length * END_FLOATS), END_FLOATS).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('here0', new THREE.InterleavedBufferAttribute(ends, 4, 0)); // place, and progress along the root
  geometry.setAttribute('here1', new THREE.InterleavedBufferAttribute(ends, 4, 4));
  geometry.setAttribute('way0', new THREE.InterleavedBufferAttribute(ends, 3, 8)); // direction
  geometry.setAttribute('way1', new THREE.InterleavedBufferAttribute(ends, 3, 11));
  geometry.instanceCount = step.length;
  const material = createMaterial(shared, {
    defines: { ROOT: 1 },
    uniforms: { uBark: { value: bark.surface }, uRelief: { value: bark.relief } },
    vertex: `
      attribute vec4 extra; attribute float step_;
      attribute vec4 here0; attribute vec4 here1; attribute vec3 way0; attribute vec3 way1;
      varying vec3 vP; varying vec3 vN; varying vec3 vAlong; varying vec2 vUv; varying vec3 vShade; varying vec2 vTip;
      void main() {
        bool far = position.y > 0.5;
        vec4 here = far ? here1 : here0;
        vec3 tangent = far ? way1 : way0;
        vec3 side = vec3(-extra.z, extra.y, 0.0);
        side = normalize(side - tangent * dot(side, tangent));
        vec3 up = cross(tangent, side);
        float t = (step_ + (far ? 1.0 : 0.0)) / ${ROOT_STEPS}.0;
        float radius = extra.x * (pow(max(1.0 - t, 0.0), 0.75) * (0.92 + 0.16 * sin(t * 23.0 + extra.w * 40.0)) + 0.05)
          * mix(0.1, 1.0, smoothstep(0.0, 0.17, here.w)); // eases out of the wood it grows from
        vec3 around = side * cos(position.x) + up * sin(position.x);
        vec3 p = here.xyz + around * radius;
        vP = p; vN = around; vAlong = tangent;
        vUv = vec2(position.x / 6.2832 * 0.4 + extra.w, t * 1.6 + extra.w * 3.0);
        vShade = vec3(mix(0.75, 1.0, smoothstep(0.0, 0.3, here.w)), 0.5 * (1.0 - here.w), 0.0);
        vTip = vec2(here.w, extra.w);
        //PROJECT
      }`,
    fragment: WOOD_FRAGMENT,
  });
  const result = mesh(geometry, material);
  /** @param table from poseRoots */
  result.userData.pose = (table) => {
    rootEnds(table, roots.length, ends.array);
    ends.needsUpdate = true;
  };
  return result;
}

/** One leaf: folded along its middle, and gently arched. */
function leafGeometry() {
  const rows = [[0, 0.02, 0], [0.16, 0.17, 0.02], [0.42, 0.25, 0.045], [0.7, 0.17, 0.02], [1, 0, -0.08]];
  const position = [];
  const index = [];
  rows.forEach(([along, half, arch], i) => {
    position.push(-half, along, arch + half * 0.38, 0, along, arch, half, along, arch + half * 0.38);
    if (i) {
      const a = (i - 1) * 3;
      for (const k of [0, 1]) index.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3);
    }
  });
  return { position, index };
}

export function createLeaves(shared, leaves) {
  const { position, index } = leafGeometry();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', float(position, 3));
  geometry.setIndex(index);
  geometry.setAttribute('spot', instanced(leaves.flatMap((l) => [...l.point, l.size]), 4));
  geometry.setAttribute('axis', instanced(leaves.flatMap((l) => [...l.axis, l.phase]), 4));
  geometry.setAttribute('face', instanced(leaves.flatMap((l) => [...l.normal, l.tint]), 4));
  geometry.instanceCount = leaves.length;
  const material = createMaterial(shared, {
    side: THREE.DoubleSide,
    vertex: `
      attribute vec4 spot; attribute vec4 axis; attribute vec4 face;
      varying vec3 vP; varying vec3 vN; varying vec3 vOut; varying vec3 vLeaf; // across, along, tint
      void main() {
        float phase = axis.w;
        // Slow swaying together, quick fluttering alone.
        float sway = sin(uBreeze * 1.1 + spot.z * 0.55 + spot.x * 0.4);
        float flutter = sin(uBreeze * (4.0 + 1.5 * sin(phase * 7.0)) + phase * 5.0);
        vec3 a = normalize(axis.xyz + vec3(0.12 * sway + 0.08 * flutter, 0.07 * flutter, 0.0)
          + vec3(0.0, -0.1, 0.45) * uGust * (1.0 - 1.7 * uReverse));
        vec3 side = normalize(cross(a, face.xyz + vec3(0.16 * flutter, 0.0, 0.0)));
        vec3 up = cross(side, a);
        vec3 p = spot.xyz + vec3(sway * 0.045, 0.02 * flutter, 0.0)
          + (side * position.x + a * position.y + up * position.z) * spot.w;
        vP = p;
        vN = normalize(up - side * sign(position.x) * 0.38);
        vOut = face.xyz;
        vLeaf = vec3(position.x * 4.0, position.y, face.w);
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP; varying vec3 vN; varying vec3 vOut; varying vec3 vLeaf;
      void main() {
        //DEPTH
        vec3 v = normalize(uEye - vP);
        vec3 leaf = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 n = normalize(leaf + vOut * 0.7);
        vec3 young = vec3(0.235, 0.330, 0.060), old = vec3(0.050, 0.145, 0.045), bronze = vec3(0.330, 0.150, 0.045);
        vec3 albedo = mix(old, young, smoothstep(0.15, 0.85, vLeaf.z));
        albedo = mix(albedo, bronze, smoothstep(0.93, 0.96, vLeaf.z) * 0.8);
        float vein = smoothstep(0.10, 0.02, abs(vLeaf.x));
        vein = max(vein, 0.5 * smoothstep(0.12, 0.0, abs(fract(vLeaf.y * 6.0 - abs(vLeaf.x) * 1.4) - 0.5)) * smoothstep(0.0, 0.1, abs(vLeaf.x)));
        albedo *= 0.85 + 0.45 * vein;
        float sun = sunAt(vP);
        float ao = 0.35 + 0.65 * leafShade(vP, 0.35);
        vec3 c = light(albedo, n, v, vP, sun, ao, 0.35);
        // Sunlight shining through from behind.
        float through = max(-dot(leaf, uSun), 0.0) * 0.75 + 0.25 * pow(max(dot(-v, uSun), 0.0), 4.0);
        c += albedo * vec3(1.25, 1.35, 0.5) * through * sun * uSunColor * 0.95;
        c += uSap * vein * (0.015 + 0.05 * uPower) * ao;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  return mesh(geometry, material);
}

export function createBlossoms(shared, blossoms) {
  const position = []; // across, along, ring (0 outer petals, 1 inner petals, 2 heart)
  const petal = []; // angle around the flower
  const index = [];
  for (const [ring, count] of [[0, 7], [1, 5]]) {
    for (let k = 0; k < count; k++) {
      const first = position.length / 3;
      const angle = ((k + ring * 0.5) / count) * Math.PI * 2;
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const half = 0.34 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92) ** 0.8) ** 0.8;
        for (const s of [-1, 0, 1]) {
          position.push(s * half, t, ring);
          petal.push(angle);
        }
        if (i) {
          const a = first + (i - 1) * 3;
          for (const s of [0, 1]) index.push(a + s, a + s + 1, a + s + 3, a + s + 1, a + s + 4, a + s + 3);
        }
      }
    }
  }
  // The heart: a small glowing bud on a point.
  const first = position.length / 3;
  for (let i = 0; i <= 5; i++) {
    for (let j = 0; j <= 8; j++) {
      position.push(0.13 * Math.sin((i / 5) * Math.PI), 0.02 + 0.34 * (i / 5), 2);
      petal.push((j / 8) * Math.PI * 2);
      if (i && j) {
        const a = first + (i - 1) * 9 + j - 1;
        index.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
      }
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', float(position, 3));
  geometry.setAttribute('petal', float(petal, 1));
  geometry.setIndex(index);
  geometry.setAttribute('spot', instanced(blossoms.flatMap((b) => [...b.point, b.size]), 4));
  geometry.setAttribute('axis', instanced(blossoms.flatMap((b, i) => [...b.axis, i * 2.399]), 4));
  geometry.instanceCount = blossoms.length;
  const basis = `
      vec3 up = normalize(axis.xyz);
      vec3 x = normalize(cross(up, abs(up.z) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)));
      vec3 y = cross(up, x);`;
  const flower = createMaterial(shared, {
    side: THREE.DoubleSide,
    vertex: `
      attribute float petal; attribute vec4 spot; attribute vec4 axis;
      varying vec3 vP; varying vec3 vN; varying vec4 vPetal; varying float vWake; // across, along, ring, pulse
      void main() {
        ${basis}
        float stir = stirred(spot.xyz);
        float wake = awake(spot.xyz) * mix(uAsleep.y, 1.0, stir); // how far it is open
        float pulse = (0.5 + 0.5 * stir * sin(uPulse + axis.w)) * wake; // asleep, they all breathe together
        float angle = petal + axis.w;
        vec3 out1 = x * cos(angle) + y * sin(angle);
        vec3 side = -x * sin(angle) + y * cos(angle);
        vec3 p;
        if (position.z > 1.5) {
          p = up * position.y + out1 * position.x;
          vN = out1;
        } else {
          // Petals rise, then fold outward. They open and close with the pulse.
          float rise = mix(0.55, 1.05, position.z) - 0.16 * pulse + 0.75 * (1.0 - wake); // asleep, it is a closed bud
          float t = position.y;
          float bend = rise - 0.95 * t * t;
          p = out1 * (0.05 + t * cos(bend) * 0.95) + up * t * sin(bend) * 0.95
            + side * position.x + up * position.x * position.x * 0.9;
          p *= mix(1.0, 0.7, position.z);
          vN = normalize(up * cos(bend) - out1 * sin(bend) - side * position.x * 1.6);
        }
        p = spot.xyz + p * spot.w * mix(0.55, 1.0, wake);
        vP = p;
        vWake = awake(spot.xyz) * shine(spot.xyz);
        vPetal = vec4(position.x, position.y, position.z, pulse);
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP; varying vec3 vN; varying vec4 vPetal; varying float vWake;
      void main() {
        //DEPTH
        vec3 v = normalize(uEye - vP);
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float pulse = vPetal.w;
        vec3 c;
        if (vPetal.z > 1.5) {
          c = vec3(1.0, 0.62, 0.2) * vWake * (0.7 + 1.1 * pulse) * (0.4 + 0.6 * max(dot(n, v), 0.0));
        } else {
          float t = clamp(vPetal.y, 0.0, 1.0); // smoothed edges can read a little outside the petal
          vec3 albedo = mix(uBloom * 0.4, vec3(0.50, 0.27, 0.42), smoothstep(0.25, 1.0, t));
          float line = 0.5 + 0.5 * cos(vPetal.x * 48.0);
          float sun = sunAt(vP);
          c = light(albedo * 0.8, n, v, vP, sun, 0.8, 0.1) + albedo * max(-dot(n, uSun), 0.0) * sun * uSunColor * 0.6;
          float hollow = 0.35 + 0.65 * smoothstep(0.0, 0.3, abs(vPetal.x)); // a crease down the middle
          c *= hollow;
          c += vWake * uBloom * vec3(0.9, 0.55, 1.0) * (0.12 + 0.75 * pulse) * (exp(-t * 3.4) * 1.5 + (0.03 + 0.22 * line * line) * (1.0 - 0.8 * t) + 0.12 * smoothstep(0.8, 1.0, t));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  // A soft glow in the air around each flower.
  const halo = new THREE.InstancedBufferGeometry();
  halo.setAttribute('position', float([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  halo.setIndex([0, 1, 2, 0, 2, 3]);
  halo.setAttribute('spot', geometry.getAttribute('spot'));
  halo.setAttribute('axis', geometry.getAttribute('axis'));
  halo.instanceCount = blossoms.length;
  const glow = createMaterial(shared, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertex: `
      attribute vec4 spot; attribute vec4 axis;
      varying vec3 vGlow; varying float vWake;
      void main() {
        vec3 center = spot.xyz + axis.xyz * spot.w * 0.35;
        vec3 v = normalize(uEye - center);
        vec3 x = normalize(cross(vec3(0.0, 1.0, 0.001), v)), y = cross(v, x);
        vec3 p = center + v * spot.w * 0.6 + (x * position.x + y * position.y) * spot.w * 2.4;
        vWake = awake(spot.xyz) * shine(spot.xyz);
        vGlow = vec3(position.xy, 0.5 + 0.5 * sin(uPulse + axis.w));
        //PROJECT
      }`,
    fragment: `
      varying vec3 vGlow; varying float vWake;
      void main() {
        //DEPTH
        float d = length(vGlow.xy);
        gl_FragColor = vec4(uBloom * vWake * (0.04 + 0.12 * vGlow.z) * (1.0 - 0.7 * uInside) * pow(max(1.0 - d, 0.0), 2.5), 1.0);
      }`,
  });
  const group = new THREE.Group();
  group.add(mesh(geometry, flower), mesh(halo, glow, 12));
  return group;
}

/** Small lantern buds, hung on threads. `kind` runs from sap light (0) to amber (1). */
export function createBeads(shared, beads) {
  const bud = new THREE.SphereGeometry(1, 12, 9);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', bud.getAttribute('position'));
  geometry.setIndex(bud.getIndex());
  geometry.setAttribute('spot', instanced(beads.flatMap((b) => [...b.point, b.size]), 4));
  geometry.setAttribute('kind', instanced(beads.map((b) => b.kind), 1));
  geometry.instanceCount = beads.length;
  return mesh(geometry, createMaterial(shared, {
    vertex: `
      attribute vec4 spot; attribute float kind;
      varying vec3 vP; varying vec3 vN; varying vec3 vBud;
      void main() {
        vec3 q = position; q.y *= 1.25 - 0.35 * q.y; // a drop, heavier below
        vec3 p = spot.xyz + q * spot.w;
        vP = p; vN = position; vBud = vec3(kind, position.y, 0.5 + 0.5 * sin(uPulse * 0.8 + spot.x * 9.0 + spot.z * 5.0));
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP; varying vec3 vN; varying vec3 vBud;
      void main() {
        //DEPTH
        vec3 v = normalize(uEye - vP);
        float facing = max(dot(normalize(vN), v), 0.0);
        vec3 glow = mix(uSap, vec3(1.0, 0.42, 0.08), vBud.x);
        float heart = pow(facing, 3.0) * smoothstep(1.0, -0.5, vBud.y);
        vec3 c = glow * (0.07 + (0.3 + 0.7 * vBud.z) * (0.18 * facing + 1.9 * heart)) + vec3(0.5) * pow(heart, 5.0) * vBud.z;
        gl_FragColor = vec4(c + 0.10 * pow(1.0 - facing, 3.0), 1.0);
      }`,
  }));
}

/** The window at the nose: a great dewdrop held by the husk. */
export function createDew(shared) {
  const geometry = new THREE.SphereGeometry(1, 48, 32);
  return mesh(geometry, createMaterial(shared, {
    vertex: `
      varying vec3 vP; varying vec3 vN;
      void main() {
        vec3 size = vec3(0.98, 0.98, 1.35);
        vec3 p = position * size + vec3(0.0, 0.0, -7.55);
        vP = p; vN = normalize(position / size);
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP; varying vec3 vN;
      void main() {
        //DEPTH
        vec3 v = normalize(uEye - vP);
        vec3 n = normalize(vN);
        float facing = max(dot(n, v), 0.0);
        // Look a little way in: a dark hollow with warm lights, seen through resin.
        vec3 into = refract(-v, n, 0.72);
        vec3 inside = vP + into * 1.1;
        float room = exp(-2.0 * length((inside.xy - vec2(0.0, -0.4)) * vec2(0.8, 1.4)));
        vec3 cell = floor(inside * 4.5);
        vec3 spot = fract(inside * 4.5) - 0.5 - 0.5 * (vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0)) - 0.5);
        float lamp = step(0.74, hash(cell + 3.0)) * exp(-34.0 * dot(spot, spot)) * smoothstep(1.0, 0.5, length(inside.xy));
        vec3 c = vec3(0.012, 0.014, 0.010) + vec3(0.95, 0.42, 0.10) * (0.30 * room * room * room + 0.02 * room + 0.004) * facing;
        c += mix(vec3(1.0, 0.6, 0.22), uSap, step(0.5, hash(cell + 21.0))) * lamp * 1.1;
        float edge = pow(1.0 - facing, 3.0);
        c += edge * (vec3(0.16, 0.20, 0.22) + 0.35 * uBounceColor) + 0.03 * uBounceColor;
        c *= uStarlight;
        vec3 h = normalize(uSun + v);
        float sun = uSunlit * hullShade(vP + n * 0.1);
        c += vec3(1.0, 0.95, 0.85) * (pow(max(dot(n, h), 0.0), 420.0) * 5.0 + pow(max(dot(n, h), 0.0), 40.0) * 0.03) * sun;
        c += vec3(1.0, 0.75, 0.4) * pow(max(dot(-n, uSun), 0.0), 3.0) * 0.04 * uSunlit;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
}

/** Threads of light that leave the root tips. */
export function createStreams(shared, roots, perRoot = 16) {
  const seeds = []; // the first of each is its root
  roots.forEach((root, row) => {
    const count = root.parent < 0 ? perRoot : Math.ceil(perRoot / 3);
    for (let k = 0; k < count; k++) seeds.push(row, (k + ((row * 0.618) % 1)) / count, (row * 7.13 + k * 3.7) % 1, root.parent < 0 ? 1 : 0.6);
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', float([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('seed', instanced(seeds, 4));
  const count = seeds.length / 4;
  const tips = new THREE.InstancedInterleavedBuffer(new Float32Array(count * 6), 6).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('tip', new THREE.InterleavedBufferAttribute(tips, 3, 0));
  geometry.setAttribute('near', new THREE.InterleavedBufferAttribute(tips, 3, 3)); // a little before the tip
  geometry.instanceCount = count;
  const result = mesh(geometry, createMaterial(shared, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertex: `
      attribute vec4 seed; attribute vec3 tip; attribute vec3 near;
      varying vec3 vStream;
      void main() {
        float life = fract(seed.y + uFlow * (0.32 + 0.12 * seed.z));
        // Forward flight streams aft. In reverse, sparks drift ahead of the curled roots.
        vec3 dir = normalize(mix(normalize(tip - near) * 0.35 + vec3(0.0, 0.0, 1.0), vec3((seed.z - 0.5) * 0.5, (fract(seed.z * 7.0) - 0.5) * 0.5, -1.0), uReverse));
        float reach = mix(1.4 + 5.0 * uPower, 1.2 + 6.0 * uPower, uReverse);
        vec3 swirl = vec3(sin(seed.z * 40.0 + life * 5.0), cos(seed.z * 31.0 + life * 4.0), 0.0) * 0.35 * life;
        vec3 start = tip + dir * life * reach + swirl;
        float size = (0.045 + 0.045 * seed.w) * (1.0 - 0.5 * life);
        float len = size * 2.0 + (0.12 + 2.4 * uPower) * mix(1.0, 0.35, uReverse);
        vec3 v = normalize(uEye - start);
        vec3 side = normalize(cross(dir, v) + 1e-5);
        vec3 p = start + side * position.x * size + dir * (position.y - 0.5) * len;
        vStream = vec3(position.xy, sin(3.1416 * min(1.0, life * 1.05)) * (1.0 - 0.6 * life) * seed.w);
        //PROJECT
      }`,
    fragment: `
      varying vec3 vStream;
      void main() {
        //DEPTH
        float across = 1.0 - abs(vStream.x);
        float along = sin(3.1416 * vStream.y);
        float body = across * across * along * along * vStream.z;
        gl_FragColor = vec4(uSap * body * (0.25 + 1.9 * uPower), 1.0);
      }`,
  }), 11);
  result.userData.pose = (table) => {
    const stride = (ROOT_STEPS + 1) * 4;
    for (let i = 0; i < count; i++) {
      const last = seeds[i * 4] * stride + ROOT_STEPS * 4;
      for (let axis = 0; axis < 3; axis++) {
        tips.array[i * 6 + axis] = table[last + axis];
        tips.array[i * 6 + 3 + axis] = table[last - 12 + axis];
      }
    }
    tips.needsUpdate = true;
  };
  return result;
}

export const SHIELD = Object.freeze({ center: [0, 1.25, -0.2], size: [3.5, 3.9, 9.9] });

/** The bubble that holds the ship's air: barely there until it moves fast. */
export function createShield(shared) {
  const vec = (v) => `vec3(${v.map((x) => x.toFixed(2)).join(', ')})`;
  return mesh(new THREE.SphereGeometry(1, 96, 64), createMaterial(shared, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertex: `
      varying vec3 vP; varying vec3 vN; varying vec3 vUnit;
      void main() {
        vec3 size = ${vec(SHIELD.size)};
        // An egg: narrower at the nose.
        vec3 q = position; q.xy *= 1.0 + 0.10 * q.z;
        vec3 p = ${vec(SHIELD.center)} + q * size;
        vP = p; vN = normalize(position / size); vUnit = position;
        //PROJECT
      }`,
    fragment: `
      varying vec3 vP; varying vec3 vN; varying vec3 vUnit;
      void main() {
        //DEPTH
        vec3 v = normalize(uEye - vP);
        vec3 n = normalize(vN);
        float facing = clamp(dot(n, v), 0.0, 1.0);
        float edge = pow(1.0 - facing, 3.5);
        // Thin-film color, like a soap bubble.
        float film = 1.6 * facing + 0.9 * noise(vP * 0.35 + vec3(0.0, 0.0, -uFlow * 0.5)) + 0.25 * vUnit.y;
        vec3 tint = 0.55 + 0.45 * cos(6.2832 * (film + vec3(0.02, 0.36, 0.62)));
        tint = mix(vec3(0.35, 0.80, 0.85), tint, 0.55);
        vec3 c = tint * edge * (0.075 + 0.16 * uGust);
        // Light from the Sun catches one side.
        c += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, normalize(uSun + v)), 0.0), 170.0) * 0.08 * uSunlit;
        // At speed, ripples run along it from the end that leads.
        float dir = mix(1.0, -1.0, uReverse);
        float lead = 0.5 - 0.5 * vUnit.z * dir;
        vec3 q = vec3(vUnit.xy * 5.0, vP.z * 0.22 - uFlow * 1.5 * dir);
        float streak = pow(noise(q) * 0.65 + noise(q * vec3(2.7, 2.7, 1.8)) * 0.35, 5.0) * 5.0;
        c += mix(uSap, tint, 0.5) * streak * uGust * uGust * (0.12 + 0.9 * edge) * (0.25 + lead) * 0.8;
        c += uSap * pow(lead, 6.0) * uGust * uGust * (0.05 + 0.35 * edge);
        gl_FragColor = vec4(c * uStarlight, 1.0);
      }`,
  }), 14);
}
