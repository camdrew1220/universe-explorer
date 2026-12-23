// The destination picker: every world, how far it is, and how long it takes.

import { FTL_WARNING, getSpeed } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S, formatDistance } from '../core/units.js';
import { distanceKm } from '../core/frames.js';
import { h, key, setHidden, setText } from './dom.js';
import { formatShipSpeed, formatTripTime, formatTrueSpeed } from './format.js';
import { speedName } from './hud.js';
import { createSpeedPicker } from './speed-picker.js';
import { cruiseTopSpeed, tripReadout } from './trip-readout.js';
import { createTripStyle } from './trip-style.js';

const LONG_WAIT_S = 1800;

const orbitSize = ({ orbit }) => (orbit ? orbit.a ?? orbit.values[0] : 0);

export function createDestinations({ flight, system, atlas, settings }, { close }) {
  const { state } = flight;
  let picked = null;

  const search = h('input', { type: 'search', placeholder: 'Find a world', autocomplete: 'off', spellcheck: false, 'aria-label': 'Find a world' });
  const list = h('div.worlds', {});
  const entries = []; // in the order shown
  const addGroup = (moonsOf) => (body) => {
      const far = h('span.far', {});
      const main = h('button.world', { onclick: () => pick(body.id), ondblclick: () => go() },
        h('span', {}, body.name), far);
      entries.push({ body, node: main });
      const moons = moonsOf(body.id).map((moon) => {
        const node = h('button.moon', { onclick: () => pick(moon.id), ondblclick: () => go() }, moon.name);
        const entry = { body: moon, node };
        entries.push(entry);
        return entry;
      });
      const node = h('div.system', {}, main,
        moons.length > 0 && h('div.moons', {}, ...moons.map((moon) => moon.node)));
      list.append(node);
      return { body, far, node, moons, main };
    };
  const home = system.bodies.filter((body) => body.kind !== 'moon').sort((a, b) => orbitSize(a) - orbitSize(b)).map(addGroup(system.moonsOf));
  const beyondLine = h('h3.beyond', {}, 'Beyond the solar system');
  list.append(beyondLine);
  const sun = system.get('sun').position;
  const beyond = atlas.places.filter(({ drawn, parent }) => drawn && !parent)
    .sort((a, b) => distanceKm(a.position, sun) - distanceKm(b.position, sun))
    .map(addGroup((id) => atlas.around(id).filter(({ drawn }) => drawn)));
  const groups = [...home, ...beyond];
  const nothing = h('p.dim', { hidden: true }, 'No world by that name here. Try “Titan” or “Vega”.');
  list.append(nothing);

  const pickedName = h('h3', {});
  const pickedFar = h('p.dim', {});
  // Choices here wait for "Fly there", so browsing never disturbs a trip in progress.
  let cruiseSeconds = 0;
  const tripStyle = createTripStyle(() => cruiseSeconds, (seconds) => { cruiseSeconds = seconds; draw(); });
  // Previews ignore a trip in progress: a new trip would start from here.
  const preview = (kmPerSecond) => tripReadout({ ...state, trip: null, speedKmS: 0 }, atlas.get(picked), kmPerSecond);
  const speeds = createSpeedPicker((speed) => {
    const { arriveSeconds, here } = preview(speed.kmPerSecond);
    const name = speedName(speed);
    const pace = formatShipSpeed(speed.kmPerSecond, settings.get('units'));
    return [name === 'Fine control' ? pace : name, here ? 'you are here' : formatTripTime(arriveSeconds)];
  }, () => draw());
  const topSpeed = h('p.top-speed', {});
  const goButton = h('button.primary', { onclick: () => go() }, 'Fly there', key('Enter'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => jump() }, 'Jump');
  const aimButton = h('button', { title: 'Mark it and fly there yourself', onclick: () => aim() }, 'Just mark it');
  const longWait = h('p.dim.small', {}, 'That is a long wait. Try a Cruise, or a faster speed.');
  const footer = h('div.picked', {}, h('div.picked-head', {}, pickedName, pickedFar), tripStyle.node, speeds.root, topSpeed, longWait,
    h('div.actions', {}, goButton, jumpButton, aimButton));

  const panel = h('section.panel.destinations', { hidden: true, 'aria-label': 'Destinations' },
    h('header', {}, h('h2', {}, 'Destinations'), h('button.close', { onclick: close, 'aria-label': 'Close' }, key('Esc'))),
    search, list, footer);

  function pick(id) {
    picked = id;
    for (const { body, node } of entries) node.setAttribute('aria-pressed', String(body.id === id));
    draw(); // first, because it can change how tall the list is
    entries.find(({ body }) => body.id === id)?.node.scrollIntoView({ block: 'nearest' });
  }
  function go() {
    if (goButton.disabled) return;
    if (picked !== state.targetId) flight.setTarget(picked);
    if (!cruiseSeconds) flight.selectSpeed(speeds.value);
    settings.set('cruiseSeconds', cruiseSeconds);
    close();
    flight.engageAutopilot();
  }
  function jump() {
    close();
    flight.jumpTo(picked);
  }
  function aim() {
    if (picked !== state.targetId) flight.setTarget(picked);
    close();
  }

  const visible = () => entries.filter(({ node }) => !node.hidden && !node.closest('.system').hidden);
  function filter() {
    const text = search.value.trim().toLowerCase();
    for (const group of groups) {
      const whole = group.body.name.toLowerCase().includes(text);
      let any = whole;
      for (const { body, node } of group.moons) {
        const match = whole || body.name.toLowerCase().includes(text);
        setHidden(node, !match);
        any ||= match;
      }
      setHidden(group.node, !any);
    }
    setHidden(beyondLine, beyond.every(({ node }) => node.hidden));
    const shown = visible();
    setHidden(nothing, shown.length > 0);
    if (text) {
      const best = shown.find(({ body }) => body.name.toLowerCase().startsWith(text))
        ?? shown.find(({ body }) => body.name.toLowerCase().includes(text));
      if (best) pick(best.body.id);
    }
  }
  search.addEventListener('input', filter);
  panel.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.code];
    if (step && !speeds.root.contains(event.target)) {
      const shown = visible();
      const index = shown.findIndex(({ body }) => body.id === picked);
      const next = shown[Math.min(shown.length - 1, Math.max(0, index + step))];
      if (next) pick(next.body.id);
      event.preventDefault();
    } else if (event.code === 'Enter' && (event.target === search || event.target.matches('.world, .moon'))) {
      event.preventDefault();
      go();
    }
  });

  function draw() {
    const units = settings.get('units');
    const from = (body) => formatDistance(distanceKm(state.position, body.position), units);
    for (const { body, far } of groups) setText(far, from(body));
    const body = atlas.get(picked);
    setText(pickedName, body.name);
    setText(pickedFar, `${from(body)} away`);
    tripStyle.draw();
    speeds.draw();
    const exact = cruiseSeconds === 0;
    const plan = preview(getSpeed(speeds.value).kmPerSecond);
    setHidden(speeds.root, !exact);
    setHidden(topSpeed, exact || plan.here);
    if (!exact && !plan.here) {
      const top = cruiseTopSpeed(state, body, atlas.bodies, cruiseSeconds);
      const isFtl = top > LIGHT_SPEED_KM_S;
      setText(topSpeed, `Top speed about ${formatTrueSpeed(top, units).join(' ')}.${isFtl ? ` ${FTL_WARNING}` : ''}`);
      topSpeed.classList.toggle('is-hot', isFtl);
    }
    goButton.disabled = plan.here;
    setHidden(longWait, !exact || plan.here || plan.arriveSeconds < LONG_WAIT_S);
  }

  return {
    panel,
    draw,
    open() {
      search.value = '';
      filter();
      cruiseSeconds = settings.get('cruiseSeconds');
      picked = state.targetId ?? 'moon';
      speeds.value = state.speedId;
      setHidden(panel, false);
      pick(picked);
      search.focus();
    },
    close: () => setHidden(panel, true),
    get isOpen() { return !panel.hidden; },
  };
}
