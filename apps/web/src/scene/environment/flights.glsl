// Flock position, direction and count, then tangent and spacing.
uniform vec4 flock[2];
// Aircraft x, midline, direction and slope, then arc height, scale and bank.
uniform vec4 plane[2];

vec4 flights(vec2 uv, vec4 skyDot) {
  if (uv.y < 0.55) return skyDot;
  // The sky leaves the discs clear. Flights still draw in front of them.
  bool onDisc = skyDot.a == 0.0;
  if (flock[0].z != 0.0) {
    vec2 p = (uv - flock[0].xy) * ascii_samples;
    p.x *= flock[0].z;
    if (p.x > -28.0 && p.x < 13.0 && abs(p.y) < 28.0) {
      float day = dayAt(uv);
      float visible = smoothstep(0.08, 0.42, day) * (1.0 - 0.26 * day);
      // Stagger the flock along its diagonal while keeping wings horizontal.
      vec2 heading = normalize(flock[1].xy * ascii_samples);
      vec2 side = vec2(-heading.y,heading.x);
      float bird = 0.0;
      for (int i = 0; i < 5; i++) {
        float k = float(i);
        if (k >= flock[0].w) break;
        float phase = 2.4*k + time*(0.8 + 0.07*k);
        vec2 q = p + heading*(flock[1].z*k + sin(phase))
                   + side*((mod(k,2.0)-0.5)*flock[1].w*k + 1.6*cos(phase));
        // Each pair of wings settles into a glide between beats.
        float beat = sin(time*12.0 + k*1.7) * smoothstep(-0.6,0.5,sin(phase));
        float wing = abs(q.x) * (0.52 + 0.74*beat);
        float shape = max(abs(q.x)*0.37, abs(q.y-wing));
        bird = max(bird, 1.0-smoothstep(0.32,1.06,shape));
      }
      skyDot = mix(skyDot, vec4(0.025,0.04,0.10,1.0), bird*visible);
    }
  }
  if (plane[0].z != 0.0) {
    // Evaluate the route at each column so the fading trail follows the turn.
    float arc = 4.0*plane[1].x*uv.x*(1.0-uv.x);
    float pathY = plane[0].y + (uv.x-0.5)*plane[0].w + arc;
    vec2 grid = ascii_samples/plane[1].y;
    float tail = (plane[0].x-uv.x)*plane[0].z*grid.x;
    float height = (uv.y-pathY)*grid.y;
    float dy = abs(height);
    if (tail > -4.0 && tail < 19.0 && dy < 2.6) {
      float day = dayAt(uv);
      float trail = smoothstep(3.4,5.0,tail) * (1.0-smoothstep(5.0,19.0,tail));
      trail *= 1.0-smoothstep(0.1,0.82+0.03*tail,dy);
      vec3 vapor = onDisc ? vec3(0.36,0.40,0.48) : vec3(0.92,0.95,1.0);
      skyDot = mix(skyDot, vec4(vapor,0.94), trail*mix(0.14,0.65,day));
      // Low side view. The fin stays above the cabin in both directions,
      // and only the nearer wing projects below the fuselage.
      float body = length(vec2(max(abs(tail)-2.75,0.0),height));
      float fin = max(abs(tail-2.35-0.48*height),abs(height-0.72)-0.65);
      float wingY = height/(1.0+0.32*plane[1].z);
      float wing = max(abs(tail+0.55+0.86*wingY),abs(wingY+0.68)-0.55);
      float dotMask = 1.0-smoothstep(0.24,0.96,min(body,min(fin,wing)));
      float shade = smoothstep(-0.75,0.28,height);
      vec3 hull = mix(vec3(0.26,0.35,0.51),vec3(1.0),shade);
      hull *= mix(0.65,1.0,day);
      if (onDisc) hull = vec3(0.06,0.07,0.12);

      // One visible wingtip light and a brief white strobe at the tail.
      vec3 light = plane[0].z > 0.0 ? vec3(0.14,1.0,0.56) : vec3(1.0,0.18,0.09);
      float tip = smoothstep(0.50,1.12,-wingY) * (1.0-smoothstep(0.4,0.95,wing));
      float flash = pow(max(0.0,cos(time*4.8)),24.0);
      vec3 aircraft = mix(hull,light,tip*(1.0-day));
      aircraft = mix(aircraft,vec3(1.0),flash*smoothstep(2.25,3.0,tail)*(1.0-day));
      if (onDisc && dotMask > 0.0) skyDot.rgb = aircraft;
      skyDot = mix(skyDot,vec4(aircraft,1.0),dotMask);
    }
  }
  return skyDot;
}
