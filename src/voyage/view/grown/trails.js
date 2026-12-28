// Ribbons of light that hang in the air behind something that moves, such as the tips of my roots.

import * as THREE from 'three';

/** @param count ribbons @param points how many places each remembers @param every seconds between two of them
 * @param reach meters after which one is gone, however fast it was drawn @param colors one for each ribbon, instead of `rgb` */
export function createTrails({ count, points = 16, every = 0.017, rgb = [1, 0.62, 0.24], late = [0.85, 0.2, 0.16], wide = 0.05, reach = Infinity, colors = null }) {
  const vertices = count * points * 2;
  const place = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const way = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const more = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage); // side, age, light
  const index = [];
  for (let n = 0; n < count; n++) {
    for (let i = 0; i < points; i++) {
      const a = (n * points + i) * 2;
      if (i < points - 1) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', place);
  geometry.setAttribute('way', way);
  geometry.setAttribute('more', more);
  geometry.setIndex(index);
  if (colors) geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors.flatMap((one) => Array.from({ length: points * 2 }, () => one).flat()), 3));
  const uniforms = { uColor: { value: new THREE.Color(...rgb) }, uLate: { value: new THREE.Color(...late) }, uWide: { value: wide } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms, defines: colors ? { TINTED: 1 } : {},
    vertexShader: `
      attribute vec3 way, more; uniform float uWide; varying vec3 vMore;
      #ifdef TINTED
        attribute vec3 tint; varying vec3 vTint;
      #endif
      void main() {
        vMore = more;
        #ifdef TINTED
          vTint = tint;
        #endif
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vec3 along = mat3(modelViewMatrix) * way;
        vec2 across = length(along.xy) > 1e-5 ? normalize(vec2(-along.y, along.x)) : vec2(1.0, 0.0);
        // Never finer than a pixel or so; what is added in width is taken from its light.
        float wide = uWide * (1.0 + 1.6 * more.y), least = -at.z * 0.0016;
        vMore.z *= clamp(wide / least, 0.25, 1.0) * smoothstep(0.16, 0.05, wide / max(0.01, -at.z)); // right before the eye it would be a broad gray sheet
        at.xy += across * more.x * max(wide, least);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uLate; varying vec3 vMore;
      #ifdef TINTED
        varying vec3 vTint;
        #define COLORED mix(vTint, vTint * vTint, old)
      #else
        #define COLORED mix(uColor, uLate, old)
      #endif
      void main() {
        float k = max(0.0, 1.0 - vMore.x * vMore.x); // out of range on the edge of a sliver
        float old = vMore.y;
        gl_FragColor = vec4(COLORED * k * k * (1.0 - old) * (1.0 - old) * vMore.z, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const past = Array.from({ length: count }, () => Array.from({ length: points }, () => ({ p: new THREE.Vector3(), light: 0 })));
  let since = 0;
  let fresh = true;
  const heading = new THREE.Vector3();
  /** Hand one ribbon to the graphics card. Is any of it alight? */
  function write(n, within) {
    const list = past[n];
    let any = false;
    let far = 0;
    for (let i = 0; i < points; i++) {
      const one = list[i];
      if (i) far += one.p.distanceTo(list[i - 1].p);
      if (one.light > 0.004) any = true;
      heading.subVectors(list[Math.max(0, i - 1)].p, list[Math.min(points - 1, i + 1)].p);
      for (const s of [0, 1]) {
        const k = (n * points + i) * 2 + s;
        place.setXYZ(k, one.p.x, one.p.y, one.p.z);
        way.setXYZ(k, heading.x, heading.y, heading.z);
        more.setXYZ(k, s * 2 - 1, Math.min(1, Math.max(i / (points - 1), far / within)), one.light);
      }
    }
    return any;
  }
  return {
    mesh, uniforms,
    /** Forget everything, after a jump. */
    cut() { fresh = true; },
    /** Lay one ribbon by hand: `at(i)` gives `{ p, light }` for each of its points, newest first. Then call `done`. */
    lay(n, at) {
      for (let i = 0; i < points; i++) { const { p, light } = at(i); past[n][i].p.copy(p); past[n][i].light = light; }
      write(n, Infinity);
    },
    done() { mesh.visible = true; place.needsUpdate = way.needsUpdate = more.needsUpdate = true; },
    /** @param now list of `{ p, light }`: where each one is and how brightly it shines */
    update(now, dt, size = 1) {
      since += dt;
      const step = since >= every;
      if (step) since = Math.min(since - every, every);
      let any = false;
      past.forEach((list, n) => {
        const { p, light } = now[n];
        if (fresh || p.distanceToSquared(list[0].p) > 1600) for (const one of list) { one.p.copy(p); one.light = 0; }
        else if (step) { const last = list.pop(); list.unshift(last); }
        list[0].p.copy(p);
        list[0].light = light;
        if (write(n, reach * size)) any = true;
      });
      fresh = false;
      mesh.visible = any;
      if (any) place.needsUpdate = way.needsUpdate = more.needsUpdate = true;
    },
  };
}
