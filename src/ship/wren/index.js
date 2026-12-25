// The Wren: a small two-engine scout, 13 m long and 11 m wide. An original
// design. Everything is modeled in meters and scaled to kilometers at the root.

import * as THREE from 'three';
import { airfoil, loft, merge, mirrorX, section, smoothRows } from './shapes.js';
import { createShipMaterials } from './materials.js';
import { createCockpit } from './cockpit.js';
import { approach } from '../../flight/handling.js';

const NACELLE = { x: 3.7, y: 0.1, radius: 0.78 };
const SUBLIGHT_GLOW = new THREE.Color(0.32, 0.62, 1);
const REVERSE_GLOW = new THREE.Color(1, 0.5, 0.16);
const FTL_GLOW = new THREE.Color(0.68, 0.45, 1);

// z, half width, top, bottom, center height
const HULL = smoothRows([
  [-6.6, 0.06, 0.05, 0.05, -0.18],
  [-5.9, 0.5, 0.26, 0.24, -0.14],
  [-4.3, 1.02, 0.55, 0.5, -0.05],
  [-2.2, 1.38, 0.86, 0.68, 0.02],
  [0.2, 1.46, 0.98, 0.72, 0.06],
  [2.6, 1.22, 0.86, 0.6, 0.1],
  [4.4, 0.84, 0.6, 0.46, 0.14],
], 44);

const NACELLE_SHAPE = smoothRows([
  [-2.1, 0.3], [-1.85, 0.52], [-0.9, 0.76], [0.8, 0.78], [2.6, 0.7], [4.1, 0.55],
], 30);

const PLUME = {
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying float vAlong;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vAlong = uv.y;
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vView = normalize(-mvPosition.xyz);
      gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 uColor;
    uniform float uPower;
    uniform float uTime;
    varying float vAlong;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      #include <logdepthbuf_fragment>
      float facing = abs(dot(normalize(vNormal), normalize(vView)));
      float body = pow(facing, 2.2) * pow(1.0 - vAlong, 2.4) * smoothstep(0.0, 0.05, vAlong);
      float ripple = 0.88 + 0.12 * sin(vAlong * 34.0 - uTime * 26.0);
      vec3 color = mix(uColor, vec3(1.0), 0.55 * pow(1.0 - vAlong, 6.0));
      gl_FragColor = vec4(color * body * ripple * uPower, 1.0);
    }`,
};

function buildHull(materials) {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  const both = (geometry, material) => add(merge([geometry, mirrorX(geometry)]), material);

  const fuselage = add(loft(HULL.map(([z, w, top, bottom, y]) => section(z, w, top, bottom, { y })), { uvScale: [3, 3] }), materials.hull);
  // Dark heat tiles underneath, a few centimeters proud of the hull.
  add(loft(HULL.slice(2).map(([z, w, , bottom, y]) =>
    section(z, w * 0.93, 0.02, bottom + 0.05, { y: y - 0.12 })), { uvScale: [5, 5] }), materials.tiles);
  // Copper spine and collar.
  add(loft(HULL.slice(21, 43).map(([z, , top, , y], i, all) => {
    const taper = Math.sin((Math.PI * (i + 0.6)) / (all.length + 0.2)) ** 0.5;
    return section(z, 0.2 * taper, 0.17 * taper, 0.1, { y: y + top - 0.03, points: 20 });
  })), materials.trim);

  const canopy = smoothRows([
    [-5.0, 0.05, 0.03], [-4.6, 0.38, 0.3], [-3.6, 0.72, 0.74], [-2.5, 0.8, 0.88], [-1.4, 0.68, 0.7], [-0.4, 0.34, 0.2],
  ], 26);
  const glass = add(loft(canopy.map(([z, w, top]) => section(z, w, top, 0.2, { y: 0.3, square: 1 }))), materials.glass);
  // Three slim frames over the glass.
  const frames = [[-4.35, 0.5, 0.45], [-3.05, 0.785, 0.845], [-1.5, 0.705, 0.735]].map(([z, w, top]) =>
    loft([-0.05, 0.05].map((dz) => section(z + dz, w + 0.02, top + 0.02, 0.2, { y: 0.3, square: 1 })), { capStart: true, capEnd: true }));
  const canopyFrames = add(merge(frames), materials.metal);

  // Wings sweep forward from the engines to the hull. Outlines run root to tip.
  const wing = loft([
    airfoil(1.0, 0.0, -1.9, 5.1, 0.25),
    airfoil(2.4, 0.04, -0.75, 3.7, 0.17),
    airfoil(3.55, 0.08, 0.1, 2.9, 0.12),
  ], { uvScale: [2, 1.5] });
  both(wing, materials.hull);
  const winglet = loft([
    airfoil(4.3, 0.1, 0.5, 2.2, 0.09),
    airfoil(5.0, -0.12, 1.35, 1.35, 0.06),
    airfoil(5.55, -0.42, 2.1, 0.65, 0.03),
  ], { uvScale: [1, 1] });
  both(winglet, materials.trim);

  // Canted tail fins on the engines, built upright and leaned outward.
  const fin = loft([
    airfoil(0, 0, 1.5, 2.3, 0.08), airfoil(0.9, 0, 2.35, 1.6, 0.06), airfoil(1.65, 0, 3.05, 0.95, 0.03),
  ], { uvScale: [1, 1] });
  fin.rotateZ(1.16).translate(NACELLE.x + 0.15, NACELLE.y + 0.6, 0);
  both(fin, materials.hull);

  const round = (z, radius, options) => section(z, radius, radius, radius, { ...NACELLE, square: 1, points: 36, ...options });
  both(loft(NACELLE_SHAPE.map(([z, r]) => round(z, r)), { uvScale: [2, 2], capEnd: false }), materials.hull);
  both(loft([[-1.25, 0.72], [-1.2, 0.755], [-0.72, 0.8], [-0.67, 0.77]].map(([z, r]) => round(z, r)),
    { capStart: false, capEnd: false }), materials.trim);
  // Intake lips and nozzles.
  both(loft([[-2.22, 0.24], [-2.3, 0.3], [-2.2, 0.38], [-1.98, 0.45]].map(([z, r]) => round(z, r))), materials.metal);
  both(loft([[3.75, 0.62], [4.1, 0.6], [4.65, 0.7], [4.72, 0.68], [4.66, 0.62], [4.0, 0.5]].map(([z, r]) => round(z, r)),
    { capStart: false, capEnd: false }), materials.metal);
  const ribs = [2.7, 2.95, 3.2, 3.45].map((z, i) =>
    loft([round(z, 0.7 - i * 0.03), round(z + 0.06, 0.74 - i * 0.03), round(z + 0.12, 0.69 - i * 0.03)], { capStart: false, capEnd: false }));
  both(merge(ribs), materials.metal);

  add(loft([[4.3, 0.56, 0.42], [4.75, 0.5, 0.36], [4.75, 0.42, 0.29], [4.4, 0.36, 0.24]].map(([z, w, h]) =>
    section(z, w, h, h, { y: 0.17 }))), materials.metal);

  return { group, outsideOnly: [glass, canopyFrames, fuselage] };
}

/** The inside of a nozzle: a hot center, dark rings and thin vanes. */
function createCoreMap() {
  const size = 256;
  const pen = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d');
  const middle = size / 2;
  const heat = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
  for (const [at, level] of [[0, 255], [0.16, 235], [0.3, 120], [0.62, 62], [0.86, 34], [1, 8]]) {
    heat.addColorStop(at, `rgb(${level}, ${level}, ${level})`);
  }
  pen.fillStyle = heat;
  pen.fillRect(0, 0, size, size);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  for (const [radius, width] of [[0.34, 4], [0.6, 5], [0.84, 7]]) {
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(middle, middle, radius * middle, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(middle + Math.cos(angle) * middle * 0.34, middle + Math.sin(angle) * middle * 0.34);
    pen.lineTo(middle + Math.cos(angle) * middle, middle + Math.sin(angle) * middle);
    pen.stroke();
  }
  const map = new THREE.CanvasTexture(pen.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function createShip(renderer) {
  const materials = createShipMaterials(renderer);
  const root = new THREE.Group();
  root.name = 'ship';
  const model = new THREE.Group();
  model.scale.setScalar(0.001);
  root.add(model);

  const { group: hull, outsideOnly } = buildHull(materials);
  const cockpit = createCockpit(materials);
  model.add(hull, cockpit.group);

  // Engine light: a bright core in each nozzle and a soft plume behind it.
  const engine = { color: SUBLIGHT_GLOW.clone(), power: 0 };
  const plumeUniforms = { uColor: { value: engine.color }, uPower: { value: 0 }, uTime: { value: 0 } };
  const plumeMaterial = new THREE.ShaderMaterial({
    ...PLUME, uniforms: plumeUniforms, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const coreMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, map: createCoreMap() });
  const plumeGeometry = new THREE.CylinderGeometry(0.16, 0.5, 1, 32, 12, true);
  plumeGeometry.translate(0, 0.5, 0).rotateX(Math.PI / 2); // uv.y is 0 at the nozzle after this flip
  const uv = plumeGeometry.getAttribute('uv');
  const position = plumeGeometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getZ(i));
  const plumes = [];
  for (const [x, y, z, size] of [[NACELLE.x, NACELLE.y, 4.15, 1], [-NACELLE.x, NACELLE.y, 4.15, 1], [0, 0.17, 4.5, 0.55]]) {
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.53 * size, 32), coreMaterial);
    core.position.set(x, y, z);
    if (size < 1) core.scale.set(1.2, 0.85, 1);
    const plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
    plume.position.set(x, y, z);
    plume.renderOrder = 10;
    hull.add(core, plume);
    plumes.push({ plume, size });
  }

  // Red to port, green to starboard, white flashes on the fins, as on aircraft.
  const lamps = [];
  const lamp = (color, strength, x, y, z, radius = 0.05) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), materials.glow(color, strength));
    lamps.push({ color: mesh.material.color, full: mesh.material.color.clone() });
    mesh.position.set(x, y, z);
    hull.add(mesh);
    return mesh;
  };
  lamp(0xff1a10, 5, -5.56, -0.42, 2.35);
  lamp(0x12ff4a, 4, 5.56, -0.42, 2.35);
  const strobes = [lamp(0xffffff, 9, -4.53, 2.22, 3.6, 0.045), lamp(0xffffff, 9, 4.53, 2.22, 3.6, 0.045)];

  return {
    root,
    framing: {
      chase: { up: 4.4, back: 44, side: 17 },
      eye: { x: 0, y: 0.98, z: -3.1 },
      hull: { radius: 6, halfLength: 7 },
    },
    /**
     * @param power 0 to 1; `ftl` turns the engines violet, `reverse` amber
     * @param light { sunlit: 0..1, bounceDirection, bounceColor: [r, g, b] }
     * @param calm 0 to 1: The Last Journey has dimmed it, and its lamps follow `breath`
     */
    update({ dt, time, power, ftl, reverse = 0, inCockpit, light, calm = 0, breath = 1 }) {
      engine.power += (power - engine.power) * approach(dt, power > engine.power ? 0.22 : 0.45);
      engine.color.lerp(reverse > 0.5 ? REVERSE_GLOW : ftl ? FTL_GLOW : SUBLIGHT_GLOW, approach(dt, 0.4));
      const p = engine.power;
      coreMaterial.color.copy(engine.color).lerp(new THREE.Color(1, 1, 1), 0.35 * p).multiplyScalar(1.3 + 14 * p);
      plumeUniforms.uPower.value = 0.25 + 4.2 * p;
      plumeUniforms.uTime.value = time % 1000;
      for (const { plume, size } of plumes) plume.scale.set(size, size, size * (0.7 + 6.5 * p * (1 - 0.85 * reverse)));
      const beat = time % 1.6;
      const flash = beat < 0.06 || (beat > 0.18 && beat < 0.24);
      for (const strobe of strobes) strobe.visible = flash && calm < 0.3;

      for (const { color, full } of lamps) color.copy(full).multiplyScalar(1 + (0.12 + 0.5 * breath - 1) * calm);

      materials.light.sunlit.value = light.sunlit;
      materials.light.bounceDirection.value.copy(light.bounceDirection);
      materials.light.bounceColor.value.setRGB(...light.bounceColor);
      // With no star near, the glow of all the galaxies is the only light on it.
      materials.light.around.value.setRGB(0.05, 0.05, 0.065).multiplyScalar(calm);
      for (const part of outsideOnly) part.visible = !inCockpit;
      cockpit.group.visible = inCockpit;
      cockpit.update(p, engine.color);
    },
  };
}
