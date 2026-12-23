// The film itself: decides what each frame shows, from the path in path.js, and
// draws it through the game's own view so the last picture is the first of the game.

import * as THREE from 'three';
import { DEFAULT_FOV } from '../engine/view.js';
import { createBake } from './cathedral/bake.js';
import { createLights } from './cathedral/lights.js';
import { createMarch } from './cathedral/march.js';
import { createDawn, createGalaxy, createSpark, createStream } from './far.js';
import { createHome } from './home.js';
import { cathedralAt, diveAt, galaxyAt, HOME_TIME, lanternAt, skyAt, smooth, streamingAt, webAt } from './path.js';
import { createWeb } from './web.js';

const PATIENCE_MS = 20000; // a map that never comes should not hold the film forever
const BAKE_PER_FRAME = { waiting: 26, playing: 5 };
const KEEP = Object.freeze({ keepMaps: true });
const CLOSING = 38.7; // from here the first blossom waits behind the web
const OPENING_SECONDS = 1.4; // out of black

export function createFilm(ctx, mode) {
  const { view, settings, flight, worlds, sky, sunlight } = ctx;
  const { renderer } = view;
  const quality = settings.get('quality');
  const home = createHome(ctx);
  const bake = createBake(renderer, quality);
  const march = createMarch(renderer, bake, quality);
  const lights = createLights(bake, quality);
  const galaxy = createGalaxy(renderer, bake.detail, quality);
  const stream = createStream({ low: 1200, medium: 2600, high: 4000 }[quality] ?? 2600);
  const dawn = createDawn();
  const lantern = createSpark();
  const spot = createSpark();
  let web = null;

  // My own layers. Their cameras sit at the origin and look along -Z, except in the cathedral.
  const layer = (...objects) => {
    const scene = new THREE.Scene();
    if (objects.length) scene.add(...objects);
    return { own: true, scene, camera: new THREE.PerspectiveCamera(DEFAULT_FOV, 1, 0.01, 1e7) };
  };
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uDark: { value: 1 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uDark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uDark); }',
  }));
  curtain.frustumCulled = false;
  const far = layer(galaxy.overlay, galaxy.stars, stream.object, spot.object);
  const webLayer = layer();
  const dust = layer(march.overlay, lights.group);
  const front = layer(lantern.object);
  const air = layer(dawn.object);
  const top = layer(curtain);
  const mine = [far, webLayer, dust, air, front, top];

  // Getting ready --------------------------------------------------------------
  const ready = { game: false, earth: false, film: false };
  const patience = new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS); });
  const orGiveUp = (promise) => Promise.race([promise.catch((error) => console.warn('The title sequence goes on without a part:', error.message)), patience]);
  function askForMaps(frame) {
    // Look at the game's first view once, so the maps it needs start loading.
    flight.update({ ...frame, dt: 0 });
    sunlight.update();
    worlds.update(frame, KEEP);
    home.readGameView();
    const compiled = Promise.all(['sky', 'space'].map((name) => view.compile(view.getLayer(name))));
    orGiveUp(worlds.whenReady()).then(() => { ready.earth = true; });
    orGiveUp(Promise.all([worlds.whenReady(), sky.ready, compiled])).then(() => { ready.game = true; });
    orGiveUp(Promise.all([bake.compile(), march.compile(), galaxy.compile(), ...mine.map((one) => view.compile(one))]))
      .then(() => { ready.film = true; });
  }

  const eye = new THREE.Vector3();
  const spread = new THREE.Vector2();
  const turnDown = new THREE.Quaternion();
  const turn = new THREE.Matrix3();
  const m4 = new THREE.Matrix4();
  const X = new THREE.Vector3(1, 0, 0);
  const nebula = new THREE.Vector3();
  let now = null; // what this frame shows
  let asked = false;
  let gameView = 0; // the window's shape when the game's view was last read
  let opened = 0; // seconds since the first picture

  /** The web takes a while to grow, so it is done in small pieces. */
  const growing = createWeb(home.branchesSeen(), quality);
  function growWeb(milliseconds) {
    if (web) return;
    const until = performance.now() + milliseconds;
    let step;
    do step = growing.next(); while (!step.done && performance.now() < until);
    if (!step.done) return;
    web = step.value;
    webLayer.scene.add(web.group);
  }

  const stage = {
    prepare(width, height) {
      if (!now) return;
      const tall = Math.tan((DEFAULT_FOV * Math.PI) / 360);
      spread.set((tall * width) / height, tall);
      for (const { camera } of mine) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const { cathedral, time, ambient, calm } = now;
      if (cathedral.shown > 0) {
        eye.set(cathedral.x, cathedral.y, cathedral.z);
        dust.camera.position.copy(eye);
        dust.camera.quaternion.copy(turnDown);
        dust.camera.updateMatrixWorld();
        turn.setFromMatrix4(m4.makeRotationFromQuaternion(turnDown));
        const look = { eye, turn, spread, time: ambient, rise: cathedral.rise, shown: cathedral.shown, swell: cathedral.swell, far: cathedral.light };
        march.draw({ ...look, still: calm }, width, height);
        lights.update({ ...look, height });
      }
      galaxy.draw(now.galaxy, spread, width, height);
      dawn.update(now.dawn, spread);
      stream.update({ time, shown: now.streaming, height });
      web?.update(now.web, ambient, height);

      const { lantern: ship } = now;
      lantern.set({ x: ship.x, y: ship.y, size: 0.11 * ship.size, color: [1.0, 0.60, 0.52], light: ship.light, tail: 0.5 * smooth(13, 17, time) }, spread);
      // The nebula in its arm, then our whole galaxy, then the blossom that starts it all again.
      if (now.web.speck > 0 || now.closing) {
        const last = smooth(37.5, 39.5, time);
        spot.set({ x: 0, y: 0, size: 0.055 + 0.01 * last, color: [1.0, 0.80 - 0.32 * last, 0.62], light: now.web.speck * (0.55 - 0.45 * last) }, spread);
      } else {
        galaxy.nebulaAt(now.galaxy, nebula);
        spot.set({ x: nebula.x / -nebula.z, y: nebula.y / -nebula.z, size: 0.07, color: [1.0, 0.58, 0.48], light: now.galaxy.spot * 0.8 }, spread);
      }
    },
    layers(game) {
      if (!now) return [top];
      if (now.onlyGame) return [...game, top];
      const space = game.find(({ name }) => name === 'space');
      return [
        now.sky > 0 && game.find(({ name }) => name === 'sky'),
        (now.galaxy.shown > 0 || now.streaming > 0 || now.galaxy.spot > 0 || now.web.speck > 0) && !now.closing && far,
        now.closing && space,
        now.closing && far,
        now.web.shown > 0 && webLayer,
        now.home && !now.closing && space,
        now.dawn > 0 && air,
        now.cathedral.shown > 0 && dust,
        front, top,
      ].filter(Boolean);
    },
  };
  view.setStage(stage);

  return {
    sceneReady(id) {
      if (id === 'leaving') return ready.earth && ready.game;
      if (id === 'cathedral') return ready.film && bake.ready;
      if (id === 'galaxy' || id === 'web') return web !== null;
      return true;
    },
    /** Can the first picture be shown? The clock waits for this. */
    get canOpen() { return mode === 'intro' ? ready.film : ready.film && bake.ready; },
    get gameReady() { return ready.game && (mode === 'intro' || bake.ready); },

    /** For tools: bake and grow everything at once, and skip the fade from black. */
    finish() {
      bake.step(Infinity);
      growWeb(Infinity);
      opened = OPENING_SECONDS;
    },

    update(frame, state) {
      if (!asked) {
        asked = true;
        askForMaps(frame);
      }
      const canOpen = this.canOpen;
      if (ready.film) {
        bake.step(canOpen ? BAKE_PER_FRAME.playing : BAKE_PER_FRAME.waiting);
        growWeb(canOpen ? 2.5 : 8);
      }
      if (canOpen) opened += Math.min(frame.dt, 0.1);
      const { ambient, dive } = state;
      const calm = mode === 'calm';
      const diving = dive > 0 && !calm;
      const plan = diving ? diveAt(state.time, dive) : { time: state.time, home: 0, together: false };
      const { time } = plan;
      const landing = diving && plan.home > 0 ? plan : null;
      const fading = calm && dive > 0;
      const onlyGame = fading && dive >= 0.5;

      const cathedral = cathedralAt(time);
      if (calm) {
        // Only the light moves, like clouds passing over the sun.
        cathedral.x = 0;
        cathedral.swell *= 1 + 0.10 * Math.sin(ambient * 0.32) + 0.05 * Math.sin(ambient * 0.19 + 1);
      }
      const lamp = lanternAt(time);
      if (diving) lamp.light *= 1 - smooth(0, 0.22, dive);
      now = {
        time, ambient, calm, cathedral, onlyGame,
        galaxy: galaxyAt(time), web: webAt(time), streaming: streamingAt(time) * (landing ? 1 - smooth(0, 0.35, landing.home) : 1),
        lantern: lamp,
        closing: time > CLOSING,
        dawn: 0,
        home: !calm && (landing !== null || time < 14.2 || time > CLOSING),
        sky: landing ? 1 : skyAt(time),
      };
      if (landing) cathedral.shown *= 1 - smooth(0, 0.12, landing.home);
      if (landing && plan.time <= HOME_TIME) now.streaming *= plan.together ? 0 : 1;

      turnDown.setFromAxisAngle(X, (cathedral.pitch * Math.PI) / 180);
      // Where the game's own camera is. Nothing in the game moves during the film, so once is enough.
      const { width, height } = view.size;
      const look = (diving || onlyGame) && gameView !== width / height;
      if (look) {
        gameView = width / height;
        flight.update({ ...frame, dt: 0 });
        home.readGameView();
      }
      if (!onlyGame) {
        const scene = home.place(time, turnDown, landing);
        now.dawn = landing ? 0 : scene.dawn;
        if (now.dawn > 0) home.horizon(dawn.place);
        if (now.home) {
          home.updateShip(look ? { ...frame, dt: 0 } : frame, scene, landing);
          worlds.update(frame, KEEP);
        }
        const glare = landing ? scene.glare + (1 - scene.glare) * smooth(0.1, 0.5, landing.home) : scene.glare;
        sky.update(frame, { stars: now.sky, glare: now.home ? glare * (landing ? 1 : scene.shown) : 0 });
      } else {
        home.showGameView();
        sunlight.update();
        worlds.update(frame, KEEP);
        sky.update(frame);
      }
      const opening = 1 - smooth(0, OPENING_SECONDS, opened);
      curtain.material.uniforms.uDark.value = Math.max(opening, fading ? 1 - Math.abs(2 * dive - 1) : 0);
      curtain.visible = curtain.material.uniforms.uDark.value > 0;
      view.render(frame);
    },

    /** Give back everything the film used. */
    dispose() {
      view.setStage(null);
      home.dispose();
      for (const part of [bake, march, lights, galaxy, stream, dawn, lantern, spot, web]) part?.dispose();
      curtain.geometry.dispose();
      curtain.material.dispose();
    },
  };
}
