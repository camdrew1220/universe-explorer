// Light from home: when the light now passing the ship left Earth, and what people were doing
// then. Pure. Only facts that historians and archaeologists agree on, each worded so that it
// holds for its whole span. Dates in prehistory are rounded.

import { lookbackYears } from '../core/cosmology.js';

/** Years before the year 1, counted the way astronomers do: 1 BC is year 0. */
const bc = (year) => 1 - year;
const ago = (years) => 2000 - years;

/** [first year, what was going on], oldest first. Each one holds until the next begins. */
export const HISTORY = Object.freeze([
  [-Infinity, 'Our own species did not exist yet. Earlier kinds of humans were using stone tools.'],
  [ago(300000), 'The first people of our own species were living in Africa.'],
  [ago(130000), 'Our species lived mostly in Africa, while Neanderthals lived in Europe and western Asia.'],
  [ago(100000), 'People in southern Africa were carving patterns into ochre, some of the oldest art known.'],
  [ago(73000), 'People were spreading out of Africa and across Asia.'],
  [ago(50000), 'People had crossed the sea to Australia, and Neanderthals still lived in Europe.'],
  [ago(45000), 'People had reached Europe, where the last Neanderthals still lived.'],
  [ago(39000), 'The Neanderthals were gone, and people were painting caves and playing bone flutes.'],
  [ago(27000), 'It was the height of the ice age. Ice covered much of North America and northern Europe.'],
  [ago(20500), 'It was the ice age, and artists were painting animals on cave walls in France and Spain.'],
  [ago(16500), 'The great ice sheets were melting, and people were spreading through the Americas.'],
  [bc(9400), 'The first farmers were at work in southwest Asia.'],
  [bc(7000), 'Farming was spreading, and some villages had thousands of people.'],
  [bc(5000), 'People were learning to work copper, and farming was spreading across Europe.'],
  [bc(4000), 'The first cities were growing in Mesopotamia.'],
  [bc(3300), 'The first writing was appearing in Mesopotamia and Egypt.'],
  [bc(2950), 'Pharaohs ruled Egypt, and people had begun to build Stonehenge.'],
  [bc(2500), 'The Great Pyramid stood in Egypt, and large cities lined the Indus River.'],
  [bc(1900), 'Babylon was growing into a great city.'],
  [bc(1500), 'Pharaohs of Egypt were being buried in the Valley of the Kings.'],
  [bc(1100), 'Iron tools were spreading, and Phoenician sailors were trading around the Mediterranean.'],
  [bc(750), 'Greek cities were spreading around the Mediterranean.'],
  [bc(500), 'Classical Greece was flourishing, and Athens was governed by its citizens.'],
  [bc(323), 'Alexander the Great had died, and his generals were dividing his empire.'],
  [bc(202), 'Rome was becoming the great power of the Mediterranean, and the Han dynasty ruled China.'],
  [bc(27), 'Rome had just become an empire.'],
  [25, 'Rome ruled the lands around the Mediterranean, and the Han dynasty ruled China.'],
  [220, 'The Roman Empire was struggling to hold together.'],
  [476, 'The western Roman Empire had fallen, and Maya cities were thriving in Central America.'],
  [618, 'The Tang dynasty ruled China, and Maya cities were thriving in Central America.'],
  [800, 'Scholars in Baghdad were advancing mathematics and astronomy.'],
  [960, 'The Song dynasty ruled China, and Norse sailors were exploring the North Atlantic.'],
  [1054.5, 'Astronomers in China had recorded the exploding star that made the Crab Nebula.'],
  [1100, 'Great stone cathedrals were rising in Europe.'],
  [1215, 'The Mongols were building an empire that would reach across Asia.'],
  [1300, 'Mechanical clocks were starting to appear in European towns.'],
  [1352, 'The Black Death had swept across Europe, Asia and North Africa.'],
  [1450, 'Printing with movable type was new in Europe, and the Inca empire was growing in the Andes.'],
  [1492.8, 'Ships from Europe were beginning to cross the Atlantic to the Americas.'],
  [1543.4, 'Copernicus had put the Sun at the center, and nobody had yet aimed a telescope at the sky.'],
  [1609.9, 'Astronomers were aiming the first telescopes at the sky.'],
  [1687.5, 'Isaac Newton had published his laws of motion and gravity.'],
  [1776.5, 'The United States was a new nation, and steam engines were changing how people worked.'],
  [1804, 'The first steam locomotives were being built.'],
  [1840, 'Railroads and the telegraph were spreading.'],
  [1880, 'Electric light was coming to cities.'],
  [1904, 'The first airplanes were flying.'],
  [1914.6, 'The First World War was being fought.'],
  [1918.9, 'The First World War was over, and the first radio stations were going on the air.'],
  [1925, 'Edwin Hubble had shown that other galaxies lie far beyond our own.'],
  [1939.7, 'The Second World War was being fought.'],
  [1945.7, 'The world was rebuilding after the Second World War.'],
  [1957.8, 'The space age had begun, and people were getting ready to go to the Moon.'],
  [1969.55, 'People were walking on the Moon.'],
  [1972.97, 'The last people to walk on the Moon had come home.'],
  [1981.3, 'Space shuttles were flying, and the Voyagers were exploring the outer planets.'],
  [1989.7, 'The Cold War was ending.'],
  [1990.4, 'The Hubble Space Telescope had just begun its work.'],
  [1995.8, 'The web was new, and astronomers had just found the first planets of other Sun-like stars.'],
  [2000.9, 'People had begun to live aboard the International Space Station.'],
  [2007.5, 'Smartphones were spreading around the world.'],
  [2012.7, 'The Curiosity rover had begun to explore Mars.'],
  [2015.55, 'People had just had their first close look at Pluto, from the New Horizons spacecraft.'],
  [2020.25, 'The COVID-19 pandemic was changing daily life everywhere.'],
  [2022.55, 'The Webb telescope had begun to send home its pictures.'],
  [2025, 'People were living aboard the International Space Station, and rovers were at work on Mars.'],
]);

const DAY_MS = 86400000;
const YEAR_DAYS = 365.25;

/** The date as a year and a fraction. */
export function yearOf(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return date.getUTCFullYear() + (date.getTime() - start) / DAY_MS / YEAR_DAYS;
}

const roundTo = (value, step) => Math.round(value / step) * step;
const digits = (value) => value.toLocaleString('en-US');
const ROUGH_FROM_LY = 100; // farther than this, distances themselves are a little uncertain
const roundingAt = (lightYears) => (lightYears < 300 ? 1 : lightYears < 10000 ? 10 : 100);

/** "in 2001", "around 680", "around 24,600 BC": no more exact than the distance deserves. */
export function formatYear(year, lightYears) {
  const step = roundingAt(lightYears);
  const word = lightYears < ROUGH_FROM_LY ? 'in' : 'around';
  if (year >= 1) return `${word} ${step === 1 ? Math.floor(year) : Math.max(1, roundTo(year, step))}${year < 1000 ? ' AD' : ''}`;
  const before = Math.max(1, roundTo(1 - Math.floor(year), step));
  return `${word} ${before >= 10000 ? digits(before) : before} BC`;
}

const HISTORY_FROM_YEARS = 3e6; // the oldest stone tools; HISTORY says nothing about earlier times
const LARGE = [[1e9, 'billion'], [1e6, 'million']];

/** "4 years ago", "about 1,340 years ago", "about 66 million years ago". @param lightYears how far light came, one a year */
export function formatYearsAgo(lightYears) {
  for (const [size, name] of LARGE) {
    if (lightYears >= size) return `about ${Number((lightYears / size).toPrecision(lightYears / size < 100 ? 2 : 3))} ${name} years ago`;
  }
  if (lightYears < 1.05) return `${Math.max(1, Math.round(lightYears * 12))} months ago`;
  if (lightYears < 10) return `${lightYears.toFixed(1)} years ago`;
  return `${lightYears < ROUGH_FROM_LY ? '' : 'about '}${digits(roundTo(lightYears, roundingAt(lightYears)))} years ago`;
}

/**
 * When the light now reaching a place left Earth. Far away that is less long ago than the distance
 * suggests (core/cosmology.js). `when` and `event` are empty for times before HISTORY begins.
 * @param distanceLy from home, @param date today's
 */
export function lightFromHome(distanceLy, date) {
  const lightYears = lookbackYears(distanceLy);
  const year = yearOf(date) - lightYears;
  if (lightYears > HISTORY_FROM_YEARS) return { year, ago: formatYearsAgo(lightYears), when: '', event: '' };
  const [, event] = HISTORY.findLast(([from]) => from <= year);
  return { year, ago: formatYearsAgo(lightYears), when: formatYear(year, lightYears), event };
}
