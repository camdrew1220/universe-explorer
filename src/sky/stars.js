// Real stars, each in its own place in space. From home this is the sky we know; as the
// ship travels, near stars slide past and far ones hardly move. They do not twinkle: that
// comes from Earth's air, and there is none out here.
//
// Positions reach the GPU relative to a nearby center in light-years, worked out in double
// precision. The center follows the ship whenever it is slow enough to notice, so a star
// you creep up on never shakes.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../core/frames.js';
import { dot, length, normalize } from '../core/vec3.js';
import { getQuality } from '../engine/quality.js';
import { AU_KM } from '../core/units.js';
import { SUN_BECOMES_STAR_AU, SUN_DISK_PX } from './handover.js';
import { UNKNOWN_LY, decodeDistances, decodeStars, starColor } from './star-catalog.js';
import { ABSOLUTE_LY, createStarMaterial } from './star-look.js';

const STARS_URL = new URL('../../assets/sky/stars.bin', import.meta.url);
const DISTANCES_URL = new URL('../../assets/sky/star-distances.bin', import.meta.url);
const SAME_STAR = Math.cos((0.03 * Math.PI) / 180); // how far a star in the atlas may be from its catalog place
const CENTER_REACH_LY = 0.25;
const CREEP_LY = 0.02; // per frame; faster than this nobody can see a star shake

const load = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Star catalog: HTTP ${response.status}`);
  return response.arrayBuffer();
};
const AU_LY = (au) => ((au * AU_KM) / KM_PER_LIGHT_YEAR).toFixed(7);
const absoluteMagnitude = (magnitude, ly) => magnitude - 5 * Math.log10(ly / ABSOLUTE_LY);

export function createStars({ view, atlas, settings, events }) {
  const sun = atlas.get('sun');
  const geometry = new THREE.BufferGeometry();
  const material = createStarMaterial(`
    attribute float absolute;
    attribute float sunSize; // radius in light-years of a star that is drawn as a disk up close, or -1 for our Sun
    uniform float focal; // pixels per radian
    void main() {
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      float away = length(seen.xyz);
      showStar(seen.xyz, magnitudeAt(absolute, away), color);
      if (sunSize > 0.0) vColor *= 1.0 - smoothstep(${SUN_DISK_PX.start.toFixed(1)}, ${SUN_DISK_PX.end.toFixed(1)}, sunSize / away * focal);
      if (sunSize < 0.0) vColor *= smoothstep(${AU_LY(SUN_BECOMES_STAR_AU.start)}, ${AU_LY(SUN_BECOMES_STAR_AU.end)}, away);
    }`, { focal: { value: 1000 } });
  material.vertexColors = true;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  points.visible = false;

  let stars = null; // { count, suns, places: Float64Array, ... } in light-years from the Sun
  const center = { x: 0, y: 0, z: 0 };
  let before = null;

  const applyQuality = () => { if (stars) geometry.setDrawRange(0, stars.suns + getQuality(settings).starCount); };
  events.on('settings:changed', ({ key }) => { if (key === 'quality') applyQuality(); });

  /** Atlas stars come first, so every quality level draws them, then the catalog without them. */
  function arrange(catalog, distances) {
    const claimed = new Map(); // catalog index to atlas star
    const suns = atlas.stars.map((body) => {
      const offset = displacementKm(sun.position, body.position);
      const ly = length(offset) / KM_PER_LIGHT_YEAR;
      const direction = normalize(offset);
      let best = null;
      if (ly > 0) {
        for (let i = 0; i < catalog.count; i++) {
          if (Math.abs(catalog.magnitudes[i] - body.star.magnitude) > 0.7 || claimed.has(i)) continue;
          const [x, y, z] = catalog.directions.subarray(i * 3, i * 3 + 3);
          const cosine = dot(direction, { x, y, z }) / Math.hypot(x, y, z);
          if (cosine > SAME_STAR && (!best || cosine > best.cosine)) best = { i, cosine };
        }
        if (best) claimed.set(best.i, body);
      }
      return { body, ly, direction, index: best?.i };
    });
    const count = catalog.count - claimed.size + suns.length;
    const places = new Float64Array(count * 3);
    const absolute = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const sunSize = new Float32Array(count);
    let n = 0;
    const put = (x, y, z, magnitude, tint, size) => {
      places.set([x, y, z], n * 3);
      absolute[n] = magnitude;
      colors.set(tint, n * 3);
      sunSize[n] = size;
      n += 1;
    };
    for (const { body, ly, direction, index } of suns) {
      const { x, y, z } = direction;
      if (body === sun) put(0, 0, 0, 4.83, starColor(0.65), -1);
      else {
        const found = index !== undefined;
        put(x * ly, y * ly, z * ly, absoluteMagnitude(found ? catalog.magnitudes[index] : body.star.magnitude, ly),
          found ? catalog.colors.subarray(index * 3, index * 3 + 3) : starColor(body.star.colorIndex), body.radiusKm / KM_PER_LIGHT_YEAR);
      }
    }
    for (let i = 0; i < catalog.count; i++) {
      if (claimed.has(i)) continue;
      const [x, y, z] = catalog.directions.subarray(i * 3, i * 3 + 3);
      const ly = distances ? distances.ly[i] : UNKNOWN_LY;
      const each = ly / Math.hypot(x, y, z);
      put(x * each, y * each, z * each, absoluteMagnitude(catalog.magnitudes[i], ly), catalog.colors.subarray(i * 3, i * 3 + 3), 0);
    }
    stars = { count, suns: suns.length, places };
    const near = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    near.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', near);
    geometry.setAttribute('absolute', new THREE.BufferAttribute(absolute, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('sunSize', new THREE.BufferAttribute(sunSize, 1));
    recenter(center);
    applyQuality();
    points.visible = true;
  }

  function recenter({ x, y, z }) {
    Object.assign(center, { x, y, z });
    const { array } = geometry.getAttribute('position');
    const { places } = stars;
    for (let i = 0; i < array.length; i += 3) {
      array[i] = places[i] - x;
      array[i + 1] = places[i + 1] - y;
      array[i + 2] = places[i + 2] - z;
    }
    geometry.getAttribute('position').needsUpdate = true;
  }

  const catalog = load(STARS_URL).then(decodeStars);
  const ready = catalog.then((found) => { if (!stars) arrange(found, null); });
  // Without their distances the stars still make the right sky from home, so nothing waits for them.
  const distancesReady = Promise.all([catalog, load(DISTANCES_URL)]).then(([found, buffer]) => arrange(found, decodeDistances(buffer)));

  return {
    points,
    /** Settles when the stars are on screen, and `distancesReady` when each is in its place in space. */
    ready,
    distancesReady,
    update(dimming, pixelRatio, power = 1) {
      material.uniforms.gathered.value = 1.3 * Math.log10(power); // a hint of it: any more would turn them all white
      material.uniforms.brightness.value = dimming;
      material.uniforms.pixelRatio.value = pixelRatio;
      material.uniforms.focal.value = view.focalPx();
      if (!stars) return;
      const camera = displacementKm(sun.position, view.cameraPosition());
      for (const axis of ['x', 'y', 'z']) camera[axis] /= KM_PER_LIGHT_YEAR;
      const gap = (a) => Math.hypot(camera.x - a.x, camera.y - a.y, camera.z - a.z);
      const moved = before ? gap(before) : 0;
      before = camera;
      if (gap(center) > CENTER_REACH_LY && moved < CREEP_LY) recenter(camera);
      points.position.set(center.x - camera.x, center.y - camera.y, center.z - camera.z);
    },
  };
}
