// Project the path and its lamps onto the same curve as the waterline.
float shoreX(float depth) {
  float bend = mix(0.535, 0.79, portrait) - mix(0.065, 0.66, portrait) * depth;
  return bend + mix(0.055, 0.034, portrait) * sin(mix(5.4, 6.28, portrait) * depth)
    + mix(0.009, 0.016, portrait) * snoise(vec2(depth * 10.0, 2.0));
}

void waterside(float depth, float pageX, float inlandDots, inout vec4 paint) {
  float near = smoothstep(0.07, 0.45, depth);
  float row = depth * landfall * ascii_samples.y;
  float stone = randAt(vec2(floor(row), floor(inlandDots)));
  float rim = 1.0 - smoothstep(0.35, 1.65, abs(inlandDots + stone - 0.5));
  float path = 1.0 - smoothstep(0.5, 2.4, abs(inlandDots - 2.6));
  vec3 rock = mix(vec3(0.22, 0.25, 0.39), vec3(0.76, 0.69, 0.59), daylight);
  paint = mix(paint, vec4(rock, 0.83), near * path * 0.32);
  paint = mix(paint, vec4(rock * (0.50 + stone * 0.66), 0.90), near * rim);
  cover = max(cover, near * rim * 0.85);

  // Space the lights farther apart toward the viewer. Reflections break
  // into short, moving glints only on the river side of the stones.
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    float anchor = 0.115 + k * (0.064 + 0.009 * k);
    float dy = (depth - anchor) * landfall * ascii_samples.y;
    if (dy < -3.0 || dy > 9.0) continue;
    float lampX = shoreX(anchor);
    float dx = (pageX - lampX) * ascii_samples.x / span.z;
    float glow = pathLight(lampX, randAt(vec2(k, 19.0)));
    float d = length(vec2(dx - 1.0, dy + 0.65));
    float bulb = 1.0 - smoothstep(0.34, 1.0, d);
    float pool = exp(-0.32 * d * d);
    if (inlandDots < 0.0 && dy > 0.0) {
      float ripple = snoise(vec2(row * 0.71, time * 0.64));
      float glint = exp(-0.24 * dy - 0.34 * abs(inlandDots + 1.5 + 0.45 * dy + ripple * 2.0));
      // Fade the glint into the river, including the edge of the foreground canvas.
      float fade = (1.0 - smoothstep(4.0, 9.0, dy))
        * (1.0 - smoothstep(8.0, 14.0, -inlandDots))
        * smoothstep(0.0, 0.035, pageX - span.x);
      float strength = glow * glint * fade * mix(0.32, 1.0, smoothstep(-0.9, 0.7, ripple));
      float opacity = mix(cover, 1.0, strength);
      paint = mix(paint, vec4(lamp * 1.32, 0.98), strength / max(opacity, 0.00001));
      cover = opacity;
    } else {
      paint.rgb += lamp * glow * (1.6 * bulb + 0.40 * pool);
      paint.a = max(paint.a, bulb * glow);
      cover = max(cover, glow * pool);
    }
  }
}
