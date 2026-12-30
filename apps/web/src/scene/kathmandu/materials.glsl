// Shade the nearest surface and blend the distant streets into the valley.
vec4 shadeSurface(Hit hit, vec3 rd, vec2 uv, vec3 air,
                  bool bank, bool monument, float bankDistance) {
  vec3 p = eye + rd * hit.t;
  float r = length(p.xz);
  float shadow = 1.0;
  if (r < 100.0) {
    Hit block = Hit(400.0, vec3(0.0), NONE, 0.0, vec3(0.0));
    vec3 from = p + hit.normal * 0.15;
    bool fromSun = daylight > 0.5;
    vec3 toward = (fromSun ? sunward : moonward) + 0.00001;
    ring(from, toward, block);
    stupa(from, toward, block);
    // Fade cast shadows through twilight as the dominant light changes.
    if (block.kind != NONE) {
      float strength = smoothstep(0.0, 0.5, abs(daylight - 0.5));
      shadow = 1.0 - strength * (monument ? 0.68 : 1.0);
    }
  }
  float dark = 1.0 - smoothstep(-14.0, 22.0, lampAltitude);
  vec3 albedo = vec3(0.70, 0.60, 0.55);
  vec3 glow = vec3(0.0);
  float weight = 0.0;
  if (hit.kind == PLAZA) {
    // Worn brick, with paler stone where the pilgrims walk.
    float path = smoothstep(41.0, 48.0, r) * (1.0 - smoothstep(54.0, 68.0, r));
    vec3 brick = mix(vec3(0.62, 0.45, 0.40), vec3(0.78, 0.66, 0.58), path);
    albedo = mix(brick, vec3(0.36, 0.34, 0.38), smoothstep(72.0, 116.0, r));
    {
      // Let the river show through the wet stones without a second dark
      // band from the circular walkway at the edge of the plaza.
      vec3 wet = mix(vec3(0.38, 0.48, 0.61), vec3(0.69, 0.58, 0.54), cover);
      albedo = mix(wet, albedo, smoothstep(0.02, 0.23, bankDistance));
    }
    // The walkway shares one dimmer, independent of the sky gradient.
    float plazaLight = 1.0 - smoothstep(-16.0, 18.0, altitude);
    glow = lamp * plazaLight * 0.34 * exp(-0.012 * (r - 56.0) * (r - 56.0));
  } else if (hit.kind == LIME) {
    // Bright walkways over shaded walls keep each terrace distinct.
    bool wall = hit.normal.y < 0.5;
    albedo = wall ? vec3(0.56, 0.60, 0.74) : vec3(1.0, 0.97, 0.92);
    glow = lamp * dark * (wall ? 0.17 : 0.05);
    weight = 0.10;
  } else if (hit.kind == STONE) {
    albedo = hit.normal.y > 0.5 ? vec3(0.62, 0.50, 0.46) : vec3(0.80, 0.68, 0.60);
    glow = lamp * dark * 0.10;
  } else if (hit.kind == DOME) {
    albedo = vec3(1.0, 0.98, 0.94);
    // A saffron crown, poured over the whitewash in petals.
    float around = atan(hit.local.z, hit.local.x);
    float petal = 0.74 - 0.13 * abs(cos(around * 5.0));
    if (hit.local.y > petal) albedo = vec3(1.0, 0.80, 0.46);
    glow = lamp * dark * 0.24 * (1.0 - hit.local.y);
    weight = 0.12;
  } else if (hit.kind == FACE) {
    albedo = vec3(1.0, 0.86, 0.55);
    // Lids, brows and the curl that stands in for a nose. Strokes are one
    // dot thick, so the gaze reads the same on every screen.
    vec2 f = vec2(hit.local.x, hit.local.y - 37.0);
    float stroke = cellSize.y * hit.t;
    float e = (abs(f.x) - 3.3) / 2.3;
    if (abs(e) < 1.0 && f.y > 0.0 && f.y < stroke) albedo = vec3(0.07, 0.13, 0.36);
    if (abs(e) < 0.42 && f.y > -stroke && f.y <= 0.0) albedo = vec3(0.07, 0.13, 0.36);
    if (abs(e) < 1.1 && abs(f.y - 3.4 + 0.8 * e * e) < 0.5 * stroke) albedo = vec3(0.56, 0.20, 0.16);
    if (abs(f.x) < 0.55 * stroke && f.y > -3.6 && f.y < -0.9) albedo = vec3(0.88, 0.22, 0.12);
    glow = albedo * mix(0.42, 0.20, daylight);
    weight = 0.16;
  } else if (hit.kind == GILT) {
    albedo = gold * 1.12;
    glow = gold * mix(0.40, 0.22, daylight);
    weight = 0.16;
  } else if (hit.kind == HOUSE) {
    vec3 paintwork = mix(vec3(0.76, 0.42, 0.32), vec3(0.93, 0.78, 0.60), fract(hit.seed * 5.3));
    if (hit.seed > 0.84) paintwork = vec3(0.90, 0.84, 0.76);
    vec3 l = hit.local;
    if (hit.normal.y > 0.5) {
      // Flat roof terraces with a low parapet.
      bool edge = abs(l.x) > 6.1 || abs(l.z) > 6.5;
      albedo = edge ? paintwork * 1.12 : mix(vec3(0.68, 0.45, 0.38), vec3(0.66, 0.58, 0.54), hit.seed);
    } else {
      albedo = paintwork;
      // Side walls run front to back, so their windows are spaced along z.
      float run = (abs(l.x) > 6.9 ? l.z : l.x) / 2.3 + 0.25;
      float story = fract(-l.y / 3.4);
      bool window = story > 0.3 && story < 0.78 && fract(run) < 0.55;
      if (l.y < -1.0) albedo *= window ? 0.72 : 1.0;
      float lit = randAt(vec2(floor(run) + 31.0 * hit.seed, floor(-l.y / 3.4)));
      if (window && lit > 0.42) glow = lamp * windowAt(fract(lit * 57.0), kathmanduNoon) * 0.85;
    }
  } else if (hit.kind == TOWN) {
    vec3 brick = mix(vec3(0.70, 0.43, 0.36), vec3(0.88, 0.76, 0.66), fract(hit.seed * 9.1));
    albedo = hit.normal.y > 0.5 ? mix(brick, vec3(0.62, 0.62, 0.66), 0.5) : brick * 0.92;
    float lit = randAt(floor(uv * ascii_samples) + 3.0);
    if (hit.normal.y < 0.5 && lit > 0.72) glow = lamp * windowAt(fract(lit * 57.0), kathmanduNoon) * 0.75;
  } else if (hit.kind == TREE) {
    albedo = vec3(0.24, 0.40, 0.32);
  }
  vec3 c = light(albedo, hit.normal, shadow) + glow;
  if (hit.kind == DOME || hit.kind == LIME) c *= mix(0.95, 0.87, daylight);
  if (hit.kind == LIME && hit.normal.y < 0.5)
    c += vec3(0.14, 0.15, 0.19) * (0.35 + 0.65 * daylight);
  float haze = 1.0 - exp(-max(0.0, hit.t - 170.0) / 430.0);
  vec3 veil = hillside(air, 0.42);
  c = mix(c, veil, haze * mix(0.84, 0.55, daylight));
  behindDots = mix(behindDots, veil * 0.34, haze);
  if (bank) {
    // Match the light between the river dots as the bank fades in.
    vec3 reflected = mix(vec3(0.06, 0.10, 0.21), vec3(0.10, 0.17, 0.29), daylight);
    behindDots = mix(reflected, behindDots, 0.55 * smoothstep(0.60, 1.0, cover));
    c = mix(c, reflected * 1.8, 0.48 * (1.0 - cover));
  }
  float level = dot(c, vec3(0.30, 0.55, 0.15));
  return vec4(c, mix(0.60, 0.98, smoothstep(0.08, 0.72, level)) + weight);
}
