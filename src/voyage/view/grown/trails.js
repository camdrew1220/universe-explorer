// Ribbons of light that hang in the air behind something that moves, such as the tips of my roots.

import * as THREE from 'three';

/** @param count ribbons @param points how many places each remembers @param every seconds between two of them
 * @param reach meters after which one is gone, however fast it was drawn */
export function createTrails({ count, points = 16, every = 0.017, rgb = [1, 0.62, 0.24], late = [0.85, 0.2, 0.16], wide = 0.05, reach = Infinity }) {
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
  const uniforms = { uColor: { value: new THREE.Color(...rgb) }, uLate: { value: new THREE.Color(...late) }, uWide: { value: wide } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 way, more; uniform float uWide; varying vec3 vMore;
      void main() {
        vMore = more;
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vec3 along = mat3(modelViewMatrix) * way;
        vec2 across = length(along.xy) > 1e-5 ? normalize(vec2(-along.y, along.x)) : vec2(1.0, 0.0);
        at.xy += across * more.x * max(uWide * (1.0 + 1.6 * more.y), -at.z * 0.0011);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uLate; varying vec3 vMore;
      void main() {
        float k = 1.0 - vMore.x * vMore.x;
        float old = vMore.y;
        gl_FragColor = vec4(mix(uColor, uLate, old) * k * k * (1.0 - old) * (1.0 - old) * vMore.z, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const past = Array.from({ length: count }, () => Array.from({ length: points }, () => ({ p: new THREE.Vector3(), light: 0 })));
  let since = 0;
  let fresh = true;
  const heading = new THREE.Vector3();
  return {
    mesh, uniforms,
    /** Forget everything, after a jump. */
    cut() { fresh = true; },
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
            more.setXYZ(k, s * 2 - 1, Math.min(1, Math.max(i / (points - 1), far / (reach * size))), one.light);
          }
        }
      });
      fresh = false;
      mesh.visible = any;
      if (any) place.needsUpdate = way.needsUpdate = more.needsUpdate = true;
    },
  };
}
