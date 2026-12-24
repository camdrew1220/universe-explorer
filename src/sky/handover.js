// How the sky changes as the ship leaves home. Pure math.
//
// Near the Sun the Milky Way is Gaia's map, a picture that is only right from here. Farther
// out, a 3D model takes over. The stretch between them is where the map has begun to be
// a little wrong but the model is still far from the ship, so neither shows a seam.

const START_LY = 120;
const END_LY = 2500;

/** Share of Gaia's map in the picture, 1 at home to 0 far away. The 3D model has the rest. */
export function mapShare(lyFromHome) {
  return 1 - smooth(Math.log(START_LY), Math.log(END_LY), Math.log(Math.max(lyFromHome, 1)));
}

/**
 * How much of the Milky Way's glow is left through a telescope of this power. The glow is the light of
 * stars too close together to tell apart; a strong lens parts them, and what is between them is dark.
 */
export const glowThrough = (power) => 1 - 0.93 * smooth(Math.log(4), Math.log(90), Math.log(power));

/**
 * Inside the solar system the Sun is drawn by src/worlds/. Between these distances, in
 * astronomical units, it becomes one more star in the star field.
 */
export const SUN_BECOMES_STAR_AU = Object.freeze({ start: 300, end: 600 });

/** Radius on screen, in pixels, where a star turns from a point in the star field into a disk. */
export const SUN_DISK_PX = Object.freeze({ start: 0.6, end: 1.8 });

const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How strongly a star dazzles, 0 to 1, from how bright it looks. Full to well past Pluto. */
export const glareShare = (magnitude) => smooth(-7, -16.5, magnitude);
