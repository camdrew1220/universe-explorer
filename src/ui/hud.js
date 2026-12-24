// The flight display: where you are, how fast you are going, and your target.

import { FINE_SPEEDS, FTL_WARNING, SPEEDS, getSpeed } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S, formatDistance, formatDuration } from '../core/units.js';
import { KM_PER_LIGHT_YEAR } from '../core/frames.js';
import { galacticPlace } from '../core/navigation.js';
import { h, key, setHidden, setText, setTruth, truthMark } from './dom.js';
import { formatShipSpeed, formatTripTime, formatTrueSpeed, splitUnit } from './format.js';
import { lightFromHome } from './history.js';
import { currentPlace, edgeName } from './place.js';
import { isMovingAway, tripReadout } from './trip-readout.js';
import { createTripStyle } from './trip-style.js';

const SHORT = { c001: '1%', c010: '10%', c050: '50%', c1: '1×', c10: '10×', c100: '100×', c1000: '1,000×', c1e6: '1M×', c1e8: '100M×', c1e10: '10B×', c1e12: '1T×', c1e15: '1Q×' };
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

/** Names a speed without its "Fine:" prefix, which is always metric. */
export const speedName = (speed) => speed.label.replace(/^Fine: .*/, 'Fine control').replace(/(\d| )x /, '$1× ').replace(' ×', '×');

const LIGHT_FROM_LY = 0.2; // nearer home than this, the light is only days old

export function createHud({ flight, system, atlas, settings, accuracyOf }, actions) {
  const { state } = flight;

  // Where you are, top left
  const placeName = h('h1', {});
  const placeUp = h('p.dim', {});
  const placeTruth = truthMark('modeled');
  const truthButton = h('button.truth-button', {
    title: 'What is real here?  I', onclick: () => actions.toggleInfo(),
  }, placeTruth, h('span.more', {}, 'What’s real?', key('I')));
  const beltNote = h('p.belt-note', { hidden: true }, 'Belt guide on. Real belts look empty.');
  const keptText = h('span', {});
  const keptNote = h('button.kept', { hidden: true, title: 'Let go and look ahead again', onclick: () => flight.keepInView(null) }, keptText, key('V'));
  const lightWhen = h('p', {});
  const lightEvent = h('p.dim', {});
  const homeLight = h('div.home-light', { hidden: true, title: 'Sunlight that bounced off Earth, on its way here since then' }, lightWhen, lightEvent);
  const place = h('section.place', { 'aria-label': 'Where you are' }, placeName, placeUp, truthButton, beltNote, keptNote, homeLight);

  // Speed, bottom left
  const speedNumber = h('span.number', {});
  const speedUnit = h('span.unit', {});
  const throttleFill = h('i', {});
  const throttle = h('div.throttle', { title: 'Throttle: W and S, or click. Left of the middle is reverse.' }, throttleFill);
  const reverseBadge = h('span.reverse', { hidden: true }, 'Reverse');
  const impossible = h('p.impossible', {});
  const speedStatus = h('p.status', {});
  const speedBlock = h('section.speed', { 'aria-label': 'Speed' },
    h('p.reading', {}, speedNumber, speedUnit, reverseBadge), impossible, throttle, speedStatus);
  const throttleFromPointer = (event) => {
    const box = throttle.getBoundingClientRect();
    flight.setThrottle(Math.round((((event.clientX - box.left) / box.width) * 2 - 1) * 10) / 10);
  };
  throttle.addEventListener('pointerdown', (event) => {
    throttle.setPointerCapture(event.pointerId);
    throttleFromPointer(event);
  });
  throttle.addEventListener('pointermove', (event) => {
    if (throttle.hasPointerCapture(event.pointerId)) throttleFromPointer(event);
  });

  // Speed selector, bottom center
  const stops = new Map();
  const stopButton = (speed) => {
    const label = h('span.stop-label', {}, SHORT[speed.id] ?? '');
    const number = h('span.stop-key', { 'aria-hidden': 'true' });
    const button = h('button.stop', {
      onclick: () => flight.selectSpeed(speed.id), 'data-speed': speed.id, 'aria-label': speedName(speed),
      title: speed.fasterThanLight ? `${speedName(speed)}. ${FTL_WARNING}` : speedName(speed),
    }, h('i', { 'aria-hidden': 'true' }), label, number);
    stops.set(speed.id, { speed, button, label, number });
    return button;
  };
  const groups = [];
  const group = (className, caption, list) => {
    const line = h('div.stops', {}, ...list.map(stopButton));
    const title = h('p.caption', {}, caption);
    const node = h(`div.${className}`, { role: 'group', 'aria-label': caption }, title, line);
    groups.push({ node, line, title, caption, list });
    return node;
  };
  const selector = h('section.selector', { 'aria-label': 'Speed selector' },
    group('group.fine', 'Fine control', FINE_SPEEDS),
    group('group.rocket', 'Real spacecraft', SPEEDS.slice(0, 2)),
    group('group.light', 'Share of light speed', SPEEDS.slice(2, 6)),
    group('group.ftl', FTL_WARNING, SPEEDS.slice(6)));
  /** Only the speeds that make sense here: near worlds, between stars or between galaxies (core/speeds.js). */
  let offered = null;
  function drawSelector() {
    if (offered === state.speeds) return;
    offered = state.speeds;
    let key = 0;
    for (const { node, line, title, caption, list } of groups) {
      const shown = list.filter(({ id }) => offered.includes(id));
      setHidden(node, !shown.length);
      node.style.setProperty('--n', Math.max(1.5, shown.length * 0.9));
      line.style.setProperty('--stops', shown.length);
      setText(title, shown.length === 1 && shown[0].id === 'c1' ? 'Light' : caption);
      for (const { id } of list) {
        const { button, number } = stops.get(id);
        setHidden(button, !offered.includes(id));
        if (offered.includes(id)) setText(number, id.startsWith('fine') ? '' : KEYS[key++] ?? '');
      }
    }
  }

  // Target, bottom right
  const targetName = h('button.target-name', { title: 'Choose a destination  O', onclick: () => actions.toggleDestinations() });
  const rows = {};
  const row = (id, name) => {
    rows[id] = { name: h('dt', {}, name), value: h('dd', {}) };
    return h('div', {}, rows[id].name, rows[id].value);
  };
  const numbers = h('dl.numbers', {},
    row('distance', 'Distance'), row('arrive', 'Arrive in'), row('light', 'At light speed'));
  const flyButton = h('button.primary', { onclick: () => flight.engageAutopilot() });
  // It takes the place of "Fly there", so the second half of a double-click must not end the trip.
  const endTrip = h('button.stop-trip', { hidden: true, onclick: (event) => event.detail < 2 && flight.cancelAutopilot() }, 'Stop', key('X'));
  const skipButton = h('button.skip-trip', { hidden: true, onclick: (event) => event.detail < 2 && flight.skipTrip() }, 'Skip', key('Esc'));
  const tripStyle = createTripStyle(() => settings.get('cruiseSeconds'), (seconds) => settings.set('cruiseSeconds', seconds));
  const unselectButton = h('button.unselect', { title: 'Unselect, and fly freely  U', 'aria-label': 'Unselect', onclick: () => flight.unselect() }, '✕');
  const keepText = h('span', {}, 'Keep in view');
  const keepButton = h('button.keep', {
    title: 'Lock the camera on this world while you fly any direction  V',
    onclick: () => flight.keepInView(state.keepInViewId === state.targetId ? null : state.targetId),
  }, keepText, key('V'));
  const flyText = h('span', {}, 'Fly there');
  flyButton.append(flyText, key('G'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => state.targetId && flight.jumpTo(state.targetId) }, 'Jump', key('J'));
  const pickButton = h('button.primary', { onclick: () => actions.toggleDestinations() }, 'Choose a destination', key('O'));
  const progressFill = h('i', {});
  const progress = h('div.progress', { role: 'progressbar', 'aria-label': 'Trip progress', hidden: true }, progressFill);
  const clock = h('p.clock.dim', { title: 'Trip time as measured from Earth' });
  const targetBlock = h('section.target', { 'aria-label': 'Target' },
    h('div.target-head', {}, targetName, unselectButton, keepButton), numbers, tripStyle.node, progress, clock,
    h('div.actions', {}, flyButton, skipButton, endTrip, jumpButton, pickButton));

  const bottom = h('div.dash', {}, speedBlock, selector, targetBlock);

  function drawPlace(units) {
    const { body, altitudeKm, near, away } = currentPlace(state, atlas);
    const far = formatDistance(altitudeKm, units);
    setText(placeName, near ? body.name : 'Open space');
    if (body.id === 'milky-way' && near) setText(placeUp, `${formatDistance(Math.round(Math.abs(galacticPlace(state.position).aboveLy) / 100) * 100 * KM_PER_LIGHT_YEAR, units)} from the disk`);
    else setText(placeUp, near ? (altitudeKm > 0 ? `${far} from the ${edgeName(body)}` : 'You are inside it') : `${body.name} is nearest, ${far} away`);
    setTruth(placeTruth, accuracyOf(near || !away ? body : null).label);
    setHidden(beltNote, !settings.get('beltOverlay'));
    setHidden(keptNote, !state.keepInViewId);
    const lightYears = atlas.lyFromHome(state.position);
    setHidden(homeLight, lightYears < LIGHT_FROM_LY || !settings.get('lightFromHome'));
    if (!homeLight.hidden) {
      const { ago, when, event, fromEarth } = lightFromHome(lightYears, system.date);
      setText(lightWhen, fromEarth ? `Light from home left Earth ${ago}${when && `, ${when}`}.` : 'No light from Earth has come this far yet.');
      setText(lightEvent, event);
    }
    if (state.keepInViewId) setText(keptText, `Keeping ${atlas.get(state.keepInViewId).name} in view`);
  }

  function drawSpeed(units) {
    drawSelector();
    const selected = getSpeed(state.speedId);
    const [number, unit] = formatTrueSpeed(state.speedKmS, units);
    setText(speedNumber, number);
    setText(speedUnit, unit);
    setHidden(reverseBadge, !state.reverse);
    const { trip } = state;
    const cruising = Boolean(trip?.cruise);
    throttleFill.style.transform = `scaleX(${trip ? 1 : state.throttle})`;
    throttle.classList.toggle('locked', Boolean(trip));
    const isFtl = state.speedKmS > LIGHT_SPEED_KM_S * (1 + 1e-9);
    setText(impossible, isFtl ? FTL_WARNING : '');
    const pace = formatShipSpeed(isFtl || cruising ? state.speedKmS : selected.kmPerSecond, units);
    const around = trip?.aroundIds?.length ? atlas.get(trip.aroundIds[0]).name : null;
    let status;
    if (trip) status = cruising ? `Cruise, ${pace}` : `Autopilot${around ? `, steering around ${around}` : `, ${pace}`}`;
    else if (state.drifting) status = 'Drifting';
    else if (state.speedKmS === 0) status = `Stopped, set to ${pace}`;
    else status = `${Math.round(Math.abs(state.throttle) * 100)}% throttle, ${isFtl ? pace : `set to ${pace}`}`;
    setText(speedStatus, status);
    bottom.classList.toggle('is-ftl', isFtl);
    bottom.classList.toggle('is-reverse', state.reverse);
    bottom.classList.toggle('is-cruising', cruising);
    for (const { speed, button, label } of stops.values()) {
      const on = speed.id === state.speedId;
      if (button.on !== on) { button.on = on; button.setAttribute('aria-pressed', String(on)); }
      if (!SHORT[speed.id]) {
        const [value, unitText] = splitUnit(formatShipSpeed(speed.kmPerSecond, units));
        setText(label, `${value}\n${unitText}`);
      }
    }
  }

  function drawTarget(units) {
    const target = state.targetId ? atlas.get(state.targetId) : null;
    setHidden(numbers, !target);
    setHidden(pickButton, Boolean(target) || Boolean(state.trip));
    setHidden(unselectButton, !target);
    setText(targetName, target ? target.name : 'No target');
    const { trip } = state;
    const elsewhere = Boolean(trip) && trip.targetId !== state.targetId; // marked a new world on the way
    const cruiseSeconds = settings.get('cruiseSeconds');
    setHidden(progress, !trip);
    setHidden(clock, !trip);
    setHidden(endTrip, !trip);
    setHidden(skipButton, !trip?.skippable);
    setHidden(tripStyle.node, !target || Boolean(trip));
    setHidden(keepButton, !target);
    setHidden(flyButton, !target || (Boolean(trip) && !elsewhere));
    setHidden(jumpButton, !target || elsewhere);
    setText(flyText, elsewhere ? 'Go here instead' : cruiseSeconds ? 'Cruise there' : 'Fly there');
    if (trip) {
      progressFill.style.transform = `scaleX(${trip.elapsedSeconds / trip.totalSeconds || 0})`;
      setText(clock, elsewhere
        ? `Flying to ${atlas.get(trip.targetId).name}, ${formatTripTime(trip.remainingSeconds)} left`
        : `${formatDuration(trip.elapsedSeconds)} of ${formatDuration(trip.totalSeconds)} on Earth’s clock`);
    }
    if (!target) return;
    tripStyle.draw();
    const kept = state.keepInViewId === state.targetId;
    if (keepButton.on !== kept) { keepButton.on = kept; keepButton.setAttribute('aria-pressed', String(kept)); }

    const readout = tripReadout(state, target, getSpeed(state.speedId).kmPerSecond, cruiseSeconds);
    const arrival = readout.here ? 'You are here' : isMovingAway(state, target) ? 'Moving away' : formatTripTime(readout.arriveSeconds);
    setText(rows.distance.value, formatDistance(readout.distanceKm, units));
    setText(rows.arrive.value, arrival);
    setText(rows.light.value, readout.here ? '—' : formatTripTime(readout.lightSeconds));
    flyButton.disabled = readout.here && !trip;
  }

  return {
    elements: [place, bottom],
    place,
    bottom,
    draw() {
      const units = settings.get('units');
      drawPlace(units);
      drawSpeed(units);
      drawTarget(units);
    },
  };
}
