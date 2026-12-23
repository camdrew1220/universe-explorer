// Real stars seen as disks. Until a star is about a pixel wide it is a point in the star
// field (src/sky/stars.js), which fades out exactly as this fades in. Our own Sun is in src/worlds/.
//
// Sizes, colors and brightness are true. The face of each star is plain for now.

import * as THREE from 'three';
import { SUN_DISK_PX } from '../../sky/handover.js';
import { starColor } from '../../sky/star-catalog.js';

/** How far a star has turned from a point into a disk, 0 to 1. The star field does the same sum. */
const diskShare = (radiusPx) => THREE.MathUtils.smoothstep(radiusPx, SUN_DISK_PX.start, SUN_DISK_PX.end);

const SHADER = {
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 vNormal, vToEye;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vToEye = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 uTint;
    uniform float uBlaze, uNear, uShare;
    varying vec3 vNormal, vToEye;
    void main() {
      #include <logdepthbuf_fragment>
      float facing = max(dot(normalize(vNormal), normalize(vToEye)), 0.0);
      float limb = 1.0 - 0.62 * (1.0 - facing) - 0.1 * (1.0 - facing * facing); // darker toward the edge, as on the Sun
      // From far away it blazes. Up close it is dimmed, as a solar telescope would show it.
      gl_FragColor = vec4(uTint * limb * uBlaze * pow(2.4 / uBlaze, uNear), uShare);
    }`,
};

export function createSuns({ view, atlas }) {
  const { scene } = view.getLayer('space');
  const geometry = new THREE.SphereGeometry(1, 96, 48);
  const suns = atlas.stars.filter(({ galactic }) => galactic).map((body) => {
    const material = new THREE.ShaderMaterial({
      ...SHADER, uniforms: { uTint: { value: new THREE.Vector3(...starColor(body.star.colorIndex)) }, uBlaze: { value: 400 }, uNear: { value: 0 }, uShare: { value: 0 } },
      transparent: true, // only while the point of light turns into a disk
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = body.id;
    mesh.scale.setScalar(body.radiusKm);
    mesh.visible = false;
    scene.add(mesh);
    return { body, mesh, material };
  });

  return {
    hide() { for (const { mesh } of suns) mesh.visible = false; },
    update() {
      for (const { body, mesh, material } of suns) {
        const { distanceKm } = view.project(body.position, body.radiusKm);
        const share = diskShare((body.radiusKm / distanceKm) * view.focalPx());
        mesh.visible = share > 0;
        material.uniforms.uShare.value = share;
        if (!mesh.visible) continue;
        view.place(mesh, body.position);
        const radii = distanceKm / body.radiusKm;
        material.uniforms.uNear.value = THREE.MathUtils.smoothstep(1 / radii, 0.018, 0.075);
        material.uniforms.uBlaze.value = Math.min(400, 1.6 * radii * radii);
      }
    },
  };
}
