// Boudhanath from a rooftop above the square. Everything on the ground is
// ray traced in metres through one camera, so scale and perspective agree.
const vec3 gold = vec3(1.0, 0.70, 0.27);
const vec3 lamp = vec3(1.0, 0.61, 0.27);

const int NONE = 0;
const int PLAZA = 1;
const int LIME = 2;
const int DOME = 3;
const int FACE = 4;
const int GILT = 5;
const int HOUSE = 6;
const int TOWN = 7;
const int TREE = 8;
const int STONE = 9;

// FEATURES

vec4 scene(vec2 uv, vec3 rd) {
  vec2 page = span.xy + span.zw * uv;
  vec3 air = atmosphere(vec2(page.x, span.y + span.w * horizon), 0.04);
  vec4 paint = vec4(0.0);
  float foot = landfall + 0.010 + 0.009 * snoise(vec2(uv.x * 9.0, 25.0));
  // The skyline layer supplies the sky, distant slopes and river.
  backing = 1.0;
  if (uv.y > horizon + 0.12) return paint;

  Hit hit = Hit(100000.0, vec3(0.0), NONE, 0.0, vec3(0.0));
  if (rd.y < 0.0) {
    hit.t = -eye.y / rd.y;
    hit.normal = vec3(0.0, 1.0, 0.0);
    hit.kind = PLAZA;
  }
  town(eye, rd, hit);
  if (uv.y > foot) hit = Hit(100000.0, vec3(0.0), NONE, 0.0, vec3(0.0));
  ring(eye, rd, hit);
  stupa(eye, rd, hit);
  bool bank = hit.kind == PLAZA || hit.kind == TOWN || hit.kind == TREE || hit.kind == HOUSE;
  // Keep the whole monument under one light as dusk crosses the sky.
  bool monument = !bank && hit.kind != NONE;
  lightStupa(originX);
  float depth = clamp((landfall - uv.y) / landfall, 0.0, 1.0);
  float inlandDots = 0.0;
  float bankDistance = 0.0;
  if (bank) {
    bankDistance = page.x - shoreX(depth);
    inlandDots = bankDistance * ascii_samples.x / span.z;
    float width = mix(9.0, 3.0, smoothstep(0.0, 0.35, depth));
    cover = smoothstep(-width, width, inlandDots);
    cover *= smoothstep(0.0, 0.07, page.x - span.x);
    // Let reflected sky light taper inland from the curved waterline.
    // Keep the plaza on the same exposure as the stupa.
    float ambient = 1.0 - smoothstep(0.0, 0.26, bankDistance);
    if (hit.kind == PLAZA) ambient *= 0.45;
    daylight = mix(daylight, dayAt(page), ambient);
    // Windows along the river respond to the local sky. The plaza keeps
    // its shared lighting so no band travels across the paving.
    lampAltitude = min(lampAltitude, valleyLight(page.x));
    if (cover == 0.0) hit.kind = NONE;
  }
  if (hit.kind != NONE) {
    paint = shadeSurface(hit, rd, uv, air, bank, monument, bankDistance);
  }

  if (bank && depth > 0.05 && abs(inlandDots) < 14.0) waterside(depth, page.x, inlandDots, paint);

  pilgrims(rd, hit.t, paint);
  prayerFlags(rd, hit.t, paint);
  return paint;
}
