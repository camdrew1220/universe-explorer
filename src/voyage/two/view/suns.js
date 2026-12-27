// Living stars, and the black hole. A star is a ball of fire with a crown around it; at first, while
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

/**
 * The black hole: every pixel follows its light back along the bent way it came. It ends in the dark,
 * crosses the ring of shining dust, perhaps twice, or passes by. @param edge how large the dark looks
 */
export function createHole({ edge }) {
  const R = edge / 2.6; // where nothing comes back from; light bent around it makes it look so much larger
  const WIDE = 11;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uAxis: { value: new THREE.Vector3(0.24, 0.93, 0.28).normalize() }, uPower: { value: 1 }, uTurn: { value: 0 } },
    vertexShader: `varying vec3 vWorld, vCenter;
      void main() {
        vec4 center = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 seen = viewMatrix * center;
        float share = min(0.9, ${(WIDE * R).toFixed(1)} / max(1.0, length(seen.xyz)));
        seen.xy += position.xy * ${(WIDE * R).toFixed(1)} / sqrt(1.0 - share * share);
        vCenter = center.xyz;
        vWorld = (inverse(viewMatrix) * seen).xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `${GRAIN}
      varying vec3 vWorld, vCenter; uniform float uTime, uPower, uTurn; uniform vec3 uAxis;
      void main() {
        const float R = ${R.toFixed(3)}, OUT = 12.0;
        vec3 p = (cameraPosition - vCenter) / R, v = normalize(vWorld - cameraPosition);
        // Jump to where bending begins.
        float b = dot(p, v), c = dot(p, p) - OUT * OUT, h = b * b - c;
        if (h < 0.0) discard;
        p += v * max(0.0, -b - sqrt(h));
        vec3 turning = cross(p, v); float h2 = dot(turning, turning);
        vec3 a1 = normalize(cross(uAxis, vec3(0.3, 0.1, 1.0))), a2 = cross(uAxis, a1);
        vec3 light = vec3(0.0); float left = 1.0, dark = 0.0, side = dot(p, uAxis);
        float near = 100.0;
        for (int i = 0; i < 84; i++) {
          float r = length(p); near = min(near, r);
          if (r < 1.02) { dark = 1.0; break; }
          if (r > OUT + 0.5 && dot(p, v) > 0.0) break;
          float s = clamp(0.16 * (r - 0.75), 0.05, 1.2);
          vec3 q = p + v * s;
          v = normalize(v - 1.5 * h2 * q / pow(max(1.0, length(q)), 5.0) * s);
          float now = dot(q, uAxis);
          if (now * side < 0.0) { // through the ring
            vec3 at = mix(p, q, side / (side - now));
            float d = length(at);
            float in_ = smoothstep(2.5, 3.1, d) * smoothstep(8.4, 4.0, d);
            if (in_ > 0.0) {
              float spin = atan(dot(at, a2), dot(at, a1)) - uTurn * 9.0 / pow(d, 1.5);
              vec4 n = grain(vec3(cos(spin) * d * 0.11, sin(spin) * d * 0.11, d * 0.23));
              vec4 f = grain(vec3(cos(spin) * d * 0.05, sin(spin) * d * 0.05, d * 1.3));
              float bright = in_ * (0.3 + 1.1 * n.r * n.b + 0.8 * f.r * f.r) * (1.0 + 5.0 * exp(-(d - 2.9) * 1.6));
              vec3 flow = normalize(cross(uAxis, at));
              bright *= pow(1.0 / (1.0 + 0.42 * dot(flow, v)), 3.0); // brighter where it comes toward me
              vec3 tint = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.86, 0.7), smoothstep(6.0, 2.9, d));
              light += tint * bright * left * 0.85; left *= 1.0 - 0.55 * in_;
            }
          }
          side = now; p = q;
        }
        // The thin ring of light that went around it.
        light += vec3(1.0, 0.8, 0.6) * 0.5 * exp(-pow((near - 1.5) / 0.12, 2.0)) * (1.0 - dark);
        gl_FragColor = vec4(light * uPower, dark * left);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -3; // over the stars, behind all else that shines
  return { mesh, uniforms: mesh.material.uniforms };
}
