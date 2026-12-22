// What each quality level costs. Systems read these numbers instead of
// checking the level's name, and rebuild on the 'settings:changed' event.

export const QUALITY = Object.freeze({
  low: Object.freeze({
    pixelRatio: 1, msaa: 0, sphereSegments: 48, textureSize: 1024,
    bloom: false, starCount: 9000, noiseOctaves: 3, atmosphereSteps: 6,
  }),
  medium: Object.freeze({
    pixelRatio: 1.5, msaa: 4, sphereSegments: 96, textureSize: 2048,
    bloom: true, starCount: 41000, noiseOctaves: 5, atmosphereSteps: 10,
  }),
  high: Object.freeze({
    pixelRatio: 2, msaa: 4, sphereSegments: 192, textureSize: 4096,
    bloom: true, starCount: 118000, noiseOctaves: 6, atmosphereSteps: 16,
  }),
});

export const getQuality = (settings) => QUALITY[settings.get('quality')] ?? QUALITY.medium;
