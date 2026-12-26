// How much light I have: a thin gold ring around the ship. It fills clockwise from the top, dims
// while light is spent, blooms when there is no more room, and fades away when nothing changes.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { capacityOf } from '../rules/growth.js';
import { clamp, smooth, toward } from '../rules/math.js';

const REACH = 1.5; // half the size of its square, in radii

export function createRing() {
  const uniforms = { uFill: { value: 0 }, uShow: { value: 0 }, uGain: { value: 0 }, uFull: { value: 0 }, uThick: { value: T.halo.thick } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * REACH, 2 * REACH), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uFill, uShow, uGain, uFull, uThick; varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float soft = fwidth(r) * 1.2;
        float half_ = max(uThick, soft);
        float off = abs(r - 1.0);
        float turn = fract(atan(vAt.x, vAt.y) / 6.2831853 + 1.0);
        float edge = fwidth(r) / 6.28 + 0.0015;
        float filled = uFill > 0.999 ? 1.0 : smoothstep(uFill + edge, uFill - edge, turn) * step(0.0005, uFill);
        float line = 1.0 - smoothstep(half_ - soft, half_ + soft, off);
        // A dark edge keeps it readable in front of ice and bright worlds.
        float under = 1.0 - smoothstep(half_, half_ * 3.2, off);
        // The head of the arc glows while light comes in.
        float a = uFill * 6.2831853;
        float head = exp(-pow(distance(vAt, vec2(sin(a), cos(a))) / 0.055, 2.0)) * uGain;
        float halo = exp(-off * 16.0) * (0.1 * filled + 0.9 * uFull) * smoothstep(${REACH.toFixed(1)}, 1.2, r);
        vec3 gold = vec3(1.0, 0.62, 0.2);
        vec3 light = gold * (line * mix(0.1, 1.15 + 0.7 * uGain + 1.8 * uFull, filled) + halo) + vec3(1.0, 0.8, 0.45) * head * 2.5;
        float cover = max(under * 0.42, line * filled * 0.9);
        // Laid over the picture, and glowing on top of it.
        gl_FragColor = vec4(light * uShow, cover * uShow);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  mesh.visible = false;

  let last = null; // light when last drawn
  let step = null; // tenths, so a slow loss shows for a moment now and then
  let still = Infinity; // seconds since it last changed
  let rate = 0;
  let show = 0;
  let fill = 0;
  let full = 0;
  return {
    mesh,
    get shown() { return show; },
    update({ state, dt, camera, shipView, events }) {
      const share = clamp(state.light / capacityOf(state));
      if (last === null || dt <= 0) { last ??= state.light; if (step === null) fill = share; }
      if (dt > 0) rate += ((state.light - last) / dt - rate) * toward(dt, 9);
      const tenth = Math.floor(share * 10);
      if (Math.abs(rate) > T.halo.quick || tenth !== step || events.some(({ type }) => type === 'rest' || type === 'full' || type === 'mote')) still = 0;
      else still += dt;
      last = state.light;
      step = tenth;
      if (events.some(({ type }) => type === 'full')) full = 1;
      full = Math.max(0, full - dt / T.halo.bloom);

      const can = state.phase === 'fly' && !state.echo && !state.growing;
      const low = share < T.light.low ? 0.7 + 0.2 * Math.sin(state.time * 3) : 0; // it stays while light is low
      const wanted = can ? Math.max(still < T.halo.stays ? 1 : 0, low) : 0;
      show += (wanted - show) * toward(dt, wanted > show ? 7 : 1.6);
      fill += (share - fill) * toward(dt, 8);
      mesh.visible = show > 0.01;
      if (!mesh.visible) return;
      mesh.position.copy(shipView.root.position);
      mesh.quaternion.copy(camera.quaternion);
      const burst = 1 - full;
      mesh.scale.setScalar(T.halo.radius * shipView.shown.size * (1 + 0.1 * Math.sin(Math.PI * burst) * full));
      uniforms.uFill.value = share > 0.995 ? 1 : fill;
      uniforms.uGain.value = smooth(T.halo.quick * 0.6, T.halo.quick * 3, rate) * (share < 0.995 ? 1 : 0);
      uniforms.uFull.value = full * full;
      // Spending dims it.
      uniforms.uShow.value = show * (1 - 0.35 * smooth(T.halo.quick * 0.6, 8, -rate));
    },
  };
}
