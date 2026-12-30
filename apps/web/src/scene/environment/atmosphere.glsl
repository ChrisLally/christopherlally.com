// One sky for the whole page, facing south with west to the right. Boston sits
// at the left, Kathmandu at the right and the Pacific fills the middle, so the
// sun moves left to right. Page coordinates run from the bottom left.
uniform float portrait;
uniform float pageAspect;
uniform vec4 bodies; // sun position, moon position

uniform vec2 lunarLight; // sky-plane magnitude and signed viewer-facing component
const float discRadius = 0.0333;

float moonBrightness() {
  return 0.5 + 0.5 * lunarLight.y;
}

// Ambient daylight wraps around the globe, even when the disc is offscreen.
vec2 toBody(vec2 page, vec2 body) {
  // A tall page shows half the sky, so the sun and moon take turns crossing it
  // and only meet when one leaves at the right as the other enters at the left.
  float view = mix(1.0, 0.5, portrait);
  float x = (page.x - 0.5) * view + 0.5 - body.x;
  return vec2((x - round(x)) / view * pageAspect, page.y - body.y);
}

// Draw only one disc. Near a desktop edge, let it travel a radius beyond
// the frame before it re-enters from the other side.
vec2 toDisc(vec2 page, vec2 body) {
  float view = mix(1.0, 0.5, portrait);
  float edge = min(body.x, 1.0 - body.x);
  float extra = 1.15 * discRadius * (1.0 - smoothstep(0.0, 0.12, edge));
  float x = (page.x - 0.5 - (body.x - 0.5) / view) * pageAspect
          - sign(body.x - 0.5) * extra * (1.0 - portrait);
  return vec2(x, page.y - body.y);
}

float placeAt(vec2 page) {
  return smoothstep(0.02, 0.98, page.x);
}

// The solar altitude, in degrees, that colors the sky at a point on the page.
// It depends only on how far around the Earth the sun is, so daylight keeps one
// width as it travels. Night is reached a little under half a turn away.
float altitudeAt(vec2 page) {
  float turn = abs(toBody(page, bodies.xy).x) / pageAspect * mix(1.0, 0.5, portrait);
  float local = smoothstep(0.0, 0.5, turn);
  // Most of the light is shared across the valley. Keep a gentle gradient
  // toward the sun, without a narrow strip of twilight crossing the scene.
  float center = abs(bodies.x - 0.5) * 2.0;
  float distanceToSun = mix(center, 2.0 * turn, 0.24);
  return mix(26.0, -20.0, mix(local, smoothstep(0.26, 0.78, distanceToSun), portrait));
}

float dayAt(vec2 page) {
  return smoothstep(-20.0, 26.0, altitudeAt(page));
}

// above runs from the horizon at zero to the top of the page at one.
vec3 atmosphere(vec2 page, float above) {
  float altitude = altitudeAt(page);
  float day = smoothstep(-20.0, 26.0, altitude);
  float dusk = exp(-pow(abs(altitude - 1.0) / 12.0, 2.0));
  float y = clamp(above, 0.0, 1.0);
  vec2 sun = toBody(page, bodies.xy);
  vec2 moon = toBody(page, bodies.zw);
  float toSun = length(sun);

  vec3 night = mix(vec3(0.22, 0.26, 0.59), vec3(0.065, 0.10, 0.36), smoothstep(0.0, 0.75, y));
  vec3 noon = mix(vec3(0.50, 0.87, 1.0), vec3(0.13, 0.72, 1.0), smoothstep(0.0, 0.42, y));
  noon = mix(noon, vec3(0.06, 0.36, 0.93), smoothstep(0.3, 1.0, y));

  // Low light reddens along the horizon, most of all beneath the sun.
  // Under a high sun, the seam between day and night stays a quiet violet.
  float red = 1.0 - smoothstep(0.79, 0.89, bodies.y);
  float facing = exp(-1.9 * abs(sun.x)) * red;
  vec3 ember = mix(mix(vec3(0.60, 0.50, 0.79), vec3(0.84, 0.49, 0.52), red), vec3(1.0, 0.65, 0.35), facing);
  vec3 rose = mix(mix(vec3(0.32, 0.39, 0.76), vec3(0.44, 0.36, 0.66), red), vec3(0.95, 0.49, 0.43), facing);
  vec3 low = mix(ember, rose, smoothstep(0.02, 0.36, y));
  low = mix(low, vec3(0.17, 0.25, 0.58), smoothstep(0.26, 0.92, y));
  vec3 c = mix(mix(night, noon, day), low, dusk * 0.54);

  // Keep the horizon warm while letting the upper sky return to blue.
  float sunset = facing * smoothstep(-16.0, 4.0, altitude);
  vec3 afterglow = mix(ember, rose, smoothstep(0.05, 0.70, y));
  c = mix(c, afterglow, 0.82 * sunset * (1.0 - smoothstep(0.37, 1.02, y)));

  // Light scatters forward around the sun, white when high and amber when low.
  vec3 warm = mix(vec3(1.0, 0.52, 0.20), vec3(1.0, 0.91, 0.70), 1.0 - red);
  // A broad wash of warm light follows the horizon through the cloud dots
  // and the air between them, with just a little extra light near the disc.
  float haze = exp(-4.3 * length(sun * vec2(0.78, 1.25)));
  float scatter = 0.42 * exp(-10.0 * toSun) + 0.27 * haze;
  c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - warm * scatter);
  c = mix(c, warm, 0.12 * haze);
  float halo = 0.30 * exp(-9.0 * length(moon)) + 0.10 * exp(-3.0 * length(moon));
  return c + vec3(0.50, 0.62, 0.95) * halo * (0.22 + 0.78 * moonBrightness()) * (1.0 - 0.85 * day);
}
