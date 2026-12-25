// The Last Journey on screen: the one symbol that starts it, and a display that stays away until it
// is over. In the stillness the display can be asked back: the mouse at the top of the screen, or Esc.

import { h, setHidden } from './dom.js';

const TOP_PX = 48; // the mouse this near the top asks for the display
const LINGER_SECONDS = 5; // it goes again after this long without a movement
const RESTING_SECONDS = 3; // in the stillness, a mouse that has not moved for this long fades from the view
const REVEAL_SECONDS = 9; // matches the animation in css/ui.css

/**
 * Should the display show? Pure.
 * @param phase of ctx.journey, @param asked someone asked for it in the stillness
 * @param stillSeconds since the last movement of the mouse or key, @param busy a panel is open
 */
export const isDisplayed = (phase, asked, stillSeconds, busy) => phase === 'off' || (phase === 'still' && (busy || (asked && stillSeconds < LINGER_SECONDS)));

const SVG = 'http://www.w3.org/2000/svg';
/** The horizon of everything we can see, and one light on it. */
function drawSymbol() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  for (const [name, values] of [['ring', { cx: 24, cy: 24, r: 13 }], ['halo', { cx: 33.2, cy: 14.8, r: 6 }], ['home', { cx: 33.2, cy: 14.8, r: 2.4 }]]) {
    const circle = document.createElementNS(SVG, 'circle');
    circle.setAttribute('class', name);
    for (const [key, value] of Object.entries(values)) circle.setAttribute(key, value);
    svg.append(circle);
  }
  return svg;
}

export function createJourneyDisplay(ctx, root, { changed }) {
  const { journey, events } = ctx;
  const symbol = h('button.last-journey', { hidden: true, 'aria-label': 'The Last Journey', onclick: () => { journey.progress.notice(); journey.start(); } }, drawSymbol(), h('span', {}, 'The Last Journey'));
  symbol.addEventListener('pointerenter', () => { journey.progress.notice(); });

  let asked = false;
  let shown = true;
  let movedAt = -Infinity;
  let revealing = 0;
  const at = { x: null, y: null };
  const now = () => performance.now() / 1000;
  // Browsers also report a move when something fades away under a mouse that is standing still.
  addEventListener('pointermove', ({ screenX: x, screenY: y, clientY }) => {
    if (x === at.x && y === at.y) return;
    Object.assign(at, { x, y });
    movedAt = now();
    if (journey.phase === 'still' && clientY < TOP_PX) asked = true;
  }, true);
  for (const sign of ['pointerdown', 'keydown', 'wheel']) addEventListener(sign, () => { movedAt = now(); }, { capture: true, passive: true });

  for (const name of ['journey:started', 'journey:still', 'journey:home', 'journey:done']) {
    events.on(name, () => {
      asked = false;
      root.classList.toggle('is-ending', name !== 'journey:done');
      root.classList.toggle('is-still', name === 'journey:still'); // a quieter display: css/ui.css
      document.body.classList.toggle('is-ridden', journey.riding);
      changed();
    });
  }

  return {
    symbol,
    /** Is the display gone, and with it every word? */
    get isAway() { return !shown; },
    /** Esc: on to the next part, or in the stillness the display comes or goes. @returns whether that was its meaning */
    escape() {
      if (journey.phase === 'off') return false;
      if (journey.phase === 'still') asked = !shown;
      else journey.skip();
      return true;
    },
    update(busy, dt) {
      const wanted = isDisplayed(journey.phase, asked, now() - movedAt, busy);
      if (!wanted) asked = false;
      if (wanted !== shown) {
        shown = wanted;
        root.classList.toggle('is-away', !shown);
      }
      document.body.classList.toggle('is-resting', !shown && now() - movedAt > RESTING_SECONDS);
      const { offered } = journey;
      if (symbol.hidden === offered) {
        setHidden(symbol, !offered);
        revealing = offered && !journey.progress.seen ? REVEAL_SECONDS : 0;
      }
      revealing = Math.max(0, revealing - dt);
      symbol.classList.toggle('is-revealed', revealing > 0);
      symbol.classList.toggle('is-new', offered && !journey.progress.seen);
    },
  };
}
