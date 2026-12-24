// What each quality level costs. Systems read these numbers instead of
// checking the level's name, and rebuild on the 'settings:changed' event.
// `softens`: may draw fewer pixels when frames come slowly (pace.js). High never does.

export const QUALITY = Object.freeze({
  low: Object.freeze({
    pixelRatio: 1, msaa: 0, sphereSegments: 48, textureSize: 1024,
    bloom: false, starCount: 9000, noiseOctaves: 3, atmosphereSteps: 6, softens: true,
  }),
  medium: Object.freeze({
    pixelRatio: 1.5, msaa: 4, sphereSegments: 96, textureSize: 2048,
    bloom: true, starCount: 41000, noiseOctaves: 5, atmosphereSteps: 10, softens: true,
  }),
  high: Object.freeze({
    pixelRatio: 2, msaa: 4, sphereSegments: 192, textureSize: 4096,
    bloom: true, starCount: 118000, noiseOctaves: 6, atmosphereSteps: 16, softens: false,
  }),
});

export const getQuality = (settings) => QUALITY[settings.get('quality')] ?? QUALITY.medium;
