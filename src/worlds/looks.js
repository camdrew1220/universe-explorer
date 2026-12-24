// How each world looks, and how true that look is. Pure data: no Three.js.
//
// albedo:   measured geometric albedo. `mean` is the average brightness of the
//           baked map, so the shader can scale the map to the real albedo.
// contrast: under 1 evens out maps whose contrast was stretched to show detail.
// vivid:    under 1 tones down maps whose color was stretched.
// relief:   under 1 softens slopes that were overdone when guessed from photos.
// tint:     color for maps stored in plain gray.
// widths:   largest baked color map and slope map, in pixels.
// surface:  'rock' (airless ground), 'cloud' (thick gas) or 'earth'.
// hazy:     how far daylight reaches past the day-night line of a cloudy world.
// air:      heights in km; optical depths straight up, for red, green and blue.
//           `veil` is a faint glow added around the edge, fading over `veilKm`.

const REAL = 'real';
const MODELED = 'modeled';

const USGS = 'The map is a mosaic of spacecraft photos.';
const GUESSED_RELIEF = 'Relief is estimated from the photos.';

export const LOOKS = Object.freeze({
  mercury: {
    surface: 'rock', albedo: 0.142, mean: 0.169, map: 4096, slopes: 4096, detail: 1, label: REAL,
    note: 'Photo map and terrain heights measured by MESSENGER. Color is close to what eyes would see.',
  },
  venus: {
    surface: 'cloud', albedo: 0.69, mean: 0.657, map: 4096, detail: 0.35, edge: [0.16, 0.24, 0.42], hazy: 0.16, label: MODELED,
    air: { topKm: 90, scaleKm: 5, scatter: [0.004, 0.004, 0.004], haze: 0.02, hazeKm: 4.5, hazeColor: [1, 0.86, 0.62], forward: 0.75, absorb: [0, 0.01, 0.03], glow: 0.05, veil: [0.17, 0.13, 0.075], veilKm: 90 },
    note: 'You are seeing the cloud tops, 65 km up, the way ultraviolet cameras show them: a dark sideways Y, bright collars near the poles and streaks swept by fast winds. The pattern is modeled on those pictures and is not a real day\'s clouds. To the human eye, Venus is much plainer: a nearly blank, pale yellow-white ball. The ground is never visible.',
  },
  earth: {
    surface: 'earth', albedo: 0.074, mean: 0.074, map: 4096, slopes: 2048, masks: 4096, detail: 0.6, label: REAL,
    air: { topKm: 100, scaleKm: 8.4, scatter: [0.040, 0.100, 0.262], haze: 0.03, hazeKm: 1.6, hazeColor: [1, 1, 1], forward: 0.76, glow: 0.12, veil: [0.035, 0.085, 0.20], veilKm: 75, absorb: [0.022, 0.034, 0.003] },
    note: 'Land, sea, clouds and city lights come from NASA satellites. The clouds are from another day, not live weather. City lights are shown much brighter than the eye would see beside sunlit ground, and the soft glow around the edge is wider than the real air.',
  },
  mars: {
    surface: 'rock', albedo: 0.17, mean: 0.09, map: 4096, slopes: 4096, detail: 1, label: REAL,
    air: { topKm: 64, scaleKm: 11, scatter: [0.0012, 0.0024, 0.006], haze: 0.14, hazeKm: 10, hazeColor: [1, 0.72, 0.46], forward: 0.7, absorb: [0, 0.002, 0.008] },
    note: 'Viking photo map with heights measured by laser from orbit. Color was adjusted toward what eyes would see. Dust in the air changes from week to week.',
  },
  jupiter: {
    surface: 'cloud', albedo: 0.538, mean: 0.356, map: 4096, detail: 1, edge: [0.10, 0.16, 0.26], label: MODELED,
    note: 'The cloud map comes from Cassini photos taken in 2000. Storms and bands have moved since then, and the finest streaks are filled in. The thin ring is real and shown brighter than the eye would see.',
  },
  saturn: {
    surface: 'cloud', albedo: 0.499, mean: 0.584, map: 4096, detail: 0.6, edge: [0.12, 0.18, 0.30], label: MODELED,
    note: 'Band colors come from spacecraft photos. Fine bands are filled in. The six-sided jet stream at the north pole is real, and drawn from Cassini measurements. Ring edges and gaps are measured; the finest ringlets are filled in. The planet’s shadow on the rings is where it really falls, with a trace of light added so that you can see the rings go on inside it.',
  },
  uranus: {
    surface: 'cloud', albedo: 0.488, mean: 0.636, contrast: 1.8, map: 2048, detail: 0.35, edge: [0.30, 0.18, 0.14], label: MODELED,
    note: 'Color and the bright polar cap follow telescope measurements. Cloud details are filled in. The dark, narrow rings are at their measured places and are shown brighter than the eye would see.',
  },
  neptune: {
    surface: 'cloud', albedo: 0.442, mean: 0.488, map: 2048, detail: 0.5, edge: [0.34, 0.20, 0.12], label: MODELED,
    note: 'Color follows recent measurements: Neptune is only a little bluer than Uranus. The dark spot and white clouds are in the style of what Voyager 2 and Hubble saw. The faint rings are shown brighter than the eye would see.',
  },
  pluto: {
    surface: 'rock', albedo: 0.52, mean: 0.237, contrast: 0.8, vivid: 0.55, tint: [1.025, 0.975, 0.89], map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    air: { topKm: 210, scaleKm: 50, scatter: [0.0010, 0.0017, 0.0032], haze: 0.007, hazeKm: 45, hazeColor: [0.55, 0.78, 1], forward: 0.8, absorb: [0, 0, 0] },
    note: 'New Horizons photo map and heights. The side that faces Charon was only seen from far away, so its fine detail is filled in. The far south was in winter darkness in 2015 and has never been seen, so all of it is filled in.',
  },
  ceres: {
    surface: 'rock', albedo: 0.09, mean: 0.292, contrast: 2.2, tint: [1.03, 1, 0.96], map: 4096, slopes: 4096, detail: 1, label: REAL,
    note: 'Photo map and heights measured by Dawn. The bright spots are salt deposits in Occator crater.',
  },
  moon: {
    surface: 'rock', albedo: 0.12, mean: 0.078, tint: [1.03, 0.995, 0.95], map: 4096, slopes: 4096, detail: 1, label: REAL,
    note: 'Photo map and heights measured by Lunar Reconnaissance Orbiter.',
  },
  phobos: {
    surface: 'rock', albedo: 0.071, mean: 0.426, map: 2048, slopes: 2048, shape: true, detail: 1, label: REAL,
    note: 'Viking photo map on the shape measured by Mars Express. Fine relief is estimated from the photos.',
  },
  deimos: {
    surface: 'rock', albedo: 0.068, mean: 0.473, map: 1024, slopes: 1024, shape: true, detail: 1, label: MODELED,
    note: 'Size, overall shape and brightness are measured. The surface is a stand-in, because no free map was available.',
  },
  io: {
    surface: 'rock', albedo: 0.63, mean: 0.35, contrast: 1.2, vivid: 0.85, tint: [1.07, 0.975, 0.92], map: 4096, slopes: 2048, detail: 0.6, label: REAL,
    note: `${USGS} It is from Galileo and Voyager. Volcanoes have changed parts of it since. ${GUESSED_RELIEF}`,
  },
  europa: {
    surface: 'rock', albedo: 0.67, mean: 0.416, contrast: 1.15, map: 4096, slopes: 2048, detail: 0.5, label: REAL,
    note: `${USGS} It is from Galileo and Voyager. The brown tint is added to match color photos. ${GUESSED_RELIEF}`,
  },
  ganymede: {
    surface: 'rock', albedo: 0.43, mean: 0.274, contrast: 1, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Galileo and Voyager, with color adjusted toward natural. ${GUESSED_RELIEF}`,
  },
  callisto: {
    surface: 'rock', albedo: 0.17, mean: 0.14, map: 4096, slopes: 2048, detail: 0.8, label: REAL,
    note: `${USGS} It is from Galileo and Voyager. The tint is added to match color photos. ${GUESSED_RELIEF}`,
  },
  mimas: {
    surface: 'rock', albedo: 0.96, mean: 0.218, tint: [1.01, 1, 0.98], contrast: 0.4, relief: 0.6, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Cassini. A few blurry places have filled-in detail. ${GUESSED_RELIEF}`,
  },
  enceladus: {
    surface: 'rock', albedo: 1.0, mean: 0.216, contrast: 0.7, map: 4096, slopes: 2048, detail: 0.5, plumes: true, label: REAL,
    note: `${USGS} It is from Cassini, with its boosted color toned down. ${GUESSED_RELIEF} Water jets do rise from the south pole; their shapes here are modeled and brightened.`,
  },
  tethys: {
    surface: 'rock', albedo: 0.98, mean: 0.229, contrast: 0.7, vivid: 0.7, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Cassini, with its boosted color toned down. ${GUESSED_RELIEF}`,
  },
  dione: {
    surface: 'rock', albedo: 0.9, mean: 0.243, contrast: 0.9, vivid: 0.4, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Cassini, with its boosted color toned down. ${GUESSED_RELIEF}`,
  },
  rhea: {
    surface: 'rock', albedo: 0.85, mean: 0.194, contrast: 0.7, vivid: 0.4, relief: 0.7, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Cassini, with its boosted color toned down. ${GUESSED_RELIEF}`,
  },
  titan: {
    surface: 'cloud', albedo: 0.22, mean: 0.554, map: 1024, edge: [0.16, 0.30, 0.48], hazy: 0.14, label: MODELED,
    air: { topKm: 340, scaleKm: 75, scatter: [0.003, 0.006, 0.013], haze: 0.10, hazeKm: 42, hazeColor: [1, 0.60, 0.22], forward: 0.5, absorb: [0, 0, 0], glow: 0.35 },
    note: 'The orange haze hides the ground from human eyes, as it does here. Haze height and color follow Cassini measurements. This blank look is what a visitor would see.',
  },
  iapetus: {
    surface: 'rock', albedo: 0.26, mean: 0.193, contrast: 0.85, map: 4096, slopes: 2048, detail: 0.7, label: REAL,
    note: `${USGS} It is from Cassini. One side really is as dark as coal and the other as bright as snow. ${GUESSED_RELIEF}`,
  },
  miranda: {
    surface: 'rock', albedo: 0.32, mean: 0.502, map: 2048, slopes: 2048, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in: it has the strange ridged ovals Voyager 2 saw, but not their exact shapes. The north has never been seen, so it is invented in the same style.',
  },
  ariel: {
    surface: 'rock', albedo: 0.53, mean: 0.497, map: 2048, slopes: 2048, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in, with canyons like those Voyager 2 saw. The north has never been seen, so it is invented in the same style.',
  },
  umbriel: {
    surface: 'rock', albedo: 0.26, mean: 0.490, map: 2048, slopes: 2048, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in, with the bright ring in Wunda crater that Voyager 2 saw. The north has never been seen, so it is invented in the same style.',
  },
  titania: {
    surface: 'rock', albedo: 0.35, mean: 0.493, map: 2048, slopes: 2048, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in, with canyons like those Voyager 2 saw. The north has never been seen, so it is invented in the same style.',
  },
  oberon: {
    surface: 'rock', albedo: 0.31, mean: 0.484, map: 2048, slopes: 2048, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in, with dark-floored craters like those Voyager 2 saw. The north has never been seen, so it is invented in the same style.',
  },
  proteus: {
    surface: 'rock', albedo: 0.096, mean: 0.485, map: 2048, slopes: 2048, shape: true, detail: 1, label: MODELED,
    note: 'Size and brightness are measured. The surface is a stand-in, with the one great crater that Voyager 2 saw.',
  },
  triton: {
    surface: 'rock', albedo: 0.76, mean: 0.431, contrast: 1.35, map: 4096, slopes: 2048, detail: 0.6, label: REAL,
    air: { topKm: 26, scaleKm: 12, scatter: [0.0004, 0.0008, 0.0018], haze: 0.003, hazeKm: 9, hazeColor: [0.8, 0.9, 1], forward: 0.7, absorb: [0, 0, 0] },
    note: `${USGS} It is from Voyager 2, with color adjusted toward natural. The far north was dark then and is filled in, and so is fine detail where the photos are blurry. ${GUESSED_RELIEF}`,
  },
  charon: {
    surface: 'rock', albedo: 0.41, mean: 0.227, contrast: 1, relief: 0.65, map: 4096, slopes: 2048, detail: 0.8, label: REAL,
    note: `New Horizons photo map. The far south was in darkness and is filled in, and so is fine detail on the side that faces Pluto. ${GUESSED_RELIEF}`,
  },
});

export const SUN_NOTE = 'Size and place are measured. Sunspots, streamers and loops are modeled, not today\'s real ones. Up close the view is dimmed and tinted like a solar telescope\'s: the true Sun is white and blinding.';
export const CLOSE_NOTE = 'You are closer than the map can show, so the finest detail is filled in.';
export const BELT_NOTE = 'The belt overlay shows where asteroids and icy bodies really gather. The dots are examples, not real objects, and are far too close together.';

/**
 * Brightness used on screen for a measured albedo. Eyes adapt, so the brightest
 * ice is held a little below the point where the picture would turn plain white.
 * The order never changes, and dark worlds stay dark.
 */
export const shownAlbedo = (albedo) => 0.4 * albedo ** 0.65;

/** Picks the largest baked width that is useful at this size on screen. */
export function wantedWidth(largest, limit, radiusPx) {
  const needed = radiusPx < 1.2 ? 0 : radiusPx < 110 ? 1024 : radiusPx < 260 ? 2048 : 4096;
  return Math.min(largest, limit, needed);
}

/** True when one map pixel covers more than three screen pixels at the center. */
export const isMagnified = (mapWidth, radiusPx) => (radiusPx * 2 * Math.PI) / mapWidth > 3;
