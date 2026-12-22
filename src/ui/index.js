// Phase 1 stand-in: a plain text display. Owned by the interface thread.

import { LIGHT_SPEED_KM_S, formatDistance, formatDuration, formatSpeed } from '../core/units.js';
import { FTL_WARNING, getSpeed } from '../core/speeds.js';
import { distance } from '../core/vec3.js';

const LABELS = { real: 'Real data', modeled: 'Modeled', imagined: 'Imagined' };

export function createUI({ view, system, settings, flight, worlds }, root) {
  const element = (className) => {
    const node = document.createElement('p');
    node.className = className;
    root.append(node);
    return node;
  };
  const hud = element('hud');
  const accuracy = element('hud-accuracy');
  const marker = element('hud-marker');

  return {
    update() {
      const { state } = flight;
      const units = settings.get('units');
      const speed = getSpeed(state.speedId);
      const nearest = system.get(state.nearestId);
      const lines = [
        `Speed: ${formatSpeed(state.speedKmS, units)}`,
        `Selected: ${speed.label}${speed.fasterThanLight ? ` — ${FTL_WARNING}` : ''}`,
        `Nearest: ${nearest.name}, ${formatDistance(state.altitudeKm, units)} up`,
      ];
      marker.hidden = true;
      if (state.targetId) {
        const target = system.get(state.targetId);
        const km = distance(state.position, target.position);
        lines.push(
          `Target: ${target.name}, ${formatDistance(km, units)}`,
          `Light takes ${formatDuration(km / LIGHT_SPEED_KM_S)}`);
        const spot = view.project(target.position, target.radiusKm);
        marker.hidden = !settings.get('markers') || !spot.onScreen;
        marker.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
        marker.textContent = target.name;
      }
      if (state.trip) lines.push(`Arriving in ${formatDuration(state.trip.remainingSeconds)}`);
      lines.push('W/S throttle · drag or arrows steer · 1–9 speed · T target · G autopilot · J jump · C view · X stop');
      hud.textContent = lines.join('\n');
      accuracy.textContent = LABELS[worlds.accuracyOf(nearest).label];
    },
  };
}
