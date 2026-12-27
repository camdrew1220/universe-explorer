// Music and ship sounds, all made in the browser. Browsers only allow sound
// after a click, tap or key press, so nothing is created before the first one.
// This is made before the rest of the game, so the title screen can use it:
// read `ctx.flight`, `ctx.atlas` and `ctx.title` only when they are needed.

import { FINE_SPEEDS, SPEEDS } from '../core/speeds.js';
import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { createJourneyConductor } from './journey.js';
import { engineAt } from './journey-score.js';
import { createMixer } from './mixer.js';
import { GALAXIES_NEEDED } from '../journey/progress.js';
import { distanceKm } from '../core/frames.js';
import { currentPlace, galacticPlace } from '../core/navigation.js';
import { createMusic } from './music.js';
import { createCathedralMusic, depthInto } from './region.js';
import { MOODS, moodAmongStars, moodFor } from './score.js';
import { createShipSound } from './ship.js';
import { createTitleConductor } from './title.js';

const CUES = ['target', 'departed', 'arrived', 'canceled', 'blocked', 'jumped', 'camera'];
const VOLUME_KEYS = ['masterVolume', 'musicVolume', 'effectsVolume', 'muted'];
const LOOK_AGAIN_SECONDS = 0.5; // how often to ask what is nearby
const SETTLE_SECONDS = 2.5; // a place flown past in less than this does not change the music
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
      if (name === 'jumped' && ctx.atlas.get(payload.targetId).group === 'edge') return; // arriving there is silent
      cue(name);
    });
  }
  // The third galaxy: the symbol of The Last Journey appears, with the note that will stand for home.
  events.on('journey:visited', ({ count }) => { if (count === GALAXIES_NEEDED) cue('found'); });
  events.on('flight:speed', ({ speedId }) => cue('speed', { step: SPEED_ORDER.indexOf(speedId) }));

  /** The planet a place belongs to: moons share their planet's music. */
  const planetOf = (id) => {
    const body = ctx.atlas.get(id);
    return body.kind === 'moon' ? ctx.atlas.get(body.parent) : body;
  };

  // What to play here. A new answer has to last a moment before the music follows it.
  let mood = null;
  let next = { mood: null, since: 0 };
  let lookedAt = -Infinity;
  let cathedral = null; // the title's instruments, while in that region

  function moodHere() {
    const { state } = ctx.flight;
    const here = currentPlace(state, ctx.atlas);
    if (ctx.journey?.phase === 'still') return 'edge'; // only single notes
    if (here.away) return moodAmongStars(here, galacticPlace(state.position).centerLy);
    const planet = planetOf(state.nearestId);
    const known = moodFor(planet.id, state.altitudeKm, planet.radiusKm);
    return Object.keys(MOODS).find((name) => MOODS[name] === known);
  }
  function chooseMood() {
    const now = sound.context.currentTime;
    if (mood && now - lookedAt < LOOK_AGAIN_SECONDS) return;
    lookedAt = now;
    const wanted = moodHere();
    if (wanted !== next.mood) next = { mood: wanted, since: now };
    if (!mood || now - next.since >= SETTLE_SECONDS) mood = next.mood;
  }

  function playFlightMusic(firstMove = null) {
    chooseMood();
    if (mood === 'cathedral') {
      music?.stop(6);
      music = null;
      cathedral ??= createCathedralMusic(sound.context, sound.mixer.music);
      const place = ctx.atlas.get('cathedral');
      cathedral.follow(depthInto(distanceKm(ctx.flight.state.position, place.position), place.radiusKm));
      return;
    }
    cathedral?.finish();
    cathedral = null;
    music ??= createMusic(sound.context, sound.mixer.music, { firstMove });
    music.update(MOODS[mood]);
  }
  function stopFlightMusic(seconds) {
    music?.stop(seconds);
    cathedral?.finish();
    music = cathedral = mood = null;
    next = { mood: null, since: 0 };
  }

  const conductor = createTitleConductor(ctx);
  const journeyConductor = createJourneyConductor(ctx);

  return {
    /** Starts sound. The browser allows it only inside a click, tap or key press. */
    start,
    /** Fades everything away, before the page is left. */
    fadeOut(seconds) { sound?.mixer.setVolumes({ ...settings.all(), muted: true }, seconds / 4); },
    /** True once the browser has let sound start. */
    get running() { return sound?.context.state === 'running'; },
    /** The name of the music playing now, or null. */
    get mood() { return mood; },
    update() {
      const settling = conductor.update(sound?.context.state === 'running' ? sound : null);
      if (sound?.context.state !== 'running') return;
      if (titleOn()) {
        journeyConductor.update(sound); // it ends when the title is played again
        // Near the end of the dive the flight music begins under the last chord.
        if (settling && ctx.flight) playFlightMusic(0);
        else if (!settling && (music || cathedral)) stopFlightMusic();
        if (ship) { ship.stop(); ship = null; }
        return;
      }
      if (!ctx.flight) return;
      const { phase = 'off', time } = ctx.journey ?? {};
      if (journeyConductor.update(sound)) playFlightMusic(phase === 'home' ? 0 : null);
      else if (music || cathedral) stopFlightMusic(6);
      ship ??= createShipSound(sound.context, sound.mixer.effects);
      const { speedKmS } = ctx.flight.state;
      ship.setEngine(speedKmS, speedKmS > LIGHT_SPEED_KM_S * 1.001);
      ship.setPresence(engineAt(phase, time));
    },
  };
}
