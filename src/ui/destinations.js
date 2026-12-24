// The destination picker: every place, how far it is, and how long it takes.

import { FTL_WARNING, getSpeed, speedsFor } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S, formatDistance } from '../core/units.js';
import { LEFT_HOME_KM } from '../core/atlas.js';
import { galacticPlace, realmAt, wayTo } from '../core/navigation.js';
import { distanceKm } from '../core/frames.js';
import { h, key, setHidden, setText, truthMark } from './dom.js';
import { formatShipSpeed, formatTripTime, formatTrueSpeed } from './format.js';
import { speedName } from './hud.js';
import { matches, pickerSections, plain } from './picker-groups.js';
import { createSpeedPicker } from './speed-picker.js';
import { cruiseTopSpeed, tripReadout } from './trip-readout.js';
import { createTripStyle } from './trip-style.js';

const LONG_WAIT_S = 1800;
const FAR_CRUISE_S = 30; // suggested between the stars, where the chosen speed would take longer than that

export function createDestinations({ flight, atlas, settings }, { close, goHome }) {
  const { state } = flight;
  let picked = null;

  const search = h('input', { type: 'search', placeholder: 'Search everywhere', autocomplete: 'off', spellcheck: false, 'aria-label': 'Search everywhere' });
  const list = h('div.worlds', {});
  const entries = []; // in the order shown
  function addGroup({ body, moons }) {
    const far = h('span.far', {});
    const main = h('button.world', { onclick: () => choose(body.id), ondblclick: () => go() }, h('span', {}, body.name), far);
    entries.push({ body, node: main });
    const around = moons.map((moon) => {
      const node = h('button.moon', { onclick: () => choose(moon.id), ondblclick: () => go() }, moon.name);
      const entry = { body: moon, node };
      entries.push(entry);
      return entry;
    });
    const node = h('div.system', {}, main, around.length > 0 && h('div.moons', {}, ...around.map((moon) => moon.node)));
    return { body, far, node, moons: around };
  }
  const sections = pickerSections(atlas).map((section) => {
    const title = h('h3.section', {}, h('span', {}, section.title), section.imagined && truthMark('imagined'));
    const groups = section.groups.map(addGroup);
    const node = h('div', {}, title, ...groups.map((group) => group.node));
    list.append(node);
    return { ...section, title, groups, node };
  });
  const groups = sections.flatMap((section) => section.groups);
  const nothing = h('p.dim', { hidden: true }, 'Nothing by that name here. Try “Titan”, “Orion” or “Andromeda”.');
  list.append(nothing);

  // Three lists, and a search that covers all.
  let tab = 'solar';
  const lastPicked = { solar: 'moon', galaxy: atlas.has('proxima') ? 'proxima' : null, universe: atlas.has('andromeda') ? 'andromeda' : null };
  const tabOf = (id) => (atlas.get(id).extragalactic ? 'universe' : atlas.get(id).galactic ? 'galaxy' : 'solar');
  const tabButtons = [['solar', 'Solar system'], ['galaxy', 'Galaxy'], ['universe', 'Universe']].map(([id, text]) => ({
    id, node: h('button', { onclick: () => { search.value = ''; showTab(id); pick(lastPicked[id] ?? picked); } }, text),
  }));
  const homeButton = h('button.go-home', { title: 'Fly back to Earth from anywhere, in one Cruise', onclick: () => { close(); goHome(); } }, 'Go home');
  const tabs = h('div.tabs', { role: 'group', 'aria-label': 'Which places' }, ...tabButtons.map(({ node }) => node), homeButton,
    h('button.close', { onclick: close, 'aria-label': 'Close' }, key('Esc')));

  const pickedName = h('h3', {});
  const pickedFar = h('p.dim', {});
  // Choices here wait for "Fly there", so browsing never disturbs a trip in progress.
  let chosenSeconds = null; // a trip style picked here, or null to follow the setting
  let cruiseSeconds = 0;
  const tripStyle = createTripStyle(() => cruiseSeconds, (seconds) => { chosenSeconds = seconds; draw(); });
  /** Between the stars most speeds take ages, so a Cruise is suggested there. It changes no setting. */
  function suggestStyle() {
    cruiseSeconds = chosenSeconds ?? settings.get('cruiseSeconds');
    const isFar = distanceKm(state.position, atlas.get(picked).position) > LEFT_HOME_KM;
    if (chosenSeconds !== null || cruiseSeconds || !isFar) return;
    const { arriveSeconds, here } = preview(getSpeed(speeds.value).kmPerSecond);
    if (!here && arriveSeconds > LONG_WAIT_S) cruiseSeconds = FAR_CRUISE_S;
  }
  // Previews ignore a trip in progress: a new trip would start from here.
  const preview = (kmPerSecond) => tripReadout({ ...state, trip: null, speedKmS: 0 }, atlas.get(picked), kmPerSecond);
  const speeds = createSpeedPicker((speed) => {
    const { arriveSeconds, here } = preview(speed.kmPerSecond);
    const name = speedName(speed);
    const pace = formatShipSpeed(speed.kmPerSecond, settings.get('units'));
    return [name === 'Fine control' ? pace : name, here ? 'you are here' : formatTripTime(arriveSeconds)];
  }, () => { chosenSeconds = 0; draw(); }, () => speedsFor({
    realm: realmAt(state.position, state.altitudeKm), selectedId: speeds.value, targetKm: wayTo(state.position, atlas.get(picked)).remainingKm,
  }));
  const topSpeed = h('p.top-speed', {});
  const goButton = h('button.primary', { onclick: () => go() }, 'Fly there', key('Enter'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => jump() }, 'Jump');
  const aimButton = h('button', { title: 'Mark it and fly there yourself', onclick: () => aim() }, 'Just mark it');
  const longWait = h('p.dim.small', {}, 'That is a long wait. Try a Cruise, or a faster speed.');
  const footer = h('div.picked', {}, h('div.picked-head', {}, pickedName, pickedFar), tripStyle.node, speeds.root, topSpeed, longWait,
    h('div.actions', {}, goButton, jumpButton, aimButton));

  const panel = h('section.panel.destinations', { hidden: true, 'aria-label': 'Destinations' },
    tabs, search, list, footer);

  /** Only the lists change here, not the choice. */
  function showTab(id) {
    tab = id;
    filter();
    list.scrollTop = 0;
  }
  const choose = (id) => { lastPicked[tabOf(id)] = id; pick(id); };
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
    if (chosenSeconds !== null) settings.set('cruiseSeconds', chosenSeconds);
    close();
    flight.engageAutopilot({ seconds: cruiseSeconds || null });
  }
  function jump() {
    close();
    flight.jumpTo(picked);
  }
  function aim() {
    if (picked !== state.targetId) flight.setTarget(picked);
    close();
  }

  const visible = () => entries.filter(({ node }) => !node.hidden && !node.closest('.system').hidden && !node.closest('.worlds > div').hidden);
  function filter() {
    const text = plain(search.value);
    const scores = new Map(entries.map(({ body }) => [body.id, matches(body, text)]));
    for (const group of groups) {
      const whole = scores.get(group.body.id) > 0;
      let any = whole;
      for (const { body, node } of group.moons) {
        const match = whole || scores.get(body.id) > 0;
        setHidden(node, !match);
        any ||= match;
      }
      setHidden(group.node, !any);
    }
    for (const section of sections) {
      const isOn = text ? section.groups.some(({ node }) => !node.hidden) : section.tab === tab;
      setHidden(section.node, !isOn);
      setHidden(section.title, !text && section.tab === 'solar');
    }
    for (const { id, node } of tabButtons) node.setAttribute('aria-pressed', String(!text && id === tab));
    const shown = visible();
    setHidden(nothing, shown.length > 0);
    if (text) {
      let best = null;
      for (const { body } of shown) if (scores.get(body.id) > (best ? scores.get(best.id) : 0)) best = body;
      if (best) pick(best.id);
    }
  }
  search.addEventListener('input', filter);
  panel.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.code];
    if (step && !speeds.root.contains(event.target)) {
      const shown = visible();
      const index = shown.findIndex(({ body }) => body.id === picked);
      const next = shown[Math.min(shown.length - 1, Math.max(0, index + step))];
      if (next) choose(next.body.id);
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
    suggestStyle();
    tripStyle.draw();
    speeds.draw();
    const exact = cruiseSeconds === 0;
    const plan = preview(getSpeed(speeds.value).kmPerSecond);
    setHidden(speeds.root, !exact);
    setHidden(topSpeed, exact || plan.here);
    if (!exact && !plan.here) {
      const top = cruiseTopSpeed(state, body, atlas, cruiseSeconds);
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
      chosenSeconds = null;
      const isAway = distanceKm(state.position, atlas.get('sun').position) > LEFT_HOME_KM;
      picked = state.targetId ?? lastPicked[isAway ? (galacticPlace(state.position).isBeyond ? 'universe' : 'galaxy') : 'solar'] ?? 'moon';
      showTab(tabOf(picked));
      speeds.value = state.speedId;
      setHidden(panel, false);
      pick(picked);
      search.focus();
    },
    close: () => setHidden(panel, true),
    get isOpen() { return !panel.hidden; },
  };
}
