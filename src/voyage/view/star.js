// The Sinking Star: a fire that is going out. It sputters under spreading dark patches, beats like
// everything that sleeps, and turns to gold where my light touches it. In its last blaze the fire
// thins and shows the ship it was. What stays is a dead ball that hides whatever is behind it.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { STAR } from '../rules/map.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { glowPoints, glowSprite, NOISE, SHARED } from './materials.js';
import { createLivingShip } from './lost.js';

const R = STAR.radius;
const INSIDE = R * 0.145; // the size of the ship it was: it fills the star, and its roots just stay within the fire
const VARYINGS = 'varying vec3 vAt, vNormalAt, vViewAt;';
const SURFACE_VERTEX = `${NOISE}${VARYINGS}
  uniform float uTime, uHeat, uOut;
  void main() {
    vec3 d = normalize(position);
    // Never a smooth ball: lumps of fire that rise and sink, and stay as they are when it is dead.
    float lumps = layers(d * 6.0 + vec3(0.0, uTime * 0.05 * (1.0 - uOut), 0.0)) - 0.45;
    vec3 p = position * (1.0 + lumps * 0.075);
    vAt = position; vNormalAt = normalize(normalMatrix * normal);
    vec4 at = modelViewMatrix * vec4(p, 1.0); vViewAt = normalize(-at.xyz);
    gl_Position = projectionMatrix * at;
  }`;
const SURFACE = `${NOISE}${VARYINGS}
  uniform float uTime, uHeat, uBeat, uFront, uBlaze, uThin, uOut, uGlow; uniform vec3 uColor, uTouch;
  void main() {
    vec3 d = normalize(vAt);
    float facing = max(0.0, dot(normalize(vNormalAt), normalize(vViewAt)));
    float slow = uTime * 0.03 * (1.0 - uOut);
    float swirl = layers(d * 4.0 + slow);
    float cells = layers(d * 12.0 + swirl * 2.6 + vec3(0.0, slow * 2.0, 0.0));
    float fine = layers(d * 38.0 + cells * 3.0 + slow * 3.0);
    float fire = smoothstep(0.3, 0.74, cells * 0.7 + fine * 0.3);
    // Cooling plates, cracked, that spread as it sinks.
    float cold = layers(d * 2.6 + vec3(3.0, slow, 1.0));
    float plates = smoothstep(0.36 + 0.42 * uHeat, 0.44 + 0.42 * uHeat, cold + 0.3 * (cells - 0.45));
    float cracks = smoothstep(0.05, 0.0, abs(cells - 0.5)) + 0.7 * smoothstep(0.05, 0.0, abs(fine - 0.5));
    vec3 hot = mix(uColor * vec3(0.7, 0.35, 0.4), vec3(1.0, 0.34, 0.1), fire * fire) * (0.06 + 1.15 * fire * fire);
    vec3 c = hot * (0.1 + 1.25 * uHeat) * (0.45 + 0.55 * facing);
    c = mix(c, uColor * cracks * (0.05 + 0.4 * uHeat) + vec3(0.008, 0.004, 0.004), plates);
    c += vec3(1.0, 0.3, 0.1) * uBeat * (0.05 + 0.34 * fire) * (1.0 - 0.8 * plates);
    // Where my light has reached it burns gold, with a bright edge that moves on as I give.
    float around = acos(clamp(dot(d, uTouch), -1.0, 1.0)) + (cells - 0.5) * 0.5 * smoothstep(0.0, 0.5, uFront);
    float gold = smoothstep(uFront, uFront - 0.12, around) * step(0.001, uFront);
    float edge = exp(-pow((around - uFront) / 0.055, 2.0)) * smoothstep(0.0, 0.06, uFront);
    c = mix(c, vec3(1.0, 0.5, 0.13) * (0.1 + 0.62 * fire + 0.22 * cracks) * (0.6 + 0.4 * facing), gold);
    c += vec3(1.0, 0.62, 0.24) * edge * (0.35 + 0.55 * uGlow);
    c += vec3(1.0, 0.66, 0.3) * uGlow * exp(-pow(acos(clamp(dot(d, uTouch), -1.0, 1.0)) / 0.1, 2.0)) * 0.9;
    // The blaze is the color of the blossoms it once had, white at its heart.
    c = mix(c, mix(uColor * 1.1, mix(uColor, vec3(1.0, 0.66, 0.32), 0.7) * 1.15, pow(facing, 1.6)) * (0.35 + 0.85 * fire), uBlaze);
    // Dead: black stone, and embers that go on fading in the cracks.
    float rest = uOut > 0.999 ? uGlow : 1.0;
    float seams = smoothstep(0.035, 0.0, abs(cells - 0.5)) * smoothstep(0.42, 0.62, swirl);
    vec3 dead = vec3(0.016, 0.014, 0.018) * (0.3 + cells) * (0.35 + 0.65 * facing) + (uColor * seams * 0.6 + uColor * 0.05 * fire) * uHeat * rest;
    c = mix(c, dead, uOut);
    float alpha = mix(1.0, clamp(pow(1.0 - facing, 2.2) * 1.5 + 0.07 * fire, 0.0, 1.0), uThin);
    gl_FragColor = vec4(c, alpha);
  }`;

export function createStar() {
  const object = new THREE.Group();
  object.position.set(STAR.center.x, STAR.center.y, STAR.center.z);
  const uniforms = {
    uTime: SHARED.uTime, uHeat: { value: 0.3 }, uBeat: { value: 0 }, uFront: { value: 0 }, uBlaze: { value: 0 }, uThin: { value: 0 }, uOut: { value: 0 }, uGlow: { value: 0 },
    uColor: { value: new THREE.Color(...BLOSSOMS.star) }, uTouch: { value: new THREE.Vector3(0, 0, 1) },
  };
  const surface = new THREE.SphereGeometry(R, 128, 88);
  const ball = new THREE.Mesh(surface, new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE }));
  // The same fire once more, thin enough to look into, over a bright inside and the ship.
  const shell = new THREE.Mesh(surface, new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE, transparent: true, depthWrite: false }));
  shell.renderOrder = 6;
  const bright = { value: 0 };
  const inside = new THREE.Mesh(new THREE.SphereGeometry(R * 0.96, 64, 44), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uTime: SHARED.uTime, uBright: bright, uColor: uniforms.uColor },
    vertexShader: `${VARYINGS} void main() { vAt = position; vNormalAt = normalize(normalMatrix * normal); vec4 at = modelViewMatrix * vec4(position, 1.0); vViewAt = normalize(-at.xyz); gl_Position = projectionMatrix * at; }`,
    fragmentShader: `${NOISE}${VARYINGS}
      uniform float uTime, uBright; uniform vec3 uColor;
      void main() {
        float middle = abs(dot(normalize(vNormalAt), normalize(vViewAt)));
        float smoke = layers(normalize(vAt) * 3.0 + vec3(0.0, -uTime * 0.08, 0.0));
        vec3 c = mix(uColor * 0.5, vec3(1.0, 0.56, 0.2), pow(middle, 1.3)) * (0.5 + 0.8 * smoke) * (0.3 + 1.0 * middle * middle);
        gl_FragColor = vec4(c * uBright, 1.0);
      }`,
  }));
  // The ship it was. Dark wood against the fire, so that its shape is clear.
  const ship = createLivingShip({ size: INSIDE, blossoms: 'star', seed: 58, wood: [0.05, 0.025, 0.018], count: 34, glare: 1.35 });
  const hung = new THREE.Group();
  hung.rotation.order = 'YXZ';
  ship.group.position.set(0, 0, 0);
  hung.add(ship.group);

  // Tongues of fire around its edge, longer the hotter it is.
  const crown = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: SHARED.uTime, uLimb: { value: 1 }, uPower: { value: 0 }, uTall: { value: 0.1 }, uColor: uniforms.uColor, uGold: { value: 0 } },
    vertexShader: `varying vec2 vAt; void main() { vAt = position.xy * 4.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (c + vec4(vAt * ${R.toFixed(1)}, 0.0, 0.0)); }`,
    fragmentShader: `${NOISE}
      varying vec2 vAt; uniform float uTime, uLimb, uPower, uTall, uGold; uniform vec3 uColor;
      void main() {
        float r = length(vAt) / (uLimb * 0.975);
        if (r < 0.9 || r > 1.9) discard;
        vec2 way = vAt / length(vAt);
        float out_ = max(0.0, r - 0.985);
        float tongues = layers(vec3(way * 5.0, out_ * 3.0 - uTime * 0.22)) * 0.62 + layers(vec3(way * 15.0, out_ * 6.0 - uTime * 0.4)) * 0.38;
        float tall = uTall * (0.25 + 2.6 * smoothstep(0.4, 0.75, tongues));
        float k = exp(-out_ / max(0.004, tall * 0.42)) * smoothstep(1.9, 1.5, r);
        vec3 c = mix(uColor, vec3(1.0, 0.66, 0.28), max(0.8 * uGold, 0.3 * k * k));
        gl_FragColor = vec4(c * k * (0.05 + 1.1 * tongues * tongues) * uPower, 1.0);
      }`,
  }));
  crown.frustumCulled = false;
  crown.renderOrder = 5;
  const halo = glowSprite(BLOSSOMS.star, R * 2.6);

  // Embers that come loose and drift away.
  const COUNT = 260;
  const embers = glowPoints({ count: COUNT, sizeMin: 1.5 });
  embers.points.renderOrder = 7;
  const random = createRandom(66);
  const list = Array.from({ length: COUNT }, () => {
    const d = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return { d, across: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(d).normalize(), t: random(), pace: 0.05 + 0.08 * random(), size: 5 + 11 * random() ** 2, far: 0.12 + 0.5 * random() ** 2, k: random() };
  });
  object.add(halo, inside, hung, ball, crown, shell, embers.points);

  const look = { heat: 0.3, front: 0, glow: 0, blaze: 0 };
  let since = 0; // since it died
  return {
    object, center: STAR.center, within: Infinity,
    /** For the light in the rest of the picture: how brightly it blazes, and how dead it is. */
    look: uniforms,
    update({ state, dt, far, camera, finished }) {
      const now = state.things.star;
      const share = clamp(now.given / T.things.star.needs);
      const time = SHARED.uTime.value;
      const t = state.phase === 'blaze' ? state.since : -1;
      const over = state.phase === 'dark' || state.phase === 'end';
      const giving = state.give.on && state.give.target === 'star' ? state.give.flow : 0;
      const away = new THREE.Vector3(state.ship.position.x, state.ship.position.y, state.ship.position.z).sub(object.position).normalize();
      if (share < 0.01 && t < 0) uniforms.uTouch.value.copy(away);

      // It sputters: mostly low, sometimes almost out, now and then catching again.
      const gutter = 0.5 + 0.5 * Math.sin(time * 0.62) * Math.sin(time * 0.41 + 1) + 0.16 * Math.sin(time * 3.1) * Math.sin(time * 2.3 + 0.4);
      const heat = 0.12 + 0.42 * clamp(gutter) + 0.2 * share;
      look.heat += (heat - look.heat) * toward(dt, 3);
      since = over ? since + dt : 0;
      uniforms.uHeat.value = over ? 0.8 * Math.exp(-since / 7) : look.heat;
      const asks = finished && !now.awake && t < 0 && !over ? 1 : 0;
      uniforms.uBeat.value = asks * (0.5 + 0.5 * Math.sin(time * 2.4)) ** 2 * (1 - 0.6 * giving);
      look.glow += (giving - look.glow) * toward(dt, 4);
      uniforms.uGlow.value = over ? 1 : look.glow;
      const front = t >= 0 ? Math.PI * 1.25 : share > 0 ? 0.1 + 2.6 * share ** 1.15 : 0;
      look.front += (front - look.front) * toward(dt, t >= 0 ? 1.6 : 2.5);
      uniforms.uFront.value = look.front;

      const S = T.star.blaze;
      const flare = t < 0 ? 0 : smooth(0.2, 2.2, t) * (1 - smooth(S - 3, S - 0.8, t));
      const thin = t < 0 ? 0 : smooth(3, 6, t) * (1 - smooth(S - 2.4, S - 0.9, t));
      const out = over ? 1 : t < 0 ? 0 : smooth(S - 2.6, S - 0.6, t);
      uniforms.uBlaze.value = flare * (1 - 0.35 * thin);
      uniforms.uThin.value = thin;
      uniforms.uOut.value = out;
      bright.value = 1.15 * thin * (1 - out);
      ball.visible = thin < 0.002;
      shell.visible = inside.visible = hung.visible = !ball.visible;
      if (hung.visible) {
        // Seen from the side, a little from the front, rising.
        if (t < 3.5) hung.rotation.set(0.24, Math.atan2(away.x, away.z) - 1.12, 0);
        const opens = smooth(5, 10, t);
        const ends = 1 - smooth(S - 3.6, S - 1, t);
        ship.pose({ spread: 0.08 + 0.6 * opens, lit: smooth(6, 10.5, t) * ends, open: 0.2 + 0.8 * smooth(6.5, 11, t), light: (0.5 + 0.8 * opens) * ends, z: 0 });
        ship.group.position.set(0, 0, 1.4 * INSIDE);
      }

      const near = clamp(R / Math.max(R * 1.02, camera.position.distanceTo(object.position)));
      crown.material.uniforms.uLimb.value = 1 / Math.sqrt(1 - near * near);
      crown.material.uniforms.uTall.value = 0.035 + 0.1 * look.heat + 0.06 * share + 0.28 * flare;
      crown.material.uniforms.uPower.value = (1 - out) * (0.3 + 1.1 * look.heat + 0.3 * uniforms.uBeat.value + 0.8 * flare);
      crown.material.uniforms.uGold.value = clamp(look.front / 2) * 0.8;
      crown.visible = out < 0.999;
      halo.material.uniforms.uPower.value = (0.06 + 0.16 * look.heat + 0.16 * share + 0.1 * uniforms.uBeat.value) * (1 - out) + 0.4 * flare * (1 - 0.55 * thin);

      const drift = (1 - out) * (0.5 + 0.8 * look.heat + 0.5 * flare);
      embers.points.visible = far < 5200 && (drift > 0.01 || since < 12);
      if (!embers.points.visible) return;
      const wait = over ? Math.max(0, 1 - since / 12) : 1;
      list.forEach((one, i) => {
        one.t += dt * one.pace * (1 + 2.5 * flare);
        if (one.t > 1) one.t = over ? 1 : one.t % 1;
        const e = one.t;
        const r = R * (0.99 + one.far * e * (1 + flare));
        const swing = R * 0.16 * e * Math.sin(e * 5 + i);
        const k = smooth(0, 0.08, e) * (1 - e) * (0.55 + 0.45 * Math.sin(time * (2 + 3 * one.k) + i)) * wait * (1.4 + 2 * flare);
        embers.set(i, one.d.x * r + one.across.x * swing, one.d.y * r + one.across.y * swing + 60 * e * e, one.d.z * r + one.across.z * swing, 1.3 * k, (0.34 + 0.3 * one.k) * k, 0.1 * k, one.size);
      });
      embers.done();
    },
  };
}
