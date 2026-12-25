// Ship materials. Space has one light, the Sun, so everything else that lights
// the ship lives here: soft starlight reflections, light bounced from a nearby
// planet, and darkness when a planet blocks the Sun. None of it touches planets.

import * as THREE from 'three';

/** A dim sky for reflections: a pale band across blue-black. Never drawn directly. */
function createReflections(renderer) {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float band = exp(-pow(dot(d, normalize(vec3(0.35, 0.75, 0.55))) * 3.2, 2.0));
        float core = pow(max(dot(d, normalize(vec3(0.8, -0.55, 0.24))), 0.0), 6.0);
        vec3 c = mix(vec3(0.035, 0.05, 0.085), vec3(0.09, 0.1, 0.14), d.z * 0.5 + 0.5);
        gl_FragColor = vec4(c + band * vec3(0.34, 0.33, 0.38) + core * vec3(0.9, 0.7, 0.5), 1.0);
      }`,
  }));
  scene.add(sky);
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.02);
  generator.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return texture;
}

/** Hull plating: panel seams, small tone changes and scuffs, drawn once. */
function createPlating(size = 1024) {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const make = () => Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d');
  const color = make();
  const rough = make();
  color.fillStyle = '#ffffff';
  color.fillRect(0, 0, size, size);
  rough.fillStyle = 'rgb(0, 150, 0)';
  rough.fillRect(0, 0, size, size);

  const rows = 8;
  const height = size / rows;
  for (let row = 0; row < rows; row++) {
    let x = 0;
    while (x < size) {
      let width = height * (0.6 + random() * 1.7);
      if (size - x - width < height * 0.5) width = size - x;
      const y = row * height;
      const tone = 226 + Math.floor(random() * 29);
      color.fillStyle = `rgb(${tone}, ${tone}, ${tone + 1})`;
      color.fillRect(x, y, width, height);
      rough.fillStyle = `rgb(0, ${110 + Math.floor(random() * 90)}, 0)`;
      rough.fillRect(x, y, width, height);
      color.strokeStyle = 'rgba(28, 32, 40, 0.75)';
      color.lineWidth = 2;
      color.strokeRect(x, y, width, height);
      color.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      color.lineWidth = 1;
      color.strokeRect(x + 2.5, y + 2.5, width - 5, height - 5);
      if (random() < 0.3) { // access hatch
        const inset = height * 0.22;
        color.strokeStyle = 'rgba(40, 44, 52, 0.55)';
        color.strokeRect(x + inset, y + inset, Math.max(4, width - 2 * inset), height - 2 * inset);
      }
      color.fillStyle = 'rgba(40, 44, 52, 0.6)';
      for (let rivet = x + 9; rivet < x + width - 6; rivet += 18) {
        color.fillRect(rivet, y + 7, 2, 2);
        color.fillRect(rivet, y + height - 9, 2, 2);
      }
      x += width;
    }
  }
  const texture = (context, space) => {
    const result = new THREE.CanvasTexture(context.canvas);
    result.wrapS = THREE.RepeatWrapping;
    result.wrapT = THREE.RepeatWrapping;
    result.colorSpace = space;
    result.anisotropy = 8;
    return result;
  };
  return { map: texture(color, THREE.SRGBColorSpace), roughnessMap: texture(rough, THREE.NoColorSpace) };
}

export function createShipMaterials(renderer) {
  /** Shared by every ship material and updated once per frame. */
  const light = {
    sunlit: { value: 1 },
    bounceDirection: { value: new THREE.Vector3(0, 0, 1) }, // toward the planet, world axes
    bounceColor: { value: new THREE.Color(0, 0, 0) },
    around: { value: new THREE.Color(0, 0, 0) }, // from every side, where no star is near
  };
  const envMap = createReflections(renderer);
  const plating = createPlating();

  function addShipLight(shader) {
    Object.assign(shader.uniforms, {
      uSunlit: light.sunlit, uBounceDirection: light.bounceDirection, uBounceColor: light.bounceColor, uAround: light.around,
    });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uSunlit;
        uniform vec3 uBounceDirection;
        uniform vec3 uBounceColor;
        uniform vec3 uAround;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= uSunlit;
        reflectedLight.directSpecular *= uSunlit;
        float toPlanet = dot(normal, normalize((viewMatrix * vec4(uBounceDirection, 0.0)).xyz)) * 0.5 + 0.5;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (uBounceColor * toPlanet * toPlanet + uAround * (0.65 + 0.35 * normal.y));`);
  }
  const standard = (options) => {
    const material = new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.55, ...options });
    material.onBeforeCompile = addShipLight;
    return material;
  };

  return {
    light,
    hull: standard({ color: 0xdedbd4, metalness: 0.15, roughness: 0.75, ...plating }),
    tiles: standard({ color: 0x23272e, metalness: 0.1, roughness: 0.95, ...plating }),
    trim: standard({ color: 0xc8752f, metalness: 0.75, roughness: 0.34 }),
    metal: standard({ color: 0x737a85, metalness: 0.9, roughness: 0.36, side: THREE.DoubleSide }),
    glass: standard({ color: 0x05080d, metalness: 0.1, roughness: 0.06, envMapIntensity: 1.4 }),
    cabin: standard({ color: 0x171a20, metalness: 0.2, roughness: 0.62, envMapIntensity: 0.3 }),
    cabinTrim: standard({ color: 0x3a4049, metalness: 0.6, roughness: 0.42, envMapIntensity: 0.4 }),
    glow: (color, strength) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) }),
  };
}
