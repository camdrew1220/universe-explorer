// Music and ship sounds, all made in the browser. Browsers only allow sound
// after a click, tap or key press, so nothing is created before the first one.
// This is made before the rest of the game, so the title screen can use it:
// read `ctx.flight`, `ctx.system` and `ctx.title` only when they are needed.

import { FINE_SPEEDS, SPEEDS } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { createMixer } from './mixer.js';
import { createMusic } from './music.js';
import { moodFor } from './score.js';
import { createShipSound } from './ship.js';
import { createTitleConductor } from './title.js';

const CUES = ['target', 'departed', 'arrived', 'canceled', 'blocked', 'jumped', 'camera'];
const VOLUME_KEYS = ['masterVolume', 'musicVolume', 'effectsVolume', 'muted'];
const SPEED_ORDER = [...FINE_SPEEDS, ...SPEEDS].map((speed) => speed.id);

export function createAudio(ctx) {
  const { settings, events } = ctx;
  let sound = null; // { context, mixer } after the first gesture
  let music = null; // the flight music and
  let ship = null; // ship sounds, once the game has the screen
  const titleOn = () => Boolean(ctx.title) && ctx.title.phase !== 'off';

  function start() {
    if (document.hidden || navigator.userActivation?.hasBeenActive === false) return;
    if (!sound) {
      try {
        const context = new AudioContext({ latencyHint: 'balanced' });
        const mixer = createMixer(context);
        mixer.setVolumes(settings.all(), 1.5);
        sound = { context, mixer };
      } catch (error) {
        console.error('Sound is not available.', error);
        sound = null;
        stopListening();
        return;
      }
    }
    if (sound.context.state !== 'running') sound.context.resume().catch(() => {});
  }
  // In the game any gesture will do. On the title screen, sound waits to be asked for.
  const wake = () => { if (sound || !titleOn()) start(); };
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
    if (sound?.context.state === 'running') ship?.cue(name, details);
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
    const body = ctx.system.get(id);
    return body.kind === 'moon' ? ctx.system.get(body.parent) : body;
  };

  function playFlightMusic(firstMove = null) {
    music ??= createMusic(sound.context, sound.mixer.music, { firstMove });
    const { nearestId, altitudeKm } = ctx.flight.state;
    const planet = planetOf(nearestId);
    music.update(moodFor(planet.id, altitudeKm, planet.radiusKm));
  }

  const conductor = createTitleConductor(ctx);

  return {
    /** Starts sound. The browser allows it only inside a click, tap or key press. */
    start,
    /** True once the browser has let sound start. */
    get running() { return sound?.context.state === 'running'; },
    update() {
      const settling = conductor.update(sound?.context.state === 'running' ? sound : null);
      if (sound?.context.state !== 'running') return;
      if (titleOn()) {
        // Near the end of the dive the flight music begins under the last chord.
        if (settling && ctx.flight) playFlightMusic(0);
        else if (!settling && music) { music.stop(); music = null; }
        if (ship) { ship.stop(); ship = null; }
        return;
      }
      if (!ctx.flight) return;
      playFlightMusic();
      ship ??= createShipSound(sound.context, sound.mixer.effects);
      const { speedKmS } = ctx.flight.state;
      ship.setEngine(speedKmS, speedKmS > LIGHT_SPEED_KM_S * 1.001);
    },
  };
}
