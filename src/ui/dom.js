// Small helpers for building the interface.

/** h('button.primary', { onclick }, 'Go') */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name);
  if (classes.length) node.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key in node && !key.startsWith('aria')) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

/** Writes only when something changed, so most frames never touch the page. */
export function setText(node, text) {
  if (node.lastText === text) return;
  node.lastText = text;
  node.textContent = text;
}

export function setHidden(node, hidden) {
  if (node.hidden !== hidden) node.hidden = hidden;
}

export const key = (name) => h('kbd', {}, name);

export const TRUTH_NAMES = Object.freeze({ real: 'Real data', modeled: 'Modeled', imagined: 'Imagined' });

/** The accuracy mark: a full disc, a half disc, or an empty ring. */
export function truthMark(label) {
  return h('span.truth', { 'data-truth': label }, h('i', { 'aria-hidden': 'true' }), h('span', {}, TRUTH_NAMES[label]));
}

export function setTruth(node, label) {
  if (node.dataset.truth === label) return;
  node.dataset.truth = label;
  node.lastElementChild.textContent = TRUTH_NAMES[label];
}
