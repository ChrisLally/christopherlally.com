// The whole valley sits behind downtown, with one uninterrupted horizon.
vec4 range(vec2 uv, vec4 paint) {
  vec2 page = span.xy+span.zw*uv;
  float day = daylight;
  float localAltitude = lampAltitude;
  float localTwilight = twilight;
  daylight = dayAt(page);
  lampAltitude = mix(valleyLight(page.x), lampAltitude, portrait);
  twilight = exp(-pow(abs(altitudeAt(page))/9.0,2.0));
  vec3 air = atmosphere(vec2(page.x,horizon),0.04);
  // On narrow screens let the ridge rise only beyond the Boston skyline.
  float scale = framing.w;
  float rise = (uv.y-horizon)/scale;
  float ridgeX = (uv.x-framing.z)*aspect/scale;
  float foothills = smoothstep(-0.82,-0.316,ridgeX);
  float eastern = smoothstep(-0.045,0.125,ridgeX);
  float relief = mix(1.0,eastern,smoothstep(0.0,0.9,portrait));
  vec4 found = paint;
  if (foothills>0.0 && relief>0.0) found = peaks(rise/foothills,ridgeX,relief,paint,air);
  if (found!=paint) found.a += 0.10*(1.0-portrait);
  float right = smoothstep(mix(0.26,0.36,portrait),mix(0.54,0.95,portrait),uv.x);
  vec2 cell = floor(uv*ascii_samples);
  for (int i=0; i<3; i++) {
    float k = float(i);
    float crest = shore+0.010+(0.092-0.031*k)*right+(0.008+0.012*right)*snoise(vec2(uv.x*(3.1+1.3*k)+7.0*k,2.0+k))+0.003*snoise(vec2(uv.x*17.0,8.0+k));
    if (uv.y>crest) continue;
    float low = (uv.y-shore)/max(0.01,crest-shore);
    float fold = snoise(vec2(uv.x*13.0+(uv.y-shore)*40.0*(k-1.0),uv.y*16.0+5.0*k));
    vec3 slope = hillside(air,0.42-0.10*k+0.12*(1.0-low));
    found = vec4(slope*(1.0+0.26*fold*(0.35+0.65*daylight)),0.80+0.10*fold);
    // Houses climb the slopes, thinning out toward each crest.
    vec2 lot = floor((cell+vec2(k*3.0,0.0))/vec2(2.0+k,2.0));
    float home = randAt(lot+31.0+k);
    float crowd = (0.53+0.23*k)*right*(1.0-0.78*low);
    if (home<crowd) {
      vec3 brick = mix(vec3(0.62,0.38,0.33),vec3(0.86,0.74,0.64),fract(home*91.0));
      found.rgb = mix(found.rgb,brick*mix(0.36,1.12,daylight),0.87);
      if (randAt(cell+7.0)<0.38) {
        float glow = windowAt(randAt(cell+23.0),kathmanduNoon);
        vec3 pane = mix(vec3(1.0,0.66,0.32),vec3(1.38,0.84,0.32),daylight);
        found = mix(found,vec4(pane,0.92),0.85*glow);
      }
    }
  }
  daylight = day;
  lampAltitude = localAltitude;
  twilight = localTwilight;
  return found;
}
