#version 300 es
precision highp float;

uniform vec2 resolution;
uniform float horizon;
out vec4 color;

// ATMOSPHERE

float lunarSurface(vec2 p) {
  vec2 q = p + 0.11 * sin(p.yx * 6.0 + sin(p * 9.0));
  float folds = sin(dot(q, vec2(4.2, 2.1))) + 0.55 * cos(7.0*q.y - 2.0*q.x)
              + 0.25 * sin(dot(q, vec2(12.0, -9.0)));
  float seas = smoothstep(-0.35, 1.35, folds);
  // Keep the craters softer than the broad variations in the lunar seas.
  float craters = 1.0 - smoothstep(0.04, 0.14, length(p - vec2(-0.32, -0.42)));
  craters += 1.0 - smoothstep(0.02, 0.10, length(p - vec2(0.43, 0.31)));
  return 1.0 - 0.085 * seas - 0.025 * craters;
}

void main() {
  vec2 page = gl_FragCoord.xy / resolution;
  float pixel = 1.0 / resolution.y;
  float place = placeAt(page);
  float above = (page.y - horizon) / (1.0 - horizon);
  float day = dayAt(page);

  // The halftone dots supply most of the light. This is the air between them.
  vec3 air = atmosphere(page, above);
  vec3 c = air * mix(vec3(0.27, 0.29, 0.34), vec3(0.46, 0.57, 0.68), day);
  vec3 ground = mix(mix(vec3(0.031, 0.055, 0.125), vec3(0.067, 0.067, 0.153), place),
    mix(vec3(0.025, 0.16, 0.30), vec3(0.13, 0.10, 0.25), place), day * 0.68);
  // Keep the gaps under the skyline cool. Ease back into the sunlit air
  // above the foothills without drawing a line across the horizon.
  float height = page.y - horizon;
  float skyBlend = smoothstep(-0.30, 0.04, height);
  float terrain = 1.0 - smoothstep(0.035, 0.19, height);
  c = mix(ground, c, skyBlend * (1.0 - 0.68 * day * terrain));

  vec2 toSun = toDisc(page, bodies.xy);
  float r = length(toSun);
  float low = 1.0 - smoothstep(0.79, 0.89, bodies.y);
  vec3 core = mix(vec3(1.0, 0.97, 0.81), vec3(1.0, 0.81, 0.55), low);
  vec3 limb = mix(vec3(1.0, 0.79, 0.39), vec3(1.0, 0.46, 0.22), low);
  float edge = max(pixel, 0.055 * discRadius);
  float outside = max(0.0, r - discRadius);
  float sunGlow = smoothstep(0.0, 0.025, min(bodies.x, 1.0 - bodies.x));
  // Let the low sun warm the gaps between sky dots, keeping the terrain cool.
  c.r += 0.13 * low * smoothstep(0.0, 0.32, day) * air.r * smoothstep(0.0, 0.24, above);
  c += limb * sunGlow * 0.28 * exp(-outside * 65.0);
  vec3 sun = mix(core, limb, pow(min(r / discRadius, 1.0), 2.4));
  c = mix(c, sun, 1.0 - smoothstep(discRadius - edge, discRadius + edge, r));

  vec2 toMoon = toDisc(page, bodies.zw);
  float m = length(toMoon);
  float moonGlow = smoothstep(0.0, 0.025, min(bodies.z, 1.0 - bodies.z));
  float halo = exp(-max(0.0, m - discRadius) * 24.0);
  c += vec3(0.10, 0.15, 0.24) * halo * moonGlow * (0.18 + 0.82 * moonBrightness()) * (1.0 - day);

  if (m < discRadius + pixel) {
    vec2 p = toMoon / discRadius;
    float z = sqrt(max(0.0, 1.0 - dot(p,p)));
    // Follow the visible arc, independent of where the sun wraps. A small
    // axial tilt puts the lowest point of the bright limb just past mid-sky.
    float progress = clamp(page.x - toMoon.x / pageAspect, 0.0, 1.0);
    float turn = mix(progress, smoothstep(0.0, 1.0, progress), 0.2);
    float angle = 0.15 - 3.14159265 * turn;
    float x = dot(p, vec2(cos(angle), sin(angle)));
    float incidence = dot(vec2(x, z), lunarLight);
    float penumbra = max(0.075, 1.35 * pixel / discRadius);
    float lit = smoothstep(-penumbra, penumbra, incidence);
    float surface = lunarSurface(p);
    float light = 0.85 + 0.09 * z + 0.06 * smoothstep(0.0, 0.5, incidence);
    vec3 ivory = vec3(1.0, 0.99, 0.96) * light * surface;
    vec3 earthshine = mix(c, vec3(0.16, 0.21, 0.34), 0.74)
                    * (0.78 + 0.22 * z) * (1.0 + 1.15 * (surface - 1.0));
    float disc = 1.0 - smoothstep(discRadius - pixel, discRadius + pixel, m);
    c = mix(c, mix(earthshine, ivory, lit), disc);
  }

  // Fine noise keeps the long gradients from banding.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(c + (grain - 0.5) / 255.0, 1.0);
}
