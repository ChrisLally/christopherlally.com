// The Zakim Bridge over the Charles, traced in metres from the same height and
// with the same lens as Kathmandu. Downtown is a backdrop on the far bank, in
// its own units above the shoreline. The fourth channel sizes each dot.
#define shore landfall // where the far bank meets the water on the page
#define zoom (lens / 0.76) // everything is drawn smaller on a tall page
#define cityScale (0.60 * zoom)
const float noonX = 0.217; // where the sun stands over Boston at midday
const vec3 amber = vec3(1.0, 0.72, 0.35);
const vec3 ice = vec3(0.61, 0.90, 1.0);
// Lit windows, bright enough to carry through the night grade.
const vec3 warmPane = vec3(1.55,0.94,0.39);
const vec3 coolPane = vec3(0.80,1.12,1.30);
const vec4 haze = vec4(0.80,0.80,0.89,0.91);
vec2 stepSize;

vec3 bostonTint() {
  return mix(vec3(0.78,0.86,1.0),vec3(1.0,0.98,1.0),daylight);
}

// FEATURES

vec4 scene(vec2 uv, vec3 rd) {
  // Aim the bridge toward the river bend as the panorama widens.
  along = normalize(vec2(mix(clamp(0.41*aspect,0.48,0.85),0.53567,portrait),1.0));
  stepSize = cellSize*lens/cityScale;
  // The water picks up the sky above it as it curves into the valley.
  daylight = mix(daylight,dayAt(uv),smoothstep(0.27,0.56,uv.x)*(1.0-portrait));
  vec4 paint;
  float edge = bankAt(rd.x);
  if (uv.y<edge) paint = river(uv,rd,edge);
  else {
    vec2 p = vec2(across*lens,uv.y-shore)/cityScale;
    paint = flights(uv, sky(p,true));
    paint = range(uv,paint);
    paint = city(p,paint);
    paint = embankment(p.x,(uv.y-edge)/cityScale,paint);
  }
  float depth = 100000.0;
  bridge(eye,rd,depth,paint);
  paint.rgb *= bostonTint();
  return paint;
}
