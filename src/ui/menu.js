// The menu: controls, accuracy notes, settings and credits.

import { h, key, truthMark } from './dom.js';
import { TRUTH_MEANINGS, notesList } from './info.js';
import { parseMarkdown } from './markdown.js';

const CONTROLS = [
  ['Fly', [
    [['Space'], 'Go or stop'],
    [['W', 'S'], 'Throttle up or down. Hold S past zero to back up'],
    [['B'], 'Flip between forward and reverse'],
    [['1', '–', '9'], 'Pick a speed. 0, − and = are the three fastest'],
    [['[', ']'], 'Slower or faster, including fine speeds'],
    [['Shift'], 'Hold for fine control'],
    [['X'], 'Full stop'],
  ]],
  ['Steer', [
    [['↑', '↓'], 'Raise or lower the nose'],
    [['A', 'D'], 'Turn left or right (or the left and right arrows)'],
    [['Right-drag'], 'Turn the ship with the mouse (or Option-drag)'],
    [['Q', 'E'], 'Roll'],
    [['F'], 'Face your target'],
    [['R'], 'Level the ship'],
  ]],
  ['Travel', [
    [['O'], 'Choose a destination'],
    [['T'], 'Mark the next world (Shift+T goes back)'],
    [['U'], 'Unselect your target. Autopilot to it stops'],
    [['G'], 'Autopilot on or off'],
    [['Home'], 'Fly back to Earth from anywhere'],
    [['N'], 'Trip style: exact speed, or a Cruise of 10, 20, 30 or 60 seconds'],
    [['J'], 'Jump there instantly'],
  ]],
  ['Look', [
    [['Y'], 'Telescope: hold it to zoom in on what is in the middle of the screen. Drag to aim, scroll to zoom, G to fly there'],
    [['Drag'], 'Look around the ship. Let go and the view eases back'],
    [['Z'], 'Free cam: the view stays where you leave it while the ship carries on'],
    [['V'], 'Keep your target in view while you fly any direction'],
    [['C'], 'Chase or cockpit view'],
    [['Scroll'], 'Move closer to the ship or farther away'],
    [['P'], 'Photo mode'],
  ]],
  ['Display', [
    [['I'], 'About this place'],
    [['K'], 'Map, from the nearest stars to all we can see'],
    [['L'], 'Names on or off'],
    [['M'], 'Sound on or off'],
    [['H'], 'This help'],
    [['Esc'], 'Close'],
  ]],
];

const SETTINGS = [
  ['Ship', [
    { key: 'ship', name: 'Your ship', choices: [['tree', 'Living tree-ship'], ['wren', 'Wren scout']] },
  ]],
  ['Display', [
    { key: 'units', name: 'Units', choices: [['mi', 'Miles'], ['km', 'Kilometers']] },
    { key: 'quality', name: 'Quality', choices: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], note: 'High is always drawn at full sharpness. On Low and Medium the picture softens a little by itself if frames come slowly.' },
    { key: 'frameLimit', name: 'Frames a second, at most', choices: [[60, '60'], [30, '30'], [0, 'Unlimited']], note: 'Fewer frames keep the computer cooler. Trips always take exactly as long.' },
    { key: 'cooler', name: 'Cooler and quieter', note: 'Draws 30 frames a second, and takes a little longer to sharpen clouds after you stop moving. They end up just as sharp.' },
    { key: 'labels', name: 'Names of places' },
    { key: 'markers', name: 'Target and direction markers' },
    { key: 'galaxyMap', name: 'Map', note: 'Shows where you are in the Milky Way, or among the galaxies.' },
    { key: 'lightFromHome', name: 'Light from home', note: 'Between the stars, tells when the light now reaching you left Earth, and what was happening then.' },
    { key: 'beltOverlay', name: 'Show where the belts are', note: 'Outlines the asteroid and Kuiper belts. In reality they look empty.' },
  ]],
  ['The Last Journey', [
    { key: 'unlockJourney', name: 'Unlock it now', note: 'It opens by itself once you have visited three galaxies besides the Milky Way. Its symbol shows whenever you are outside the Milky Way.' },
  ]],
  ['Motion', [
    { key: 'reducedMotion', name: 'Reduced motion', note: 'Turns off drifting dust, camera sway and the wider view at speed, keeps the title scene still, and turns The Last Journey into still views with slow fades between them.' },
  ]],
  ['Sound', [
    { key: 'muted', name: 'Mute everything' },
    { key: 'masterVolume', name: 'Volume', range: [0, 1, 0.05] },
    { key: 'musicVolume', name: 'Music', range: [0, 1, 0.05] },
    { key: 'effectsVolume', name: 'Ship sounds', range: [0, 1, 0.05] },
  ]],
  ['Steering and looking', [
    { key: 'flipArrows', name: 'Flip the up and down arrow keys', note: 'Off: the up arrow raises the nose. On: it lowers it, like pushing a flight stick forward.' },
    { key: 'drag', name: 'Dragging the view', choices: [['look', 'Looks around'], ['steer', 'Steers the ship']], note: 'Right-drag or Option-drag does the other one. In Free cam, a plain drag always looks around.' },
    { key: 'mouseSensitivity', name: 'Drag speed', range: [0.25, 3, 0.05] },
    { key: 'invertY', name: 'Flip up and down when dragging', note: 'Off: drag down to look or steer down.' },
  ]],
];

function inline(parts) {
  return parts.map(({ kind, text, href }) => {
    if (kind === 'link') return h('a', { href, target: '_blank', rel: 'noopener' }, text);
    if (kind === 'text') return text;
    return h(kind, {}, text);
  });
}

export function createMenu({ settings, events }, { replayGuide, replayIntro, changed }) {
  const controls = h('div.columns', {}, ...CONTROLS.map(([title, rows]) =>
    h('section', {}, h('h3', {}, title), h('dl.keys', {}, ...rows.map(([keys, text]) =>
      h('div', {}, h('dt', {}, ...keys.map((name) => (name === '–' ? '–' : key(name)))), h('dd', {}, text)))))));

  const about = h('div', {},
    h('p', {}, 'One of these labels is always on screen. It describes the look of the place nearest to you.'),
    h('ul.truths', {}, ...TRUTH_MEANINGS.map(([label, text]) => h('li', {}, truthMark(label), h('p', {}, text)))),
    notesList());

  const refresh = [];
  function control({ key: name, choices, range }) {
    if (choices) {
      const buttons = choices.map(([value, text]) => ({
        value, button: h('button', { onclick: () => settings.set(name, value) }, text),
      }));
      refresh.push(() => buttons.forEach(({ value, button }) => button.setAttribute('aria-pressed', String(settings.get(name) === value))));
      return h('span.choices', {}, ...buttons.map(({ button }) => button));
    }
    if (range) {
      const [min, max, step] = range;
      const input = h('input', { type: 'range', min, max, step, id: `set-${name}`, oninput: () => settings.set(name, Number(input.value)) });
      const value = h('output', {});
      refresh.push(() => {
        input.value = settings.get(name);
        value.textContent = `${Math.round(settings.get(name) * 100)}%`;
      });
      return h('span.slider', {}, input, value);
    }
    const input = h('input.switch', { type: 'checkbox', id: `set-${name}`, onchange: () => settings.set(name, input.checked) });
    refresh.push(() => { input.checked = settings.get(name); });
    return input;
  }
  const options = h('div', {}, ...SETTINGS.map(([title, rows]) => h('section', {}, h('h3', {}, title),
    ...rows.map((row) => h('div.option', {},
      h(row.choices ? 'span' : 'label', row.choices ? {} : { htmlFor: `set-${row.key}` }, row.name, row.note && h('small', {}, row.note)),
      control(row))))),
  h('section', {}, h('h3', {}, 'Guide and intro'), h('div.option', {},
    h('span', {}, 'First-flight guide'), h('button', { onclick: () => { dialog.close(); replayGuide(); } }, 'Show it again')),
  h('div.option', {},
    h('span', {}, 'Title sequence'), h('button', { onclick: () => { dialog.close(); replayIntro(); } }, 'Replay intro'))));
  const refreshAll = () => refresh.forEach((update) => update());
  events.on('settings:changed', refreshAll);
  refreshAll();

  const credits = h('div.credits', {}, h('p.dim', {}, 'Loading the credits…'));
  let creditsLoaded = false;
  async function loadCredits() {
    if (creditsLoaded) return;
    creditsLoaded = true;
    try {
      const response = await fetch('./CREDITS.md');
      if (!response.ok) throw new Error(String(response.status));
      const nodes = [];
      for (const { kind, level, parts } of parseMarkdown(await response.text())) {
        if (kind === 'heading') {
          if (level > 1) nodes.push(h('h3', {}, ...inline(parts))); // the tab is already the title
        } else if (kind === 'item') {
          if (nodes.at(-1)?.tagName !== 'UL') nodes.push(h('ul', {}));
          nodes.at(-1).append(h('li', {}, ...inline(parts)));
        } else nodes.push(h('p', {}, ...inline(parts)));
      }
      credits.replaceChildren(...nodes);
    } catch {
      creditsLoaded = false;
      credits.replaceChildren(h('p', {}, 'The credits could not be loaded. Check your connection and open this tab again.'));
    }
  }

  const pages = [
    { id: 'controls', title: 'Controls', node: controls },
    { id: 'about', title: 'How real is this?', node: about },
    { id: 'settings', title: 'Settings', node: options },
    { id: 'credits', title: 'Credits', node: credits, show: loadCredits },
  ];
  const content = h('div.scroll', { tabIndex: -1 });
  const nav = h('nav', {}, ...pages.map((page) => {
    page.button = h('button', { onclick: () => show(page.id) }, page.title);
    return page.button;
  }));
  const dialog = h('dialog.menu', { 'aria-label': 'Menu', onclose: changed },
    h('header', {}, nav, h('button.close', { onclick: () => dialog.close(), 'aria-label': 'Close' }, key('Esc'))), content);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }); // the backdrop

  let current = 'controls';
  function show(id) {
    current = id;
    for (const page of pages) page.button.setAttribute('aria-pressed', String(page.id === id));
    const page = pages.find((entry) => entry.id === id);
    content.replaceChildren(page.node);
    content.scrollTop = 0;
    page.show?.();
  }

  return {
    dialog,
    open(id = 'controls') {
      show(id);
      if (!dialog.open) dialog.showModal();
      content.focus();
      changed();
    },
    close: () => dialog.close(),
    get isOpen() { return dialog.open; },
    get page() { return current; },
  };
}
