// The Sinking Star: a fire that is going out. It sputters under spreading dark patches, beats like
// everything that sleeps, and turns to gold where my light touches it. In its last blaze the fire
// thins and shows the ship it was. What stays is a dead ball that hides whatever is behind it.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { STAR } from '../rules/map.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { farMaterial, glowPoints, glowSprite, NOISE, SHARED } from './materials.js';
import { createBlaze } from './blaze.js';
import { GRAIN } from './places/grain.js';
import { smoothTube } from './places/forms.js';
import { merge } from './shapes.js';

const R = STAR.radius;
const VARYINGS = 'varying vec3 vAt, vNormalAt, vViewAt;';
const SURFACE_VERTEX = `${NOISE}${VARYINGS}
  uniform float uTime, uHeat, uOut;
  void main() {
    vec3 d = normalize(position);
    // Never quite a smooth ball: swells of fire that rise and sink, and stay as they are when it is dead.
    float lumps = layers(d * 5.0 + vec3(0.0, uTime * 0.05 * (1.0 - uOut), 0.0)) - 0.45;
    vec3 p = position * (1.0 + lumps * 0.03);
    vAt = position; vNormalAt = normalize(normalMatrix * normal);
    vec4 at = modelViewMatrix * vec4(p, 1.0); vViewAt = normalize(-at.xyz);
    gl_Position = projectionMatrix * at;
  }`;
const SURFACE = `${GRAIN}${VARYINGS}
  uniform float uTime, uHeat, uBeat, uFront, uBlaze, uThin, uOut, uGlow; uniform vec3 uColor, uTouch;
  // The colors of a fire from almost out to white hot.
  vec3 ember(float k) {
    vec3 c = mix(vec3(0.03, 0.002, 0.002), uColor * vec3(0.36, 0.1, 0.12), smoothstep(0.0, 0.3, k));
    c = mix(c, vec3(0.92, 0.1, 0.022), smoothstep(0.24, 0.6, k));
    c = mix(c, vec3(1.35, 0.42, 0.1), smoothstep(0.58, 0.86, k));
    return mix(c, vec3(1.9, 1.1, 0.5), smoothstep(0.84, 1.12, k));
  }
  void main() {
    vec3 d = normalize(vAt);
    float facing = max(0.0, dot(normalize(vNormalAt), normalize(vViewAt)));
    float slow = uTime * 0.0045 * (1.0 - uOut);
    // Everything is dragged along by slow whirls, so that the fire looks poured and not printed.
    vec3 whirl = vec3(grain(d * 0.42 + vec3(0.1, slow, 0.3)).b, grain(d * 0.42 + vec3(0.5, 0.2, slow)).b, grain(d * 0.42 + vec3(slow, 0.7, 0.8)).b) - 0.5;
    vec3 p = d + whirl * 0.62;
    vec4 broad = grain(TURN_A * p * 0.55 + slow);
    vec4 mid = grain(TURN_B * (p + (broad.rgb - 0.5) * 0.16) * 1.35 - slow * 1.7);
    vec4 small = grain(TURN_A * (p + (mid.rgb - 0.5) * 0.07) * 3.9 + slow * 3.0);
    vec4 tiny = grain(TURN_B * (p + (small.rgb - 0.5) * 0.03) * 11.0 - slow * 5.0);
    float cells = mid.r * 0.55 + broad.b * 0.45;
    float fire = clamp(smoothstep(0.2, 0.86, mid.r * 0.5 + small.r * 0.33 + tiny.r * 0.22 + 0.2 * (broad.b - 0.5)), 0.0, 1.0);
    // Threads of hotter fire that run between the cells.
    float threads = pow(smoothstep(0.72, 1.0, mid.a), 2.0) * 0.6 + pow(smoothstep(0.76, 1.0, small.a), 2.0) * 0.5 + 0.2 * smoothstep(0.8, 1.0, tiny.a);

    // Cooling plates, cracked, that spread as it sinks. Their torn edges are the hottest of all.
    // Many small ones around a few large, and the fire dims toward them, or they look like land on a globe.
    float cold = grain(p * 0.3 + vec3(0.3, slow * 0.8, 0.1)).b * 0.5 + broad.r * 0.24 + (mid.b - 0.5) * 0.3 + (small.b - 0.5) * 0.34 + (tiny.b - 0.5) * 0.2 + 0.08;
    float limit = 0.362 + 0.15 * uHeat;
    float plates = smoothstep(limit - 0.01, limit + 0.075, cold);
    float cooling = smoothstep(limit - 0.15, limit, cold);
    float torn = 0.6 * exp(-abs(cold - limit + 0.004) / 0.012) * (0.3 + 0.9 * tiny.r);
    float deep = smoothstep(limit, limit + 0.26, cold); // toward the middle of a plate
    float cracks = pow(smoothstep(0.84, 1.0, mid.a), 2.0) * 1.2 + pow(smoothstep(0.86, 1.0, small.a), 2.0) + 0.7 * pow(smoothstep(0.9, 1.0, tiny.a), 2.0);

    float limb = 0.42 + 0.58 * pow(facing, 0.6);
    float heat = (0.04 + 0.62 * pow(fire, 1.35) + 0.5 * threads) * (0.62 + 0.8 * uHeat) * (1.0 - 0.5 * cooling);
    vec3 c = ember(heat * limb * 1.12) * (0.12 + 1.5 * uHeat);
    vec3 crust = vec3(0.011, 0.005, 0.005) * (0.4 + 1.3 * small.b) * (0.4 + 0.6 * facing) + ember(0.24 + 0.3 * uHeat) * cracks * (0.08 + 0.9 * uHeat) * (1.0 - 0.7 * deep);
    c = mix(c, crust, plates);
    c += ember(0.45 + 0.42 * uHeat) * torn * (0.1 + 0.75 * uHeat) * (0.4 + 0.9 * small.r) * limb;
    c += vec3(1.0, 0.3, 0.1) * uBeat * (0.03 + 0.34 * fire + 0.3 * torn) * (1.0 - 0.9 * plates);
    // A thin skin of red light along its edge.
    c += uColor * pow(abs(1.0 - facing), 4.0) * (0.1 + 0.7 * uHeat) * (0.5 + 0.8 * small.r) * (1.0 - uThin);

    // Where my light has reached it burns gold, with a bright edge that moves on as I give.
    float around = acos(clamp(dot(d, uTouch), -1.0, 1.0)) + ((cells - 0.5) * 0.7 + (small.r - 0.5) * 0.12) * smoothstep(0.0, 0.5, uFront);
    float gold = smoothstep(uFront, uFront - 0.12, around) * step(0.001, uFront);
    float edge = exp(-pow(abs((around - uFront) / 0.045), 2.0)) * smoothstep(0.0, 0.06, uFront);
    float lit = pow(fire, 1.3) + 0.7 * threads + 0.15 * torn;
    vec3 honey = mix(mix(vec3(0.16, 0.022, 0.006), vec3(0.86, 0.26, 0.035), smoothstep(0.04, 0.62, lit)), vec3(1.9, 1.02, 0.34), pow(smoothstep(0.5, 1.45, lit), 1.3));
    c = mix(c, honey * (0.5 + 0.5 * facing), gold);
    c += vec3(1.0, 0.62, 0.24) * edge * (0.35 + 0.55 * uGlow) * (0.6 + 0.8 * small.r);
    c += vec3(1.0, 0.66, 0.3) * uGlow * exp(-pow(abs(acos(clamp(dot(d, uTouch), -1.0, 1.0)) / 0.1), 2.0)) * 0.9;
    c *= 1.0 - vec3(0.4, 0.62, 0.7) * uGlow * gold; // it holds its breath while I give, so that my light can be seen
    // The blaze is the color of the blossoms it once had, gold in the threads of its fire.
    vec3 bright = mix(uColor * vec3(0.4, 0.2, 0.3), uColor * vec3(1.05, 0.85, 0.5), smoothstep(0.1, 0.65, lit)) + vec3(1.0, 0.46, 0.1) * pow(smoothstep(0.4, 1.4, lit), 1.5) * (0.4 + 0.7 * facing);
    c = mix(c, bright * (0.7 + 0.45 * facing), uBlaze);
    // Dead: black stone, and embers that go on fading in the cracks.
    float rest = uOut > 0.999 ? uGlow : 1.0;
    float seams = (0.35 * threads + cracks + 0.5 * torn) * smoothstep(0.42, 0.62, broad.b);
    vec3 dead = vec3(0.016, 0.014, 0.018) * (0.25 + 0.7 * mid.b + 0.5 * small.b) * (0.35 + 0.65 * facing) + (uColor * seams * 0.6 + uColor * 0.05 * fire) * uHeat * rest;
    c *= mix(vec3(1.0), vec3(0.8, 0.24, 0.12), smoothstep(0.0, 0.5, uOut)); // through red, as a fire goes out
    c = mix(c, dead, uOut);
    // Its fire opens in holes with burning edges that run together, and stays only along its rim.
    float hold = 0.5 * broad.b + 0.3 * mid.b + 0.2 * small.b + 0.62 * pow(abs(1.0 - facing), 2.4) - 0.12 * facing;
    float limitOpen = mix(0.0, 0.74, uThin);
    float alpha = mix(1.0, smoothstep(limitOpen - 0.02, limitOpen + 0.09, hold), step(0.001, uThin));
    c += vec3(1.3, 0.55, 0.16) * exp(-pow(abs((hold - limitOpen - 0.02) / 0.028), 2.0)) * smoothstep(0.0, 0.2, uThin) * (1.0 - uOut);
    gl_FragColor = vec4(c, alpha);
  }`;

/** Great arches of fire that stand on its edge, held up by nothing: bundles of thin glowing strands. */
function arches(uniforms) {
  const random = createRandom(91);
  const list = [];
  const way = () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
  for (let i = 0; i < 13; i++) {
    const foot = way();
    foot.y *= 0.8;
    foot.normalize();
    const across = way().cross(foot).normalize();
    const beside = foot.clone().cross(across);
    const wide = 0.1 + 0.26 * random() ** 1.5;
    const high = wide * (0.7 + 0.6 * random());
    const lean = (random() - 0.5) * 0.9;
    for (let strand = 0; strand < 11; strand++) {
      const inner = 0.45 + 0.62 * random();
      const off = (random() - 0.5) * wide * 0.5;
      const twist = (random() - 0.5) * 2;
      const thick = 0.3 + random();
      const points = Array.from({ length: 36 }, (_, k) => {
        const t = k / 35;
        const angle = (t - 0.5) * 2 * wide * (0.72 + 0.28 * inner);
        const up = high * inner * Math.max(0, Math.sin(Math.PI * t)) ** 0.7;
        return foot.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle))
          .addScaledVector(beside, off * (0.35 + 0.65 * Math.sin(Math.PI * t)) + up * lean + 0.03 * wide * Math.sin(t * 9 + twist * 5)).normalize().multiplyScalar((0.965 + up) * R);
      });
      list.push(smoothTube(points, (t) => R * (0.0022 + 0.0065 * thick * Math.sin(Math.PI * t) + 0.0016), 5, beside));
    }
  }
  const mesh = new THREE.Mesh(merge(list), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...uniforms, uPower: { value: 0 } },
    vertexShader: `attribute float along; varying float vAlong; ${VARYINGS}
      void main() { vAlong = along; vAt = position; vec4 at = modelViewMatrix * vec4(position, 1.0); vNormalAt = normalize(normalMatrix * normal); vViewAt = normalize(-at.xyz); gl_Position = projectionMatrix * at; }`,
    fragmentShader: `${GRAIN}${VARYINGS} varying float vAlong; uniform float uTime, uPower; uniform vec3 uColor;
      void main() {
        float soft = pow(max(0.0, dot(normalize(vNormalAt), normalize(vViewAt))), 1.7);
        vec3 p = vAt / ${R.toFixed(1)};
        float flow = abs(vAlong - 0.5) * 2.0;
        // The fire rains down both legs in drops and gaps.
        float rain = grain(vec3(p.xz * 0.9, vAlong * 0.8 + (vAlong > 0.5 ? -1.0 : 1.0) * uTime * 0.012)).b;
        float drops = grain(vec3(p.xy * 2.7, vAlong * 2.6 + (vAlong > 0.5 ? -1.0 : 1.0) * uTime * 0.05)).r;
        vec3 c = mix(uColor * vec3(0.9, 0.7, 0.8), vec3(1.0, 0.5, 0.2), 0.2 + 0.6 * flow * flow) * soft * (0.18 + 1.5 * smoothstep(0.4, 0.75, rain)) * (0.45 + 1.1 * drops * drops);
        gl_FragColor = vec4(c * uPower * (0.35 + 0.65 * flow), 1.0);
      }`,
  }));
  mesh.renderOrder = -4;
  return mesh;
}

export function createStar() {
  const object = new THREE.Group();
  object.position.set(STAR.center.x, STAR.center.y, STAR.center.z);
  const uniforms = {
    uTime: SHARED.uTime, uNoise: SHARED.uNoise, uHeat: { value: 0.3 }, uBeat: { value: 0 }, uFront: { value: 0 }, uBlaze: { value: 0 }, uThin: { value: 0 }, uOut: { value: 0 }, uGlow: { value: 0 },
    uColor: { value: new THREE.Color(...BLOSSOMS.star) }, uTouch: { value: new THREE.Vector3(0, 0, 1) },
  };
  const surface = new THREE.SphereGeometry(R, 160, 110);
  const ball = new THREE.Mesh(surface, new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE }));
  ball.material.userData.far = () => farMaterial(SURFACE_VERTEX.replace('gl_Position =', 'vFar = length(at.xyz); gl_Position ='), uniforms);
  // The same fire once more, for when it opens. What is inside is view/blaze.js.
  const shell = new THREE.Mesh(surface, new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE, transparent: true, depthWrite: false }));
  shell.renderOrder = -3;
  const blaze = createBlaze();

  // Tongues of fire around its edge, longer the hotter it is.
  const crown = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uLimb: { value: 1 }, uPower: { value: 0 }, uTall: { value: 0.1 }, uColor: uniforms.uColor, uGold: { value: 0 } },
    vertexShader: `varying vec2 vAt; uniform float uLimb;
      void main() {
        vAt = position.xy * 4.0 * uLimb; // wide enough from near by too
        // Square to the line of sight, or its edge would leave the star's toward the sides of the picture.
        vec3 c = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, to = normalize(c), side = normalize(cross(to, vec3(0.0, 1.0, 0.0)));
        gl_Position = projectionMatrix * vec4(c + (side * vAt.x + cross(side, to) * vAt.y) * ${R.toFixed(1)}, 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform float uTime, uLimb, uPower, uTall, uGold; uniform vec3 uColor;
      void main() {
        float r = length(vAt) / (uLimb * 0.975);
        if (r < 0.9 || r > 1.9) discard;
        vec2 way = vAt / length(vAt);
        float out_ = max(0.0, r - 0.985);
        // Tongues that lick outward, bent by slow whirls, and long thin streamers beyond them.
        float bend = grain(vec3(way * 0.6, out_ * 0.7 - uTime * 0.008)).b - 0.5;
        vec2 turned = way + vec2(-way.y, way.x) * bend * (0.12 + 1.1 * out_);
        float tongues = grain(vec3(turned * 0.95, out_ * 0.55 - uTime * 0.034)).b * 0.6 + grain(vec3(turned * 2.6, out_ * 1.2 - uTime * 0.06)).r * 0.45;
        float licks = grain(vec3(turned * 5.5, out_ * 1.7 - uTime * 0.09)).a;
        float tall = uTall * (0.2 + 2.9 * smoothstep(0.36, 0.78, tongues));
        float k = exp(-out_ / max(0.004, tall * 0.42)) * smoothstep(1.9, 1.5, r);
        float streamers = pow(smoothstep(0.35, 1.0, grain(vec3(turned * 1.6, 0.3 - uTime * 0.003)).a), 3.0) * exp(-out_ * 4.2) * smoothstep(1.9, 1.3, r);
        vec3 c = mix(uColor, vec3(1.0, 0.66, 0.28), max(0.8 * uGold, 0.42 * k * k));
        vec3 light = c * k * (0.05 + 1.05 * tongues * tongues + 0.75 * pow(licks, 4.0) * k) + mix(uColor, vec3(1.0, 0.6, 0.3), uGold) * streamers * 0.14;
        gl_FragColor = vec4(light * uPower, 1.0);
      }`,
  }));
  crown.frustumCulled = false;
  crown.renderOrder = -4;
  const halo = glowSprite(BLOSSOMS.star, R * 2.6);

  // Embers that come loose and drift away.
  const COUNT = 260;
  const embers = glowPoints({ count: COUNT, sizeMin: 1.5 });
  embers.points.renderOrder = -2;
  const random = createRandom(66);
  const list = Array.from({ length: COUNT }, () => {
    const d = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return { d, across: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(d).normalize(), t: random(), pace: 0.05 + 0.08 * random(), size: 5 + 11 * random() ** 2, far: 0.12 + 0.5 * random() ** 2, k: random() };
  });
  const loops = arches({ uTime: SHARED.uTime, uNoise: SHARED.uNoise, uColor: uniforms.uColor });
  object.add(halo, blaze.group, ball, loops, crown, shell, embers.points);

  const look = { heat: 0.3, front: 0, glow: 0, blaze: 0 };
  let since = 0; // since it died
  return {
    object, center: STAR.center, size: R * 1.5, within: Infinity,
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
      ball.visible = thin < 0.002;
      shell.visible = !ball.visible;
      // The clouds of the storm hide the star, but its own opened fire goes over the ship inside.
      shell.renderOrder = shell.visible ? 6 : -3;
      crown.renderOrder = shell.visible ? 5 : -4;
      embers.points.renderOrder = shell.visible ? 7 : -2;

      const near = clamp(R / Math.max(R * 1.02, camera.position.distanceTo(object.position)));
      const limb = 1 / Math.sqrt(1 - near * near);
      blaze.update({ t, after: over ? since : -1, away, limb, flare, thin, mine: object.position.distanceTo(state.ship.position) });
      crown.material.uniforms.uLimb.value = limb;
      crown.material.uniforms.uTall.value = 0.035 + 0.1 * look.heat + 0.06 * share;
      crown.material.uniforms.uPower.value = (1 - out) * (0.3 + 1.1 * look.heat + 0.3 * uniforms.uBeat.value) * (1 - 0.85 * flare) * (1 - thin);
      crown.material.uniforms.uGold.value = clamp(look.front / 2) * 0.8;
      crown.visible = out < 0.999;
      loops.visible = ball.visible && out < 0.01;
      loops.material.uniforms.uPower.value = (0.12 + 0.85 * look.heat + 0.2 * share) * (1 - flare);
      halo.material.uniforms.uPower.value = (0.06 + 0.16 * look.heat + 0.16 * share + 0.1 * uniforms.uBeat.value + 0.3 * flare) * (1 - out) * (1 - thin);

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
