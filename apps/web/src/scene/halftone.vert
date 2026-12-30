#version 300 es
// Noise helpers and halftone ramp adapted from asciicn 1e5e747.
// MIT license in /licenses/asciicn.txt.
precision highp float;

uniform vec2 ascii_samples;
uniform vec2 resolution;
uniform float time;
uniform vec2 sunPosition; // local solar elevation and daylight
uniform vec4 span; // where this canvas sits on the page
out vec4 dotColor;
flat out vec4 behind;
flat out float fill; // width of the dot within its point; 0 when it is all dot


vec3 ascii_permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = ascii_permute(ascii_permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 rotate = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    sum += amp * snoise(p);
    p = rotate * p * 2.02 + vec2(11.3, 4.7);
    amp *= 0.5;
  }
  return clamp(0.5 + 0.5 * sum / 0.9375, 0.0, 1.0);
}

// ATMOSPHERE

// On a wide page both cities share one camera: the same height, lens and
// horizon. Boston's far bank and the foot of Kathmandu's hills share one line.
uniform vec4 camera;
#define eyeHeight camera.x
#define lens camera.y
#define horizon camera.z
#define landfall camera.w

uniform vec4 framing; // center, eye depth, mountain center and scale
// A scene in front of the other sets this to 1, to hide what is behind it.
float backing = 0.0;
vec3 behindDots = vec3(0.05, 0.055, 0.12);
float cover = 1.0; // how fully it hides what is behind

// Project a grid cell through the same camera for both landscape layers.
#define eye vec3(0.0, eyeHeight, framing.y)
#define originX framing.x
vec2 cellSize;
float aspect;
float across;

vec3 cameraRay(vec2 uv) {
  aspect = resolution.x / resolution.y;
  cellSize = vec2(aspect, 1.0) / ascii_samples / lens;
  across = (uv.x - originX) * aspect / lens;
  return vec3(across + 0.00001, (uv.y - horizon) / lens + 0.00001, 1.0);
}

// LIGHTING

struct Hit {
  float t;
  vec3 normal;
  int kind;
  float seed;
  vec3 local; // position relative to the object, where a material needs it
};

vec3 spin(vec3 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}

bool box(vec3 ro, vec3 rd, vec3 low, vec3 high, inout Hit hit) {
  vec3 a = (low - ro) / rd;
  vec3 b = (high - ro) / rd;
  vec3 near = min(a, b);
  vec3 far = max(a, b);
  float enter = max(max(near.x, near.y), near.z);
  if (enter > min(min(far.x, far.y), far.z) || enter < 0.01 || enter >= hit.t) return false;
  hit.t = enter;
  hit.normal = -sign(rd) * step(near.yzx, near.xyz) * step(near.zxy, near.xyz);
  return true;
}

float randAt(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// HIMALAYA

// SCENE

// One vertex per cell keeps the scene calculation independent of pixel density.
void main() {
  int cols = int(ascii_samples.x);
  ivec2 cell = ivec2(gl_VertexID % cols, gl_VertexID / cols);
  vec2 uv = (vec2(cell) + 0.5) / ascii_samples;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  setLighting(uv);
  vec3 rd = cameraRay(uv);
  vec4 shade = scene(uv, rd);
  // Both layers use the same page-aligned dot grid.
  int offset = int(round(span.x / span.z * ascii_samples.x));
  const float bayer[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  float cut = (bayer[(cell.y % 4) * 4 + (cell.x + offset) % 4] + 0.5) / 16.0;
  const float radii[6] = float[6](0., 0.07, 0.13, 0.24, 0.33, 0.42);
  float radius = radii[int(clamp(floor(shade.a * 5.0 + cut), 0.0, 5.0))];
  vec2 size = resolution / ascii_samples;
  gl_PointSize = max(1.0, 2.0 * radius * min(size.x, size.y));
  dotColor = vec4(shade.rgb, float(radius > 0.0));
  fill = 0.0;
  behind = vec4(behindDots, cover);
  if (backing > 0.5 && shade.a > 0.0) {
    fill = 2.0 * radius;
    gl_PointSize = max(size.x, size.y);
  }
}
