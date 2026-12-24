// Rendering core: floating origin, depth, layers, HDR and photo capture.
//
// Floating origin: the camera always sits at (0, 0, 0). Each frame every object
// is placed at (its position - the camera's position), subtracted in double
// precision before anything reaches the GPU's 32-bit floats. The camera is
// stored as an anchor (the ship) plus a small offset, so things near the ship
// keep sub-millimeter precision even beyond Pluto.
//
// Depth: a logarithmic depth buffer covers 10 cm to 10^11 km in one pass.
//
// Layers draw back to front with depth cleared in between. Each has its own
// unit, so later stages can add light-year or megaparsec layers behind 'space'.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, moveKm } from '../core/frames.js';
import { relativeToCamera } from '../core/floating-origin.js';
import { vec, quatIdentity } from '../core/vec3.js';
import { compile } from './compile.js';
import { createPace } from './pace.js';
import { createBasicPost } from './post.js';
import { getQuality } from './quality.js';

export const DEFAULT_FOV = 50;

/** @param slowed true while frames are far apart on purpose, which says nothing about the computer */
export function createView(canvas, settings, events, slowed = () => false) {
  // Everything is drawn into `target` first, so the page's own picture needs no depth. It is
  // opaque, so the browser can lay it on the screen without blending. Three.js always asks for
  // a see-through one, so ask here.
  const context = canvas.getContext('webgl2', {
    alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance',
  });
  if (!context) throw new Error('This browser has no WebGL 2.');
  const renderer = new THREE.WebGLRenderer({ canvas, context, logarithmicDepthBuffer: true });
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  // Scenes render to linear HDR; the post step does exposure, tone and sRGB.
  renderer.toneMapping = THREE.NoToneMapping;

  const layers = [];
  const camera = { anchor: { ...vec(), frame: 'solar' }, offset: vec(), orientation: quatIdentity(), fov: DEFAULT_FOV };
  const size = { width: 1, height: 1, pixelRatio: 1 };
  let target = null;
  let post = createBasicPost();
  let stage = null; // the title sequence, while it runs
  const pace = createPace();
  let pixelRatioWanted = 0; // before slower computers get fewer pixels

  /** @param flat nothing in it hides anything else, so it needs no depth */
  function addLayer({ name, order, kmPerUnit = 1, near, far, flat = false }) {
    const layer = {
      name, order, kmPerUnit, flat,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(camera.fov, size.width / size.height, near, far),
    };
    layers.push(layer);
    layers.sort((a, b) => a.order - b.order);
    return layer;
  }

  // One unit is one light-year in the first two. 'sky' holds the stars and the Milky Way,
  // which are drawn without depth. 'galaxy' holds places with depth of their own: nebulae,
  // the black hole and Imagined regions.
  addLayer({ name: 'sky', order: 0, near: 0.1, far: 100, kmPerUnit: KM_PER_LIGHT_YEAR, flat: true });
  addLayer({ name: 'galaxy', order: 5, near: 1e-9, far: 1e6, kmPerUnit: KM_PER_LIGHT_YEAR });
  // One unit is one kilometer.
  addLayer({ name: 'space', order: 10, near: 1e-4, far: 1e11 });

  const getLayer = (name) => {
    const layer = layers.find((entry) => entry.name === name);
    if (!layer) throw new Error(`Unknown layer: ${name}`);
    return layer;
  };

  /** Camera-relative vector in km, computed in double precision. */
  const relativeKm = (position) => relativeToCamera(camera, position);

  function resize(sharp = false) {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const quality = getQuality(settings);
    const wanted = Math.min(globalThis.devicePixelRatio || 1, quality.pixelRatio);
    if (width !== size.width || height !== size.height || wanted !== pixelRatioWanted || target?.samples !== quality.msaa) pace.reset();
    pixelRatioWanted = wanted;
    const pixelRatio = wanted * (sharp || !quality.softens ? 1 : pace.scale);
    if (target && width === size.width && height === size.height
      && pixelRatio === size.pixelRatio && target.samples === quality.msaa) return;
    Object.assign(size, { width, height, pixelRatio });
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const w = renderer.domElement.width;
    const h = renderer.domElement.height;
    target?.dispose();
    target = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, samples: quality.msaa, depthBuffer: true, resolveDepthBuffer: false,
    });
    post.setSize(w, h);
    events.emit('view:resized', { ...size });
  }

  /** First in every frame, so that everything is updated for the size it is about to be drawn at. */
  function begin(frame) {
    if (!slowed()) pace.add(frame.dt);
    resize();
  }

  function render(frame, sharp = false) {
    resize(sharp);
    renderer.info.reset();
    stage?.prepare(target.width, target.height);
    const drawn = (stage ? stage.layers(layers) : layers).filter(({ scene }) => scene.children.some(({ visible }) => visible));
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, false);
    const { samples } = target;
    let depthUsed = false;
    for (const layer of drawn) {
      // Three.js smooths edges after every scene, which is slow and then throws the
      // sharp picture away. Hiding `samples` until the last layer makes it happen once.
      target.samples = layer === drawn.at(-1) ? samples : 0;
      // Clearing in the middle makes some graphics cards put the whole picture away and fetch it again.
      if (depthUsed) renderer.clearDepth();
      depthUsed ||= !layer.flat;
      const cam = layer.camera;
      if (!layer.own) {
        cam.position.set(0, 0, 0);
        cam.quaternion.copy(camera.orientation);
      }
      if (!layer.own && (cam.fov !== camera.fov || cam.aspect !== size.width / size.height)) {
        cam.fov = camera.fov;
        cam.aspect = size.width / size.height;
        cam.updateProjectionMatrix();
      }
      renderer.render(layer.scene, cam);
    }
    target.samples = samples;
    renderer.setRenderTarget(null);
    post.render(renderer, target, frame);
  }

  resize(); // so the first frame already knows how big worlds look

  return {
    renderer,
    canvas,
    size,
    /** Read-only for everyone except flight, which calls setCamera. */
    camera,
    addLayer,
    getLayer,
    begin,

    /**
     * Put the camera at `anchor + offset`. `anchor` is a solar-system position
     * (normally the ship); `offset` is a small vector in km from it.
     */
    setCamera({ anchor, offset = vec(), orientation, fov = DEFAULT_FOV }) {
      camera.anchor = { frame: 'solar', ...anchor };
      camera.offset = { ...offset };
      camera.orientation = { ...orientation };
      camera.fov = fov;
    },
    cameraPosition() {
      return moveKm(camera.anchor, camera.offset);
    },
    relativeKm,
    /** Drawn pixels per radian in the middle of the picture. */
    focalPx: () => (size.height * size.pixelRatio) / 2 / Math.tan((camera.fov * Math.PI) / 360),

    /** Place an Object3D at a position. Call every frame, after setCamera. */
    place(object, position, layerName = 'space') {
      const relative = relativeKm(position);
      const { kmPerUnit } = getLayer(layerName);
      object.position.set(relative.x / kmPerUnit, relative.y / kmPerUnit, relative.z / kmPerUnit);
    },

    /**
     * Screen position in CSS pixels, for labels. `radiusPx` is the true
     * apparent radius if `radiusKm` is given.
     */
    project(position, radiusKm = 0) {
      const relative = relativeKm(position);
      const q = camera.orientation;
      const v = new THREE.Vector3(relative.x, relative.y, relative.z)
        .applyQuaternion(new THREE.Quaternion(-q.x, -q.y, -q.z, q.w));
      const distanceKm = Math.hypot(relative.x, relative.y, relative.z);
      const focal = size.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
      const inFront = v.z < 0;
      const depth = Math.max(Math.abs(v.z), 1e-9);
      const x = size.width / 2 + (v.x / depth) * focal;
      const y = size.height / 2 - (v.y / depth) * focal;
      return {
        x, y, inFront, distanceKm,
        onScreen: inFront && x >= 0 && x <= size.width && y >= 0 && y <= size.height,
        radiusPx: distanceKm > radiusKm
          ? focal * Math.tan(Math.asin(radiusKm / distanceKm)) : Infinity,
      };
    },

    /**
     * Replace the final image step (bloom, glare, tone mapping). `next` has
     * setSize(w, h), render(renderer, hdrTarget, frame) and dispose().
     */
    setPost(next) {
      post.dispose();
      post = next;
      if (target) post.setSize(target.width, target.height);
    },

    /**
     * Lets the title sequence choose what is drawn, or null for the game. `stage` has
     * prepare(width, height), for its own off-screen work, and layers(gameLayers), which
     * returns the layers to draw from back to front. A layer marked `own` keeps its camera.
     */
    setStage(next) { stage = next; },

    /** Get a layer's shaders ready ahead of time, without holding up the page. */
    compile: ({ scene, camera: cam }) => compile(renderer, scene, cam, target),

    render: (frame) => render(frame),

    /** Render one frame at full sharpness and return it as a PNG Blob. */
    capture(frame) {
      render(frame, true);
      return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not save the image'))), 'image/png');
      });
    },
  };
}
