const vec3 cloth[5] = vec3[5](vec3(0.30, 0.52, 0.98), vec3(1.0, 0.97, 0.90),
  vec3(1.0, 0.30, 0.28), vec3(0.26, 0.76, 0.48), vec3(1.0, 0.78, 0.22));

// Height under a sagging line of flags, progress along it and distance to it.
vec3 cord(vec3 rd, vec2 way, float reach, float sag) {
  vec2 side = vec2(way.y, -way.x);
  float t = -dot(eye.xz, side) / dot(rd.xz, side);
  vec3 p = eye + rd * t;
  float s = dot(p.xz, way) / reach;
  return vec3(mix(57.0, 0.5, s) - sag * s * (1.0 - s) - p.y, s, t);
}

void prayerFlags(vec3 rd, float depth, inout vec4 paint) {
  // Stake both sides in the plaza. The westernmost line stops inside the bank.
  const float lengths[6] = float[6](51.0, 49.0, 52.0, 50.0, 48.0, 51.0);
  const float bearings[6] = float[6](0.72, 1.42, 2.45, -0.72, -1.42, -2.45);
  for (int i = 0; i < 6; i++) {
    vec2 way = vec2(sin(bearings[i]), -cos(bearings[i]));
    float reach = lengths[i];
    float sag = 0.25 * reach + 0.6 * sin(time * 0.9 + float(i) * 2.1);
    vec3 line = cord(rd, way, reach, sag);
    if (line.y < 0.03 || line.y > 1.0 || line.z < 0.0 || line.z > depth + 0.5) continue;
    vec2 slope = vec2(cord(rd + vec3(cellSize.x, 0.0, 0.0), way, reach, sag).x, cord(rd + vec3(0.0, cellSize.y, 0.0), way, reach, sag).x) - line.x;
    float gap = line.x / length(slope);
    if (abs(gap) > 0.62 + 0.12 * sin(line.y * 60.0 - time * 3.0)) continue;
    cover = 1.0;
    paint = vec4(cloth[int(mod(floor(line.y * 36.0), 5.0))] * mix(0.74, 1.0, daylight), 0.98);
  }
}
