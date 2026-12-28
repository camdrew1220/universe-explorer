// Living stars. A star is a ball of fire with a crown around it; at first, while
// a ship is only beginning to become one, it is no more than a breath of light around it.

import * as THREE from 'three';
import { glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { smooth } from '../../rules/math.js';

const CROWN = 6; // how far its light is drawn, in radii
let ball = null;

/** @param rgb its color, the one of the ship it was @returns `{ group, set(share) }`, share from 0, not yet a star, to 1 */
export function createSun({ rgb, radius }) {
  ball ??= new THREE.SphereGeometry(1, 72, 48);
  const own = lightOf(rgb);
  const uniforms = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uColor: { value: new THREE.Color(...own) }, uLife: { value: 1 }, uRadius: { value: radius }, uBall: { value: 1 } };
  const surface = new THREE.Mesh(ball, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt, vN, vV; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `${GRAIN}
      varying vec3 vAt, vN, vV; uniform vec3 uColor; uniform float uTime, uLife;
      void main() {
        vec3 d = normalize(vAt);
        float facing = max(0.0, dot(normalize(vN), normalize(vV))), slow = uTime * 0.006;
        vec3 whirl = grain(d * 0.45 + slow).rgb - 0.5;
        vec4 mid = grain(TURN_A * (d + whirl * 0.5) * 1.3 - slow);
        vec4 fine = grain(TURN_B * (d + (mid.rgb - 0.5) * 0.12) * 4.6 + slow * 2.0);
        float fire = smoothstep(0.25, 0.8, mid.r * 0.55 + fine.r * 0.45) + 0.6 * pow(smoothstep(0.7, 1.0, fine.a), 2.0);
        vec3 c = mix(uColor * uColor * 0.9 + uColor * 0.3, mix(uColor, vec3(1.0, 0.95, 0.9), 0.55), 0.25 + 0.6 * fire);
        c *= (0.75 + 1.5 * fire) * (0.45 + 0.55 * pow(facing, 0.6)) + 1.6 * pow(1.0 - facing, 3.0);
        gl_FragColor = vec4(c * 1.7 * uLife, 1.0);
      }`,
  }));
  const crown = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `varying vec2 vAt; varying vec3 vSeen, vStar; uniform float uRadius;
      void main() {
        vAt = position.xy * ${CROWN.toFixed(1)};
        vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float share = min(0.9, uRadius / max(1.0, length(center.xyz))); // from near by one sees less than half of a ball
        vec4 at = center + vec4(vAt * uRadius / sqrt(1.0 - share * share), 0.0, 0.0);
        vSeen = at.xyz; vStar = center.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying vec3 vSeen, vStar; uniform vec3 uColor; uniform float uTime, uLife, uBall;
      void main() {
        float r = length(vAt); if (r > ${CROWN.toFixed(1)}) discard;
        vec2 way = vAt / max(r, 1e-4);
        float streams = grain(vec3(way * 0.5, uTime * 0.007)).b * 0.6 + grain(vec3(way * 1.7, 0.4 - uTime * 0.012 + r * 0.04)).r * 0.4;
        float rays = pow(smoothstep(0.34, 0.72, streams), 2.0);
        float off = max(0.0, r - 1.0);
        float k = exp(-off * 1.9) * (0.4 + 1.1 * rays) + exp(-off * 0.6) * (0.05 + 0.4 * rays) + 0.03;
        k *= mix(0.6 + 0.4 * r * r, smoothstep(0.75, 1.0, r), uBall); // over the ball itself there is none
        k *= smoothstep(${CROWN.toFixed(1)}, 2.0, r);
        k *= 0.12 + 0.88 * smoothstep(0.3, 0.9, dot(normalize(vSeen), normalize(vStar))); // no fog of light for whoever looks away from it
        gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.35 * exp(-off * 2.0)) * k * (0.35 + 0.65 * uLife) * 1.05 * smoothstep(0.0, 0.12, uLife), 1.0);
      }`,
  }));
  crown.frustumCulled = false;
  crown.renderOrder = 2;
  const far = glowSprite(own, radius * 3); // from very far off it is still a star
  far.renderOrder = 2;
  const group = new THREE.Group();
  group.add(surface, crown, far);
  const middle = new THREE.Vector3();
  return {
    group, radius, rgb: own,
    get share() { return uniforms.uLife.value; },
    set(share, camera = null) {
      group.visible = share > 0.005;
      const solid = smooth(0.4, 1, share);
      uniforms.uLife.value = share;
      uniforms.uBall.value = smooth(0.42, 0.7, share);
      uniforms.uRadius.value = radius * (0.34 + 0.66 * solid);
      surface.visible = solid > 0.02;
      surface.scale.setScalar(Math.max(0.01, uniforms.uRadius.value * smooth(0.42, 0.62, share)));
      const away = camera ? camera.position.distanceTo(group.getWorldPosition(middle)) : 0;
      far.visible = away > radius * 9;
      far.material.uniforms.uSize.value = Math.max(radius * 3, away * 0.05);
      far.material.uniforms.uPower.value = 0.8 * share * smooth(radius * 9, radius * 16, away);
    },
  };
}
