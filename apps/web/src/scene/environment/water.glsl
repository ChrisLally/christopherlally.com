vec4 river(vec2 uv, vec3 rd, float edge) {
  float depth = (shore-uv.y)/zoom;
  float row = floor(uv.y/(cellSize.y*lens));
  // Waves crowd together with distance.
  float far = 1.0/(0.35+1.5*depth);
  float x = across*0.76;
  float ripple = snoise(vec2(x*4.4*far+time*0.09,row*0.61-time*0.35));
  float swell = snoise(vec2(x*1.6*far-time*0.07,row*0.37+time*0.18));
  float bend = x+ripple*(0.004+0.085*depth);
  // Mirror the bank from its own waterline, not from the far shore.
  float below = (edge-uv.y)/zoom;
  vec2 seen = vec2(bend,below*(1.1+0.35*swell))/0.60;
  vec4 mirror = embankment(seen.x,seen.y,city(seen,sky(seen,false)));
  float shine = (0.62+0.26*swell+0.20*ripple)*exp(-3.6*below);
  vec3 water = vec3(0.04,0.11,0.26)+vec3(0.08,0.11,0.17)*ripple;
  // Streaks of sun and moon on the wave crests, broken by the current.
  float crest = ripple+0.45*swell;
  float flashes = smoothstep(0.44,0.96,crest)*daylight;
  float pageX = span.x+span.z*(mix(originX+x*zoom/aspect,uv.x,portrait));
  float toSun = toDisc(vec2(pageX,0.0),bodies.xy).x/(pageAspect*span.z)*aspect/zoom;
  float toMoon = toDisc(vec2(pageX,0.0),bodies.zw).x/(pageAspect*span.z)*aspect/zoom;
  water += daylight*vec3(0.00,0.30,0.42)+flashes*vec3(0.04,0.46,0.39);
  water += exp(-7.0*abs(toSun+swell*0.08))*flashes*vec3(1.0,0.57,0.19);
  float moonPath = exp(-9.0*abs(toMoon+swell*0.08))*smoothstep(0.30,0.9,crest)*(1.0-daylight)*mix(0.15,1.0,moonBrightness());
  water += moonPath*vec3(0.62,0.70,0.86);
  {
    water *= mix(vec3(1.0),vec3(1.0,0.94,0.98),portrait);
    float gold = exp(-6.0*abs(toSun+swell*0.08));
    water += vec3(0.95,0.68,0.36)*gold*portrait*daylight*smoothstep(0.12,0.83,crest)*0.48;
  }
  vec4 paint = vec4(water+mirror.rgb*shine,
    0.34+mirror.a*shine+0.14*daylight+0.31*flashes+0.40*moonPath);

  // The bridge again, upside down and broken by the same ripples.
  vec3 under = vec3(rd.x+ripple*(0.004+0.05*depth),-rd.y*(1.0+0.10*swell),1.0);
  float reach = 100000.0;
  vec4 image = vec4(0.0);
  bridge(vec3(eye.x,-eye.y,eye.z),under,reach,image);
  float hold = image.a*smoothstep(-0.95,0.45,crest)*0.86;
  paint = mix(paint,vec4(image.rgb*vec3(0.66,0.84,1.0),0.36+0.62*hold),hold);
  return paint;
}
