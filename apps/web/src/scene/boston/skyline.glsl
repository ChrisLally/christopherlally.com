// Mostly glass and blue steel, with a little weathered brick and limestone.
vec3 facade(float seed) {
  float kind = fract(seed*13.7);
  if (kind<0.24) return vec3(0.82,0.53,0.45);
  if (kind<0.44) return vec3(0.95,0.80,0.66);
  if (kind<0.74) return vec3(0.16,0.44,0.94);
  return vec3(0.30,0.55,0.88);
}

vec4 city(vec2 p, vec4 paint) {
  vec4 open = paint;
  float sunSide = sideOf(bodies.x,noonX);
  // Keep the skyline on the bridge camera axis so the Prudential clears
  // the far pylon.
  float cityX = originX + p.x*cityScale/aspect;
  vec2 cell = floor(p/stepSize);
  float light = randAt(cell);
  // Groups of three panes share a switch but keep individual reflections.
  float tenant = randAt(vec2(floor(cell.x/3.0), cell.y) + 17.0);
  float officeLight = officeAt(tenant) * (0.77 + 0.23*light);
  vec3 officeTint = mix(warmPane, coolPane, step(0.63, fract(tenant*9.1)));
  // Two staggered rows of Back Bay offices and brick apartment blocks.
  for (int i=0; i<2; i++) {
    float u = p.x * (i==0 ? 18.0 : 27.0) + 0.36;
    float seed = randAt(vec2(floor(u),float(i)));
    float roof = i==0 ? 0.15 + seed*0.123 : 0.092 + seed*0.09;
    float block = floor(u)/(i==0 ? 18.0 : 27.0);
    float taper = mix(smoothstep(0.34,0.505,originX+block*cityScale/aspect),
                      smoothstep(0.42,0.66,block),portrait);
    roof *= 1.0-taper;
    // A few setback mechanical rooms break up the distant roofline.
    if (p.y > roof) {
      if (i==0 && seed>0.48 && taper<0.2 && abs(fract(u)-0.56)<0.21 && p.y<roof+0.015)
        paint = vec4(mix(vec3(0.14,0.18,0.31),vec3(0.38,0.44,0.54),daylight),0.74);
      continue;
    }
    bool side = fract(u)<0.26;
    vec3 dark = mix(vec3(0.13,0.17,0.32),vec3(0.48,0.29,0.43),seed);
    if (side || i==1) dark *= 0.62;
    // The narrow left face catches the morning and the wide one the afternoon.
    // Both brighten toward the roof, where less haze lies in front of them.
    float facing = 0.5+0.5*(side ? -sunSide : sunSide);
    vec3 lit = facade(seed+0.31*float(i))*(side ? mix(0.40,1.05,facing) : mix(0.82,1.12,facing));
    lit *= mix(0.84,1.10,clamp(p.y/max(roof,stepSize.y),0.0,1.0))*(i==0 ? 1.0 : 0.95);
    if (mod(cell.y,3.0)==0.0) lit *= 0.80;
    // Distance lends every block some of the color of the sky around it.
    vec3 air = atmosphere(vec2(cityX,shore+0.12),0.12);
    lit = mix(lit,air*vec3(0.72,0.84,1.0),0.12);
    vec3 wall = mix(dark,lit,daylight);
    if (i==0) wall = mix(wall,paint.rgb,0.16);
    paint = vec4(wall,mix(0.79,0.92,daylight));
    if (i==0 && fract(u)>0.2 && mod(cell.y,2.0)==0.0 && light>0.16) {
      paint = mix(paint,vec4(officeTint,0.95),officeLight);
    } else if (i==1 && fract(u)>0.14 && light>0.54) {
      float room = windowAt(randAt(cell+17.0),noonX);
      paint = mix(paint,vec4(warmPane,0.95),room);
    }
  }

  // Hancock's slanted glass roof, dark notch and sunset-facing facet.
  float h = (p.x+0.185)/0.061;
  float roof = 0.396 - 0.036*abs(h-0.33);
  if (abs(h)<1.0 && p.y<roof) {
    // The two glass faces catch different parts of the sky.
    bool side = h>0.33;
    float sampleX = cityX + (side ? 0.16 : -0.05);
    vec3 reflection = atmosphere(vec2(sampleX,shore+p.y*cityScale),p.y*1.8);
    vec3 glass = reflection * (side ? mix(vec3(0.32,0.46,0.65),vec3(0.42,0.72,1.02),daylight) : mix(vec3(0.48,0.78,1.02),vec3(0.72,1.06,1.26),daylight));
    glass += vec3(0.41,0.22,0.10)*twilight*(side ? 0.3 : 1.0)*smoothstep(0.1,0.39,p.y);
    if (abs(h+0.12)<0.10) glass *= 0.42;
    if (mod(cell.y,4.0)<1.0) glass *= 0.68;
    if (mod(cell.y,3.0)==1.0 && light>0.36) glass = mix(glass,coolPane,officeLight*0.8);
    if (roof-p.y<stepSize.y) glass += reflection*0.42;
    paint = vec4(glass,0.93);
  }

  // Prudential Tower. Two pale slabs hold a band of glass above a recessed
  // neck, so the lower slab reads as a lip as wide as the shaft below. Count
  // from the roof to keep every layer distinct, and out from the mast so the
  // tower faces us squarely with the same number of dots on either side.
  float grid = originX*ascii_samples.x-0.5;
  float x = abs(round(p.x/stepSize.x+grid)-round(0.405/stepSize.x+grid));
  float reach = floor(0.052/stepSize.x);
  float row = floor((0.356-p.y)/stepSize.y);
  float inset = row==3.0 ? 1.0 : 0.0;
  if (x<=reach-inset && p.y<0.356) {
    bool rib = x==reach;
    vec3 metal = mix(vec3(0.32,0.37,0.48),vec3(0.88,0.94,1.00),daylight);
    vec3 wall = mix(vec3(0.09,0.13,0.25),vec3(0.22,0.46,0.74),daylight);
    if (rib) wall = metal;
    else if (mod(row,3.0)!=0.0) {
      float suite = randAt(vec2(step(0.405,p.x),row)+31.0);
      vec3 pane = mix(warmPane,coolPane,step(0.65,fract(suite*9.1)));
      // Blinds break up the grid without switching individual panes.
      float blinds = mix(0.14,1.0,smoothstep(0.06,0.38,light));
      float intensity = mix(0.52,1.0,fract(suite*5.7));
      wall = mix(wall,pane,officeAt(suite)*blinds*intensity);
    }
    // Louvered mechanical floors divide the shaft into five equal blocks.
    // From across the river they are only a shade deeper than the glass.
    if (mod(row,6.0)==2.0 && !rib) wall = mix(vec3(0.07,0.10,0.20),vec3(0.16,0.34,0.57),daylight);
    float crown = 1.0-smoothstep(2.0,6.0,lampAltitude);
    if (row==3.0) wall = mix(vec3(0.07,0.10,0.18),vec3(0.11,0.22,0.38),daylight);
    if (row==1.0) wall = mix(vec3(0.16,0.34,0.56),coolPane*0.78,lampAt(0.08,noonX));
    if (row==0.0) wall = mix(metal,vec3(1.55,1.25,0.79),crown);
    if (row==2.0) wall = mix(metal,vec3(0.74,0.62,0.46),crown);
    paint = vec4(wall,0.95);
  }
  if (x<=floor(0.029/stepSize.x) && p.y>=0.356 && p.y<0.375)
    paint = vec4(0.34,0.39,0.50,0.88);
  if (p.y>=0.375 && p.y<0.462 && x==0.0) {
    float height = (p.y-0.375)/0.087;
    vec3 mast = mix(ice*1.22,vec3(0.22,0.27,0.37),daylight);
    paint = vec4(mast,mix(0.98,0.71,height));
    if (p.y>0.462-stepSize.y || abs(p.y-0.407)<stepSize.y*0.5) {
      float pulse = 0.5+0.5*sin(time*3.0);
      paint = vec4(vec3(1.0,0.12,0.08)*(0.65+0.55*pulse),0.76+0.24*pulse);
    }
  }

  // The Old Hancock's stepped limestone crown and weather beacon.
  float d = abs(p.x+0.053);
  if (d<0.039 && p.y<0.255 + 0.013*floor((0.039-d)*105.0)) {
    vec3 stone = mix(vec3(0.42,0.29,0.35),vec3(0.94,0.83,0.71),daylight);
    if (light>0.72) stone = mix(stone,warmPane,officeLight);
    if (p.y>0.251) stone = mix(stone*1.4,warmPane,lampAt(0.05,noonX));
    paint = vec4(stone,0.94);
  }
  if (d<0.007 && p.y>0.29 && p.y<0.33) paint = vec4(mix(ice*0.7,ice,lampAt(0.05,noonX)),1.0);
  // Daylight cuts through the haze on the buildings, not the sky behind them.
  if (paint==open) return paint*haze;
  return paint*mix(haze,vec4(0.82,0.82,0.88,0.95),daylight);
}
