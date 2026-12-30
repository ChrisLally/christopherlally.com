vec4 city(vec2 p, vec4 paint) {
  // Keep the skyline on the bridge camera axis so the Prudential clears
  // the far pylon. Beyond downtown, expose the foothills on the right.
  float cityX = originX + p.x*cityScale/aspect;
  float trees = 1.0-mix(smoothstep(0.36,0.51,cityX),smoothstep(0.45,0.62,p.x),portrait);
  vec2 cell = floor(p/stepSize);
  float light = randAt(cell);
  // Groups of three panes share a switch but keep individual reflections.
  float tenant = randAt(vec2(floor(cell.x/3.0), cell.y) + 17.0);
  float officeLight = officeAt(tenant, noonX) * (0.77 + 0.23*light);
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
    vec3 wall = mix(mix(vec3(0.13,0.17,0.32),vec3(0.48,0.29,0.43),seed),mix(vec3(0.30,0.42,0.60),vec3(0.70,0.50,0.46),seed),daylight);
    if (fract(u)<0.26 || i==1) wall *= 0.62;
    wall += vec3(0.12,0.13,0.14)*daylight*(fract(u)<0.26 ? 0.35 : 1.0);
    if (i==0) wall = mix(wall,paint.rgb,0.16);
    paint = vec4(wall,0.79);
    if (i==0 && fract(u)>0.2 && mod(cell.y,2.0)==0.0 && light>0.25) {
      paint = mix(paint,vec4(officeTint,0.95),officeLight);
    } else if (i==1 && fract(u)>0.14 && light>0.65) {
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
    vec3 glass = reflection * (side ? vec3(0.32,0.46,0.65) : vec3(0.48,0.78,1.02));
    glass += vec3(0.41,0.22,0.10)*twilight*(side ? 0.3 : 1.0)*smoothstep(0.1,0.39,p.y);
    if (abs(h+0.12)<0.10) glass *= 0.42;
    if (mod(cell.y,4.0)<1.0) glass *= 0.68;
    if (mod(cell.y,3.0)==1.0 && light>0.36) glass = mix(glass,coolPane,officeLight*0.8);
    if (roof-p.y<stepSize.y) glass += reflection*0.42;
    paint = vec4(glass,0.93);
  }

  // Prudential Tower. Count from the roof so the three bands remain
  // distinct even on a short screen with only a few rows at the top.
  float offset = p.x-0.405;
  float x = abs(offset);
  if (x<0.052 && p.y<0.356) {
    float row = floor((0.356-p.y)/stepSize.y);
    float column = floor((offset+0.052)/stepSize.x);
    bool side = offset>0.027;
    bool rib = mod(column,4.0)==0.0 || x>0.052-stepSize.x;
    vec3 metal = mix(vec3(0.32,0.37,0.48),vec3(0.77,0.81,0.84),daylight);
    vec3 wall = mix(vec3(0.09,0.13,0.25),vec3(0.25,0.35,0.46),daylight);
    if (rib) wall = metal;
    else if (mod(row,3.0)!=0.0) {
      float suite = randAt(vec2(floor(column/4.0),row)+31.0);
      vec3 pane = mix(warmPane,coolPane,step(0.65,fract(suite*9.1)));
      // Blinds break up the grid without switching individual panes.
      float blinds = mix(0.14,1.0,smoothstep(0.06,0.38,light));
      float intensity = mix(0.52,1.0,fract(suite*5.7));
      wall = mix(wall,pane,officeAt(suite,noonX)*blinds*intensity);
    }
    if (row==2.0) wall = vec3(0.09,0.12,0.21);
    if (row==1.0) wall = mix(metal*0.55,coolPane*0.78,lampAt(0.08,noonX))*(rib ? 0.48 : 1.0);
    if (row==0.0) {
      float crown = 1.0-smoothstep(2.0,6.0,lampAltitude);
      wall = mix(metal,vec3(1.55,1.25,0.79),crown);
    }
    paint = vec4(wall*(side ? 0.65 : 1.0),0.95);
  }
  if (x<0.029 && p.y>=0.356 && p.y<0.375)
    paint = vec4(vec3(0.38,0.43,0.54)*(offset>0.01 ? 0.65 : 1.0),0.88);
  if (p.y>=0.375 && p.y<0.462 && x<stepSize.x*0.5) {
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
    vec3 stone = mix(vec3(0.42,0.29,0.35),vec3(0.80,0.72,0.64),daylight);
    if (light>0.72) stone = mix(stone,warmPane,officeLight);
    if (p.y>0.251) stone = mix(stone*1.4,warmPane,lampAt(0.05,noonX));
    paint = vec4(stone,0.94);
  }
  if (d<0.007 && p.y>0.29 && p.y<0.33) paint = vec4(mix(ice*0.7,ice,lampAt(0.05,noonX)),1.0);

  // Esplanade treetops and lamps visible through the spans.
  if (p.y<(0.066+0.015*snoise(vec2(p.x*31.0,0.0)))*trees) paint = vec4(0.07,0.13,0.24,0.86);
  if (abs(p.y-0.028)<stepSize.y*0.52 && light>0.51 && trees>light*0.65) paint = mix(paint,vec4(warmPane,0.95),lampAt(0.2*light,noonX));
  return paint * vec4(0.80,0.80,0.89,0.91);
}
