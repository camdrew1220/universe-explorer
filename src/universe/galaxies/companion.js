// A small round galaxy beside a large one, drawn by the large one's scene. It is a glow of old stars,
// whose light along every line of sight has an exact sum (Plummer's law), so it is sharp from
// anywhere, even from inside, and costs next to nothing.

import * as THREE from 'three';

const number = (value) => Number(value).toFixed(5);
const vec3 = (values) => `vec3(${values.map(number).join(', ')})`;

/**
 * @param uniforms of the island's walk: `uEye` and `uTurn` are shared
 * @param at its center, in the recipe's units, @param axes three unit vectors in the recipe's axes
 * @param reach the radius beyond which nothing shows
 * @param parts `[{ size, squash: [x, y, z], color, light }]`, as `balls` in island.js
 * @param soot `[{ at: [x, y, z], size, depth }]`, small clouds of dust near its middle, optional
 */
export function createCompanion({ uniforms, exposure }, { at, axes, reach, parts, soot = [] }) {
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
    uniforms: { uEye: uniforms.uEye, uTurn: uniforms.uTurn, uNoise: uniforms.uNoise, uSpread: uniforms.uSpread, uPart: { value: new THREE.Vector4() }, uShown: { value: 0 } },
    vertexShader: `
      in vec3 position;
      uniform vec4 uPart; // middle and half size, -1 to 1
      out vec2 vAt;
      void main() { vAt = uPart.xy + (position.xy * 2.0 - 1.0) * uPart.zw; gl_Position = vec4(vAt, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      precision highp sampler3D;
      in vec2 vAt;
      out vec4 outColor;
      uniform sampler3D uNoise;
      uniform vec3 uEye;
      uniform mat3 uTurn;
      uniform vec2 uSpread;
      uniform float uShown;
      const mat3 OWN = mat3(${[0, 1, 2].map((k) => axes.map((axis) => number(axis[k])).join(', ')).join(', ')});
      float glow(vec3 o, vec3 d, float size) {
        float speed = length(d), middle = -dot(o, d) / (speed * speed);
        vec3 nearest = o + d * middle;
        float near2 = dot(nearest, nearest) + size * size, u = -middle * speed, w = near2 + u * u;
        float all = 4.0 / (3.0 * near2 * near2), before = u * (2.0 * w + near2) / (3.0 * near2 * near2 * w * sqrt(w));
        return pow(size, 4.0) * (all * 0.5 - before) / speed;
      }
      void main() {
        vec3 ray = OWN * normalize(uTurn * vec3(vAt * uSpread, -1.0)), eye = OWN * (uEye - ${vec3(at)});
        vec3 c = vec3(0.0);
        ${parts.map(({ size, squash = [1, 1, 1], color = [1, 0.76, 0.5], light }) => `c += ${vec3(color.map((x) => x * light))} * glow(eye * ${vec3(squash)}, ray * ${vec3(squash)}, ${number(size)});`).join('\n        ')}
        float dark = 0.0;
        ${soot.map(({ at: spot, size, depth }) => `{
          vec3 way = ${vec3(spot)} - eye, p = eye + ray * max(dot(way, ray), 0.0);
          vec4 n = textureLod(uNoise, p * ${number(0.12 / size)} + 0.3, 1.0), f = textureLod(uNoise, p.zxy * ${number(0.4 / size)}, 1.0);
          vec3 off = (p - ${vec3(spot)}) / ${number(size)} + (n.rgb - 0.5) * 1.2;
          dark += ${number(depth)} * exp(-dot(off, off)) * smoothstep(0.35, 0.65, n.b * 0.5 + f.b * 0.5);
        }`).join('\n        ')}
        c *= exp(-dark * vec3(0.45, 0.70, 1.0));
        float miss = length(eye - ray * min(dot(eye, ray), 0.0)) / ${number(reach)};
        c *= uShown * smoothstep(1.0, 0.55, miss);
        outColor = vec4(c / (1.0 + max(c.r, max(c.g, c.b)) * 0.45), 1.0);
      }`,
  });
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const object = new THREE.Mesh(quad, material);
  object.frustumCulled = false;
  const middle = new THREE.Vector3(...at);
  const away = new THREE.Vector3();
  const back = new THREE.Matrix3();
  return {
    object,
    /** @param share how much of it to show */
    update(share) {
      const eye = uniforms.uEye.value;
      const spread = uniforms.uSpread.value;
      // In front of the large galaxy or behind it, whose dust then dims it.
      object.renderOrder = eye.distanceTo(middle) < eye.length() ? 102 : 99;
      away.copy(middle).sub(eye).applyMatrix3(back.copy(uniforms.uTurn.value).transpose());
      const part = material.uniforms.uPart.value;
      const depth = -away.z;
      if (away.length() < reach * 1.6) part.set(0, 0, 1, 1);
      else if (depth > 0) {
        const wide = reach / Math.sqrt(Math.max(away.lengthSq() - reach * reach, 1e-9)) * (away.length() / depth) ** 2;
        part.set(away.x / depth / spread.x, away.y / depth / spread.y, wide / spread.x, wide / spread.y);
      }
      object.visible = share > 0 && (depth > 0 || away.length() < reach * 1.6);
      material.uniforms.uShown.value = share * (exposure ?? uniforms.uExposure.value);
    },
    dispose() { quad.dispose(); material.dispose(); },
  };
}

/** Its brightest single stars, old and red, as dots of the large galaxy's recipe. */
export function addGiants(bag, { at, axes, size, squash = [1, 1, 1], count, seed, light = 0.3 }) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  for (let i = 0; i < count; i++) {
    const r = size / Math.sqrt((0.01 + 0.95 * random()) ** (-2 / 3) - 1);
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    const own = [flat * Math.cos(angle), flat * Math.sin(angle), z].map((value, k) => (value * r) / squash[k]);
    const place = at.map((value, k) => value + own[0] * axes[0][k] + own[1] * axes[1][k] + own[2] * axes[2][k]);
    bag.add(place, [1, 0.62 + 0.2 * random(), 0.36 + 0.2 * random()], 0.004, light * (0.2 + random() ** 4));
  }
}
