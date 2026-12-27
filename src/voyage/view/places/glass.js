// The black glass of the Dark Moon. It has no light of its own and shows nothing of the sky. What it
// does show is whatever light is brought to it: every lamp stands in it again, upside down, broken by
// the waves in the glass, and lights up old threads and thin colors just below the surface.

import { grown } from './grown.js';

/** @param waves how rough its mirror is @param scale the size of its grain; smaller numbers are larger waves */
export function glassMaterial({ waves = 0.07, scale = 0.011, rim = [0.012, 0.022, 0.026], tint = [0.05, 0.06, 0.075], flat = false } = {}) {
  return grown({
    tint, rim, rough: 0.42, smooth: !flat,
    shape: `
      vec3 glassAt = vWorldAt * ${scale.toFixed(4)};
      vec4 glassBroad = grain(TURN_A * glassAt), glassFine = grain(TURN_B * glassAt * 4.7);
      // Broken like flint: wide shallow bowls with fine ripples in them.
      vec3 glassWave = (glassBroad.rgb - 0.45) * ${waves.toFixed(3)} + (glassFine.rgb - 0.5) * ${(waves * 0.32).toFixed(3)};
      normal = normalize(normal + (viewMatrix * vec4(glassWave, 0.0)).xyz);`,
    light: `{
      vec3 eyeWay = normalize(vViewPosition), here = -vViewPosition;
      vec3 back = reflect(-eyeWay, normal);
      float grazing = pow(1.0 - max(0.0, dot(normal, eyeWay)), 5.0);
      float mirror = 0.1 + 0.9 * grazing;
      vec3 around = vec3(0.0), image = vec3(0.0);
      #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
          vec3 to = pointLights[i].position - here;
          float along = dot(to, back), far2 = dot(to, to);
          vec3 c = pointLights[i].color;
          around += c / (far2 * 0.55 + 260.0);
          if (along > 0.0) {
            float off = length(to - back * along);
            float soft = 1.3 + 0.016 * along;
            image += c * (0.02 * exp(-off * off / (soft * soft)) + 0.0032 * exp(-off / (soft * 3.2))) / (1.0 + far2 * 0.00002);
          }
        }
      #endif
      #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) image += directionalLights[i].color * (3.0 * pow(max(0.0, dot(back, directionalLights[i].direction)), 900.0) + 0.05 * pow(max(0.0, dot(back, directionalLights[i].direction)), 24.0));
      #endif
      outgoingLight += image * mirror;
      // Under the surface: gold threads, and the colors of a thin film where the light falls flat.
      float threadA = grain(TURN_B * (glassAt - normalize(cameraPosition - vWorldAt) * 0.05) * 1.9).a;
      float threadB = grain(TURN_A * (glassAt - normalize(cameraPosition - vWorldAt) * 0.11) * 3.4).a;
      float threads = pow(smoothstep(0.9, 1.0, threadA), 2.0) + 0.6 * pow(smoothstep(0.9, 1.0, threadB), 2.0);
      outgoingLight += around * threads * 0.34;
      float film = glassBroad.b * 2.6 + glassFine.b * 0.5 + 1.3 * max(0.0, dot(normal, eyeWay));
      vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (film + vec3(0.0, 0.33, 0.62)));
      outgoingLight += around * sheen * sheen * vec3(0.35, 0.75, 0.9) * (0.035 + 0.1 * smoothstep(0.45, 0.7, glassBroad.r));
    }`,
  });
}
