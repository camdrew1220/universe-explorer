// Names where the ship is. Pure.

export { currentPlace } from '../core/navigation.js';

/** Worlds with no solid ground: their edge is the cloud tops, or the Sun's bright surface. */
export function edgeName(body) {
  if (body.id === 'sun') return 'visible surface';
  return ['jupiter', 'saturn', 'uranus', 'neptune'].includes(body.id) ? 'cloud tops' : 'surface';
}
