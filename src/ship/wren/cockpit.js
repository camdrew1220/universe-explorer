// Inside the canopy: console, sills and slim frames around a wide view. The
// console glows but shows no numbers; the interface owns every readout.

import * as THREE from 'three';
import { loft, merge, mirrorX } from './shapes.js';

const EYE = { y: 0.98, z: -3.1 }; // meters; matches `framing.eye` in index.js

/** Lit keys and lines on the console, drawn once. */
function createConsoleTexture() {
  const pen = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 }).getContext('2d');
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 1024, 256);
  const rounded = (x, y, w, h, color, fill = true) => {
    pen.beginPath();
    pen.roundRect(x, y, w, h, 5);
    pen[fill ? 'fillStyle' : 'strokeStyle'] = color;
    pen[fill ? 'fill' : 'stroke']();
  };
  pen.lineWidth = 2;
  for (const side of [0, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let key = 0; key < 9; key++) {
        const x = side ? 984 - key * 30 : 18 + key * 30;
        const lit = (key * 7 + row * 5 + side * 3) % 6;
        rounded(x, 26 + row * 34, 20, 14, lit === 0 ? '#c8793a' : lit < 3 ? '#39637d' : '#16222c');
      }
    }
  }
  // A quiet concentric scope in the middle.
  pen.strokeStyle = '#2f6d8c';
  for (const r of [26, 52, 78]) {
    pen.beginPath();
    pen.arc(512, 138, r, 0, Math.PI * 2);
    pen.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const inner = i % 6 ? 84 : 78;
    pen.beginPath();
    pen.moveTo(512 + Math.cos(angle) * inner, 138 + Math.sin(angle) * inner);
    pen.lineTo(512 + Math.cos(angle) * 92, 138 + Math.sin(angle) * 92);
    pen.stroke();
  }
  rounded(346, 16, 332, 226, '#1f4458', false);
  const texture = new THREE.CanvasTexture(pen.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A bar with a rounded-rectangle section swept along points. */
function bar(points, width, depth) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 28;
  const outlines = [];
  const center = new THREE.Vector3(0, EYE.y, EYE.z);
  for (let i = 0; i <= steps; i++) {
    const at = curve.getPoint(i / steps);
    const tangent = curve.getTangent(i / steps);
    const inward = center.clone().sub(at);
    inward.addScaledVector(tangent, -inward.dot(tangent)).normalize();
    const across = new THREE.Vector3().crossVectors(tangent, inward);
    outlines.push(Array.from({ length: 16 }, (_, k) => {
      const angle = (k / 16) * Math.PI * 2;
      const round = (v) => Math.sign(v) * Math.abs(v) ** 0.6;
      const p = at.clone()
        .addScaledVector(across, -round(Math.cos(angle)) * width)
        .addScaledVector(inward, round(Math.sin(angle)) * depth);
      return p.toArray();
    }));
  }
  return loft(outlines);
}

export function createCockpit(materials) {
  const group = new THREE.Group();
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  const both = (geometry) => merge([geometry, mirrorX(geometry)]);

  // Console: rows from the front lip under the glass, over the hood, down to the lap.
  const across = 40;
  const rows = [[-1.62, -0.8], [-1.46, -0.45], [-1.34, -0.42], [-1.26, -0.44], [-0.98, -0.64], [-0.9, -1.1]];
  const sheet = (list, lift = 0) => {
    const positions = [];
    const uvs = [];
    const index = [];
    list.forEach(([z, y], row) => {
      for (let i = 0; i <= across; i++) {
        const s = (i / across) * 2 - 1;
        const wrap = s * s;
        positions.push(s * 0.8, EYE.y + y - 0.02 * wrap + lift, EYE.z + z + 0.42 * wrap + lift);
        uvs.push(i / across, 1 - row / (list.length - 1));
        if (row && i) {
          const a = (row - 1) * (across + 1) + i - 1;
          const b = a + across + 1;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  add(sheet(rows), materials.cabin);
  const panelMaterial = new THREE.MeshBasicMaterial({
    map: createConsoleTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  add(sheet([[-1.25, -0.447], [-0.99, -0.633]], 0.005), panelMaterial);
  const stripMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
  add(sheet([[-1.345, -0.421], [-1.332, -0.421]], 0.006), stripMaterial);

  // Side sills and the tub below them, running back past the seat.
  const sill = (x, top, z) => [
    [x - 0.03, top - 0.06, z], [x - 0.06, top - 0.9, z], [x + 0.2, top - 0.9, z], [x + 0.16, top - 0.03, z], [x, top, z],
  ];
  add(both(loft([sill(0.62, EYE.y - 0.44, EYE.z - 0.95), sill(0.7, EYE.y - 0.4, EYE.z - 0.3), sill(0.72, EYE.y - 0.38, EYE.z + 0.6), sill(0.6, EYE.y - 0.34, EYE.z + 1.5)])), materials.cabin);

  // Slim canopy frames: two forward struts, and a hoop overhead.
  add(both(bar([[0.66, EYE.y - 0.42, EYE.z - 0.86], [0.63, EYE.y + 0.02, EYE.z - 0.74], [0.42, EYE.y + 0.42, EYE.z - 0.5], [0, EYE.y + 0.56, EYE.z - 0.36]], 0.017, 0.028)), materials.cabinTrim);
  add(both(bar([[0.76, EYE.y - 0.4, EYE.z + 0.5], [0.7, EYE.y + 0.1, EYE.z + 0.46], [0.4, EYE.y + 0.47, EYE.z + 0.36], [0, EYE.y + 0.58, EYE.z + 0.3]], 0.03, 0.04)), materials.cabinTrim);
  add(bar([[0, EYE.y + 0.56, EYE.z - 0.36], [0, EYE.y + 0.6, EYE.z], [0, EYE.y + 0.58, EYE.z + 0.3]], 0.03, 0.02), materials.cabinTrim);

  return {
    group,
    update(power, color) {
      panelMaterial.color.setScalar(0.5 + 0.35 * power);
      stripMaterial.color.copy(color).multiplyScalar(0.35 + 1.3 * power);
    },
  };
}
