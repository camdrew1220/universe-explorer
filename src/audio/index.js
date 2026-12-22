// Music and ship sounds, all made in the browser. Browsers only allow sound
// after a click, tap or key press, so nothing is created before the first one.

import { FINE_SPEEDS, SPEEDS } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { createMixer } from './mixer.js';
import { createMusic } from './music.js';
import { moodFor } from './score.js';
import { createShipSound } from './ship.js';

const CUES = ['target', 'departed', 'arrived', 'canceled', 'blocked', 'jumped', 'camera'];
const VOLUME_KEYS = ['masterVolume', 'musicVolume', 'effectsVolume', 'muted'];
const SPEED_ORDER = [...FINE_SPEEDS, ...SPEEDS].map((speed) => speed.id);

export function createAudio({ system, settings, events, flight }) {
  let sound = null; // { context, mixer, music, ship } after the first gesture

  function wake() {
    if (document.hidden || navigator.userActivation?.hasBeenActive === false) return;
    if (!sound) {
      try {
        const context = new AudioContext({ latencyHint: 'balanced' });
        const mixer = createMixer(context);
        mixer.setVolumes(settings.all(), 1.5);
        sound = {
          context, mixer,
          music: createMusic(context, mixer.music),
          ship: createShipSound(context, mixer.effects),
        };
      } catch (error) {
        console.error('Sound is not available.', error);
        sound = null;
        stopListening();
        return;
      }
    }
    if (sound.context.state !== 'running') sound.context.resume().catch(() => {});
  }
  const GESTURES = ['pointerup', 'keydown', 'touchend'];
  const stopListening = () => { for (const name of GESTURES) removeEventListener(name, wake, true); };
  for (const name of GESTURES) addEventListener(name, wake, true);

  document.addEventListener('visibilitychange', () => {
    if (!sound) return;
    (document.hidden ? sound.context.suspend() : sound.context.resume()).catch(() => {});
  });

  events.on('settings:changed', ({ key }) => {
    if (VOLUME_KEYS.includes(key)) sound?.mixer.setVolumes(settings.all());
  });
  const cue = (name, details) => {
    if (sound?.context.state === 'running') sound.ship.cue(name, details);
  };
  for (const name of CUES) {
    events.on(`flight:${name}`, (payload) => {
      if (name === 'target' && !payload?.targetId) return;
      cue(name);
    });
  }
  events.on('flight:speed', ({ speedId }) => cue('speed', { step: SPEED_ORDER.indexOf(speedId) }));

  /** The planet a place belongs to: moons share their planet's music. */
  const planetOf = (id) => {
    const body = system.get(id);
    return body.kind === 'moon' ? system.get(body.parent) : body;
  };

  return {
    /** True once the browser has let sound start. */
    get running() { return sound?.context.state === 'running'; },
    update() {
      if (sound?.context.state !== 'running') return;
      const { nearestId, altitudeKm, speedKmS } = flight.state;
      const planet = planetOf(nearestId);
      sound.music.update(moodFor(planet.id, altitudeKm, planet.radiusKm));
      sound.ship.setEngine(speedKmS, speedKmS > LIGHT_SPEED_KM_S * 1.001);
    },
  };
}
