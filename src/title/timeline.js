// The title sequence's shared clock: what happens when, and nothing about how it
// looks or sounds. The pictures (src/title/), the words (src/ui/title/) and
// the music (src/audio/) all read this file, so they always agree.
// Pure: no Three.js and no DOM, so Node can test it. Times are in seconds.

import { createCurve } from './curve.js';

/** The whole story, played once. The picture at LOOP_SECONDS is the picture at 0. */
export const LOOP_SECONDS = 40;

/** Scenes in order. Each picture melts into the next across its boundary. */
export const SCENES = Object.freeze([
  { id: 'blossom', start: 0, end: 6 },
  { id: 'leaving', start: 6, end: 13 },
  { id: 'cathedral', start: 13, end: 30 },
  { id: 'galaxy', start: 30, end: 35 },
  { id: 'web', start: 35, end: 40 },
].map(Object.freeze));

/** Moments worth a change in the music. `sunrise` is when sunlight clears Earth's edge. */
export const MOMENTS = Object.freeze({
  firstBlossom: 0.8,
  allBlossoms: 3.2,
  sunrise: 8.2,
  pillarsRise: 13,
  cathedralPeak: 21,
  pillarsShrink: 30,
  wholeGalaxy: 33.2,
  web: 35.6,
  branches: 38,
});

/** Opacity of each piece of text through the story, as [time, opacity] with smooth steps between. */
export const TEXT = Object.freeze({
  title: Object.freeze([[17, 0], [20, 1], [29.5, 1], [31.5, 0]]),
  line: Object.freeze([[20.5, 0], [23.5, 1], [29.2, 1], [31, 0]]),
  // Begin works from the start, but stays quiet while there is still more to see.
  prompt: Object.freeze([[3.5, 0], [5.5, 0.5], [38, 0.5], [40, 0]]),
  // The accuracy label: the cathedral is Imagined.
  imagined: Object.freeze([[14.5, 0], [16.5, 1], [29.5, 1], [31.5, 0]]),
});

/** After the story, Begin comes up fully with the title: now is the time to press it. */
const LAST_PROMPT = Object.freeze([[18.5, 0], [22, 1]]);

/** Where each kind of visit starts. */
export const STARTS = Object.freeze({
  intro: Object.freeze({ time: 0 }),
  /** Seen before: straight into the cathedral with the title up, to stay. */
  cathedral: Object.freeze({ time: 17 }),
  /** Reduced motion: stays in the cathedral at this moment, with only the light changing. */
  calm: Object.freeze({ time: 21 }),
});

/**
 * After the blossom the camera pulls back once more, quickly, and settles in the
 * cathedral under the title. [seconds since the story ended, story time]
 */
export const RETURN = Object.freeze([[0, 0], [1.5, 1.6], [3.2, 5], [4.8, 9], [6.4, 13], [9, 17], [13, 21.5], [18, 24.5]]);
/** There it drifts slowly out and back for as long as the viewer stays. */
export const REST = Object.freeze({ from: 24.5, to: 28.5, seconds: 64 });
const ARRIVAL_SECONDS = 12; // on a return visit, from the first picture to the resting place

const drift = (seconds) => REST.from + ((REST.to - REST.from) * (1 - Math.cos((2 * Math.PI * seconds) / REST.seconds))) / 2;
const comeBack = createCurve(RETURN);
const BACK_IN_CATHEDRAL = RETURN.find(([, time]) => time === 13)[0];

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

/** Text opacities. Return visits and reduced motion have the words up from the start. */
export function textAt(time, { mode = 'intro', told = false } = {}) {
  if (mode !== 'intro') return { title: 1, line: 1, prompt: 1, imagined: 1 };
  const text = Object.fromEntries(Object.entries(TEXT).map(([name, track]) => [name, readTrack(track, time)]));
  if (told) text.prompt = readTrack(LAST_PROMPT, time);
  return text;
}

/**
 * Story time after `seconds` of playing. The intro runs once from start to end and
 * comes back to the cathedral; a return visit starts there. Both then stay.
 */
function createRoad(mode, startTime) {
  if (mode === 'calm') return { storyAt: () => startTime, toldAt: 0, restingAt: 0 };
  const settle = (curve, length) => (seconds) => (seconds < length ? curve(seconds) : drift(seconds - length));
  if (mode === 'cathedral') {
    return { storyAt: settle(createCurve([[0, startTime], [ARRIVAL_SECONDS, REST.from]]), ARRIVAL_SECONDS), toldAt: 0, restingAt: 0 };
  }
  const toldAt = LOOP_SECONDS - startTime;
  const after = settle(comeBack, RETURN.at(-1)[0]);
  return {
    storyAt: (seconds) => (seconds < toldAt ? startTime + seconds : after(seconds - toldAt)),
    toldAt,
    restingAt: toldAt + BACK_IN_CATHEDRAL,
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
    time: startTime, // story time, 0 to LOOP_SECONDS
    told: mode !== 'intro', // the whole story has been played
    resting: 0, // seconds since the camera came to the cathedral to stay
    ambient: 0, // real seconds; keeps running while the story holds
    scene: sceneAt(startTime).id,
    holding: false, // waiting for something to load
    begun: false, // Begin was pressed; the dive starts as soon as the game is ready
    dive: 0, // 0 to 1 through the dive or the fade
    diveSeconds: mode === 'calm' ? FADE.seconds : DIVE.seconds,
    text: textAt(startTime, { mode, told: mode !== 'intro' }),
  };
  const road = createRoad(mode, startTime);
  let played = 0; // seconds along the road; stands still while the story holds
  let rate = 1;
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
        const next = SCENES[(SCENES.findIndex((scene) => scene.id === state.scene) + 1) % SCENES.length];
        const blocked = !sceneReady(next.id);
        state.holding = state.begun || (blocked && road.storyAt(played + SLOWING / 2) >= end);
        rate += ((state.holding ? 0 : 1) - rate) * (1 - Math.exp(-step / (SLOWING / 3)));
        const onward = played + step * rate;
        if (!blocked || road.storyAt(onward) < end) played = onward;
        state.time = road.storyAt(played);
        state.scene = sceneAt(state.time).id;
        state.told = played >= road.toldAt;
        state.resting = Math.max(0, played - road.restingAt);
      }
      state.text = textAt(state.time, state);
      if (state.begun) {
        sinceBegin += step;
        const left = 1 - smooth(clamp01(sinceBegin / DIVE.textFadeSeconds));
        for (const name of Object.keys(state.text)) state.text[name] = textAtBegin[name] * left;
      }
    },
  };
}
