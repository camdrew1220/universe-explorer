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
        // Slow rivers of fire, cells that boil in them, and dark lanes between, where it has cooled.
        vec3 whirl = grain(d * 0.42 + slow).rgb - 0.5;
        vec3 e = d + whirl * 0.5;
        vec4 mid = grain(TURN_A * e * 1.1 - slow);
        vec4 fine = grain(TURN_B * (e + (mid.rgb - 0.5) * 0.12) * 4.6 + slow * 2.0);
        vec4 cells = grain(TURN_A * (d + (fine.rgb - 0.5) * 0.05) * 9.5 - slow * 4.0);
        float river = smoothstep(0.3, 0.72, mid.r * 0.5 + mid.b * 0.5);
        float fire = river * 0.62 + 0.26 * smoothstep(0.3, 0.75, fine.r) + 0.42 * smoothstep(0.35, 0.8, cells.g) - 0.2;
        float lane = smoothstep(0.42, 0.16, mid.b * 0.6 + fine.b * 0.4);
        float flare = pow(smoothstep(0.72, 1.0, fine.a), 2.0) * river;
        vec3 deep = uColor * uColor * uColor, body = uColor * uColor * 0.8 + uColor * 0.2, high = mix(uColor, vec3(1.0, 0.95, 0.9), 0.6);
        vec3 c = mix(mix(deep * 0.8 + 0.02, body, smoothstep(-0.12, 0.3, fire)), high * 1.7, smoothstep(0.3, 1.0, fire));
        c *= 1.0 - 0.62 * lane;
        c += high * 2.2 * flare;
        c *= 0.35 + 0.65 * pow(facing, 0.55);
        c += high * 0.12 * facing * facing; // one looks deepest in the middle, where it blinds
        c += (uColor * 0.8 + 0.2) * 1.5 * pow(abs(1.0 - facing), 3.5);
        gl_FragColor = vec4(c * 2.0 * uLife, 1.0);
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
        float k = exp(-off * 2.4) * (0.6 + 1.2 * rays) + exp(-off * 0.75) * (0.02 + 0.42 * rays * rays) + 0.012;
        // Loops of fire stand on its edge.
        float a = atan(way.y, way.x) / 6.28318 * 11.0, own = fract(sin(floor(a) * 41.3) * 713.7), high_ = 0.05 + 0.26 * own * own;
        vec2 loop = vec2((fract(a) - 0.5) * 0.571 * (0.85 + 0.15 * own), off - 0.01);
        float bow = length(loop / vec2(0.05 + 0.15 * own, high_));
        float torn = smoothstep(0.25, 0.7, grain(vec3(way * 2.6, off * 3.0 - uTime * 0.02)).r);
        k += (exp(-pow(abs((bow - 0.9) / 0.13), 2.0)) * 1.5 + 0.25 * smoothstep(1.0, 0.4, bow)) * torn * step(1.0, r) * smoothstep(0.35, 0.6, own) * uBall;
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
