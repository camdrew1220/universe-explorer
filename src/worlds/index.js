// Everything you can fly to: surfaces, air, rings, the Sun, and the belts.
//
// Each world is one group named after the body, placed by the floating origin
// and turned by the body's spin. Shading happens in body axes, so every frame
// the camera and the Sun are turned into those axes in double precision.

import * as THREE from 'three';
import { getQuality } from '../engine/quality.js';
import { SUN_BECOMES_STAR_AU } from '../sky/handover.js';
import { AU_KM } from '../core/units.js';
import { distance, dot, length, normalize, rotate, scale, sub } from '../core/vec3.js';
import { BELT_NOTE, CLOSE_NOTE, LOOKS, SUN_NOTE, isMagnified, wantedWidth } from './looks.js';
import { apparentMagnitude, matteSpherePhase, pointBrightness, sunBrightness, sunMagnitude } from './brightness.js';
import { createAtmosphere } from './atmosphere.js';
import { createBelts } from './belts.js';
import { createLumpyGeometry, createSpheres } from './shape.js';
import { createMapSlot, loadShape } from './maps.js';
import { createPlumes } from './plumes.js';
import { createPoint } from './points.js';
import { createRing } from './rings.js';
import { createSun } from './sun.js';
import { BLANK, createSurfaceMaterial } from './surface.js';
import { isDeepEclipse, shadowCasters } from './eclipses.js';

const GONE_AU = 650; // farther than this every world is too faint to draw
const DISK_PX = 0.6; // radius in pixels where a disk takes over from a point

export function createWorlds(ctx) {
  const { view, system, settings, events, sunlight } = ctx;
  const { renderer } = view;
  const { scene } = view.getLayer('space');
  const sun = system.get('sun');
  const inBodyAxes = (orientation, v) => rotate({ x: -orientation.x, y: -orientation.y, z: -orientation.z, w: orientation.w }, v);
  const eye = new THREE.Vector3();
  const lumpy = new Map(); // geometry by body id, kept across quality changes
  let worlds = new Map();
  let spheres;
  let sunParts;
  let belts;

  function buildWorld(body, quality) {
    const group = new THREE.Group();
    group.name = body.id;
    const point = createPoint(body.color);
    point.name = `${body.id}-point`;
    const world = { body, group, point, look: LOOKS[body.id], slots: [], radiusPx: 0, casters: [] };
    group.add(point);

    if (body.id === 'sun') {
      sunParts = createSun(renderer, quality);
      world.surface = sunParts.surface;
      world.surface.scale.setScalar(body.radiusKm);
      sunParts.corona.scale.setScalar(body.radiusKm);
      group.add(world.surface, sunParts.corona);
      world.surface.geometry = spheres.pick(9, 500);
      scene.add(group);
      return world;
    }

    const { look } = world;
    world.axes = new THREE.Vector3(body.radiiKm[0], body.radiiKm[2], body.radiiKm[1]).divideScalar(body.radiusKm);
    world.surfaceKm = body.radiusKm + (body.cloudTopKm ?? 0);
    world.casters = shadowCasters(body, system);
    world.ring = createRing(body, quality, renderer.capabilities.maxTextureSize);
    const sunSize = sun.radiusKm / distance(sun.position, body.position);
    world.material = createSurfaceMaterial(body, look, {
      quality, occluders: world.casters, sunSize, ring: body.id === 'saturn' ? world.ring : null,
    });
    world.surface = new THREE.Mesh(lumpy.get(body.id) ?? spheres.pick(9, 500), world.material);
    world.surface.scale.copy(world.axes).multiplyScalar(world.surfaceKm);
    group.add(world.surface);

    if (world.ring) {
      world.ring.mesh.material.uniforms.uSunSize.value = sunSize;
      group.add(world.ring.mesh);
    }
    if (look.air) {
      world.air = createAtmosphere(body, look, quality);
      world.air.geometry = spheres.pick(9, 500);
      world.air.scale.copy(world.axes).multiplyScalar(world.air.userData.groundKm * world.air.userData.topScale);
      group.add(world.air);
    }
    if (look.plumes) {
      world.plumes = createPlumes();
      world.plumes.scale.copy(world.surface.scale);
      group.add(world.plumes);
    }

    const { uniforms } = world.material;
    const slot = (file, extension, color, largest, onChange) => world.slots.push(createMapSlot({ ctx, file, extension, color, largest, onChange }));
    slot(body.id, 'webp', true, look.map, (texture) => { uniforms.uMap.value = texture ?? world.material.userData.plain; });
    if (look.slopes) slot(`${body.id}-n`, 'jpg', false, look.slopes, (texture) => { uniforms.uSlopes.value = texture ?? BLANK; uniforms.uHasSlopes.value = texture ? 1 : 0; });
    if (look.masks) slot(`${body.id}-masks`, 'jpg', false, look.masks, (texture) => { uniforms.uMasks.value = texture ?? BLANK; uniforms.uHasMasks.value = texture ? 1 : 0; });
    if (look.shape && !lumpy.has(body.id)) {
      world.shape = loadShape(body.id).then((bytes) => {
        lumpy.set(body.id, createLumpyGeometry(bytes, world.axes));
        const current = worlds.get(body.id);
        if (current) current.surface.geometry = lumpy.get(body.id);
      }).catch((error) => console.warn(`Shape of ${body.name} did not load:`, error.message)).finally(() => { world.shape = null; });
    }

    // Light from the parent planet: its reflected sunlight, by size, distance and phase.
    if (body.kind === 'moon') {
      const parent = system.get(body.parent);
      const offset = sub(parent.position, body.position);
      const apart = length(offset);
      const angle = Math.acos(Math.max(-1, Math.min(1, dot(normalize(sub(sun.position, parent.position)), scale(normalize(offset), -1)))));
      const share = LOOKS[parent.id].albedo * matteSpherePhase(angle) * (parent.radiusKm / apart) ** 2;
      const tint = new THREE.Color(parent.color);
      const most = Math.max(tint.r, tint.g, tint.b);
      uniforms.uShine.value.set(tint.r / most, tint.g / most, tint.b / most).multiplyScalar(share);
      world.shineFrom = normalize(offset);
    }
    scene.add(group);
    return world;
  }

  function build() {
    const quality = getQuality(settings);
    spheres = createSpheres(quality.sphereSegments);
    worlds = new Map(system.bodies.map((body) => [body.id, buildWorld(body, quality)]));
    if (belts) showBelts();
    warmUp();
  }

  function clear() {
    for (const world of worlds.values()) {
      scene.remove(world.group);
      for (const slot of world.slots) slot.dispose();
      world.material?.dispose();
      world.point.material.dispose();
      world.air?.material.dispose();
      world.ring?.dispose();
      if (world.plumes) {
        world.plumes.geometry.dispose();
        world.plumes.material.dispose();
      }
    }
    sunParts?.dispose();
    spheres?.dispose();
    worlds.clear();
  }

  /** Compile every shader in the background, so arriving somewhere never stutters. */
  function warmUp() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: getQuality(settings).msaa });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const { camera } = view.getLayer('space');
    if (renderer.getContext().getExtension('KHR_parallel_shader_compile')) {
      renderer.compileAsync(scene, camera).catch(() => {}).finally(() => target.dispose());
    } else {
      renderer.compile(scene, camera);
      target.dispose();
    }
    renderer.setRenderTarget(before);
  }

  function showBelts() {
    belts?.group.removeFromParent();
    belts?.dispose();
    belts = null;
    if (!settings.get('beltOverlay')) return;
    belts = createBelts(system, getQuality(settings));
    belts.group.name = 'belts';
    scene.add(belts.group);
  }

  function wantMaps(world, radiusPx, mayShrink = true) {
    const limit = getQuality(settings).textureSize;
    const onScreen = radiusPx * view.size.pixelRatio;
    for (const slot of world.slots) {
      const next = wantedWidth(8192, limit, onScreen);
      // Shrink only well after the size where the larger map was asked for.
      const keep = wantedWidth(8192, limit, onScreen * 1.6);
      slot.want(next, mayShrink && keep <= next);
    }
  }

  function updatePoint(world, radiusPx, distanceKm, toEye) {
    const { body, point } = world;
    const show = 1 - THREE.MathUtils.smoothstep(radiusPx, DISK_PX, DISK_PX * 3);
    point.visible = show > 0;
    if (!point.visible) return;
    let brightness;
    if (body.id === 'sun') {
      // On its way out, the Sun becomes one more star in the star field (src/sky/stars.js).
      const { start, end } = SUN_BECOMES_STAR_AU;
      brightness = sunBrightness(sunMagnitude(distanceKm)) * (1 - THREE.MathUtils.smoothstep(distanceKm / AU_KM, start, end));
    } else {
      const toSun = sub(sun.position, body.position);
      const sunKm = length(toSun);
      const phaseAngle = Math.acos(Math.max(-1, Math.min(1, dot(toSun, toEye) / (sunKm * distanceKm))));
      brightness = pointBrightness(apparentMagnitude({ albedo: world.look.albedo, radiusKm: body.radiusKm, sunKm, viewerKm: distanceKm, phaseAngle }));
    }
    point.material.uniforms.uBrightness.value = brightness * show;
    // Bright points are drawn slightly softer, as bright stars are.
    point.material.uniforms.uSize.value = (5 + 3 * Math.min(1, brightness / 14)) * view.size.pixelRatio;
    // Just in front of the body, so its own disk never hides it.
    const lift = body.radiusKm * 1.1;
    point.position.copy(inBodyAxes(world.group.quaternion, scale(toEye, lift / distanceKm)));
    if (brightness === 0) point.visible = false;
  }

  function updateWorld(world, frame, keepMaps) {
    const { body, group } = world;
    group.visible = true;
    view.place(group, body.position);
    const orientation = system.orientationAt(body, frame.time);
    group.quaternion.copy(orientation);
    const toEye = scale(view.relativeKm(body.position), -1);
    const distanceKm = length(toEye);
    const { radiusPx, inFront } = view.project(body.position, body.radiusKm);
    world.radiusPx = radiusPx;
    const focalPx = (view.size.height * view.size.pixelRatio) / 2 / Math.tan((view.camera.fov * Math.PI) / 360);
    updatePoint(world, radiusPx, distanceKm, toEye);
    const disk = radiusPx > DISK_PX;
    world.surface.visible = disk;

    const local = inBodyAxes(orientation, toEye);
    if (body.id === 'sun') {
      world.surface.geometry = spheres.pick(distanceKm / body.radiusKm, focalPx);
      eye.set(local.x, local.y, local.z).divideScalar(body.radiusKm);
      sunParts.update(eye, frame.time);
      sunParts.corona.visible = radiusPx > 1;
      return;
    }

    wantMaps(world, radiusPx, !keepMaps);
    if (world.air) world.air.visible = radiusPx > 3;
    if (world.ring) world.ring.mesh.visible = radiusPx > 0.4;
    if (world.plumes) world.plumes.visible = radiusPx > 8;
    if (!disk && !world.ring?.mesh.visible) return;

    const light = sunlight.irradianceAt(body.position) / Math.PI;
    const sunDirection = inBodyAxes(orientation, normalize(sub(sun.position, body.position)));
    const geometry = lumpy.get(body.id) ?? spheres.pick(distanceKm / body.radiusKm, focalPx);
    world.surface.geometry = geometry;
    const { uniforms } = world.material;
    const drawnKm = body.radiusKm;
    uniforms.uEye.value.set(local.x, local.y, local.z).divideScalar(world.surfaceKm);
    uniforms.uSun.value.copy(sunDirection);
    uniforms.uLight.value = light;
    if (world.shineFrom) uniforms.uShineFrom.value.copy(inBodyAxes(orientation, world.shineFrom));
    world.casters.forEach((caster, i) => {
      const at = inBodyAxes(orientation, sub(caster.position, body.position));
      uniforms.uOccluders.value[i].set(at.x, at.y, at.z, caster.radiusKm).divideScalar(drawnKm);
    });

    if (world.ring?.mesh.visible) {
      const ring = world.ring.mesh.material.uniforms;
      ring.uEye.value.set(local.x, local.y, local.z).divideScalar(drawnKm);
      ring.uSun.value.copy(sunDirection);
      ring.uLight.value = light;
      // Seen edge-on the sheet is thinner than a pixel and would break into dashes.
      const { outerKm } = world.ring.system;
      const thicknessPx = radiusPx * (outerKm / drawnKm) * Math.abs(local.y / distanceKm) * view.size.pixelRatio;
      ring.uShown.value = distanceKm < outerKm * 1.5 ? 1 : THREE.MathUtils.smoothstep(thicknessPx, 0.3, 1.5);
    }
    if (world.air?.visible) {
      const { groundKm, shell } = world.air.userData;
      const air = world.air.material.uniforms;
      // Squash the axes so the slightly flattened ground becomes a sphere.
      air.uEye.value.set(local.x, local.y, local.z).divideScalar(groundKm).divide(world.axes);
      air.uSun.value.copy(sunDirection).divide(world.axes).normalize();
      air.uLight.value = light;
      const inside = air.uEye.value.length() < shell * 1.01;
      air.uInside.value = inside ? 1 : 0;
      const side = inside ? THREE.BackSide : THREE.FrontSide;
      if (world.air.material.side !== side) {
        world.air.material.side = side;
        world.air.material.needsUpdate = true;
      }
      world.air.geometry = spheres.pick(distanceKm / body.radiusKm, focalPx);
    }
    if (world.plumes?.visible) {
      const plumes = world.plumes.material.uniforms;
      plumes.uEye.value.set(local.x, local.y, local.z).divideScalar(drawnKm);
      plumes.uSun.value.copy(sunDirection);
      plumes.uLight.value = light;
    }
    group.visible = inFront || radiusPx > 20 || Boolean(world.ring);
  }

  build();
  showBelts();
  events.on('settings:changed', ({ key }) => {
    if (key === 'quality') {
      clear();
      build();
    } else if (key === 'beltOverlay') showBelts();
  });
  // Fetch a small map as soon as a world is picked, before it is needed.
  events.on('flight:target', ({ targetId }) => {
    const world = worlds.get(targetId);
    if (world) wantMaps(world, 2, false);
  });

  return {
    /** The title sequence sets `keepMaps`, so Earth still has its maps when it dives back. */
    update(frame, { keepMaps = false } = {}) {
      // From between the stars there is nothing here to see.
      const isHome = length(view.relativeKm(sun.position)) < GONE_AU * AU_KM;
      for (const world of worlds.values()) {
        if (isHome) { updateWorld(world, frame, keepMaps); continue; }
        world.group.visible = false;
        for (const slot of world.slots) slot.want(0, true); // the maps come back on the way home
      }
      if (belts) belts.group.visible = isHome;
      if (belts && isHome) {
        view.place(belts.group, sun.position);
        belts.setPixelRatio(view.size.pixelRatio);
      }
    },

    /** How true the visible appearance is right now. @returns {{label: string, note: string}} */
    accuracyOf(body) {
      const belt = belts ? ` ${BELT_NOTE}` : '';
      if (body.id === 'sun') return { label: 'modeled', note: SUN_NOTE + belt };
      const { look, radiusPx, slots, casters } = worlds.get(body.id);
      const close = look.detail && isMagnified(slots[0].width || 1024, Math.min(radiusPx, 1e6) * view.size.pixelRatio);
      const shade = casters.find((caster) => isDeepEclipse(body, caster, sun));
      const eclipse = shade ? `${body.name} is in the shadow of ${shade.name} right now, so it is shown brighter than it really is. ` : '';
      return {
        label: close || belts ? 'modeled' : look.label,
        note: eclipse + (close ? `${CLOSE_NOTE} ${look.note}` : look.note) + belt,
      };
    },

    /** Resolves once every map asked for so far has arrived. For screenshots and checks. */
    async whenReady() {
      for (;;) {
        const waiting = [...worlds.values()].flatMap((world) => [...world.slots.map((slot) => slot.settled), world.shape]).filter(Boolean);
        if (!waiting.length) return;
        await Promise.all(waiting);
      }
    },
  };
}
