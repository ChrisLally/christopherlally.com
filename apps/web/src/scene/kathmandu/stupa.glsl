bool drum(vec3 ro, vec3 rd, float radius, float low, float high, inout Hit hit) {
  float a = dot(rd.xz, rd.xz);
  float b = dot(ro.xz, rd.xz);
  float d = b * b - a * (dot(ro.xz, ro.xz) - radius * radius);
  if (d < 0.0) return false;
  float side = (-b - sqrt(d)) / a;
  float y = ro.y + side * rd.y;
  float top = (high - ro.y) / rd.y;
  if (side > 0.01 && side < hit.t && y > low && y < high) {
    hit.t = side;
    hit.normal = vec3((ro.xz + side * rd.xz) / radius, 0.0).xzy;
    return true;
  }
  if (rd.y < 0.0 && top > 0.01 && top < hit.t && length(ro.xz + top * rd.xz) < radius) {
    hit.t = top;
    hit.normal = vec3(0.0, 1.0, 0.0);
    return true;
  }
  return false;
}

// Three twenty-cornered terraces, a flattened dome and a gilded spire.
void stupa(vec3 ro, vec3 rd, inout Hit hit) {
  Hit h = hit;
  if (drum(ro, rd, 41.0, 0.0, 1.2, h)) h.kind = STONE;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float low = 1.2 + 4.0 * k;
    float high = low + 4.0;
    vec3 size = vec3(37.0, 29.0, 18.5) - vec3(5.4, 3.6, 1.8) * k;
    bool found = box(ro, rd, vec3(-size.x, low, -size.z), vec3(size.x, high, size.z), h);
    found = box(ro, rd, vec3(-size.z, low, -size.x), vec3(size.z, high, size.x), h) || found;
    found = box(ro, rd, vec3(-size.y, low, -size.y), vec3(size.y, high, size.y), h) || found;
    if (found) h.kind = LIME;
  }
  if (drum(ro, rd, 23.4, 13.2, 15.6, h)) h.kind = LIME;

  vec3 squash = vec3(22.2, 18.6, 22.2);
  vec3 o = (ro - vec3(0.0, 15.0, 0.0)) / squash;
  vec3 v = rd / squash;
  float a = dot(v, v);
  float b = dot(o, v);
  float d = b * b - a * (dot(o, o) - 1.0);
  float t = (-b - sqrt(max(d, 0.0))) / a;
  if (d > 0.0 && t > 0.01 && t < h.t && ro.y + t * rd.y > 15.0) {
    h.t = t;
    h.local = o + v * t;
    h.normal = normalize(h.local / squash);
    h.kind = DOME;
  }

  if (box(ro, rd, vec3(-6.3, 32.0, -6.3), vec3(6.3, 42.4, 6.3), h)) {
    h.kind = FACE;
    h.local = ro + rd * h.t;
  }
  if (box(ro, rd, vec3(-7.2, 42.4, -7.2), vec3(7.2, 43.8, 7.2), h)) h.kind = GILT;
  for (int i = 0; i < 9; i++) {
    float k = float(i);
    float w = 5.7 - 0.5 * k;
    if (box(ro, rd, vec3(-w, 43.8 + 1.4 * k, -w), vec3(w, 45.2 + 1.4 * k, w), h)) h.kind = GILT;
  }
  if (drum(ro, rd, 3.2, 56.8, 58.2, h)) h.kind = GILT;
  if (drum(ro, rd, 0.9, 58.2, 63.0, h)) h.kind = GILT;
  hit = h;
}
