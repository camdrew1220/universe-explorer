// Which worlds can dim the Sun for which others. Positions hold still while
// the app runs, so this is worked out once. Pure math.

import { addScaled, distance, dot, length, normalize, sub } from '../core/vec3.js';

/** Up to `limit` bodies whose shadow, with its soft edge, touches `body`. */
export function shadowCasters(body, system, limit = 3) {
  const sun = system.get('sun');
  if (body.id === 'sun') return [];
  const toSun = normalize(sub(sun.position, body.position));
  const spread = sun.radiusKm / distance(sun.position, body.position);
  const familyOf = (entry) => (entry.kind === 'moon' ? entry.parent : entry.id);
  return system.bodies
    .filter((other) => other.id !== body.id && other.id !== 'sun' && familyOf(other) === familyOf(body))
    .map((other) => {
      const offset = sub(other.position, body.position);
      const along = dot(offset, toSun);
      const miss = length(addScaled(offset, toSun, -along));
      return { other, along, slack: other.radiusKm + body.radiusKm + along * spread - miss };
    })
    .filter(({ along, slack }) => along > 0 && slack > 0)
    .sort((a, b) => b.slack - a.slack)
    .slice(0, limit)
    .map(({ other }) => other);
}

/** True when the whole body sits in the caster's full shadow. */
export function isDeepEclipse(body, caster, sun) {
  const toSun = normalize(sub(sun.position, body.position));
  const offset = sub(caster.position, body.position);
  const along = dot(offset, toSun);
  const miss = length(addScaled(offset, toSun, -along));
  const umbraKm = caster.radiusKm - along * (sun.radiusKm / distance(sun.position, body.position));
  return along > 0 && miss + body.radiusKm < umbraKm;
}
