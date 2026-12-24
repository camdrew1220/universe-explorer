// A speed list that opens inside its panel. The browser's own drop-down is as
// wide as its longest line, which ran off the right edge of the screen.

import { FINE_SPEEDS, FTL_WARNING, SPEEDS, getSpeed } from '../core/speeds.js';
import { h, setHidden, setText } from './dom.js';

const ALL = [...FINE_SPEEDS, ...SPEEDS];

/**
 * @param describe (speed) => [name, detail] for one line, @param changed called after a choice
 * @param offered returns the speeds that suit this place and trip
 */
export function createSpeedPicker(describe, changed, offered) {
  let value = 'orbital';
  const name = h('span', {});
  const detail = h('span.dim', {});
  const button = h('button.speed-open', {
    'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': 'Speed for the trip', onclick: () => toggle(),
  }, name, detail);
  const rows = ALL.map((speed) => {
    const parts = [h('span', {}), h('span.dim', {})];
    const node = h('button', { role: 'option', onclick: () => choose(speed.id) }, ...parts);
    node.dataset.speed = speed.id;
    node.classList.toggle('is-ftl-row', speed.fasterThanLight);
    return { speed, node, parts };
  });
  const firstFtl = rows.findIndex(({ speed }) => speed.fasterThanLight);
  const list = h('div.speed-list', { role: 'listbox', 'aria-label': 'Speeds', hidden: true },
    ...rows.slice(0, firstFtl).map(({ node }) => node),
    h('p.ftl-line', {}, FTL_WARNING), ...rows.slice(firstFtl).map(({ node }) => node));
  const root = h('div.speed-picker', {}, button, list);

  function toggle(open = list.hidden) {
    setHidden(list, !open);
    button.setAttribute('aria-expanded', String(open));
    draw();
    if (open) rows.find(({ speed }) => speed.id === value).node.focus();
  }
  function choose(id) {
    value = getSpeed(id).id;
    toggle(false);
    button.focus();
    changed();
  }
  root.addEventListener('keydown', (event) => {
    if (list.hidden) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.code];
    if (event.code === 'Escape') { toggle(false); button.focus(); } else if (step) {
      const shown = rows.filter(({ node }) => !node.hidden);
      const index = shown.findIndex(({ node }) => node === document.activeElement);
      shown[Math.min(shown.length - 1, Math.max(0, index + step))].node.focus();
      event.preventDefault();
    } else return;
    event.stopPropagation(); // or Escape would close the whole panel
  });
  root.addEventListener('focusout', (event) => {
    if (!list.hidden && event.relatedTarget && !root.contains(event.relatedTarget)) toggle(false);
  });

  function draw() {
    const [chosenName, chosenDetail] = describe(getSpeed(value));
    setText(name, chosenName);
    setText(detail, chosenDetail);
    if (list.hidden) return;
    const suits = new Set(offered().map(({ id }) => id));
    for (const { speed, node, parts } of rows) {
      setHidden(node, !suits.has(speed.id));
      const texts = describe(speed);
      parts.forEach((part, i) => setText(part, texts[i]));
      node.setAttribute('aria-selected', String(speed.id === value));
    }
  }
  return {
    root,
    draw,
    get value() { return value; },
    set value(id) { value = getSpeed(id).id; toggle(false); },
  };
}
