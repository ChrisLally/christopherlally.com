#version 300 es
precision highp float;
in vec4 dotColor;
flat in vec4 behind;
flat in float fill;
out vec4 color;
void main() {
  float dist = length(gl_PointCoord - 0.5);
  float edge = fwidth(dist) * 0.5;
  float coverage = 1.0 - smoothstep(0.5 - edge, 0.5 + edge, dist);
  color = vec4(dotColor.rgb, dotColor.a * coverage);
  if (fill > 0.0) {
    float dot = 1.0 - smoothstep(0.5 * fill - edge, 0.5 * fill + edge, dist);
    color = vec4(mix(behind.rgb, dotColor.rgb, dot), behind.a);
  }
}
