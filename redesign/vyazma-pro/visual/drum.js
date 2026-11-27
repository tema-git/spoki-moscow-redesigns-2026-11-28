/*
 * A parametric cutaway of an industrial wash basket. The four pieces share a
 * spindle axis. All dimensions below use the basket radius as the unit.
 */
(() => {
  'use strict';
  const slots = [...document.querySelectorAll('[data-drum]')];
  if (!slots.length) return;
  const TAU = Math.PI * 2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = value => Math.min(1, Math.max(0, value));
  function easeRange(value, from, to) {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  }

  // Rotation is applied before projection and lighting in both renderers.
  function rotation(yaw, pitch, roll, spin) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const cz = Math.cos(spin), sz = Math.sin(spin);
    const x = [cr * cy - sr * sx * sy, sr * cy + cr * sx * sy, -cx * sy];
    const y = [-sr * cx, cr * cx, sx];
    const z = [cr * sy + sr * sx * cy, sr * sy - cr * sx * cy, cx * cy];
    return new Float32Array([
      x[0]*cz + y[0]*sz, x[1]*cz + y[1]*sz, x[2]*cz + y[2]*sz,
      y[0]*cz - x[0]*sz, y[1]*cz - x[1]*sz, y[2]*cz - x[2]*sz, ...z
    ]);
  }

  const material = { steel: 0, basket: 1, rearWall: 2, polished: 3, seal: 4, socket: 5, fin: 6, shaft: 7 };
  const group = { basket: 0, nose: 1, rearWall: 2, shaft: 3 };

  function buildGeometry() {
    const vertices = [], indices = [];
    // Cross-section in radius / axial position. Normals interpolate around each
    // bead and flange. The seam repeats a vertex so the punched rows wrap cleanly.
    function lathe(profile, surface, part, options = {}) {
      const { segments = 160, x = 0, y = 0, angle = 0 } = options;
      const base = vertices.length / 10;
      const edgeNormals = [];
      for (let j = 0; j + 1 < profile.length; j++) {
        const dz = profile[j+1][1] - profile[j][1];
        const dr = profile[j+1][0] - profile[j][0];
        const len = Math.hypot(dz, dr) || 1;
        edgeNormals.push([dz / len, -dr / len]);
      }
      for (let j = 0; j < profile.length; j++) {
        const [r, z] = profile[j];
        const a = edgeNormals[Math.max(0, j-1)];
        const b = edgeNormals[Math.min(j, edgeNormals.length-1)];
        const len = Math.hypot(a[0]+b[0], a[1]+b[1]) || 1;
        const nr = (a[0]+b[0])/len, nz = (a[1]+b[1])/len;
        for (let i = 0; i <= segments; i++) {
          const u = i / segments, theta = angle + TAU * u;
          const c = Math.cos(theta), s = Math.sin(theta);
          vertices.push(r*c+x, r*s+y, z, nr*c, nr*s, nz, u, z, surface, part);
          if (j && i) {
            const k = base + j * (segments+1) + i;
            indices.push(k-segments-2, k-segments-1, k, k-segments-2, k, k-1);
          }
        }
      }
    }

    const outerShell = [[.979,-.572],[.993,-.564],[1,-.538],[1,.524],[.993,.549],[.972,.562]];
    lathe(outerShell, material.basket, group.basket);
    // Rolled seams keep pressings stiff while preserving a fabric-safe interior.
    for (const z of [-.505,.49]) {
      lathe([[.993,z-.041],[1.002,z-.034],[1.012,z-.019],[1.013,z+.007],
        [1.009,z+.018],[1.001,z+.031],[.994,z+.035]], material.polished, group.basket);
    }
    for (const z of [-.18,.18]) {
      lathe([[.996,z-.013],[1.005,z-.010],[1.012,z-.004],[1.012,z+.004],
        [1.005,z+.010],[.996,z+.013]], material.steel, group.basket);
    }

    // The rolled mouth has its own fold, gasket and a return into the basket.
    lathe([[.963,.515],[.994,.52],[1.013,.545],[1.018,.567],[1.009,.589],
      [.989,.603],[.972,.605],[.968,.6035],[.964,.605],[.951,.606],[.925,.599],[.921,.596],[.917,.597],[.914,.596],[.884,.590],[.853,.598],[.834,.615],
      [.813,.637],[.794,.648],[.779,.647],[.767,.639],[.760,.626],[.761,.608],
      [.769,.586],[.790,.565],[.817,.548],[.855,.536],[.879,.531]],
      material.polished, group.nose);
    lathe([[.988,.513],[1.005,.516],[1.008,.522],[1.004,.533],[.994,.536]],
      material.seal, group.nose);
    lathe([[.777,.592],[.766,.588],[.763,.571],[.776,.555],[.801,.540]],
      material.steel, group.nose);

    // The back is pressed from sheet stock, with concentric strengthening beads.
    lathe([[1,-.519],[1.012,-.548],[1.011,-.570],[1.002,-.591],[.977,-.603],
      [.936,-.603],[.893,-.592],[.864,-.575],[.844,-.550],[.825,-.536],
      [.804,-.536],[.783,-.545],[.76,-.565],[.735,-.579],[.713,-.582],[.689,-.565],
      [.672,-.555],[.650,-.556],[.632,-.568],[.59,-.574],[.43,-.551],
      [.391,-.546],[.367,-.529],[.35,-.507],[.326,-.504],[.306,-.514],
      [.283,-.531],[.246,-.535],[.22,-.525],[.179,-.512],[.125,-.506],[.002,-.504]],
      material.rearWall, group.rearWall);
    lathe([[.002,-.502],[.125,-.502],[.143,-.493],[.138,-.479],[.112,-.473],
      [.084,-.473],[.071,-.466],[.058,-.461],[.002,-.461]], material.steel, group.rearWall);

    // Machined shoulders and a retaining nut on the rear extension of the spindle.
    lathe([[.003,-1.005],[.082,-1.005],[.095,-.990],[.095,-.945],[.087,-.940],
      [.087,-.924],[.108,-.921],[.113,-.910],[.113,-.835],[.155,-.835],
      [.165,-.818],[.165,-.763],[.214,-.759],[.230,-.736],[.230,-.693],[.32,-.678],
      [.333,-.659],[.333,-.634],[.299,-.621],[.158,-.607],[.003,-.607]],
      material.shaft, group.shaft);
    lathe([[.093,-.975],[.113,-.972],[.122,-.963],[.122,-.942],[.116,-.938],
      [.095,-.937]], material.steel, group.shaft, {segments: 6, angle: .2});

    // Three rounded lifters carry linen up the side of the turning drum.
    // Lofting the section in several slices also rounds the two ends.
    function lifter(angle) {
      const section = [
        [-.099,.998],[-.096,.982],[-.077,.968],[-.060,.937],[-.043,.893],
        [-.028,.863],[-.011,.851],[.008,.85],[.026,.86],[.04,.88],
        [.061,.925],[.084,.962],[.102,.978],[.107,.995]
      ];
      const slices = [[-.53,.23],[-.51,.74],[-.474,.98],[-.40,1],[.33,1],[.434,.97],[.471,.70],[.487,.23]];
      const base = vertices.length / 10;
      for (let j=0;j<slices.length;j++) {
        const [z, scale] = slices[j];
        for (let i=0;i<section.length;i++) {
          const [offset, radial] = section[i];
          const r = .999 - (1-radial)*scale, t = angle + offset * Math.sqrt(scale);
          const prev = section[Math.max(0,i-1)], next = section[Math.min(section.length-1,i+1)];
          const slope = (next[1]-prev[1])/(next[0]-prev[0]);
          const c = Math.cos(t), s = Math.sin(t);
          const ax = -c - s*slope, ay = -s + c*slope;
          const az = j === 0 ? -.8 : j === slices.length-1 ? .8 : 0;
          const mag = Math.hypot(ax,ay,az);
          vertices.push(r*c,r*s,z,ax/mag,ay/mag,az/mag, offset,z,material.fin,group.basket);
          if (i && j) {
            const k = base + j*section.length + i;
            indices.push(k-section.length-1,k-section.length,k,k-section.length-1,k,k-1);
          }
        }
      }
    }
    for (let i=0; i<3; i++) lifter(.40+i*TAU/3);

    function fasteners(count, radius, z, part, size) {
      for (let i=0; i<count; i++) {
        const t=TAU*(i+.5)/count, offset={segments:14, x:Math.cos(t)*radius, y:Math.sin(t)*radius};
        lathe([[size,z],[size,z+.003],[size*.84,z+.006],[size*.49,z+.006],[size*.42,z+.004]],
          material.steel, part, offset);
        lathe([[size*.49,z+.006],[size*.44,z+.002],[.0002,z+.002]],material.socket,part,{...offset,segments:6,angle:t});
      }
    }
    fasteners(10,.935,.604,group.nose,.014);
    fasteners(5,.106,-.470,group.rearWall,.012);
    fasteners(8,.278,-.680,group.shaft,.023);
    return {vertices:new Float32Array(vertices), indices:new Uint16Array(indices)};
  }

  const vertexSource = `
    attribute vec3 position;
    attribute vec3 localNormal;
    attribute vec2 uv;
    attribute float surface;
    attribute float part;
    uniform mat3 orientation;
    uniform vec4 spread;
    uniform vec2 screenScale;
    uniform vec2 origin;
    varying vec3 point;
    varying vec3 normal;
    varying vec3 world;
    varying vec2 tex;
    varying float m;
    void main() {
      float axial = part < .5 ? spread.x : (part < 1.5 ? spread.y : (part < 2.5 ? spread.z : spread.w));
      point = position;
      normal = localNormal;
      world = orientation * (position + vec3(0.,0.,axial));
      tex = uv;
      m = surface;
      float w = 1.0-world.z/7.1;
      gl_Position = vec4(world.xy*screenScale + origin*w,-world.z*.19,w);
    }`;

  const fragmentSource = `
    precision highp float;
    uniform mat3 orientation;
    uniform sampler2D punch;
    varying vec3 point;
    varying vec3 normal;
    varying vec3 world;
    varying vec2 tex;
    varying float m;
    float band(float x, float a, float b, float fade) {
      return smoothstep(a-fade,a+fade,x)*(1.-smoothstep(b-fade,b+fade,x));
    }
    vec3 studio(vec3 ray) {
      // Directional reflections from a white ceiling, strip boxes and dark flags.
      float az = atan(ray.x,ray.z);
      float v = .25+.34*smoothstep(-.85,.75,ray.y);
      v += .26*smoothstep(.32,.79,ray.y);
      v -= .22*band(ray.y,-.36,-.005,.09);
      v += .29*band(ray.y,-.82,-.54,.12);
      v += .33*band(az,-1.51,-.93,.11)*band(ray.y,-.48,.60,.20);
      v -= .31*band(az,-.66,-.31,.10)*band(ray.y,-.43,.72,.17);
      v += .48*band(az,.23,.56,.055)*band(ray.y,-.58,.78,.16);
      v -= .25*band(az,.65,1.64,.12)*band(ray.y,-.52,.72,.14);
      v += .27*band(az,1.79,2.42,.11)*band(ray.y,-.43,.65,.19);
      vec3 hue = mix(vec3(.955,.968,.986),vec3(.72,.84,1.),smoothstep(.18,.96,ray.x));
      hue += vec3(.033,.012,-.006)*smoothstep(.05,.62,-ray.y);
      return clamp(v,.06,1.16)*hue;
    }
    void main() {
      vec3 n = normalize(normal);
      vec3 viewDir = normalize(vec3(0.,0.,7.1)-world);
      float side = dot(orientation*n,viewDir) < 0. ? -1. : 1.;
      n *= side;
      float radius=length(point.xy);
      vec2 radial = point.xy/max(radius,.001);
      vec3 tangent=vec3(-radial.y,radial.x,0.);
      float occlusion=1.;
      float edge=1.;
      bool shell = m>.5 && m<1.5;
      bool back = m>1.5 && m<2.5;
      if(shell) {
        if(point.z>-.485 && point.z<.45 && abs(abs(point.z)-.18)>.029) {
          vec2 lattice = vec2(tex.x*72.,(point.z+.485)*6.3);
          vec4 pressed = texture2D(punch,lattice);
          if(pressed.a<.16) discard;
          n=normalize(n + (tangent*(pressed.r-.5) + vec3(0.,0.,pressed.g-.5)) * 1.53);
          edge=pressed.b;
        }
        if(side<0.) occlusion=.56 + .39*smoothstep(-.57,.53,point.z);
      }
      if(back) {
        // Soft radial recesses in the pressed inner plane.
        float phi=atan(point.y,point.x);
        float mask = band(radius,.39,.64,.045);
        n=normalize(n+tangent*(mask*.23*sin(phi*6.)) + vec3(radial,0.)*(mask*.07*cos(phi*6.)));
        occlusion=.70+.14*(1.-radius);
      }
      if(m>5.5 && m<6.5) occlusion=.62+.34*smoothstep(-.54,.49,point.z);
      vec3 nw=normalize(orientation*n);
      vec3 reflected=reflect(-viewDir,nw);
      vec3 env=studio(reflected);
      float key=max(0.,dot(nw,normalize(vec3(-.43,.83,.62))));
      float fill=max(0.,dot(nw,normalize(vec3(.62,.27,.74))));
      float facing=clamp(dot(nw,viewDir),0.,1.);
      float fresnel=pow(1.-facing,3.);
      vec3 steel=env*(.64+.13*fresnel)+vec3(.102,.115,.13)+key*.16+fill*.09;
      if(m>2.5 && m<3.5) steel=env*(.69+.10*fresnel)+vec3(.165,.173,.184)+key*.105+fill*.07;
      if(m>3.5 && m<4.5) steel=env*.105+vec3(.09,.106,.123)+key*.06;
      if(m>4.5 && m<5.5) steel=env*.055+vec3(.065,.074,.082);
      if(m>6.5) steel=env*.59+vec3(.18,.195,.211)+key*.12;
      float brushing = sin((shell? point.z : radius)*850.)*.004;
      gl_FragColor=vec4(clamp((steel+brushing)*occlusion*edge,0.,1.),1.);
    }`;

  function punchTexture(gl) {
    // A two-row high normal/AO tile permits mipmapping at grazing angles.
    const w=128,h=256, data=new Uint8Array(w*h*4);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const sy=(y+.5)/w, row=Math.floor(sy);
      const dx=((x+.5)/w + .5*row + 1)%1-.5, dy=sy-row-.5;
      const r=Math.hypot(dx,dy), at=(y*w+x)*4;
      const bevel=Math.exp(-Math.pow((r-.203)/.049,2));
      const roll=Math.exp(-Math.pow((r-.281)/.036,2));
      const slope=(-.53*bevel+.16*roll)/Math.max(.001,r);
      data[at]=Math.round(255*clamp(.5+dx*slope));
      data[at+1]=Math.round(255*clamp(.5+dy*slope));
      data[at+2]=Math.round(255*(.32+.68*easeRange(r,.154,.25)));
      data[at+3]=Math.round(255*easeRange(r,.146,.166));
    }
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const ext=gl.getExtension('EXT_texture_filter_anisotropic');
    if(ext) gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }

  let geometry;
  function makeGL(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!gl) return null;
    function shader(type, source) {
      const s=gl.createShader(type);
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    geometry ||= buildGeometry();
    const vb=gl.createBuffer(),ib=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
    for(const [name,size,offset] of [['position',3,0],['localNormal',3,3],['uv',2,6],['surface',1,8],['part',1,9]]) {
      const k=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,size,gl.FLOAT,false,40,offset*4);
    }
    punchTexture(gl);
    gl.uniform1i(gl.getUniformLocation(program,'punch'),0);
    const uniforms={};
    for(const k of ['orientation','spread','screenScale','origin']) uniforms[k]=gl.getUniformLocation(program,k);
    gl.clearColor(0,0,0,0);
    gl.enable(gl.DEPTH_TEST);
    return (view,width,height) => {
      gl.viewport(0,0,width,height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(uniforms.orientation,false,view.matrix);
      gl.uniform4fv(uniforms.spread,view.spread);
      gl.uniform2f(uniforms.screenScale,2*view.scale/width,2*view.scale/height);
      gl.uniform2f(uniforms.origin,view.sx,view.sy);
      gl.drawElements(gl.TRIANGLES,geometry.indices.length,gl.UNSIGNED_SHORT,0);
    };
  }
  // The same sections remain three-dimensional in a software-only browser.
  // Every panel and its punched opening are projected from the rotating basket.
  function buildSoftwareBasket() {
    const parts=[[],[],[],[]], n=72;
    const ringPoint=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
    function strip(profile, part, kind, count=n) {
      for(let j=0;j<profile.length-1;j++) for(let i=0;i<count;i++) {
        const [ra,za]=profile[j], [rb,zb]=profile[j+1],a=i*TAU/count,b=(i+1)*TAU/count;
        const mid=(a+b)*.5, dr=rb-ra,dz=zb-za,len=Math.hypot(dr,dz)||1;
        const face={points:[ringPoint(ra,a,za),ringPoint(ra,b,za),ringPoint(rb,b,zb),ringPoint(rb,a,zb)],
          normal:[dz*Math.cos(mid)/len,dz*Math.sin(mid)/len,-dr/len],kind};
        parts[part].push(face);
      }
    }
    // Split each sheet cell at its own row. Its painted opening follows the
    // curvature in perspective, including inside the shell.
    for(let row=0;row<14;row++) {
      const zA=-.55+row*1.1/14, zB=zA+1.1/14, z=(zA+zB)*.5;
      for(let i=0;i<n;i++) {
        const a=(i+.5*(row%2))*TAU/n, b=a+TAU/n, mid=(a+b)*.5;
        const face={points:[ringPoint(1,a,zA),ringPoint(1,b,zA),ringPoint(1,b,zB),ringPoint(1,a,zB)],
          normal:[Math.cos(mid),Math.sin(mid),0],kind:'shell',z};
        if(row>0 && row<13 && Math.abs(Math.abs(z)-.18)>.024) {
          face.hole=[];
          for(let k=0;k<12;k++) {
            const t=k*TAU/12;
            face.hole.push(ringPoint(1.001,mid+.0165*Math.cos(t),z+.0165*Math.sin(t)));
          }
        }
        parts[group.basket].push(face);
      }
    }
    for(const z of [-.50,-.18,.18,.49]) {
      strip([[1,z-.024],[1.012,z-.014],[1.014,z+.004],[1.004,z+.018],[.997,z+.023]],group.basket,'rim');
    }
    strip([[.988,.516],[1.006,.520],[1.006,.535]],group.nose,'rubber');
    strip([[.998,.531],[1.016,.55],[1.017,.572],[1.007,.590],[.983,.602],[.947,.604],[.907,.593],
      [.874,.591],[.845,.609],[.818,.635],[.793,.648],[.776,.644],[.761,.628],[.763,.601],[.786,.560],[.849,.534]],group.nose,'rim');
    strip([[1,-.527],[1.011,-.554],[1.001,-.59],[.956,-.602],[.89,-.590],[.837,-.538],[.801,-.536],
      [.758,-.568],[.718,-.584],[.677,-.553],[.635,-.568],[.59,-.574],[.395,-.546],[.355,-.508],[.322,-.507],
      [.287,-.53],[.243,-.534],[.173,-.516],[.126,-.504],[.121,-.484],[.071,-.471],[.002,-.468]],group.rearWall,'rear');
    strip([[.002,-1],[.091,-1],[.099,-.95],[.115,-.919],[.115,-.84],[.165,-.823],[.165,-.765],
      [.23,-.737],[.23,-.692],[.327,-.672],[.329,-.639],[.224,-.618],[.002,-.609]],group.shaft,'shaft',48);
    for(let i=0;i<3;i++) {
      const t=.4+i*TAU/3;
      const section=[[-.097,.995],[-.069,.949],[-.035,.867],[-.010,.851],[.015,.852],[.046,.892],[.082,.963],[.106,.995]];
      for(let j=0;j<section.length-1;j++) {
        const [p,r]=section[j], [q,s]=section[j+1],a=t+p,b=t+q;
        const slope=(s-r)/(q-p);
        const x=-Math.cos((a+b)/2)-Math.sin((a+b)/2)*slope;
        const y=-Math.sin((a+b)/2)+Math.cos((a+b)/2)*slope;
        parts[group.basket].push({points:[ringPoint(r,a,-.50),ringPoint(s,b,-.50),ringPoint(s,b,.43),ringPoint(r,a,.43)],
          normal:[x/Math.hypot(x,y),y/Math.hypot(x,y),0],kind:'fin'});
      }
    }
    return parts;
  }

  let softwareModel;
  function makeSoftware(canvas) {
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx) return null;
    softwareModel ||= buildSoftwareBasket();
    const tones=Array.from({length:256},(_,v)=>'rgb('+[Math.round(v*.93),Math.round(v*.97),v].join(',')+')');
    return (view,width,height) => {
      ctx.clearRect(0,0,width,height);
      const mat=view.matrix;
      const centerX=(1+view.sx)*width/2,centerY=(1-view.sy)*height/2;
      function project(p,axial) {
        const z=p[2]+axial;
        const x1=mat[0]*p[0]+mat[3]*p[1]+mat[6]*z, y1=mat[1]*p[0]+mat[4]*p[1]+mat[7]*z;
        const depth=mat[2]*p[0]+mat[5]*p[1]+mat[8]*z;
        const magnification=view.scale/(1-depth/7.1);
        return [centerX+x1*magnification,centerY-y1*magnification,depth];
      }
      function path(points) {
        ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
        for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
        ctx.closePath();
      }
      ctx.lineWidth=Math.max(.55,view.scale*.0025);
      ctx.lineJoin='round';
      for(const part of [group.shaft,group.rearWall,group.basket,group.nose]) {
        const axial=view.spread[part];
        const faces=softwareModel[part].map(face=>{
          const poly=face.points.map(p=>project(p,axial));
          const depth=poly.reduce((sum,p)=>sum+p[2],0)/poly.length;
          let layer=0;
          if(part===group.basket) {
            if(face.kind==='fin') layer=1;
            else {
              const cx=(face.points[0][0]+face.points[2][0])*.5;
              const cy=(face.points[0][1]+face.points[2][1])*.5;
              const nearSide=cx*(7.1*mat[2]-cx)+cy*(7.1*mat[5]-cy)>0;
              layer=nearSide?2:0;
            }
          }
          return {face,poly,depth,layer};
        });
        faces.sort((a,b)=>a.layer-b.layer || a.depth-b.depth);
        for(const {face,poly} of faces) {
          const n=face.normal;
          let x=mat[0]*n[0]+mat[3]*n[1]+mat[6]*n[2],y=mat[1]*n[0]+mat[4]*n[1]+mat[7]*n[2];
          let z=mat[2]*n[0]+mat[5]*n[1]+mat[8]*n[2];
          const inside=z<0;
          if(inside) { x=-x;y=-y;z=-z; }
          const rx=2*z*x,ry=2*z*y,rz=2*z*z-1;
          const az=Math.atan2(rx,rz);
          let light=.37+.32*easeRange(ry,-.64,.70)-.19*Math.exp(-Math.pow((ry+.14)/.17,2))
            +.16*Math.exp(-Math.pow((ry+.65)/.23,2))+.24*Math.exp(-Math.pow((az-.43)/.23,2))
            -.16*Math.exp(-Math.pow((az+.46)/.23,2))+.24*Math.max(0,-.40*x+.75*y+.53*z);
          if(face.kind==='rear') light*=.72;
          if(face.kind==='rubber') light=.12+.07*light;
          if(face.kind==='shell'&&inside) light*=.55+.28*easeRange(face.z,-.50,.50);
          if(face.kind==='fin') light*=.75;
          const value=Math.round(clamp(light)*255);
          path(poly);ctx.fillStyle=ctx.strokeStyle=tones[value];ctx.fill();ctx.stroke();
          if(face.hole) {
            const hole=face.hole.map(p=>project(p,axial));
            path(hole);ctx.fillStyle=tones[Math.max(24,Math.round(value*.30))];ctx.fill();
            ctx.beginPath();ctx.moveTo(hole[6][0],hole[6][1]);
            for(let j=7;j<12;j++) ctx.lineTo(hole[j][0],hole[j][1]);
            ctx.strokeStyle=tones[Math.min(250,value+30)];ctx.stroke();
          }
        }
      }
    };
  }

  function fit(matrix,spread,width,height,isHero) {
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    const rings=[[1.015,-.565+spread[0]],[1.015,.53+spread[0]],[1.016,.605+spread[1]],
      [.805,.65+spread[1]],[1.013,-.568+spread[2]],[.332,-.667+spread[3]],[.119,-1.005+spread[3]]];
    for(const [r,z] of rings) for(let i=0;i<36;i++) {
      const theta=TAU*i/36,x=r*Math.cos(theta),y=r*Math.sin(theta);
      const w=1-(matrix[2]*x+matrix[5]*y+matrix[8]*z)/7.1;
      const px=(matrix[0]*x+matrix[3]*y+matrix[6]*z)/w;
      const py=(matrix[1]*x+matrix[4]*y+matrix[7]*z)/w;
      left=Math.min(left,px);right=Math.max(right,px);bottom=Math.min(bottom,py);top=Math.max(top,py);
    }
    const scale=Math.min(width*(isHero?.93:.94)/(right-left),height*(isHero?.85:.87)/(top-bottom));
    return {scale,sx:-(right+left)*scale/width,sy:-(top+bottom)*scale/height+.025};
  }

  const states = [];
  let frame=0;
  function requestDraw() {
    if(!frame&&!document.hidden) frame=requestAnimationFrame(draw);
  }
  function buildCanvas(slot) {
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    Object.assign(canvas.style,{display:'block',width:'100%',height:'100%',pointerEvents:'none',
      background:'radial-gradient(ellipse 35% 4.2% at 55% 93%,rgba(32,52,71,.17),rgba(47,65,83,.065) 51%,transparent 100%)'});
    slot.append(canvas);
    return canvas;
  }
  function assignRenderer(state,forceSoftware=false) {
    state.canvas?.remove();
    let canvas=buildCanvas(state.slot);
    let renderer=null;
    if(!forceSoftware) {
      try { renderer=makeGL(canvas); } catch (_) { /* Software projection works with restrictive drivers. */ }
    }
    const glReady=Boolean(renderer);
    if(!renderer) {
      canvas.remove();
      canvas=buildCanvas(state.slot);
      renderer=makeSoftware(canvas);
    }
    state.canvas=canvas;state.renderer=renderer;state.lastView=null;
    state.slot.dataset.drumRenderer=glReady?'webgl':'canvas';
    if(glReady) canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      assignRenderer(state,true);
      requestDraw();
    },{once:true});
  }
  function draw(timestamp) {
    frame=0;
    let needsNext=false;
    for(const s of states) {
      if(!s.visible) continue;
      if(!s.canvas) assignRenderer(s);
      if(!s.renderer) continue;
      const sw=s.slot.clientWidth,sh=s.slot.clientHeight;
      if(!sw||!sh) continue;
      const dpr=Math.min(devicePixelRatio||1,s.slot.dataset.drumRenderer==='canvas'?1.5:2);
      const w=Math.max(1,Math.round(sw*dpr)),h=Math.max(1,Math.round(sh*dpr));
      const resized=s.canvas.width!==w||s.canvas.height!==h;
      if(resized) {s.canvas.width=w;s.canvas.height=h;}
      const dt=Math.min(50,Math.max(1,timestamp-(s.time||timestamp-16)));
      s.time=timestamp;
      const t=1-Math.exp(-dt/57);
      s.mx+=t*(s.goalX-s.mx);s.my+=t*(s.goalY-s.my);
      if(Math.abs(s.mx-s.goalX)+Math.abs(s.my-s.goalY)<.002) {s.mx=s.goalX;s.my=s.goalY;}
      else needsNext=true;
      const rect=s.section.getBoundingClientRect();
      const p=s.hero?clamp(scrollY/Math.max(180,rect.height*.94)):clamp((innerHeight*.92-rect.top)/(rect.height+innerHeight*.28));
      const reduced=reduce.matches;
      let matrix,spread;
      if(s.hero) {
        const k=reduced?0:p, x=reduced?0:s.mx,y=reduced?0:s.my;
        matrix=rotation(-.585+.34*x-.16*k,.205+.26*y-.12*k,.27+.085*x+.04*k,1.42+.13*x+.72*k);
        spread=[0,.23*easeRange(k,0,.82),-.036*k,-.07*k];
      } else {
        const k=reduced?.80:p;
        matrix=rotation(-.72-.37*easeRange(k,.05,.77),.24+.12*easeRange(k,.12,.81),.055+.06*k,.16+.44*k);
        spread=[0,1.02*easeRange(k,0,.49),-.72*easeRange(k,.28,.75),-2.04*easeRange(k,.46,.98)];
        if(s.lastProgress!==p) {
          s.section.style.setProperty('--progress',p.toFixed(5));
          s.section.dataset.drumPhase=p<.28?'collar':p<.60?'basket':p<.79?'back':'shaft';
          s.lastProgress=p;
        }
      }
      const key=[w,h,...matrix,...spread].map(v=>Math.round(v*10000)).join('/');
      if(!resized&&key===s.lastView) continue;
      s.lastView=key;
      const view={matrix,spread,...fit(matrix,spread,w,h,s.hero)};
      s.renderer(view,w,h);
    }
    if(needsNext) requestDraw();
  }

  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries) {
      const state=states.find(item=>item.slot===entry.target);
      if(state) state.visible=entry.isIntersecting;
    }
    requestDraw();
  },{rootMargin:'45px'}):null;
  const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(requestDraw):null;
  const targetCursor='url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'28\' height=\'28\' viewBox=\'0 0 28 28\'%3E%3Cg fill=\'none\' stroke=\'%231e3c54\' stroke-width=\'1.5\'%3E%3Ccircle cx=\'14\' cy=\'14\' r=\'8\' fill=\'white\' fill-opacity=\'.56\'/%3E%3Cpath d=\'M14 2v5m0 14v5M2 14h5m14 0h5M11 14h6m-3-3v6\'/%3E%3C/g%3E%3C/svg%3E") 14 14, crosshair';
  function resetPointer() {
    for(const state of states) {
      state.goalX=0;state.goalY=0;
      if(state.hero) state.slot.style.cursor=finePointer.matches&&!reduce.matches?targetCursor:'';
    }
    requestDraw();
  }
  for(const slot of slots) {
    const hero=slot.dataset.drum==='hero';
    const state={slot,hero,section:(hero?slot.closest('section'):slot.closest('[data-sequence]'))||slot,
      visible:!observer,goalX:0,goalY:0,mx:0,my:0,time:0};
    states.push(state);
    if(!slot.hasAttribute('role')) slot.setAttribute('role','img');
    if(!slot.getAttribute('aria-label')) slot.setAttribute('aria-label',hero?
      'Стальной барабан стирально-отжимной машины с перфорацией и внутренними гребнями':
      'Устройство барабана. Переднее кольцо, перфорированная корзина, задняя стенка и вал расположены на общей оси.');
    if(hero) {
      slot.addEventListener('pointermove',e=>{
        if(reduce.matches||e.pointerType==='touch'||!finePointer.matches) return;
        const r=slot.getBoundingClientRect();
        state.goalX=clamp((e.clientX-r.left)/r.width)*2-1;
        state.goalY=clamp((e.clientY-r.top)/r.height)*2-1;
        requestDraw();
      });
      slot.addEventListener('pointerleave',()=>{state.goalX=state.goalY=0;requestDraw();});
    }
    observer?.observe(slot);sizeObserver?.observe(slot);
  }
  resetPointer();
  addEventListener('scroll',requestDraw,{passive:true});
  addEventListener('resize',requestDraw,{passive:true});
  addEventListener('pageshow',requestDraw);
  document.addEventListener('visibilitychange',requestDraw);
  reduce.addEventListener('change',resetPointer);
  finePointer.addEventListener('change',resetPointer);
})();
