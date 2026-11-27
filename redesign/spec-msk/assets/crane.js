/* Parametric all-terrain crane. Distances are in model metres. */
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (a, b, t) => a + (b - a) * t;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map(v => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const smooth = (a, b, t) => { const k = clamp((t-a)/(b-a)); return k*k*(3-2*k); };
const center = points => mul(points.reduce(add, [0, 0, 0]), 1 / points.length);
const tau = Math.PI * 2;
const basis = (position = [0, 0, 0], x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1]) =>
  [x[0],x[1],x[2],0, y[0],y[1],y[2],0, z[0],z[1],z[2],0, ...position,1];
const world = (m, p, w = 1) => [
  m[0]*p[0] + m[4]*p[1] + m[8]*p[2] + m[12]*w,
  m[1]*p[0] + m[5]*p[1] + m[9]*p[2] + m[13]*w,
  m[2]*p[0] + m[6]*p[1] + m[10]*p[2] + m[14]*w
];

function material(rgb, shine = 0.12) {
  return [...rgb.match(/../g).map(v => parseInt(v, 16) / 255), shine];
}
const paint = {
  yellow: material('efb321', .38), gold: material('d99619', .34), edge: material('f8cf53', .40),
  rubber: material('272a2c', .08), tread: material('313437', .09), black: material('1b2024', .12),
  frame: material('343a3e', .24), steel: material('555e63', .36), darkSteel: material('41484c', .40),
  silver: material('a5afb0', .59), bright: material('dbe3df', .75), chrome: material('b9c8ca', .88),
  window: material('587784', .98), glassLight: material('7895a1', .93), glassDark: material('334b59', .83),
  red: material('b74330', .27), orange: material('eb931e', .50), ivory: material('ebe9dc', .29),
  lamp: material('fff4d0', .64), cargo: material('566973', .31)
};

function group(name) { return {name, faces: [], matrix: basis(), visible: true}; }

function face(g, points, m, outward, normals) {
  let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  if (dot(n, outward) < 0) n = mul(n, -1);
  g.faces.push({points, n, m, normals, center: center(points)});
}

function solid(g, lower, upper, m) {
  const midpoint = center([...lower, ...upper]);
  for (const ring of [lower, upper]) face(g, ring, m, sub(center(ring), midpoint));
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length;
    const points = [lower[i], lower[j], upper[j], upper[i]];
    face(g, points, m, sub(center(points), midpoint));
  }
}

function box(g, x, y, z, dx, dy, dz, m) {
  const row = h => [[x,h,z],[x+dx,h,z],[x+dx,h,z+dz],[x,h,z+dz]];
  solid(g, row(y), row(y+dy), m);
}

// A folded plate catches a narrow band of light around the upper and lower edges.
function cast(g, x, y, z, dx, dy, dz, m, bevel = .055) {
  const b = Math.min(bevel, dx/5, dy/4, dz/5);
  const ring = (height, inset) => {
    const x0=x+inset, x1=x+dx-inset, z0=z+inset, z1=z+dz-inset;
    return [[x0+b,height,z0],[x1-b,height,z0],[x1,height,z0+b],[x1,height,z1-b],
      [x1-b,height,z1],[x0+b,height,z1],[x0,height,z1-b],[x0,height,z0+b]];
  };
  const rings=[ring(y,b*.55),ring(y+b,0),ring(y+dy-b,0),ring(y+dy,b*.55)];
  const midpoint=[x+dx/2,y+dy/2,z+dz/2];
  face(g,rings[0],m,[0,-1,0]); face(g,rings[3],m,[0,1,0]);
  for(let k=0;k<3;k++) for(let i=0;i<8;i++) {
    const j=(i+1)%8, points=[rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]];
    face(g,points,m,sub(center(points),midpoint));
  }
}

function profile(g, polygon, near, far, m) {
  const rim = z => polygon.map(([x,y])=>[x,y,z]);
  solid(g,rim(near),rim(far),m);
}

function cylinder(g, from, to, r0, r1, m, count = 12, rounded = true) {
  const axis=unit(sub(to,from)), ref=Math.abs(axis[1])>.8?[1,0,0]:[0,1,0];
  const h=unit(cross(axis,ref)), v=cross(h,axis);
  const normals=[], near=[], far=[];
  const rSlope=(r0-r1)/(Math.hypot(...sub(to,from))||1);
  for(let i=0;i<count;i++) {
    const a=tau*i/count, n=add(mul(h,Math.cos(a)),mul(v,Math.sin(a)));
    normals.push(unit(add(n,mul(axis,rSlope))));
    near.push(add(from,mul(n,r0))); far.push(add(to,mul(n,r1)));
  }
  face(g,near,m,mul(axis,-1)); face(g,far,m,axis);
  for(let i=0;i<count;i++){
    const j=(i+1)%count;
    face(g,[near[i],near[j],far[j],far[i]],m,add(normals[i],normals[j]),
      rounded?[normals[i],normals[j],normals[j],normals[i]]:undefined);
  }
}

function pipe(g, path, radius, m, sides = 7) {
  for(let i=1;i<path.length;i++) cylinder(g,path[i-1],path[i],radius,radius,m,sides);
}

function plate(g, coords, z, m) {
  face(g,coords.map(([x,y])=>[x,y,z]),m,[0,0,Math.sign(z)||1]);
}

function hazard(g, x, y, z, w, h, m = paint.red) {
  plate(g,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],z,paint.ivory);
  // Clip each diagonal to the border of the reflector panel.
  const step=h*.83;
  function clip(poly, limit, keepRight) {
    const result=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i],b=poly[(i+1)%poly.length],da=a[0]-limit,db=b[0]-limit;
      if(keepRight?da>=0:da<=0) result.push(a);
      if(da*db<0) result.push([limit,mix(a[1],b[1],da/(da-db))]);
    }
    return result;
  }
  for(let t=-h;t<w;t+=step*1.65) {
    let poly=[[t,0],[t+step*.7,0],[t+step*.7+h*.70,h],[t+h*.70,h]];
    poly=clip(clip(poly,0,true),w,false);
    if(poly.length>=3) plate(g,poly.map(p=>[x+p[0],y+p[1]]),z+Math.sign(z)*.006,m);
  }
}

function wheel(g,x,side) {
  const y=.745, z=side*1.18;
  // Revolved tyre shoulder, stepped rim, ten studs and four concentric register rings.
  const sections=[[-.24,.565],[-.19,.69],[-.125,.738],[.115,.738],[.185,.7],[.245,.57]];
  for(let i=1;i<sections.length;i++) {
    const [a,ra]=sections[i-1],[b,rb]=sections[i];
    cylinder(g,[x,y,z+a*side],[x,y,z+b*side],ra,rb,paint.rubber,32);
  }
  for(let k=0;k<27;k++) {
    const angle=tau*k/27, w=.014, a0=angle-w, a1=angle+w;
    const shoulder=(a,depth,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+depth*side];
    const n=[Math.cos(angle),Math.sin(angle),0];
    face(g,[shoulder(a0,-.123,.743),shoulder(a1,-.123,.743),shoulder(a1+.052,.008,.749),shoulder(a0+.052,.008,.749)],paint.tread,n);
    face(g,[shoulder(a0+.052,.008,.749),shoulder(a1+.052,.008,.749),shoulder(a1,.13,.739),shoulder(a0,.13,.739)],paint.tread,n);
  }
  const ring=(inset,r,rNext,m,thick=.026,count=26) =>
    cylinder(g,[x,y,z+inset*side],[x,y,z+(inset+thick)*side],r,rNext,m,count);
  ring(.228,.555,.49,paint.rubber,.032);
  ring(.262,.476,.478,paint.black,.011);
  ring(.275,.412,.413,paint.steel,.018);
  ring(.294,.381,.348,paint.silver,.03);
  ring(.325,.316,.307,paint.darkSteel,.022);
  for(let i=0;i<10;i++) {
    const a=tau*i/10, xx=x+.248*Math.cos(a), yy=y+.248*Math.sin(a);
    cylinder(g,[xx,yy,z+.35*side],[xx,yy,z+.374*side],.029,.03,paint.bright,6,false);
  }
  ring(.347,.191,.168,paint.gold,.043,18);
  ring(.389,.123,.109,paint.steel,.026,12);
}

function upperCab(g) {
  const shape=[[-.13,2.58],[1.70,2.58],[1.91,2.80],[1.74,3.78],[1.47,4.11],[.08,4.11],[-.15,3.86]];
  profile(g,shape,.52,1.51,paint.yellow);
  const side=1.518, contour=[[.04,3.03],[1.64,3.03],[1.76,3.19],[1.58,3.79],[1.42,3.98],[.12,3.98],[.015,3.78]];
  plate(g,contour,side,paint.black);
  plate(g,[[.15,3.13],[.78,3.13],[.78,3.88],[.19,3.88],[.12,3.75]],side+.011,paint.window);
  plate(g,[[.86,3.13],[1.56,3.14],[1.64,3.26],[1.48,3.77],[1.37,3.88],[.86,3.88]],side+.012,paint.glassLight);
  plate(g,[[.86,3.13],[1.24,3.13],[1.50,3.75],[1.42,3.83]],side+.015,paint.window);
  // Sloped front glazing sits in a black weather seal.
  const front=(t,z,bias=0)=>[mix(1.9,1.741,t)+bias,mix(2.87,3.78,t),z];
  face(g,[front(.13,.59,.018),front(.13,1.45,.018),front(.94,1.45,.018),front(.94,.59,.018)],paint.black,[1,.2,0]);
  face(g,[front(.22,.65,.021),front(.22,1.38,.021),front(.87,1.38,.021),front(.87,.65,.021)],paint.window,[1,.2,0]);
  cast(g,.06,4.105,.53,1.4,.095,1.00,paint.gold,.032);
  box(g,.30,2.86,1.525,.23,.045,.032,paint.frame);
  pipe(g,[[.01,3.00,1.53],[.00,3.24,1.55],[.00,3.76,1.55]],.021,paint.silver);
  for(let i=0;i<3;i++) box(g,.03,2.47-i*.12,1.46,.38,.055,.15,paint.darkSteel);
}

function driverCab(g) {
  const shape=[[3.84,1.13],[5.68,1.13],[5.91,1.35],[5.90,1.76],[5.62,2.62],[5.48,2.77],[4.01,2.77],[3.82,2.52]];
  profile(g,shape,-1.26,1.26,paint.yellow);
  const side=1.269;
  plate(g,[[3.94,1.73],[5.62,1.73],[5.71,1.85],[5.47,2.57],[5.36,2.66],[4.04,2.66],[3.94,2.53]],side,paint.black);
  plate(g,[[4.07,1.83],[4.61,1.83],[4.61,2.57],[4.10,2.57],[4.04,2.48]],side+.009,paint.window);
  plate(g,[[4.70,1.83],[5.55,1.83],[5.59,1.91],[5.39,2.50],[5.30,2.57],[4.70,2.57]],side+.01,paint.glassLight);
  plate(g,[[4.70,1.83],[5.03,1.83],[5.26,2.57],[5.07,2.57]],side+.014,paint.window);
  pipe(g,[[4.02,1.67,side+.024],[4.02,1.41,side+.024],[4.12,1.27,side+.024],[5.42,1.27,side+.024],[5.59,1.64,side+.024]],.011,paint.gold,5);
  box(g,4.09,1.60,1.275,.23,.055,.027,paint.frame);
  const front=(t,z,bias=0)=>[mix(5.903,5.620,t)+bias,mix(1.76,2.62,t),z];
  const windshield=(t0,t1,za,zb,m,bias)=>face(g,[front(t0,za,bias),front(t0,zb,bias),front(t1,zb,bias),front(t1,za,bias)],m,[1,.32,0]);
  windshield(.025,.98,-1.18,1.18,paint.black,.012);
  windshield(.105,.89,-1.095,-.038,paint.window,.021);
  windshield(.105,.89,.038,1.095,paint.window,.021);
  for(const side of [-1,1]) {
    face(g,[front(.109,.12*side,.026),front(.109,.51*side,.026),front(.885,.94*side,.026),front(.885,.57*side,.026)], paint.glassLight,[1,.32,0]);
    pipe(g,[front(.16,.97*side,.041),front(.25,.50*side,.040),front(.40,.19*side,.040)],.015,paint.black);
    pipe(g,[[5.28,2.49,1.25*side],[5.61,2.50,1.55*side],[5.61,2.40,1.55*side]],.026,paint.frame);
    cast(g,5.54,2.17,1.55*side-.045,.155,.265,.09,paint.frame,.025);
  }
  cast(g,4.02,2.755,-1.24,1.47,.105,2.48,paint.edge,.033);
  box(g,3.84,1.095,-1.28,2.04,.105,2.56,paint.darkSteel);
  cast(g,5.62,.84,-1.32,.38,.345,2.64,paint.frame,.07);
  // Low radiator grille and paired headlamps in the truck's front fascia.
  box(g,5.907,1.24,-.68,.026,.40,1.36,paint.black);
  for(let i=0;i<5;i++) box(g,5.935,1.28+i*.069,-.65,.026,.02,1.30,paint.steel);
  for(const s of [-1,1]) {
    box(g,5.906,1.27,s*.98-.18,.04,.32,.36,paint.frame);
    box(g,5.954,1.42,s*.98-.145,.032,.106,.29,paint.lamp);
    box(g,5.956,1.30,s*.98-.139,.031,.067,.13,paint.lamp);
    box(g,5.956,1.30,s*.98+.009,.031,.067,.13,paint.orange);
    cylinder(g,[4.27,2.85,s*.92],[4.27,2.905,s*.92],.076,.076,paint.black,10);
    cylinder(g,[4.27,2.905,s*.92],[4.27,3.025,s*.92],.066,.051,paint.orange,12);
  }
  box(g,5.977,.96,-.32,.022,.12,.64,paint.ivory);
}

function chassis(g) {
  for(const z of [-.66,.44]) box(g,-5.62,.65,z,11.22,.63,.22,paint.frame);
  const axles=[-4.37,-2.55,-.72,1.54,3.35];
  for(const x of axles) {
    cylinder(g,[x,.75,-1.2],[x,.75,1.2],.169,.169,paint.darkSteel,12);
    for(const s of [-1,1]) wheel(g,x,s);
  }
  // Continuous frame cap and interrupted aluminium wheel-arch hoods.
  cast(g,-5.66,1.35,-1.29,11.44,.24,2.58,paint.darkSteel,.055);
  cast(g,-5.64,1.58,-1.32,9.55,.17,2.64,paint.steel,.05);
  for(const s of [-1,1]) {
    for(const x of axles) {
      const outer=s*1.45, inner=s*1.13;
      profile(g,[[x-.88,1.33],[x-.74,1.60],[x-.51,1.72],[x+.49,1.72],[x+.78,1.55],[x+.87,1.35],
        [x+.77,1.34],[x+.61,1.50],[x-.64,1.50],[x-.79,1.34]],inner,outer,paint.steel);
    }
    box(g,-5.62,1.63,s*1.36-.035,9.43,.09,.07,paint.gold);
    for(const x of [-5.38,-3.55,-1.78,.24,2.58,3.67])
      box(g,x,1.61,s*1.401-.02,.13,.065,.04,paint.orange);
  }
  cast(g,-1.79,.79,1.18,.36,.57,.23,paint.darkSteel,.025);
  cast(g,.07,.83,1.07,.64,.48,.34,paint.silver,.045);
  for(const x of [.18,.57]) box(g,x,.84,1.40,.036,.44,.026,paint.frame);
  for(let i=0;i<3;i++) box(g,3.65,.87+i*.21,1.31,.38,.065,.17,paint.silver);
  box(g,-5.72,.90,-1.31,.35,.37,2.62,paint.frame);
  for(const s of [-1,1]) box(g,-5.73,1.11,s*.91-.16,.04,.13,.32,paint.red);
  // Walkway embossing, tool lockers and the folding travel support in front of the turret.
  cast(g,1.29,1.74,-1.05,2.32,.32,.97,paint.darkSteel,.065);
  for(let i=0;i<14;i++) box(g,1.46+i*.146,2.055,-.95,.049,.027,.74,paint.steel);
  for(const x of [1.94,2.69,3.42]) {
    cast(g,x,1.755,.30,.65,.05,.94,paint.darkSteel,.018);
    for(let i=0;i<3;i++) for(let j=0;j<5;j++) {
      const a=x+.08+i*.18, z=.38+j*.164;
      face(g,[[a,1.808,z],[a+.06,1.808,z-.03],[a+.12,1.808,z+.045],[a+.064,1.808,z+.071]],paint.silver,[0,1,0]);
    }
  }
  for(const side of [-1,1]) {
    for(const x of [-5.32,-3.91,-3.05,-1.99,-1.11,.07,.58,1.19,2.43,2.99]) {
      const z=side*1.371;
      cylinder(g,[x,1.67,z],[x,1.67,z+side*.02],.026,.024,paint.silver,6,false);
    }
    for(const axle of [-4.37,-2.55,-.72,1.54,3.35]) {
      const x=axle-.80,z=side>0?1.01:-1.41;
      box(g,x,.53,z,.054,.76,.40,paint.rubber);
    }
  }
  pipe(g,[[3.62,1.80,-.75],[3.62,2.20,-.75],[3.53,2.35,-.59],[3.53,2.35,.04],[3.62,2.18,.18],[3.62,1.80,.18]],.054,paint.frame);
  driverCab(g);
  // Slew bearing, service deck and stacked counterweight plates at the rear.
  cylinder(g,[-1.42,1.72,0],[-1.42,1.92,0],1.19,1.19,paint.black,34);
  cylinder(g,[-1.42,1.90,0],[-1.42,2.02,0],1.27,1.24,paint.steel,34);
  cast(g,-5.73,1.99,-1.24,7.46,.31,2.48,paint.gold,.085);
  cast(g,-5.61,2.28,-1.18,4.87,.65,2.36,paint.yellow,.10);
  for(let i=0;i<3;i++) {
    cast(g,-5.84+i*.065,2.37+i*.22,-1.29,1.66-i*.075,.204,2.58, i===1?paint.gold:paint.yellow,.057);
  }
  hazard(g,-5.70,2.41,1.297,1.20,.51);
  for(const s of [-1,1]) {
    cast(g,-4.29,2.46,s>0?.41:-1.16,2.94,.85,.75,paint.yellow,.06);
    box(g,-3.78,2.59,s*1.181-.02,1.34,.485,.04,paint.frame);
    for(let i=0;i<11;i++) box(g,-3.72+i*.116,2.61,s*1.215-.02,.047,.432,.04,paint.steel);
    box(g,-2.34,2.53,s*1.179-.02,.80,.64,.04,paint.gold);
    box(g,-2.29,2.57,s*1.202-.016,.70,.55,.032,paint.yellow);
    box(g,-1.79,2.75,s*1.224-.017,.09,.038,.035,paint.frame);
  }
  cast(g,-4.12,3.30,-1.06,2.42,.13,1.85,paint.gold,.035);
  for(let i=0;i<12;i++) box(g,-3.92+i*.162,3.423,-.75,.058,.021,1.12,paint.frame);
  cylinder(g,[-2.03,3.34,-.91],[-2.03,3.78,-.91],.076,.083,paint.frame,14);
  cylinder(g,[-2.03,3.74,-.91],[-1.92,3.81,-.91],.082,.082,paint.steel,12);
  for(const z of [-.76,.29]) {
    profile(g,[[-5.06,2.69],[-3.65,2.69],[-3.76,3.45],[-4.03,3.79],[-4.44,3.80],[-4.80,3.43]],z,z+.23,paint.gold);
    cylinder(g,[-4.20,3.46,z-.022],[-4.20,3.46,z+.26],.241,.241,paint.steel,22);
    cylinder(g,[-4.20,3.46,z-.029],[-4.20,3.46,z+.27],.132,.132,paint.bright,12);
  }
  // Drum, wound cable and a railing with separate vertical stanchions.
  cylinder(g,[-5.04,3.12,-.73],[-5.04,3.12,.39],.26,.26,paint.frame,20);
  for(let i=0;i<11;i++) cylinder(g,[-5.04,3.12,-.71+i*.10],[-5.04,3.12,-.68+i*.10],.273,.273,paint.steel,18);
  pipe(g,[[-4.49,2.92,1.20],[-4.49,3.59,1.20],[-3.96,3.59,1.20]],.025,paint.edge);
  for(const x of [-1.24,-.75,-.25]) box(g,x,2.28,1.11,.32,.045,.27,paint.darkSteel);
  for(const z of [.63,.72,.81]) {
    pipe(g,[[-4.38,3.39,z],[-4.48,3.13,z],[-4.34,2.92,z],[-4.00,2.86,z],[-3.77,2.93,z]],.037,paint.frame);
  }
  for(const x of [-1.27,-.61]) {
    pipe(g,[[x,2.30,1.17],[x,2.86,1.17],[x+.04,2.97,1.17]],.022,paint.gold);
  }
  pipe(g,[[-1.23,2.97,1.17],[-.57,2.97,1.17]],.026,paint.edge);
  upperCab(g);
}

const pivot=[-4.2,3.46,-.24];
const stageLengths=[5.88,4.46,3.74,3.04,2.28];
const travels=[0,3.62,2.99,2.36,1.67];
const heights=[1.00,.78,.61,.46,.32];
const widths=[.91,.723,.571,.43,.30];

function boomSection(g, index) {
  const length=stageLengths[index], height=heights[index], width=widths[index];
  const octagon=(x,h,w)=>[[x,h*.5,-w*.32],[x,h*.5,w*.32],[x,h*.33,w*.5],[x,-h*.31,w*.5],
    [x,-h*.48,w*.33],[x,-h*.52,-w*.27],[x,-h*.32,-w*.5],[x,h*.31,-w*.5]];
  solid(g,octagon(0,height,width),octagon(length,height,width),index===4?paint.darkSteel:paint.yellow);
  const band=(x,depth,h,w,m)=>solid(g,octagon(x,h,w),octagon(x+depth,h,w),m);
  band(length-.25,.13,height*1.08,width*1.1,index===4?paint.steel:paint.gold);
  band(length-.12,.11,height*1.10,width*1.12,paint.steel);
  band(length-.033,.048,height*1.02,width*1.06,paint.black);
  for(const side of [-1,1]) {
    const z=width*.5*side, sign=Math.sign(z);
    box(g,.18,-height*.23,z-.010,length-.44,.032,.022,paint.gold);
    if(index<3) {
      for(const x of [length-.51,length-.35])
        cylinder(g,[x,height*.08,z],[x,height*.08,z+sign*.023],.037,.036,paint.silver,8,false);
      // A continuous polished wear rail along the lower edge.
      pipe(g,[[.08,-height*.35,side*width*.467],[length-.23,-height*.35,side*width*.467]],.022,paint.silver);
    }
  }
  if(index===0) {
    for(const s of [-1,1]) {
      const z=s*(width*.5+.013), ringz=s*(width*.5+.06);
      for(const x of [.44,1.48]) {
        cylinder(g,[x,.05,z],[x,.05,ringz],.16,.16,paint.gold,18);
        cylinder(g,[x,.05,ringz],[x,.05,ringz+s*.016],.075,.075,paint.steel,12);
      }
      plate(g,[[2.1,-.16],[3.32,-.16],[3.50,.19],[2.28,.19]],z+s*.006,paint.edge);
      for(let i=0;i<3;i++) {
        const x=2.15+i*.37;
        plate(g,[[x,-.16],[x+.12,-.16],[x+.30,.19],[x+.18,.19]],z+s*.012,paint.frame);
      }
    }
    pipe(g,[[.13,-.53,-.29],[1.0,-.56,-.29],[3.92,-.56,-.29],[4.18,-.49,-.29]],.042,paint.frame);
    // Service loop and guides mounted on the boom head.
    for(const x of [.65,1.55,2.46,3.35,4.35,5.17])
      box(g,x,.45,-.21,.09,.13,.42,paint.gold);
  }
  if(index===4) {
    for(const z of [-.225,.145]) {
      profile(g,[[length-.34,-.20],[length+.16,-.43],[length+.41,-.32],[length+.40,.14],[length+.20,.28],[length-.22,.23]],z,z+.08,paint.yellow);
      cylinder(g,[length+.15,-.10,z-.012],[length+.15,-.10,z+.092],.14,.14,paint.steel,20);
      cylinder(g,[length+.15,-.10,z-.019],[length+.15,-.10,z+.099],.052,.052,paint.silver,12);
    }
    for(const z of [-.10,.025]) cylinder(g,[length+.15,-.10,z],[length+.15,-.10,z+.082],.234,.234,paint.black,20);
  }
}

function hookBlock(g) {
  cylinder(g,[0,0,-.14],[0,0,.14],.165,.165,paint.frame,18);
  const rim=[[-.23,.07],[-.12,.20],[.15,.20],[.24,.06],[.17,-.29],[.05,-.4],[-.08,-.40],[-.21,-.26]];
  for(const s of [-1,1]) {
    profile(g,rim,s*.09,s*.16,paint.yellow);
    const z=s*.17;
    plate(g,[[-.19,-.16],[-.055,-.32],[.155,-.06],[.20,.11],[.135,.17]],z,paint.frame);
    cylinder(g,[0,.04,z],[0,.04,z+s*.017],.078,.072,paint.silver,14);
  }
  cylinder(g,[0,-.36,0],[0,-.51,0],.085,.07,paint.frame,12);
  const curve=[[0,-.49,0],[-.068,-.59,0],[-.105,-.70,0],[-.069,-.80,0],[.030,-.85,0],[.127,-.83,0],[.191,-.75,0],[.21,-.66,0]];
  for(let i=1;i<curve.length;i++) cylinder(g,curve[i-1],curve[i],.053-i*.003,.053-(i+1)*.003,paint.darkSteel,9);
  pipe(g,[[.017,-.55,0],[.163,-.72,0]],.016,paint.bright,6);
}

function buildAssembly() {
  const groups={}; const part=name=>(groups[name]=group(name));
  chassis(part('chassis'));
  for(let i=0;i<5;i++) boomSection(part('boom'+i),i);
  for(const side of [-1,1]) {
    for(const type of ['barrel','rod']) {
      const g=part(type+side);
      const outer=type==='barrel';
      cylinder(g,[0,0,0],[1,0,0],outer?.151:.088,outer?.151:.088,outer?paint.gold:paint.chrome,16);
      if(outer) {
        cylinder(g,[.94,0,0],[1,0,0],.17,.17,paint.frame,16);
        cylinder(g,[.005,0,0],[.10,0,0],.166,.164,paint.edge,14);
      }
    }
  }
  const cableNames=['reeve0','reeve1','reeve2','topRope','slingL','slingR'];
  for(const name of cableNames)
    cylinder(part(name),[0,0,0],[1,0,0],name==='topRope'?.026:.018,name==='topRope'?.026:.018,paint.frame,8);
  hookBlock(part('hook'));

  for(const x of [-4.92,2.18]) for(const side of [-1,1]) {
    const suffix=x+','+side;
    const sleeve=groups.chassis;
    cast(sleeve,x-.23,1.12,side>0?.88:-1.49,.47,.42,.61,paint.gold,.045);
    const beam=part('beam'+suffix);
    box(beam,-.148,-.115,0,.296,.230,1,paint.steel);
    const foot=part('foot'+suffix);
    cylinder(foot,[0,.09,0],[0,.16,0],.34,.29,paint.frame,20);
    cylinder(foot,[0,.16,0],[0,.21,0],.20,.13,paint.steel,16);
    cylinder(foot,[0,.19,0],[0,.87,0],.102,.102,paint.chrome,16);
    cylinder(foot,[0,.64,0],[0,1.44,0],.135,.144,paint.gold,16);
    cylinder(foot,[0,.64,0],[0,.70,0],.151,.151,paint.steel,16);
    cast(foot,-.203,1.04,-.20,.406,.45,.40,paint.gold,.037);
    hazard(foot,-.175,1.12,.207,.35,.28);
    cylinder(foot,[0,1.485,0],[0,1.54,0],.1,.076,paint.frame,12);
  }
  // A steel I-section only appears during the separate lifting sequence.
  const payload=part('payload');
  const beamLength=2.72;
  box(payload,-beamLength/2,-.14,-.24,beamLength,.057,.48,paint.cargo);
  box(payload,-beamLength/2,-.09,-.042,beamLength,.31,.084,paint.cargo);
  box(payload,-beamLength/2,.20,-.24,beamLength,.057,.48,paint.steel);
  for(const x of [-.91,.91])
    pipe(payload,[[x-.1,.26,0],[x-.08,.34,0],[x,.38,0],[x+.08,.34,0],[x+.10,.26,0]],.021,paint.silver);
  return groups;
}
let assembly;
function components() { return assembly || (assembly=buildAssembly()); }

function beamTo(start,end) {
  const v=sub(end,start), x=unit(v), ref=Math.abs(x[1])>.93?[1,0,0]:[0,1,0];
  const z=unit(cross(x,ref)), y=cross(z,x);
  return basis(start,v,y,z);
}

function pose(groups, state) {
  const {angle,extension,outriggers,ropeDrop,lift}=state, cos=Math.cos(angle), sin=Math.sin(angle);
  const along=[cos,sin,0], above=[-sin,cos,0], width=[0,0,1];
  const position=(s,y=0,z=0)=>add(add(add(pivot,mul(along,s)),mul(above,y)),[0,0,z]);
  let reach=stageLengths[0];
  for(let i=0;i<stageLengths.length;i++) {
    reach+=travels[i]*extension;
    groups['boom'+i].matrix=basis(position(reach-stageLengths[i]),along,above,width);
  }
  for(const side of [-1,1]) {
    const anchor=[-1.78,2.55,pivot[2]+side*.49], tip=position(4.86,-.445,side*.48);
    const barrelEnd=between(anchor,tip,.66);
    groups['barrel'+side].matrix=beamTo(anchor,barrelEnd);
    groups['rod'+side].matrix=beamTo(barrelEnd,tip);
  }
  const endEye=position(reach+.19,-.14), hook = [endEye[0]+state.swing,(state.hookY ?? endEye[1]-ropeDrop),endEye[2]];
  const topA=position(.1,.64,-.14), topB=position(reach+.19,.23,-.13);
  groups.topRope.matrix=beamTo(topA,topB);
  for(const [i,x] of [-.11,.065,.13].entries()) {
    const a=add(endEye,[x,0,i===1?-.07:.08]);
    const b=add(hook,[x*.73,.1,i===1?-.07:.08]);
    groups['reeve'+i].matrix=beamTo(a,b);
  }
  groups.hook.matrix=basis(hook);
  for(const x of [-4.92,2.18]) for(const side of [-1,1]) {
    const suffix=x+','+side, z=side*(1.51+outriggers*1.55);
    groups['beam'+suffix].matrix=basis([x,1.34,side*1.38],[1,0,0],[0,1,0],[0,0,z-side*1.38]);
    groups['foot'+suffix].matrix=basis([x,-.09+.14*(1-smooth(.02,.38,outriggers)),z]);
  }
  for(const name of ['payload','slingL','slingR']) groups[name].visible=lift;
  if(lift) {
    const cargo=[hook[0]+.07,hook[1]-1.96,hook[2]];
    groups.payload.matrix=basis(cargo);
    for(const [name,offset] of [['slingL',-.91],['slingR',.91]]) {
      groups[name].matrix=beamTo(add(hook,[.06,-.81,0]),add(cargo,[offset,.36,0]));
    }
  }
  return {endEye,hook};
}

function camera(yaw,pitch) {
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
  return {right:[cy,0,-sy], up:[-sy*sp,cp,-cy*sp], direction:[sy*cp,sp,cy*cp]};
}

function cameraFor(width,height,state,tip) {
  const cam=camera(state.yaw,state.pitch);
  const vehicle=[];
  for(const x of [-5.88,5.98]) for(const z of [-1.53,1.53])
    for(const y of [.04,3.10]) vehicle.push([x,y,z]);
  for(const x of [-4.92,2.18]) for(const s of [-1,1])
    vehicle.push([x,.04,s*(1.89+(state.lift?1:state.outriggers)*1.55)]);
  if(state.lift) {
    // Frame the full operating envelope once, retaining the ground position during the lift.
    vehicle.push([10.42,11.94,-.54],[11.03,1.07,-.17],[8.50,.04,.12]);
  } else {
    vehicle.push(add(tip,[.33,.55,-.34]),add(tip,[.38,.04,.25]));
  }
  const span=(axis)=>{ const a=vehicle.map(p=>dot(p,axis)); return [Math.min(...a),Math.max(...a)]; };
  const [left,right]=span(cam.right),[bottom,top]=span(cam.up);
  const scale=Math.min(width*.94/(right-left),height*.91/(top-bottom));
  return {...cam,scale,cx:width*.5-scale*(right+left)/2,
    ground:height*.5+scale*(top+bottom)/2,width,height};
}

const vertexSource=`
  precision highp float;
  attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aSurface;
  uniform mat4 uModel; uniform vec3 uRight, uUp; uniform mediump vec3 uView; uniform vec4 uFit;
  varying mediump vec3 vNormal; varying mediump vec4 vSurface; varying mediump vec3 vWorld;
  void main() {
    vec3 point=(uModel*vec4(aPosition,1.)).xyz;
    vWorld=point; vSurface=aSurface;
    vNormal=normalize(mat3(normalize(uModel[0].xyz),normalize(uModel[1].xyz),normalize(uModel[2].xyz))*aNormal);
    gl_Position=vec4(dot(point,uRight)*uFit.x+uFit.z,dot(point,uUp)*uFit.y+uFit.w,-dot(point,uView)/45.,1.);
  }`;
const fragmentSource=`
  precision mediump float;
  uniform vec3 uView;
  varying mediump vec3 vNormal; varying mediump vec4 vSurface; varying mediump vec3 vWorld;
  void main() {
    vec3 n=normalize(vNormal), l=normalize(vec3(-.38,.84,.61)), h=normalize(l+uView);
    float sky=n.y*.5+.5;
    float light=.61+.15*sky+.36*max(dot(n,l),0.)+.035*max(n.x,0.);
    float spec=pow(max(dot(n,h),0.),mix(13.,48.,vSurface.a));
    float fres=pow(1.-clamp(dot(n,uView),0.,1.),3.);
    float contact=mix(.91,1.,smoothstep(.08,1.7,vWorld.y));
    vec3 col=vSurface.rgb*light*contact + vec3(.96,.97,.94)*spec*(.04+.39*vSurface.a)
      + vec3(.62,.70,.74)*fres*vSurface.a*.14;
    gl_FragColor=vec4(col,1.);
  }`;

let meshData;
function geometry(groups) {
  if(meshData) return meshData;
  const values=[],ranges=[];
  for(const g of Object.values(groups)) {
    const start=values.length/10;
    for(const f of g.faces) {
      for(let j=1;j<f.points.length-1;j++) {
        for(const i of [0,j,j+1]) values.push(...f.points[i],...(f.normals?f.normals[i]:f.n),...f.m);
      }
    }
    ranges.push([g.name,start,values.length/10-start]);
  }
  return meshData={vertices:new Float32Array(values),ranges};
}

function webRenderer(canvas,groups) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl) return null;
  function shader(type,source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program=gl.createProgram();
  const vs=shader(gl.VERTEX_SHADER,vertexSource),fs=shader(gl.FRAGMENT_SHADER,fragmentSource);
  gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const {vertices,ranges}=geometry(groups), buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  for(const [name,size,offset] of [['aPosition',3,0],['aNormal',3,12],['aSurface',4,24]]) {
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);
  }
  const uniform=name=>gl.getUniformLocation(program,name), locModel=uniform('uModel'), locFit=uniform('uFit');
  const right=uniform('uRight'),up=uniform('uUp'),view=uniform('uView');
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0,0,0,0);
  return {
    draw(cam){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(right,cam.right); gl.uniform3fv(up,cam.up); gl.uniform3fv(view,cam.direction);
      gl.uniform4f(locFit,2*cam.scale/cam.width,2*cam.scale/cam.height,2*cam.cx/cam.width-1,1-2*cam.ground/cam.height);
      for(const [name,from,count] of ranges) {
        const g=groups[name]; if(!g.visible) continue;
        gl.uniformMatrix4fv(locModel,false,g.matrix);
        gl.drawArrays(gl.TRIANGLES,from,count);
      }
    },
    close(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
}

// The software path uses the same projected geometry and a depth buffer so cabin glazing,
// safety reflectors and thin telescoping sleeves keep their order even without WebGL.
function softwareRenderer(canvas,groups) {
  const ctx=canvas.getContext('2d'), light=unit([-.38,.84,.61]);
  let buffer, depth, pixels;
  const meshes=Object.values(groups).map(g=>{
    const vertices=[], index=new Map();
    function vertex(v) {
      const key=v.join(',');
      if(index.has(key)) return index.get(key);
      const idx=vertices.length;vertices.push(v);index.set(key,idx);return idx;
    }
    const faces=g.faces.map(f=>({indices:f.points.map(vertex),normal:f.n,surface:f.m}));
    return {g,vertices,faces,screen:new Float32Array(vertices.length*3)};
  });
  function triangle(points,i,j,k,color) {
    i*=3;j*=3;k*=3;
    const ax=points[i],ay=points[i+1],az=points[i+2];
    let bx=points[j],by=points[j+1],bz=points[j+2];
    let cx=points[k],cy=points[k+1],cz=points[k+2];
    let area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(Math.abs(area)<.04) return;
    if(area<0) { [bx,cx]=[cx,bx];[by,cy]=[cy,by];[bz,cz]=[cz,bz];area=-area; }
    const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
    const maxX=Math.min(buffer.width-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));
    const maxY=Math.min(buffer.height-1,Math.floor(Math.max(ay,by,cy)-.5));
    const abx=bx-ax,aby=by-ay,bcx=cx-bx,bcy=cy-by,cax=ax-cx,cay=ay-cy;
    const dx=((bz-az)*(cy-ay)-(cz-az)*(by-ay))/area;
    const dy=((bx-ax)*(cz-az)-(cx-ax)*(bz-az))/area;
    let rowAB=abx*(minY+.5-ay)-aby*(minX+.5-ax);
    let rowBC=bcx*(minY+.5-by)-bcy*(minX+.5-bx);
    let rowCA=cax*(minY+.5-cy)-cay*(minX+.5-cx);
    let rowZ=az+dx*(minX+.5-ax)+dy*(minY+.5-ay);
    for(let y=minY;y<=maxY;y++) {
      let ab=rowAB,bc=rowBC,ca=rowCA,z=rowZ,offset=y*buffer.width+minX;
      for(let x=minX;x<=maxX;x++,offset++) {
        if(ab>=-.001 && bc>=-.001 && ca>=-.001 && z>=depth[offset]) {
          depth[offset]=z;pixels[offset]=color;
        }
        ab-=aby;bc-=bcy;ca-=cay;z+=dx;
      }
      rowAB+=abx;rowBC+=bcx;rowCA+=cax;rowZ+=dy;
    }
  }
  return {
    software:true,
    draw(cam) {
      if(!buffer || buffer.width!==canvas.width || buffer.height!==canvas.height) {
        buffer=ctx.createImageData(canvas.width,canvas.height);
        depth=new Float32Array(buffer.width*buffer.height);
        pixels=new Uint32Array(buffer.data.buffer);
      }
      depth.fill(-Infinity);pixels.fill(0);
      const half=unit(add(light,cam.direction));
      const scaleX=cam.scale*buffer.width/cam.width, scaleY=cam.scale*buffer.height/cam.height;
      const originX=cam.cx*buffer.width/cam.width, originY=cam.ground*buffer.height/cam.height;
      for(const mesh of meshes) {
        const g=mesh.g;
        if(!g.visible) continue;
        const m=g.matrix, axes=[m.slice(0,3),m.slice(4,7),m.slice(8,11)], offset=m.slice(12,15);
        const normalized=axes.map(unit);
        const project=(axis,scale)=>axes.map(column=>dot(column,axis)*scale);
        const rx=project(cam.right,scaleX), ry=project(cam.up,-scaleY), rz=project(cam.direction,1);
        const ox=originX+dot(offset,cam.right)*scaleX, oy=originY-dot(offset,cam.up)*scaleY, oz=dot(offset,cam.direction);
        mesh.vertices.forEach((point,i)=>{
          const p=i*3;
          mesh.screen[p]=ox+dot(point,rx);mesh.screen[p+1]=oy+dot(point,ry);mesh.screen[p+2]=oz+dot(point,rz);
        });
        const localView=normalized.map(a=>dot(a,cam.direction)), localLight=normalized.map(a=>dot(a,light));
        const localHalf=normalized.map(a=>dot(a,half)), localY=normalized.map(a=>a[1]), localX=normalized.map(a=>a[0]);
        for(const f of mesh.faces) {
          const n=f.normal, viewDot=dot(n,localView);
          if(viewDot<.0001) continue;
          const surface=f.surface;
          const intensity=.61+.15*(dot(n,localY)*.5+.5)+.36*Math.max(0,dot(n,localLight))+.035*Math.max(dot(n,localX),0);
          const spec=Math.pow(Math.max(0,dot(n,localHalf)),mix(13,48,surface[3]))*(.04+.39*surface[3]);
          const fres=Math.pow(1-clamp(viewDot),3)*surface[3]*.14;
          const red=Math.round(255*clamp(surface[0]*intensity+spec*.96+fres*.62));
          const green=Math.round(255*clamp(surface[1]*intensity+spec*.97+fres*.70));
          const blue=Math.round(255*clamp(surface[2]*intensity+spec*.94+fres*.74));
          const color=(255<<24)|(blue<<16)|(green<<8)|red;
          const ix=f.indices;
          for(let j=1;j<ix.length-1;j++) triangle(mesh.screen,ix[0],ix[j],ix[j+1],color);
        }
      }
      ctx.putImageData(buffer,0,0);
    },
    close(){buffer=null;depth=null;pixels=null;}
  };
}

const svgNS='http://www.w3.org/2000/svg';
let shadowSerial=0;
function groundShadows(container) {
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('aria-hidden','true');
  svg.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  const id='crane-ground-'+(++shadowSerial);
  svg.innerHTML='<defs><radialGradient id="'+id+'"><stop stop-color="#192322" stop-opacity=".38"/><stop offset=".51" stop-color="#212923" stop-opacity=".26"/><stop offset=".8" stop-color="#333a30" stop-opacity=".11"/><stop offset="1" stop-color="#3a4238" stop-opacity="0"/></radialGradient></defs>';
  const marks=[];
  const ellipse=(x,z,rx,rz,opacity,type)=>{
    const el=document.createElementNS(svgNS,'ellipse');
    el.setAttribute('rx','1');el.setAttribute('ry','1');el.setAttribute('fill','url(#'+id+')');el.setAttribute('opacity',opacity);
    svg.append(el);marks.push({x,z,rx,rz,el,type});
  };
  ellipse(.15,.30,7.05,3.04,.89,'frame');
  ellipse(-.3,.27,5.3,1.65,.99,'frame');
  for(const x of [-4.37,-2.55,-.72,1.54,3.35]) for(const s of [-1,1]) ellipse(x,s*1.19,.67,.45,.85,'wheel');
  for(const x of [-4.92,2.18]) for(const s of [-1,1]) ellipse(x,s,.52,.51,.76,'foot');
  ellipse(0,0,1.76,.64,.80,'load');
  container.append(svg);
  return (cam,state,hook)=>{
    svg.setAttribute('viewBox','0 0 '+cam.width+' '+cam.height);
    const c=cam.scale;
    for(const m of marks) {
      const foot=m.type==='foot', cargo=m.type==='load';
      if(cargo) m.el.style.display=state.lift?'':'none';
      const x=cargo?hook[0]+.11:m.x, z=foot?m.z*(1.51+state.outriggers*1.55):m.z;
      const xx=cam.cx+c*dot([x,0,z],cam.right),y=cam.ground-c*dot([x,0,z],cam.up);
      m.el.setAttribute('transform','matrix('+[c*cam.right[0]*m.rx,-c*cam.up[0]*m.rx,c*cam.right[2]*m.rz,-c*cam.up[2]*m.rz,xx,y].join(' ')+')');
      if(cargo) m.el.setAttribute('opacity',mix(.75,.23,clamp((hook[1]-2.10)/4)).toFixed(2));
    }
  };
}

function createSurface(host) {
  if(getComputedStyle(host).position==='static') host.style.position='relative';
  if(host.getBoundingClientRect().height<1) host.style.aspectRatio='16 / 10';
  const panel=document.createElement('div');
  panel.setAttribute('aria-hidden','true');
  panel.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none';
  host.append(panel);
  const shadows=groundShadows(panel),groups=components();
  function makeCanvas(){
    const canvas=document.createElement('canvas');
    canvas.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none';
    panel.append(canvas);
    return canvas;
  }
  let canvas=makeCanvas(),renderer;
  try {renderer=webRenderer(canvas,groups);} catch {renderer=null;}
  if(!renderer) {
    canvas.remove();canvas=makeCanvas();renderer=softwareRenderer(canvas,groups);
  }
  let previous;
  function draw(state) {
    previous=state;
    const bounds=panel.getBoundingClientRect(), width=bounds.width, height=bounds.height;
    if(width<1||height<1) return;
    const density=renderer.software ? Math.min(1.75, Math.max(1.25, window.devicePixelRatio||1), 1450 / Math.max(width,height)) : Math.min(window.devicePixelRatio||1,2);
    const pixelWidth=Math.max(1,Math.round(width*density)),pixelHeight=Math.max(1,Math.round(height*density));
    if(canvas.width!==pixelWidth||canvas.height!==pixelHeight) {canvas.width=pixelWidth;canvas.height=pixelHeight;}
    const {endEye,hook}=pose(groups,state), cam=cameraFor(width,height,state,endEye);
    shadows(cam,state,hook);renderer.draw(cam);
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();canvas.remove();canvas=makeCanvas();renderer=softwareRenderer(canvas,groups);
    if(previous) draw(previous);
  },{once:true});
  return {draw,close(){renderer.close();panel.remove();}};
}

function heroState(x,y,scroll) {
  return {
    lift:false, yaw:.51+x*.255+scroll*.048, pitch:.242-y*.093,
    angle:.478-y*.015+scroll*.091,extension:.91+scroll*.072,
    outriggers:.62+scroll*.25,ropeDrop:2.54+scroll*.68,swing:x*.11
  };
}

const mounted=new WeakMap();
/** Mount the freely inspectable catalogue crane; returns a cleanup function. */
export function mountCrane(host) {
  if(!host) return ()=>{};
  if(mounted.has(host)) return mounted.get(host);
  const surface=createSurface(host), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover: hover) and (pointer: fine)');
  const hero=host.closest('.hero, [data-hero], .hero-section')||host;
  const controller=new AbortController(), signal=controller.signal;
  let x=0,y=0,targetX=0,targetY=0,progress=0,targetProgress=0;
  let active=true,frame=0,last=0,touch=null;
  const oldRole=host.getAttribute('role'),oldTab=host.getAttribute('tabindex'),oldLabel=host.getAttribute('aria-label');
  const oldTouch=host.style.touchAction;
  function semantics() {
    host.setAttribute('role',reduce.matches?'img':'slider');
    host.setAttribute('aria-label',oldLabel||'Ракурс телескопического автокрана');
    if(reduce.matches) {
      if(oldTab===null) host.removeAttribute('tabindex');else host.setAttribute('tabindex',oldTab);
      for(const a of ['aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext']) host.removeAttribute(a);
      x=0;y=0;progress=0;targetX=0;targetY=0;targetProgress=0;
    } else {
      host.tabIndex=0;host.setAttribute('aria-valuemin','-15');host.setAttribute('aria-valuemax','15');
      host.setAttribute('aria-valuenow','0');host.setAttribute('aria-valuetext','Исходный ракурс');
    }
    host.style.touchAction='pan-y pinch-zoom';
  }
  function targetScroll() {
    const box=hero.getBoundingClientRect();
    targetProgress=reduce.matches?0:clamp((Math.min(80,innerHeight*.08)-box.top)/(box.height*.83||1));
  }
  function schedule() { if(active&&!document.hidden&&!frame) frame=requestAnimationFrame(paint); }
  function paint(t) {
    frame=0;
    const dt=last?Math.min(75,t-last):16;last=t;
    const k=reduce.matches?1:1-Math.exp(-dt/66);
    x=mix(x,targetX,k);y=mix(y,targetY,k);progress=mix(progress,targetProgress,k);
    surface.draw(heroState(x,y,progress));
    if(!reduce.matches) {
      const deg=Math.round(x*15);
      host.setAttribute('aria-valuenow',String(deg));
      host.setAttribute('aria-valuetext',deg?Math.abs(deg)+' градусов '+(deg>0?'вправо':'влево'):'Исходный ракурс');
    }
    if(Math.abs(x-targetX)+Math.abs(y-targetY)+Math.abs(progress-targetProgress)>.003) schedule();
    else last=0;
  }
  const resize=new ResizeObserver(()=>{targetScroll();schedule();});
  resize.observe(host);
  const intersection=new IntersectionObserver(([item])=>{
    active=item.isIntersecting;
    if(active){targetScroll();schedule();}
    else {cancelAnimationFrame(frame);frame=0;last=0;}
  },{rootMargin:'45px 0px'});
  intersection.observe(host);
  host.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||reduce.matches) return;
    touch={id:e.pointerId,startX:e.clientX,startY:e.clientY,yaw:targetX};
  },{signal});
  host.addEventListener('pointermove',e=>{
    if(reduce.matches) return;
    if(e.pointerType==='touch') {
      if(!touch||touch.id!==e.pointerId) return;
      const dx=e.clientX-touch.startX,dy=e.clientY-touch.startY;
      if(Math.abs(dy)>Math.abs(dx)*1.20) return;
      targetX=clamp(touch.yaw+dx/110,-1,1);targetY=0;
    } else if(fine.matches) {
      const box=host.getBoundingClientRect();
      targetX=clamp(2*(e.clientX-box.left)/box.width-1,-1,1);
      targetY=clamp(2*(e.clientY-box.top)/box.height-1,-1,1);
    }
    schedule();
  },{signal});
  host.addEventListener('pointerleave',e=>{
    if(e.pointerType==='touch') return;
    targetX=0;targetY=0;schedule();
  },{signal});
  for(const event of ['pointerup','pointercancel']) host.addEventListener(event,()=>{touch=null;},{signal});
  host.addEventListener('keydown',e=>{
    if(reduce.matches||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if(e.key==='Home') targetX=-1;
    else if(e.key==='End') targetX=1;
    else targetX=clamp(targetX+(['ArrowRight','ArrowUp'].includes(e.key)?.22:-.22),-1,1);
    schedule();
  },{signal});
  window.addEventListener('scroll',()=>{
    if(active&&!reduce.matches){const previous=targetProgress;targetScroll();if(previous!==targetProgress) schedule();}
  },{passive:true,signal});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){targetScroll();schedule();}},{signal});
  reduce.addEventListener('change',()=>{semantics();targetScroll();schedule();},{signal});
  semantics();targetScroll();progress=targetProgress;
  surface.draw(heroState(x,y,progress));
  const cleanup=()=>{
    cancelAnimationFrame(frame);controller.abort();resize.disconnect();intersection.disconnect();surface.close();mounted.delete(host);
    for(const [key,value] of [['role',oldRole],['tabindex',oldTab],['aria-label',oldLabel]]) {
      if(value===null) host.removeAttribute(key);else host.setAttribute(key,value);
    }
    for(const key of ['aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])host.removeAttribute(key);
    host.style.touchAction=oldTouch;
  };
  mounted.set(host,cleanup);return cleanup;
}

const lifts=new WeakMap();
function liftState(p) {
  return {
    lift:true,yaw:.445,pitch:.243,angle:.177+.377*smooth(.17,.77,p),
    extension:.55+.42*smooth(.24,.74,p),outriggers:.03+.97*smooth(.02,.35,p),
    hookY:2.135+3.39*smooth(.57,.99,p),swing:.028*Math.sin(Math.PI*p)
  };
}
/** Render one reversible phase of outrigger deployment, boom extension and hoisting. */
export function renderLift(host, progress=0) {
  if(!host) return;
  let item=lifts.get(host);
  if(!item) {
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const box=host.getBoundingClientRect();
    item={surface:null,reduce,p:0,visible:box.bottom>=-40&&box.top<=innerHeight+40};
    item.paint=(force=false)=>{
      if(!item.visible||document.hidden) return;
      const now=reduce.matches?.82:item.p;
      if(item.surface && item.drawn===now && !force) return;
      if(!item.surface) item.surface=createSurface(host);
      item.drawn=now;item.surface.draw(liftState(now));
    };
    item.resize=new ResizeObserver(()=>item.paint(true));
    item.resize.observe(host);
    item.intersection=new IntersectionObserver(([entry])=>{
      item.visible=entry.isIntersecting;
      if(item.visible) item.paint(true);
    },{rootMargin:'40px 0px'});
    item.intersection.observe(host);
    reduce.addEventListener('change',()=>item.paint());
    document.addEventListener('visibilitychange',()=>{if(item.visible&&!document.hidden) item.paint(true);});
    lifts.set(host,item);
  }
  item.p=clamp(Number(progress)||0);
  item.paint();
}
