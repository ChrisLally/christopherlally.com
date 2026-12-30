// The riverbank sweeps up from the bottom left and runs away
// beside the bridge. Returns how far a point stands from the water, in metres.
float inland(vec2 p) {
  float z = p.y + 112.0;
  return p.x + 56.0 - 0.07 * z + 8.0 * snoise(vec2(z / 95.0, 4.0)) * smoothstep(100.0, 220.0, z);
}

// A ring of townhouses around the plaza, open on the viewer's side.
const int houses = 30;
void ring(vec3 ro, vec3 rd, inout Hit hit) {
  for (int i = 0; i < houses; i++) {
    float seed = randAt(vec2(float(i), 7.0));
    float angle = (float(i) + 0.5) * 6.2831853 / float(houses);
    vec3 o = spin(ro, angle);
    vec3 v = spin(rd, angle);
    if (cos(angle) > -0.4) continue;
    if (inland(vec2(-sin(angle), -cos(angle)) * 73.0) < 20.0) continue;
    float tall = mix(11.0, 17.5, seed);
    if (box(o, v, vec3(-6.95, 0.0, -81.0 + 5.0 * fract(seed * 7.0)), vec3(6.95, tall, -66.0), hit)) {
      hit.kind = HOUSE;
      hit.seed = seed;
      hit.local = o + v * hit.t - vec3(0.0, tall, -73.5);
      hit.normal = spin(hit.normal, -angle);
    }
  }
}

// Walk the city grid from block to block until a roof or wall is reached.
void town(vec3 ro, vec3 rd, inout Hit hit) {
  const float block = 24.0;
  const float ceiling = 25.0;
  if (rd.y > -0.004) return;
  ro = spin(ro, 0.42);
  rd = spin(rd, 0.42);
  float start = max(0.0, (ceiling - ro.y) / rd.y);
  vec2 at = (ro.xz + rd.xz * start) / block;
  vec2 cell = floor(at);
  vec2 way = sign(rd.xz);
  vec2 stride = block / abs(rd.xz);
  vec2 next = start + (cell + max(way, 0.0) - at) * block / rd.xz;
  for (int i = 0; i < 40; i++) {
    float seed = randAt(cell + 40.0);
    float grove = snoise(cell * 0.13 + 4.0);
    vec2 low = cell * block + 1.1;
    vec2 high = low + block - 2.2 - 3.5 * fract(seed * 13.0);
    vec2 middle = spin(vec3((cell + 0.5) * block, 0.0).xzy, -0.42).xz;
    // The shared bank mask clips the town to the actual shoreline.
    if (length(middle) > 96.0) {
      bool tree = grove > 0.42;
      float tall = tree ? 6.0 + 4.0 * seed : 8.0 + 9.0 * seed + 7.0 * step(0.93, seed);
      if (box(ro, rd, vec3(low.x, 0.0, low.y), vec3(high.x, tall, high.y), hit)) {
        hit.kind = tree ? TREE : TOWN;
        hit.seed = seed;
        hit.local = ro + rd * hit.t - vec3(0.0, tall, 0.0);
        hit.normal = spin(hit.normal, -0.42);
        return;
      }
    }
    float leave = min(next.x, next.y);
    if (leave > hit.t) return;
    vec2 pick = next.x < next.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    cell += pick * way;
    next += pick * stride;
  }
}
