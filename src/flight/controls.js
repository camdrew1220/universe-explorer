// Keyboard and mouse input for flying. Meanings of the keys are in index.js.

const AXES = {
  ArrowUp: ['pitch', 1], ArrowDown: ['pitch', -1], // positive raises the nose
  ArrowLeft: ['yaw', 1], ArrowRight: ['yaw', -1],
  KeyA: ['yaw', 1], KeyD: ['yaw', -1],
  KeyQ: ['roll', 1], KeyE: ['roll', -1],
  KeyW: ['throttle', 1], KeyS: ['throttle', -1],
};
const TELESCOPE = 'KeyY'; // held
const RADIANS_PER_PIXEL = 0.0025;

const isTyping = (target) => target instanceof Element && target.closest('input, select, textarea, [contenteditable]');
// Space and Enter press a focused button, so the ship must leave them alone there.
const pressesControl = (event) => event.code === 'Space'
  && event.target instanceof Element && event.target.closest('button, a, summary, [role="button"]');

/**
 * @param onKey called once per press with the KeyboardEvent
 * @param looksFirst true while a plain drag must look around, whatever the `drag` setting says
 */
export function createControls(canvas, input, settings, onKey, looksFirst = () => false) {
  const held = new Set();
  const pointer = { id: null, look: false, x: 0, y: 0 };
  const moved = { x: 0, y: 0, lookX: 0, lookY: 0, wheel: 0 };
  let shift = false;
  let telescope = false;

  addEventListener('keydown', (event) => {
    shift = event.shiftKey;
    if (input.blocked || isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (pressesControl(event)) return;
    if (AXES[event.code]) held.add(event.code);
    if (event.code === TELESCOPE) telescope = true;
    if (AXES[event.code] || event.code === 'Space') event.preventDefault(); // no page scrolling
    if (!event.repeat) onKey(event);
  });
  addEventListener('keyup', (event) => {
    shift = event.shiftKey;
    held.delete(event.code);
    if (event.code === TELESCOPE) telescope = false;
    // macOS sends no keyup for keys released while Command is down.
    if (event.key === 'Meta') { held.clear(); telescope = false; }
  });
  addEventListener('blur', () => {
    held.clear();
    shift = telescope = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (pointer.id !== null) return;
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    const swap = event.button === 2 || event.altKey || event.ctrlKey;
    const look = (looksFirst() || settings.get('drag') === 'look') !== swap;
    Object.assign(pointer, { id: event.pointerId, look, x: event.clientX, y: event.clientY });
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer.id) return;
    if (!input.blocked) {
      moved[pointer.look ? 'lookX' : 'x'] += event.clientX - pointer.x;
      moved[pointer.look ? 'lookY' : 'y'] += event.clientY - pointer.y;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  const release = (event) => { if (event.pointerId === pointer.id) pointer.id = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const pixels = event.deltaY * [1, 16, 400][event.deltaMode];
    if (!input.blocked) moved.wheel += Math.max(-200, Math.min(200, pixels));
  }, { passive: false });

  return {
    /** Held keys as -1..1 axes, and mouse movement in radians since the last read. */
    read() {
      if (input.blocked) { held.clear(); telescope = false; } // a key released inside a panel must not stick
      const axes = { pitch: 0, yaw: 0, roll: 0, throttle: 0 };
      for (const code of held) axes[AXES[code][0]] += AXES[code][1];
      for (const name of Object.keys(axes)) axes[name] = Math.max(-1, Math.min(1, axes[name]));
      if (settings.get('flipArrows')) axes.pitch = -axes.pitch;
      const gain = RADIANS_PER_PIXEL * settings.get('mouseSensitivity');
      const flip = settings.get('invertY') ? -1 : 1;
      const result = {
        ...axes,
        fine: shift && !input.blocked,
        dragYaw: -moved.x * gain, dragPitch: -moved.y * gain * flip,
        lookYaw: -moved.lookX * gain, lookPitch: -moved.lookY * gain * flip,
        looking: pointer.id !== null && pointer.look && !input.blocked,
        dragging: pointer.id !== null && !input.blocked,
        wheel: moved.wheel,
        pixelsX: moved.x + moved.lookX, pixelsY: moved.y + moved.lookY, // any drag at all, for the telescope
        telescope,
      };
      Object.assign(moved, { x: 0, y: 0, lookX: 0, lookY: 0, wheel: 0 });
      return result;
    },
  };
}
