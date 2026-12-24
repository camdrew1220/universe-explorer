// M87, the giant at the heart of the Virgo cluster: a golden globe of trillions of old stars with
// hardly any dust, about 12,000 globular clusters, and a jet from the black hole in the middle.
//
// The jet's knots are where Hubble sees them. It points almost at us, about 17 degrees off, so from
// Earth its 16,000 light-years look like 5,000. Beside it there must be a second one that points
// away, too faint to see from any side but its own: light from matter so fast is thrown forward.

import { createIsland, makeDots } from '../island.js';
import { createCompanion } from './companion.js';
import { M87 } from '../places/galaxies.js';
import { offsetIn } from '../tilt.js';
import { directionFromRaDec } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';

const JET_ANGLE = 291; // degrees from north toward east on the sky
const JET_LEAN = 17; // degrees between the jet and the line toward Earth
const LY_PER_ARCSECOND = 262;
/** Hubble's knots: arcseconds from the middle, and brightness. */
const KNOTS = [[0.9, 1.1], [2.7, 0.8], [5.7, 0.5], [8.1, 0.55], [10.5, 0.4], [12.4, 1.9], [14.5, 1.1], [17.6, 0.55]];

/** The recipe's axes: x along the jet, so the block around it is long and thin. */
function jetAxes() {
  const toward = directionFromRaDec(M87.at.ra, M87.at.dec);
  const east = normalize(cross(directionFromRaDec(0, 90), toward));
  const north = cross(toward, east);
  const [turn, lean] = [JET_ANGLE, JET_LEAN].map((degrees) => (degrees * Math.PI) / 180);
  const aside = add(scale(north, Math.cos(turn)), scale(east, Math.sin(turn)));
  const x = add(scale(aside, Math.sin(lean)), scale(toward, -Math.cos(lean)));
  const y = normalize(cross(x, aside));
  return [x, y, cross(x, y)];
}
const AXES = jetAxes();
/** Thousands of light-years along the jet for an arcsecond on the sky. */
const STRETCH = LY_PER_ARCSECOND / 1000 / Math.sin((JET_LEAN * Math.PI) / 180);
const number = (value) => value.toFixed(5);

// Everything in thousands of light-years. The glow of the stars has an exact sum, so only the jet is followed step by step.
const LONG = 21 * STRETCH;
const WIDE = 1.9;
const MATTER = `
  float widthAt(float s) { return 0.035 + 0.012 * s + 0.0006 * s * s; }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float s = abs(p.x), off = length(p.yz), wide = widthAt(s);
    if (off > wide * 4.5) return;
    // Matter this fast throws its light forward, so the jet that comes toward the eye is the bright one.
    float facing = dot(normalize(uEye - p), vec3(sign(p.x), 0.0, 0.0));
    float beamed = clamp(pow(0.62 / (1.0 - 0.78 * facing), 2.4), 0.04, 3.0);
    vec4 n = lumps(p * 0.45, blur * 0.45), f = lumps(p.zxy * 1.7 + n.rgb * 0.3, blur * 1.7);
    float k = 0.13 + 0.10 * f.b;
    ${KNOTS.map(([at, bright]) => `k += ${number(bright)} * exp(-pow((s - ${number(at * STRETCH)}) / ${number(0.25 + at * STRETCH * 0.035)}, 2.0));`).join('\n    ')}
    // Two strands wind around it.
    float coil = pow(0.5 + 0.5 * cos(atan(p.z, p.y) * 2.0 - s * 2.2 + n.r * 5.0), 2.0) * smoothstep(0.2, 0.9, off / wide);
    float beam = exp(-off * off / (wide * wide) * 1.6) * (0.30 + 0.6 * f.b + 1.1 * coil) + 0.05 * exp(-off / wide);
    float fade = smoothstep(${number(LONG)}, ${number(LONG * 0.72)}, s) * smoothstep(0.02, 0.3, s);
    light = mix(vec3(0.42, 0.62, 1.0), vec3(0.72, 0.84, 1.0), clamp(k, 0.0, 1.0)) * k * beam * beamed * fade * 1.0 / wide;
  }`;
const LEAP = `float leap(vec3 p) { return max(length(p.yz) - widthAt(abs(p.x)) * 4.5 - 0.1, 0.0) * 0.85; }`;

/** Its globular clusters, 12,000 of them, and the glow of the black hole's surroundings. */
function clusters() {
  const bag = makeDots();
  let state = 4486;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  for (let i = 0; i < 12000; i++) {
    const r = 26 / Math.sqrt((0.004 + 0.955 * random()) ** (-2 / 3) - 1);
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    const red = random();
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), r * z * 0.88], red < 0.6 ? [1, 0.74, 0.46] : [0.95, 0.88, 0.8], 0.026, 0.08 + 0.95 * random() ** 4.5);
  }
  bag.add([0, 0, 0], [0.9, 0.93, 1], 0.06, 5);
  return bag.dots;
}

export async function create(ctx, place) {
  const island = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: AXES,
    block: { min: [-LONG, -WIDE, -WIDE], size: [2 * LONG, 2 * WIDE, 2 * WIDE] },
    glsl: MATTER,
    leap: LEAP,
    dots: clusters(),
    exposure: ({ radii }) => 1.05 + 0.35 * Math.min(1, radii / 3),
  });
  const glow = createCompanion(island, {
    at: [0, 0, 0], axes: M87.axes.map((axis) => offsetIn(AXES, axis)), reach: 330,
    parts: [
      { size: 1.9, squash: [1, 1, 1.05], color: [1, 0.80, 0.55], light: 0.62 },
      { size: 6.5, squash: [1, 1, 1.12], color: [1, 0.77, 0.51], light: 0.40 },
      { size: 19, squash: [1, 1, 1.2], color: [1, 0.76, 0.50], light: 0.090 },
      { size: 56, squash: [1, 1, 1.35], color: [1, 0.76, 0.52], light: 0.0125 },
    ],
  });
  island.object.add(glow.object);
  return {
    ...island,
    update(state) {
      island.update(state);
      glow.update(state.share);
      glow.object.renderOrder = 99; // the jet shines through all of it
    },
    dispose() {
      island.dispose();
      glow.dispose();
    },
  };
}
