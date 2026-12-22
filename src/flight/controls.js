// Phase 1 keyboard and mouse input. Owned by the flight thread.

const KEYS = {
  ArrowUp: ['pitch', -1], ArrowDown: ['pitch', 1],
  ArrowLeft: ['yaw', 1], ArrowRight: ['yaw', -1],
  KeyQ: ['roll', 1], KeyE: ['roll', -1],
  KeyW: ['throttle', 1], KeyS: ['throttle', -1],
};

const isTyping = (target) => target instanceof Element && target.closest('input, select, textarea, [contenteditable]');

/** @param onKey called once per press with the KeyboardEvent code */
export function createControls(canvas, input, settings, onKey) {
  const held = new Set();
  const drag = { x: 0, y: 0 };

  addEventListener('keydown', (event) => {
    if (input.blocked || isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
    }
    if (!event.repeat) onKey(event.code);
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!canvas.hasPointerCapture(event.pointerId) || input.blocked) return;
    drag.x += event.movementX;
    drag.y += event.movementY;
  });

  return {
    /** Held keys as -1..1 axes, plus mouse drag in radians since the last read. */
    read() {
      const axes = { pitch: 0, yaw: 0, roll: 0, throttle: 0 };
      if (!input.blocked) for (const code of held) axes[KEYS[code][0]] += KEYS[code][1];
      const gain = 0.0025 * settings.get('mouseSensitivity');
      axes.dragYaw = -drag.x * gain;
      axes.dragPitch = -drag.y * gain * (settings.get('invertY') ? -1 : 1);
      drag.x = 0;
      drag.y = 0;
      return axes;
    },
  };
}
