// Stars around the ship that no catalog lists. Modeled: how many there are of each
// brightness follows counts of real stars, and where each one is, is made up.
//
// One rule keeps this honest: none of them could be seen from Earth. A star is only shown
// where it would look fainter from home than the catalog reaches. So the sky from home has
// real stars only, and out here the ones nobody could have seen from there come into view.
//
// The stars fill boxes that repeat, carried along with the ship, one box for each class of
// star, as large as such a star can be seen across.

import * as THREE from 'three';
import { getQuality } from '../../engine/quality.js';
import { starColor } from '../../sky/star-catalog.js';
import { ABSOLUTE_LY, createStarMaterial } from '../../sky/star-look.js';
import { MODEL_AXES, SHAPE, SUN_RADIUS_LY, toModel } from './model.js';

const FAINTEST = 7; // magnitude at which they fade in
const LARGEST_REACH = 9000;
const LY3_PER_PC3 = 34.7;
// Absolute magnitude, stars per cubic parsec near the Sun, thickness of their layer in
// light-years, and the range of their colors (B-V).
const CLASSES = Object.freeze([
  [-6, 3e-8, 200, [-0.2, 0.3]], [-4.5, 5e-7, 250, [-0.25, 0.1]], [-3, 2e-6, 280, [-0.2, 1.7]], [-1.5, 1.2e-5, 350, [-0.18, 1.6]],
  [0, 6e-5, 600, [-0.05, 1.4]], [1.2, 2.5e-4, 900, [0, 1.15]], [2.5, 8e-4, 1000, [0.2, 0.6]], [4, 3e-3, 1000, [0.45, 0.8]], [6, 6e-3, 1000, [0.7, 1.2]],
].map(([magnitude, perCubicParsec, thickness, colors]) => {
  const reach = Math.min(LARGEST_REACH, ABSOLUTE_LY * 10 ** ((FAINTEST + 0.75 - magnitude) / 5));
  const flat = reach > thickness; // the layer is thinner than the box, so fill the layer instead
  const box = reach * 2;
  const count = (perCubicParsec / LY3_PER_PC3) * box * box * (flat ? 2 * thickness : box);
  return Object.freeze({ magnitude, thickness, colors, box, flat, count });
}));

/** How many times the Sun's neighborhood a level can fill; the galaxy's inner regions are richer. */
const RICHNESS = { 9000: 1.5, 41000: 3, 118000: 5 };

export function createLocalStars({ view, settings }) {
  const quality = getQuality(settings);
  const richest = RICHNESS[quality.starCount] ?? 3;
  // The faintest star the catalog draws at this level, about.
  const limit = { 9000: 6.4, 41000: 7.9 }[quality.starCount] ?? 8.6;
  let state = 20261223;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const seed = [];
  const kind = [];
  const color = [];
  CLASSES.forEach((group, index) => {
    for (let i = 0; i < group.count * richest; i++) {
      seed.push(random(), random(), random());
      kind.push(index, random(), group.magnitude + (random() - 0.5) * 1.5);
      const [blue, red] = group.colors;
      color.push(...starColor(random() < 0.6 ? blue + (red - blue) * random() * 0.35 : blue + (red - blue) * random()));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(seed, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)); // class, rank, absolute magnitude
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));

  const uniforms = {
    camera: { value: new THREE.Vector3() }, // model axes
    shift: { value: CLASSES.map(() => new THREE.Vector3()) }, // where the camera is inside each repeating box, 0 to 1
    boxes: { value: CLASSES.map(({ box, thickness, flat }) => new THREE.Vector3(box, thickness, flat ? 1 : 0)) },
    toView: { value: new THREE.Matrix3() },
  };
  const material = createStarMaterial(`
    attribute vec3 kind;
    uniform vec3 camera;
    uniform vec3 shift[${CLASSES.length}];
    uniform vec3 boxes[${CLASSES.length}];
    uniform mat3 toView;
    void main() {
      int group = int(kind.x + 0.5);
      float box = boxes[group].x, thickness = boxes[group].y;
      vec3 away = (fract(position - shift[group] + 0.5) - 0.5) * box;
      vec3 place = camera + away;
      float chance = 1.0;
      if (boxes[group].z > 0.5) {
        // Spread through the whole thickness of the disk, wherever the ship is.
        float s = position.z * 2.0 - 1.0;
        place.z = -sign(s) * thickness * log(max(1.0 - abs(s), 1e-5));
        away.z = place.z - camera.z;
      } else chance = exp(-abs(place.z) / thickness);
      float radius = length(place.xy);
      chance *= exp((${SUN_RADIUS_LY.toFixed(1)} - max(radius, 9000.0)) / ${SHAPE.diskScale.toFixed(1)}) * smoothstep(${SHAPE.edge.toFixed(1)}, ${(SHAPE.edge - 9000).toFixed(1)}, radius);
      float distance = length(away);
      float magnitude = magnitudeAt(kind.z, distance);
      float fromHome = magnitudeAt(kind.z, length(place - vec3(${SUN_RADIUS_LY.toFixed(1)}, 0.0, 0.0)));
      showStar(toView * away, magnitude, color);
      vColor *= smoothstep(${FAINTEST.toFixed(1)}, ${(FAINTEST - 1.5).toFixed(1)}, magnitude)
        * smoothstep(${limit.toFixed(1)}, ${(limit + 0.8).toFixed(1)}, fromHome)
        * smoothstep(0.5, 0.42, max(abs(away.x), abs(away.y)) / box)
        * smoothstep(0.0, 0.05, chance / ${richest.toFixed(1)} - kind.y);
      if (max(vColor.r, vColor.b) < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, uniforms);
  material.vertexColors = true;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  const axes = new THREE.Matrix3().set(...['x', 'y', 'z'].flatMap((row) => MODEL_AXES.map((axis) => axis[row])));

  return {
    points,
    count: seed.length / 3,
    update({ brightness }) {
      const place = toModel(view.cameraPosition());
      uniforms.camera.value.set(...place);
      CLASSES.forEach(({ box }, i) => {
        uniforms.shift.value[i].set(...place.map((value) => value / box - Math.floor(value / box)));
      });
      const q = view.camera.orientation;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(-q.x, -q.y, -q.z, q.w));
      uniforms.toView.value.setFromMatrix4(turn).multiply(axes);
      material.uniforms.brightness.value = brightness;
      material.uniforms.pixelRatio.value = view.size.pixelRatio;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
