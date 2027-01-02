// The black glass of the Dark Moon. It has no light of its own and shows nothing of the sky. What it
// does show is whatever light is brought to it: every lamp stands in it again, upside down, broken by
// the waves in the glass, and lights up the bands in which it once flowed, just below the surface.

import { grown } from './grown.js';

/** @param waves how rough its mirror is @param scale the size of its grain; smaller numbers are larger waves */
export function glassMaterial({ waves = 0.07, scale = 0.011, rim = [0.012, 0.022, 0.026], tint = [0.05, 0.06, 0.075], flat = false } = {}) {
  return grown({
    tint, rim, rough: 0.24, smooth: !flat,
    shape: `
      vec3 glassAt = vWorldAt * ${scale.toFixed(4)};
      vec4 glassBroad = grain(TURN_A * glassAt), glassFine = grain(TURN_B * glassAt * 4.7);
      // Broken like flint: wide shallow bowls with fine ripples in them.
      vec3 glassWave = (glassBroad.rgb - 0.45) * ${waves.toFixed(3)} + (glassFine.rgb - 0.5) * ${(waves * 0.32).toFixed(3)};
      normal = normalize(normal + (viewMatrix * vec4(glassWave, 0.0)).xyz);`,
    light: `{
      vec3 eyeWay2 = normalize(cameraPosition - vWorldAt), eyeWay = normalize(vViewPosition), here = -vViewPosition;
      vec3 back = reflect(-eyeWay, normal);
      // Fine ripples break what it mirrors into flakes of light, as water does. From far off they are too small to see.
      vec3 ripple = (grain(TURN_A * vWorldAt * 0.083).rgb - 0.5) + 0.7 * (grain(TURN_B * vWorldAt * 0.31).rgb - 0.5);
      vec3 broken = normalize(back + (viewMatrix * vec4(ripple, 0.0)).xyz * 0.34 * smoothstep(900.0, 60.0, length(here)));
      float grazing = pow(abs(1.0 - max(0.0, dot(normal, eyeWay))), 5.0);
      float mirror = 0.1 + 0.9 * grazing;
      vec3 around = vec3(0.0), image = vec3(0.0);
      outgoingLight -= 0.92 * reflectedLight.directSpecular + 0.75 * reflectedLight.directDiffuse; // what it mirrors is worked out here instead, broken up
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
          vec3 to = pointLights[i].position - here;
          float along = dot(to, broken), far2 = dot(to, to);
          vec3 c = pointLights[i].color;
          around += c / (far2 * 0.55 + 260.0);
          if (along > 0.0) {
            float off = length(to - broken * along);
            float soft = 1.5 + 0.02 * along;
            image += c * (0.05 * exp(-off * off / (soft * soft)) + 0.006 * exp(-off / (soft * 3.6))) / (1.0 + far2 * 0.00002);
          }
        }
      #endif
      #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 way = directionalLights[i].direction, c = directionalLights[i].color;
          image += c * (2.2 * pow(max(0.0, dot(broken, way)), 420.0) + 0.03 * pow(max(0.0, dot(back, way)), 20.0));
          around += c * 0.2 * max(0.0, dot(normal, way) * 0.7 + 0.3); // a star lights the sheets below the surface too
        }
      #endif
      around *= 2.4 / (1.0 + 1.6 * max(around.r, max(around.g, around.b))); // seen from farther, never glaring
      image /= 1.0 + 1.5 * max(image.r, max(image.g, image.b)); // black glass: a lamp in it is dimmer than the lamp
      outgoingLight += image * mirror;
      // Under the surface it froze while it still flowed: folded sheets, bright along one edge where
      // light falls on them, in the slow colors of a thin film.
      vec3 deepAt = glassAt - eyeWay2 * 0.03;
      float flow = dot(deepAt, vec3(3.4, 8.2, 5.0)) + grain(TURN_B * deepAt * 0.27).r * 8.0 + grain(TURN_A * deepAt * 0.7).r * 2.2;
      float wide = fwidth(flow) + 1e-4, sheet = fract(flow);
      float some = fract(sin(floor(flow) * 12.9898) * 43758.5453); // some sheets shine, most hardly do
      float fold = smoothstep(0.0, wide * 1.5, sheet) * (exp(-sheet * 26.0) + 0.3 * exp(-sheet * 5.0)) * smoothstep(0.8, 0.2, wide);
      vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (flow * 0.09 + 0.8 * max(0.0, dot(normal, eyeWay)) + vec3(0.0, 0.3, 0.58)));
      outgoingLight += around * fold * (0.08 + 0.92 * some * some) * mix(vec3(1.0, 0.8, 0.55), sheen * vec3(0.7, 1.0, 1.35), 0.6) * 1.9;
    }`,
  });
}
