/* ArtHouse-55. The three meshes follow the yard's float, main-deck and flybridge drawings. */
(() => {
  'use strict';
  const hosts = Array.from(document.querySelectorAll('[data-boat]'));
  if (!hosts.length) return;

  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, t) => { const f = clamp((t - a) / (b - a)); return f * f * (3 - 2 * f); };
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, b) => a.map(v => v * b);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
  const mid = (a, b) => a.map((v, i) => (v + b[i]) * 0.5);
  const colors = new Map();
  function rgb(hex) {
    if (!colors.has(hex)) colors.set(hex, [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
    return colors.get(hex);
  }
  const PAINT = 0, GLASS = 1, STEEL = 2, TEAK = 3, SOLAR = 4, CLOTH = 5, BOTTOM = 6;
  const ivory = '#f3f0df', white = '#f8f6eb', bevel = '#bdc7bc', teak = '#bc8e62', metal = '#b6c9c9', rubber = '#26363a';
  const vertices = [];
  let layer = 0;

  function triangle(points, color, material = PAINT, normalHint, vertexNormals) {
    let normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    if (normalHint && dot(normalHint, normal) < 0) normal = mul(normal, -1);
    const baseColor = rgb(color);
    for (let i = 0; i < 3; i++) vertices.push(...points[i], ...(vertexNormals ? vertexNormals[i] : normal), ...baseColor, material, layer);
  }
  function polygon(points, color, material = PAINT, normal) {
    if (points.length < 3) return;
    if (points.length === 3) return triangle(points, color, material, normal);
    // Ear clipping retains the two notches in the bow and the tapered side windows.
    const n = [0, 0, 0];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const abs = n.map(Math.abs), skip = abs.indexOf(Math.max(...abs));
    const flat = points.map(p => p.filter((_, i) => i !== skip));
    const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let area = 0;
    for (let i = 0; i < flat.length; i++) { const a = flat[i], b = flat[(i + 1) % flat.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const sign = Math.sign(area) || 1, ids = flat.map((_, i) => i);
    while (ids.length > 3) {
      let found = false;
      for (let i = 0; i < ids.length; i++) {
        const ia = ids[(i + ids.length - 1) % ids.length], ib = ids[i], ic = ids[(i + 1) % ids.length];
        const a = flat[ia], b = flat[ib], c = flat[ic];
        if (sign * area2(a, b, c) <= 1e-8) continue;
        const encloses = ids.some(k => k !== ia && k !== ib && k !== ic && sign * area2(a, b, flat[k]) >= -1e-8 && sign * area2(b, c, flat[k]) >= -1e-8 && sign * area2(c, a, flat[k]) >= -1e-8);
        if (encloses) continue;
        triangle([points[ia], points[ib], points[ic]], color, material, normal || n);
        ids.splice(i, 1); found = true; break;
      }
      if (!found) break;
    }
    for (let i = 1; i < ids.length - 1; i++) triangle([points[ids[0]], points[ids[i]], points[ids[i + 1]]], color, material, normal || n);
  }
  function quad(a, b, c, d, color, material, normal) {
    triangle([a, b, c], color, material, normal);
    triangle([a, c, d], color, material, normal);
  }
  function plate(outline, y, h, top, sides = top, material = PAINT) {
    const bottom = outline.map(([x, z]) => [x, y, z]), roof = outline.map(([x, z]) => [x, y + h, z]);
    polygon(bottom, sides, material, [0, -1, 0]); polygon(roof, top, material, [0, 1, 0]);
    const center = roof.reduce((s, p) => add(s, p), [0, 0, 0]).map(c => c / roof.length);
    for (let i = 0; i < roof.length; i++) {
      const j = (i + 1) % roof.length;
      const side = sub(mid(roof[i], roof[j]), center); side[1] = 0;
      quad(bottom[i], bottom[j], roof[j], roof[i], sides, material, side);
    }
  }
  function box(x1, y1, z1, x2, y2, z2, top, side = top, material = PAINT) {
    plate([[x1, z1], [x2, z1], [x2, z2], [x1, z2]], y1, y2 - y1, top, side, material);
  }
  function rod(a, b, r, color = metal, material = STEEL, sides = 7) {
    const dir = unit(sub(b, a));
    const u = unit(cross(dir, Math.abs(dir[1]) < .92 ? [0, 1, 0] : [1, 0, 0]));
    const v = unit(cross(dir, u));
    const normal = i => add(mul(u, Math.cos(TAU * i / sides)), mul(v, Math.sin(TAU * i / sides)));
    for (let i = 0; i < sides; i++) {
      const n = normal(i), m = normal(i + 1), q = mul(n, r), s = mul(m, r);
      triangle([add(a, q), add(b, q), add(b, s)], color, material, n, [n, n, m]);
      triangle([add(a, q), add(b, s), add(a, s)], color, material, m, [n, m, m]);
    }
  }
  function trace(points, r, color, material = STEEL) {
    for (let i = 1; i < points.length; i++) rod(points[i - 1], points[i], r, color, material, 6);
  }
  function hull(zSign) {
    const stations = [
      [-8.32, 2.66, .026, 1.89], [-8.09, 2.65, .26, 1.92], [-7.77, 2.60, .48, 1.91],
      [-7.2, 2.56, .71, 1.87], [-6.3, 2.53, .91, 1.84], [-4.9, 2.5, 1.05, 1.81],
      [-2.4, 2.49, 1.13, 1.78], [1.5, 2.48, 1.17, 1.76], [4.6, 2.52, 1.12, 1.73],
      [6.5, 2.58, 1.03, 1.69], [7.61, 2.62, .96, 1.57], [8.04, 2.65, .87, 1.36]
    ];
    function section([x, center, width, y]) {
      const rise = Math.max(0, Math.abs(x) - 6) * .095;
      return [[1, y], [.995, 1.60], [.97, .66], [.89, .15], [.86, .075], [.82, -.035],
        [.61, -.40 + rise], [.12, -.62 + rise], [-.29, -.62 + rise], [-.66, -.41 + rise], [-.88, .02], [-.99, .8], [-1, y - .045]]
        .map(([w, h]) => [x, h, zSign * (center + w * width)]);
    }
    const ribs = stations.map(section);
    const normalAt = (i, j) => {
      const u = sub(ribs[Math.min(ribs.length - 1, i + 1)][j], ribs[Math.max(0, i - 1)][j]);
      const d = sub(ribs[i][Math.min(ribs[i].length - 1, j + 1)], ribs[i][Math.max(0, j - 1)]);
      return mul(unit(cross(u, d)), -zSign);
    };
    const shade = [ivory, ivory, '#ede7d6', '#373e3c', '#946646', '#61605a', '#535956', '#4c5350', '#525650', '#625c4f', '#c6c9b8', '#d8d9ca'];
    for (let i = 0; i < ribs.length - 1; i++) {
      for (let j = 0; j < ribs[i].length - 1; j++) {
        const a = ribs[i][j], b = ribs[i + 1][j], c = ribs[i + 1][j + 1], d = ribs[i][j + 1];
        const na = normalAt(i, j), nb = normalAt(i + 1, j), nc = normalAt(i + 1, j + 1), nd = normalAt(i, j + 1);
        triangle([a, b, c], shade[j], j > 2 && j < 10 ? BOTTOM : PAINT, na, [na, nb, nc]);
        triangle([a, c, d], shade[j], j > 2 && j < 10 ? BOTTOM : PAINT, nd, [na, nc, nd]);
      }
    }
    polygon(ribs[0], ivory, PAINT, [-1, 0, 0]);
    polygon(ribs[ribs.length - 1], '#c4c9be', PAINT, [1, 0, 0]);
    for (const edge of [0, 12]) {
      const lip = ribs.map(rib => rib[edge]);
      trace(lip, .035, '#e9e8d9', PAINT);
    }
    function sideZ(x, y) {
      let i = 1;
      while (i < stations.length - 1 && x > stations[i][0]) i++;
      const [xa, ca, wa] = stations[i - 1], [xb, cb, wb] = stations[i];
      const t = clamp((x - xa) / (xb - xa));
      return zSign * (mix(ca, cb, t) + mix(wa, wb, t) * (y < .66 ? .954 : .97 + .028 * clamp((y - .66) / .95)) + .028);
    }
    function inset(points, tint) {
      const levels = [...new Set([...points.map(p=>p[0]), ...stations.map(p=>p[0]).filter(x=>x>Math.min(...points.map(p=>p[0]))&&x<Math.max(...points.map(p=>p[0])))])].sort((a,b)=>a-b);
      function cut(x) {
        const levels=[];
        for(let i=0;i<points.length;i++) {
          const a=points[i],b=points[(i+1)%points.length];
          if(x<Math.min(a[0],b[0])-.00001||x>Math.max(a[0],b[0])+.00001)continue;
          if(Math.abs(b[0]-a[0])<.0001)levels.push(a[1],b[1]);
          else levels.push(mix(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]))));
        }
        return [Math.min(...levels),Math.max(...levels)];
      }
      const rows=levels.map(x=>cut(x).map(y=>[x,y,sideZ(x,y)+.019*zSign]));
      for(let i=1;i<rows.length;i++)quad(rows[i-1][0],rows[i][0],rows[i][1],rows[i-1][1],tint,GLASS,[0,0,zSign]);
      trace(rows.map(r=>r[0]),.015,'#4c5754');trace(rows.map(r=>r[1]),.015,'#4c5754');
    }
    // The paired tapered hull windows and their black framing distinguish this boat in profile.
    inset([[-6.34,1.64],[-2.12,1.64],[-1.83,1.40],[-1.98,1.33],[-5.86,1.33],[-6.19,1.43]], '#253d42');
    inset([[.10,.97],[1.94,.97],[2.29,.65],[2.14,.57],[.46,.57],[.04,.85]], '#20353a');
    for (const x of [-5.1,-3.52]) rod([x,1.36,sideZ(x,1.36)+.006*zSign],[x-.025,1.62,sideZ(x,1.62)+.006*zSign],.015,'#647878');
    // Berths and machinery are visible as the main deck lifts away.
    const cz = zSign * 2.54;
    box(-6.5,1.24,cz-.85,6.9,1.32,cz+.85,'#a77c53','#827055',TEAK);
    for (const x of [-4.98,.35]) {
      box(x,1.32,cz-.68,x+1.92,1.48,cz+.68,'#887358','#856748');
      box(x+.04,1.48,cz-.65,x+1.86,1.62,cz+.65,'#ebe2cc','#c5bca7',CLOTH);
      box(x+.12,1.62,cz-.53,x+.52,1.71,cz+.53,'#f7efdc','#d2c9b6',CLOTH);
      box(x+1.43,1.622,cz-.65,x+1.82,1.64,cz+.65,'#6e9294','#648487',CLOTH);
    }
    for (const x of [-5.35,-1.15,2.90]) box(x,1.32,cz-.86,x+.085,1.82,cz+.86,'#cfb58d','#c6ab86');
    for (const x of [4.13,4.42,4.71,5.0,5.29]) box(x,1.35,cz-.47,x+.20,1.55,cz+.47,'#b46948','#965739',STEEL);
    for(let i=0;i<4;i++){
      const x=7.02+i*.24, y=1.8-i*.22;
      box(x,y-.10,cz-.68,x+.27,y,cz+.68,teak,white,TEAK);
    }
  }
  hull(-1); hull(1);

  // Arched underside bridging the floats, visible looking into the bow tunnel.
  for (let i=0;i<34;i++) {
    const zl = -2.62 + i*5.24/34, zr = -2.62 + (i+1)*5.24/34;
    const arch = z => .27 + 1.36 * Math.sqrt(Math.max(0,1 - Math.pow(z/2.62,2)));
    const prow = z => -7.24 - .74 * Math.sqrt(Math.max(0,1 - Math.pow(z/2.62,2)));
    const a=[prow(zl),arch(zl),zl], b=[prow(zr),arch(zr),zr];
    quad(a,b,[6.28,.93+.16*(1-Math.abs(zr)/2.62),zr],[6.28,.93+.16*(1-Math.abs(zl)/2.62),zl],'#718788',PAINT,[0,-1,0]);
    quad(a,[a[0],1.77,zl],[b[0],1.77,zr],b,'#deded0',PAINT,[-1,0,0]);
  }
  for(const x of [-3.65,.2,4.0]) box(x,.99,-1.94,x+.26,1.25,1.94,'#949e94','#718381');

  layer = 1;
  const bowDeck = [[-7.99,0],[-7.92,-.77],[-7.63,-1.5],[-7.16,-2.08],[-7.14,-2.23],[-8.27,-2.65],
    [-7.75,-3.08],[-6.4,-3.46],[-4.4,-3.60],[3.0,-3.66],[6.52,-3.59],[7.36,-3.52],[7.36,-2.23],[7.76,-2.23],
    [7.76,2.23],[7.36,2.23],[7.36,3.52],[6.52,3.59],[3.0,3.66],[-4.4,3.60],[-6.4,3.46],[-7.75,3.08],[-8.27,2.65],[-7.14,2.23],[-7.16,2.08],[-7.63,1.5],[-7.92,.77]];
  plate(bowDeck,1.76,.14,ivory,'#dfdfd0');
  const deckBoards=[[-4.05,-3.43],[6.5,-3.45],[7.34,-3.41],[7.34,-2.11],[7.66,-2.11],[7.66,2.11],[7.34,2.11],[7.34,3.41],[6.50,3.45],[-4.05,3.43],[-4.50,2.82],[-4.64,1.85],[-4.64,-1.85],[-4.50,-2.82]];
  plate(deckBoards,1.90,.027,teak,'#a7805b',TEAK);

  function chair(x,z,y,scale=1) {
    box(x-.44*scale,y,z-.24*scale,x+.47*scale,y+.11*scale,z+.24*scale,'#95704c','#795c40',TEAK);
    const back=[[x+.45*scale,y+.105*scale],[x+.52*scale,y+.11*scale],[x+.82*scale,y+.62*scale],[x+.73*scale,y+.65*scale]];
    for(const zz of [-.245,.245]) polygon(back.map(([a,b])=>[a,b,z+zz*scale]),teak,TEAK,[0,0,Math.sign(zz)]);
    quad([x+.46*scale,y+.13*scale,z-.24*scale],[x+.46*scale,y+.13*scale,z+.24*scale],[x+.75*scale,y+.64*scale,z+.24*scale],[x+.75*scale,y+.64*scale,z-.24*scale],'#e6d9ba',CLOTH,[0,1,0]);
    box(x-.41*scale,y+.115*scale,z-.218*scale,x+.43*scale,y+.17*scale,z+.218*scale,'#e6d9ba','#d1c3a7',CLOTH);
    for(let j=0;j<3;j++){
      const off=-.13+j*.13;
      const tint='#668a92';
      quad([x-.40*scale,y+.172*scale,z+off*scale],[x+.42*scale,y+.172*scale,z+off*scale],[x+.42*scale,y+.172*scale,z+(off+.032)*scale],[x-.40*scale,y+.172*scale,z+(off+.032)*scale],tint,CLOTH,[0,1,0]);
      quad([x+.46*scale,y+.135*scale,z+off*scale],[x+.75*scale,y+.645*scale,z+off*scale],[x+.75*scale,y+.645*scale,z+(off+.032)*scale],[x+.46*scale,y+.135*scale,z+(off+.032)*scale],tint,CLOTH,[0,1,0]);
    }
  }
  for(const z of [-2.10,-1.03,1.03,2.1]) chair(-5.88,z,1.91,.93);

  function cleat(x,y,z) {
    box(x-.14,y,z-.05,x+.14,y+.04,z+.05,metal,metal,STEEL);
    rod([x-.06,y+.03,z],[x-.06,y+.12,z],.024);
    rod([x+.06,y+.03,z],[x+.06,y+.12,z],.024);
    rod([x-.19,y+.14,z],[x+.19,y+.14,z],.033);
  }
  for (const sign of [-1,1]) {
    for (const [x,z] of [[-6.53,3.12],[-3.35,3.49],[6.35,3.38]]) cleat(x,1.93,z*sign);
    const rail=[[-7.93,2.74],[-7.44,3.01],[-6.35,3.31],[-4.74,3.44],[-3.78,3.46]];
    rail.forEach(([x,z],i) => { if(i===0||i===2||i===4) rod([x,1.92,sign*z],[x+.045,2.30,sign*z],.023); });
    trace(rail.map(([x,z])=>[x+.045,2.30,sign*z]),.029,'#cbd7d3');
    trace(rail.map(([x,z])=>[x+.02,2.10,sign*z]),.009,'#9aafb1');
    for (const x of [5.0,6.27,7.32]) rod([x,1.94,sign*3.43],[x,2.54,sign*3.43],.028);
    for (const y of [2.16,2.36,2.54]) rod([4.28,y,sign*3.43],[7.36,y,sign*3.43],y===2.54?.031:.013);
    for (const y of [2.19,2.52]) rod([7.52,y,sign*2.77],[7.52,y,sign*.82],y>2.5?.029:.012);
    rod([7.52,1.93,sign*.82],[7.52,2.52,sign*.82],.026);
  }
  box(-7.01,1.90,-.18,-6.22,1.925,.18,'#a3afaa','#889791',STEEL);
  rod([-6.65,1.95,-.19],[-6.65,1.95,.19],.107,'#7d8c87',STEEL,12);
  trace([[-6.76,1.99,.03],[-7.14,1.98,.005],[-7.69,1.96,-.03],[-7.98,1.89,-.05]],.028,'#a0a899',STEEL);

  const frontCross = [[-4.74,0],[-4.72,-1.23],[-4.56,-2.46],[-4.24,-3.17],[-3.90,-3.37]];
  const wrapping = [[-3.90,3.37],[-4.24,3.17],[-4.56,2.46],[-4.72,1.23],...frontCross];
  function windPoint(x,z,y) {const t=clamp((y-1.94)/1.46);return [x-.23*t,y,z*(1+.013*t)];}
  for(let i=0;i<wrapping.length-1;i++) {
    const [x,z]=wrapping[i], [xx,zz]=wrapping[i+1], n=[-1,0,(z+zz)*.12];
    quad(windPoint(x,z,1.97),windPoint(xx,zz,1.97),windPoint(xx,zz,3.40),windPoint(x,z,3.40),'#203d45',GLASS,n);
    rod(windPoint(x,z,1.97),windPoint(x,z,3.40),.038,'#172e34',STEEL);
    rod(windPoint(x+.015,z,1.97),windPoint(xx+.015,zz,1.97),.04,'#496068',STEEL);
  }

  function sideShape(points,sign,z,color,mat=PAINT) {polygon(points.map(([x,y])=>[x,y,sign*z]),color,mat,[0,0,sign]);}
  for(const sign of [-1,1]){
    // Long, raked panoramic saloon glazing. Exterior side pillars leave the aft veranda open.
    const panes=[
      [[-4.0,1.99],[-2.18,1.99],[-2.05,3.40],[-4.10,3.40]],
      [[-2.13,1.99],[-.02,1.99],[.05,3.40],[-1.99,3.40]],
      [[.03,1.99],[1.76,1.99],[1.89,3.40],[.10,3.40]],
      [[1.82,1.99],[3.98,1.99],[2.31,3.40],[1.95,3.40]]
    ];
    panes.forEach((p,i)=>sideShape(p,sign,3.38,i%2?'#243e43':'#213d44',GLASS));
    for(const [xa,xb] of [[-2.18,-2.05],[-.02,.05],[1.76,1.89]]) rod([xa,1.99,sign*3.399],[xb,3.41,sign*3.399],.028,'#334a4e',STEEL);
    sideShape([[-4.04,2.04],[-.52,2.04],[-.12,1.75],[-4.50,1.76]],sign,3.53,'#2a4148',GLASS);
    sideShape([[-6.18,1.86],[-2.31,1.86],[-1.87,1.70],[-4.92,1.69],[-6.31,1.74]],sign,3.52,ivory);
    const diagonal=[[1.62,3.41],[2.57,3.48],[4.39,1.91],[3.78,1.85]];
    const aftPost=[[7.80,3.41],[8.16,3.46],[7.64,1.66],[7.25,1.74]];
    for(const panel of [diagonal,aftPost]){
      const outer = panel.map(([x,y])=>[x,y,sign*3.53]), inner=panel.map(([x,y])=>[x,y,sign*3.29]);
      polygon(outer,white,PAINT,[0,0,sign]);polygon(inner,bevel,PAINT,[0,0,-sign]);
      for(let j=0;j<panel.length;j++)quad(outer[j],inner[j],inner[(j+1)%panel.length],outer[(j+1)%panel.length],bevel,PAINT);
    }
    sideShape([[-4.18,3.40],[8.16,3.46],[8.18,3.58],[-4.23,3.55]],sign,3.54,white);
    const screw='#879691';
    for (const x of [-4.09,-2.04,.08,1.94,4.03,7.50]) box(x,1.90,sign*3.45,x+.035,1.96,sign*3.45+.025,screw,screw,STEEL);
  }
  // Saloon settees, galley island, private berth and the aft sliding doors, visible from above.
  function settee(x,y,z,length,width,tint,backSign) {
    box(x,y,z,x+length,y+.19,z+width,'#9b7f5b','#886c4c',TEAK);
    const units=Math.max(1,Math.round(length/.62));
    for(let i=0;i<units;i++){
      const a=x+i*length/units+.017,b=x+(i+1)*length/units-.017;
      box(a,y+.19,z+.025,b,y+.31,z+width-.025,tint,'#aeab94',CLOTH);
      const c=backSign>0?z+width-.14:z+.03;
      box(a,y+.30,c,b,y+.66,c+.11,tint,'#aeab98',CLOTH);
    }
  }
  settee(-3.62,1.94,.68,1.78,1.75,'#e3d6bc',1);
  box(-3.48,2.26,1.0,-1.97,2.33,2.1,'#dfd6c2','#d7b991',CLOTH);
  box(-1.62,1.93,.11,-1.54,2.94,3.25,'#c7b99d','#bea98a',TEAK);
  box(-3.82,1.93,-3.1,-3.16,2.67,-.44,'#ddc7a0','#947852');
  settee(2.08,1.94,-2.89,1.78,.84,'#d3c9b3',-1);
  settee(2.08,1.94,-.79,1.78,.75,'#d3c9b3',1);
  box(2.26,2.38,-1.9,3.62,2.44,-1.23,'#a88357','#856748',TEAK);
  box(-2.48,1.94,-1.96,.75,2.62,-1.0,'#52666a','#576666');
  box(-2.49,2.62,-1.98,.78,2.70,-.98,'#dfd5bd','#9e9278');
  for(let i=0;i<3;i++)box(-2.04+i*.78,2.702,-1.73,-1.81+i*.78,2.714,-1.24,'#334247','#475357',STEEL);
  box(-1.08,1.93,2.51,3.88,2.58,3.20,'#9b8364','#a38b6b');
  box(3.82,1.94,-3.19,3.92,3.36,-.90,'#d1bf9b','#ad987c');
  for(const [za,zb] of [[-.86,.42],[.46,1.71],[1.75,3.20]]) {
    quad([3.94,1.99,za],[3.94,1.99,zb],[3.94,3.36,zb],[3.94,3.36,za],'#29484d',GLASS,[1,0,0]);
    rod([3.95,1.98,za],[3.95,3.38,za],.034,'#657472');
  }
  box(4.62,1.94,-2.35,5.12,2.2,-.15,'#a88c62','#8d7352',TEAK);
  box(4.59,2.19,-2.39,5.15,2.29,-.11,'#dfd4b7','#b5a987',CLOTH);
  // A concentric lifering with bright safety bands, hung on the open veranda.
  for(const sign of [-1,1]){
    const xc=5.82,yc=2.35,zc=sign*3.43,rad=.268;
    for(let j=0;j<28;j++){
      const a=j*TAU/28,b=(j+1)*TAU/28;
      const pt=t=>[xc+rad*Math.cos(t),yc+rad*Math.sin(t),zc+.015*Math.sin(t)];
      rod(pt(a),pt(b),.061,j%7===0||j%7===1?'#f7e9c8':'#fa7039',CLOTH,7);
    }
  }
  layer=2;
  const roofLine=[[-4.97,0],[-4.94,-1.34],[-4.78,-2.52],[-4.51,-3.24],[-4.17,-3.57],[-3.66,-3.65],
    [7.57,-3.65],[8.12,-3.59],[8.25,-3.39],[8.25,3.39],[8.12,3.59],[7.57,3.65],[-3.66,3.65],[-4.17,3.57],[-4.51,3.24],[-4.78,2.52],[-4.94,1.34]];
  plate(roofLine,3.44,.095,'#d1d7c9','#7b9190');plate(roofLine,3.535,.11,white,'#eeeddd');
  // Slim photovoltaic modules surround the central terrace, as in the flybridge drawing.
  function solar(x,z,length,width) {
    box(x,3.646,z,x+length,3.669,z+width,'#c0c6b6','#879797',STEEL);
    box(x+.025,3.669,z+.025,x+length-.025,3.681,z+width-.025,'#2c414a','#354951',SOLAR);
  }
  for(const sign of [-1,1]){
    const z = sign>0?2.48:-3.35;
    for(let x=-3.18;x<6.90;x+=1.35) solar(x,z,1.30,.87);
    solar(-3.07,sign>0?1.50:-2.42,1.28,.89);
  }
  // The upstairs lounge, folding rails, helm console and its floating black bimini.
  plate([[-1.46,-1.95],[6.53,-1.95],[6.64,-1.77],[6.64,1.77],[6.53,1.95],[-1.46,1.95]],3.646,.046,'#b49771','#ad926d',TEAK);
  settee(.22,3.693,-1.52,3.15,.70,'#dcceae',-1);
  settee(.22,3.693,.82,3.15,.70,'#dcceae',1);
  box(.76,3.693,-.09,2.86,3.97,.09,'#aa9975','#9d896b',TEAK);
  box(.56,3.97,-.36,3.06,4.035,.36,'#bd986b','#b08e64',TEAK);
  for(const sign of [-1,1]){
    for(const x of [-1.26,-.07,1.34,2.79,4.31,5.80,6.42]) rod([x,3.69,sign*1.87],[x-.02,4.02,sign*1.87],.018);
    for(const yy of [3.83,4.02]) rod([-1.26,yy,sign*1.87],[6.42,yy,sign*1.87],yy>4?.025:.011);
  }
  const helmX=1.04;
  for(const s of [-1,1]){
    const frontBottom=[helmX-.22,4.01,s*.79], frontTop=[helmX-.75,4.77,s*.99], backBottom=[helmX+1.41,3.89,s*1.01], backTop=[helmX+1.72,4.80,s*1.23];
    quad(frontBottom,frontTop,backTop,backBottom,'#273d42',GLASS,[0,0,s]);
    rod(frontBottom,frontTop,.04,'#4b6264');rod(backBottom,backTop,.040,'#45565a');
    quad([helmX-.22,4.01,0],[helmX-.75,4.77,0],frontTop,frontBottom,'#2d4548',GLASS,[-1,0,0]);
  }
  box(helmX-.15,3.70,-.75,helmX+.05,4.12,.75,'#a68a62','#293b3d');
  const canopy=[[helmX-1.22,-1.52],[helmX-1.07,-1.61],[helmX+2.01,-1.61],[helmX+2.19,-1.47],[helmX+2.19,1.47],[helmX+2.01,1.61],[helmX-1.07,1.61],[helmX-1.22,1.52]];
  plate(canopy,4.79,.115,'#43585b','#25393e');
  plate(canopy.map(([x,z])=>[x*.993,z*.984]),4.905,.032,'#465961','#a4b6b2',STEEL);
  for (const z of [-1.42,1.42]) rod([helmX-.95,4.933,z],[helmX+1.94,4.933,z],.012,'#8a9c9a');
  // Folded rig on the forward roof, drawn on the shipyard's flybridge plan.
  rod([-2.20,3.69,0],[-2.87,3.95,0],.036,'#798a89');
  for(const z of [-.45,.45]) {
    trace([[-2.04,3.68,z],[-2.87,3.95,0],[-3.04,3.69,z*.15]],.028,'#8b9b97');
    rod([-2.12,3.74,z],[-2.06,3.70,0],.019,'#7b8985');
  }
  rod([helmX+.20,4.94,-.44],[helmX+.29,5.28,-.44],.018,'#9aa9a3');
  rod([helmX+.22,5.18,-.44],[helmX+.42,5.18,-.44],.014,'#adb8ad');
  for (const side of [-1,1]) {
    const z=3.37*side;
    box(-3.83,3.65,z-.055,-3.62,3.71,z+.055,'#526360','#75807b',STEEL);
    box(-3.79,3.71,z-.04,-3.67,3.76,z+.04,side>0?'#9c574b':'#559588','#536e63');
  }
  const geometry = new Float32Array(vertices);
  vertices.length=0;

  const projectionSource = `
    uniform vec3 uRight, uUp, uEye, uTarget;
    uniform vec2 uScale, uOffset;
    vec4 projectPoint(vec3 p){
      vec3 delta=p-uTarget;
      float depth=dot(delta,uEye), w=1.0-depth/78.0;
      return vec4(vec2(dot(delta,uRight),dot(delta,uUp))*uScale+uOffset*w,-depth/46.0,w);
    }
  `;
  const sunProjection = `
    const vec3 lightDirection=vec3(-.53658,.72102,.43597);
    vec3 sunPosition(vec3 p) {
      vec3 side=normalize(cross(vec3(0.,1.,0.),lightDirection)), top=cross(lightDirection,side);
      vec3 d=p-vec3(0.,3.05,0.);
      return vec3(dot(d,side)/10.8,dot(d,top)/10.8,-dot(d,lightDirection)/17.);
    }
  `;
  const shadowVertex=`
    precision highp float;
    attribute vec3 aPos;
    attribute vec2 aKind;
    uniform vec3 uMain, uRoof;
    ${sunProjection}
    void main(){
      vec3 p=aPos+(aKind.y>1.5?uRoof:(aKind.y>.5?uMain:vec3(0.0)));
      gl_Position=vec4(sunPosition(p),1.);
    }`;
  const shadowFragment=`
    precision highp float;
    void main(){float d=gl_FragCoord.z;gl_FragColor=vec4(floor(d*255.)/255.,fract(d*255.),0.,1.);}`;
  const boatVertex = `
    precision highp float;
    attribute vec3 aPos, aNormal, aColor;
    attribute vec2 aKind;
    uniform vec3 uMain, uRoof;
    uniform float uMirror;
    varying vec3 vWorld, vLocal, vNormal, vColor;
    varying float vMaterial;
    ${projectionSource}
    void main(){
      vLocal=aPos; vWorld=aPos+(aKind.y>1.5?uRoof:(aKind.y>.5?uMain:vec3(0.0)));
      vNormal=aNormal; vColor=aColor; vMaterial=aKind.x;
      vec3 p=vWorld; p.y*=uMirror;
      gl_Position=projectPoint(p);
    }`;
  const boatFragment = `
    precision highp float;
    varying vec3 vWorld, vLocal, vNormal, vColor;
    varying float vMaterial;
    uniform vec3 uEye;
    uniform float uSea;
    uniform sampler2D uSunmap;
    ${sunProjection}
    float shadowAt(vec2 uv, float d) {
      vec2 rg=texture2D(uSunmap,uv).rg;
      return step(d,rg.r+rg.g/255.);
    }
    float sunlight(vec3 n) {
      vec3 shadow=sunPosition(vWorld+.028*n)*.5+.5;
      float bias=.00085+.00155/max(.18,abs(dot(n,lightDirection)));
      const float k=.0014;
      return (2.*shadowAt(shadow.xy,shadow.z-bias)+shadowAt(shadow.xy+vec2(k,k),shadow.z-bias)+
        shadowAt(shadow.xy+vec2(k,-k),shadow.z-bias)+shadowAt(shadow.xy+vec2(-k,k),shadow.z-bias)+shadowAt(shadow.xy-vec2(k,k),shadow.z-bias))/6.;
    }
    void main(){
      if(uSea>.5 && vWorld.y<.018)discard;
      vec3 n=normalize(vNormal), view=normalize(uEye-vWorld*.012);
      vec3 sun=normalize(vec3(-.64,.86,.52));
      vec3 reflectRay=reflect(-view,n);
      float diffuse=max(0.0,dot(n,sun)), sky=n.y*.5+.5;
      float facing=clamp(abs(dot(n,view)),0.0,1.0);
      float fresnel=pow(1.0-facing,2.5);
      float shine=pow(max(0.0,dot(n,normalize(sun+view))),25.);
      float sunlit=sunlight(n);
      if(abs(vLocal.z)>2.73 && vLocal.y<1.77) sunlit=mix(1.,sunlit,smoothstep(1.23,1.77,vLocal.y));
      vec3 light=vec3(.403,.449,.491)+vec3(.258,.244,.222)*sky+vec3(.405,.382,.351)*diffuse*mix(.22,1.,sunlit);
      vec3 c=vColor*light;
      if(vMaterial<.5) {
        float wet=smoothstep(.08,.84,vWorld.y);
        c*=mix(vec3(.75,.85,.84),vec3(1.0),wet);
        c+=vec3(.06,.08,.08)*fresnel+vec3(.12,.12,.10)*shine;
        c+=vec3(.018,.031,.032)*(1.0-sky);
      } else if(vMaterial<1.5) {
        float height=vLocal.y<1.1?smoothstep(.5,1.,vLocal.y):vLocal.y<1.8?smoothstep(1.29,1.72,vLocal.y):vLocal.y>3.82?smoothstep(3.90,4.84,vLocal.y):smoothstep(1.96,3.46,vLocal.y);
        float horizon=smoothstep(.22,.83,height+.15*sin(vLocal.x*.51+reflectRay.x*2.4)+.13*reflectRay.z);
        float streakPhase=vLocal.x*.37-vLocal.y*1.48+reflectRay.x*4.7+reflectRay.z*.81;
        float gleam=smoothstep(.64,.99,sin(streakPhase))*smoothstep(.08,.89,height)*.64;
        float interior=smoothstep(.07,.65,sin(vLocal.x*1.65+.4)*.42+.46)*smoothstep(.10,.41,height)*(1.-smoothstep(.41,.84,height));
        c=mix(vColor*.61,vColor*.97+vec3(.084,.141,.157),horizon);
        c+=vec3(.128,.16,.175)*(gleam+.65*fresnel)+vec3(.102,.063,.019)*interior;
        c+=vec3(.021,.023,.019)*sin(vLocal.x*2.2+vLocal.y*.71);
      } else if(vMaterial<2.5) {
        float band=.5+.5*reflectRay.y, lobe=pow(max(0.0,dot(n,normalize(sun+view))),11.);
        c=vColor*(.32+.49*band+.23*diffuse)+vec3(.20,.23,.21)*(lobe+.40*fresnel);
      } else if(vMaterial<3.5) {
        float line=abs(fract((vLocal.z+.013*sin(vLocal.x*.72))/.152)-.5);
        float grain=.5+.5*sin(vLocal.x*4.+vLocal.z*51.+sin(vLocal.z*24.0));
        float caulk=smoothstep(.436,.50,line)*smoothstep(.62,.95,n.y);
        c*=1.0-caulk*.31; c+=vec3(.027,.020,.011)*(grain-.34);
      } else if(vMaterial<4.5) {
        vec2 g=abs(fract((vLocal.xz+vec2(.04,.16))/vec2(.249,.17))-.5);
        float bus=max(smoothstep(.457,.50,g.x),smoothstep(.457,.50,g.y));
        c=mix(vec3(.086,.147,.175),vec3(.145,.207,.214),.5+.5*sin(vLocal.x*.70+vLocal.z*.3));
        c+=vec3(.081,.090,.072)*bus+vec3(.065,.08,.09)*fresnel;
      } else if(vMaterial<5.5){
        c*=.98; c+=vec3(.055,.047,.029)*sky;
      } else {
        c=vColor*(.53+.34*sky+.29*diffuse);
      }
      c*=mix(vec3(.82,.86,.90),vec3(1.),sunlit);
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`;

  const waterVertex=`
    precision highp float;
    attribute vec3 aPos;
    varying vec3 vWorld;
    ${projectionSource}
    void main(){vWorld=aPos;gl_Position=projectPoint(aPos);}
  `;
  const waterFragment=`
    precision highp float;
    varying vec3 vWorld;
    uniform sampler2D uReflection;
    uniform vec2 uDimensions;
    uniform float uCurrent;
    uniform vec3 uEye;
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      vec2 h=vec2(73.93,152.62);
      return mix(mix(fract(sin(dot(i,h))*1325.27),fract(sin(dot(i+vec2(1,0),h))*1325.27),f.x),
                 mix(fract(sin(dot(i+vec2(0,1),h))*1325.27),fract(sin(dot(i+1.,h))*1325.27),f.x),f.y);
    }
    void main() {
      vec2 p=vWorld.xz;
      float area=length(vec2((p.x+.28)/14.8,p.y/9.4));
      float fade=1.-smoothstep(.29,1.15,area);
      if(fade<.005)discard;
      float patch=noise(p*vec2(.58,.66));
      float swell=sin(p.y*2.21+p.x*.47+1.44*sin(p.x*.53+.38*p.y)+uCurrent*.34);
      float ripple=sin(p.y*13.2-p.x*1.37+4.1*patch+1.38*swell+uCurrent*.62);
      float fine=sin(p.y*25.3+p.x*.99+2.62*sin(p.x*1.63+p.y*.78)+uCurrent*.83);
      float facets=(.48*swell+.34*ripple+.18*fine);
      float sunPath=exp(-pow((p.x+3.5-p.y*.56)/5.7,2.0));
      float glints=pow(max(0.0,ripple*.57+fine*.43),6.)*(.22+.65*sunPath);
      float wash=exp(-pow((abs(p.y)-3.47)/.50,2.0))*(1.-smoothstep(6.2,8.60,abs(p.x)));
      vec2 uv=gl_FragCoord.xy/uDimensions;
      vec2 distortion=vec2(ripple*.0030+facets*.0023,(swell*.0024+ripple*.0023))*(1.+.09*max(0.,p.y));
      vec4 reflected=texture2D(uReflection,clamp(uv+distortion,0.,1.));
      vec4 neighbor=texture2D(uReflection,clamp(uv+distortion*1.6+vec2(.0013,.0008),0.,1.));
      reflected=mix(reflected,neighbor,.28);
      vec3 lake=mix(vec3(.047,.138,.172),vec3(.124,.267,.289),.44+.32*facets+.18*patch);
      lake+=vec3(.20,.34,.35)*glints*(.42+.62*patch)+vec3(.08,.13,.13)*wash*(.4+.5*ripple);
      float fresnel=clamp(.31+.105*facets+.060*swell+.07*max(0.,p.y/7.),.14,.53);
      vec3 color=mix(lake,reflected.rgb*vec3(.75,.85,.84)+lake*.35,reflected.a*fresnel);
      float alpha=fade*clamp(.49+glints*.55+reflected.a*.35+wash*.08,.0,.96);
      gl_FragColor=vec4(color*alpha,alpha);
    }`;
  function makeProgram(gl,vs,fs,attributes,uniforms) {
    function compile(type,source) {
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    const program=gl.createProgram(), vertex=compile(gl.VERTEX_SHADER,vs), fragment=compile(gl.FRAGMENT_SHADER,fs);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    gl.deleteShader(vertex);gl.deleteShader(fragment);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    const loc={program};
    for(const key of attributes)loc[key]=gl.getAttribLocation(program,key);
    for(const key of uniforms)loc[key]=gl.getUniformLocation(program,key);
    return loc;
  }
  const frameUniforms=['uRight','uUp','uEye','uTarget','uScale','uOffset'];
  function makeWebGL(canvas,sea) {
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,stencil:false,powerPreference:'low-power'});
    if(!gl)return null;
    const boat=makeProgram(gl,boatVertex,boatFragment,['aPos','aNormal','aColor','aKind'],[...frameUniforms,'uMirror','uMain','uRoof','uSea','uSunmap']);
    const shadow=makeProgram(gl,shadowVertex,shadowFragment,['aPos','aKind'],['uMain','uRoof']);
    const surface=sea?makeProgram(gl,waterVertex,waterFragment,['aPos'],[...frameUniforms,'uDimensions','uReflection','uCurrent']):null;
    const mesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,geometry,gl.STATIC_DRAW);
    const sunFrame=gl.createFramebuffer(),sunTexture=gl.createTexture(),sunDepth=gl.createRenderbuffer(),sunSize=1024;
    gl.bindTexture(gl.TEXTURE_2D,sunTexture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,sunSize,sunSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,sunFrame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sunTexture,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,sunDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,sunSize,sunSize);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,sunDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    let sunStamp='',plane,reflection,framebuffer,depth,textureW=0,textureH=0;
    if(sea) {
      plane=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,plane);
      const d=26,y=.015;
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-d,y,-d,d,y,-d,-d,y,d,-d,y,d,d,y,-d,d,y,d]),gl.STATIC_DRAW);
      reflection=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,reflection);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      framebuffer=gl.createFramebuffer();depth=gl.createRenderbuffer();
    }
    gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    function frame(p,f) {
      for(const key of ['Right','Up','Eye','Target'])gl.uniform3fv(p['u'+key],f[key.toLowerCase()]);
      gl.uniform2fv(p.uScale,f.scale);gl.uniform2fv(p.uOffset,f.offset);
    }
    function attribute(location,size,stride,offset) {
      if(location<0)return;gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,stride,offset);
    }
    function sunPass(f) {
      const stamp=f.layers[1].join('/')+f.layers[2].join('/');
      if(sunStamp===stamp)return;
      sunStamp=stamp;gl.bindFramebuffer(gl.FRAMEBUFFER,sunFrame);gl.viewport(0,0,sunSize,sunSize);
      gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.clearColor(0,0,0,0);
      gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.7,3.);
      gl.useProgram(shadow.program);gl.uniform3fv(shadow.uMain,f.layers[1]);gl.uniform3fv(shadow.uRoof,f.layers[2]);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh);attribute(shadow.aPos,3,44,0);attribute(shadow.aKind,2,44,36);gl.drawArrays(gl.TRIANGLES,0,geometry.length/11);
      gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    function vessel(f,mirror) {
      gl.useProgram(boat.program);frame(boat,f);
      gl.uniform1f(boat.uMirror,mirror);gl.uniform1f(boat.uSea,sea?1:0);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sunTexture);gl.uniform1i(boat.uSunmap,1);gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(boat.uMain,f.layers[1]);gl.uniform3fv(boat.uRoof,f.layers[2]);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
      attribute(boat.aPos,3,44,0);attribute(boat.aNormal,3,44,12);attribute(boat.aColor,3,44,24);attribute(boat.aKind,2,44,36);
      gl.drawArrays(gl.TRIANGLES,0,geometry.length/11);
    }
    function draw(f) {
      const w=canvas.width,h=canvas.height;
      sunPass(f);
      if(sea) {
        const tw=Math.max(2,Math.round(w*.53)),th=Math.max(2,Math.round(h*.53));
        gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
        if(tw!==textureW||th!==textureH){
          textureW=tw;textureH=th;gl.bindTexture(gl.TEXTURE_2D,reflection);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,tw,th,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,reflection,0);
          gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,tw,th);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        }
        gl.viewport(0,0,tw,th);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);vessel(f,-1);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(sea) {
        gl.useProgram(surface.program);frame(surface,f);gl.uniform2f(surface.uDimensions,w,h);gl.uniform1f(surface.uCurrent,f.current);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,reflection);gl.uniform1i(surface.uReflection,0);
        for(const name of ['aNormal','aColor','aKind'])if(boat[name]>=0)gl.disableVertexAttribArray(boat[name]);
        gl.bindBuffer(gl.ARRAY_BUFFER,plane);attribute(surface.aPos,3,0,0);gl.drawArrays(gl.TRIANGLES,0,6);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      vessel(f,1);
    }
    return {draw,name:'webgl'};
  }

  const zero=[0,0,0];
  const bounds=[
    [[-8.32,-.18,-2.66],[-8.32,1.9,-2.66],[-8.32,1.9,2.66],[-8.32,-.18,2.66],[-6.3,.05,3.46],[-4.9,-.39,3.3],[1.5,-.4,3.44],[7.8,-.15,3.45],[8.05,1.4,-3.5],[8.05,1.4,3.5]],
    [[-8.27,2,-2.66],[-8.27,2,2.66],[-4.50,3.5,-3.22],[-4.50,3.5,3.22],[8.17,3.58,-3.54],[8.17,3.58,3.54],[7.7,1.9,2.3]],
    [[-4.83,3.64,-2.48],[-4.83,3.64,2.48],[-4.17,3.64,-3.57],[8.21,3.64,-3.48],[8.21,3.64,3.48],[.02,4.97,1.56],[.02,4.97,-1.56],[3.23,4.94,-1.5],[1.33,5.28,-.44]]
  ];
  function projected(p,f) {
    const d=sub(p,f.target),depth=dot(d,f.eye),inv=1/(1-depth/78);
    return [dot(d,f.right)*inv,dot(d,f.up)*inv,depth];
  }
  function makeFrame(w,h,sea,progress,px,py,reduced) {
    const t=sea?0:(reduced?.15:progress);
    const mainFloat=sea?0:1-smooth(.025,.61,t), roofFloat=sea?0:1-smooth(.36,.96,t);
    const yaw=sea?-.72+px*.20+progress*.19:-.59+.126*t;
    const pitch=sea?.275-py*.078+progress*.16:.58-.21*t;
    const eye=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const right=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(eye,right);
    const layers=[zero,[.13*mainFloat,1.60*mainFloat,.90*mainFloat],[1.66*roofFloat,4.08*roofFloat,-.79*roofFloat]];
    const f={eye,right,up,target:[0,sea?1.64:2.60+mainFloat*.38,0],layers,current:sea?px*1.22+py*.50+progress*2.4:0};
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    bounds.forEach((points,i)=>points.forEach(p=>{
      const [x,y]=projected(add(p,layers[i]),f);xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
    }));
    const s=Math.min(w*(sea?.94:.93)/(xmax-xmin),h*(sea?.775:.89)/(ymax-ymin));
    f.scale=[2*s/w,2*s/h];
    f.offset=[-(xmin+xmax)*s/w,-(ymin+ymax)*s/h+(sea?.045:.005)];
    return f;
  }
  // A software depth buffer keeps the same overlapping decks and tapered windows legible without WebGL.
  function makePainter(canvas,sea) {
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)return null;
    const sun=unit([-.64,.86,.52]);
    const createSurface=()=>{const image=document.createElement('canvas');return {image,ctx:image.getContext('2d'),depth:null,pixels:null};};
    const model=createSurface(),reflection=sea?createSurface():null;
    function shade(i,f,layer,output) {
      const n=[geometry[i+3],geometry[i+4],geometry[i+5]],kind=geometry[i+9];
      const p=[geometry[i],geometry[i+1],geometry[i+2]],v=unit(sub(f.eye,mul(add(p,f.layers[layer]),.012)));
      const sky=.5+.5*n[1],diffuse=Math.max(0,dot(n,sun)),fresnel=(1-clamp(Math.abs(dot(v,n))))**2.5;
      let tint=[geometry[i+6],geometry[i+7],geometry[i+8]];
      if(kind===GLASS) {
        const height=p[1]<1.1?smooth(.50,1,p[1]):p[1]<1.8?smooth(1.29,1.72,p[1]):p[1]>3.82?smooth(3.90,4.84,p[1]):smooth(1.96,3.46,p[1]);
        const haze=smooth(.14,.9,height+.13*Math.sin(p[0]*.51)+.09*n[2]);
        tint=tint.map((c,k)=>mix(c*.64,c*.99+[.084,.141,.157][k],haze)+[.085,.095,.104][k]*fresnel);
      } else if(kind===STEEL) {
        tint=tint.map((c,k)=>c*(.37+.33*sky+.25*diffuse)+[.15,.16,.15][k]*fresnel);
      } else if(kind===SOLAR) {
        tint=[.125,.185,.207];
      } else {
        const wet=kind===PAINT?smooth(.08,.84,p[1]):1;
        tint=tint.map((c,k)=>c*([.403,.449,.491][k]+[.258,.244,.222][k]*sky+[.405,.382,.351][k]*diffuse)*mix([.75,.85,.84][k],1,wet)+[.039,.048,.047][k]*fresnel);
      }
      for(let i=0;i<3;i++)output[i]=Math.round(255*clamp(tint[i]));
    }
    function raster(surface,w,h,f,mirror) {
      if(surface.image.width!==w||surface.image.height!==h||!surface.pixels) {
        surface.image.width=w;surface.image.height=h;surface.pixels=surface.ctx.createImageData(w,h);surface.depth=new Float32Array(w*h);
      }
      const rgba=surface.pixels.data,depth=surface.depth;
      rgba.fill(0);depth.fill(-Infinity);
      const sx=new Float32Array(3),sy=new Float32Array(3),sz=new Float32Array(3),wy=new Float32Array(3);
      const colors=[[],[],[]],step=[0,0,0];
      for(let base=0;base<geometry.length;base+=33) {
        const layer=geometry[base+10],offset=f.layers[layer];
        let submerged=0;
        for(let k=0;k<3;k++) {
          const i=base+k*11,px=geometry[i]+offset[0],py=geometry[i+1]+offset[1],pz=geometry[i+2]+offset[2];
          wy[k]=py-.018;if(wy[k]<0)submerged++;
          const x=px-f.target[0],y=py*mirror-f.target[1],z=pz-f.target[2];
          const d=x*f.eye[0]+y*f.eye[1]+z*f.eye[2],projection=1/(1-d/78);
          sx[k]=((x*f.right[0]+y*f.right[1]+z*f.right[2])*projection*f.scale[0]+f.offset[0]+1)*w*.5;
          sy[k]=(1-(x*f.up[0]+y*f.up[1]+z*f.up[2])*projection*f.scale[1]-f.offset[1])*h*.5;
          sz[k]=d*projection;
        }
        if(sea&&submerged===3)continue;
        const area=(sx[1]-sx[0])*(sy[2]-sy[0])-(sy[1]-sy[0])*(sx[2]-sx[0]);
        if(Math.abs(area)<.030)continue;
        const left=Math.max(0,Math.floor(Math.min(...sx))),right=Math.min(w-1,Math.ceil(Math.max(...sx)));
        const top=Math.max(0,Math.floor(Math.min(...sy))),bottom=Math.min(h-1,Math.ceil(Math.max(...sy)));
        if(left>right||top>bottom)continue;
        for(let k=0;k<3;k++)shade(base+11*k,f,layer,colors[k]);
        step[0]=(sy[1]-sy[2])/area;step[1]=(sy[2]-sy[0])/area;
        const cut=sea&&submerged>0;
        for(let y=top;y<=bottom;y++) {
          const row=y*w,dy=y+.5,dx=left+.5;
          let a=((sx[2]-sx[1])*(dy-sy[1])-(sy[2]-sy[1])*(dx-sx[1]))/area;
          let b=((sx[0]-sx[2])*(dy-sy[2])-(sy[0]-sy[2])*(dx-sx[2]))/area;
          for(let x=left;x<=right;x++,a+=step[0],b+=step[1]) {
            const c=1-a-b;if(a<-.00005||b<-.00005||c<-.00005)continue;
            const id=row+x,d=a*sz[0]+b*sz[1]+c*sz[2];
            if(d<depth[id]||(cut&&a*wy[0]+b*wy[1]+c*wy[2]<0))continue;
            depth[id]=d;
            const pixel=id*4;
            for(let j=0;j<3;j++)rgba[pixel+j]=a*colors[0][j]+b*colors[1][j]+c*colors[2][j];
            rgba[pixel+3]=255;
          }
        }
      }
      surface.ctx.putImageData(surface.pixels,0,0);
      return surface.image;
    }
    function paint(f) {
      const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
      function screen(pos) {
        const p=projected(pos,f);
        return [(p[0]*f.scale[0]+f.offset[0]+1)*w*.5,(1-p[1]*f.scale[1]-f.offset[1])*h*.5];
      }
      if(sea) {
        const center=screen([0,0,.14]),rx=w*.54,ry=Math.min(h*.37,w*.22);
        ctx.save();ctx.translate(center[0],center[1]);ctx.scale(1,ry/rx);ctx.beginPath();ctx.arc(0,0,rx,0,TAU);
        const water=ctx.createRadialGradient(0,0,rx*.08,0,0,rx);water.addColorStop(0,'rgba(53,105,117,.67)');water.addColorStop(.59,'rgba(37,83,96,.57)');water.addColorStop(1,'rgba(26,65,79,0)');ctx.fillStyle=water;ctx.fill();ctx.restore();
        const rw=Math.round(w*.40),rh=Math.round(h*.40),mirror=raster(reflection,Math.max(1,rw),Math.max(1,rh),f,-1);
        for(let y=0;y<rh;y+=2){
          ctx.globalAlpha=.14+.041*Math.cos(y*1.3+f.current);
          const dx=(Math.sin(y*1.73+f.current)+Math.cos(y*.59))*.0028*w;
          ctx.drawImage(mirror,0,y,rw,2,dx,y*h/rh,w,2*h/rh);
        }
        ctx.globalAlpha=1;
        for(let j=0;j<280;j++) {
          const x=Math.sin(j*41.399)*11,z=Math.sin(j*78.187)*7,edge=clamp(1-Math.hypot(x/11,z/7));
          const a=screen([x,0,z]),b=screen([x+.18+(.5+.5*Math.cos(j*.91))*.59,0,z+.045]);
          ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle='rgba(143,197,191,'+edge*.29+')';ctx.lineWidth=.8;ctx.stroke();
        }
      }
      ctx.drawImage(raster(model,w,h,f,1),0,0);
    }
    return {draw:paint,name:'canvas2d'};
  }
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const states=[];
  let animation=0;
  function schedule() {if(!animation&&!document.hidden)animation=requestAnimationFrame(update);}
  function update(now) {
    animation=0;
    let settling=false;
    for(const s of states){
      if(!s.visible||!s.dirty&&!s.settling)continue;
      const reduced=media.matches,rect=s.host.getBoundingClientRect();
      if(rect.width<2||rect.height<2)continue;
      const w=Math.round(rect.width),h=Math.round(rect.height);
      const ratio=Math.min(devicePixelRatio||1,s.renderer.name==='webgl'?1.8:1.15,1850/w,1350/h);
      const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
      if(s.canvas.width!==width||s.canvas.height!==height){s.canvas.width=width;s.canvas.height=height;}
      let progress=0;
      if(s.sea){
        const top=s.anchor.getBoundingClientRect().top;
        progress=reduced?0:clamp(-top/Math.max(230,s.anchor.offsetHeight*.86));
      }else{
        const track=s.anchor.getBoundingClientRect();
        const start=innerHeight*.88;
        progress=clamp((start-track.top)/Math.max(64,track.height+start-innerHeight*.86));
        const phase=progress<.32?0:progress<.68?1:2;
        s.anchor.style.setProperty('--deck-progress',progress.toFixed(4));
        if(s.phase!==phase){
          s.phase=phase;s.anchor.dataset.deckPhase=String(phase);
          s.anchor.dispatchEvent(new CustomEvent('boatphase',{bubbles:true,detail:{phase,progress}}));
        }
      }
      // Changes follow native scroll with no inertia; only pointer rotation eases to rest.
      const elapsed=clamp((now-s.last)/1000,.01,.072);
      const ease=reduced||s.renderer.name!=='webgl'?1:1-Math.exp(-elapsed*13);
      const wantedX=reduced?0:s.x,wantedY=reduced?0:s.y;
      s.px=mix(s.px,wantedX,ease);s.py=mix(s.py,wantedY,ease);
      s.settling=Math.max(Math.abs(s.px-wantedX),Math.abs(s.py-wantedY))>.004;
      const signature=[width,height,s.px.toFixed(3),s.py.toFixed(3),(reduced?0:progress).toFixed(4),reduced].join('/');
      if(s.signature!==signature) {
        const frame=makeFrame(w,h,s.sea,progress,s.px,s.py,reduced);
        s.renderer.draw(frame);s.signature=signature;
      }
      s.last=now;s.dirty=false;if(s.settling)settling=true;
    }
    if(settling)schedule();
  }
  function flag(){for(const state of states)state.dirty=true;schedule();}
  function mount(host) {
    const sea=host.dataset.boat==='hero';
    if(!sea&&host.dataset.boat!=='decks')return;
    const anchor=(sea?host.closest('section, header'):host.closest('[data-deck-story]'))||host;
    let canvas=document.createElement('canvas');
    canvas.className='boat-surface';canvas.setAttribute('aria-hidden','true');
    if(!host.hasAttribute('role'))host.setAttribute('role','img');
    if(!host.hasAttribute('aria-label'))host.setAttribute('aria-label',sea?'Объёмная модель морского катамарана ArtHouse-55':'Три уровня ArtHouse-55 в сборе: поплавки, основная палуба и флайбридж');
    host.append(canvas);
    let renderer;
    try {renderer=makeWebGL(canvas,sea);} catch (_) {renderer=null;}
    if(!renderer) {
      const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
      renderer=makePainter(canvas,sea);
    }
    if(!renderer)return;
    canvas.dataset.renderer=renderer.name;
    const rect=host.getBoundingClientRect();
    const s={host,canvas,sea,anchor,renderer,x:0,y:0,px:0,py:0,last:0,dirty:true,settling:false,visible:rect.top<innerHeight+90&&rect.bottom>-90,phase:null,signature:''};states.push(s);
    if(sea) {
      const reset=()=>{s.x=0;s.y=0;s.dirty=true;schedule();};
      anchor.addEventListener('pointermove',e=>{
        if(media.matches||!s.visible)return;
        const r=anchor.getBoundingClientRect();
        s.x=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);s.y=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);
        s.dirty=true;schedule();
      },{passive:true});
      anchor.addEventListener('pointerleave',reset,{passive:true});
      anchor.addEventListener('pointerup',e=>{if(e.pointerType==='touch')reset();},{passive:true});
    }
    if('ResizeObserver'in window)new ResizeObserver(()=>{s.dirty=true;schedule();}).observe(host);
    if('IntersectionObserver'in window)new IntersectionObserver(entries=>{
      s.visible=entries[0].isIntersecting;s.dirty=true;schedule();
    },{rootMargin:'90px 0px'}).observe(host);else s.visible=true;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();s.visible=false;});
    canvas.addEventListener('webglcontextrestored',()=>{
      try{const fresh=makeWebGL(canvas,sea);if(fresh)s.renderer=fresh;s.visible=true;s.signature='';s.dirty=true;schedule();}catch(_){}
    });
  }
  for(const host of hosts)mount(host);
  addEventListener('scroll',flag,{passive:true});addEventListener('resize',flag,{passive:true});
  media.addEventListener('change',flag);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)flag();});
  flag();
})();
