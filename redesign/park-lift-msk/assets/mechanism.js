// A small orthographic renderer. Geometry is in metres; +Z is the direction of exit.
const PI = Math.PI;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => scale(a, 1 / (Math.hypot(...a) || 1));
const lerp = (a, b, t) => a + (b - a) * t;
const mixPoint = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
function phase(t, start, end) {
  const v = clamp((t - start) / (end - start), 0, 1);
  return v * v * (3 - 2 * v);
}

const material = {
  column: '#4c5859', web: '#344041', flange: '#667172', edge: '#99a29f',
  orange: '#ee7431', signal: '#ff8a36', burnt: '#a44b24', rubber: '#242c2d',
  zinc: '#a8afaa', pan: '#bbc0ba', bevel: '#d8d9cc', dark: '#3c484a', asphalt: '#b7b4a8',
};
const colorCache = new Map();
function color(hex) {
  if (!colorCache.has(hex)) {
    const n = parseInt(hex.slice(1), 16);
    colorCache.set(hex, [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  }
  return colorCache.get(hex);
}

class Mesh {
  constructor() {
    this.points = [];
    this.offset = [0, 0, 0];
  }

  face(corners, paint, outward, gloss = 0.15) {
    let normal = unit(cross(subtract(corners[1], corners[0]), subtract(corners[2], corners[0])));
    if (outward && dot(normal, outward) < 0) normal = scale(normal, -1);
    const rgb = color(paint);
    for (let i = 1; i < corners.length - 1; i++) {
      for (const vertex of [corners[0], corners[i], corners[i + 1]]) {
        this.points.push(...vertex, ...normal, ...rgb, gloss);
      }
    }
  }

  box(x, y, z, w, h, d, paint, gloss = 0.18) {
    const X = x + w / 2, Y = y + h / 2, Z = z + d / 2;
    x -= w / 2; y -= h / 2; z -= d / 2;
    this.face([[x,Y,z],[x,Y,Z],[X,Y,Z],[X,Y,z]], paint, [0,1,0], gloss);
    this.face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]], paint, [0,-1,0], gloss);
    this.face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]], paint, [0,0,1], gloss);
    this.face([[x,y,z],[x,Y,z],[X,Y,z],[X,y,z]], paint, [0,0,-1], gloss);
    this.face([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]], paint, [-1,0,0], gloss);
    this.face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]], paint, [1,0,0], gloss);
  }

  // Rectangular bar, with a stable cross section even for diagonal bracing.
  bar(a, b, width, height, paint) {
    const axis = unit(subtract(b, a));
    const guide = Math.abs(axis[1]) < 0.88 ? [0,1,0] : [0,0,1];
    const u = scale(unit(cross(axis, guide)), width / 2);
    const v = scale(unit(cross(u, axis)), height / 2);
    const ring = (p) => [add(add(p,u),v),add(subtract(p,u),v),subtract(subtract(p,u),v),add(subtract(p,v),u)];
    const start = ring(a), end = ring(b);
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      this.face([start[i], start[n], end[n], end[i]], paint, subtract(mixPoint(start[i], start[n], 0.5), a));
    }
    this.face(start, paint, scale(axis,-1)); this.face(end, paint, axis);
  }

  cylinder(a, b, radius, paint, sides = 12, gloss = 0.18) {
    const axis = unit(subtract(b, a));
    const guide = Math.abs(axis[1]) < 0.85 ? [0,1,0] : [0,0,1];
    const u = unit(cross(axis, guide)), v = unit(cross(axis, u));
    const ring = [], far = [];
    for (let i = 0; i < sides; i++) {
      const t = 2 * PI * i / sides;
      const p = add(scale(u, radius * Math.cos(t)), scale(v, radius * Math.sin(t)));
      ring.push(add(a,p)); far.push(add(b,p));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.face([ring[i],ring[j],far[j],far[i]], paint, subtract(mixPoint(ring[i],ring[j],0.5), a), gloss);
    }
    this.face(ring, paint, scale(axis,-1), gloss); this.face(far, paint, axis, gloss);
  }

  freeze() {
    this.data = new Float32Array(this.points);
    this.points = null;
    return this;
  }
}

const BAY = 2.63, LEVEL = 1.92, BASE = 0.18, RAIL = 2.53;
function iBeam(mesh, axis, x, y, z, length, depth, paint) {
  const top = 0.025, width = 0.15;
  if (axis === 'x') {
    mesh.box(x,y,z,length,depth - top,0.044,paint);
    for (const s of [-1,1]) mesh.box(x,y+s*(depth-top)/2,z,length,top,width,paint);
  } else {
    mesh.box(x,y,z,0.044,depth - top,length,paint);
    for (const s of [-1,1]) mesh.box(x,y+s*(depth-top)/2,z,width,top,length,paint);
  }
}

function slab(mesh, span, cycle) {
  const d = 5.47;
  mesh.box(0,.013,0,span+.61,.075,d+.35,'#c1bfb4');
  for (const z of [-1.75,1.80]) {
    mesh.box(0,.063,z,span+.2,.046,.085,material.web);
    mesh.box(0,.086,z,span+.23,.016,.112,material.zinc);
  }
  // Low, chamfered threshold at the mouth of the rack.
  mesh.face([[-span/2-.2,.09,2.54],[span/2+.2,.09,2.54],[span/2+.2,.006,2.91],[-span/2-.2,.006,2.91]], '#b1b2a9', [0,1,1]);
  for (let i = -span/2+.2; i < span/2; i += .31) {
    mesh.face([[i,.063,2.665],[i+.12,.063,2.665],[i+.25,.028,2.82],[i+.13,.028,2.82]], '#d2ab64', [0,1,1]);
  }
  if (cycle) {
    for (const x of [-BAY/2-.95,-BAY/2+.95]) {
      for (let k = 0; k < 4; k++) mesh.box(x,-.013,3.13+k*.63,.025,.009,.34,'#9b9c90');
    }
  }
}

function column(mesh, x, z, topY) {
  const w = .139;
  mesh.box(x,topY/2,z,.038,topY,w-.020,material.web);
  for (const s of [-1,1]) mesh.box(x,topY/2,z+s*(w-.022)/2,w,topY,.022,material.column);
  mesh.box(x,.074,z,.286,.052,.255,material.dark);
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    mesh.box(x+sx*.108,.115,z+sz*.084,.031,.031,.031,material.edge);
  }
  mesh.box(x,topY+.007,z,.16,.024,.16,material.flange);
}

function makerPlate(mesh,x,y,z) {
  // The manufacturer's orange and graphite beam plaques are part of the equipment.
  const alphabet={
    P:['1110','1001','1001','1110','1000','1000','1000'],
    A:['0110','1001','1001','1111','1001','1001','1001'],
    R:['1110','1001','1001','1110','1010','1001','1001'],
    K:['1001','1010','1100','1000','1100','1010','1001'],
    L:['1000','1000','1000','1000','1000','1000','1111'],
    I:['1','1','1','1','1','1','1'],
    F:['1111','1000','1000','1110','1000','1000','1000'],
    T:['11111','00100','00100','00100','00100','00100','00100']
  };
  const word='PARK LIFT',pixel=.019;
  const W=[...word].reduce((n,c)=>n+(c===' '?2:alphabet[c][0].length+1),0)*pixel;
  mesh.box(x,y,z,W+.12,.188,.023,'#343f41');
  let at=x-W/2;
  for(const c of word){
    if(c===' '){at+=2*pixel;continue;}
    const glyph=alphabet[c];
    for(let row=0;row<7;row++) for(let col=0;col<glyph[row].length;col++){
      if(glyph[row][col]!=='1')continue;
      const l=at+col*pixel,t=y+(3.5-row)*pixel;
      mesh.face([[l,t,z+.014],[l+pixel,t,z+.014],[l+pixel,t-pixel,z+.014],[l,t-pixel,z+.014]],'#eeeae0',[0,0,1]);
    }
    at+=(glyph[0].length+1)*pixel;
  }
}

function controlBox(mesh, x) {
  const z = RAIL+.085;
  mesh.box(x,.98,z,.30,.44,.135,material.web);
  mesh.box(x,.982,z+.076,.265,.392,.023,material.zinc);
  mesh.box(x,1.076,z+.090,.155,.067,.012,'#344e52');
  mesh.box(x-.055,.973,z+.094,.036,.041,.025,'#e9bd40');
  mesh.box(x+.045,.974,z+.095,.046,.047,.026,'#bc4b32');
  mesh.box(x,.885,z+.09,.102,.037,.013,'#495456');
  mesh.cylinder([x,1.20,z],[x,1.24,z],.044,material.dark,12);
  mesh.cylinder([x,1.24,z],[x,1.31,z],.036,'#ff9b41',12);
  mesh.bar([x,.75,z],[x,.12,z],.017,.017,material.rubber);
}

function structure(mesh, bays, tiers, cycle) {
  const span = bays * BAY, half = span / 2;
  const upper = BASE + LEVEL * (tiers-1);
  const roof = cycle ? upper+.19 : upper+1.59;
  slab(mesh, span, cycle);
  for (let k = 0; k <= bays; k++) {
    const x = -half+k*BAY;
    column(mesh,x,-RAIL,roof); column(mesh,x,RAIL,roof);
    for (let l=1; l<tiers; l++) {
      const h=BASE+l*LEVEL+.11;
      iBeam(mesh,'z',x,h,0,2*RAIL+.13,.17,cycle ? material.orange : material.column);
      for (const sign of [-1,1]) {
        const z=sign*RAIL;
        mesh.box(x,h,z+sign*.078,.165,.218,.017,material.flange);
        for(const dx of [-.049,.049]) {
          mesh.box(x+dx,h-.053,z+sign*.093,.026,.026,.016,material.edge);
          mesh.box(x+dx,h+.054,z+sign*.093,.026,.026,.016,material.edge);
        }
      }
    }
    if (!cycle) iBeam(mesh,'z',x,roof-.064,0,2*RAIL+.145,.13,material.column);
  }
  for (let l=1; l<tiers; l++) {
    const h=BASE+l*LEVEL+.11;
    iBeam(mesh,'x',0,h,-RAIL,span+.14,.20,cycle ? material.orange : material.column);
    iBeam(mesh,'x',0,h,RAIL,span+.14,.18,cycle ? material.orange : material.flange);
    if (!cycle) mesh.box(0,h+.064,RAIL+.08,span+.12,.028,.012,material.edge);
  }
  for (let k=0; k<bays; k++) {
    const left=-half+k*BAY, right=left+BAY;
    if (!cycle) {
      // Bracing is at the rear. All front entrances remain open.
      for (let l=0; l<tiers; l++) {
        const a=BASE+l*LEVEL+.13, b=l===tiers-1?roof-.11:BASE+(l+1)*LEVEL-.05;
        mesh.bar([left+.06,a,-RAIL],[right-.06,b,-RAIL],.048,.069,material.flange);
        mesh.bar([left+.06,b,-RAIL-.027],[right-.06,a,-RAIL-.027],.040,.060,material.column);
      }
      // Short knee braces are set back from each entrance at roof level.
      for(const x of [left+.11,right-.11]) {
        mesh.bar([x,roof-.51,-RAIL],[x+(x<left+BAY/2?.38:-.38),roof-.07,-RAIL],.066,.075,material.flange);
      }
    }
  }
  if(!cycle) {
    for(const z of [-RAIL,RAIL]) iBeam(mesh,'x',0,roof-.063,z,span+.16,.143,material.flange);
    // The painted sill defines the open upper gallery.
    mesh.box(0,roof-.063,RAIL+.086,span+.17,.118,.012,material.orange);
    mesh.box(-half-.083,roof-.064,0,.012,.080,RAIL*2+.14,material.orange);
    for(let l=0;l<tiers-1;l++) {
      const lo=BASE+l*LEVEL+.15, hi=BASE+(l+1)*LEVEL-.05;
      mesh.bar([half,lo,-RAIL],[half,hi,.35],.045,.065,material.column);
      mesh.bar([half,lo,.35],[half,hi,RAIL],.045,.065,material.column);
    }
  }
  for (let k=0; k<bays; k++) {
    const x=-half+(k+.5)*BAY;
    const motorY=upper+.25;
    mesh.box(x+.76,motorY-.03,-RAIL+.03,.56,.13,.33,material.dark);
    mesh.cylinder([x+.58,motorY+.075,-RAIL+.06],[x+1.0,motorY+.075,-RAIL+.06],.095,material.flange,16);
    for(let j=0;j<6;j++) mesh.cylinder([x+.64+j*.054,motorY+.075,-RAIL+.06],[x+.654+j*.054,motorY+.075,-RAIL+.06],.105,material.edge,12);
    mesh.box(x+.98,motorY+.08,-RAIL+.07,.16,.20,.20,material.orange);
  }
  for (const x of [-half,half]) {
    mesh.box(x,.34,RAIL+.079,.131,.35,.019,material.orange);
    for (const y of [.22,.335,.45]) {
      mesh.face([[x-.066,y,RAIL+.09],[x-.020,y,RAIL+.09],[x+.066,y+.071,RAIL+.09],[x+.019,y+.071,RAIL+.09]],material.dark,[0,0,1]);
    }
  }
  makerPlate(mesh,cycle ? BAY*.32 : 0,cycle ? upper+.11 : roof-.064,RAIL+.103);
  controlBox(mesh,-half);
}

// A mobile pallet includes a ribbed floor, longitudinal channels, wheel stops and a tapered lip.
function platform(mesh, x, y, accent = false) {
  const rail=accent?material.orange:material.flange, w=BAY-.23, z=2.42;
  mesh.box(x,y-.072,0,w-.09,.080,z*2-.18,material.web);
  mesh.box(x,y-.026,0,w-.12,.046,z*2-.10,material.pan);
  for(const s of [-1,1]) {
    const xx=x+s*(w/2-.027);
    mesh.box(xx,y+.012,0,.075,.145,z*2-.03,rail);
    mesh.box(xx-s*.026,y+.083,0,.094,.018,z*2-.05,accent?material.signal:material.edge);
    mesh.box(x+s*.73,y+.008,-1.93,.48,.050,.068,material.rubber);
  }
  for(let i=0;i<20;i++) {
    const zz=-2.16+i*.22;
    for(const s of [-1,1]) mesh.box(x+s*.70,y+.002,zz,.46,.011,.028,material.zinc);
  }
  mesh.face([[x-w/2+.035,y,2.32],[x+w/2-.035,y,2.32],[x+w/2-.035,y-.082,z+.075],[x-w/2+.035,y-.082,z+.075]],material.bevel,[0,1,1]);
  mesh.box(x,y-.084,z+.052,w-.06,.038,.038,rail);
  for(const s of [-1,1]) {
    mesh.box(x+s*(w/2-.17),y-.077,z+.076,.17,.023,.011,material.signal);
    mesh.box(x+s*(w/2-.17),y-.083,-z+.046,.17,.026,.011,material.orange);
  }
}

function guides(mesh,x,ceilingY,palletY) {
  for(const side of [-1,1]) for (const z of [-2.20,2.12]) {
    const xx=x+side*(BAY/2-.103);
    mesh.bar([xx,palletY+.06,z],[xx,ceilingY-.002,z],.014,.018,material.dark);
    mesh.box(xx,palletY+.067,z,.069,.121,.078,material.flange);
  }
}

function wheel(mesh, side, z, y=.303) {
  const outer=side*.899, direction=[side,0,0], r=.303;
  mesh.cylinder([side*.70,y,z],[outer,y,z],r,'#262d2e',20);
  // Shaped shoulder and a raised tyre bead leave a dark ring around the machined rim.
  const wheelPoint=(x, radius, angle)=>[x,y+radius*Math.cos(angle),z+radius*Math.sin(angle)];
  const ringBand=(a, r0, b, r1, paint) => {
    for(let i=0;i<20;i++){
      const t=i*PI/10, n=(i+1)*PI/10;
      mesh.face([wheelPoint(a,r0,t),wheelPoint(a,r0,n),wheelPoint(b,r1,n),wheelPoint(b,r1,t)],paint,direction);
    }
  };
  ringBand(outer,r,outer+side*.013,r*.90,'#343a3a');
  ringBand(outer+side*.013,r*.90,outer+side*.015,r*.685,'#252d2f');
  ringBand(outer+side*.015,r*.685,outer+side*.020,r*.61,'#c1c5bc');
  mesh.cylinder([outer+side*.015,y,z],[outer+side*.0205,y,z],r*.612,'#465154',16);
  for(let i=0;i<5;i++) {
    const t=i*2*PI/5+.24;
    for(const k of [-1,1]){
      mesh.face([wheelPoint(outer+side*.029,.052,t-.07),wheelPoint(outer+side*.031,.166,t+k*.22-.075),wheelPoint(outer+side*.028,.186,t+k*.23+.057),wheelPoint(outer+side*.029,.062,t+.12)],'#adb5b2',direction,.43);
    }
  }
  mesh.cylinder([outer+side*.029,y,z],[outer+side*.039,y,z],.051,'#d9d9ce',12);
  mesh.cylinder([outer+side*.039,y,z],[outer+side*.042,y,z],.024,'#657174',10);
}

function vehicle(body, model = 'saloon', withWheels = true) {
  const mesh=new Mesh();
  const touring = model==='touring';
  const roofExtra = touring ? .065 : 0;
  const tireZ=1.33, arch=.344;
  if(withWheels) for(const side of [-1,1]) for (const z of [-tireZ,tireZ]) wheel(mesh,side,z);
  const nose=2.14, tail=-2.12;
  function width(z) {
    const taper=clamp((Math.abs(z)-1.62)/.53,0,1);
    return .875-.116*taper*taper + .018*Math.exp(-Math.pow((Math.abs(z)-1.32)/.31,2));
  }
  function belt(z) {
    return .870-.20*phase(z,.74,2.14)-.088*phase(-z,1.24,2.12);
  }
  function lower(z) {
    const dist=Math.min(Math.abs(z+tireZ),Math.abs(z-tireZ));
    return dist < arch ? .30+Math.sqrt(Math.max(arch*arch-dist*dist,0)) : .247;
  }
  const stations=[tail,-2.0,-1.79,-.87,-.58,-.10,.54,.89,1.79,1.97,nose];
  for(const center of [-tireZ,tireZ]) for(let i=0;i<=10;i++) stations.push(center+arch*Math.cos(i*PI/10));
  stations.sort((a,b)=>a-b);
  for(let i=0;i<stations.length-1;i++){
    const a=stations[i],b=stations[i+1];
    for(const s of [-1,1]){
      const makeRing=z=>{
        const w=width(z),h=belt(z),l=lower(z);
        return [[s*(w-.05),l,z],[s*w,Math.max(l+.008,h-.131),z],[s*(w-.017),h-.045,z],[s*(w-.068),h,z],[s*(w*.69),h+.033,z],[0,h+.047,z]];
      };
      const A=makeRing(a),B=makeRing(b);
      mesh.face([A[0],B[0],B[1],A[1]],body,[s,-.10,0],.48);
      mesh.face([A[1],B[1],B[2],A[2]],body,[s,.28,0],.59);
      mesh.face([A[2],B[2],B[3],A[3]],body,[s,.8,0],.48);
      mesh.face([A[3],B[3],B[4],A[4]],body,[s,2,0],.54);
      mesh.face([A[4],B[4],B[5],A[5]],body,[0,1,0],.54);
      // Visible wheel wells and sill flanges are recessed inside the outer skin.
      mesh.face([A[0],B[0],[s*.62,lower(b),b],[s*.62,lower(a),a]],'#343a39',[0,-1,0]);
      if(Math.min(Math.abs((a+b)/2-tireZ),Math.abs((a+b)/2+tireZ))<arch){
        const trim= (z, delta) => [s*(width(z)-.044),lower(z)+delta,z];
        mesh.face([trim(a,0),trim(b,0),trim(b,.017),trim(a,.017)],'#535a58',[s,0,0],.25);
      }
    }
  }
  for (const [z,direction] of [[nose,1],[tail,-1]]) {
    const w=width(z),h=belt(z);
    mesh.face([[-w+.05,.254,z],[w-.05,.254,z],[w,.49,z],[w-.017,h-.045,z],[w-.068,h,z],[0,h+.047,z],[-w+.068,h,z],[-w+.017,h-.045,z],[-w,.49,z]],body,[0,0,direction],.40);
  }
  mesh.box(0,.265,0,1.31,.111,3.80,'#414849');
  // A convex, three-part bumper gives the headlights and intake the same curvature as the nose.
  const bumper=(x,y)=>.008+.086*(1-Math.min(1,(x/.74)**2))+.031*Math.exp(-((y-.46)**2)/.034);
  for(let i=0;i<10;i++){
    const a=-.732+i*.1464,b=a+.1464;
    const tip=x=>belt(nose)+.041*(1-(x/.74)**2)-.011;
    for(const [lo,hi] of [[()=>.262,()=>.399],[()=>.399,()=>.517],[()=>.517,tip]]){
      const panel=[ [a,lo(a)],[b,lo(b)],[b,hi(b)],[a,hi(a)] ];
      mesh.face(panel.map(([x,y])=>[x,y,nose+bumper(x,y)]),body,[0,0,1],.56);
    }
    mesh.face([[a,tip(a),nose+bumper(a,tip(a))],[b,tip(b),nose+bumper(b,tip(b))],[b,tip(b)+.014,nose-.017],[a,tip(a)+.014,nose-.017]],body,[0,1,1],.58);
  }
  function faceZ(z,coords,paint,normal,gloss) {
    if(normal<0){mesh.face(coords.map(([x,y])=>[x,y,z]),paint,[0,0,-1],gloss);return;}
    // Clip the inlay into small spans before draping it across the rounded fascia.
    const clipX=(poly,edge,keepSign)=>{
      const result=[];
      if(!poly.length)return result;
      let prev=poly[poly.length-1], pin=(prev[0]-edge)*keepSign>=0;
      for(const next of poly){
        const inside=(next[0]-edge)*keepSign>=0;
        if(inside!==pin){const t=(edge-prev[0])/(next[0]-prev[0]);result.push([edge,lerp(prev[1],next[1],t)]);}
        if(inside)result.push(next);
        prev=next;pin=inside;
      }
      return result;
    };
    for(let i=0;i<10;i++){
      const left=-.732+i*.1464;
      const strip=clipX(clipX(coords,left,1),left+.1464,-1);
      if(strip.length>2)mesh.face(strip.map(([x,y])=>[x,y,z+.009+bumper(x,y)]),paint,[0,0,1],gloss);
    }
  }
  const front=nose+.004, rear=tail-.004;
  faceZ(front,[[-.59,.31],[.59,.31],[.55,.405],[.30,.462],[-.30,.462],[-.55,.405]],'#2e383b',1);
  for (const h of [.332,.365,.395]) faceZ(front+.004,[[-.43,h],[.43,h],[.43,h+.009],[-.43,h+.009]],'#667171',1);
  faceZ(front+.009,[[-.128,.363],[.128,.363],[.128,.435],[-.128,.435]],'#d9dace',1);
  faceZ(front,[[-.348,.526],[.348,.526],[.484,.598],[-.484,.598]],'#485255',1);
  for(const s of [-1,1]){
    faceZ(front+.005,[[s*.715,.535],[s*.43,.562],[s*.357,.617],[s*.68,.613],[s*.736,.587]],'#414e52',1,.45);
    faceZ(front+.007,[[s*.706,.562],[s*.451,.583],[s*.417,.602],[s*.70,.600]],'#f5f1db',1,.65);
    faceZ(front+.009,[[s*.708,.568],[s*.690,.575],[s*.677,.598],[s*.706,.594]],'#f9d389',1);
    faceZ(front+.005,[[s*.69,.345],[s*.55,.345],[s*.59,.409],[s*.69,.434]],'#485459',1);
    faceZ(rear,[[s*.726,.544],[s*.43,.573],[s*.35,.646],[s*.706,.641]],'#893e34',-1);
    faceZ(rear-.003,[[s*.71,.608],[s*.419,.612],[s*.39,.637],[s*.704,.633]],'#e36b50',-1);
  }
  mesh.box(0,.464,rear-.003,.272,.083,.012,'#c9cec6');
  mesh.box(0,.318,rear-.003,1.09,.046,.011,'#414a49');

  // Pillars and glazing have their own facets. The bodywork surrounds each glass pane.
  const bottomFront=.94, topFront=.31, topBack=touring?-.94:-.66, bottomBack=touring?-1.59:-1.42;
  const roofH=1.332+roofExtra, glassLow=.881;
  const ends=side => ({
    F:[side*.793,glassLow,bottomFront], f:[side*.609,roofH-.076,topFront],
    b:[side*.622,roofH-.078,topBack], B:[side*.79,glassLow+.024,bottomBack]
  });
  const sideGlass='#586c72', windowReflect='#8b9c9d', rubber='#313d40';
  for(const s of [-1,1]){
    const {F,f,b,B}=ends(s);
    mesh.face([F,f,b,B],body,[s,.30,0],.40);
    function windowPoint(t,h) {
      const p=mixPoint(mixPoint(F,B,t),mixPoint(f,b,t),h);
      p[0]+=s*.004;
      return p;
    }
    mesh.face([windowPoint(.043,.055),windowPoint(.044,.955),windowPoint(.952,.955),windowPoint(.959,.055)],rubber,[s,.26,0],.35);
    for(const [a,b2] of [[.064,.493],[.553,.929]]) {
      const pane=(t,h) => {const p=windowPoint(t,h); p[0]+=s*.006; return p;};
      mesh.face([pane(a,.105),pane(a,.877),pane(b2,.877),pane(b2,.105)],sideGlass,[s,.26,0],.72);
      mesh.face([pane(a+.015,.78),pane(a+.015,.855),pane(b2-.018,.855),pane(b2-.018,.82)],windowReflect,[s,.35,0],.66);
    }
    mesh.bar(windowPoint(.036,.025),windowPoint(.959,.025),.015,.017,'#a5afaa');
    // Door shut lines follow the shoulder. The handles and wing mirror stand proud of the body.
    for(const z of [-.97,-.09,.88]){
      const low = z<-.5 ? .395 : .292;
      mesh.bar([s*(width(z)-.034),low,z],[s*(width(z)-.010),.68,z+.014],.010,.010,'#606665');
      mesh.bar([s*(width(z)-.010),.68,z+.014],[s*(width(z)-.050),belt(z)-.009,z+.02],.009,.009,'#616a68');
    }
    for(const z of [-.69,.12]) mesh.box(s*(width(z)-.009),.787,z,.022,.021,.118,'#b4b8ae');
    mesh.bar([s*.813,.881,.80],[s*.913,.917,.72],.043,.045,rubber);
    mesh.box(s*.952,.938,.727,.128,.078,.139,body,.45);
    mesh.box(s*.952,.938,.654,.099,.051,.009,'#8e9d9d',.8);
    mesh.bar([s*.826,.273,-.90],[s*.826,.273,.87],.04,.037,'#525c5b');
    // A pair of folded creases runs from the cowl toward the headlamps.
    for(const [a,b] of [[1.03,1.30],[1.30,1.62],[1.62,1.91],[1.91,2.085]]){
      const ridge=z=>s*(.64-.125*(z-1.03));
      const h=z=>belt(z)+.041;
      mesh.face([[ridge(a),h(a),a],[ridge(b),h(b),b],[ridge(b)+s*.013,h(b)+.009,b],[ridge(a)+s*.013,h(a)+.009,a]],body,[s,1,0],.8);
    }
  }
  const L=ends(-1),R=ends(1);
  const wind=(back,u,h)=>{
    const A=back ? L.B : L.F,B=back?R.B:R.F,C=back?L.b:L.f,D=back?R.b:R.f;
    return mixPoint(mixPoint(A,B,u),mixPoint(C,D,u),h);
  };
  for(const back of [false,true]){
    const p=(u,h,shift=0)=>{const out=wind(back,u,h);out[2]+=(back?-1:1)*shift;out[1]+=.001;return out;};
    mesh.face([p(0,0),p(1,0),p(1,1),p(0,1)],body,[0,.65,back?-1:1],.5);
    mesh.face([p(.025,.024,.003),p(.975,.024,.003),p(.975,.974,.003),p(.025,.974,.003)],rubber,[0,.65,back?-1:1],.4);
    mesh.face([p(.045,.073,.006),p(.955,.073,.006),p(.955,.92,.006),p(.045,.92,.006)],back?'#607478':'#667e85',[0,.6,back?-1:1],.79);
    mesh.face([p(.046,.14,.008),p(.15,.10,.008),p(.69,.919,.008),p(.48,.919,.008)],back?'#71858a':'#90a1a0',[0,.61,back?-1:1],.8);
    mesh.face([p(.16,.10,.008),p(.185,.10,.008),p(.72,.919,.008),p(.691,.919,.008)],'#a0aca7',[0,.61,back?-1:1],.78);
    if(!back){
      mesh.bar(p(.13,.091,.013),p(.64,.155,.013),.014,.012,rubber);
      mesh.bar(p(.55,.095,.013),p(.90,.132,.013),.012,.011,rubber);
    }
  }
  const sections=[ [bottomBack,-.792,glassLow], [topBack-.064,-.56,roofH-.012], [topBack+.11,-.571,roofH+.006], [topFront-.13,-.565,roofH+.004], [topFront+.036,-.56,roofH-.019] ];
  // Only the raised roof portion is sheet metal; the rear window stays visible.
  for(let i=1;i<sections.length-1;i++){
    const [za,wa,ha]=sections[i], [zb,wb,hb]=sections[i+1];
    mesh.face([[wa,ha,za],[-wa,ha,za],[-wb,hb,zb],[wb,hb,zb]],body,[0,1,0],.66);
  }
  for(const s of [-1,1]) {
    mesh.face([[s*.56,roofH-.012,topBack-.064],[s*.57,roofH+.005,topBack+.10],[s*.565,roofH+.004,topFront-.13],[s*.56,roofH-.019,topFront+.036],ends(s).f,ends(s).b],body,[s,.9,0],.58);
  }
  mesh.face([L.f,R.f,[.56,roofH-.019,topFront+.036],[-.56,roofH-.019,topFront+.036]],body,[0,.85,1]);
  mesh.face([L.b,R.b,[.56,roofH-.012,topBack-.064],[-.56,roofH-.012,topBack-.064]],body,[0,.85,-1]);
  if(touring){
    for(const s of [-1,1]){
      mesh.bar([s*.51,roofH+.043,topBack-.006],[s*.51,roofH+.043,topFront-.10],.030,.029,'#667174');
      for(const z of [topBack+.07,topFront-.17]) mesh.box(s*.51,roofH+.018,z,.047,.039,.084,'#545f60');
    }
  }
  return mesh.freeze();
}

function buildScene(cycle) {
  const bays=cycle?2:3, tiers=cycle?2:3;
  const rack=new Mesh();
  structure(rack,bays,tiers,cycle);
  const meshes=[rack];
  const motion=[];
  function bayX(index){return (index-(bays-1)/2)*BAY;}
  function placeCar(index,level,paint,type,kind) {
    const car=vehicle(paint,type,kind!=='exit'); const base=[bayX(index),BASE+level*LEVEL,0];
    car.offset=base.slice(); meshes.push(car);
    if(kind) motion.push({mesh:car,base,kind});
    if(kind==='exit') {
      // Separate axle meshes let the tyres roll and follow the height of the entry lip.
      for(const axle of [-1.33,1.33]){
        const wheels=new Mesh();
        for(const side of [-1,1]) wheel(wheels,side,0,0);
        wheels.freeze();meshes.push(wheels);motion.push({mesh:wheels,base,kind:'wheels',axle});
      }
    }
  }
  function pallet(index, level, accent, kind) {
    const x=bayX(index), y=BASE+level*LEVEL;
    if(kind) {
      const part=new Mesh(); platform(part,0,0,accent);
      part.freeze(); const base=[x,y,0];part.offset=base.slice();
      meshes.push(part);motion.push({mesh:part,base,kind});
    } else platform(rack,x,y,accent);
  }
  function suspension(index, level, kind) {
    const ropes=new Mesh();
    for(const side of [-1,1]) for (const z of [-2.20,2.12]) {
      const x=side*(BAY/2-.105);
      ropes.bar([x,0,z],[x,-1,z],.019,.019,material.dark);
    }
    ropes.freeze();
    const base=[bayX(index),BASE+level*LEVEL+.14,0];
    ropes.offset=base.slice(); ropes.stretch=.10; meshes.push(ropes);
    motion.push({mesh:ropes,base,kind});
  }
  if(cycle) {
    suspension(0,1,'cycleRopes');
    pallet(0,0,true,'slide');
    placeCar(0,0,'#99a9a7','touring','slide');
    pallet(0,1,true,'lower');
    placeCar(0,1,'#eb6732','saloon','exit');
    pallet(1,1,false);
    placeCar(1,1,'#e6e2d7','touring');
  } else {
    suspension(2,1,'heroRopes');
    pallet(0,0,false); pallet(1,0,false);
    placeCar(1,0,'#dedacb','saloon');
    placeCar(0,0,'#647876','touring');
    pallet(0,1,false); pallet(1,1,false); pallet(2,1,true,'showLift');
    placeCar(0,1,'#a2aeac','saloon');
    placeCar(2,1,'#e7dfc8','touring','showLift');
    pallet(0,2,false); pallet(1,2,false); pallet(2,2,true);
    placeCar(0,2,'#ecebdd','touring');
    placeCar(2,2,'#e76932','saloon');
    for(let n=0;n<3;n++) guides(rack,bayX(n),BASE+2*LEVEL+.2,BASE+LEVEL);
  }
  rack.freeze();
  return {meshes,motion,cycle,bays,tiers};
}

const LIGHT=unit([-.76,1.59,1.04]);
const LIGHT_RIGHT=unit(cross([0,1,0],LIGHT));
const LIGHT_UP=unit(cross(LIGHT,LIGHT_RIGHT));
const LIGHT_CENTER=[0,1.7,.8];
function cameraFor(scene,width,height,input) {
  const yaw=(scene.cycle ? -26.5 : -34 + input.x*9.5 + input.t*6.5)*PI/180;
  const pitch=(scene.cycle ? 22.5 : 21.5 - input.y*5.5 + input.t*2)*PI/180;
  const right=[Math.cos(yaw),0,-Math.sin(yaw)];
  const eye=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  const up=unit(cross(eye,right));
  const travel=scene.cycle?5.35*phase(input.t,.785,.987):0;
  const X=scene.bays*BAY/2+.19;
  const yMax=scene.cycle?BASE+LEVEL+1.49:BASE+2*LEVEL+1.74;
  const zFar=2.86;
  const bounds=[];
  for(const x of [-X,X]) for(const y of [-.10,yMax]) for(const z of [-2.70,zFar]) bounds.push([x,y,z]);
  if(travel>0) {
    for (const x of [-BAY/2-.95,-BAY/2+.95]) for(const y of [.12,1.56]) bounds.push([x,y,travel+2.15]);
  }
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const pos of bounds) {
    const x=dot(pos,right), y=dot(pos,up);
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  // Extra space at the base keeps cast shadows inside the presentation.
  minY-=.19;
  const margin=width<430?.039:.036;
  const pixels=Math.min(width*(1-2*margin)/(maxX-minX),height*(1-2*margin)/(maxY-minY));
  const center=add(scale(right,(minX+maxX)/2),scale(up,(minY+maxY)/2));
  return {right,up,eye,center,pixels,clip:[pixels*2/width,pixels*2/height]};
}

function poseScene(scene,t){
  const slide=phase(t,.105,.407), vertical=phase(t,.427,.755), exit=phase(t,.785,.987);
  const heroLift=phase(t,0,.92),travel=5.35*exit;
  const trackHeight=z=>BASE-(BASE-.012)*phase(z,2.29,3.02);
  const front=trackHeight(travel+1.33),rear=trackHeight(travel-1.33);
  const tilt=Math.atan2(rear-front,2.66), chassisHeight=(front+rear)/2;
  const lowered=-LEVEL*vertical+chassisHeight-BASE;
  for(const item of scene.motion) {
    const mesh=item.mesh;
    if(item.kind==='cycleRopes'||item.kind==='heroRopes'){
      mesh.stretch=.10+(item.kind==='cycleRopes'?LEVEL*vertical:1.35*heroLift);
      continue;
    }
    let x=0,y=0,z=0;
    if(item.kind==='slide') x=BAY*slide;
    if(item.kind==='lower') y=-LEVEL*vertical;
    if(item.kind==='exit'){
      y=lowered;z=travel;mesh.pitch=tilt;
    }
    if(item.kind==='wheels'){
      y=lowered+.303*Math.cos(tilt)-item.axle*Math.sin(tilt);
      z=travel+.303*Math.sin(tilt)+item.axle*Math.cos(tilt);
      mesh.pitch=tilt+travel/.303;
    }
    if(item.kind==='showLift') y=-1.35*heroLift;
    mesh.offset=[item.base[0]+x,item.base[1]+y,item.base[2]+z];
  }
}

const shadowVertex = `
  attribute vec3 position;
  uniform vec3 offset, rightAxis, upAxis, eyeAxis, center;
  uniform float stretch;
  uniform vec2 turn;
  void main(){
    vec2 yz=vec2(position.y*stretch*turn.x-position.z*turn.y,position.y*stretch*turn.y+position.z*turn.x);
    vec3 world=vec3(position.x,yz)+offset-center;
    gl_Position=vec4(dot(world,rightAxis)/9.2,dot(world,upAxis)/9.2,-dot(world,eyeAxis)/17.5,1.);
  }`;
const shadowFragment = `
  precision highp float;
  void main(){
    float z=gl_FragCoord.z*255.;
    gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
  }`;
const mainVertex = `
  attribute vec3 position,normal,paint;
  attribute float gloss;
  uniform vec3 offset,rightAxis,upAxis,eyeAxis,center;
  uniform vec2 clip,turn;
  uniform float stretch;
  varying vec3 worldPos, surface, albedo;
  varying float sheen;
  void main(){
    vec2 yz=vec2(position.y*stretch*turn.x-position.z*turn.y,position.y*stretch*turn.y+position.z*turn.x);
    worldPos=vec3(position.x,yz)+offset;
    vec3 p=worldPos-center;
    gl_Position=vec4(dot(p,rightAxis)*clip.x,dot(p,upAxis)*clip.y,-dot(p,eyeAxis)/26.,1.);
    surface=vec3(normal.x,normal.y*turn.x-normal.z*turn.y,normal.y*turn.y+normal.z*turn.x);
    albedo=paint; sheen=gloss;
  }`;
const mainFragment = `
  precision highp float;
  varying vec3 worldPos, surface, albedo;
  varying float sheen;
  uniform vec3 lightDir,lightRight,lightUp,lightCenter,eyeAxis;
  uniform vec2 floorSize;
  uniform float floorPass,shadowAvailable,shadowStep;
  uniform sampler2D shadowMap;
  float sampleShadow(vec2 uv,float z) {
    vec4 s=texture2D(shadowMap,uv);
    return step(s.r+s.g/255.+0.0016,z);
  }
  float darkness(vec3 normal) {
    vec3 p=worldPos-lightCenter;
    vec2 uv=vec2(dot(p,lightRight),dot(p,lightUp))/18.4+.5;
    float z=.5-dot(p,lightDir)/35.;
    if(shadowAvailable<.5 || uv.x<0. || uv.y<0. || uv.x>1. || uv.y>1.) return 0.;
    float stepSize=shadowStep*(floorPass>.5?2.35:1.15);
    float sum=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sum+=sampleShadow(uv+vec2(float(i),float(j))*stepSize,z);
    return sum/9.;
  }
  void main(){
    vec3 n=normalize(surface);
    float shadow=darkness(n);
    if(floorPass>.5) {
      vec2 pos=worldPos.xz;
      float dist=length(pos/floorSize);
      float fade=1.-smoothstep(.56,1.48,dist);
      vec2 grid=abs(fract(pos*.68+.5)-.5);
      float line=1.-smoothstep(.004,.018,min(grid.x,grid.y));
      float fog=exp(-dot(pos/vec2(floorSize.x*.82,floorSize.y*.72),pos/vec2(floorSize.x*.82,floorSize.y*.72))*2.5);
      float alpha=clamp(shadow*.20+fade*line*.077+fog*.095,0.,.38);
      if(alpha<.002)discard;
      gl_FragColor=vec4(vec3(.38,.42,.39)*alpha,alpha);
      return;
    }
    float diffuse=max(dot(n,lightDir),0.);
    float skylight=.715 + .087*max(n.y,0.) + .032*max(-n.z,0.);
    float illumination=skylight + diffuse*.30*(1.-.70*shadow) - .068*shadow;
    float spec=pow(max(dot(n,normalize(lightDir+eyeAxis)),0.),23.)*sheen*.30*(1.-shadow*.7);
    gl_FragColor=vec4(albedo*illumination+vec3(spec),1.);
  }`;

function makeProgram(gl,vertex,fragment) {
  const shaders=[ [gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment] ].map(([type,source])=>{
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  });
  const program=gl.createProgram();
  for(const sh of shaders)gl.attachShader(program,sh);
  gl.linkProgram(program);
  for(const sh of shaders)gl.deleteShader(sh);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS),uniforms={};
  for(let i=0;i<count;i++) {
    const name=gl.getActiveUniform(program,i).name;
    uniforms[name]=gl.getUniformLocation(program,name);
  }
  const attributes={};
  for(const name of ['position','normal','paint','gloss']){
    const n=gl.getAttribLocation(program,name);
    if(n>=0)attributes[name]=n;
  }
  return {program,uniforms,attributes};
}

function webGLRenderer(canvas,scene) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,powerPreference:'low-power',preserveDrawingBuffer:false});
  if(!gl) return null;
  const main=makeProgram(gl,mainVertex,mainFragment), depth=makeProgram(gl,shadowVertex,shadowFragment);
  const ground=new Mesh();
  ground.face([[-18,-.022,-18],[-18,-.022,18],[18,-.022,18],[18,-.022,-18]],'#888b82',[0,1,0]);
  ground.freeze();
  for(const mesh of [...scene.meshes,ground]) {
    mesh.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
  }
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const mapSize=Math.min(1024,limit);
  const shadowTexture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,shadowTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,mapSize,mapSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer(), depthBuffer=gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTexture,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,mapSize,mapSize);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
  const hasShadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  const attrLayout={position:[3,0],normal:[3,12],paint:[3,24],gloss:[1,36]};
  const active=[];
  function enable(program) {
    gl.useProgram(program.program);
    for(const location of active)gl.disableVertexAttribArray(location);
    active.length=0;
    for(const location of Object.values(program.attributes)){
      gl.enableVertexAttribArray(location); active.push(location);
    }
  }
  function draw(mesh,program) {
    gl.uniform3fv(program.uniforms.offset,mesh.offset);
    gl.uniform1f(program.uniforms.stretch,mesh.stretch ?? 1);
    gl.uniform2f(program.uniforms.turn,Math.cos(mesh.pitch||0),Math.sin(mesh.pitch||0));
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    for(const [key,location] of Object.entries(program.attributes)) {
      gl.vertexAttribPointer(location,attrLayout[key][0],gl.FLOAT,false,40,attrLayout[key][1]);
    }
    gl.drawArrays(gl.TRIANGLES,0,mesh.data.length/10);
  }
  function renderShadow(){
    // The shadow projection depends on the machinery, never on pointer orbit.
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,mapSize,mapSize);
    gl.disable(gl.BLEND);gl.clearColor(1,1,1,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    enable(depth);
    const u=depth.uniforms;
    gl.uniform3fv(u.rightAxis,LIGHT_RIGHT);gl.uniform3fv(u.upAxis,LIGHT_UP);
    gl.uniform3fv(u.eyeAxis,LIGHT);gl.uniform3fv(u.center,LIGHT_CENTER);
    for(const mesh of scene.meshes)draw(mesh,depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  return {
    draw(width,height,camera,shadowDirty){
      if(hasShadow&&shadowDirty)renderShadow();
      gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      enable(main);
      const u=main.uniforms;
      gl.uniform3fv(u.rightAxis,camera.right);gl.uniform3fv(u.upAxis,camera.up);gl.uniform3fv(u.eyeAxis,camera.eye);
      gl.uniform3fv(u.center,camera.center);gl.uniform2fv(u.clip,camera.clip);
      gl.uniform3fv(u.lightDir,LIGHT);gl.uniform3fv(u.lightCenter,LIGHT_CENTER);
      gl.uniform3fv(u.lightRight,LIGHT_RIGHT);gl.uniform3fv(u.lightUp,LIGHT_UP);
      gl.uniform1f(u.shadowAvailable,hasShadow?1:0);gl.uniform1f(u.shadowStep,1/mapSize);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.uniform1i(u.shadowMap,0);
      gl.uniform2fv(u.floorSize,[scene.bays*BAY/2+2.6,scene.cycle?7.0:5.1]);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.floorPass,1);draw(ground,main);gl.disable(gl.BLEND);
      gl.uniform1f(u.floorPass,0);
      for(const mesh of scene.meshes)draw(mesh,main);
    },
    destroy(){
      for(const mesh of [...scene.meshes,ground])gl.deleteBuffer(mesh.buffer);
      gl.deleteProgram(main.program);gl.deleteProgram(depth.program);
      gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(depthBuffer);gl.deleteTexture(shadowTexture);
    }
  };
}

// A depth buffer keeps long beams, glass and moving pallets in the correct order on a device without WebGL.
function canvasRenderer(canvas,scene) {
  const ctx=canvas.getContext('2d');
  const surface=document.createElement('canvas'),drawing=surface.getContext('2d');
  let image, pixels, depth;
  function reset(width,height){
    if(!image||surface.width!==width||surface.height!==height){
      surface.width=width;surface.height=height;
      image=drawing.createImageData(width,height);
      pixels=new Uint32Array(image.data.buffer);
      depth=new Float32Array(width*height);
    }
    pixels.fill(0);depth.fill(-1e6);
  }
  function triangle(w,h,X0,Y0,Z0,X1,Y1,Z1,X2,Y2,Z2,paint){
    const denom=(Y1-Y2)*(X0-X2)+(X2-X1)*(Y0-Y2);
    if(Math.abs(denom)<.06)return;
    const minX=Math.max(0,Math.ceil(Math.min(X0,X1,X2)-.5));
    const maxX=Math.min(w-1,Math.floor(Math.max(X0,X1,X2)-.5));
    const minY=Math.max(0,Math.ceil(Math.min(Y0,Y1,Y2)-.5));
    const maxY=Math.min(h-1,Math.floor(Math.max(Y0,Y1,Y2)-.5));
    const ax=(Y1-Y2)/denom,bx=(Y2-Y0)/denom;
    const ay=(X2-X1)/denom,by=(X0-X2)/denom;
    let rowA=ax*(minX+.5-X2)+ay*(minY+.5-Y2);
    let rowB=bx*(minX+.5-X2)+by*(minY+.5-Y2);
    for(let y=minY;y<=maxY;y++,rowA+=ay,rowB+=by) {
      let a=rowA,b=rowB,index=y*w+minX;
      for(let x=minX;x<=maxX;x++,a+=ax,b+=bx,index++){
        if(a<-.00001||b<-.00001||a+b>1.00001)continue;
        const z=Z2+a*(Z0-Z2)+b*(Z1-Z2);
        if(z>=depth[index]){depth[index]=z;pixels[index]=paint;}
      }
    }
  }
  return {
    draw(width,height,camera) {
      const sampling=Math.min(1.6,940/width,770/height);
      const w=Math.max(1,Math.round(width*sampling)),h=Math.max(1,Math.round(height*sampling));
      reset(w,h);
      const R=camera.right,U=camera.up,D=camera.eye,px=camera.pixels,scaled=px*sampling;
      const ox=w/2-dot(camera.center,R)*scaled,oy=h/2+dot(camera.center,U)*scaled;
      const halfLight=unit(add(LIGHT,D));
      const VX=[],VY=[],VZ=[];
      for(const mesh of scene.meshes){
        const d=mesh.data,o=mesh.offset,sy=mesh.stretch??1;
        const cos=Math.cos(mesh.pitch||0),sin=Math.sin(mesh.pitch||0);
        for(let i=0;i<d.length;i+=30){
          const nx=d[i+3],ny=d[i+4]*cos-d[i+5]*sin,nz=d[i+4]*sin+d[i+5]*cos;
          if(nx*D[0]+ny*D[1]+nz*D[2]<-.045)continue;
          const light=Math.max(0,nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2]);
          const shine=Math.pow(Math.max(0,nx*halfLight[0]+ny*halfLight[1]+nz*halfLight[2]),23)*d[i+9]*.24;
          const shade=.705+.087*Math.max(0,ny)+.032*Math.max(-nz,0)+light*.30;
          const red=Math.min(255,Math.round(255*(d[i+6]*shade+shine)));
          const green=Math.min(255,Math.round(255*(d[i+7]*shade+shine)));
          const blue=Math.min(255,Math.round(255*(d[i+8]*shade+shine)));
          const paint=(255<<24)|(blue<<16)|(green<<8)|red;
          for(let k=0;k<3;k++){
            const pos=i+k*10,x=d[pos]+o[0],py=d[pos+1]*sy,pz=d[pos+2];
            const y=py*cos-pz*sin+o[1],z=py*sin+pz*cos+o[2];
            VX[k]=ox+scaled*(x*R[0]+z*R[2]);VY[k]=oy-scaled*(x*U[0]+y*U[1]+z*U[2]);
            VZ[k]=x*D[0]+y*D[1]+z*D[2];
          }
          triangle(w,h,VX[0],VY[0],VZ[0],VX[1],VY[1],VZ[1],VX[2],VY[2],VZ[2],paint);
        }
      }
      drawing.putImageData(image,0,0);
      ctx.clearRect(0,0,width,height);
      const point=(x,y,z)=>[width/2+(R[0]*x+R[2]*z-dot(camera.center,R))*px,height/2-(U[0]*x+U[1]*y+U[2]*z-dot(camera.center,U))*px];
      const baseX=scene.bays*BAY/2,sz=3.4;
      ctx.save();ctx.fillStyle='rgba(72,80,72,.22)';ctx.filter='blur('+Math.max(2,px*.13)+'px)';
      ctx.beginPath();ctx.moveTo(...point(-baseX-.1,0,-sz));ctx.lineTo(...point(baseX+1.15,0,-sz-1));
      ctx.lineTo(...point(baseX+1.15,0,sz-.8));ctx.lineTo(...point(-baseX+.3,0,sz));ctx.closePath();ctx.fill();ctx.restore();
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.drawImage(surface,0,0,width,height);
    },
    destroy(){surface.width=0;surface.height=0;}
  };
}

function mount(element,cycle) {
  const scene=buildScene(cycle);
  const makeCanvas=()=>{
    const canvas=document.createElement('canvas');
    canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    canvas.setAttribute('aria-hidden','true');
    return canvas;
  };
  let canvas=makeCanvas(), renderer;
  try { renderer=webGLRenderer(canvas,scene); } catch { renderer=null; }
  if(!renderer){canvas=makeCanvas();renderer=canvasRenderer(canvas,scene);canvas.dataset.renderer='canvas';}
  else canvas.dataset.renderer='webgl';
  element.append(canvas);
  if(!element.hasAttribute('role'))element.setAttribute('role','img');
  if(!element.hasAttribute('aria-label'))element.setAttribute('aria-label',cycle ? 'Работа двухуровневого паркинга PUZZLE. Нижний ряд освобождает место, верхняя платформа опускается, автомобиль выезжает.' : 'Аксонометрическая модель трёхуровневой механизированной парковки с автомобилями, стальными стойками и подвижными платформами.');
  const input={x:0,y:0,t:0};
  let frame=0,prevProgress=-1,disposed=false,lastWidth=0,lastHeight=0;
  function draw() {
    frame=0;
    if(disposed)return;
    const bounds=element.getBoundingClientRect();
    const dpr=Math.min(window.devicePixelRatio||1,1.85);
    const w=Math.round(bounds.width*dpr),h=Math.round(bounds.height*dpr);
    if(w<2||h<2)return;
    const resized=w!==lastWidth||h!==lastHeight;
    if(resized){canvas.width=w;canvas.height=h;lastWidth=w;lastHeight=h;}
    const moved=input.t!==prevProgress;
    if(moved)poseScene(scene,input.t);
    const camera=cameraFor(scene,w,h,input);
    renderer.draw(w,h,camera,moved||resized);
    prevProgress=input.t;
  }
  function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(draw);}
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  if(observer)observer.observe(element);
  else window.addEventListener('resize',schedule);
  function change(x,y,t) {
    const X=clamp(Number(x)||0,-1,1),Y=clamp(Number(y)||0,-1,1),T=clamp(Number(t)||0,0,1);
    if(Math.abs(X-input.x)+Math.abs(Y-input.y)+Math.abs(T-input.t)<.00006)return;
    input.x=X;input.y=Y;input.t=T;schedule();
  }
  function destroy(){
    disposed=true;
    if(frame)cancelAnimationFrame(frame);
    observer?.disconnect();window.removeEventListener('resize',schedule);
    renderer.destroy();canvas.remove();
  }
  // Recover the illustration even if the device temporarily loses its GPU context.
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    if(disposed)return;
    const old=canvas;
    canvas=makeCanvas();canvas.dataset.renderer='canvas';
    renderer=canvasRenderer(canvas,scene);old.replaceWith(canvas);
    lastWidth=0;lastHeight=0;prevProgress=-1;schedule();
  },{once:true});
  draw();
  return cycle?{setProgress:t=>change(0,0,t),destroy}:{setPose:change,destroy};
}

export function mountHero(element) { return mount(element,false); }
export function mountCycle(element) { return mount(element,true); }
