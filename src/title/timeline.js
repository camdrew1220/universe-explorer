// The title sequence's shared clock: what happens when, and nothing about how it
// looks or sounds. The pictures (src/title/), the words (src/ui/title/) and
// the music (src/audio/) all read this file, so they always agree.
// Pure: no Three.js and no DOM, so Node can test it. Times are in seconds.

/** One loop. The picture at LOOP_SECONDS is the picture at 0. */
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

/** Opacity of each piece of text through the loop, as [time, opacity] with smooth steps between. */
export const TEXT = Object.freeze({
  title: Object.freeze([[17, 0], [20, 1], [29.5, 1], [31.5, 0]]),
  line: Object.freeze([[20.5, 0], [23.5, 1], [29.2, 1], [31, 0]]),
  // Begin is there early but quiet, then the only thing left once the title goes.
  prompt: Object.freeze([[3.5, 0], [5.5, 0.5], [19, 0.5], [21, 1], [38, 1], [40, 0]]),
  // The accuracy label: the cathedral is Imagined.
  imagined: Object.freeze([[14.5, 0], [16.5, 1], [29.5, 1], [31.5, 0]]),
});

/** Where each kind of visit starts. */
export const STARTS = Object.freeze({
  intro: Object.freeze({ time: 0 }),
  /** Seen before: straight into the cathedral with the title up, then the loop goes on. */
  cathedral: Object.freeze({ time: 17 }),
  /** Reduced motion: stays in the cathedral at this moment, with only the light changing. */
  calm: Object.freeze({ time: 21 }),
});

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

/** Text opacities. The first pass of a return visit opens with the words already up. */
export function textAt(time, { mode = 'intro', loops = 0 } = {}) {
  const text = Object.fromEntries(Object.entries(TEXT).map(([name, track]) => [name, readTrack(track, time)]));
  if (mode === 'calm') return { title: 1, line: 1, prompt: 1, imagined: 1 };
  if (mode === 'cathedral' && loops === 0 && time < TEXT.line[2][0]) return { title: 1, line: 1, prompt: 1, imagined: 1 };
  return text;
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
    loops: 0, // how many times the loop has come around
    ambient: 0, // real seconds; keeps running while the story holds
    scene: sceneAt(startTime).id,
    holding: false, // waiting for something to load
    begun: false, // Begin was pressed; the dive starts as soon as the game is ready
    dive: 0, // 0 to 1 through the dive or the fade
    diveSeconds: mode === 'calm' ? FADE.seconds : DIVE.seconds,
    text: textAt(startTime, { mode }),
  };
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
      } else if (mode !== 'calm') {
        // Never enter a scene that is not ready: coast up to its edge instead.
        const next = SCENES[(SCENES.findIndex((scene) => scene.id === state.scene) + 1) % SCENES.length];
        const end = sceneAt(state.time).end;
        const blocked = !sceneReady(next.id);
        state.holding = state.begun || (blocked && end - state.time < SLOWING);
        const wanted = state.begun ? 0 : 1;
        rate += (wanted - rate) * (1 - Math.exp(-step / (SLOWING / 3)));
        let move = step * rate;
        if (blocked) move = Math.min(move, Math.max(0, end - state.time) * (1 - Math.exp(-step / SLOWING)));
        state.time += move;
        if (state.time >= LOOP_SECONDS) {
          state.time -= LOOP_SECONDS;
          state.loops += 1;
        }
        state.scene = sceneAt(state.time).id;
      } else {
        state.holding = state.begun;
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
