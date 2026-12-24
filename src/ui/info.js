// The fact card for a place, and what is real about it.

import { buildCard, buildPlaceCard, kindOf } from './body-facts.js';
import { MOON_COUNT_DATE } from './facts.js';
import { h, key, setHidden, truthMark } from './dom.js';
import { lightFromHome } from './history.js';
import { KM_PER_LIGHT_YEAR, distanceKm } from '../core/frames.js';
import { currentPlace } from './place.js';

export const HONEST_NOTES = Object.freeze([
  ['Sizes and distances are true.', 'Nothing is enlarged or moved closer. That is why most worlds look like points until you are near.'],
  ['The planets are where they are today.', 'Their places come from NASA orbit data for the moment you opened the app, then hold still while you fly, though they still spin. Moons use simpler orbits, so their places are marked Modeled.'],
  ['Trip clocks show time as measured from Earth.', 'Near light speed, a real crew would feel less time pass. This app ignores relativity, and it ignores how the view would warp and change color.'],
  ['Your view adapts, like an eye.', 'Sunlight at Pluto is about a thousand times weaker than at Earth. The picture brightens so you can see it. Bright ice and dark rock are also brought closer together, always in the right order.'],
  ['The stars are real, with real distances.', 'The 118,000 cataloged stars are where the Gaia and Hipparcos space telescopes measured them. About one in thirty is too far away to measure well, so its distance is an estimate. The rest of the galaxy is Modeled: telescopes see most of it only through dust, from one place inside it.'],
  ['The galaxy is where it is as seen from here.', 'Light from far places is old, so some of them have changed since. Every star holds still while you fly, and so do the planets of other stars.'],
  ['Far galaxies are where they are today, and space holds still.', 'The universe is expanding, and it grew while the light of far galaxies was on its way here. So the distances are present-day ones, and the expansion is stopped while you fly. That is why the light of a galaxy can have traveled for less time than its distance in light-years: light from 32 billion light-years away has been on its way for 13 billion years.'],
  ['Galaxies are fainter than this to the eye.', 'Your eyes would see most of them as faint gray smudges, even from close by. The picture gathers their light like a telescope does. Measured galaxies are drawn at their true size and place. Where surveys have not looked, or where our own galaxy blocks the view, the pattern goes on with Modeled ones.'],
  ['From Earth, other galaxies are specks.', 'Only a few can be seen without a telescope. Hold Y to use the ship’s telescope from anywhere. It enlarges what is really there and gathers more light as it zooms, but it moves nothing closer.'],
  ['Space is silent.', 'What you hear is music and the sounds inside your ship.'],
  ['Faster than light is impossible.', 'Those speeds are here because space is too big to wait for. A Cruise picks whatever speed gets you there on time, and always shows it.'],
  ['The drifting dust is a visual effect.', 'Real space is so empty that nothing would stream past you, even at light speed. The specks, the camera’s sway and the wider view are here so speed can be felt. The dust gets livelier as you go faster, but it does not move at your true speed. Reduced motion in Settings turns it all off.'],
  ['The title sequence is an artistic journey.', 'It is not to scale, and no ship could make that trip. The pillars of dust are Imagined, inspired by what the Webb and Hubble telescopes have seen, and so is the way one scene melts into the next. Everything after you press Begin is true to scale again.'],
]);

export const TRUTH_MEANINGS = Object.freeze([
  ['real', 'Measured positions, properties and pictures.'],
  ['modeled', 'Based on science, with the details filled in.'],
  ['imagined', 'Made up, inspired by real telescope images.'],
]);

export const notesList = () => h('dl.notes', {}, ...HONEST_NOTES.map(([title, text]) =>
  h('div', {}, h('dt', {}, title), h('dd', {}, text))));

export function createInfo({ flight, system, atlas, settings, accuracyOf }, { close }) {
  const { state } = flight;
  let follow = 'nearest'; // or 'target'
  let shown = '';

  const tabs = h('div.tabs', { role: 'group', 'aria-label': 'Which place' });
  const tabButtons = ['nearest', 'target'].map((id) => {
    const button = h('button', { onclick: () => { follow = id; draw(); } });
    tabs.append(button);
    return { id, button };
  });
  const title = h('h2', {});
  const kind = h('p.dim', {});
  const body = h('div.scroll', {});
  const panel = h('section.panel.info', { hidden: true, 'aria-label': 'About this place' },
    h('header', {}, h('div', {}, title, kind), h('button.close', { onclick: close, 'aria-label': 'Close' }, key('I'))),
    tabs, body);

  function draw() {
    const here = currentPlace(state, atlas);
    const nearestId = here.body.id;
    const { targetId } = state;
    const both = Boolean(targetId) && targetId !== nearestId;
    const place = atlas.get(both && follow === 'target' ? targetId : nearestId);
    const look = accuracyOf(place);
    const units = settings.get('units');
    const km = distanceKm(place.position, atlas.get('sun').position);
    const past = place.galactic && place.id !== 'milky-way' ? lightFromHome(km / KM_PER_LIGHT_YEAR, system.date) : null;
    const stamp = [place.id, both, nearestId, targetId, units, here.away, look.label, look.note].join('|');
    if (stamp === shown) return;
    const samePlace = shown.startsWith(`${place.id}|`);
    shown = stamp;

    setHidden(tabs, !both);
    for (const { id, button } of tabButtons) {
      button.textContent = id === 'nearest' ? `Nearest: ${atlas.get(nearestId).name}` : `Target: ${targetId ? atlas.get(targetId).name : ''}`;
      button.setAttribute('aria-pressed', String(id === (place.id === nearestId ? 'nearest' : 'target')));
    }
    title.textContent = place.name;
    kind.textContent = kindOf(place, system);
    const card = place.galactic ? buildPlaceCard(place, atlas, units, look) : buildCard(place, system, units, look);
    if (here.away) card.truth.push({ ...accuracyOf(null), isSky: true });
    const { scrollTop } = body;
    body.replaceChildren(
      h('p.summary', {}, card.summary),
      h('h3', {}, 'What’s real here'),
      h('ul.truths', {}, ...card.truth.map(({ label, text, note, isLook, isSky }) =>
        h('li', {}, truthMark(label), h('p', {}, isSky ? `The sky around you: ${note}` : isLook ? `How it looks: ${text}` : text)))),
      h('dl.numbers', {}, ...card.rows.map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
      ...(card.seen ? [h('h3', {}, card.seenTitle ?? 'What we have seen'), h('p', {}, card.seen)] : []),
      ...(past ? [h('h3', {}, 'Light from home'), h('p', {}, `${past.fromEarth ? `The light arriving there now left Earth ${past.ago}${past.when && `, ${past.when}`}.` : 'No light from Earth has arrived there yet.'} ${past.event}`)] : []),
      h('details', {}, h('summary', {}, 'About everything you see'), notesList()),
      h('p.dim.small', {}, card.rows.some(([name]) => name === 'Known moons') ? `Moon count from NASA’s JPL, ${MOON_COUNT_DATE}.` : ''),
    );
    body.scrollTop = samePlace ? scrollTop : 0;
  }

  return {
    panel,
    draw,
    open(which = follow) { follow = which; setHidden(panel, false); draw(); },
    close: () => setHidden(panel, true),
    get isOpen() { return !panel.hidden; },
  };
}
