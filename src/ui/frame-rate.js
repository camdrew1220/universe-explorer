// The frame rate, shown only when the address ends in ?fps. For checking that a
// computer keeps up: watch it for a few seconds while flying.

import { getQuality } from '../engine/quality.js';
import { h, setText } from './dom.js';

const WINDOW_S = 2;

/** Sums up frame lengths in seconds. The slowest is the 99th in 100, so one hiccup does not hide the rest. */
export function summarize(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const total = sorted.reduce((sum, dt) => sum + dt, 0);
  return { fps: Math.round(sorted.length / total), slowMs: Math.round(sorted[Math.floor(sorted.length * 0.99)] * 1000) };
}

export function createFrameRate({ view, settings, params }) {
  const element = h('p.frame-rate', { hidden: !params.has('fps') }, 'Measuring…');
  let times = [];
  let total = 0;
  return {
    element,
    add(dt) {
      if (element.hidden || !(dt > 0)) return;
      times.push(dt);
      total += dt;
      if (total < WINDOW_S) return;
      const { fps, slowMs } = summarize(times);
      times = [];
      total = 0;
      const full = Math.min(globalThis.devicePixelRatio || 1, getQuality(settings).pixelRatio);
      const quality = settings.get('quality');
      setText(element, `${fps} frames a second, slowest ${slowMs} ms. ${quality[0].toUpperCase()}${quality.slice(1)} quality, `
        + `${Math.round((view.size.pixelRatio / full) * 100)}% sharpness.`);
    },
  };
}
