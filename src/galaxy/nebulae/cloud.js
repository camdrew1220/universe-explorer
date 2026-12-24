// Draws any nebula or cloudy region: walks along each line of sight through baked dust, gas
// and light (bake.js), sharpens the result over several frames (engine/refine.js), and lays it over the stars.
//
// A recipe describes one cloud, in units and axes of its own:
//   unitLy    light-years in one unit
//   axes      three directions in the app's axes; `skyAxes(place)` gives those of a photograph:
//             x to the right (west), y up (north), z toward Earth
//   block     { min, size, field, rim, fray }: the box that holds it, and GLSL for what fills it (bake.js)
//   core      another such block inside the first, for a part that needs finer detail. It frays as the first does
//   glsl      GLSL shared by the fields and the drawing
//   maps      { name: url } pictures the GLSL can read as sampler2D
//   dust      how much full dust hides: 1 unit of it dims light by e to this power
//   lights    [{ at, color, power, soft, reach, ionizing, share, within, shafts }]; the first also shapes the relief.
//             `shafts` breaks the light into beams, as clouds farther up would: how many, roughly
//   detail    more or fewer voxels than usual (1)
//   near      how far from the ship its finest detail reaches (0.14 of the block)
//   web       size of the pattern that detail follows: its largest folds are about an eighth of it (0.2 of the block)
//   beads     [size, reach]: near the ship, no step is longer than `size` plus 3% of the distance, so small things are not missed
//   soot      how much dark smoke lies between the threads (0.5)
//   glow      GLSL for `vec3 glow(vec3 p, vec3 gas, vec4 n, float t)`: light from the gas, `t` units away.
//             `lightHere` is the starlight at p, so gas can also show shafts of light, `strideHere` the step's length,
//             and `closeHere` how near it is (1 beside the ship): `gas` then has fine threads of its own, so a picture should go soft.
//             `asideHere` is 1 for a line of sight across the one from Earth (z), along which a telescope picture would smear
//   dye       optional GLSL for `vec3 dye(vec3 p, vec4 n, float t)`: colors the light from the dust
//   streaks   [x, y, z]: below 1, the fine detail of the dust is drawn out that way
//   steps     1.5 follows each line of sight in up to half again as many steps, for a view that skims along a cloud (1)
//   threads   how far the gas is gathered into fine threads at any distance (0), from 0 to 1
//   bentGas   true bends the fine grain of thin gas as well as of dust, for gas seen as a thin sheet, where its repeats would show
//   halo      the wide, faint cloud around it, see halo.js. None if left out
//   look      GLSL constants, all optional; the defaults are in LOOK below
//   stars     [{ at, color, light, size, spikes }]
//   vivid     how strong its colors are in the finished picture (1). Gases of different colors along one line of sight add up to gray
//   punch     its contrast: 0 leaves the picture as it is, 0.4 lets faint gas sink into the dark and bright gas shine
//   brighten  how bright it is, and `inside` times that when the ship is in the middle of it, as an eye adapts
//             (`atHeart` times that beside whatever is at the exact center, which is far brighter)

import * as THREE from 'three';
import { axesToward } from './sky-axes.js';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';
import { loadPicture } from '../../engine/pictures.js';
import { SHOW, createRefiner, showUniforms } from '../../engine/refine.js';
import { HELPERS, TRIANGLE, createBake } from './bake.js';
import { createCloudStars } from './cloud-stars.js';
import { createHalo, layHalo } from './halo.js';

/** `rays` is how many lines of sight are followed each frame. The picture itself always has the screen's full sharpness (engine/refine.js). */
const LEVELS = {
  low: { rays: 0.2e6, steps: 64, fine: 1.7 },
  medium: { rays: 0.4e6, steps: 80, fine: 1.4 },
  high: { rays: 1.0e6, steps: 112, fine: 1.0 },
};
const FADE = { from: 55, to: 24 }; // radii from the center
const FADE_SECONDS = 1.5;
const INSIDE = 0.75; // share of the rays followed while moving inside a cloud, where each one shows far more detail and costs more

const LOOK = `
  const float WEAR = 0.62;       // how much fine noise eats into the dust
  const float GRAIN = 0.8;       // how much it breaks up the gas
  const vec3 DUST_DARK = vec3(0.42, 0.20, 0.14), DUST_PALE = vec3(0.92, 0.62, 0.40);
  const float SCATTER = 0.24;    // starlight sent on by dust
  const float FORWARD = 0.35;    // how strongly it keeps its direction
  const float RELIEF = 2.4;      // light and shade on small folds
  const vec3 SKIN = vec3(1.0, 0.55, 0.30); // gas that shines where hard starlight meets the dust
  const vec3 AMBIENT = vec3(0.010, 0.014, 0.022);`;

/** The axes of a photograph taken from Earth: x is west (right), y is north, z points at Earth.
 * `turnDegrees` is the position angle that is up instead of north. */
export function skyAxes(place, turnDegrees = 0) {
  return axesToward(normalize(displacementKm(place.position, { x: 0, y: 0, z: 0, frame: 'solar' })), turnDegrees);
}

/** Axes that stand upright for a level ship: y is ecliptic north, and z points `degrees` around from the March equinox. */
export function levelAxes(degrees) {
  const a = degrees * Math.PI / 180;
  const z = { x: Math.cos(a), y: Math.sin(a), z: 0 };
  return [cross({ x: 0, y: 0, z: 1 }, z), { x: 0, y: 0, z: 1 }, z];
}

/** A place in a photograph as [x, y] in units: offsets in right ascension and declination, in degrees. */
export function onSky(place, unitLy, ra, dec) {
  const { ra: ra0, dec: dec0, ly } = place.at;
  const rad = Math.PI / 180;
  return [(-(ra - ra0) * Math.cos(dec0 * rad) * rad * ly) / unitLy, ((dec - dec0) * rad * ly) / unitLy];
}

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;
const middle = ({ min, size }) => min.map((x, i) => x + size[i] / 2);

const fragment = (recipe, { steps, fine }, voxels) => `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outDepth;
  uniform sampler3D uCloud, uLight, uRoom;
  ${recipe.core ? 'uniform sampler3D uCoreCloud, uCoreLight, uCoreRoom;' : ''}
  uniform vec3 uEye;
  uniform mat3 uTurn;   // camera to recipe axes
  uniform vec2 uSpread; // tangent of half the field of view, across and up
  uniform vec4 uRect;   // the part of the screen that is drawn, -1 to 1
  uniform float uTime, uJitter, uPixel;
  ${HELPERS}
  ${recipe.look ?? LOOK}
  const vec3 STREAKS = ${vec3(recipe.streaks ?? [1, 1, 1])};
  ${recipe.glsl ?? ''}
  vec4 lightHere;     // starlight at the point being drawn, for 'glow'
  float strideHere;   // and the length of the step it stands for
  float closeHere;    // 1 beside the ship, 0 far away
  float asideHere;    // 0 along the line of sight from Earth, 1 across it
  ${recipe.glow}
  ${recipe.dye ?? 'vec3 dye(vec3 p, vec4 n, float t) { return vec3(1.0); }'}
  const float STEPS = ${Math.round(steps * (recipe.steps ?? 1))}.0;
  const float FINE = ${fine.toFixed(2)};
  const float NEAR = ${(recipe.near ?? 0.14 * Math.max(...recipe.block.size)).toFixed(4)}, WEB = ${(recipe.web ?? 0.2 * Math.max(...recipe.block.size)).toFixed(4)};
  const float CARVE = 0.92, SOOT = ${(recipe.soot ?? 0.5).toFixed(2)}, CRISP = 6.0;
  const float DUST = ${recipe.dust.toFixed(4)};
  const vec3 KEY = ${vec3(recipe.lights[0].at)};
  const vec3 MIN = ${vec3(recipe.block.min)}, SIZE = ${vec3(recipe.block.size)};
  ${recipe.core ? `const vec3 CORE_MIN = ${vec3(recipe.core.min)}, CORE_SIZE = ${vec3(recipe.core.size)};` : ''}

  /** From u (0 to 1 inside a block) along the ray to the end of the empty space around it. 0 if there is none. */
  float leap(sampler3D room, vec3 u, vec3 ray, vec3 size) {
    vec3 cells = vec3(textureSize(room, 0)), cell = floor(u * cells);
    float around = texelFetch(room, ivec3(cell), 0).r * 255.0 - 0.5; // empty cells on every side, and this one
    if (around < 0.0) return 0.0;
    around = floor(around);
    vec3 edge = mix(cell - around, cell + 1.0 + around, step(0.0, ray)) / cells;
    edge = clamp(edge, 0.0, 1.0);
    vec3 far = (edge - u) * size / ray;
    return max(min(far.x, min(far.y, far.z)), 0.0);
  }
  const float VOXEL = ${voxels.outer.toFixed(6)};
  float voxel; // of the finest block at the point looked at last
  vec3 u;      // that point inside the block, 0 to 1
  ${recipe.core ? `vec3 v; // and inside the core
  bool inner;
  float seam; // each ray changes over to the finer block at a place of its own, so its outline never shows` : ''}
  vec4 bakedAt(vec3 p) {
    u = (p - MIN) / SIZE;
    voxel = VOXEL;
    vec4 baked;
    ${recipe.core ? `v = (p - CORE_MIN) / CORE_SIZE;
    inner = all(greaterThan(v, vec3(seam))) && all(lessThan(v, vec3(1.0 - seam)));
    if (inner) {
      voxel = ${voxels.core.toFixed(6)};
      baked = textureLod(uCoreCloud, v, 0.0);
    } else ` : ''}baked = textureLod(uCloud, u, 0.0);
    return baked * baked;
  }
  float phase(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }

  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    asideHere = smoothstep(0.86, 0.40, abs(ray.z));
    vec3 a = (MIN - uEye) / ray, b = (MIN + SIZE - uEye) / ray;
    vec3 lo = min(a, b), hi = max(a, b);
    float start = max(max(lo.x, max(lo.y, lo.z)), 0.0);
    float end = min(hi.x, min(hi.y, hi.z));
    vec3 c = vec3(0.0), clear = vec3(1.0);
    float sumT = 0.0, sumW = 1e-6;
    if (end > start) {
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uJitter, vec2(0.06711056, 0.00583715))));
      ${recipe.core ? 'seam = 0.10 * fract(shake * 7.0 + 0.31);' : ''}
      // Steps grow with distance, by as much as it takes to get through in time.
      float grow = 0.011, first = VOXEL * ${recipe.core ? '0.3' : '0.5'};
      // From very far away, through the telescope, a step may not grow past the detail there is.
      float pace = max(log((first + grow * end) / (first + grow * start)) / (grow * STEPS * 0.62), min(0.45, VOXEL / (first + grow * start)));
      float t = start, careful = 0.0, found = 1.0; // the last is how much the step before hid
      for (float i = 0.0; i < STEPS; i++) {
        if (t >= end) break;
        float stride = min((first + grow * t) * pace * (2.0 - clear.g), end - t);
        ${recipe.beads ? `if (t < ${recipe.beads[1].toFixed(4)}) stride = min(stride, ${recipe.beads[0].toFixed(5)} + 0.03 * t);` : ''}
        // Dust has edges worth seeing, so it is crossed in small steps.
        // Much of it is worn away to nothing below. Behind other dust, where little shows, the steps then soon grow again.
        if (careful > 0.0) { stride = min(stride, careful); careful = max(careful * (1.10 - 0.06 * clear.g + 0.3 * (1.0 - clear.g) * smoothstep(0.03, 0.0, found)), 1e-9); }
        if (i > 0.8 * STEPS) stride = max(stride, min((end - t) / (STEPS - i), end - t)); // always gets to the end
        float here = t + stride * shake;
        t += stride;
        vec3 p = uEye + ray * here;
        vec4 baked = bakedAt(p);
        float some = dot(baked, vec4(1.0));
        if (baked.r > 0.02) {
          float fine = (voxel * 0.55 + here * min(1.0 / 420.0, 8.0 * uPixel)) * FINE; // the last only matters through the telescope
          if (here < 3.16 * NEAR && clear.g > 0.04) fine = min(fine, 0.005 * WEB + here * 0.015);
          if (careful == 0.0 && stride > fine * 1.5 && baked.r * DUST * stride * clear.g > 0.02 && i < 0.8 * STEPS) {
            // Back to where the dust began, in the same turn: a turn of the loop costs far more than this look.
            careful = fine;
            t -= stride;
            stride = min(fine, end - t);
            here = t + stride * shake;
            t += stride;
            p = uEye + ray * here;
            baked = bakedAt(p);
            some = dot(baked, vec4(1.0));
          }
        } else careful = 0.0;
        if (some < 0.0008) {
          // Nothing here: go straight to the next place that may hold something.
          careful = 0.0;
          float far = ${recipe.core ? 'inner ? leap(uCoreRoom, v, ray, CORE_SIZE) : ' : ''}leap(uRoom, u, ray, SIZE);
          if (far > 0.0) {
            // Land on a step this ray would have taken anyway. Landing on the cell's edge would draw the map's grid.
            float bend = first / grow, by = log(1.0 + grow * pace * (2.0 - clear.g));
            float whole = floor(log(max((here + far + voxel * 0.05 + bend) / (t + bend), 1.0)) / by);
            t = (t + bend) * exp(whole * by) - bend;
          }
          continue;
        }
        // Beside the ship a second, finer pattern takes over, the same size everywhere in the cloud: sheets that fold
        // into threads, with smaller and smaller ones on them, and open space between.
        float x = here / NEAR, close = max(0.0, 1.1 / (1.0 + x * x) - 0.1);
        vec4 w0, w1, w2 = vec4(0.45, 0.45, 0.5, 0.65), w3 = w2;
        vec3 fold;
        float web = 1.0, soot = 0.0, sharp = log2(max(here * uPixel * 64.0 / WEB, 1e-6)) - 0.4;
        if (some < 0.008 || clear.g < 0.04) close = 0.0; // too thin or too hidden to show it
        if (close > 0.0) {
          vec3 q = p * STREAKS / WEB;
          w0 = textureLod(uNoise, TURN_B * q + 0.17, sharp);
          fold = TURN_C * (q + (w0.rgb - 0.5) * 0.09); // more would curl it up like marble
          w1 = textureLod(uNoise, fold * 3.1 + 0.31, sharp + 1.6);
          fold = TURN_A * fold * 9.7 + (w1.rgb - 0.5) * 0.25;
          // The smallest ones only where there is enough to show them.
          float much = max(smoothstep(0.004, 0.02, baked.r), smoothstep(0.05, 0.12, some));
          float in2 = smoothstep(2.2, 0.9, x) * much, in3 = smoothstep(0.8, 0.3, x) * much;
          if (in2 > 0.0) w2 = mix(w2, textureLod(uNoise, fold + 0.73, sharp + 3.3), in2);
          if (in3 > 0.0) w3 = mix(w3, textureLod(uNoise, TURN_B * fold * 3.3 + 0.11, sharp + 5.0), in3);
          vec4 ridge = smoothstep(vec4(0.50, 0.48, 0.45, 0.40), vec4(0.95), vec4(w0.a, w1.a, w2.a, w3.a));
          web = (0.10 + 1.9 * ridge.x * ridge.x) * (0.20 + 1.5 * ridge.y * ridge.y) * (0.26 + 1.3 * ridge.z * ridge.z) * (0.45 + 0.9 * ridge.w);
          // Dark smoke lies between the threads.
          soot = smoothstep(0.50, 0.66, w0.g * 0.40 + w1.r * 0.35 + w2.r * 0.25) * smoothstep(0.02, 0.30, some - baked.r) * smoothstep(0.05, 0.3, x) * SOOT * close;
        }
        float solid = 1.0 + (CRISP - 1.0) * close;
        vec4 light = ${recipe.core ? 'inner ? textureLod(uCoreLight, v, 0.0) : ' : ''}textureLod(uLight, u, 0.0);
        float blur = log2(max(here * uPixel * 64.0 / (voxel * 11.0), 1e-3)) - 0.4; // which copy of the noise suits this distance
        // Dust flows: its lumps are bent and drawn out by a wider pattern, which also sets its color.
        // Each size of detail is turned another way, or the repeats would line up into rays and grids.
        vec3 weave = p * STREAKS / (voxel * 11.0), knit = TURN_A * weave;
        vec4 broad = vec4(0.5);
        if (${recipe.bentGas ? '' : 'baked.r > 0.06 && '}clear.g > 0.12) {
          broad = textureLod(uNoise, TURN_B * weave * 0.21 + 0.17, 0.0);
          knit += (broad.rgb - 0.5) * 0.5;
        }
        vec4 rough = baked.r < 0.004 && close > 0.9 ? w1 : textureLod(uNoise, knit, blur);
        float fineness = smoothstep(90.0, 20.0, here / voxel) * smoothstep(0.7, 0.3, close);
        vec4 fine = fineness > 0.0 && clear.g > 0.25 ? textureLod(uNoise, TURN_C * knit * 3.55 + 0.31, blur + 1.8) : vec4(0.45, 0.45, 0.5, 0.65);
        vec4 n = mix(rough, fine, 0.35 * fineness);
        if (close > 0.0) n = mix(n, w1 * 0.4 + w2 * 0.4 + w3 * 0.2, close);
        vec3 gas = baked.gba * max(vec3(0.0), 1.0 + GRAIN * vec3(3.2 * (n.b - 0.5) + 0.9 * (n.a - 0.62)));
        ${recipe.threads ? `if (close < 1.0) {
          float thread = smoothstep(0.42, 0.95, rough.a), finer = smoothstep(0.40, 0.95, fine.a);
          gas *= mix(1.0, 0.22 + 3.1 * thread * thread * (0.35 + 1.5 * finer), ${recipe.threads.toFixed(2)});
        }
        ` : ''}gas = mix(gas, baked.gba * web, CARVE * close) * smoothstep(0.0, 0.12, x);
        float dust = baked.r;
        float relief = 0.0, crease = 1.0;
        if (dust > 0.004) {
          // Worn away most where it is thin, so edges fray into threads.
          float wear = (1.0 - rough.r) * 0.55 + (1.0 - rough.g) * 0.25 + (0.45 - fine.r) * fineness;
          if (close > 0.0) wear += close * (0.8 * (0.62 - w1.r) + 0.3 * (0.72 - w1.a) + 0.45 * (0.62 - w2.r) + 0.5 * (0.76 - w2.a) + 0.8 * (0.62 - w3.r)); // lumps alone look molten, and fibers alone like fur
          dust = clamp((dust - wear * WEAR * (1.0 - dust)) / (1.0 - 0.6 * wear * WEAR), 0.0, 1.0);
          if (close > 0.0) {
            // Crisp instead of a haze: thin dust gathers into threads. And there is room for the ship.
            float gather = mix(smoothstep(0.60, 0.76, 0.3 * (w1.a + w2.a) + 0.4 * w1.r), 1.0, smoothstep(0.10, 0.34, baked.r));
            dust = mix(dust, smoothstep(0.12, 0.40, dust) * gather, close) * smoothstep(0.008, 0.025, x - 0.14 * (w1.r - 0.40) - 0.12 * (w2.r - 0.40));
          }
          // A surface beside the ship is met in steps short enough to see its folds.
          float thin = 0.45 / (dust * DUST * solid + 1e-6);
          if (close > 0.15 && dust > 0.05 && stride > 2.0 * thin && clear.g > 0.3 && i < 0.7 * STEPS) { careful = thin; t -= stride; continue; }
          if (dust > 0.02 && clear.g > 0.25) {
            vec3 toLight = normalize(KEY - p);
            relief = rough.r - textureLod(uNoise, knit + TURN_A * (toLight * 1.4 / 11.0 * STREAKS), blur).r;
            if (close > 0.0) {
              crease = mix(1.0, 0.22 + 1.60 * smoothstep(0.34, 0.66, w1.r * 0.27 + w2.r * 0.20 + w2.a * 0.15 + w3.r * 0.33), close); // folds hide from the light
              vec3 up = TURN_A * (TURN_C * (toLight * STREAKS)) * 0.10;
              relief = mix(relief, dot(w2.ra - textureLod(uNoise, fold + 0.73 + up, sharp + 3.3).ra, vec2(0.8, 0.25)), 0.8 * close);
            }
          }
        }
        vec3 thick = (dust * solid + soot) * DUST * stride * vec3(0.80, 1.0, 1.26);
        vec3 left = exp(-thick);
        found = thick.g * clear.g;
        lightHere = light;
        strideHere = stride;
        closeHere = close;
        vec3 lit = glow(p, gas, n, here);
        float toward = dot(ray, normalize(KEY - uEye));
        vec3 pale = mix(DUST_DARK, DUST_PALE, smoothstep(0.30, 0.68, mix(n.b, broad.b, 0.65)));
        vec3 dyed = dust > 0.004 ? dye(p, n, here) : vec3(1.0);
        lit += dust * DUST * solid * pale * dyed * crease * (light.rgb * (SCATTER + 0.10 * phase(toward, FORWARD)) * clamp(1.0 + RELIEF * relief, 0.3, 2.2) + AMBIENT);
        float skin = smoothstep(0.02, 0.14, dust) * smoothstep(0.62, 0.16, dust);
        lit += skin * light.a * SKIN * dyed * sqrt(solid) * clamp(1.0 + 0.6 * RELIEF * relief, 0.3, 2.0);
        vec3 add = clear * lit * stride * (1.0 - left + 1e-4) / (thick + 1e-4); // exact however thick the dust in this step is, or long steps would sparkle
        c += add;
        float w = dot(add, vec3(1.0)) + 0.02 * dot(clear, 1.0 - left);
        sumT += w * here;
        sumW += w;
        clear *= left;
        if (clear.r < 0.02) break;
      }
    }
    outColor = vec4(c, dot(clear, vec3(0.3, 0.4, 0.3)));
    outDepth = vec4(sumW > 1e-5 ? sumT / sumW : max(end, 0.0), 0.0, 0.0, 1.0);
  }`;

const wholeVertex = `
  in vec3 position;
  out vec2 vUv;
  uniform vec4 uWhole;
  void main() { vUv = position.xy; gl_Position = vec4(mix(uWhole.xy, uWhole.zw, position.xy), 0.0, 1.0); }`;
const layOver = ({ halo, vivid = 1, punch = 0 }) => `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform vec4 uRect, uWhole; // the part of the screen the cloud covers, and the part drawn here
  uniform float uShown, uBright, uHalo; // the last is 0 to see the cloud without its halo
  ${SHOW}
  ${halo ? layHalo(halo) : ''}
  vec3 graded(vec3 c) {
    float light = dot(c, vec3(0.3, 0.5, 0.2));
    c = max(mix(vec3(light), c, ${vivid.toFixed(3)}), 0.0);
    return ${punch ? `c * pow(clamp(light / 0.25, 0.01, 4.0), ${punch.toFixed(3)})` : 'c'};
  }
  void main() {
    vec2 uv = (mix(uWhole.xy, uWhole.zw, vUv) - uRect.xy) / (uRect.zw - uRect.xy);
    vec4 c = all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0))) ? picture(uv) : vec4(0.0, 0.0, 0.0, 1.0);
    c.rgb = graded(c.rgb * uBright);
    ${halo ? `vec4 front, back;
    halo(vUv, front, back);
    front = mix(vec4(0.0, 0.0, 0.0, 1.0), front, uHalo);
    back = mix(vec4(0.0, 0.0, 0.0, 1.0), back, uHalo);
    c = vec4(front.rgb * uBright + front.a * (c.rgb + clamp(c.a, 0.0, 1.0) * back.rgb * uBright), front.a * c.a * back.a);` : ''}
    outColor = vec4(c.rgb * uShown, mix(1.0, clamp(c.a, 0.0, 1.0), uShown));
  }`;

/** @returns a scene for src/galaxy/scenes.js. `scene.update` may be wrapped to add more. */
export async function createCloud(ctx, place, recipe) {
  const { view, settings, work } = ctx;
  const { renderer } = view;
  const quality = settings.get('quality');
  const { rays, steps, fine } = LEVELS[quality] ?? LEVELS.medium;
  const unitKm = recipe.unitLy * KM_PER_LIGHT_YEAR;

  const maps = {};
  await Promise.all(Object.entries(recipe.maps ?? {}).map(async ([name, url]) => { maps[name] = { value: await loadPicture({ renderer, work }, url, { flip: true, anisotropy: 4 }) }; }));
  const bakes = [recipe.block, ...(recipe.core ? [recipe.core] : [])].map((block) => createBake(ctx, recipe, block, maps));
  const [outer, core] = bakes;

  const halo = recipe.halo ? createHalo(ctx, recipe, outer.light) : null;
  const refiner = createRefiner(renderer);
  const raw = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE };
  const uEye = { value: new THREE.Vector3() };
  const uTurn = { value: new THREE.Matrix3() };
  const uSpread = { value: new THREE.Vector2() };
  const march = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: fragment(recipe, { steps, fine }, { outer: outer.voxel, core: core?.voxel }),
    uniforms: {
      uCloud: { value: outer.cloud }, uLight: { value: outer.light }, uRoom: { value: outer.room },
      uCoreCloud: { value: core?.cloud }, uCoreLight: { value: core?.light }, uCoreRoom: { value: core?.room },
      uNoise: { value: ctx.noise }, uEye, uTurn, uSpread, uRect: { value: new THREE.Vector4() }, uTime: { value: 0 }, uJitter: { value: 0 }, uPixel: { value: 0.001 },
      ...maps,
    },
  });
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const over = new THREE.RawShaderMaterial({
    ...raw, vertexShader: wholeVertex, fragmentShader: layOver(recipe), side: THREE.DoubleSide,
    uniforms: { ...showUniforms(), ...halo?.uniforms, uWhole: { value: new THREE.Vector4(-1, -1, 1, 1) }, uShown: { value: 0 }, uHalo: { value: 1 }, uBright: { value: 1 } },
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });
  const overlay = new THREE.Mesh(quad, over);
  overlay.frustumCulled = false;
  const object = new THREE.Group().add(overlay);
  const stars = recipe.stars?.length ? createCloudStars(recipe, outer.cloud, { uEye, uTurn }) : null;
  if (stars) object.add(stars.points);

  const [X, Y, Z] = recipe.axes;
  // Rows are the recipe's axes, so this turns the app's axes into them.
  const toRecipe = new THREE.Matrix3().set(X.x, X.y, X.z, Y.x, Y.y, Y.z, Z.x, Z.y, Z.z);
  const corner = new THREE.Vector3();
  const back = new THREE.Matrix3();
  const { min, size } = recipe.block;
  const rect = new THREE.Vector4();

  /** Sets `rect` to the part of the screen that a box covers. @returns {boolean} false if none */
  function findRect(rect, { min, size }) {
    const inside = uEye.value.toArray().every((x, i) => x > min[i] - 0.02 * size[i] && x < min[i] + 1.02 * size[i]);
    rect.set(-1, -1, 1, 1);
    if (inside) return true;
    back.copy(uTurn.value).transpose();
    let [x0, y0, x1, y1, behind] = [9, 9, -9, -9, 0];
    for (let i = 0; i < 8; i++) {
      corner.set(...min.map((x, axis) => x + (i >> axis & 1) * size[axis])).sub(uEye.value).applyMatrix3(back);
      if (corner.z > -1e-3) { behind += 1; continue; }
      const x = corner.x / -corner.z / uSpread.value.x;
      const y = corner.y / -corner.z / uSpread.value.y;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    if (behind === 8) return false;
    if (behind) return true;
    [x0, y0, x1, y1] = [Math.max(x0, -1), Math.max(y0, -1), Math.min(x1, 1), Math.min(y1, 1)];
    if (x1 <= x0 || y1 <= y0) return false;
    if ((x1 - x0) * (y1 - y0) < 2.6) rect.set(x0, y0, x1, y1);
    return true;
  }

  let refining = false; // true while the cloud itself is in sight
  const screenSize = () => [view.size.width, view.size.height].map((side) => Math.floor(side * view.size.pixelRatio));
  function draw(time, share) {
    const screen = screenSize();
    march.uniforms.uPixel.value = (2 * uSpread.value.y) / screen[1];
    march.uniforms.uTime.value = time;
    refiner.draw({
      material: march, screen, rect, budget: rays * share, atRest: rays, eye: uEye.value, turn: uTurn.value, spread: uSpread.value,
      near: Math.max(outer.voxel, distanceToBlock()) * 0.5, show: over.uniforms,
    });
  }
  const distanceToBlock = () => Math.hypot(...uEye.value.toArray().map((x, i) => Math.max(min[i] - x, 0, x - min[i] - size[i])));

  async function prepare() {
    await refiner.prepare(work, march);
    await halo?.prepare();
    for (const bake of bakes) await bake.bake();
  }

  return {
    object,
    recipe,
    layer: 'galaxy',
    ready: prepare(),
    accuracy: null,
    heavy: () => refining,
    update({ frame, radii, shownSeconds, share }) {
      const { x, y, z } = view.relativeKm(place.position);
      uEye.value.set(-x, -y, -z).divideScalar(unitKm).applyMatrix3(toRecipe);
      const { orientation, fov } = view.camera;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w));
      uTurn.value.setFromMatrix4(turn).premultiply(toRecipe);
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * view.size.width) / view.size.height, high);
      // A galaxy melts out of the field of galaxies instead (src/universe/islands.js).
      const shown = place.extragalactic ? share : THREE.MathUtils.smoothstep(shownSeconds, 0, FADE_SECONDS) * (1 - THREE.MathUtils.smoothstep(radii, FADE.to, FADE.from));
      over.uniforms.uShown.value = shown;
      over.uniforms.uBright.value = (recipe.brighten ?? 1) * THREE.MathUtils.lerp(recipe.inside ?? 1, 1, THREE.MathUtils.smoothstep(radii, 0.15, 1.6))
        * THREE.MathUtils.lerp(recipe.atHeart ?? 1, 1, THREE.MathUtils.smoothstep(Math.log10(radii + 1e-12), -6, -3));
      // What is farther is drawn first. There is no depth to sort these by.
      const order = 100 - Math.log10(1 + radii * place.radiusKm);
      overlay.renderOrder = order;
      const { uWhole, uRect } = over.uniforms;
      refining = shown > 0 && findRect(rect, recipe.block);
      if (refining) draw(frame.time, THREE.MathUtils.lerp(INSIDE, 1, THREE.MathUtils.smoothstep(radii, 0.6, 1.6)));
      else {
        refiner.skip();
        uRect.value.set(2, 2, 3, 3); // off the screen
      }
      if (halo) {
        overlay.visible = shown > 0 && findRect(uWhole.value, halo);
        if (overlay.visible) halo.draw({ eye: uEye.value, turn: uTurn.value, spread: uSpread.value }, uWhole.value, screenSize());
        else halo.skip();
      } else {
        overlay.visible = refining;
        uWhole.value.copy(uRect.value);
      }
      if (stars) {
        stars.points.renderOrder = order + 0.001;
        stars.points.visible = shown > 0;
        stars.update({ shown, height: view.size.height * view.size.pixelRatio });
      }
    },
    dispose() {
      for (const bake of bakes) bake.dispose();
      for (const { value } of Object.values(maps)) value.dispose();
      for (const item of [refiner, march, over, quad]) item.dispose();
      halo?.dispose();
      stars?.dispose();
    },
  };
}

