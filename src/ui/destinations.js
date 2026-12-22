// The destination picker: every world, how far it is, and how long it takes.

import { FINE_SPEEDS, SPEEDS, getSpeed } from '../core/speeds.js';
import { formatDistance } from '../core/units.js';
import { distance } from '../core/vec3.js';
import { h, key, setHidden, setText } from './dom.js';
import { formatShipSpeed, formatTripTime } from './format.js';
import { speedName } from './hud.js';
import { tripReadout } from './trip-readout.js';

const LONG_WAIT_S = 1800;

const orbitSize = ({ orbit }) => (orbit ? orbit.a ?? orbit.values[0] : 0);

export function createDestinations({ flight, system, settings }, { close }) {
  const { state } = flight;
  let picked = null;

  const search = h('input', { type: 'search', placeholder: 'Find a world', autocomplete: 'off', spellcheck: false, 'aria-label': 'Find a world' });
  const list = h('div.worlds', {});
  const entries = []; // in the order shown
  const groups = system.bodies
    .filter((body) => body.kind !== 'moon')
    .sort((a, b) => orbitSize(a) - orbitSize(b))
    .map((body) => {
      const far = h('span.far', {});
      const main = h('button.world', { onclick: () => pick(body.id), ondblclick: () => go() },
        h('span', {}, body.name), far);
      entries.push({ body, node: main });
      const moons = system.moonsOf(body.id).map((moon) => {
        const node = h('button.moon', { onclick: () => pick(moon.id), ondblclick: () => go() }, moon.name);
        const entry = { body: moon, node };
        entries.push(entry);
        return entry;
      });
      const node = h('div.system', {}, main,
        moons.length > 0 && h('div.moons', {}, ...moons.map((moon) => moon.node)));
      list.append(node);
      return { body, far, node, moons, main };
    });
  const nothing = h('p.dim', { hidden: true }, 'No world by that name here. Try “Titan” or “Mars”.');
  list.append(nothing);

  const pickedName = h('h3', {});
  const pickedFar = h('p.dim', {});
  const speedSelect = h('select', { 'aria-label': 'Speed for the trip', onchange: () => draw() });
  const speedOptions = [...FINE_SPEEDS, ...SPEEDS].map((speed) => h('option', { value: speed.id }));
  speedSelect.append(...speedOptions);
  const goButton = h('button.primary', { onclick: () => go() }, 'Fly there', key('Enter'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => jump() }, 'Jump');
  const aimButton = h('button', { title: 'Mark it and fly there yourself', onclick: () => aim() }, 'Just mark it');
  const longWait = h('p.dim.small', {}, 'That is a long wait. Pick a faster speed, or jump.');
  const footer = h('div.picked', {}, h('div.picked-head', {}, pickedName, pickedFar), speedSelect, longWait,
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
    flight.selectSpeed(speedSelect.value);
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
    if (step && event.target !== speedSelect) {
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
    const from = (body) => formatDistance(distance(state.position, body.position), units);
    for (const { body, far } of groups) setText(far, from(body));
    const body = system.get(picked);
    setText(pickedName, body.name);
    setText(pickedFar, `${from(body)} away`);
    // Previews ignore a trip in progress: a new trip would start from here.
    const still = { ...state, trip: null, speedKmS: 0 };
    for (const option of speedOptions) {
      const speed = getSpeed(option.value);
      const { arriveSeconds, here } = tripReadout(still, body, speed.kmPerSecond);
      setText(option, `${formatShipSpeed(speed.kmPerSecond, units)}, ${speedName(speed).toLowerCase()}: ${
        here ? 'you are here' : formatTripTime(arriveSeconds)}${speed.fasterThanLight ? ' (impossible)' : ''}`);
    }
    const chosen = getSpeed(speedSelect.value || state.speedId);
    const plan = tripReadout(still, body, chosen.kmPerSecond);
    goButton.disabled = plan.here;
    setHidden(longWait, plan.here || plan.arriveSeconds < LONG_WAIT_S);
  }

  return {
    panel,
    draw,
    open() {
      search.value = '';
      filter();
      speedSelect.value = state.speedId;
      setHidden(panel, false);
      pick(state.targetId ?? 'moon');
      search.focus();
    },
    close: () => setHidden(panel, true),
    get isOpen() { return !panel.hidden; },
  };
}
