// The look of everything grown: bark with relief, moss and glowing sap, and what the years, the
// frost and the loss of light do to it. Lit by the lights of the scene.

import * as THREE from 'three';
import { NOSE, TAIL } from '../shapes.js';
import { farMaterial, NOISE, SHARED } from '../materials.js';
import { BARK } from './bark.js';

/** The uniforms that all wood of one ship shares. */
export function createLook({ wood = [0.36, 0.21, 0.12], sap = [1, 0.45, 0.1], core = null } = {}) {
  return {
    ...(core ? { uCore: { value: new THREE.Color(...core) } } : {}), // the finer finish of Chapter 2's ships: see FINE below
    ...BARK, uTime: SHARED.uTime,
    uWood: { value: new THREE.Color(...wood) },
    uSap: { value: new THREE.Color(...sap) },
    uFill: { value: 1 }, // how high the sap stands, 0 to 1
    uPower: { value: 1 }, // how brightly it shines
    uRun: { value: 0 }, // how far it has run, beyond its own slow pulse. Add to it; time times a speed that changes would leap
    uAge: { value: 1 }, // 0 a smooth young seed, 1 old bark
    uWither: { value: 0 },
    uFrost: { value: 0 }, // creeps from the roots to the nose
    uBroken: { value: 0 }, // share of the hull that has fallen away
    uRim: { value: new THREE.Color(0, 0, 0) },
    uLift: { value: new THREE.Color(0, 0, 0) },
    uLining: { value: new THREE.Color(0.1, 0.07, 0.05) }, // the inside of a hull or a pod
  };
}

// The lamp of my own ship sits inside its hull and must not blind the wood right beside it.
export const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getPointLightInfo( pointLight, geometryPosition, directLight );',
  `getPointLightInfo( pointLight, geometryPosition, directLight );
   directLight.color *= smoothstep( 7.0, 24.0, distance( pointLight.position, geometryPosition ) );`,
);

const f = (x) => x.toFixed(4);
/** Which root of The Small One the lightning burned: the angle of the eleventh in `rootSet`. */
const BURNED_ROOT = 10 * 2.39996 + 0.4;
const HULL_RADIUS = `
  float hullRadius(float z) {
    float t = clamp((z - ${f(NOSE)}) / ${f(TAIL - NOSE)}, 0.0, 1.0);
    return 1.2 * pow(max(sin(3.14159 * pow(t, 0.66)), 0.0), 0.8) * (1.0 - 0.3 * t) + 0.2 * t;
  }`;

/** One root as a curve: JavaScript's twin is `rootAt` in roots.js. */
const ROOT = `${HULL_RADIUS}
  attribute vec4 root; attribute vec4 more; // angle, reach, phase, curl; thickness, born, where a side root starts (or -1), its way
  uniform float uSpread, uLength, uSway, uClock; uniform vec2 uBend;
  uniform vec2 uBurn; // how far one root was burned by lightning, 0 to 1, and the angle by which it is known
  float gBurn = 0.0;
  vec3 rootLine(float t) {
    float angle = mix(root.x, -1.0, gBurn), phase = root.z, curl = root.w * (1.0 - gBurn), lng = uLength * mix(root.y, 0.6, gBurn);
    const float base = ${f(TAIL - 0.35)};
    if (t < 0.0) { // still a strand of the hull
      float z = base + t * 15.0;
      float a = angle + (z - base) * 0.42, r = hullRadius(z) * 0.94;
      return vec3(cos(a) * r, sin(a) * r, z);
    }
    float open = 0.13 + uSpread * (0.95 + 0.25 * sin(phase * 3.0)) * (1.0 - 0.35 * t * uSpread);
    open = mix(open, 1.2, gBurn); // a burned root is stiff: it stands off from the others for good
    float wave = (1.0 - gBurn) * uSway * t * (sin(uClock * 1.7 - t * 3.4 + phase) * 0.55 + sin(uClock * 0.9 - t * 2.0 + phase * 2.3) * 0.45);
    float wave2 = uSway * t * sin(uClock * 1.3 - t * 3.0 + phase * 1.7) * 0.7;
    float r = 0.29 + lng * sin(open) * pow(t, 0.9 + uSpread * 0.2) + curl * t * t * 0.4;
    float a = angle + t * curl * 0.5;
    float gnarl = 0.028 * lng * t;
    float bent = gBurn * lng * 0.075 * (abs(fract(t * 2.6 + 0.2) - 0.5) * 4.0 - 1.0) * smoothstep(0.08, 0.3, t);
    r += bent; a += gBurn * 0.16 * sin(t * 13.0) * smoothstep(0.1, 0.4, t);
    return vec3(cos(a) * r + wave + uBend.x * t * t * lng + gnarl * sin(t * 10.0 + phase * 3.0),
      sin(a) * r + wave2 + uBend.y * t * t * lng + gnarl * cos(t * 8.0 + phase * 5.0),
      base + lng * cos(open) * t * (1.0 - 0.1 * uSpread * t));
  }
  vec3 rootCenter(float s) {
    if (more.z < 0.0) return rootLine(s);
    float a = root.x + root.w * more.z * 0.5 + more.w;
    float lng = uLength * root.y;
    return rootLine(mix(more.z, min(1.0, more.z + 0.34), s))
      + vec3(cos(a), sin(a), 0.0) * lng * 0.2 * pow(s, 1.15) * (0.3 + 0.7 * uSpread) * (0.8 + 0.4 * sin(root.z * 7.0));
  }`;

const PARTS = {
  wood: { head: '', shape: `
    float g = smoothstep(grow.w, grow.w + 0.24, uLevel);
    vec3 grownAt = mix(grow.xyz, position, g * mix(0.72, 1.0, smoothstep(grow.w, grow.w + 1.4, uLevel)));
    vec3 grownNormal = normal, grownAlong = along;
    vShade = shade; vBarkUv = uv;` },
  root: { head: ROOT, shape: `
    bool main_ = more.z < 0.0;
    gBurn = uBurn.x * (1.0 - step(0.02, abs(root.x - uBurn.y))); vBurn = gBurn;
    float s = position.y;
    float g = smoothstep(more.y, more.y + 0.85, uLevel); // it lengthens as it grows
    float t = main_ ? mix(-0.115, max(0.001, g), s) : s * g;
    vec3 middle = rootCenter(t);
    vec3 grownAlong = normalize(rootCenter(t + 0.012) - rootCenter(t - 0.012));
    vec3 ref = vec3(-sin(root.x), cos(root.x), 0.0);
    vec3 sideways = normalize(ref - grownAlong * dot(ref, grownAlong));
    vec3 upward = cross(grownAlong, sideways);
    vec3 grownNormal = sideways * cos(position.x) + upward * sin(position.x);
    float thick = main_
      ? (0.25 * pow(max(1.0 - s, 0.0), 0.85) + 0.012) * smoothstep(-0.13, -0.03, t) * (1.0 + 0.12 * sin(s * 21.0 + root.z * 9.0))
      : 0.4 * (0.25 * pow(abs(1.0 - more.z), 0.85)) * pow(max(1.0 - s, 0.0), 0.8) + 0.006;
    thick *= more.x * (0.74 + 0.1 * uLevel) * smoothstep(0.0, 0.12, g);
    thick = mix(thick, main_ ? 0.34 * pow(max(1.0 - s, 0.0), 0.38) * smoothstep(-0.13, -0.03, t) * (1.0 + 0.2 * sin(s * 34.0)) : 0.0, gBurn); // a charred stump, and no side roots
    vec3 grownAt = middle + grownNormal * thick;
    vShade = vec4(mix(0.55, 1.0, smoothstep(-0.1, 0.12, t)), 0.4 * (1.0 - s), -max(t, 0.0) * 0.9, 0.5);
    vBarkUv = vec2(position.x / 6.2832 * 0.35 + root.z, t * uLength * 0.22 + root.z);
    vTip = main_ ? max(t, 0.0) : mix(more.z, 1.0, s) * 0.9; vRootPhase = root.z;` },
  plate: { head: 'attribute vec4 hinge; uniform float uOpen;', shape: `
    // Each scale of the shield turns on its foot: hinge.xyz is the axis, hinge.w how far it opens.
    float g = smoothstep(grow.w, grow.w + 0.7, uLevel);
    float turn = uOpen * hinge.w + 0.9 * (1.0 - g);
    vec3 k = hinge.xyz;
    float c = cos(turn), sn = sin(turn);
    #define TURNED(v) ((v) * c + cross(k, (v)) * sn + k * dot(k, (v)) * (1.0 - c))
    vec3 grownAt = grow.xyz + TURNED((position - grow.xyz) * g);
    vec3 grownNormal = TURNED(normal), grownAlong = TURNED(along);
    vShade = shade; vBarkUv = uv;` },
};

const FRAGMENT_HEAD = `
  uniform sampler2D uBark, uRelief;
  uniform vec3 uWood, uSap, uRim, uLift, uLining;
  uniform float uTime, uFill, uPower, uRun, uAge, uWither, uFrost, uBroken;
  uniform vec3 uTip; uniform float uSeam;
  #ifdef FINE
    uniform vec3 uCore;
  #endif
  varying vec4 vShade; varying vec2 vBarkUv; varying vec3 vAlongAt, vLocal; varying float vFresh, vTip, vRootPhase, vBurn; uniform float uEmber;
  float gSeam, gIce, gCrack;
  ${NOISE}`;

/** @param part 'wood', 'root' or 'plate' @param look from createLook @param level `{ value }`, how far this part has grown */
export function grownMaterial(part, look, level, { rough = 0.82, side = THREE.FrontSide, extra = {} } = {}) {
  const material = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0, side });
  const uniforms = {
    ...look, uLevel: level, uTip: { value: new THREE.Color(0, 0, 0) }, uSeam: { value: 0 },
    ...(part === 'root' ? { uSpread: { value: 0.4 }, uLength: { value: 8 }, uSway: { value: 0 }, uClock: { value: 0 }, uBend: { value: new THREE.Vector2() }, uBurn: { value: new THREE.Vector2(0, BURNED_ROOT) }, uEmber: { value: 0 } } : {}),
    ...(part === 'plate' ? { uOpen: { value: 0 } } : {}), ...extra,
  };
  material.userData.uniforms = uniforms;
  const { shape } = PARTS[part];
  const head = `
    ${part === 'root' ? '' : 'attribute vec3 along; attribute vec4 shade, grow;'}
    uniform float uLevel;
    varying vec4 vShade; varying vec2 vBarkUv; varying vec3 vAlongAt, vLocal; varying float vFresh, vTip, vRootPhase, vBurn;
    ${PARTS[part].head}`;
  material.userData.far = () => farMaterial(`#include <common>${head}
    void main() {
      ${shape}
      vec3 transformed = grownAt;
      #include <project_vertex>
      vFar = length(mvPosition.xyz);
    }`, uniforms);
  // FINE: light runs in thin threads and soaks into the wood beside them, instead of standing in broad even stripes.
  const fine = Boolean(look.uCore);
  material.defines = { [`GROWN_${part.toUpperCase()}`]: 1, ...(fine ? { FINE: 1 } : {}) };
  material.customProgramCacheKey = () => `voyage-grown-${part}${fine ? '-fine' : ''}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${head}`)
      .replace('#include <beginnormal_vertex>', `
        vTip = 0.0; vRootPhase = 0.0; vBurn = 0.0;
        ${shape}
        vFresh = 4.0 * g * (1.0 - g);
        vec3 objectNormal = grownNormal;`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        #ifdef USE_INSTANCING
          vAlongAt = normalMatrix * (mat3(instanceMatrix) * grownAlong);
        #else
          vAlongAt = normalMatrix * grownAlong;
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = grownAt; vLocal = grownAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 bark = texture2D(uBark, vBarkUv), fine = texture2D(uBark, vBarkUv * 4.7 + 0.37);
        float patches = noise(vLocal * 0.8 + 4.0);
        #ifdef GROWN_WOOD
          if (uBroken > 0.0 && layers(vLocal * vec3(1.1, 1.1, 0.7) + 11.0) + 0.1 * bark.r < 0.18 + 0.3 * uBroken) discard;
        #endif
        float high = mix(0.62, bark.r * 0.68 + fine.r * 0.32, 0.35 + 0.65 * uAge);
        gCrack = 1.0 - smoothstep(0.0, 0.4, bark.g);
        // The creases between the strands of a hull, measured across them.
        float strand = abs(fract(vShade.w) - 0.5) * 2.0;
        #ifdef GROWN_WOOD
          // About as wide everywhere, though the strands run together at the nose.
          float room = 0.05 * (0.35 + 1.3 * noise(vLocal * vec3(2.2, 2.2, 1.3) + 20.0)) / max(0.05, length(vLocal.xy) * 0.35);
          gSeam = smoothstep(1.0 - room - fwidth(strand), 1.0 - 0.25 * room, strand);
        #else
          gSeam = 0.0;
        #endif
        vec3 pale = uWood * 1.55 + 0.03;
        vec3 wood = mix(uWood * 0.14, mix(uWood, pale, smoothstep(0.35, 0.8, bark.b) * 0.7), smoothstep(0.15, 0.85, high));
        wood *= 0.72 + 0.5 * patches;
        // Young wood is still green under its skin; old wood gathers moss on its back.
        wood = mix(mix(wood, vec3(0.30, 0.24, 0.10), 0.35), wood, uAge);
        float moss = smoothstep(0.5, 0.72, bark.a + 0.3 * (patches - 0.5) + 0.1) * vShade.y * uAge;
        wood = mix(wood, mix(vec3(0.045, 0.075, 0.02), vec3(0.14, 0.2, 0.05), fine.r), moss * 0.8 * (1.0 - uWither));
        float gray = dot(wood, vec3(0.3, 0.55, 0.15));
        wood = mix(wood, vec3(1.0, 0.94, 0.96) * gray * 0.82, 0.86 * uWither);
        gIce = smoothstep(0.0, 0.3, uFrost * 1.75 - vShade.z * 0.72 - 0.66 + 0.55 * (1.0 - bark.r) * uFrost);
        wood = mix(wood, vec3(0.52, 0.66, 0.84) * (0.65 + 0.5 * fine.r), 0.88 * gIce);
        #ifdef GROWN_ROOT
          wood = mix(wood, vec3(0.012, 0.010, 0.011) + 0.05 * wood, vBurn); // charred
        #endif
        if (!gl_FrontFacing) { wood = uLining * (0.6 + 0.6 * bark.b); gSeam *= 0.6; }
        diffuseColor.rgb = wood * mix(0.35, 1.0, vShade.x);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.25, gIce);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 relief = texture2D(uRelief, vBarkUv).xyz * 2.0 - 1.0;
          relief.xy += 0.55 * (texture2D(uRelief, vBarkUv * 4.7 + 0.37).xy * 2.0 - 1.0);
          vec3 alongAt = normalize(vAlongAt - normal * dot(vAlongAt, normal));
          normal = normalize(normal + (cross(alongAt, normal) * relief.x + alongAt * relief.y) * (0.25 + 0.75 * uAge) * (1.0 - 0.6 * gIce));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = 1.0 - abs(dot(normalize(vViewPosition), normal));
        #ifdef FINE
          // Light from above and behind draws one side of it, and the other falls into shade.
          float drawn = smoothstep(-0.55, 0.75, dot(normal, normalize(vec3(-0.45, 0.85, -0.15))));
          totalEmissiveRadiance += uRim * edge * edge * (0.12 + 1.9 * drawn * drawn) * (0.35 + 0.75 * bark.r) + uLift * (0.15 + 1.1 * bark.r * bark.r);
        #else
          totalEmissiveRadiance += uRim * edge * edge * edge * (0.4 + 0.6 * bark.r) + uLift * (0.5 + 0.8 * bark.r);
        #endif
        // Sap shines in the creases, bright up to where the light stands, in slow beats toward the nose.
        float lit = smoothstep(uFill + 0.04, uFill - 0.05, vShade.z);
        float beat = 0.68 + 0.32 * sin(vShade.z * 10.0 - uTime * 1.5 - 5.0 * uRun);
        float top = exp(-pow(abs((vShade.z - uFill) * 15.0), 2.0)) * step(0.01, uFill);
        float sap = lit * beat * (gSeam * 1.9 + gCrack * 0.22 * smoothstep(0.35, 0.7, patches)) + top * (gSeam * 2.0 + 0.12);
        #ifdef FINE
          float pulse = 0.5 + 0.5 * sin(vShade.z * 11.0 - uTime * 0.9 - 5.0 * uRun + 4.0 * noise(vLocal * 0.7 + 3.0));
          pulse *= pulse;
          #ifdef GROWN_WOOD
            // The broad creases glow from deep inside; hair-thin threads run between them, each with its own light, here and there.
            float wander = noise(vLocal * vec3(1.3, 1.3, 0.8) + 7.0);
            float soaked = pow(clamp(strand, 0.0, 1.0), 9.0) * (0.25 + 0.9 * bark.r) * (0.45 + 0.9 * wander);
            float thread = smoothstep(1.0 - 0.22 * room - 1.2 * fwidth(strand), 1.0 - 0.05 * room, strand) * smoothstep(0.25, 0.7, wander + 0.25 * pulse);
            float hairs = vShade.w * 5.0 + 0.7 * sin(vShade.z * 13.0 + floor(vShade.w) * 2.0) + 0.5 * wander;
            float hair = abs(fract(hairs) - 0.5) * 2.0;
            thread += 0.55 * smoothstep(1.0 - 1.6 * fwidth(hair) - 0.05, 1.0, hair) * smoothstep(0.5, 0.8, noise(vec3(floor(hairs) * 3.7, vShade.z * 3.0 - uTime * 0.08, 1.0))) * smoothstep(0.4, 0.1, fwidth(hair));
          #else
            float soaked = 0.0, thread = 0.0;
          #endif
          float net = gCrack * smoothstep(0.3, 0.75, patches);
          totalEmissiveRadiance += uPower * lit * (1.0 - 0.95 * gIce) * (uSap * (soaked * (0.16 + 0.5 * pulse) + net * (0.1 + 0.55 * pulse)) + mix(uSap, uCore, 0.2 + 0.6 * pulse) * thread * (0.35 + 1.1 * pulse))
            + uPower * uSap * top * (gSeam * 1.2 + 0.1);
        #else
          totalEmissiveRadiance += uSap * uPower * sap * (1.0 - 0.95 * gIce);
        #endif
        // What has just grown is still full of light.
        totalEmissiveRadiance += mix(uSap, vec3(0.7, 1.0, 0.3), 0.3) * vFresh * 1.6;
        #ifdef GROWN_ROOT
          float run = 0.5 + 0.5 * sin(vTip * 13.0 - uTime * 1.4 - 5.0 * uRun + vRootPhase * 3.0);
          totalEmissiveRadiance *= 1.0 - vBurn;
          totalEmissiveRadiance += (1.0 - vBurn) * uTip * (pow(vTip, 3.0) * 1.8 * (0.55 + 0.45 * run) + 0.55 * gCrack * run * run * smoothstep(0.0, 0.3, vTip));
          // Embers in its cracks, brightest at the broken end.
          totalEmissiveRadiance += vBurn * uEmber * vec3(1.0, 0.16, 0.02) * (0.9 * pow(gCrack, 4.0) + 1.1 * pow(vTip, 9.0)) * (0.7 + 0.3 * sin(uTime * 7.0 + vTip * 20.0));
        #endif
        #ifdef GROWN_PLATE
          totalEmissiveRadiance += uTip * (smoothstep(0.62, 1.0, vShade.w) * (0.55 + 0.45 * sin(uTime * 1.3 + vLocal.z * 2.0)) + 0.12 * gCrack);
        #endif`)
      .replace('#include <lights_fragment_begin>', LIGHTS);
  };
  return material;
}
