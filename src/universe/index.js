// The universe beyond the Milky Way. See "The universe" in CLAUDE.md for who owns what in here.
//
// The files with the galaxies are fetched only once the first page has settled, or the ship sets off.
// Inside our galaxy the eye is used to the light of its stars, so only the few brightest galaxies
// show, faintly. As the Milky Way shrinks behind the ship the eye adapts, and the rest come out.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, KM_PER_MPC, displacementKm, toFrame } from '../core/frames.js';
import { LEFT_GALAXY_LY } from '../core/navigation.js';
import { mpcToLy } from '../core/cosmology.js';
import { loadPicture } from '../engine/pictures.js';
import { getQuality } from '../engine/quality.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { length, normalize } from '../core/vec3.js';
import { decodeCatalog, decodeSky, decodeSurvey, decodeWeb } from './catalog.js';
import { lookAround, makeList, radiusByte, sortIntoCells } from './census.js';
import { mapShare } from '../sky/handover.js';
import { createField, magnitudeByte } from './field.js';
import { createIslands } from './islands.js';
import { portraitOf } from './portraits.js';
import { SPOTS } from './places/spots.js';
import { createVeil } from './veil.js';

const PORTRAITS_URL = new URL('../../assets/galaxies/portraits.webp', import.meta.url).href;
const LY_PER_MPC = mpcToLy(1);
const LEVELS = { // by the quality level's star count
  9000: { limit: 14, deep: 9000 }, 41000: { limit: 14.6, deep: 24000 }, 118000: { limit: 15.2, deep: 60000 },
};
const HOME_LIMIT = 12.4; // the faintest seen from inside our galaxy
const HOME_EXPOSURE = 0.5;
const EXPOSURE = 5;
const QUIET = 0.48; // how much fainter the field is beyond the wall
const SETTLE_SECONDS = 9;
const CLEARING_RADII = 5; // around a place of its own, nothing is filled in
const PASSING = [60, 200]; // megaparsecs a second at which single galaxies pass too fast to see
const AHEAD_SECONDS = 0.25;
const PIECE = 9e6; // each slice of a look around takes a few milliseconds, so one a frame (engine/work.js)

const fetchFile = async (name) => {
  const response = await fetch(new URL(`../../assets/universe/${name}`, import.meta.url));
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.arrayBuffer();
};
const smooth = (from, to, x) => THREE.MathUtils.smoothstep(from === to ? 0 : (x - from) / (to - from), 0, 1);

const BETWEEN = Object.freeze({
  label: 'real',
  note: 'About 350,000 galaxies here are at their measured places, from the DESI survey and the NGC and IC catalogs. '
    + 'Where no survey has looked, where our own galaxy blocks the view, and farther out than surveys reach, the pattern goes on with Modeled ones. '
    + 'They are shown far brighter than your eyes would see them.',
});
const FILLED_IN = Object.freeze({
  label: 'modeled',
  note: 'No survey has mapped the galaxies around you well enough. Their number, sizes and pattern of threads and empty bubbles '
    + 'follow a simulation that matches the parts that are mapped.',
});
const MAPPED_MPC = 700; // measured galaxies grow sparse beyond this

export function createUniverse(ctx) {
  const { view, atlas, flight, settings, events, work, galaxy } = ctx;
  const layer = view.addLayer({ name: 'universe', order: -10, near: 0.1, far: 1000, kmPerUnit: KM_PER_LIGHT_YEAR, flat: true });
  const veil = createVeil(ctx, () => galaxy.milkyWay.map);
  const field = createField(ctx, veil);
  const islands = createIslands(ctx, layer, veil);
  layer.scene.add(field.object);
  // Galaxies with pictures of their own, and the empty space around them.
  const named = [...atlas.places.filter(({ extragalactic, galaxy: look, drawn }) => look && (extragalactic ? drawn : true)), ...SPOTS];
  const clearings = atlas.places.filter(({ extragalactic, drawn }) => extragalactic && drawn).map((place) => {
    const { x, y, z } = toFrame(place.position, 'universe');
    return [x, y, z, (place.radiusKm / KM_PER_MPC) * (place.clearing ?? CLEARING_RADII)];
  });

  const level = () => LEVELS[getQuality(settings).starCount] ?? LEVELS[41000];
  const applyQuality = () => { field.setDeep(level().deep); last = null; };
  let last = null; // the newest look around: where, and how far it holds
  let spare = null;
  let looking = false;
  let sky = null;
  const herds = [];
  let loading = null;
  let settled = 0;
  let calm = 1;
  let eye = [0, 0, 0];

  const run = (name, generator) => {
    let result;
    return work.add(name, (function* () {
      while (true) {
        const { value, done } = generator.next();
        if (done) { result = value; return; }
        yield PIECE;
      }
    })()).then(() => result);
  };
  /** The bright galaxies first, because they show from home; the rest are only needed out there. */
  async function load() {
    const [near, mask, portraits] = await Promise.all([fetchFile('catalog.bin'), fetchFile('sky.bin'), loadPicture({ renderer: view.renderer, work }, PORTRAITS_URL)]);
    field.setPortraits(portraits);
    sky = decodeSky(mask);
    veil.setSky(sky.dust);
    herds.push(await run('catalog', sortIntoCells(decodeCatalog(near))));
    await lookNow();
    const [survey, web] = await Promise.all([fetchFile('survey.bin'), fetchFile('web.bin')]);
    const measured = await run('survey', decodeSurvey(survey));
    const filled = await run('web', decodeWeb(web));
    herds.push(await run('survey', sortIntoCells(measured)), await run('web', sortIntoCells(filled, 400)));
    last = null;
  }

  async function lookNow(ahead = [0, 0, 0], reach = 10) {
    if (looking) return;
    looking = true;
    const at = eye.map((value, k) => value + ahead[k]);
    last = { at, reach };
    const { limit } = level();
    const target = spare?.room >= ROOM[limit] ? spare : makeList(ROOM[limit]);
    try {
      await run('look around', lookAround(target, herds, { eye: at, reach, limit, limitToward: sky.limitToward, clearings }));
      spare = shown;
      shown = target;
      field.setList(target);
    } finally { looking = false; }
  }
  let shown = null;
  applyQuality();
  events.on('settings:changed', ({ key }) => { if (key === 'quality') applyQuality(); });
  events.on('title:started', () => { layer.scene.visible = false; });

  /** How used the eye is to the dark, 0 beside the stars of a galaxy to 1 between them. */
  const adapted = (radii) => smooth(Math.log(1.3), Math.log(24), Math.log(Math.max(radii, 1e-3)));

  const before = { x: 0, y: 0, z: 0 };
  let started = false;
  return {
    layer,
    /** Settles when the galaxies around the ship are on screen. For pictures and checks. */
    async whenReady() {
      loading ??= load();
      await loading;
      while (looking || !last || !holds()) {
        if (!looking) await lookNow();
        else await new Promise((resolve) => { setTimeout(resolve, 0); });
      }
      await ctx.galaxy.whenReady(); // a galaxy drawn in full is one of its scenes
    },
    /** The label for open space between the galaxies, or null inside our own. */
    get accuracy() { return Math.hypot(...eye) < LEFT_GALAXY_LY / LY_PER_MPC ? null : Math.hypot(...eye) < MAPPED_MPC ? BETWEEN : FILLED_IN; },
    /** The galaxies with measured places, as columns, once they are loaded, or null. For the map. */
    get measured() { return herds.length > 1 ? herds.slice(0, 2).map(({ herd }) => herd) : null; },
    islands,
    field,
    update(frame) {
      layer.scene.visible = true;
      const at = toFrame(view.cameraPosition(), 'universe');
      const moved = started ? [at.x - before.x, at.y - before.y, at.z - before.z] : [0, 0, 0];
      started = true;
      Object.assign(before, { x: at.x, y: at.y, z: at.z });
      eye = [at.x, at.y, at.z];
      const { state } = flight;
      const target = state.targetId ? atlas.get(state.targetId) : null;
      settled += frame.dt;
      if (!loading && (settled > SETTLE_SECONDS || target?.extragalactic || state.speedKmS > LIGHT_SPEED_KM_S * 1e7 || Math.hypot(...eye) > 0.02)) {
        loading = load().catch((error) => { console.error('The galaxies did not load.', error); });
      }

      const speed = frame.dt > 0 ? Math.hypot(...moved) / frame.dt : 0;
      calm = 1 - smooth(PASSING[0], PASSING[1], speed);
      if (herds.length && !looking && calm > 0) {
        const reach = Math.min(60, Math.max(8, speed * 0.6));
        const velocity = frame.dt > 0 ? moved.map((value) => (value / frame.dt) * AHEAD_SECONDS) : [0, 0, 0];
        const far = last ? Math.hypot(...eye.map((value, k) => value - last.at[k])) : Infinity;
        if (far > last?.reach * 0.55 || !last || last.reach > 40 && speed < 5) lookNow(velocity, reach);
      }

      veil.update();
      islands.update(frame);
      // The eye gets used to the brightest galaxy nearby, whichever it is. A telescope gathers light for it.
      let dark = 1;
      const gathered = state.telescope ? smooth(Math.log(2), Math.log(40), Math.log(state.telescope.power)) : 0;
      const cards = [];
      const mapped = mapShare(atlas.lyFromHome(view.cameraPosition()));
      for (const place of named) {
        const km = displacementKm(view.cameraPosition(), place.position);
        const radii = length(km) / place.radiusKm;
        dark = Math.min(dark, adapted(radii));
        let share = place.id === 'milky-way' ? galaxy.milkyWay.spotShare : islands.spotShare(place);
        if (place.galaxy.inSkyMap) share *= 1 - mapped; // Gaia's map of the sky holds it already
        if (share > 0) cards.push({ place: [km.x, km.y, km.z].map((value) => value / KM_PER_MPC), share, portrait: place.id === 'milky-way' ? undefined : portraitOf(place, km), ...lookOf(place) });
      }
      // On The Last Journey the universe as it is today gives way to older light, and comes back.
      const { lights, phase, time } = ctx.journey;
      dark = Math.max(dark, gathered, phase === 'out' ? smooth(3, 6.5, time) : 0); // it has turned away from the galaxy it was at
      const today = lights.today * (1 - QUIET * lights.beyond);
      const { limit } = level();
      field.update({
        eye, calm, named: cards, exposure: ctx.sky.dimming * THREE.MathUtils.lerp(HOME_EXPOSURE, EXPOSURE, dark) * today, limit: THREE.MathUtils.lerp(HOME_LIMIT, limit, dark ** 0.7) + (state.telescope ? 5 * Math.log10(state.telescope.power) : 0),
      });
    },
  };

  function holds() { return Math.hypot(...eye.map((value, k) => value - last.at[k])) < last.reach; }
}

const ROOM = { 14: 90000, 14.6: 190000, 15.2: 380000 };

const looks = new Map();
/** The columns that field.js draws from, for a place in the atlas. */
function lookOf(place) {
  if (!looks.has(place.id)) {
    const { magnitude, redness, up, shapeless = false, luck = shapeless ? -1 : 0.6 } = place.galaxy;
    const axis = normalize(up);
    looks.set(place.id, {
      axis: [Math.round(axis.x * 127), Math.round(axis.y * 127), Math.round(axis.z * 127), Math.round(luck * 127)],
      look: [magnitudeByte(magnitude), Math.round(redness * 255), radiusByte(place.radiusKm / KM_PER_MPC), 0],
    });
  }
  return looks.get(place.id);
}
