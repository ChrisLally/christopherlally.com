// Distance to a line in dots, so every cable keeps its weight at any depth.
// Returns how far along the line the nearest point is in y.
vec2 lineDistance(vec2 p, vec2 a, vec2 b) {
  vec2 v = (b-a)/cellSize;
  vec2 q = (p-a)/cellSize;
  float h = clamp(dot(q,v)/dot(v,v),0.0,1.0);
  return vec2(length(q-v*h),h);
}

// The road runs away from the viewer and to the right, toward downtown.
// Bridge coordinates: along the road, height, across it toward the viewer.
vec2 along;
const vec3 tower = vec3(-23.0,0.0,107.0);
const float mainSpan = 159.0;
const float mastHeight = 70.0;
const float deck = 14.0;
const float halfRoad = 14.0;
const float roadEnd = 510.0; // where the road reaches the far bank

vec3 toBridge(vec3 p) {
  return vec3(dot(p.xz,along),p.y,dot(p.xz,vec2(along.y,-along.x)));
}

vec3 fromBridge(vec3 q) {
  return tower+vec3(q.x*along.x+q.z*along.y,q.y,q.x*along.y-q.z*along.x);
}

// Screen position of a point on the bridge, with its depth.
vec3 project(vec3 q, vec3 ro) {
  vec3 p = fromBridge(q)-ro;
  return vec3(p.xy/p.z,p.z);
}

void strand(vec3 ro, vec3 rd, vec3 from, vec3 to, vec3 color, float weight, inout float depth, inout vec4 paint) {
  vec3 a = project(from,ro);
  vec3 b = project(to,ro);
  vec2 d = lineDistance(rd.xy,a.xy,b.xy);
  float z = 1.0/mix(1.0/a.z,1.0/b.z,d.y);
  float cover = (1.0-smoothstep(0.22,0.84,d.x))*weight;
  if (to.x==roadEnd) {
    float alongRoad = mix(from.x/a.z,to.x/b.z,d.y)*z;
    cover *= 1.0-smoothstep(mainSpan+65.0,roadEnd,alongRoad);
  }
  if (cover>0.0 && z<depth+0.8) paint = mix(paint,vec4(color,0.99),cover);
}

// Each tower is an inverted Y straddling the road: one leg stands in front of
// the deck and the other behind it.
bool pylon(vec3 o, vec3 v, float s, inout float depth, inout vec4 paint) {
  bool beacon = false;
  float flood = lampAt(0.12,noonX);
  float lightSide = mix(sideOf(bodies.z,noonX),sideOf(bodies.x,noonX),daylight);
  for (int i=0; i<2; i++) {
    float t = (s+(i==0 ? -1.7 : 1.7)-o.x)/v.x;
    if (t<=0.0 || t>=depth) continue;
    float y = o.y+t*v.y;
    float w = o.z+t*v.z;
    if (y<0.0 || y>mastHeight) continue;
    float spread = y<deck ? mix(6.0,17.6,y/deck) : 17.6*max(0.0,1.0-(y-deck)/32.0);
    // Keep the front of the narrow mast at least one projected dot wide.
    float column = w*v.x/(cellSize.x*t);
    float wide = max(0.62*cellSize.x*t,y>46.0 ? mix(2.7,0.7,(y-46.0)/24.0) : 1.75);
    float side = (abs(w)-spread)*(spread>0.0 ? sign(w) : 1.0);
    if (spread==0.0) side = w;
    bool leg = abs(side)<wide || (y>40.0 && abs(w)<spread);
    bool center = i==0 && column>=-0.5 && column<0.5;
    if (y>46.0 && center) leg = true;
    bool footing = y<4.0 && abs(w)<10.5;
    if (!leg && !footing) continue;
    float facing = side/wide*lightSide;
    vec3 shade = mix(vec3(0.24,0.40,0.78),vec3(0.42,0.56,0.80),daylight);
    vec3 face = mix(vec3(0.58,0.64,0.80),vec3(1.0,0.98,0.93),max(daylight,flood*0.92));
    face = mix(face,vec3(1.0,0.80,0.66),0.45*twilight*daylight);
    vec3 c = mix(shade,face,smoothstep(-0.9,0.1,facing));
    if (i==1) c = shade*0.85;
    if (y<deck) c *= vec3(0.46,0.62,0.88);
    if (footing) c = vec3(0.30,0.42,0.63)*(0.75+0.35*daylight);
    depth = t;
    paint = vec4(c,1.0);
    // The next row clears the mast, so this dot is the cap itself.
    beacon = center && y + cellSize.y*t > mastHeight;
  }
  return beacon;
}

void traffic(vec3 ro, vec3 rd, float depth, inout vec4 paint);

void bridge(vec3 ro, vec3 rd, inout float depth, inout vec4 paint) {
  vec4 bank = paint;
  vec3 o = toBridge(ro-tower);
  vec3 v = toBridge(rd);
  // Road surface, its shaded edge girder and the underside seen in the water.
  float face = ro.y>deck ? deck : deck-3.0;
  float t = (face-ro.y)/rd.y;
  vec3 q = o+v*t;
  bool road = false;
  if (t>0.0 && t<depth && abs(q.z)<halfRoad && q.x>-90.0 && q.x<roadEnd) {
    depth = t;
    paint = vec4(mix(vec3(0.10,0.15,0.31),vec3(0.20,0.28,0.44),daylight),0.90);
    if (ro.y<deck) paint.rgb *= 0.6;
    road = ro.y>deck;
  }
  t = (halfRoad-o.z)/v.z;
  q = o+v*t;
  if (t>0.0 && t<depth && q.y<deck+0.4 && q.y>deck-3.4 && q.x>-90.0 && q.x<roadEnd) {
    depth = t;
    road = false;
    paint = vec4(mix(vec3(0.22,0.32,0.56),vec3(0.36,0.50,0.70),daylight),0.95);
  }
  bool nearBeacon = pylon(o,v,0.0,depth,paint);
  bool farBeacon = pylon(o,v,mainSpan,depth,paint);

  // One unbroken center line, a single dot wide.
  if (road) strand(ro,rd,vec3(-85.0,deck,0.0),vec3(330.0,deck,0.0),mix(vec3(0.86,0.72,0.46),amber,lampAt(0.1,noonX)),0.62,depth,paint);

  float rail = lampAt(0.1,noonX);
  vec3 railing = mix(vec3(0.86,0.93,1.0),ice,rail);
  strand(ro,rd,vec3(-70.0,deck+0.6,-halfRoad),vec3(roadEnd,deck+0.6,-halfRoad),railing*vec3(0.78,0.86,0.96),0.75,depth,paint);
  strand(ro,rd,vec3(-70.0,deck+0.6,halfRoad),vec3(roadEnd,deck+0.6,halfRoad),railing,1.0,depth,paint);
  strand(ro,rd,vec3(-70.0,deck-3.2,halfRoad),vec3(roadEnd,deck-3.2,halfRoad),railing*vec3(0.52,0.66,0.88),0.9,depth,paint);

  // Over the river, two planes of stays fan to the edges of the deck. Behind
  // each mast a single plane runs down to the median.
  // They thin out over the deck so the road stays readable behind them.
  float veil = (road ? 0.34 : 1.0)*(1.0-0.18*portrait);
  vec3 near = mix(vec3(0.74,0.86,1.0),vec3(0.95,0.98,1.0),daylight);
  for (int m=0; m<2; m++) {
    float s = float(m)*mainSpan;
    float over = m==0 ? 1.0 : -1.0;
    // Perspective packs the far fan into a few columns of dots. Keep the
    // outer cables distinct and let the concrete legs show through.
    int stays = m==0 ? 9 : 3;
    float cable = m==0 ? veil : 0.68*veil;
    for (int i=0; i<stays; i++) {
      float k = float(i)/float(stays-1);
      vec3 top = vec3(s,mix(48.0,67.5,k),0.0);
      float foot = mix(17.0,73.0,k);
      strand(ro,rd,top,vec3(s+over*foot,deck+0.8,-halfRoad),near*vec3(0.50,0.66,0.92),0.55*cable,depth,paint);
      // The foreground backstays cross the far lanes to reach the median.
      // Keep their full weight over the asphalt all the way to the anchor.
      float backstay = m==0 ? 1.0 : cable;
      strand(ro,rd,top,vec3(s-over*foot,deck,0.0),near*vec3(0.80,0.88,0.98),0.92*backstay,depth,paint);
      strand(ro,rd,top,vec3(s+over*foot,deck+0.8,halfRoad),near,cable,depth,paint);
    }
  }
  if ((nearBeacon || farBeacon) && ro.y>0.0)
    paint = vec4(1.0,0.12,0.06,mix(0.55,0.84+0.16*sin(time*3.0),rail));
  if (road) traffic(ro,rd,depth,paint);
  // Lose the last few dots of the approach in the bank.
  if (depth < 100000.0)
    paint = mix(paint,bank,smoothstep(roadEnd-95.0,roadEnd,(o+v*depth).x));
}
