// Real stars seen as suns. Until a star is about a pixel wide it is a point in the star
// field (src/sky/stars.js), which fades out exactly as this fades in. Our own Sun is in src/worlds/.
//
// Sizes, colors and brightness are true, and next to each other too: a hot star's surface
// outshines a cool one's. Their faces are filled in (sun-looks.js). Real sunlight would drown
// every detail, so a star dims as it grows on screen, like the view through a solar telescope.

import * as THREE from 'three';
import { displacementKm, directionFromRaDec } from '../../core/frames.js';
import { lightFrom } from '../../core/starlight.js';
import { normalize } from '../../core/vec3.js';
import { getQuality } from '../../engine/quality.js';
import { SUN_DISK_PX } from '../../sky/handover.js';
import { blackbodyColor } from '../../sky/star-catalog.js';
import { NOISE, SMOOTH_NOISE } from '../../worlds/glsl.js';
import { PLAIN_SUN, SUN_LOOKS } from './sun-looks.js';

/** How far a star has turned from a point into a disk, 0 to 1. The star field does the same sum. */
const diskShare = (radiusPx) => THREE.MathUtils.smoothstep(radiusPx, SUN_DISK_PX.start, SUN_DISK_PX.end);
// Up close, colors are stronger than the eye would see, or every star like the Sun would be plain
// white. Hot ones are held back too, so that their edges darken to blue instead of being cut out of paper. [kelvin, strength of color, brightness, how golden]
const TONES = [[2500, 1.8, 0.72, 0], [3800, 1.8, 0.75, 0.2], [5300, 2.8, 0.85, 1], [5800, 3.4, 0.92, 1], [6100, 2.6, 1.0, 0.8], [9000, 1.45, 1.38, 0], [25000, 1.15, 1.55, 0]];
function toneAt(kelvin) {
  const next = Math.max(1, TONES.findIndex(([k]) => k >= kelvin));
  const [low, high] = [TONES[next - 1], TONES[next]];
  const t = THREE.MathUtils.clamp((kelvin - low[0]) / (high[0] - low[0]), 0, 1);
  const [deepen, gain, gold] = [1, 2, 3].map((i) => THREE.MathUtils.lerp(low[i], high[i], t));
  return { powers: [deepen, deepen * (1 - 0.45 * gold), deepen * (1 + 0.55 * gold)], gain };
}

const COMMON = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPlace; // the star's own axes, in its radii
  uniform vec3 uEye;
  uniform float uTime, uNear, uShare;
  uniform float uSeed;
  ${NOISE}
  ${SMOOTH_NOISE}
  vec3 stir(vec3 p) { return noised(p).yzx * 0.4; }`;

const SURFACE_VERTEX = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vPlace;
  void main() {
    vPlace = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const SURFACE = `${COMMON}
  uniform vec3 uCool, uColor, uHot, uGlare;
  uniform float uBlaze, uCore, uGain, uCells, uChurn, uSpots, uPoles, uFlares;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = normalize(vPlace);
    vec3 V = normalize(uEye - vPlace);
    float mu = max(dot(p, V), 0.0);
    float limb = 0.36 + 0.84 * mu - 0.20 * mu * mu;
    // Blinding from afar. By equal ratios on the way in, or it would all go in the last moment.
    vec3 far = uGlare * pow(vec3(limb), vec3(0.85, 1.0, 1.2)) * pow(uBlaze, 1.0 - uNear) + uCore * (1.0 - uNear) * limb;
    if (uNear <= 0.0) { gl_FragColor = vec4(far, uShare); return; }

    float footprint = length(fwidth(vPlace));
    float t = uTime;
    vec3 q = p + uSeed;
    // Cells of rising gas: bright in the middle, with darker, cooler seams. Then smaller ones inside.
    vec3 warp = stir(q * uCells * 0.6 + t * 0.006) * 0.55 / uCells;
    float broad = fbm((q + warp) * uCells * 0.30 + vec3(0.0, t * 0.003, 0.0), 3);
    float wide = 1.0 - abs(fbm((q + warp) * uCells * 0.75 - vec3(t * 0.004), 3)) * 3.4;
    float heat = 0.55 * broad + 0.24 * (0.4 - wide);
    float f = uCells * 2.4;
    if (footprint * f < 1.0) heat += (0.22 - 0.5 * abs(fbm((q + warp * 0.6) * f + vec3(t * 0.012, 0.0, 0.0), OCTAVES - 2)) * 2.2) * smoothstep(1.0, 0.3, footprint * f);
    f *= 6.0;
    if (footprint * f < 1.0) heat += 0.16 * smoothNoise(q * f + vec3(0.0, t * 0.05, 0.0)) * smoothstep(1.0, 0.3, footprint * f);
    heat *= uChurn;
    // Dark spots in groups, with bright patches around them.
    if (uSpots > 0.0) {
      float group = smoothstep(0.32 - 0.42 * uSpots, 0.55, fbm(q * 2.1 + 5.0, 3) + 0.16);
      if (group > 0.0) {
        float n = fbm((q + warp) * 7.0 + 9.0, OCTAVES - 1) + 0.24 * group;
        heat += group * (0.50 * smoothstep(-0.05, 0.16, n) - 0.95 * smoothstep(0.15, 0.27, n) - 0.55 * smoothstep(0.30, 0.42, n));
      }
    }
    heat += uPoles * (p.y * p.y - 0.55) * 4.0;
    float level = 1.0 + heat * 0.75;
    vec3 tone = heat < 0.0 ? mix(uColor, uCool, min(-heat * 1.1, 1.0)) : mix(uColor, uHot, min(heat * 0.9, 1.0));
    vec3 near = pow(tone, vec3(1.0 + 0.5 * (1.0 - mu))) * max(level * level, 0.10) * (0.16 + 0.84 * pow(mu, 0.75)) * uGain;
    near += uColor * uColor * pow(1.0 - mu, 4.0) * 0.4 * uFlares;
    gl_FragColor = vec4(mix(far, near, uNear), uShare);
  }`;

const GLOW_VERTEX = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform mat3 uPlane; // turns the plane toward the camera, inside the star's own axes
  varying vec3 vPlace;
  void main() {
    vPlace = uPlane * position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPlace, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const GLOW = `${COMMON}
  uniform vec3 uColor, uHot;
  uniform float uCorona, uFlares, uLumpy, uReach;
  void main() {
    #include <logdepthbuf_fragment>
    vec3 D = normalize(vPlace - uEye);
    vec3 closest = uEye - D * dot(uEye, D);
    float r = length(closest);
    if (r < 0.985 || r > uReach) discard;
    vec3 n = closest / r;
    vec3 s = n + uSeed;
    float x = max(r, 1.0);
    vec3 lean = s + sin(n.yzx * 5.0 + n.zxy * 3.0 + uSeed) * 0.02 * (r - 1.0);
    float wide = fbm(s * 2.2 + 4.0, 3);
    float fine = fbm(lean * mix(11.0, 4.0, uLumpy) + vec3(0.0, uTime * 0.004, (r - 1.0) * uLumpy), 4);
    float hair = uLumpy > 0.5 ? 0.0 : fbm(lean * 46.0 + vec3(0.0, uTime * 0.01, 0.0), 2);
    float streamer = max(0.0, 0.5 + 0.9 * wide + 1.2 * fine + 0.6 * hair);
    float inner = 1.7 * pow(x, -11.0) + 0.62 * pow(x, -5.0);
    float glow = inner * (0.65 + 0.5 * streamer) + 0.11 * pow(x, -2.4) * streamer * 1.6;
    // Swollen stars have no sharp edge: gas billows up and drifts away in plumes.
    if (uLumpy > 0.0) {
      float swell = 0.10 + 0.42 * max(0.0, fbm(s * 1.7 + 31.0, 3) + 0.16);
      float billow = fbm(n * (2.6 + 1.6 * log(x)) + uSeed + stir(closest * 1.4) * 0.35 + n * log(x) * 1.2, 4);
      glow += uLumpy * (0.9 * exp(-(x - 1.0) / (swell * 0.45)) * (0.9 + 1.3 * billow) + 0.42 * exp(-(x - 1.0) / (0.25 + 1.5 * swell)) * max(0.0, 0.40 + 1.3 * billow + wide));
    }
    float flame = 0.0;
    if (uFlares > 0.0 && r >= 1.0 && r < 1.16) {
      float site = smoothstep(0.02, 0.32, fbm(s * 4.0 + 21.0, 3));
      float tall = 1.0 + 0.10 * site * min(uFlares, 1.6);
      if (r < tall) {
        vec3 lift = s * 15.0 + stir(s * 8.0 + (r - 1.0) * 12.0) * 0.9;
        flame = site * smoothstep(tall, 1.0, r) * smoothstep(0.1, 1.0, 1.0 - abs(fbm(lift + vec3(0.0, uTime * 0.02, (r - 1.0) * 9.0), 4)) * 7.0);
      }
    }
    float rim = exp(-(x - 1.0) * 170.0) * 0.8;
    vec3 near = mix(uColor * uColor, uColor, smoothstep(1.0, 2.0, r)) * glow * 0.26 * uCorona + uColor * uColor * (flame * 2.4 + rim) * uFlares;
    vec3 far = uHot * glow * 0.09 * uCorona;
    float fade = smoothstep(uReach, uReach * 0.4, r) * smoothstep(0.985, 1.0, r);
    gl_FragColor = vec4(mix(far, near, uNear) * fade * uShare, 0.0);
  }`;

export function createSuns({ view, atlas, settings, events, sunlight }) {
  const { scene } = view.getLayer('space');
  const geometry = new THREE.SphereGeometry(1, 96, 48);
  let time = 0;

  function build(body, index) {
    const look = { ...PLAIN_SUN, ...SUN_LOOKS[body.id] };
    const { kelvin } = body.star;
    const { powers, gain } = toneAt(kelvin);
    const tone = (share) => new THREE.Vector3(...blackbodyColor(kelvin * share).map((channel, i) => channel ** powers[i]));
    const uniforms = {
      uEye: { value: new THREE.Vector3(5, 0, 0) }, uTime: { value: 0 }, uNear: { value: 0 }, uShare: { value: 0 }, uBlaze: { value: 400 },
      uSeed: { value: index * 13.7 + 1.3 }, uCool: { value: tone(0.62) }, uColor: { value: tone(1) }, uHot: { value: tone(1.35) },
      uGlare: { value: look.glare ? new THREE.Vector3(...blackbodyColor(kelvin).map((channel) => channel ** look.glare)) : tone(1) }, // from afar
      uCore: { value: look.glare ? 3 : 0 }, // keeps the middle white-hot inside a strongly colored glare
      uGain: { value: gain }, uCells: { value: look.cells }, uChurn: { value: look.churn }, uSpots: { value: look.spots }, uPoles: { value: look.poles ?? 0 },
      uCorona: { value: look.corona }, uFlares: { value: look.flares }, uLumpy: { value: look.lumpy ?? 0 }, uReach: { value: look.reach },
      uPlane: { value: new THREE.Matrix3() },
    };
    const defines = { OCTAVES: getQuality(settings).noiseOctaves };
    const surface = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE, uniforms, defines, transparent: true, // only while the point of light turns into a disk
    }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(look.reach * 2, look.reach * 2), new THREE.ShaderMaterial({
      vertexShader: GLOW_VERTEX, fragmentShader: GLOW, uniforms, defines, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    glow.frustumCulled = false;
    glow.renderOrder = 5;
    const root = new THREE.Group().add(surface, glow);
    root.name = body.id;
    root.visible = false;
    const { flat = 1, axis } = look;
    if (axis) root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().copy(directionFromRaDec(axis.ra, axis.dec)));
    root.scale.set(1, flat, 1).multiplyScalar(body.radiusKm);
    scene.add(root);
    return { body, root, uniforms, materials: [surface.material, glow.material], glow: glow.geometry, squash: new THREE.Vector3(1, 1 / flat, 1) };
  }
  const stars = atlas.stars.filter(({ galactic }) => galactic);
  let suns = stars.map(build);
  events.on('settings:changed', ({ key }) => {
    if (key !== 'quality') return;
    for (const { root, materials, glow } of suns) {
      root.removeFromParent();
      for (const item of [...materials, glow]) item.dispose();
    }
    suns = stars.map(build);
  });

  const back = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  return {
    hide() { for (const { root } of suns) root.visible = false; },
    update({ dt }) {
      time += dt;
      for (const { body, root, uniforms, squash } of suns) {
        const { distanceKm } = view.project(body.position, body.radiusKm);
        const share = diskShare((body.radiusKm / distanceKm) * view.focalPx());
        root.visible = share > 0;
        if (!root.visible) continue;
        view.place(root, body.position);
        const radii = distanceKm / body.radiusKm;
        uniforms.uShare.value = share;
        uniforms.uTime.value = time;
        uniforms.uNear.value = 1 - THREE.MathUtils.smoothstep(Math.log(radii), Math.log(12), Math.log(110));
        // How bright its surface is next to the light of the star that sets the exposure.
        const light = lightFrom(body, body.radiusKm) / Math.max(sunlight.source.light, 1e-30);
        uniforms.uBlaze.value = Math.min(400, 1.6 * light);
        const eye = uniforms.uEye.value.copy(displacementKm(body.position, view.cameraPosition())).divideScalar(body.radiusKm);
        eye.applyQuaternion(root.quaternion.clone().invert()).multiply(squash);
        back.copy(normalize(eye));
        side.set(back.z, 0, -back.x);
        if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
        side.normalize();
        up.crossVectors(back, side);
        uniforms.uPlane.value.setFromMatrix4(basis.makeBasis(side, up, back));
      }
    },
  };
}
