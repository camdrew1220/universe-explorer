// The title sequence's shared clock: what happens when, and nothing about how it
// looks or sounds. The pictures (src/title/), the words (src/ui/title/) and
// the music (src/audio/) all read this file, so they always agree.
// Pure: no Three.js and no DOM, so Node can test it. Times are in seconds.

import { createCurve } from './curve.js';

/** Scenes in order. Each picture melts into the next across its boundary, and the last one stays. */
export const SCENES = Object.freeze([
  { id: 'blossom', start: 0, end: 6 },
  { id: 'leaving', start: 6, end: 13 },
  { id: 'galaxy', start: 13, end: 18 },
  { id: 'web', start: 18, end: 24 },
  { id: 'cathedral', start: 24, end: 40 },
].map(Object.freeze));

/** Moments worth a change in the music. `sunrise` is when sunlight clears Earth's edge. */
export const MOMENTS = Object.freeze({
  firstBlossom: 0.8,
  allBlossoms: 3.2,
  sunrise: 8.2,
  wholeGalaxy: 16.2,
  web: 18.6,
  gathering: 21.8, // the web's strands start to draw together into pillars
  cathedralPeak: 32,
});

/** Opacity of each piece of text through the story, as [time, opacity] with smooth steps between. */
export const TEXT = Object.freeze({
  title: Object.freeze([[28, 0], [31, 1]]),
  line: Object.freeze([[31.5, 0], [34.5, 1]]),
  // Leaving early is called Skip and stays faint. As the title arrives it makes way for Begin.
  skip: Object.freeze([[2, 0], [4, 0.62], [28.5, 0.62], [30, 0]]),
  // The accuracy label: the cathedral is Imagined.
  imagined: Object.freeze([[25.5, 0], [27.5, 1]]),
});

/**
 * Begin brightens slowly until the story has ended, to say that there is nothing left to
 * wait for. In seconds since the story began, because story time slows down by then.
 */
export const BEGIN = Object.freeze([[30.5, 0], [32.5, 0.3], [41, 1]]);

/** Where each kind of visit starts. */
export const STARTS = Object.freeze({
  intro: Object.freeze({ time: 0 }),
  /** Seen before: straight into the cathedral with the title up, to stay. */
  cathedral: Object.freeze({ time: 28 }),
  /** Reduced motion: stays in the cathedral at this moment, with only the light changing. */
  calm: Object.freeze({ time: 32 }),
});

/**
 * The end. From cathedralPeak the camera slows, and then drifts gently between two
 * places in the aisle for as long as the viewer stays.
 */
export const REST = Object.freeze({ near: 35.5, far: 39.5, seconds: 64, slowing: 12 });
/** Seconds of playing after which the story counts as told, and can be asked for again. */
export const TOLD_AT = 40;
const AGAIN_SECONDS = 2;
const ARRIVAL_SECONDS = 16; // on a return visit, from the first picture to the resting place

const drift = (seconds) => REST.far - ((REST.far - REST.near) * (1 - Math.cos((2 * Math.PI * seconds) / REST.seconds))) / 2;
/** From full pace at cathedralPeak to a standstill at REST.far. */
function slowDown(seconds) {
  const t = seconds / REST.slowing;
  return MOMENTS.cathedralPeak + REST.slowing * t * (1 - t) ** 2 + (REST.far - MOMENTS.cathedralPeak) * t * t * (3 - 2 * t);
}

/** Begin: the dive to the ship beside Earth. With reduced motion, a fade instead. */
export const DIVE = Object.freeze({ seconds: 4, textFadeSeconds: 0.5 });
export const FADE = Object.freeze({ seconds: 2.4 }); // dark at the halfway point

const SLOWING = 1.2; // seconds over which the story slows to a hold and picks up again

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** Read a [time, value] track. */
export function readTrack(track, time) {
  if (time <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [end, to] = track[i];
    if (time >= end) continue;
    const [start, from] = track[i - 1];
    return from + (to - from) * smooth((time - start) / (end - start));
  }
  return track.at(-1)[1];
}

export const sceneAt = (time) => SCENES.find((scene) => time < scene.end) ?? SCENES.at(-1);

/**
 * Text opacities. Return visits and reduced motion have the words up from the start.
 * @param seconds since the story began
 */
export function textAt(time, mode = 'intro', seconds = time) {
  if (mode !== 'intro') return { title: 1, line: 1, skip: 0, begin: 1, imagined: 1 };
  const text = Object.fromEntries(Object.entries(TEXT).map(([name, track]) => [name, readTrack(track, time)]));
  return { ...text, begin: readTrack(BEGIN, seconds) };
}

/** Story time after `seconds` of playing. Every visit ends in the same slow drift. */
function createRoad(mode, startTime) {
  if (mode === 'calm') return { storyAt: () => startTime, restingAt: 0 };
  if (mode === 'cathedral') {
    const arrive = createCurve([[0, startTime], [ARRIVAL_SECONDS, REST.far]]);
    return { storyAt: (seconds) => (seconds < ARRIVAL_SECONDS ? arrive(seconds) : drift(seconds - ARRIVAL_SECONDS)), restingAt: 0 };
  }
  const restingAt = MOMENTS.cathedralPeak - startTime;
  const still = restingAt + REST.slowing;
  return {
    storyAt(seconds) {
      if (seconds < restingAt) return startTime + seconds;
      return seconds < still ? slowDown(seconds - restingAt) : drift(seconds - still);
    },
    restingAt,
  };
}

/**
 * The running clock. `phase` goes 'playing' -> 'diving' -> 'off'.
 * @param mode 'intro' | 'cathedral' | 'calm'
 */
export function createTitleClock(mode, startTime = STARTS[mode].time) {
  const state = {
    mode,
    phase: 'playing',
    time: startTime, // story time, 0 to REST.far
    told: mode !== 'intro', // the whole story has been played
    resting: 0, // seconds since the camera began to settle in the cathedral
    ambient: 0, // real seconds; keeps running while the story holds
    scene: sceneAt(startTime).id,
    holding: false, // waiting for something to load
    begun: false, // Begin was pressed; the dive starts as soon as the game is ready
    dive: 0, // 0 to 1 through the dive or the fade
    rewind: 0, // 0 to 1: how dark it is before the story plays again; see index.js
    diveSeconds: mode === 'calm' ? FADE.seconds : DIVE.seconds,
    text: { ...textAt(startTime, mode), again: 0 }, // `again` offers the story from the beginning
  };
  const road = createRoad(mode, startTime);
  let played = 0; // seconds along the road; stands still while the story holds
  let rate = 1;
  let again = 0;
  let textAtBegin = null;
  let sinceBegin = 0;

  return {
    state,
    begin() {
      if (state.begun) return false;
      state.begun = true;
      textAtBegin = { ...state.text };
      return true;
    },
    /**
     * @param sceneReady (id) => can this scene be shown yet?
     * @param gameReady can the dive start?
     */
    update(dt, sceneReady, gameReady) {
      if (state.phase === 'off') return;
      const step = Math.min(dt, 0.1); // a hidden tab pauses the film instead of skipping through it
      state.ambient += step;
      if (state.phase === 'playing' && state.begun && gameReady) state.phase = 'diving';
      state.holding = false;
      if (state.phase === 'diving') {
        state.dive = clamp01(state.dive + step / state.diveSeconds);
        if (state.dive === 1) state.phase = 'off';
      } else {
        // Never enter a scene that is not ready: slow to a stop before its edge instead.
        const { end } = sceneAt(state.time);
        const next = SCENES[SCENES.findIndex((scene) => scene.id === state.scene) + 1];
        const blocked = next !== undefined && !sceneReady(next.id);
        state.holding = state.begun || (blocked && road.storyAt(played + SLOWING / 2) >= end);
        rate += ((state.holding ? 0 : 1) - rate) * (1 - Math.exp(-step / (SLOWING / 3)));
        const onward = played + step * rate;
        if (!blocked || road.storyAt(onward) < end) played = onward;
        state.time = road.storyAt(played);
        state.scene = sceneAt(state.time).id;
        state.told ||= startTime + played >= TOLD_AT;
        state.resting = Math.max(0, played - road.restingAt);
      }
      if (state.told && mode !== 'calm') again = Math.min(1, again + step / AGAIN_SECONDS);
      state.text = { ...textAt(state.time, mode, startTime + played), again: smooth(again) };
      if (state.begun) {
        sinceBegin += step;
        const left = 1 - smooth(clamp01(sinceBegin / DIVE.textFadeSeconds));
        for (const name of Object.keys(state.text)) state.text[name] = textAtBegin[name] * left;
      }
    },
  };
}
