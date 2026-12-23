// The first-flight guide. Each step finishes when you do the thing it asks.

import { h, key, setHidden } from './dom.js';

const STEPS = [
  { title: 'Look around', text: () => ['Drag to look around your ship. Let go and the view eases back, or press ', key('Z'), ' for Free cam and it stays put. To turn the ship itself, use the arrow keys or right-drag.'] },
  { title: 'Get moving', text: () => ['Press ', key('Space'), ' to go, and again to stop. ', key('W'), ' and ', key('S'), ' change the throttle. Keep holding ', key('S'), ' to back up, or press ', key('B'), ' to flip direction.'] },
  { title: 'Change speed', text: () => ['Press a number from ', key('1'), ' to ', key('9'), ', or click the scale below. ', key('6'), ' is the speed of light.'] },
  { title: 'Pick a world', text: () => ['Press ', key('O'), ' to see everywhere you can go. The Moon is a good first trip. The Galaxy tab goes much farther.'] },
  { title: 'Let the autopilot fly', text: () => ['Pick a Cruise of 10 to 60 seconds beside your target, or Exact to hold the speed you chose. Then press ', key('G'), '. ', key('J'), ' jumps there at once.'] },
  { title: 'Keep a world in view', text: () => ['Press ', key('V'), ' to lock the camera on your target while the ship flies any direction. Press it again to let go.'] },
  { title: 'The sky is yours', text: () => ['The mark under each world’s name tells you how real it looks. Press ', key('H'), ' any time to see every control.'], last: true },
];

export function createGuide({ flight, settings, events, params }) {
  const { state } = flight;
  let step = -1;
  let facing = null;

  const title = h('h2', {});
  const text = h('p', {});
  const dots = h('span.dots', { 'aria-hidden': 'true' }, ...STEPS.map(() => h('i', {})));
  const next = h('button', { onclick: () => go(step + 1) });
  const skip = h('button.quiet', { onclick: () => finish() }, 'Skip the guide');
  const card = h('section.panel.guide', { hidden: true, 'aria-label': 'First-flight guide', 'aria-live': 'polite' },
    title, text, h('footer', {}, dots, skip, next));

  function go(index) {
    if (index >= STEPS.length) { finish(); return; }
    step = index;
    facing = { ...state.orientation };
    title.textContent = STEPS[step].title;
    text.replaceChildren(...STEPS[step].text());
    next.textContent = STEPS[step].last ? 'Start exploring' : 'Next';
    setHidden(skip, Boolean(STEPS[step].last));
    [...dots.children].forEach((dot, i) => dot.classList.toggle('done', i <= step));
    setHidden(card, false);
  }
  function finish() {
    step = -1;
    setHidden(card, true);
    settings.set('guideSeen', true);
  }
  const did = (index) => { if (step >= 0 && step <= index) go(index + 1); };

  events.on('flight:speed', () => { if (step === 2) did(2); });
  events.on('flight:target', ({ targetId }) => { if (step === 3 && targetId) did(3); });
  events.on('flight:departed', () => did(4));
  events.on('flight:jumped', () => did(4));
  events.on('flight:view', ({ bodyId }) => { if (step === 5 && bodyId) did(5); });

  return {
    card,
    start: () => go(0),
    startIfNew() {
      // `?paused` is for automated checks, which need a clear view.
      if (!settings.get('guideSeen') && !params.has('paused')) go(0);
    },
    draw() {
      if (step === 0) {
        const { x, y, z, w } = state.orientation;
        const same = Math.abs(x * facing.x + y * facing.y + z * facing.z + w * facing.w);
        if (state.looking || same < Math.cos(0.12)) did(0); // or turned about 14 degrees
      } else if (step === 1 && state.speedKmS > 0) did(1);
    },
    get isOpen() { return step >= 0; },
    finish,
  };
}
