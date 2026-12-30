// The Himalayas. Kathmandu has them on its horizon, and on a tall page they stand
// behind Boston's skyline.

// Forested slopes seen through the valley's haze.
vec3 hillside(vec3 air, float veil) {
  return mix(mix(vec3(0.12, 0.16, 0.31), vec3(0.08, 0.39, 0.44), daylight), air, veil * (1.0 - 0.35 * daylight));
}

// Himalayan heightfield, far enough away for its own scale.
float massif(vec2 p) {
  float h = 0.19;
  h += 0.20 * exp(-9.0 * abs(p.x - 0.22));
  h += 0.13 * exp(-10.0 * abs(p.x + 0.26));
  h += 0.11 * exp(-9.0 * abs(p.x - 0.66));
  h += 0.10 * exp(-8.0 * abs(p.x + 0.85));
  h *= max(0.0, 1.0 - 1.9 * abs(p.y - 1.5));
  float folds = 0.0;
  float amp = 0.5;
  vec2 q = p * vec2(3.4, 2.6) + vec2(2.7, 0.4);
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(snoise(q));
    folds += amp * n * n;
    q = mat2(0.86, 0.51, -0.51, 0.86) * q * 2.1 + 3.1;
    amp *= 0.48;
  }
  return h * (0.70 + 0.62 * folds);
}

float slopeLight(vec3 normal, vec3 direction) {
  const vec3 rake = vec3(1.7, 0.5, 0.7);
  return smoothstep(0.15, 0.62, dot(normal, normalize(direction * rake)));
}

float ridgeLight(vec3 normal, vec2 body) {
  // The same ridge is visible on both sides of the sky's wrap. Blend the
  // two exposures, so the light never sweeps back over the peak at noon.
  const float edge = 0.12;
  float phase = fract(body.x + 0.5) - 0.5;
  float direct = slopeLight(normal, rayFrom(body, 0.5, 0.65));
  if (abs(phase) >= edge) return direct;
  float setting = slopeLight(normal, rayFrom(vec2(1.0 - edge, body.y), 0.5, 0.65));
  float rising = slopeLight(normal, rayFrom(vec2(edge, body.y), 0.5, 0.65));
  float wrapped = mix(setting, rising, smoothstep(-edge, edge, phase));
  return mix(wrapped, direct, portrait * smoothstep(0.0, edge, abs(phase)));
}

// rise is measured above the horizon and across from the middle of the range.
vec4 peaks(float rise, float across, float relief, vec4 paint, vec3 air) {
  // Trace in the original terrain, then shade at the displayed elevation.
  float terrainRise = rise / relief;
  if (terrainRise > 0.4) return paint;
  float z = 0.9;
  float dz = 0.022;
  bool found = false;
  for (int i = 0; i < 44; i++) {
    if (massif(vec2(across * z, z)) > terrainRise * z) { found = true; break; }
    z += dz;
  }
  if (!found) return paint;
  for (int i = 0; i < 4; i++) {
    dz *= 0.5;
    z += massif(vec2(across * z, z)) > terrainRise * z ? -dz : dz;
  }
  vec2 p = vec2(across * z, z);
  float h = massif(p);
  const float e = 0.012;
  vec3 n = normalize(vec3(h - massif(p + vec2(e, 0.0)), e * 0.85 / relief, h - massif(p + vec2(0.0, e))));
  float sun = ridgeLight(n, bodies.xy);
  float moon = ridgeLight(n, bodies.zw);
  float lit = mix(moon, sun, daylight);
  float snow = smoothstep(0.115, 0.165, h * relief + 0.05 * (n.y - 0.5));
  snow *= smoothstep(0.58, 1.0, relief);
  vec3 day = mix(mix(vec3(0.20, 0.32, 0.52), vec3(0.50, 0.58, 0.70), lit),
    mix(vec3(0.39, 0.48, 0.95), vec3(1.0, 0.99, 0.93), lit), snow);
  vec3 dusk = mix(mix(vec3(0.25, 0.22, 0.42), vec3(0.62, 0.38, 0.45), lit),
    mix(vec3(0.50, 0.32, 0.79), vec3(1.0, 0.72, 0.55), lit), snow);
  vec3 night = mix(mix(vec3(0.13, 0.16, 0.32), vec3(0.23, 0.28, 0.48), lit),
    mix(vec3(0.26, 0.33, 0.60), vec3(0.66, 0.74, 0.95), lit), snow);
  vec3 c = mix(mix(night, day, daylight), dusk, 0.65 * twilight);
  float base = 1.0 - smoothstep(0.04, 0.18, rise);
  float haze = 0.70 * exp(-15.0 * rise) + 0.04;
  c = mix(c, air, haze * (1.0 - 0.35 * daylight * base));
  return vec4(c, 0.62 + 0.34 * snow * lit);
}
