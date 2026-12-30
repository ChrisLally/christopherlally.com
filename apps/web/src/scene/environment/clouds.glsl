// Overhead, leave a gap for the sun and moon drawn on the layer behind. The
// river has no disc behind it, so a gap there would drift along as a shadow.
vec4 sky(vec2 p, bool overhead) {
  float y = p.y;
  float high = shore+cityScale*y;
  float above = (high-horizon)/(1.0-horizon);
  vec2 page = span.xy+span.zw*vec2(originX+p.x*cityScale/aspect,high);
  float sunDistance = length(toDisc(page,bodies.xy));
  float distanceToDisc = min(sunDistance, length(toDisc(page,bodies.zw)));
  if (overhead && distanceToDisc < discRadius) return vec4(0.0);
  float day = dayAt(page);
  vec3 c = atmosphere(page,above);
  // Broken banks of cloud over the Charles, lit from the sun's side.
  float cloud = fbm(p * vec2(2.7,19.0) - vec2(time*0.009,0.0));
  // Leave more open sky behind the snowy ridges as daylight builds.
  float ridge = smoothstep(0.32,0.58,page.x) * (1.0-smoothstep(0.40,0.68,above));
  float clearing = day * (0.45 + 0.55*ridge);
  float bank = smoothstep(0.50,0.74,cloud-0.10*clearing)
             * (1.0-smoothstep(0.30,0.70,y)) * (1.0-0.60*clearing);
  c = mix(c, c*vec3(0.68,0.83,0.96), ridge*day);
  float near = exp(-1.3*length(toBody(page,bodies.xy)));
  c = mix(c,min(vec3(1.0),c*1.12+vec3(0.34,0.27,0.19)*near+0.10*day),bank);
  float warmth = exp(-12.0 * length(toBody(page,bodies.xy)));
  vec3 sunlight = mix(vec3(1.0,0.63,0.34), vec3(1.0,0.92,0.69), smoothstep(0.79,0.89,bodies.y));
  c = mix(c, sunlight, 0.74*warmth);
  float level = dot(c,vec3(0.3,0.55,0.15));
  float tone = 0.32+0.66*smoothstep(0.05,0.88,level)+0.12*bank*day;
  float star = randAt(floor(p/stepSize));
  if (above > 0.35 && star > 0.994) {
    float dark = 1.0-smoothstep(0.06,0.42,day);
    if (dark > 0.05) return vec4(mix(c,ice,dark), mix(tone,0.55+0.21*sin(time*1.4 + star*7100.0),dark));
  }
  if (overhead) tone *= smoothstep(discRadius*0.92,discRadius*1.10,distanceToDisc);
  return vec4(c,tone);
}
