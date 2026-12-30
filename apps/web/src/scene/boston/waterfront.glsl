// The far bank swings toward us past the second tower so the bridge lands on
// solid ground, then carries on to the foot of the valley.
float bankAt(float x) {
  vec3 landing = project(vec3(roadEnd,0.0,0.0),eye);
  float reach = smoothstep(-34.0,-3.0,(x-landing.x)/cellSize.x);
  float wander = 0.6*snoise(vec2(x*9.0,4.0))*reach;
  return mix(shore,horizon+landing.y*lens,reach)+wander*cellSize.y*lens;
}

// TD Garden, beside the end of the bridge. Drawn dot by dot: a pale box under a
// flat roof, a small screen and a green and gold sign.
void garden(float col, float x, float up, vec3 landing, inout vec4 paint) {
  if (col<0.0 || col>17.0) return;
  // Level ground, whatever the waterline does in front of it.
  float ground = horizon+landing.y*lens;
  float row = floor((bankAt(x*cityScale/lens)+up*cityScale-ground)/(cityScale*stepSize.y));
  const float roof = 9.0;
  float belowRoof = roof-row;
  if (belowRoof<0.0 || up<stepSize.y) return;

  vec3 wall = mix(vec3(0.29,0.34,0.45),vec3(0.68,0.75,0.84),daylight);
  if (belowRoof<4.0) wall = mix(vec3(0.06,0.08,0.16),vec3(0.15,0.22,0.36),daylight);
  if (belowRoof==0.0) wall = mix(vec3(0.56,0.63,0.78),vec3(0.90,0.94,1.00),daylight);
  // The sign and screen emit their own light. Keep the river haze but
  // cancel the daylight tint applied to the rest of Boston.
  if (col>=6.0 && col<=11.0 && belowRoof>=2.0 && belowRoof<=4.0) {
    vec3 glow = vec3(0.36,0.56,0.81);
    if (belowRoof==2.0)
      glow = col==6.0 ? vec3(0.14,0.73,0.38) : vec3(0.91,0.79,0.25);
    wall = glow/bostonTint();
  }
  paint = vec4(wall,0.93);
}

// Everything on the bank is a silhouette against downtown. Heights start at
// the waterline, so the same shapes serve the reflection.
vec4 embankment(float x, float up, vec4 paint) {
  vec4 open = paint;
  vec3 end = project(vec3(roadEnd,0.0,0.0),eye);
  float landing = end.x*lens/cityScale;
  // Leave the approach clear to the left of the arena.
  float grid = originX*ascii_samples.x-0.5;
  float col = round(x/stepSize.x+grid)-round(landing/stepSize.x+grid)-4.0;
  float light = randAt(floor(vec2(x,up)/stepSize)+53.0);
  vec3 shade = mix(vec3(0.07,0.13,0.24),vec3(0.09,0.17,0.29),daylight);

  // Low rooftops step down from the city and thin out past the landing.
  float u = x*21.0+0.2;
  float seed = randAt(vec2(floor(u),9.0));
  float from = (floor(u)+0.5)/21.0-landing;
  float town = smoothstep(-0.30,-0.10,from)*(1.0-smoothstep(0.02,0.30,from));
  float roof = (0.085+0.065*seed)*town;
  if (up<roof && (col < -9.0 || col>17.0)) {
    vec3 wall = mix(shade,mix(vec3(0.13,0.17,0.32),mix(vec3(0.52,0.67,0.84),vec3(0.86,0.73,0.70),seed),daylight),0.42+0.34*seed+0.30*daylight);
    if (fract(u)<0.24) wall *= 0.72;
    paint = vec4(wall,0.84);
    if (fract(u)>0.2 && light>0.66)
      paint = mix(paint,vec4(warmPane,0.95),windowAt(randAt(vec2(light,seed)*91.0),noonX));
  }

  // Keep the distant buildings visible through the gap in the waterfront.
  if (col>=-9.0 && col<0.0 && up<0.19) {
    float value = dot(paint.rgb,vec3(0.3,0.6,0.1));
    float veil = smoothstep(-10.0,-6.0,col)*(1.0-smoothstep(0.10,0.19,up));
    paint.rgb = mix(paint.rgb,vec3(0.64,0.82,1.0)*value,0.85*veil);
  }

  garden(col,x,up,end,paint);

  // One line of trees and lamps, from the Esplanade to the last bend.
  float right = smoothstep(-0.28,0.0,x-landing);
  float trees = mix(0.066,0.040,right)+0.015*snoise(vec2(x*31.0,0.0));
  // Keep the canopy low across the arena and space three lamps along the path.
  bool arena = col>=0.0 && col<=17.0;
  if (arena) trees = (3.0+0.8*snoise(vec2(x*48.0,0.0)))*stepSize.y;
  if (up<trees) paint = vec4(shade,0.86);
  bool lampHere = arena
    ? mod(col,6.0)==1.0 && floor(up/stepSize.y)==2.0
    : abs(up-0.028)<stepSize.y*0.52 && light>mix(0.51,0.76,right);
  if (lampHere)
    paint = mix(paint,vec4(warmPane,0.95),lampAt(0.2*light,noonX));
  return paint==open ? paint : paint*haze;
}
