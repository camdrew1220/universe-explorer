// Draws thousands of galaxies at once, each at its true place, size and tilt.
//
// Most are points of light a pixel or two wide. As one nears it opens into a small picture of a
// galaxy (look.js). Those larger than a fingertip are drawn as cards of their own, because a
// graphics card cannot draw a large point, and so are our own galaxy and the famous ones while
// their full pictures are not on screen. Behind them all, the faintest stand for the billions beyond.

import * as THREE from 'three';
import { rotate, vec } from '../core/vec3.js';
import { luck } from './catalog.js';
import { GALAXY_LOOK, SPOT } from './look.js';
import { ACROSS, DOWN, NORTH } from './portraits.js';
import { VEIL } from './veil.js';

const CARD_FROM_PX = 20; // radius on screen where a point gives way to a card
const CARD_FULL_PX = 28;
const MOST_CARDS = 96;
const MIST_OF = 2;
const DEEP_BLOCK_MPC = 8000;
const FORWARD = vec(0, 0, -1);
const WIDEST = 1.3; // radii that a picture covers
const PORTRAIT_LIGHT = 0.30; // so that it changes into the full picture without a step
const NO_PORTRAIT = Object.freeze([0, 0]);

/** One galaxy: how bright and how large it looks. Needs `place` (from the eye, in megaparsecs), `axis` and `look`. */
const DESCRIBE = `
  uniform mat3 uToView;
  uniform float focal, uExposure, uLimit;
  varying vec3 vColor, vNormal, vPlain; // vPlain: how bright a picture of it is
  varying vec4 vShape; // redness, luck, thickness, radius in pixels
  varying float vSpot, vDrawn; // the size of its soft spot and of what is drawn, in pixels
  ${VEIL}
  const float THINNEST_PX = 0.62;
  void describe(vec3 place, vec4 axis, vec4 look, float share, out vec3 ray, out float reach) {
    float mpc = max(length(place), 1e-6);
    ray = place / mpc;
    float magnitude = -13.0 - look.x / 20.0;
    float radius = exp(look.z / 255.0 * 5.99146) / 3261.56;
    float px = radius / mpc * focal;
    float seen = magnitude + 2.1714724 * log(mpc) + 25.0;
    // The ship is about to fly into it, and there is nothing inside a picture.
    float shown = share * smoothstep(1.6, 0.6, radius / mpc);
    shown *= smoothstep(uLimit, uLimit - 0.9, seen);
    // Light spread over its true size, and never thinner than the screen can draw.
    float spot = px * ${SPOT.toFixed(2)};
    vDrawn = max(spot, THINNEST_PX);
    float ratio = spot / vDrawn;
    float dense = clamp(pow(10.0, -0.4 * (magnitude + 22.0)) * pow(0.01594 / radius, 2.0), 0.3, 3.0);
    vColor = vec3(uExposure * shown * pow(dense, 0.5) * pow(ratio, 1.3));
    if (shown > 0.0) vColor *= veil(ray, mpc);
    float stretched = min(mpc / 4430.0, 3.0); // light from far away has turned redder on its way
    vColor *= vec3(1.0, 1.0 / (1.0 + 0.35 * stretched), 1.0 / (1.0 + 0.8 * stretched));
    vPlain = vColor / pow(dense, 0.5);
    vec3 toEye = -(uToView * ray), side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), up = cross(toEye, side);
    vec3 n = uToView * normalize(axis.xyz + vec3(1e-3));
    vNormal = vec3(dot(n, side), dot(n, up), dot(n, toEye));
    vShape = vec4(look.y / 255.0, axis.w / 127.0, mix(0.10, 0.22, look.y / 255.0), px);
    vSpot = spot;
    reach = max(vDrawn * 4.4, px * ${WIDEST.toFixed(2)} * step(2.0, px));
  }`;

const FRAGMENT = `
  varying vec3 vColor, vNormal, vPlain;
  varying vec4 vShape;
  varying float vSpot, vDrawn;
  ${GALAXY_LOOK}
  /** p in pixels from the middle */
  vec3 lightAt(vec2 p) {
    float d = dot(p, p) / (vDrawn * vDrawn), red = vShape.x;
    vec3 tint = mix(vec3(0.74, 0.84, 1.0), vec3(1.0, 0.80, 0.58), smoothstep(0.05, 0.65, red));
    vec3 light = tint * (exp(-0.5 * d) + 0.10 * exp(-0.14 * d)) * smoothstep(19.0, 10.0, d) * mix(1.0, 0.45, smoothstep(0.5, 1.2, vSpot));
    float open = smoothstep(2.5, 5.5, vShape.w);
    if (open > 0.0) light = mix(light, galaxyLook(p / vShape.w, vNormal, vShape.z, red, vShape.y, vShape.w) * 0.42, open);
    return light * vColor;
  }`;

const blending = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending };

export function createField({ view }, veil) {
  const uniforms = {
    ...veil.uniforms, uToView: { value: new THREE.Matrix3() }, focal: { value: 1000 }, uLimit: { value: 15 },
  };
  const group = new THREE.Group();

  // The points: two lists, one on screen while the other is filled.
  const pointMaterial = new THREE.ShaderMaterial({
    ...blending, uniforms: { ...uniforms, uExposure: { value: 1 }, uAway: { value: new THREE.Vector3() } },
    vertexShader: `
      attribute vec4 axis, look;
      uniform vec3 uAway; // the eye, from where the list was made
      ${DESCRIBE}
      void main() {
        vec3 ray; float reach;
        describe(position - uAway, axis, look, 1.0, ray, reach);
        vColor *= smoothstep(${CARD_FULL_PX.toFixed(1)}, ${CARD_FROM_PX.toFixed(1)}, vShape.w);
        gl_Position = max(vColor.r, vColor.b) < 0.0012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(uToView * ray * 10.0, 1.0);
        gl_PointSize = 2.0 * reach;
        vReach = reach;
      }`.replace('void main', 'varying float vReach;\n      void main'),
    fragmentShader: `${FRAGMENT}
      varying float vReach;
      void main() { gl_FragColor = vec4(lightAt((gl_PointCoord - 0.5) * vec2(2.0, -2.0) * vReach), 1.0); }`,
  });
  const points = new THREE.Points(new THREE.BufferGeometry(), pointMaterial);
  points.frustumCulled = false;
  points.visible = false;
  let list = null;

  // The threads between them: dwarf galaxies far too faint to draw one by one, as a soft glow around every other one.
  const mistMaterial = new THREE.ShaderMaterial({
    ...blending, uniforms: { ...pointMaterial.uniforms, uExposure: { value: 1 } },
    vertexShader: `
      attribute vec4 look;
      uniform vec3 uAway;
      uniform mat3 uToView;
      uniform float focal, uExposure;
      varying vec3 vColor;
      ${VEIL}
      void main() {
        vec3 place = position - uAway;
        float mpc = length(place), sigma = 2.2 / mpc * focal;
        vec3 ray = place / mpc;
        float shown = float(gl_VertexID % ${MIST_OF} == 0) * smoothstep(25.0, 70.0, mpc) * smoothstep(900.0, 450.0, mpc);
        vColor = mix(vec3(0.42, 0.50, 0.86), vec3(0.84, 0.58, 0.50), look.y / 255.0) * uExposure * shown * 0.00034 * min(1.0, sigma * sigma / 9.0);
        if (shown > 0.0) vColor *= veil(ray, mpc);
        gl_Position = shown <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(uToView * ray * 10.0, 1.0);
        gl_PointSize = max(sigma, 3.0) * 5.0;
      }`,
    fragmentShader: `varying vec3 vColor;
      void main() { vec2 p = (gl_PointCoord - 0.5) * 5.0; float d = dot(p, p); if (d > 6.25) discard; gl_FragColor = vec4(vColor * (exp(-0.5 * d) - 0.044), 1.0); }`,
  });
  const mist = new THREE.Points(points.geometry, mistMaterial);
  mist.frustumCulled = false;

  // The cards.
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const cards = { portrait: [Float32Array, 2], place: [Float32Array, 3], axis: [Int8Array, 4], look: [Uint8Array, 4], share: [Float32Array, 1] };
  for (const [name, [Type, size]] of Object.entries(cards)) {
    const attribute = new THREE.InstancedBufferAttribute(new Type(MOST_CARDS * size), size);
    attribute.setUsage(THREE.DynamicDrawUsage);
    quad.setAttribute(name, attribute);
    cards[name] = attribute;
  }
  const cardMaterial = new THREE.ShaderMaterial({
    ...blending, uniforms: { ...uniforms, uExposure: { value: 1 }, uScreen: { value: new THREE.Vector2() }, uPortraits: { value: null } },
    vertexShader: `
      attribute vec3 place;
      attribute vec4 axis, look;
      attribute float share;
      attribute vec2 portrait; // number of its picture, and how much of it shows
      uniform vec2 uScreen; // pixels
      varying vec2 vAt, vNorth, vPortrait;
      ${DESCRIBE}
      void main() {
        vec3 ray; float reach;
        describe(place, axis, look, abs(share), ray, reach);
        if (share > 0.0) vColor *= smoothstep(${CARD_FROM_PX.toFixed(1)}, ${CARD_FULL_PX.toFixed(1)}, vShape.w);
        vec4 middle = projectionMatrix * vec4(uToView * ray * 10.0, 1.0);
        vAt = position.xy * reach;
        vPortrait = portrait;
        vec3 north = uToView * vec3(${[NORTH.x, NORTH.y, NORTH.z].map((value) => value.toFixed(6)).join(', ')}), away = uToView * ray;
        vec3 side = normalize(cross(away, vec3(0.0, 1.0, 0.0)));
        vNorth = normalize(vec2(dot(north, side), dot(north, cross(side, away))) + vec2(0.0, 1e-5));
        gl_Position = middle.w <= 0.0 || max(vColor.r, vColor.b) < 0.0012 ? vec4(2.0, 2.0, 2.0, 1.0) : middle + vec4(vAt / uScreen * 2.0 * middle.w, 0.0, 0.0);
      }`,
    fragmentShader: `varying vec2 vAt, vNorth, vPortrait;
      uniform sampler2D uPortraits;
      ${FRAGMENT}
      void main() {
        vec3 light = lightAt(vAt);
        vec2 p = vec2(dot(vAt, vec2(vNorth.y, -vNorth.x)), dot(vAt, vNorth)) / (vShape.w * ${WIDEST.toFixed(2)}); // north up, east left
        vec2 grid = vec2(${ACROSS.toFixed(1)}, ${DOWN.toFixed(1)}), at = clamp(p * vec2(0.5, -0.5) + 0.5, 0.004, 0.996);
        vec3 seen = texture2D(uPortraits, (vec2(mod(vPortrait.x, grid.x), floor(vPortrait.x / grid.x)) + at) / grid).rgb;
        light = mix(light, seen * seen * vPlain * ${PORTRAIT_LIGHT.toFixed(2)}, vPortrait.y * smoothstep(2.5, 5.5, vShape.w));
        gl_FragColor = vec4(light, 1.0);
      }`,
  });
  let pictures = null;
  const near = new THREE.Mesh(quad, cardMaterial);
  near.frustumCulled = false;

  // The deep: too far to tell one from another, in a block that repeats and moves with the ship.
  const deepMaterial = new THREE.ShaderMaterial({
    ...blending, uniforms: { ...uniforms, uExposure: { value: 1 }, uEye: { value: new THREE.Vector3() } },
    vertexShader: `
      attribute vec4 look;
      uniform vec3 uEye; // in blocks
      uniform mat3 uToView;
      uniform float focal, uExposure;
      varying vec3 vColor;
      ${VEIL}
      void main() {
        vec3 place = (fract(position - uEye + 0.5) - 0.5) * ${DEEP_BLOCK_MPC.toFixed(1)};
        float mpc = length(place);
        vec3 ray = place / mpc;
        float shown = smoothstep(500.0, 1400.0, mpc) * smoothstep(${(DEEP_BLOCK_MPC / 2).toFixed(1)}, ${(DEEP_BLOCK_MPC * 0.3).toFixed(1)}, mpc);
        vColor = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.68, 0.42), look.y / 255.0) * shown * uExposure * 0.075 * pow(look.x / 255.0, 3.0) * 1500.0 / (mpc + 700.0);
        vColor *= veil(ray, mpc);
        gl_Position = max(vColor.r, vColor.b) < 0.0012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(uToView * ray * 10.0, 1.0);
        gl_PointSize = 5.0;
      }`,
    fragmentShader: `varying vec3 vColor;
      void main() { vec2 p = (gl_PointCoord - 0.5) * 5.0; float d = dot(p, p); if (d > 6.2) discard; gl_FragColor = vec4(vColor * exp(-1.3 * d), 1.0); }`,
  });
  const deep = new THREE.Points(new THREE.BufferGeometry(), deepMaterial);
  deep.frustumCulled = false;
  group.add(deep, mist, points, near);

  return {
    object: group,
    /** @param count galaxies in the deep */
    setDeep(count) {
      const places = new Float32Array(count * 3);
      const look = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 3; k++) places[i * 3 + k] = luck(i, 40 + k);
        look[i * 4] = Math.round(255 * (1 - 0.75 * luck(i, 43) ** 0.5));
        look[i * 4 + 1] = Math.round(255 * luck(i, 44));
      }
      deep.geometry.dispose();
      deep.geometry = new THREE.BufferGeometry();
      deep.geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
      deep.geometry.setAttribute('look', new THREE.BufferAttribute(look, 4));
    },
    /** The small pictures of the famous ones (portraits.js), once they are there. */
    setPortraits(texture) {
      pictures = texture;
      cardMaterial.uniforms.uPortraits.value = texture;
    },
    /** Shows a list from census.js. */
    setList(next) {
      list = next;
      points.geometry.dispose();
      points.geometry = new THREE.BufferGeometry();
      points.geometry.setAttribute('position', new THREE.BufferAttribute(next.position.subarray(0, next.count * 3), 3));
      points.geometry.setAttribute('axis', new THREE.BufferAttribute(next.axis.subarray(0, next.count * 4), 4));
      points.geometry.setAttribute('look', new THREE.BufferAttribute(next.look.subarray(0, next.count * 4), 4));
      mist.geometry = points.geometry;
    },
    /**
     * @param eye in megaparsecs, @param exposure how bright, @param limit the faintest magnitude to show
     * @param calm 1, or less when galaxies pass too fast to see
     * @param named `{ place: [x, y, z] from the eye, axis, look, share }` of galaxies with full pictures of their own
     */
    update({ eye, exposure, limit, calm, named }) {
      const { width, height, pixelRatio } = view.size;
      const q = view.camera.orientation;
      uniforms.uToView.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(-q.x, -q.y, -q.z, q.w)));
      uniforms.focal.value = view.focalPx();
      cardMaterial.uniforms.uScreen.value.set(width * pixelRatio, height * pixelRatio);
      uniforms.uLimit.value = limit;
      pointMaterial.uniforms.uExposure.value = exposure * calm;
      cardMaterial.uniforms.uExposure.value = exposure;
      deepMaterial.uniforms.uExposure.value = exposure;
      mistMaterial.uniforms.uExposure.value = exposure * calm;
      deepMaterial.uniforms.uEye.value.set(...eye.map((value) => (value / DEEP_BLOCK_MPC) % 1));

      points.visible = Boolean(list) && calm > 0;
      mist.visible = points.visible && exposure > 1;
      let count = 0;
      const put = ({ place, axis, look, share, portrait = NO_PORTRAIT }) => {
        if (count === MOST_CARDS) return;
        cards.place.array.set(place, count * 3);
        cards.axis.array.set(axis, count * 4);
        cards.look.array.set(look, count * 4);
        cards.share.array[count] = share;
        cards.portrait.array.set(pictures ? portrait : NO_PORTRAIT, count * 2);
        count += 1;
      };
      for (const one of named) put({ ...one, share: -one.share }); // below zero: a card at any size
      if (points.visible) {
        const away = eye.map((value, k) => value - list.origin[k]);
        pointMaterial.uniforms.uAway.value.set(...away);
        const ahead = rotate(q, FORWARD);
        const inView = Math.cos(Math.min(3, Math.atan(Math.hypot(width, height) * pixelRatio / 2 / uniforms.focal.value) + 0.2));
        for (let n = 0; n < list.close.length; n++) {
          const i = list.close[n];
          const place = [0, 1, 2].map((k) => list.position[i * 3 + k] - away[k]);
          const mpc = Math.hypot(...place);
          if (list.radius[n] * uniforms.focal.value < CARD_FROM_PX * mpc) continue;
          if (place[0] * ahead.x + place[1] * ahead.y + place[2] * ahead.z < inView * mpc) continue;
          put({ place, axis: list.axis.subarray(i * 4, i * 4 + 4), look: list.look.subarray(i * 4, i * 4 + 4), share: calm });
        }
      }
      for (const attribute of Object.values(cards)) attribute.needsUpdate = true;
      quad.instanceCount = count;
      near.visible = count > 0;
      deep.visible = Boolean(deep.geometry.attributes.position) && exposure > 0.05;
    },
    dispose() {
      for (const item of [points.geometry, deep.geometry, quad, pointMaterial, mistMaterial, cardMaterial, deepMaterial]) item.dispose();
      pictures?.dispose();
    },
  };
}

/** Bytes for `look` in the lists above. */
export const magnitudeByte = (magnitude) => Math.max(0, Math.min(255, Math.round((-13 - magnitude) * 20)));
