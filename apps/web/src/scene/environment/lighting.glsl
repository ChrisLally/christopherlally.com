float altitude; // of the sun, in degrees
float daylight;
float twilight;
// Evaluate both directions before blending so the slopes stay lit at dusk.
vec3 sunward;
vec3 moonward;

// Which side a body lights a city from: -1 is the left, 1 the right. Measured
// around the page's wrap, so it only flips when the body is out of the sky.
float sideOf(float x, float noon) {
  float d = fract(x - noon + 0.5) - 0.5;
  return clamp(d * 3.6, -1.0, 1.0);
}

// The direction light falls from. On a tall page it comes from the body itself,
// on its own side and as low or high as it looks, so shadows point away from it.
// It leans a little toward us to keep the faces we see out of the dark.
vec3 rayFrom(vec2 body, float noon, float at) {
  vec3 distant = normalize(vec3(sideOf(body.x, noon) + 0.55, 0.92, -0.80));
  float over = -toBody(vec2(at, 0.0), body).x / pageAspect;
  float edge = abs(over) * mix(1.0, 0.5, portrait);
  float side = clamp(1.9 * over, -1.5, 1.5) * (1.0 - smoothstep(0.38, 0.5, edge));
  vec3 local = normalize(vec3(side + 0.0001, mix(0.42, 1.0, smoothstep(0.785, 0.885, body.y)), -0.45));
  return normalize(mix(distant, local, portrait));
}

// Kathmandu's western neighborhoods enter shade before the stupa. Sample
// the sky just upriver at dusk, retaining the usual timing at dawn.
const float kathmanduNoon = 0.783;
float valleyLight(float x) {
  float local = altitudeAt(vec2(x, horizon));
  float west = altitudeAt(vec2(x - 0.065, horizon));
  return min(local, west);
}

// Stable individual thresholds scatter the lights through twilight.
float lampAltitude;
float duskAt(float seed) {
  float turnOn = mix(7.0, -13.0, seed);
  return 1.0 - smoothstep(turnOn - 3.0, turnOn + 3.0, lampAltitude);
}

float roomLight(float seed, float hour) {
  float lit = duskAt(seed);
  if (fract(seed * 17.3) < 0.6) return lit;
  float sleep = mix(9.3, 14.0, fract(seed * 7.7));
  float wake = mix(17.0, 19.0, fract(seed * 29.1));
  return lit * (1.0 - smoothstep(sleep - 0.12, sleep + 0.12, hour) * (1.0 - smoothstep(wake - 0.12, wake + 0.12, hour)));
}

// Public fixtures follow the sky and never use the daily occupancy seeds.
float lampAt(float seed, float noon) {
  return roomLight(seed, fract(bodies.x - mix(noon, 0.5, portrait)) * 24.0);
}

// Local hour, two daily offsets and the position in the midnight transition.
uniform vec4 bostonSchedule;
uniform vec4 nepalSchedule;

float turnover(float room, float progress) {
  float start = 0.75 * fract(room * 47.3);
  return smoothstep(start, start + 0.25, progress);
}

// A few occupants step away at a time. Use animation time so dragging the
// dial doesn't speed these fades up, and reduced motion freezes them.
float presence(float room) {
  float cycle = 100.0 + 90.0 * fract(room * 13.7);
  float t = mod(time + cycle * fract(room * 53.1), cycle);
  return 1.0 - 0.88 * smoothstep(0.0, 4.0, t) * (1.0 - smoothstep(13.0, 17.0, t));
}

float residence(float seed, float hour, bool valley) {
  float room = fract(seed * 31.7);
  float daytime = valley
    ? smoothstep(0.79, 0.89, room) * 0.84
    : step(0.90, room) * 0.27;
  // Some apartments are empty even during the evening rush.
  float occupied = valley ? 1.0 : smoothstep(0.18, 0.34, fract(seed * 9.3));
  return max(roomLight(seed, hour) * occupied, daytime * daylight) * presence(seed);
}

float windowAt(float room, float noon) {
  bool valley = noon == kathmanduNoon;
  vec4 plan = valley ? nepalSchedule : bostonSchedule;
  float hour = mod(plan.x + 12.0, 24.0);
  float a = residence(fract(room + plan.y), hour, valley);
  if (plan.w == 0.0) return a;
  return mix(a, residence(fract(room + plan.z), hour, valley), turnover(room, plan.w));
}

// Adjacent panes share a tenant's switch and late shift. A few suites
// stay occupied overnight. Others go dark and reopen before sunrise.
float officeShift(float tenant, float hour) {
  float closing = mix(9.5, 14.5, fract(tenant * 23.7));
  float opening = mix(17.0, 19.0, fract(tenant * 13.1));
  float empty = smoothstep(closing - 0.4, closing + 0.4, hour)
              * (1.0 - smoothstep(opening - 0.5, opening + 0.5, hour));
  float nightShift = step(0.65, fract(tenant * 41.3));
  float occupied = step(0.66, fract(tenant * 31.7));
  // Unoccupied suites stay dark at dusk, while late crews keep their lights.
  float evening = smoothstep(0.12, 0.28, fract(tenant * 9.3));
  float lit = max(duskAt(tenant) * max(evening, nightShift), 0.62 * occupied * daylight);
  return lit * mix(1.0 - empty, 1.0, nightShift) * presence(tenant);
}

float officeAt(float suite) {
  vec4 plan = bostonSchedule;
  float hour = mod(plan.x + 12.0, 24.0);
  float a = officeShift(fract(suite + plan.y), hour);
  if (plan.w == 0.0) return a;
  return mix(a, officeShift(fract(suite + plan.z), hour), turnover(suite, plan.w));
}

// A reflection and its lamp sample the same point along the curved bank.
float pathLight(float x, float seed) {
  float elevation = min(altitude, valleyLight(x));
  float dusk = mix(-4.0, 4.0, seed);
  return 1.0 - smoothstep(dusk - 16.0, dusk + 20.0, elevation);
}

void setLighting(vec2 uv) {
  // A narrow crop shares more of the light above the valley.
  float overhead = altitudeAt(vec2(uv.x, horizon));
  altitude = mix(sunPosition.x, overhead, portrait);
  lampAltitude = mix(sunPosition.x, altitudeAt(vec2(0.5, horizon)), portrait);
  daylight = mix(sunPosition.y, smoothstep(-18.0, 24.0, overhead), portrait);
  twilight = exp(-pow(abs(altitude)/9.0,2.0));
}

// Keep one exposure over the entire dome at every viewing angle.
void lightStupa(float center) {
  float x = span.x + span.z * center;
  float overhead = altitudeAt(vec2(x, horizon));
  altitude = mix(overhead, clamp(sunPosition.x, -24.0, 30.0), 0.25 * (1.0 - portrait));
  daylight = smoothstep(-19.0, 24.0, altitude);
  twilight = exp(-pow(abs(altitude) / 11.0, 2.0));
  lampAltitude = altitude;
  sunward = rayFrom(bodies.xy, kathmanduNoon, x);
  moonward = rayFrom(bodies.zw, kathmanduNoon, x);
}

vec3 light(vec3 albedo, vec3 n, float shadow) {
  float sun = max(0.0, dot(n, sunward)) * shadow;
  float moon = max(0.0, dot(n, moonward)) * shadow;
  float open = 0.62 + 0.38 * n.y;
  vec3 day = vec3(0.36, 0.43, 0.58) * open
    + mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.58, 0.34), twilight) * sun * 0.84;
  vec3 night = vec3(0.16, 0.20, 0.38) * open + vec3(0.46, 0.57, 0.86) * moon * 0.85;
  night += vec3(0.14, 0.12, 0.17) * twilight * open;
  return albedo * mix(night, day, daylight);
}
