// Mouse and keys to the few numbers the rules need. The ship turns toward the mouse, and the
// arrow keys (or A and D) do the same. Whichever was used last is in charge.

import { TUNING as T } from './tuning.js';
import { clamp } from './rules/math.js';

const HELD = {
  KeyW: 'thrust', KeyS: 'brake', Space: 'give',
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right',
};
const PRESSED = { ShiftLeft: 'burst', ShiftRight: 'burst', KeyE: 'pulse' };

/** From a share of the way to full steering, to steering: still in the middle, finer near it. */
export function mouseCurve(x, y) {
  const far = Math.hypot(x, y);
  if (far <= T.mouse.still) return { x: 0, y: 0 };
  const power = clamp((far - T.mouse.still) / (T.mouse.full - T.mouse.still)) ** T.mouse.curve;
  return { x: (x / far) * power, y: (y / far) * power };
}

export function createControls(canvas, { onKey }) {
  const held = new Set();
  const pressed = new Set();
  let mouse = null; // from the middle, as a share of the window's smaller side, up is positive
  let mouseSince = null; // where it was when a key last steered
  let button = false;
  let choose = 0;
  let blocked = true;
  const smoothed = { x: 0, y: 0 };

  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!event.repeat && onKey(event)) { event.preventDefault(); return; }
    if (blocked) return;
    const name = HELD[event.code];
    if (name) {
      event.preventDefault();
      held.add(event.code);
      if (['left', 'right', 'up', 'down'].includes(name)) {
        mouseSince = mouse && { ...mouse };
        if (!event.repeat && (name === 'left' || name === 'right')) choose = name === 'left' ? -1 : 1;
      }
    }
    if (PRESSED[event.code] && !event.repeat) { event.preventDefault(); pressed.add(PRESSED[event.code]); }
  });
  addEventListener('keyup', (event) => {
    held.delete(event.code);
    // macOS never says that a key was let go while Command is held.
    if (event.key === 'Meta') held.clear();
  });
  const letGo = () => { held.clear(); pressed.clear(); button = false; };
  addEventListener('blur', letGo);
  canvas.addEventListener('pointermove', (event) => {
    const least = Math.min(innerWidth, innerHeight);
    mouse = { x: (event.clientX - innerWidth / 2) / least, y: -(event.clientY - innerHeight / 2) / least };
    if (mouseSince && Math.hypot(mouse.x - mouseSince.x, mouse.y - mouseSince.y) > 0.03) mouseSince = null;
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || blocked) return;
    button = true;
    canvas.setPointerCapture(event.pointerId);
  });
  for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => { button = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const down = (name) => [...held].some((code) => HELD[code] === name);
  return {
    /** Stop listening to flight keys, while a menu is open. */
    block(on) { blocked = on; if (on) letGo(); },
    /** Where the mouse is, for the small light that shows it, or null while keys steer. */
    get mouse() { return mouseSince ? null : mouse; },
    read(dt) {
      const keys = { x: (down('right') ? 1 : 0) - (down('left') ? 1 : 0), y: (down('up') ? 1 : 0) - (down('down') ? 1 : 0) };
      const byMouse = mouse && !mouseSince ? mouseCurve(mouse.x, mouse.y) : { x: 0, y: 0 };
      const keyed = keys.x || keys.y;
      // Keys are all or nothing, so they ease in; the mouse is taken as it is.
      const k = 1 - Math.exp(-dt * 9);
      smoothed.x += (keys.x - smoothed.x) * k;
      smoothed.y += (keys.y - smoothed.y) * k;
      const input = {
        steerX: blocked ? 0 : clamp(smoothed.x + (keyed ? 0 : byMouse.x), -1, 1),
        steerY: blocked ? 0 : clamp(smoothed.y + (keyed ? 0 : byMouse.y), -1, 1),
        thrust: !blocked && (down('thrust') || button),
        brake: down('brake'),
        give: down('give'),
        burst: pressed.has('burst'),
        pulse: pressed.has('pulse'),
        choose,
        point: mouse && !mouseSince ? clamp(mouse.x / 0.3, -1, 1) : null,
      };
      pressed.clear();
      choose = 0;
      return input;
    },
  };
}
