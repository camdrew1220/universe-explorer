// Draws Voyage. Everything reads the state of the rules and never changes it.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { getQuality } from '../../engine/quality.js';
import { createPace } from '../../engine/pace.js';
import { createSkyPost } from '../../sky/post.js';
import { FACES, STAR, THINGS } from '../rules/map.js';
import { edgeAt } from '../rules/cue.js';
import { smooth, toward } from '../rules/math.js';
import { capacityOf } from '../rules/growth.js';
import { createAir } from './air.js';
import { createCamera } from './camera.js';
import { createEffects } from './effects.js';
import { createMemories } from './memories.js';
import { SHARED } from './materials.js';
import { ECHOES, isStaged, latest } from '../rules/echoes.js';
import { wakingAt } from '../rules/waking.js';
import { createPast } from '../rules/past.js';
import { createShipView } from './ship.js';
import { createSky } from './sky.js';
import { createThings } from './things.js';
import { createWorlds } from './worlds.js';
import { createDrift } from './places/drift.js';
import { bakeBark } from './grown/bark.js';
import { GRAIN, makeGrain } from './places/grain.js';
import { createOrder } from './order.js';

/**
 * The air of each place: light from everywhere, light from below, dust, and the tint of the sky and its glowing gas.
 * `key` is the light of the star here, and `shine` the light that the nearest world throws back.
 */
const TONES = {
  husk: { above: [0.2, 0.085, 0.06], below: [0.05, 0.03, 0.045], power: 0.95, dust: [0.42, 0.2, 0.12], sky: [0.024, 0.01, 0.012], gas: [0.05, 0.012, 0.014], dim: 0.9, key: [0.62, 0.2, 0.09] },
  open: { above: [0.12, 0.1, 0.15], below: [0.05, 0.035, 0.04], power: 0.95, dust: [0.26, 0.24, 0.32], sky: [0.02, 0.013, 0.024], gas: [0.05, 0.016, 0.03], dim: 1, key: [0.6, 0.21, 0.1] },
  ring: { above: [0.06, 0.095, 0.16], below: [0.07, 0.048, 0.03], power: 1.1, dust: [0.62, 0.43, 0.17], sky: [0.013, 0.02, 0.035], gas: [0.05, 0.034, 0.016], dim: 0.9, key: [1.45, 0.86, 0.42], shine: [0.25, 0.41, 0.64] },
  storm: { above: [0.22, 0.15, 0.42], below: [0.08, 0.04, 0.17], power: 1.1, dust: [0.52, 0.42, 0.85], sky: [0.026, 0.012, 0.05], gas: [0.05, 0.02, 0.05], dim: 0.55, key: [1.1, 0.46, 0.4], shine: [0.34, 0.2, 0.75] },
  moon: { above: [0.012, 0.018, 0.022], below: [0.004, 0.006, 0.008], power: 1, dust: [0.05, 0.09, 0.1], sky: [0.002, 0.003, 0.004], gas: [0.001, 0.003, 0.003], dim: 0.14 },
  // In a memory: while there was still light, and after.
  past: { above: [0.62, 0.46, 0.3], below: [0.34, 0.2, 0.1], power: 1.1, dust: [0.7, 0.5, 0.24], sky: [0.04, 0.03, 0.026], gas: [0.09, 0.05, 0.03], dim: 1, key: [2.6, 1.7, 0.95], shine: [0.5, 0.66, 0.9] },
  fled: { above: [0.2, 0.15, 0.36], below: [0.09, 0.05, 0.16], power: 1.1, dust: [0.52, 0.42, 0.85], sky: [0.03, 0.014, 0.06], gas: [0.05, 0.02, 0.05], dim: 0.9 },
  cold: { above: [0.12, 0.17, 0.27], below: [0.04, 0.05, 0.09], power: 1, dust: [0.2, 0.28, 0.42], sky: [0.008, 0.012, 0.024], gas: [0.006, 0.012, 0.024], dim: 0.6, key: [0.3, 0.3, 0.4], shine: [0.24, 0.4, 0.66] },
  night: { above: [0.05, 0.075, 0.12], below: [0.012, 0.018, 0.03], power: 1, dust: [0.1, 0.14, 0.2], sky: [0.006, 0.01, 0.02], gas: [0.004, 0.01, 0.018], dim: 0.75 },
  dawn: { above: [0.4, 0.27, 0.2], below: [0.14, 0.08, 0.05], power: 1, dust: [0.8, 0.55, 0.3], sky: [0.05, 0.03, 0.028], gas: [0.09, 0.04, 0.03], dim: 0.7 },
  // The moon once its lights are awake.
  garden: { above: [0.05, 0.1, 0.095], below: [0.016, 0.028, 0.03], power: 1, dust: [0.14, 0.24, 0.22], sky: [0.004, 0.008, 0.009], gas: [0.003, 0.012, 0.011], dim: 0.3 },
  star: { above: [0.3, 0.1, 0.06], below: [0.1, 0.03, 0.025], power: 1.05, dust: [0.7, 0.25, 0.12], sky: [0.03, 0.007, 0.006], gas: [0.07, 0.014, 0.008], dim: 0.55, key: [0.62, 0.2, 0.09] },
  dark: { above: [0.02, 0.022, 0.034], below: [0.008, 0.008, 0.012], power: 1, dust: [0.05, 0.05, 0.07], sky: [0.006, 0.007, 0.012], gas: [0.004, 0.006, 0.012], dim: 0.4 },
};
const PLAIN = { key: [0.55, 0.2, 0.094], shine: [0, 0, 0] };
const TINTS = ['above', 'below', 'dust', 'sky', 'gas', 'key', 'shine'];
const LAMPS = 4; // real lights besides the ship's own and the star's

/** @param chapterTwo its view (two/view/index.js, or that of Chapter 3) with `things` and `faces`, only when it is played @param stars how many orange stars stand in the empty part of the sky */
export function createVoyageView(canvas, settings, events, chapterTwo = null, { stars = 0 } = {}) {
  const context = canvas.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('This browser has no WebGL 2.');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.toneMapping = THREE.NoToneMapping;
  const post = createSkyPost();
  const pace = createPace();
  const size = { width: 0, height: 0, pixelRatio: 0 };
  let target = null;

  bakeBark(renderer);
  const scene = new THREE.Scene();
  const rig = createCamera();
  const { camera } = rig;
  const sky = createSky(chapterTwo?.BENT, stars);
  const worlds = createWorlds();
  const stones = createDrift();
  const things = createThings();
  const ship = createShipView();
  const two = chapterTwo?.createChapterView() ?? null;
  two?.dress(ship);
  const effects = createEffects(two ? { things: [...THINGS, ...chapterTwo.THINGS], faces: { ...FACES, ...chapterTwo.FACES } } : {});
  const dustAndBolts = createAir();
  const memories = createMemories();
  scene.add(sky.group, sky.gleam, worlds.group, stones.object, things.group, ship.root, ship.trails, effects.group, dustAndBolts.group, memories.group, worlds.worlds.storm.over);
  if (two) scene.add(two.group, two.heavens);
  if (two?.also) scene.add(two.also); // what Chapter 3 shows in the places of Chapter 1
  const olden = [worlds.group, stones.object, things.group, memories.group, worlds.worlds.storm.over]; // what only Chapter 1 has
  const order = createOrder({ worlds: worlds.worlds, things: things.things, ship: ship.root, always: [memories.group, effects.group, stones.object] });

  const air = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  const sun = new THREE.DirectionalLight(0xff6a3a, 0.5);
  const mine = new THREE.PointLight(0xffc079, 0, 330, 1.35);
  const lamps = Array.from({ length: LAMPS }, () => ({ light: new THREE.PointLight(0xffffff, 0, 420, 1.35), one: null, power: 0 }));
  const shine = new THREE.DirectionalLight(0xffffff, 0); // thrown back by the world nearby
  scene.add(air, sun, sun.target, shine, shine.target, mine, ...lamps.map(({ light }) => light));

  // Fading, and the dark that closes in from the edges as the light runs low.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uBlack: { value: 1 }, uEdge: { value: 0 }, uAspect: { value: 1 }, uTime: SHARED.uTime },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vAt; uniform float uBlack, uEdge, uAspect, uTime;
      void main() {
        float d = length(vAt * vec2(mix(1.0, uAspect, 0.35), 1.0));
        float breath = 0.04 * sin(uTime * 1.9);
        float edge = uEdge * smoothstep(mix(1.5, 0.28, uEdge) + breath, mix(2.0, 1.15, uEdge), d);
        gl_FragColor = vec4(0.0, 0.0, 0.0, max(uBlack, edge * 0.97));
      }`,
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 100;
  scene.add(veil);

  // One picture that melts into the next: a scene from the past into what it left behind.
  const melting = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uPicture: { value: null }, uShare: { value: 0 }, uNoise: SHARED.uNoise, uTime: SHARED.uTime, uFrayed: { value: 0 }, uRgb: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Frayed (Chapter 2): it comes apart like mist from the middle outward, and glows where it tears.
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform sampler2D uPicture; uniform float uShare, uTime, uFrayed; uniform vec3 uRgb;
      void main() {
        vec2 p = (vAt - 0.5) * vec2(1.7, 1.0);
        float mist = grain(TURN_A * vec3(p * 0.55, uTime * 0.03)).r * 0.6 + grain(TURN_B * vec3(p * 1.4 + 0.4, 0.3 - uTime * 0.04)).r * 0.28 + grain(TURN_A * vec3(p * 3.7, uTime * 0.05)).r * 0.12;
        float left = smoothstep(-0.3, 0.3, uShare * 1.7 - 0.6 - 1.1 * (mist - 0.45) + 0.5 * (length(p) - 0.45));
        left *= smoothstep(0.0, 0.12, uShare);
        vec3 torn = uRgb * left * (1.0 - left) * 0.3 * smoothstep(1.0, 0.85, uShare);
        vec3 c = texture2D(uPicture, vAt).rgb;
        float a = mix(uShare, left, uFrayed);
        gl_FragColor = vec4(c + torn * uFrayed / max(a, 0.05), a);
      }`,
  }));
  melting.frustumCulled = false;
  melting.renderOrder = 99;
  melting.visible = false;
  scene.add(melting);
  // What is remembered in Chapter 2 has soft edges, in the light of the ship it is about.
  const haze = new THREE.Mesh(melting.geometry, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uRgb: { value: new THREE.Color() }, uPower: { value: 0 } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: melting.material.vertexShader,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform vec3 uRgb; uniform float uPower, uTime;
      void main() {
        vec2 p = (vAt - 0.5) * 2.0;
        float mist = grain(TURN_A * vec3(p * 0.33, uTime * 0.02)).r * 0.6 + grain(TURN_B * vec3(p * 0.85 + 0.6, 0.7 - uTime * 0.03)).r * 0.28 + grain(TURN_A * vec3(p * 2.2, uTime * 0.03)).r * 0.12;
        float edge = smoothstep(0.78, 1.6, length(p * vec2(0.95, 0.92)) + 0.9 * (mist - 0.45));
        gl_FragColor = vec4(uRgb * edge * (0.015 + 0.13 * mist * mist), 0.9 * edge) * uPower;
      }`,
  }));
  haze.frustumCulled = false;
  haze.renderOrder = 98;
  haze.visible = false;
  scene.add(haze);
  const copying = new THREE.Scene();
  const copy = new THREE.Mesh(melting.geometry, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uPicture: { value: null } }, vertexShader: melting.material.vertexShader, fragmentShader: 'varying vec2 vAt; uniform sampler2D uPicture; void main() { gl_FragColor = vec4(texture2D(uPicture, vAt).rgb, 1.0); }' }));
  copy.frustumCulled = false;
  copying.add(copy);
  let kept = null;
  /** The last picture drawn, before the next one takes its place. */
  function keep() {
    kept ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    kept.setSize(target.width, target.height);
    copy.material.uniforms.uPicture.value = target.texture;
    renderer.setRenderTarget(kept);
    renderer.render(copying, camera);
    melting.material.uniforms.uPicture.value = kept.texture;
  }
  let recalledNames = null; // the names of the ships that are remembered, in the earlier scene
  let pastAt = null; // makes the state of Chapter 1 for one of its scenes
  let drawn = 'now'; // which scene, or the present

  const tone = { power: 1, dim: 1 };
  for (const key of TINTS) tone[key] = new THREE.Color();
  const wanted = new THREE.Color();
  let toned = false;
  let steadyNeeded = false;
  let black = 1;

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const quality = getQuality(settings);
    const most = Math.min(globalThis.devicePixelRatio || 1, quality.pixelRatio);
    // In the storm and in the rings a steady picture matters more than the last bit of sharpness.
    const pixelRatio = most * (quality.softens || steadyNeeded ? pace.scale : 1);
    if (target && width === size.width && height === size.height && pixelRatio === size.pixelRatio && target.samples === quality.msaa) return;
    if (width !== size.width || height !== size.height) pace.reset();
    Object.assign(size, { width, height, pixelRatio });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const w = renderer.domElement.width;
    const h = renderer.domElement.height;
    target?.dispose();
    target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: quality.msaa, depthBuffer: true, resolveDepthBuffer: false });
    post.setBloom(quality.bloom);
    post.setSize(w, h);
  }

  /**
   * Draws everything once, all of it into a single pixel, while nobody waits for a frame. Shapes and pictures go to the
   * graphics card only when they are first drawn, and so do the clouds' own shaders: coming upon the Storm Giant
   * held Safari up for a third of a second. Everything must be visible.
   */
  function warm() {
    const culled = [];
    scene.traverse((object) => { if (object.frustumCulled) { culled.push(object); object.frustumCulled = false; } });
    if (two) for (const one of olden) one.visible = false; // Chapter 2 only looks back at these, if at all
    order.all();
    camera.updateMatrixWorld();
    const how = { renderer, scene, camera, width: 16, height: 9, quality: settings.get('quality') };
    worlds.worlds.storm.paint(how);
    two?.paint(how);
    target.scissor.set(0, 0, 1, 1);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    target.scissor.set(0, 0, target.width, target.height);
    target.scissorTest = false;
    keep();
    for (const object of culled) object.frustumCulled = true;
    if (two) for (const one of olden) one.visible = true;
  }

  function setTone(state, dt, chapter) {
    const ended = state.phase === 'dark' || state.phase === 'end';
    const { echo } = state;
    const remembers = isStaged(echo); // the scene may have just been left
    const name = chapter ? 'open' : remembers ? latest(ECHOES[echo.id].tones, echo.seconds) : ended ? 'dark' : state.inPlace === 'moon' && state.things['moon-garden'].awake ? 'garden' : state.weather.dark > 0.5 ? 'moon' : state.inPlace === 'moon' ? 'open' : state.inPlace ?? (state.phase === 'husk' ? 'husk' : 'open');
    const next = chapter?.tone(state) ?? TONES[name];
    const k = toned ? toward(dt, echo ? 1.4 : ended ? 2 : 0.7) : 1;
    for (const key of TINTS) tone[key].lerp(wanted.setRGB(...next[key] ?? PLAIN[key]), k);
    tone.power += (next.power - tone.power) * k;
    tone.dim += (next.dim - tone.dim) * k;
    toned = true;
    air.color.copy(tone.above);
    air.groundColor.copy(tone.below);
    air.intensity = tone.power * 2.4;
    sky.dome.uTint.value.copy(tone.sky);
    sky.dome.uGas.value.copy(tone.gas);
  }

  /** The few brightest things nearby get the real lamps. A lamp only moves while it is dark. */
  function setLamps(state, dt, chapter) {
    const lit = (chapter ?? things).things.filter(({ made, far, entry }) => made.light > 0.02 && far < 900 && entry.kind !== 'star')
      .sort((a, b) => a.far - b.far).slice(0, LAMPS);
    const fall = chapter ? null : worlds.worlds.moon.fall; // starlight that I throw on black glass: the last of them goes along with it
    if (fall?.power > 0.02) lit.length = Math.min(lit.length, LAMPS - 1);
    for (const lamp of lamps) if (lamp.one && !lit.includes(lamp.one)) lamp.leaving = true;
    for (const one of lit) {
      if (lamps.some((lamp) => lamp.one === one)) { lamps.find((lamp) => lamp.one === one).leaving = false; continue; }
      const free = lamps.find((lamp) => !lamp.one);
      if (!free) continue;
      Object.assign(free, { one, leaving: false, power: 0 });
      free.light.color.setRGB(...one.made.rgb);
      free.light.position.copy(one.made.lampAt);
    }
    for (const lamp of lamps) {
      const power = lamp.one && !lamp.leaving ? lamp.one.made.light : 0;
      lamp.power += (power - lamp.power) * toward(dt, 5);
      if (lamp.leaving && lamp.power < 0.01) { lamp.one = null; lamp.leaving = false; lamp.power = 0; }
      const grand = { garden: 1.7, shelter: 0.45, lamp: 1.4, lost: 0.8, seed: 0.5, blossom: 0.35, soul: 1.2, elder: 1.4 }[lamp.one?.entry.kind] ?? 1;
      lamp.light.intensity = 520 * lamp.power * grand;
    }
    if (fall?.power > 0.02) {
      const free = lamps.find((lamp) => !lamp.one);
      if (free) { free.light.position.copy(fall.position); free.light.color.setRGB(1, 0.6, 0.3); free.light.intensity = 700 * fall.power; }
    }
  }

  return {
    renderer, scene, camera, size,
    /** The view of Chapter 2, for the tools. */
    two,
    /** Prepare every shader ahead of time, so that nothing stutters on the way. */
    async prepare() {
      resize();
      await makeGrain(renderer);
      sky.paint(renderer, settings.get('quality') === 'low' ? 512 : 1024);
      worlds.worlds.husk.paint(renderer);
      two?.make(renderer);
      const hidden = [];
      scene.traverse((object) => { if (!object.visible) { hidden.push(object); object.visible = true; } });
      // For the picture they are drawn into: for the screen itself they would be other shaders, and all of
      // these would have to be made again on the way.
      renderer.setRenderTarget(target);
      try { await renderer.compileAsync(scene, camera, null); warm(); } finally { for (const object of hidden) object.visible = false; renderer.setRenderTarget(null); }
    },
    cut: () => rig.cut(),
    /** My ship is this large at once, instead of growing to it. */
    settle(shipSize) { ship.shown.size = shipSize; two?.settle(); },
    /** For pictures: `{ eye, look, fov }` watches from anywhere, without my ship. */
    spy: null,
    /**
     * @param past a scene of Chapter 1 to draw instead of the game, `{ id, seconds, state, curtain?, melt? }`
     * `melt`: how much of the picture before it can still be seen
     */
    render({ state: playing, dt, time, happened, ready: isReady, finished: isFinished, shipSize, reducedMotion, past = null, curtain = null }) {
      const recalled = past ?? two?.recalled(playing) ?? null;
      recalledNames = two && recalled && !past ? two.recalledNames(playing) : null;
      const chapter = recalled ? null : two; // Chapter 2 draws the present, and Chapter 1 what happened there
      let [state, ready, finished] = [playing, isReady, isFinished];
      if (recalled) {
        if (!past && !recalled.state) pastAt ??= createPast();
        state = past?.state ?? recalled.state ?? pastAt(recalled.id, recalled.seconds, undefined, recalled.glow);
        ready = () => false;
        finished = true;
      }
      if (two) {
        for (const object of olden) object.visible = !chapter;
        two.group.visible = two.heavens.visible = Boolean(chapter);
        if (two.also) two.also.visible = Boolean(recalled?.view);
        worlds.worlds.husk.lies(recalled?.lies !== false);
      }
      if (dt > 0 && dt < 0.5) pace.add(dt);
      steadyNeeded = state.weather.storm > 0.05 || state.inPlace === 'twins' || state.inPlace === 'ring' || state.inPlace === 'storm';
      resize();
      renderer.info.reset();
      SHARED.uTime.value = time;
      SHARED.uPixels.value = (size.height * size.pixelRatio) / 2 / Math.tan((camera.fov * Math.PI) / 360);
      const showing = recalled ? recalled.id : two?.showing(playing) ?? 'now';
      if (showing !== drawn) { // a jump: nothing glides over from one to the other
        drawn = showing;
        toned = false;
        rig.cut();
        keep();
      }

      for (const event of happened) {
        if (event.type === 'moved') rig.cut();
        if (event.type === 'crack') rig.shake(0.7);
        if (event.type === 'hatch') rig.shake(1.6);
        if (event.type === 'bump') rig.shake(event.force * 1.4);
        if (event.type === 'strike') rig.shake(event.hit ? 2 : event.shows ? 0.25 : 0.6);
        if (event.type === 'swallowed') rig.shake(2.2);
        if (event.type === 'burst') rig.shake(0.3);
        if (event.type === 'flares') rig.shake(0.9 * event.near);
        if (event.type === 'torn') rig.shake(0.5 + 0.5 * event.force);
      }
      const chosen = state.rest.at && !state.growing && state.phase === 'fly' ? state.rest.buds?.[state.rest.choice] ?? null : state.growing?.part ?? null;
      ship.update({ state, dt, reducedMotion, size: shipSize, chosen, full: happened.some(({ type }) => type === 'full'), events: happened, tone });
      ship.root.updateMatrixWorld();
      if (chapter) chapter.update({ state, dt, camera, shipView: ship, reducedMotion });
      else memories.update({ state, dt, events: happened, shipView: ship, reducedMotion });
      const { stage } = chapter ?? memories;
      if (two && recalled) { stage.curtain = past ? past.curtain ?? stage.curtain : recalled.curtain ?? 0; }
      if (curtain !== null) stage.curtain = curtain;
      const melt = past?.melt ?? (chapter ? stage.melt : recalled?.melt) ?? 0;
      melting.visible = melt > 0.001 && Boolean(kept);
      melting.material.uniforms.uShare.value = melt;
      const remembered = two && !past ? two.remembered(playing) : null; // the color of whoever is remembered, and how strongly the picture shows it
      melting.material.uniforms.uFrayed.value = remembered ? 1 : 0;
      haze.visible = Boolean(remembered && recalled);
      if (remembered) { melting.material.uniforms.uRgb.value.setRGB(...remembered); haze.material.uniforms.uRgb.value.setRGB(...remembered); haze.material.uniforms.uPower.value = 1; }
      setTone(state, dt, chapter);
      rig.update({ state, dt, size: ship.shown.size, reducedMotion, aspect: size.width / size.height, stage });
      ship.root.visible = (!stage.on || Boolean(stage.mine)) && !stage.gone && !this.spy;
      if (!ship.root.visible) ship.trails.visible = false;
      const waking = recalled?.view ? { outside: recalled.view, closed: 0 } : state.phase === 'husk' && !stage.on ? wakingAt(state.since, reducedMotion) : null; // Chapter 1 begins with a look from outside
      const spy = this.spy ?? waking?.outside;
      if (spy) rig.from(spy, size.width / size.height);
      if (waking?.outside) ship.root.visible = ship.trails.visible = false; // it is inside the pod

      const frame = { state, dt, events: happened, camera, outside: Boolean(waking?.outside), shipView: ship, reducedMotion, tone, finished, staged: stage.id === 'storm-lost', gloom: stage.id === 'storm-lost' ? 1 : smooth(0.4, 1, worlds.worlds.star.look.uOut.value) };
      if (chapter) chapter.draw({ ...frame, size, dim: tone.dim, ready });
      else {
        worlds.update(frame);
        stones.update(frame, time);
        stones.object.visible = !stage.on;
        things.update({ state, dt, ready, events: happened });
      }
      if (!chapter && stage.on) { // nothing may draw the eye from what is remembered
        worlds.worlds.star.object.visible = false;
        for (const id of ['ring', 'storm']) if (!stage.id.startsWith(id)) worlds.worlds[id].object.visible = false;
      }
      effects.update(frame);
      dustAndBolts.update(frame);

      const blazing = worlds.worlds.star.look.uBlaze.value;
      const out = worlds.worlds.star.look.uOut.value;
      sun.position.set(STAR.center.x, STAR.center.y, STAR.center.z).sub(ship.root.position).normalize().multiplyScalar(100).add(ship.root.position);
      sun.target.position.copy(ship.root.position);
      sun.target.updateMatrixWorld();
      const close = 1 - smooth(1200, 5200, ship.root.position.distanceTo(worlds.worlds.star.object.position));
      sun.color.copy(tone.key);
      sun.intensity = ((1 + 1.6 * close) * (1 - 0.92 * state.weather.dark) + 8 * blazing) * (1 - out);
      if (chapter) {
        sun.position.copy(sun.target.position).addScaledVector(chapter.source.way, 100);
        sun.color.copy(tone.key);
        sun.intensity = chapter.source.power;
      }
      if (stage.sun.on) { // the star of the memory
        sun.position.copy(sun.target.position).addScaledVector(stage.sun.way, 100);
        sun.color.setRGB(1, 0.78, 0.52);
        sun.intensity = 3.2 * stage.sun.power;
      }
      air.intensity *= 1 + 0.8 * blazing; // so that my ship stays dark against it

      const vigor = smooth(0, T.light.low * 1.2, ship.shown.light);
      mine.position.copy(ship.root.position); // inside the hull, so it lights the world and not the ship itself
      mine.intensity = (14 + 95 * state.light / 100) * (0.2 + 0.8 * vigor) * (1 + 1.1 * effects.flow + 1.3 * ship.shown.beat) * (state.phase === 'husk' ? 0.22 : 1) * (1 + 5 * state.weather.dark) * (chapter?.glow?.() ?? 1);
      const place = chapter ? null : worlds.worlds[stage.on ? stage.id.split('-')[0] : state.inPlace];
      if (place) shine.position.copy(place.center).sub(ship.root.position).normalize().multiplyScalar(100).add(ship.root.position);
      shine.target.position.copy(ship.root.position);
      shine.target.updateMatrixWorld();
      shine.color.copy(tone.shine);
      shine.intensity = 1.5 * (1 - out);
      if (stage.on) { // the ship that remembers lights its own past
        mine.position.copy(stage.light);
        mine.color.setRGB(...stage.rgb);
        mine.intensity = 900 * stage.power;
      } else {
        mine.color.set(0xffc079);
        mine.intensity *= 1 - 0.8 * stage.hush;
      }
      air.intensity *= (1 - 0.6 * stage.hush) * (1 - 0.3 * effects.flow); // while I give, the rest of the world steps back
      setLamps(state, dt, chapter);

      const { fade, drift, wake } = T.dormant;
      let dark = 0;
      if (state.phase === 'dormant') dark = smooth(fade * 0.45, fade, state.since) * (1 - smooth(fade + drift, fade + drift + wake * 0.8, state.since));
      if (state.phase === 'husk') dark = Math.max(1 - smooth(0.3, 3.6, state.time), waking?.closed ?? 0);
      if (state.phase === 'end') dark = smooth(T.finale.flies, T.finale.flies + T.finale.fade, state.since);
      if (state.race && state.race.caught !== null && state.race.caught < T.race.takes) dark = Math.max(dark, smooth(T.race.takes * 0.3, T.race.takes * 0.9, state.race.caught));
      dark = Math.max(dark, stage.curtain);
      black = Math.max(dark, black - dt / (waking || state.race?.tries ? 0.4 : 1.6));
      veil.material.uniforms.uBlack.value = black;
      const low = 1 - smooth(0.03, T.light.low, state.light / capacityOf(state));
      veil.material.uniforms.uEdge.value += ((['fly', 'dormant'].includes(state.phase) && !stage.on ? low : 0) - veil.material.uniforms.uEdge.value) * toward(dt, 1.8);
      veil.material.uniforms.uAspect.value = size.width / size.height;

      sky.update({ camera, dim: tone.dim * (1 - 0.6 * blazing), state, galaxy: chapter ? chapter.galaxy(state) : undefined, dark: chapter?.dark(camera) });

      order.update(camera);
      const how = { renderer, scene, camera, width: target.width, height: target.height, quality: settings.get('quality') };
      if (chapter) chapter.paint(how); else worlds.worlds.storm.paint(how);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      post.render(renderer, target);
    },
    /** Where the parts to choose from are on the screen: `[{ part, x, y, side, chosen }]`. */
    choices(state) {
      const offered = state.phase === 'fly' && state.rest.at && !state.growing ? state.rest.buds ?? [] : [];
      return offered.map((part, i) => ({ part, chosen: i === state.rest.choice, side: Math.sign(i - (offered.length - 1) / 2), ...this.project(effects.budPlaces[part]) }));
    },
    /** Which names show now, and where: `[{ id, x, y, share, voice, above }]`, each under its ship, or above it. */
    names() {
      const list = [];
      let shown = (two?.group.visible ? two : memories).names;
      if (recalledNames) {
        shown = recalledNames.map(({ id, share, voice, words, x, y, z, of, under, at }) => {
          if (at) return { id, share, voice, words, under, at };
          const { position } = THINGS.find((thing) => thing.id === of);
          return { id, share, voice, words, under, at: new THREE.Vector3(position.x + x, position.y + y, position.z + z) };
        });
      }
      for (const { id, share, voice, words, at, under, above = false } of shown) {
        const spot = this.project(at);
        if (!spot) continue;
        const far = at.distanceTo(camera.position);
        const below = (under / far) * (size.height / 2 / Math.tan((camera.fov * Math.PI) / 360));
        list.push({ id, share, voice, words, above, x: spot.x, y: above ? spot.y - below : Math.min(spot.y + below, size.height * 0.84) });
      }
      return list;
    },
    /** Where on the edge of the picture something lies in this direction: rules/cue.js. */
    aside(direction) {
      const { x, y, z } = new THREE.Vector3(direction.x, direction.y, direction.z).applyQuaternion(camera.quaternion.clone().invert());
      const high = Math.tan((camera.fov * Math.PI) / 360);
      return edgeAt({ x, y, z }, high * camera.aspect, high);
    },
    /** Where a spot is on the screen, in CSS pixels, or null behind the camera. */
    project(position) {
      const p = new THREE.Vector3(position.x, position.y, position.z).project(camera);
      return p.z > 1 ? null : { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
    },
  };
}
