uniform vec4 lanes; // one random starting phase per lane, stable for this visit

uniform vec4 cars[14]; // normalized progress in each lane, negative for empty slots

void traffic(vec3 ro, vec3 rd, float depth, inout vec4 paint) {
  const vec3 finishes[8] = vec3[8](
    vec3(0.98,0.98,1.00), vec3(0.98,0.22,0.14), vec3(0.20,0.62,1.00), vec3(0.98,0.68,0.12),
    vec3(0.68,0.77,0.88), vec3(0.10,0.76,0.65), vec3(0.95,0.94,0.86), vec3(0.44,0.48,0.62)
  );
  for (int i=0; i<4; i++) {
    float lane = i<2 ? -10.4+5.2*float(i) : -5.2*float(i-2)+10.4;
    for (int j=0; j<14; j++) {
      float place = cars[j][i];
      if (place<0.0) continue;
      float seed = randAt(vec2(float(j),lanes[i] * 100.0));
      float x = place*(roadEnd+90.0)-85.0;
      float weight = 1.0-smoothstep(roadEnd-60.0,roadEnd,x);
      if (weight<=0.0) continue;
      // Keep distant cars clear of the pale railings as the road narrows.
      float distant = smoothstep(mainSpan,350.0,x);
      float track = lane * (1.0-0.32*distant);
      vec3 a = project(vec3(x-2.6,deck+0.7,track),ro);
      vec3 b = project(vec3(x+2.6,deck+0.7,track),ro);
      if (a.z<1.0 || a.z>depth+1.5+0.00014*a.z*a.z) continue;
      float scale = 1.0/(cellSize.x*a.z);
      float wide = max(0.53+0.13*distant,0.92*scale);
      vec2 car = lineDistance(rd.xy,a.xy,b.xy);
      if (car.x>wide+2.0) continue;

      // Keep the finish fixed to the car. A darker windshield separates
      // the roof and hood when there are enough dots to show both.
      vec3 body = finishes[int(fract(seed * 19.3) * 8.0)];
      body *= 1.0+0.24*distant*daylight;
      float front = i<2 ? car.y : 1.0-car.y;
      float glass = smoothstep(0.45,1.1,scale)*(1.0-smoothstep(0.04,0.22,abs(front-0.32)));
      body = mix(body,vec3(0.19,0.32,0.49),0.72*glass);
      float lights = 1.0-smoothstep(-5.0+seed*5.0,5.0+seed*5.0,lampAltitude);
      float shape = 1.0-smoothstep(wide-0.24,wide+0.32,car.x);
      paint = mix(paint,vec4(body*mix(1.0,0.24,lights),0.98),weight*shape);

      // Both sets of lamps face the viewer at the near end of each car.
      // The pair converges into a single point as the road recedes.
      // Running lights stay faintly visible after the headlights dim.
      float lamps = mix(i<2 ? 0.16 : 0.04,1.0,lights);
      vec2 offset = (rd.xy-a.xy)/cellSize;
      vec2 pair = (project(vec3(x-2.6,deck+0.7,track+0.88),ro).xy-a.xy)/cellSize;
      float dist = min(length(offset-pair),length(offset+pair));
      vec3 lamp = i<2 ? vec3(1.75,1.47,1.02) : vec3(2.05,0.12,0.04);
      float core = 1.0-smoothstep(0.27,1.03,dist);
      float halo = 0.22*exp(-1.25*dist*dist);
      paint.rgb = mix(paint.rgb,lamp,core*lamps*weight) + lamp*halo*lights*weight;
      paint.a = mix(paint.a,1.0,core*lamps*weight);
    }
  }
}
