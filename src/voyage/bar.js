// How much light I have: a small gold bar in the corner. No numbers. Growing leaves makes it longer.

import { TUNING as T } from './tuning.js';
import { isStaged } from './rules/echoes.js';
import { capacityOf } from './rules/growth.js';
import { toward } from './rules/math.js';

export function createBar(root) {
  const bar = document.createElement('div');
  bar.className = 'light';
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-label', 'Light');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  const fill = document.createElement('i');
  bar.append(fill);
  root.append(bar);
  let shown = null;
  let show = 0;
  let glow = 0;
  let said = null;
  return {
    update(dt, state, full) {
      const most = capacityOf(state);
      const share = Math.min(1, state.light / most);
      shown = shown === null ? share : shown + (share - shown) * toward(dt, 8);
      const flying = (state.phase === 'fly' || state.phase === 'dormant') && !isStaged(state.echo) && !state.done?.silent; // after the Silent Galaxy, my light no longer drains
      show += ((flying ? 1 : 0) - show) * toward(dt, 3);
      glow = full ? 1 : Math.max(0, glow - dt / T.bloom);
      const low = share < T.light.low ? 0.5 + 0.5 * Math.sin(state.time * 5) : 0;
      bar.style.opacity = show.toFixed(3);
      bar.style.width = `${(1.4 * most).toFixed(0)}px`;
      fill.style.transform = `scaleX(${shown.toFixed(4)})`;
      fill.style.opacity = (1 - 0.45 * low).toFixed(3);
      bar.style.boxShadow = glow > 0 ? `0 0 ${(16 * glow).toFixed(1)}px rgb(255 205 120 / ${(0.9 * glow).toFixed(2)})` : 'none';
      const now = Math.round(share * 20) * 5;
      if (now !== said) { said = now; bar.setAttribute('aria-valuenow', now); }
    },
  };
}
