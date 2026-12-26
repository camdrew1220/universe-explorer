// The pause menu. A few quiet choices, by mouse or keyboard.

const button = (text, act) => {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  made.addEventListener('click', act);
  return made;
};
const QUALITY_NAMES = { low: 'Low', medium: 'Medium', high: 'High' };

export function createMenu(root, { settings, resume, startOver, leave }) {
  const panel = document.createElement('div');
  panel.className = 'voyage-menu';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Paused');
  root.append(panel);
  let sure = false;

  function draw() {
    const { muted, reducedMotion, quality } = settings.all();
    const again = document.activeElement?.dataset?.name;
    const levels = Object.keys(QUALITY_NAMES);
    const entries = [
      ['resume', 'Go on', resume],
      ['sound', muted ? 'Sound: off' : 'Sound: on', () => settings.set('muted', !muted)],
      ['motion', reducedMotion ? 'Motion: less' : 'Motion: full', () => settings.set('reducedMotion', !reducedMotion)],
      ['quality', `Picture: ${QUALITY_NAMES[quality]}`, () => settings.set('quality', levels[(levels.indexOf(quality) + 1) % levels.length])],
      ['over', sure ? 'Begin again? All growth is lost' : 'Begin again', () => { if (sure) startOver(); else { sure = true; draw(); } }],
      ['leave', 'Leave for Explore', leave],
    ];
    panel.replaceChildren(...entries.map(([name, text, act]) => {
      const made = button(text, () => { act(); if (!panel.hidden) draw(); });
      made.dataset.name = name;
      return made;
    }));
    [...panel.children].find((child) => child.dataset.name === again)?.focus();
  }
  panel.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const list = [...panel.children];
    list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus();
  });

  return {
    get open() { return !panel.hidden; },
    show() { sure = false; panel.hidden = false; draw(); panel.children[0].focus({ preventScroll: true }); },
    hide() { panel.hidden = true; },
    draw() { if (!panel.hidden) draw(); },
  };
}
