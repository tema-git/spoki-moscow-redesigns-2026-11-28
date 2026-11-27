// Axonometric workshop drawings. Every point is in machine coordinates (x, height, depth).
const metal = ['#f0f2eb','#d4d9d1','#a9b4ae'];
const blue = ['#7ac7e1','#498da9','#376b83'];
const ink = ['#3e5159','#25333a','#19272f'];
const steel = ['#d6dfda','#a8b8b6','#798d91'];
const white = ['#fffefa','#f1eee2','#c9d0cb'];
const black = ['#27353b','#17272d','#111c23'];
const amber = ['#ffe378','#eeb73b','#c48127'];
const sheet = ['#fffdf4','#e1dfd4','#c9cebf'];
const pink = '#e85674';

function drawing() {
  const shapes = []; let layer = '';
  function poly(points, fill, edge='', width=0.45) {shapes.push({points, fill, edge, width, layer});}
  function line(points, color, width=0.7) {poly(points, '', color, width);}
  function box(x,y,z,w,h,d,colors=metal,stroke='') {
    const X=x+w, Y=y+h, Z=z+d;
    poly([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],colors[1],stroke);
    poly([[X,y,Z],[X,y,z],[X,Y,z],[X,Y,Z]],colors[2],stroke);
    poly([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],colors[0],stroke);
  }
  function patch(x,y,z,w,h,color) {poly([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],color);}
  function top(x,y,z,w,d,color) {poly([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color);}
  function side(x,y,z,h,d,color) {poly([[x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z]],color);}
  function circle(x,y,z,r,color,plane='front',rz=r) {
    const points=Array.from({length:32},(_,i)=>{const t=i*Math.PI/16; return plane==='front'?[x+r*Math.cos(t),y+rz*Math.sin(t),z]:plane==='side'?[x,y+r*Math.cos(t),z+rz*Math.sin(t)]:[x+r*Math.cos(t),y,z+rz*Math.sin(t)];});
    poly(points,color);
  }
  function cyl(x,y,z,rad,h,col=metal) {
    const ring=(height)=>Array.from({length:18},(_,i)=>[x+rad*Math.cos(i*Math.PI/9),height,z+rad*Math.sin(i*Math.PI/9)]);
    const lo=ring(y), hi=ring(y+h);
    for(let i=0;i<18;i++){const j=(i+1)%18;if((Math.cos(i*Math.PI/9)*.52+Math.sin(i*Math.PI/9)*.85)>-.2)poly([lo[i],lo[j],hi[j],hi[i]],i<4?col[2]:col[1]);}poly(hi,col[0]);
  }
  function beam(a,b,width,col=ink) {const dx=b[0]-a[0],dy=b[1]-a[1];const n=Math.hypot(dx,dy)||1;const ox=dy/n*width*.5,oy=-dx/n*width*.5;
    poly([[a[0]-ox,a[1]-oy,a[2]],[a[0]+ox,a[1]+oy,a[2]],[b[0]+ox,b[1]+oy,b[2]],[b[0]-ox,b[1]-oy,b[2]]],col[1]);
    line([a,b],col[0],Math.max(.6,width*.13));
  }
  function set(s){layer=s;}
  return {shapes,poly,line,box,patch,top,side,circle,cyl,beam,set};
}

function printedSheet(d,x,y,z,w,h) {
  const {top,poly,circle}=d;top(x,y,z,w,h,'#faf4dc');
  top(x+w*.06,y+.05,z+h*.07,w*.52,h*.78,'#139cb1');
  circle(x+w*.31,y+.10,z+h*.47,w*.16,'#a8e4d0','top',h*.26);
  poly([[x+w*.06,y+.11,z+h*.8],[x+w*.36,y+.11,z+h*.19],[x+w*.57,y+.11,z+h*.8]],'#175365');
  top(x+w*.63,y+.12,z+h*.1,w*.29,h*.07,'#26383c');
  for(let i=0;i<6;i++)top(x+w*.63,y+.12,z+h*(.24+i*.072),w*(i===5?.17:.28),h*.018,'#58665e');
  ['#279fb9',pink,'#efbe35','#28363b'].forEach((c,i)=>top(x+w*(.63+i*.072),y+.12,z+h*.78,w*.052,h*.095,c));
}

function cutter() {
  const d=drawing(),{box,patch,top,side,poly,line,circle,cyl,beam,set}=d;
  for(const z of [-40,37])for(const x of [-73,72]){
    cyl(x,0,z,5.8,2.2,black);cyl(x,2.2,z,2.1,7,steel);cyl(x,7,z,4,2,steel);
  }
  box(-83,9,-49,166,84,98,ink);
  box(-78,10,48,155,77,2.5,metal);
  box(-79,9.8,49,13,77,2.4,ink);box(60,9.8,49,18,77,2.4,ink);
  patch(-63,13,51,118,70,'#c6cfc8');patch(-61,15,51.3,114,66,'#d8ddd2');
  // Edge seams, service cover and cooling louvers on the right-hand cabinet.
  side(83.1,12,-45,74,89,'#38474c');side(83.3,20,-36,60,58,'#7c8d8e');
  side(83.5,22,-34,56,54,'#8e9b98');
  for(let i=0;i<13;i++)side(83.8,43+i*2.5,-27,.8,36,'#4a5d61');
  for(const z of [-32,18])for(const y of [24,76])circle(83.9,y,z,1.05,'#d5dcd8','side');
  circle(-72,62,52,5.6,'#bbc8c3');circle(-72,62,52.1,4.4,'#35474e');circle(-72,62,52.2,3.4,'#a4bbbf');
  line([[-74,60,52.4],[-70.5,63,52.4]],'#465256',.9);
  patch(64,62,52.5,10,10,'#ecc33f');circle(69,67,53,3.9,'#b33f3b');circle(68.5,67.6,53.2,2.5,'#ec6352');
  // Pedal and suspension rods.
  beam([-43,23,52],[-45,6,64],2.3,ink);beam([47,23,52],[45,6,64],2.3,ink);
  box(-45,5.3,61,90,2.7,6.5,amber);
  for(let i=0;i<14;i++)top(23+i*1.3,8.2,61.4,.48,5,'#8e6827');
  box(-89,87,-54,178,7,112,ink);box(-116,95,-63,232,7.5,146,metal);
  box(-116,102.5,-63,232,2.5,146,steel);
  // Air table and the front control rail.
  top(-111,105.06,-59,222,136,'#a5b7ba');
  for(let x=-99;x<105;x+=13)for(let z=-48;z<79;z+=13)circle(x,105.15,z,.66,'#526972','top');
  for(let x=-105;x<106;x+=4)line([[x,105.22,77],[x,105.22,77+(x%5===0?4.5:2.1)]],'#465b63',.4);
  patch(-111,95.2,83.1,223,7,'#bcc8c3');
  for(const x of [-99,88]){patch(x,95.65,83.5,12,5.8,'#23343a');patch(x+1.5,96.5,83.8,9,4,'#91b1aa');}
  circle(62,99,84,4.1,'#18272f');circle(62,99,84.1,2.8,'#cad5cc');
  // Back gauge, throat and vertical guides.
  box(-84,105.2,-53,168,5,4,ink);
  box(-91,105.2,-59,14,56,66,ink);box(77,105.2,-59,14,56,66,ink);
  box(-78,127,-51,156,24,16,black);
  box(-76,132,-12,152,9,10,ink);
  set('clamp');
  box(-72,123,-5,144,11,5,steel);
  for(let x=-70;x<72;x+=6)box(x,121.5,-4.4,2,2.6,5,black);
  set('paper');box(-49,105.35,6,109,3.7,57,sheet);
  for(const y of [106,106.7,107.4,108.2])line([[-48,y,63.1],[60,y,63.1]],'#b1b5a9',.33);
  printedSheet(d,-49,109.1,6,109,57);set('');
  // Sloped fixed side guards.
  function guard(x,w){
    const z0=-50,z1=65,y0=105,y1=145;
    poly([[x,y0,z0],[x,y1,z0],[x,y0+6,z1],[x,y0,z1]],'#c0c9c3');
    poly([[x+w,y0,z0],[x+w,y1,z0],[x+w,y0+6,z1],[x+w,y0,z1]],'#96a6a6');
    poly([[x,y1,z0],[x+w,y1,z0],[x+w,y0+6,z1],[x,y0+6,z1]],'#e5eae1');
    line([[x+w*.55,137,-26],[x+w*.55,116,46]],'#697d80',1);
  }
  guard(-115,10);guard(105,10);
  box(-94,139,-61,188,32,61,ink);
  box(-78,142,0,157,30,3.1,metal);box(-96,171,-63,192,3.6,69,metal);
  top(-91,174.7,-58,182,58,'#e8ebe1');
  // Touchscreen registration and dimensional scale.
  patch(-31,145,3.3,60,23,'#1a2e38');patch(-28.5,147.6,3.5,55,18.2,'#9dd8e2');
  patch(-27.5,161.9,3.7,53,2.8,'#324e5b');patch(-25,150.2,3.8,25,9.5,'#e1eeeb');
  for(let j=0;j<3;j++)for(let i=0;i<4;i++)patch(3+i*5.1,150+j*3.4,3.9,3.9,2.4,j===0&&i===3?'#f3ca56':'#4e8b9c');
  patch(-21,156.3,3.95,11,.5,'#417687');patch(-21,154.1,3.95,17,.6,'#417687');patch(-21,152.2,3.95,14,.5,'#417687');
  for(const x of [-88,84]) {patch(x,157,.5,4,6,'#788888');circle(x+2,160,.7,1.15,'#bed6c6');}
  patch(49,149,3.5,16,1.0,'#6c7e7f');patch(49,150.9,3.5,10,1,'#6c7e7f');
  for(const x of [-71,72])for(const y of [144,169])circle(x,y,3.3,.73,'#7e8a87');
  return {shapes:d.shapes, center:[0,89,6],zoom:1.73};
}

function machine(kind) {
  if(kind==='cut')return cutter();
  const d=drawing(),{box,patch,top,poly,side,line,beam,circle,cyl}=d;
  function feet(w,depth){for(const x of [-w,w])for(const z of [-depth,depth])box(x-3,1,z-2,8,5,7,ink);}
  function plate(points,fill,edge){poly(points,fill,edge,.65);}
  if(kind==='fold'||kind==='crease'||kind==='plot'||kind==='lam'){
    feet(63,26);box(-75,7,-34,150,10,68,ink);box(-75,17,-34,150,12,68,metal);
    box(-63,28,-32,126,4,60,ink);
    const fold=kind==='fold', lam=kind==='lam';const height=fold?37:lam?34:27;
    for(const x of [-72,60]){box(x,28,-32,12,height,63,blue);side(x+12.05,30,-26,height-7,49,'#638795');}
    box(-60,30,-27,120,height-6,7,ink);
    if(fold){
      plate([[-61,44,-14],[58,44,-14],[58,80,-66],[-61,80,-66]],'#94a8ac','#526c73');
      plate([[-57,48,-17],[56,48,-17],[56,76,-58],[-57,76,-58]],'#d1dddb','#82989a');
      for(const x of [-47,-24,2,25,46])line([[x,47,-18],[x,74,-56]],'#758b91',1.1);
      plate([[-51,42,-11],[50,42,-11],[50,62,-40],[-51,62,-40]],'#fcf8e8','#b6c2ba');
      box(-60,32,8,121,9,13,steel);box(-54,33,21,105,5,4,black);
      box(-70,22,34,139,3,38,steel);printedSheet(d,-44,25.2,39,89,27);
    } else if(lam){
      for(const h of [37,48]){box(-60,h,-7,120,7,12,h===48?steel:ink);line([[-60,h+5,5],[60,h+5,5]],'#d4e3dd',1);}
      box(-63,28,24,128,3,42,metal);printedSheet(d,-39,31.5,23,78,40);
    } else {
      box(-74,46,-25,148,10,33,blue);box(-58,36,7,116,5,6,steel);
      box(-65,27,29,130,2.8,52,steel);printedSheet(d,-43,30,24,92,45);
      if(kind==='plot'){box(-44,39,4,22,7,11,black);patch(-40,40,15.1,4,3,'#d48a63');}
    }
    for(let i=0;i<7;i++)side(72.1,31,-21+i*4,6,1.4,'#364d5b');
    patch(61,36,31.1,9,5,'#263e49');patch(62,37,31.2,7,2.6,'#a8dfdd');
    return {shapes:d.shapes,center:[0,36,4],zoom:2.52};
  }
  if(kind==='print'){
    feet(44,23);box(-50,7,-32,100,61,65,metal);
    for(const y of [12,26,40]){patch(-45,y,33.1,91,11,'#c3cfca');patch(-10,y+7,33.3,21,1.7,'#6e8082');}
    box(-48,68,-30,96,9,63,ink);box(-49,78,-31,98,7,64,steel);
    box(-39,85,-26,76,4,43,metal);top(-29,89.1,-20,54,29,'#e7e5d9');
    box(50,47,-21,28,2.5,45,steel);printedSheet(d,51,50,-18,22,38);
    box(-17,76,31,39,6,12,blue);top(-13,82.1,32,20,7,'#b3dfdc');
    for(let i=0;i<8;i++)side(50.2,49+i*1.5,-24,0.7,24,'#728789');
    return {shapes:d.shapes,center:[5,44,0],zoom:3.05};
  }
  if(kind==='dtf'){
    feet(65,21);box(-69,7,-20,7,41,44,ink);box(62,7,-20,7,41,44,ink);
    box(-76,45,-27,152,12,55,steel);box(-77,57,-29,154,16,50,blue);
    box(-58,51,15,116,8,15,ink);box(-49,48,28,99,2,18,metal);printedSheet(d,-43,50.1,23,88,25);
    patch(50,61,21.1,18,6,'#b8e2df');box(-78,70,-31,156,3,53,metal);
    return {shapes:d.shapes,center:[0,36,0],zoom:2.7};
  }
  if(kind==='pack'){
    feet(61,22);box(-66,6,-22,132,27,46,metal);box(-78,33,-26,156,7,54,ink);
    for(let x=-72;x<74;x+=9)top(x,40.2,-21,5,44,'#a1b4b3');
    box(-47,40,-24,8,51,7,blue);box(-47,84,-24,8,7,55,steel);box(-47,40,23,8,51,8,blue);
    box(3,41,-14,46,23,33,['#e3cb98','#c6a875','#9d8058']);top(22,64.1,-14,5,33,'#d9ba7f');
    patch(22,17,24.2,25,8,'#4a6870');circle(39,21,24.4,2.1,'#e3b54e');
    return {shapes:d.shapes,center:[0,43,0],zoom:2.8};
  }
  if(kind==='supply'){
    box(-55,5,-27,100,15,67,sheet);printedSheet(d,-55,20.2,-27,100,67);
    box(-40,24,-45,100,15,65,sheet);top(-40,39.1,-45,100,65,'#338ca2');
    for(let i=0;i<12;i++)circle(-32+i*7.5,39.4,-41,1.3,'#20383b','top');
    return {shapes:d.shapes,center:[0,20,1],zoom:3.3};
  }
  if(kind==='press'||kind==='staple'){
    feet(45,24);box(-60,6,-30,120,12,67,ink);box(-53,18,-26,106,3,53,steel);
    box(-42,21,-29,84,47,16,blue);box(-45,61,-28,90,9,49,blue);
    box(-29,46,-9,58,15,27,metal);box(-34,42,-11,68,4,32,steel);
    beam([1,67,-17],[24,95,12],4,ink);box(13,94,10,28,4,6,ink);
    printedSheet(d,-31,21.2,-5,63,29);
    return {shapes:d.shapes,center:[0,47,4],zoom:2.95};
  }
  if(kind==='glue'){
    feet(63,23);box(-72,6,-32,144,31,65,metal);box(-73,33,-33,146,5,67,ink);
    box(-66,38,-29,132,3.5,55,steel);box(-60,42,-23,63,10,20,blue);
    box(-48,52,-16,46,24,8,ink);box(-45,53,-9,39,23,3,sheet);
    box(9,42,-10,50,15,26,metal);patch(19,19,33.2,32,10,'#243a43');patch(22,22,33.4,16,5,'#a2d8d6');circle(45,24,33.5,1.7,'#edd16d');
    return {shapes:d.shapes,center:[0,37,0],zoom:2.78};
  }
  feet(54,20);box(-69,7,-28,137,9,61,ink);box(-67,16,-26,134,8,58,metal);
  box(-63,24,-26,126,17,22,blue);box(-57,25,-2,114,4,8,ink);
  printedSheet(d,-47,24.2,5,78,25);
  for(const x of [-57,56]){box(x-3,27,-25,6,15,10,ink);beam([x,37,-20],[x-7,73,-37],3.5,steel);circle(x,37,-15,2.6,'#d0d9cf');}
  box(-65,71,-40,118,4.5,6,ink);
  for(let i=0;i<10;i++)top(-44+i*8,25,-1,2,6,'#79898c');
  return {shapes:d.shapes,center:[0,37,-2],zoom:2.86};
}
export const model=machine;

function projection({center,zoom},state={}) {
  const yaw=.54+(state.x||0)*.22+(state.scroll||0)*.08;
  const pitch=.28+(state.y||0)*.10+(state.scroll||0)*.14;
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch),progress=state.scroll||0;
  return ([x,y,z],layer)=>{
    if(layer==='paper')z+=progress*19;
    if(layer==='clamp')y-=Math.sin(progress*Math.PI)*7;
    x-=center[0];y-=center[1];z-=center[2];
    return [300+(x*a-z*b)*zoom,212+((x*b+z*a)*s-y*c)*zoom];
  };
}
export function toSvg(m,state={}) {
  const project=projection(m,state);
  const paths=m.shapes.map(o=>{
    const pts=o.points.map(p=>project(p,o.layer).map(v=>v.toFixed(2)).join(',')).join(' ');
    const tag=o.fill?'polygon':'polyline';
    return '<'+tag+' points="'+pts+'" fill="'+(o.fill||'none')+'"'+(o.edge?' stroke="'+o.edge+'" stroke-width="'+o.width+'" stroke-linecap="round" stroke-linejoin="round"':'')+'/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420">'+paths.join('')+'</svg>';
}
export function paint(canvas,m,state) {
  const ctx=canvas.getContext('2d'),project=projection(m,state);
  const scale=Math.min(canvas.width/600,canvas.height/420);
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(scale,0,0,scale,(canvas.width-scale*600)/2,(canvas.height-scale*420)/2);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const o of m.shapes){ctx.beginPath();o.points.forEach((p,i)=>{const v=project(p,o.layer);i?ctx.lineTo(...v):ctx.moveTo(...v);});if(o.fill){ctx.closePath();ctx.fillStyle=o.fill;ctx.fill();}if(o.edge){ctx.lineWidth=o.width;ctx.strokeStyle=o.edge;ctx.stroke();}}
}
