// Leads the title music: follows the picture through the story and its rest, plays the swell
// when Begin is pressed, and hands over to the flight music.

import { createTitleMusic } from './title-music.js';
import { calmMoment, restMoment, swellMoment, titleMoment } from './title-score.js';

const HANDOVER = 0.6; // how far through the dive the flight music starts underneath
const CALM_STRENGTH = 0.6; // with reduced motion, Begin is a quiet fade

export function createTitleConductor(ctx) {
  let music = null;
  let from = null; // the levels when the dive began

  return {
    /**
     * @param sound { context, mixer }, or null while the browser holds sound back
     * @returns {boolean} true once the flight music should be playing too
     */
    update(sound) {
      const { title } = ctx;
      if (!title || title.phase === 'off') {
        music?.finish();
        music = null;
        return false;
      }
      if (!sound) return false;
      music ??= createTitleMusic(sound.context, sound.mixer.music);
      const calm = title.mode === 'calm';
      let moment = titleMoment(title.time);
      if (calm) moment = calmMoment(title.ambient);
      else if (title.resting > 0) moment = restMoment(title.time, title.resting);
      if (title.phase !== 'diving') {
        from = null;
        music.follow(moment);
        return false;
      }
      const strength = calm ? CALM_STRENGTH : 1;
      if (!from) {
        from = moment.levels;
        music.dive(title.diveSeconds * (1 - title.dive), strength);
      }
      music.follow(swellMoment(title.dive, from, strength), 0.4);
      return title.dive >= HANDOVER;
    },
  };
}
