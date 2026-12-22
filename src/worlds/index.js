// Phase 1 stand-in: plain spheres at true scale. Owned by the worlds thread.

import * as THREE from 'three';
import { getQuality } from '../engine/quality.js';

export function createWorlds({ view, system, settings, events }) {
  const { scene } = view.getLayer('space');
  const makeSphere = () => {
    const segments = getQuality(settings).sphereSegments;
    return new THREE.SphereGeometry(1, segments, segments / 2);
  };
  let geometry = makeSphere();

  const meshes = system.bodies.map((body) => {
    const material = body.id === 'sun'
      ? new THREE.MeshBasicMaterial({ color: new THREE.Color(body.color).multiplyScalar(6) })
      : new THREE.MeshLambertMaterial({ color: body.color });
    const mesh = new THREE.Mesh(geometry, material);
    // Body axes: X toward longitude 0, Y north. See core/orientation.js.
    mesh.scale.set(body.radiiKm[0], body.radiiKm[2], body.radiiKm[1]);
    mesh.name = body.id;
    scene.add(mesh);
    return { body, mesh };
  });

  events.on('settings:changed', ({ key }) => {
    if (key !== 'quality') return;
    geometry.dispose();
    geometry = makeSphere();
    for (const { mesh } of meshes) mesh.geometry = geometry;
  });

  return {
    update(frame) {
      for (const { body, mesh } of meshes) {
        view.place(mesh, body.position);
        mesh.quaternion.copy(system.orientationAt(body, frame.time));
        // Smaller than a pixel, a sphere would only flicker.
        mesh.visible = view.project(body.position, body.radiusKm).radiusPx > 0.4;
      }
    },
    /** How true the visible appearance is. @returns {{label: string, note: string}} */
    accuracyOf: () => ({
      label: 'modeled',
      note: 'Size, place and tilt are measured. The surface is a plain color for now.',
    }),
  };
}
