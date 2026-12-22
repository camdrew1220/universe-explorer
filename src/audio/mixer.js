// Volume buses: music and effects, then master, then a gentle limiter.

const loudness = (volume) => volume ** 2; // sliders feel even this way

/** A few seconds of soft, fading noise makes a large, dark reverb. */
export function createReverbImpulse(context, seconds = 5) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // The tail loses its high notes as it fades, like a real room.
      smooth += (Math.random() * 2 - 1 - smooth) * (0.5 - 0.42 * t);
      data[i] = smooth * (1 - t) ** 3 * Math.min(1, i / 400);
    }
  }
  return buffer;
}

export function createMixer(context) {
  const master = new GainNode(context, { gain: 0 });
  const limiter = new DynamicsCompressorNode(context, {
    threshold: -10, knee: 8, ratio: 12, attack: 0.004, release: 0.25,
  });
  master.connect(limiter).connect(context.destination);
  const music = new GainNode(context, { gain: 0 });
  const effects = new GainNode(context, { gain: 0 });
  const reverb = new ConvolverNode(context, { buffer: createReverbImpulse(context) });
  const musicReverb = new GainNode(context, { gain: 0.9 });
  const effectsReverb = new GainNode(context, { gain: 0.35 });
  music.connect(master);
  effects.connect(master);
  music.connect(musicReverb).connect(reverb);
  effects.connect(effectsReverb).connect(reverb);
  reverb.connect(master);

  return {
    music,
    effects,
    setVolumes({ masterVolume, musicVolume, effectsVolume, muted }, fadeSeconds = 0.05) {
      const now = context.currentTime;
      master.gain.setTargetAtTime(muted ? 0 : loudness(masterVolume), now, fadeSeconds);
      music.gain.setTargetAtTime(loudness(musicVolume), now, 0.05);
      effects.gain.setTargetAtTime(loudness(effectsVolume), now, 0.05);
    },
  };
}
