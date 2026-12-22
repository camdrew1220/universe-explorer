// The flight display: where you are, how fast you are going, and your target.

import { FINE_SPEEDS, FTL_WARNING, SPEEDS, getSpeed } from '../core/speeds.js';
import { formatDistance, formatDuration } from '../core/units.js';
import { h, key, setHidden, setText, setTruth, truthMark } from './dom.js';
import { formatShipSpeed, formatTripTime, splitUnit } from './format.js';
import { currentPlace, edgeName } from './place.js';
import { tripReadout } from './trip-readout.js';

const SHORT = { c001: '1%', c010: '10%', c050: '50%', c1: '1×', c10: '10×', c100: '100×', c1000: '1,000×' };

/** Names a speed without its "Fine:" prefix, which is always metric. */
export const speedName = (speed) => speed.label.replace(/^Fine: .*/, 'Fine control').replace(/(\d)x/, '$1×');

export function createHud({ flight, system, settings, worlds }, actions) {
  const { state } = flight;

  // Where you are, top left
  const placeName = h('h1', {});
  const placeUp = h('p.dim', {});
  const placeTruth = truthMark('modeled');
  const truthButton = h('button.truth-button', {
    title: 'What is real here?  I', onclick: () => actions.toggleInfo(),
  }, placeTruth, h('span.more', {}, 'What’s real?', key('I')));
  const beltNote = h('p.belt-note', { hidden: true }, 'Belt guide on. Real belts look empty.');
  const place = h('section.place', { 'aria-label': 'Where you are' }, placeName, placeUp, truthButton, beltNote);

  // Speed, bottom left
  const speedNumber = h('span.number', {});
  const speedUnit = h('span.unit', {});
  const throttleFill = h('i', {});
  const throttle = h('div.throttle', { title: 'Throttle: W and S, or click' }, throttleFill);
  const speedStatus = h('p.status', {});
  const speedBlock = h('section.speed', { 'aria-label': 'Speed' },
    h('p.reading', {}, speedNumber, speedUnit), throttle, speedStatus);
  const throttleFromPointer = (event) => {
    const box = throttle.getBoundingClientRect();
    flight.setThrottle(Math.round(((event.clientX - box.left) / box.width) * 20) / 20);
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
  const stopButton = (speed, number) => {
    const label = h('span.stop-label', {}, SHORT[speed.id] ?? '');
    const button = h('button.stop', {
      onclick: () => flight.selectSpeed(speed.id), 'aria-label': speedName(speed),
      title: speed.fasterThanLight ? `${speedName(speed)}. ${FTL_WARNING}` : speedName(speed),
    }, h('i', { 'aria-hidden': 'true' }), label, h('span.stop-key', { 'aria-hidden': 'true' }, number ?? ''));
    stops.set(speed.id, { speed, button, label });
    return button;
  };
  const numbered = SPEEDS.map((speed, index) => [speed, String(index + 1)]);
  const group = (className, caption, list) => h(`div.${className}`, { role: 'group', 'aria-label': caption },
    h('p.caption', {}, caption), h('div.stops', { style: `--stops:${list.length}` }, ...list.map(([speed, number]) => stopButton(speed, number))));
  const selector = h('section.selector', { 'aria-label': 'Speed selector' },
    group('group.fine', 'Fine control', FINE_SPEEDS.map((speed) => [speed])),
    group('group.rocket', 'Real spacecraft', numbered.slice(0, 2)),
    group('group.light', 'Share of light speed', numbered.slice(2, 6)),
    group('group.ftl', FTL_WARNING, numbered.slice(6)));

  // Target, bottom right
  const targetName = h('button.target-name', { title: 'Choose a destination  O', onclick: () => actions.toggleDestinations() });
  const rows = {};
  const row = (id, name) => {
    rows[id] = { name: h('dt', {}, name), value: h('dd', {}) };
    return h('div', {}, rows[id].name, rows[id].value);
  };
  const numbers = h('dl.numbers', {},
    row('distance', 'Distance'), row('arrive', 'Arrive in'), row('light', 'At light speed'));
  const flyButton = h('button.primary', {
    onclick: () => (state.mode === 'autopilot' ? flight.cancelAutopilot() : flight.engageAutopilot()),
  });
  const flyText = h('span', {}, 'Fly there');
  flyButton.append(flyText, key('G'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => state.targetId && flight.jumpTo(state.targetId) }, 'Jump', key('J'));
  const pickButton = h('button.primary', { onclick: () => actions.toggleDestinations() }, 'Choose a destination', key('O'));
  const progressFill = h('i', {});
  const progress = h('div.progress', { role: 'progressbar', 'aria-label': 'Trip progress', hidden: true }, progressFill);
  const clock = h('p.clock.dim', { title: 'Trip time as measured from Earth' });
  const targetBlock = h('section.target', { 'aria-label': 'Target' },
    targetName, numbers, progress, clock, h('div.actions', {}, flyButton, jumpButton, pickButton));

  const bottom = h('div.dash', {}, speedBlock, selector, targetBlock);

  function drawPlace(units) {
    const { body, altitudeKm, near } = currentPlace(state, system);
    const far = formatDistance(altitudeKm, units);
    setText(placeName, near ? body.name : 'Open space');
    setText(placeUp, near ? `${far} from the ${edgeName(body)}` : `${body.name} is nearest, ${far} away`);
    setTruth(placeTruth, worlds.accuracyOf(body).label);
    setHidden(beltNote, !settings.get('beltOverlay'));
  }

  function drawSpeed(units) {
    const selected = getSpeed(state.speedId);
    const [number, unit] = splitUnit(formatShipSpeed(state.speedKmS, units));
    setText(speedNumber, number);
    setText(speedUnit, unit);
    const flying = state.mode === 'autopilot';
    throttleFill.style.transform = `scaleX(${flying ? 1 : state.throttle})`;
    throttle.classList.toggle('locked', flying);
    const how = flying ? 'Autopilot'
      : state.speedKmS === 0 ? 'Stopped' : `${Math.round(state.throttle * 100)}% throttle`;
    const around = flying && state.trip?.aroundIds?.length ? system.get(state.trip.aroundIds[0]).name : null;
    setText(speedStatus, around ? `Autopilot, steering around ${around}`
      : `${how}, set to ${formatShipSpeed(selected.kmPerSecond, units)}`);
    bottom.classList.toggle('is-ftl', selected.fasterThanLight);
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
    const target = state.targetId ? system.get(state.targetId) : null;
    setHidden(numbers, !target);
    setHidden(flyButton, !target);
    setHidden(jumpButton, !target);
    setHidden(pickButton, Boolean(target));
    setText(targetName, target ? target.name : 'No target yet');
    const trip = state.mode === 'autopilot' ? state.trip : null;
    setHidden(progress, !trip);
    setHidden(clock, !trip);
    setText(flyText, trip ? 'Stop' : 'Fly there');
    if (!target) return;

    const readout = tripReadout(state, target, getSpeed(state.speedId).kmPerSecond);
    setText(rows.distance.value, formatDistance(readout.distanceKm, units));
    setText(rows.arrive.value, readout.here ? 'You are here' : formatTripTime(readout.arriveSeconds));
    setText(rows.light.value, readout.here ? '—' : formatTripTime(readout.lightSeconds));
    flyButton.disabled = readout.here && !trip;
    if (trip) {
      progressFill.style.transform = `scaleX(${readout.progress})`;
      setText(clock, `${formatDuration(trip.elapsedSeconds)} of ${formatDuration(trip.totalSeconds)} on Earth’s clock`);
    }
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
