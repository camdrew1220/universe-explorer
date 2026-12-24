// How each star looks up close. Size, color and brightness are measured (places/stars.js);
// the patterns are Modeled, from what is known about stars of each kind.
//
// cells:   how many cells of rising gas fit across the star's radius
// churn:   how strongly bright and dark patches differ
// spots:   0 to 1, how much of the surface dark spots cover
// corona:  brightness of the thin glow around it, `reach` how far it goes, in radii
// flares:  arches and flames at the edge
// poles:   how much hotter the poles are than the middle, as a share; `flat` is polar over
//          equatorial radius and `axis` { ra, dec } where its pole points
// lumpy:   an uneven outline and plumes, for swollen stars
// glare:   how strong the color of its glare is, where 1 is true; see `glareTint` in src/sky/star-catalog.js

const DWARF = { cells: 34, churn: 0.8, spots: 0.35, corona: 1, reach: 4, flares: 0.8 };
const HOT = { cells: 12, churn: 0.17, spots: 0, corona: 0.28, reach: 4, flares: 0 };

export const SUN_LOOKS = Object.freeze({
  proxima: { cells: 22, churn: 1, spots: 0.8, corona: 1.5, reach: 5, flares: 1.6 },
  'alpha-centauri-a': { ...DWARF, cells: 30 },
  'alpha-centauri-b': { ...DWARF, cells: 38, spots: 0.5 },
  barnard: { cells: 24, churn: 0.7, spots: 0.35, corona: 0.6, reach: 4, flares: 0.4 },
  'sirius-a': { ...HOT },
  'sirius-b': { ...HOT, cells: 3, churn: 0.02, corona: 0.5, reach: 3 },
  vega: { ...HOT, poles: 0.10, flat: 0.887, axis: { ra: 279.6, dec: 44 } }, // seen almost pole-on from Earth
  polaris: { cells: 9, churn: 0.42, spots: 0.3, corona: 0.7, reach: 5, flares: 0.3 },
  betelgeuse: { cells: 2.1, churn: 1.6, spots: 0, corona: 1.3, reach: 6, flares: 0.4, lumpy: 1, glare: 3.8 },
  rigel: { cells: 5, churn: 0.32, spots: 0, corona: 0.6, reach: 6, flares: 0, lumpy: 0.25 },
  'trappist-1': { cells: 20, churn: 0.9, spots: 0.7, corona: 0.9, reach: 4, flares: 1 },
});
export const PLAIN_SUN = Object.freeze(DWARF);
