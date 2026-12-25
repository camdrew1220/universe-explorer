// Leads the music of The Last Journey: follows the story, falls silent while the viewer is away,
// and says when the usual music should play too: a few single notes in the stillness, and Earth's at the end.

import { HANDOVER, journeyMoment } from './journey-score.js';
import { createTitleMusic } from './title-music.js';

const PACE = 1.5; // notes come and go more slowly than on the title
const AWAY_SECONDS = 1.8; // to fall silent, and to come back

export function createJourneyConductor(ctx) {
  let music = null;
  let output = null;
  let present = 1;

  return {
    /**
     * @param sound { context, mixer }
     * @returns {boolean} should the usual music play as well?
     */
    update(sound) {
      const { journey } = ctx;
      if (!journey || journey.phase === 'off') {
        music?.finish(8);
        music = null;
        return true;
      }
      const now = sound.context.currentTime;
      if (!music) {
        output = new GainNode(sound.context, { gain: 1 });
        output.connect(sound.mixer.music);
        music = createTitleMusic(sound.context, output);
        present = 1;
      }
      const wanted = journey.away ? 0 : 1;
      if (wanted !== present) {
        present = wanted;
        output.gain.setTargetAtTime(present, now, AWAY_SECONDS / 3);
      }
      music.follow(journeyMoment(journey.phase, journey.time, journey.breath), PACE);
      return !journey.away && (journey.phase === 'still' || (journey.phase === 'home' && journey.time >= HANDOVER));
    },
  };
}
