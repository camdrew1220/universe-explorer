// The last light of the Sinking Star, from within: its fire opens, and there is the ship it was.
//
// The hollow of the star is walked through ray by ray, in two halves with the ship between them, so
// that its light streams past it on every side. A corona of long flames stands around it all, and
// petals of its own come loose and drift past me. view/star.js has the ball itself and the clock.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { STAR } from '../rules/map.js';
import { createRandom, smooth } from '../rules/math.js';
import { petalGeometry } from './gift.js';
import { createLivingShip } from './lost.js';
import { SHARED } from './materials.js';
import { GRAIN } from './places/grain.js';

const R = STAR.radius;
const INSIDE = R * 0.124; // the size of the ship it was: it fills the star, and its roots just stay within the fire
const SIDE = 1.12; // radians between its nose and me
const PETALS = 90;

/** One half of the hollow, `front` of the ship or behind it. */
function half(front, uniforms) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 44), new THREE.ShaderMaterial({
    side: front ? THREE.FrontSide : THREE.BackSide, uniforms, transparent: front, depthWrite: !front, blending: front ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `varying vec3 vRay; varying vec3 vEye;
      void main() {
        vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz / ${R.toFixed(1)};
        vRay = position / ${R.toFixed(1)} - vEye;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec3 vRay, vEye; uniform float uTime, uLight, uRays, uGather; uniform vec3 uColor;
      const int STEPS = ${front ? 6 : 26};
      void main() {
        vec3 rd = normalize(vRay);
        float middle = -dot(vEye, rd);
        float miss2 = dot(vEye, vEye) - middle * middle;
        float reach = sqrt(max(0.0, 0.97 - miss2));
        ${front ? 'float from = middle - reach, to = middle;' : 'float from = middle, to = middle + reach;'}
        float step_ = (to - from) / float(STEPS);
        float t = from + step_ * (0.4 + 0.2 * weave(gl_FragCoord.xy));
        vec3 light = vec3(0.0);
        for (int i = 0; i < STEPS; i++, t += step_) {
          vec3 p = vEye + rd * t;
          float r = length(p);
          vec3 way = p / max(r, 1e-3);
          // Beams that turn slowly around its heart, and fire that streams outward along them.
          float wide = grain(TURN_A * way * 0.42 + vec3(0.0, 0.0, uTime * 0.006)).b;
          float fine = grain(TURN_B * way * 1.35 + vec3(uTime * 0.008, 0.0, 0.0)).r;
          vec4 fire = grain(TURN_A * (p * 0.95 - way * uTime * 0.03) + wide * 0.14);
          float beam = pow(smoothstep(0.38, 0.7, wide), 1.6) * (0.25 + 1.9 * pow(smoothstep(0.3, 0.8, fine), 1.5));
          float near = 1.0 / (${front ? 0.55 : 0.1} + 4.2 * r * r);
          float smoke = smoothstep(0.42, 0.85, fire.b) + 0.55 * smoothstep(0.72, 1.0, fire.a);
          float edge = smoothstep(0.55, 1.0, r);
          float k = near * (0.16 + 1.5 * beam * uRays + 0.22 * smoke) + edge * (0.03 + 0.75 * smoke) + 0.1 * smoke;
          k *= mix(1.0, smoothstep(0.75, 0.0, r) * 1.4, uGather);
          vec3 c = mix(uColor * vec3(0.6, 0.12, 0.22), uColor * vec3(1.0, 0.72, 0.4), smoothstep(1.0, 0.45, r));
          c = mix(c, vec3(1.0, 0.56, 0.16), smoothstep(0.7, 0.12, r));
          light += c * k * step_;
        }
        gl_FragColor = vec4(light * uLight * ${front ? '0.16 * smoothstep(0.0, 0.5, reach)' : '1.15'}, 1.0);
      }`,
  }));
  mesh.renderOrder = front ? 5 : 0;
  return mesh;
}

/** Flames that stream away from its edge, and the glow of the air far around it. */
function createCorona(uniforms) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uLimb: { value: 1 }, uPower: { value: 0 }, uTall: { value: 1 } },
    vertexShader: `varying vec2 vAt; uniform float uLimb;
      void main() {
        vAt = position.xy * 4.2;
        vec3 c = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, to = normalize(c), side = normalize(cross(to, vec3(0.0, 1.0, 0.0)));
        gl_Position = projectionMatrix * vec4(c + (side * vAt.x + cross(side, to) * vAt.y) * ${R.toFixed(1)} * uLimb, 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform float uTime, uPower, uTall; uniform vec3 uColor;
      void main() {
        float r = length(vAt) / 0.98;
        if (r < 0.93 || r > 4.15) discard;
        vec2 way = vAt / length(vAt);
        float out_ = max(0.0, r - 1.0);
        float bend = grain(vec3(way * 0.5, out_ * 0.22 - uTime * 0.012)).b - 0.5;
        vec2 turned = way + vec2(-way.y, way.x) * bend * (0.1 + 0.42 * out_);
        // Long flames, with finer ones in them, all streaming outward and thinning as they go.
        float broad = grain(vec3(turned * 0.62, 0.2 + out_ * 0.12 - uTime * 0.014)).b;
        float flames = grain(vec3(turned * 1.9, out_ * 0.3 - uTime * 0.045)).b;
        float threads = grain(vec3(turned * 4.6, out_ * 0.34 - uTime * 0.07)).r;
        float tall = uTall * (0.1 + 1.25 * smoothstep(0.36, 0.72, broad));
        float body = exp(-out_ / max(0.02, tall * 0.42));
        float k = body * (0.16 + 0.9 * smoothstep(0.34, 0.7, flames) * (0.45 + 0.9 * threads));
        k += 0.5 * exp(-out_ * 13.0) + 0.055 * exp(-out_ * 1.5);
        k *= smoothstep(4.1, 2.6, r) * smoothstep(0.93, 1.0, r);
        vec3 c = mix(uColor * vec3(0.8, 0.45, 0.5), vec3(1.0, 0.5, 0.14), smoothstep(0.1, 0.9, body * (0.5 + flames)));
        gl_FragColor = vec4(c * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

export function createBlaze() {
  const group = new THREE.Group();
  const uniforms = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uColor: { value: new THREE.Color(...BLOSSOMS.star) }, uLight: { value: 0 }, uRays: { value: 0 }, uGather: { value: 0 } };
  const behind = half(false, uniforms);
  const before = half(true, uniforms);
  const corona = createCorona(uniforms);
  // Dark wood against the fire, so that its shape is clear before its light comes.
  const ship = createLivingShip({ size: INSIDE, blossoms: 'star', seed: 58, wood: [0.05, 0.022, 0.016], glare: 0.9, halo: 0.3 });
  ship.tree.leaves.uniforms.uYoung.value.setRGB(0.3, 0.075, 0.025);
  ship.tree.leaves.uniforms.uOld.value.setRGB(0.09, 0.02, 0.012);
  const hung = new THREE.Group();
  hung.add(ship.group);
  const petals = new THREE.InstancedMesh(petalGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PETALS);
  petals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PETALS * 3), 3);
  petals.frustumCulled = false;
  group.add(behind, hung, before, corona, petals);

  const random = createRandom(505);
  const loose = Array.from({ length: PETALS }, () => ({ leaves: 6.5 + 8.5 * random(), from: random() * 1000 | 0, side: random() - 0.5, up: random() - 0.5, far: 0.55 + 0.7 * random(), size: 3 + 4.5 * random(), spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), turn: 0.6 + 1.4 * random(), phase: random() * 6.28 }));
  const facing = new THREE.Vector3(0, 0, 1);
  const across = new THREE.Vector3();
  const at = new THREE.Vector3();
  const start = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  const S = T.star.blaze;
  let begun = false;

  return {
    group,
    /**
     * @param t seconds since the blaze began, or -1 @param after seconds since it went out, or -1
     * @param away from the star to me @param limb how much larger its edge looks from this near
     * @param flare how strongly it blazes @param thin how far its fire has opened
     */
    update({ t, after, away, limb, flare, thin, mine }) {
      const clock = t >= 0 ? t : after >= 0 ? S + after : -1;
      group.visible = clock >= 0 && clock < S + 14;
      if (!group.visible) { begun = false; return; }
      if (!begun) { begun = true; facing.copy(away); hung.rotation.set(0.2, Math.atan2(away.x, away.z) - SIDE, 0, 'YXZ'); across.set(facing.z, 0, -facing.x).normalize(); }
      const ends = 1 - smooth(S - 4, S - 1, clock);
      const opens = smooth(5.2, 10, clock);
      const inside = thin > 0.002;
      behind.visible = before.visible = hung.visible = inside;
      if (inside) {
        ship.pose({ spread: 0.08 + 0.62 * opens, lit: smooth(5.6, 10.8, clock) * ends, open: 0.2 + 0.8 * smooth(6, 11, clock), light: (0.35 + 1.05 * opens) * ends });
        ship.group.position.set(0, -0.6 * INSIDE, 1.4 * INSIDE);
        hung.position.y = R * 0.02 * Math.sin(clock * 0.6);
      }
      // First only the glow of the hollow; the beams come with its blossoms, and at the end it all draws in to its heart.
      uniforms.uLight.value = smooth(3, 5, clock) * (0.85 + 0.75 * opens) * (1 - smooth(S - 2.2, S - 0.7, clock));
      uniforms.uRays.value = 0.12 + 0.88 * opens;
      uniforms.uGather.value = smooth(S - 4.2, S - 1.6, clock);
      corona.visible = flare > 0.002;
      corona.material.uniforms.uLimb.value = limb;
      corona.material.uniforms.uPower.value = 1.25 * flare;
      corona.material.uniforms.uTall.value = 0.5 + 0.75 * flare;

      // Its petals leave through the open fire and go past me, toward the dark.
      let any = false;
      const { blossoms } = ship.tree.plan;
      loose.forEach((one, i) => {
        const age = clock - one.leaves;
        const life = 11;
        let k = 0;
        if (age > 0 && age < life) {
          any = true;
          start.copy(blossoms[one.from % blossoms.length].point).applyMatrix4(ship.group.matrix).applyMatrix4(hung.matrix);
          const e = age / life;
          const far = mine * one.far * (e * 1.15 + 0.5 * e * e);
          at.copy(start).multiplyScalar(1 - smooth(0, 0.8, e)).addScaledVector(facing, far)
            .addScaledVector(across, (one.side * 420 + 40 * Math.sin(age * 0.9 + one.phase)) * smooth(0, 0.7, e));
          at.y += one.up * 260 * smooth(0, 0.7, e) + 14 * Math.sin(age * 1.3 + one.phase) + 40 * e;
          k = one.size * smooth(0, 0.05, e) * (1 - smooth(0.82, 1, e)) * (1.6 - 1.1 * smooth(0.1, 0.8, e));
          const glow = (0.85 + 0.5 * (1 - e)) * (0.85 + 0.15 * Math.sin(age * 2 + one.phase));
          petals.setColorAt(i, color.setRGB(1.15 * glow, 0.2 * glow, 0.07 * glow));
        }
        petals.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(one.spin, one.phase + clock * one.turn), scale.setScalar(Math.max(1e-4, k))));
      });
      petals.visible = any;
      if (any) petals.instanceMatrix.needsUpdate = petals.instanceColor.needsUpdate = true;
    },
  };
}
