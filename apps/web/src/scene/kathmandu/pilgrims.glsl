void pilgrims(vec3 rd, float depth, inout vec4 paint) {
  // Pilgrims circle the stupa clockwise, with a second dot above each foot position.
  for (int i = 0; i < 34; i++) {
    float seed = randAt(vec2(float(i), 71.0));
    float angle = float(i) * 0.1848 + seed * 0.13 - time * (0.010 + 0.006 * seed);
    vec3 p = vec3(cos(angle), 0.0, sin(angle)) * (46.0 + 12.0 * fract(seed * 17.0)) + vec3(0.0, 0.8, 0.0) - eye;
    if (cover < 0.6) continue;
    vec2 off = (rd.xy - p.xy / p.z) / cellSize;
    if (abs(off.x) < 0.5 && off.y >= -0.5 && off.y < 1.5 && p.z < depth + 1.0) {
      vec3 robe = seed < 0.4 ? vec3(0.86, 0.24, 0.22) : seed < 0.7 ? vec3(1.0, 0.76, 0.40) : vec3(0.30, 0.38, 0.62);
      cover = 1.0;
      paint = vec4(robe * (0.62 + 0.38 * daylight), 0.98);
    }
  }
}
