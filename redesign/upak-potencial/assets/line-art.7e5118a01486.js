/* The Vector-600 line is built from sections, rollers and turned profiles.
   Both views use one model. The process view advances only with page scroll. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = v => {
    const length = Math.hypot(...v) || 1;
    return v.map(x => x / length);
  };
  const rgb = hex => [16, 8, 0].map(shift => ((hex >> shift) & 255) / 255);
  const material = (hex, metal = 0, rough = .5, alpha = 1, light = 0) =>
    [...rgb(hex), metal, rough, alpha, light];
  const m = {
    frame: material(0x174788, .55, .3), blue: material(0x1456ac, .45, .24),
    rail: material(0x223643, .72, .31), rubber: material(0x182530, .05, .78),
    steel: material(0x94a6b1, .89, .23), chrome: material(0xc8d7de, .97, .13),
    satin: material(0xbccbd0, .71, .38), shell: material(0xd8e2e2, .36, .36),
    ivory: material(0xe6ebea, .28, .33), dark: material(0x263643, .49, .44),
    nearBlack: material(0x112532, .3, .41), black: material(0x091923, .13, .83),
    bolt: material(0xd4d9d5, .91, .17), amber: material(0xfea834, .26, .29, 1, .14),
    red: material(0xd34432, .2, .37), led: material(0x55d1a1, .08, .35, 1, .49),
    hmi: material(0x75bdd3, .2, .29, 1, .36), ink: material(0x174174, .03, .7),
    film: material(0xd4e9eb, .43, .23), paper: material(0xf0eee5, .05, .6),
    core: material(0xc29868, .02, .72), glass: material(0x9bd2eb, .28, .12, .15),
    glassEdge: material(0xd4f3fa, .34, .21, .72), aqua: material(0x8fcbd4, .31, .19),
    liquid: material(0x68a8b9, .26, .2), cap: material(0x1c6eae, .32, .29),
    label: material(0xeaf1ee, .18, .4), stripe: material(0x3685a3, .18, .38),
    wrapper: material(0xd8f2fd, .38, .14, .18), fold: material(0xb8e2ee, .43, .2, .68),
    heat: material(0xfb9d50, .25, .37, 1, .4),
  };

  class Mesh {
    constructor() { this.vertices = []; }
    tri(a, b, c, na, nb, nc, mat) {
      this.vertices.push(...a, ...na, ...mat, ...b, ...nb, ...mat, ...c, ...nc, ...mat);
    }
    quad(a, b, c, d, mat, normals) {
      const n = normals || Array(4).fill(unit(cross(sub(b,a),sub(c,a))));
      this.tri(a,b,c,n[0],n[1],n[2],mat);
      this.tri(a,c,d,n[0],n[2],n[3],mat);
    }
    box(x, y, z, w, h, d, mat, bevel = 0) {
      const centre=[x,y,z], size=[w/2,h/2,d/2];
      bevel=Math.min(bevel, ...size.map(v => v*.99));
      for (const [axis, u, v] of [[0,1,2],[1,2,0],[2,0,1]]) {
        for (const sign of [-1,1]) {
          const steps = half => bevel > 0 ? [-half, -half+bevel, half-bevel, half] : [-half,half];
          const us=steps(size[u]), vs=steps(size[v]);
          const at=(i,j)=>{
            const p=[0,0,0];
            p[axis]=size[axis]*sign;
            p[u]=us[i]*sign;
            p[v]=vs[j];
            const inner=p.map((n,k)=>clamp(n,-size[k]+bevel,size[k]-bevel));
            let normal;
            if (bevel > 0) normal=unit(sub(p,inner));
            else { normal=[0,0,0]; normal[axis]=sign; }
            return [inner.map((val,k)=>centre[k]+val+normal[k]*bevel),normal];
          };
          for(let i=0;i<us.length-1;i++) for(let j=0;j<vs.length-1;j++) {
            const ps=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
            this.quad(...ps.map(p=>p[0]),mat,ps.map(p=>p[1]));
          }
        }
      }
    }
    // Different end radii also form the flared ends of turned metalwork.
    rod(start,end,r,mat,segs=12,endRadius=r,capStart=true,capEnd=true) {
      const length=Math.hypot(...sub(end,start));
      if (length<.0001) return;
      const axis=unit(sub(end,start));
      const v=unit(cross(axis,Math.abs(axis[1])>.8?[1,0,0]:[0,1,0]));
      const u=cross(v,axis);
      const slope=(r-endRadius)/length;
      const ring=(i,centre,radius)=>{
        const angle=i*TAU/segs, radial=u.map((n,k)=>n*Math.cos(angle)+v[k]*Math.sin(angle));
        return [centre.map((n,k)=>n+radial[k]*radius),unit(radial.map((n,k)=>n+slope*axis[k]))];
      };
      for(let i=0;i<segs;i++) {
        const [a,na]=ring(i,start,r),[b,nb]=ring(i+1,start,r);
        const [c]=ring(i+1,end,endRadius),[d]=ring(i,end,endRadius);
        this.quad(a,b,c,d,mat,[na,nb,nb,na]);
        const neg=axis.map(n=>-n);
        if(capStart) this.tri(start,b,a,neg,neg,neg,mat);
        if(capEnd) this.tri(end,d,c,axis,axis,axis,mat);
      }
    }
    profile(profile,mat,n=20) {
      for(let i=1;i<profile.length;i++) {
        const [yb,rb]=profile[i-1],[yt,rt]=profile[i];
        this.rod([0,yb,0],[0,yt,0],rb,mat,n,rt,i===1,i===profile.length-1);
      }
    }
    tube(coords,r,mat,segments=8) {
      for(let i=1;i<coords.length;i++) this.rod(coords[i-1],coords[i],r,mat,segments);
    }
    seal() { this.data=new Float32Array(this.vertices); delete this.vertices; }
  }

  function buildLine() {
    const parts={};
    for(const name of ['base','shell','gantry','glass','blade','lift','bottle','wrap','crease','halo','ground']) parts[name]=new Mesh();
    const {base,shell,gantry,glass,blade,lift,bottle,wrap,crease,halo,ground}=parts;
    const beam=(g,x1,y,z1,x2,z2,width,height,mat=m.frame)=>{
      if(Math.abs(x2-x1)>.0001) g.box((x1+x2)/2,y,z1,Math.abs(x2-x1),height,width,mat,.012);
      else g.box(x1,y,(z1+z2)/2,width,height,Math.abs(z2-z1),mat,.012);
    };
    const leg=(x,z,top,mat=m.frame)=>{
      base.box(x,.47*top+.074,z,.073,top*.94-.07,.073,mat,.009);
      base.rod([x,.025,z],[x,.133,z],.024,m.chrome,9);
      base.rod([x,.014,z],[x,.044,z],.082,m.rubber,16,.07);
      base.rod([x,.105,z],[x,.126,z],.039,m.bolt,6);
    };
    const endPlate=(x,y,z)=>{
      base.box(x,y,z,.11,.113,.024,m.satin,.014);
      base.rod([x,y,z+.013],[x,y,z+.027],.026,m.bolt,6);
    };
    const rivet=(g,x,y,z,r=.012)=>g.rod([x,y,z-.004],[x,y,z+.006],r,m.bolt,7);
    const fan=(x,y,z)=>{
      shell.box(x,y+.012,z,.32,.055,.34,m.rail,.025);
      shell.rod([x,y+.02,z],[x,y+.115,z],.15,m.steel,20,.135);
      shell.rod([x,y+.10,z],[x,y+.275,z],.106,m.dark,20);
      for(let i=0;i<12;i++) {
        const a=TAU*i/12;
        const px=x+Math.cos(a)*.103,pz=z+Math.sin(a)*.103;
        shell.rod([px,y+.13,pz],[px,y+.258,pz],.014,m.satin,6);
      }
      shell.rod([x,y+.264,z],[x,y+.30,z],.124,m.rail,20,.111);
      shell.rod([x,y+.302,z],[x,y+.307,z],.086,m.black,18);
      for(let i=-2;i<=2;i++) {
        const off=i*.026, span=Math.sqrt(.078**2-off**2);
        shell.rod([x-span,y+.309,z+off],[x+span,y+.309,z+off],.006,m.steel,5);
      }
    };

    // Welded base, levelling feet and return braces. Vec. X is production flow.
    for(const x of [-2.59,-.54,.12,2.11,3.37]) for(const z of [-.49,.49]) leg(x,z,1.02);
    for(const z of [-.49,.49]) {
      beam(base,-2.62,.27,z,2.15,z,.067,.075);
      beam(base,-2.64,.93,z,3.43,z,.077,.105);
      beam(base,2.1,.24,z,3.38,z,.054,.059);
    }
    for(const x of [-2.59,-.55,2.1,3.36]) beam(base,x,.27,-.51,x,.51,.07,.072);
    // Removable enclosure between the knife and drying tunnel.
    base.box(-.08,.72,-.08,.42,.36,.64,m.blue,.026);
    base.box(-.08,.72,.249,.366,.304,.022,m.frame,.009);
    base.box(-.08,.77,.265,.18,.025,.012,m.satin,.004);

    // Incoming side-feed and accumulation deck like the Vector's pusher table.
    for(const x of [-3.27,-1.99]) for(const z of [.60,1.22]) leg(x,z,.99);
    for(const z of [.59,1.22]) {
      beam(base,-3.30,.25,z,-1.97,z,.048,.062);
      beam(base,-3.51,.934,z,-1.21,z,.07,.125,m.satin);
    }
    for(const x of [-3.26,-1.98]) beam(base,x,.25,.59,x,1.22,.052,.058);
    base.box(-2.37,.979,.9,2.31,.074,.62,m.rail,.033);
    base.box(-2.35,1.023,.907,2.24,.025,.53,m.dark,.011);
    for(let i=0;i<30;i++) {
      const x=-3.435+i*.076;
      base.box(x,1.039,.908,.008,.005,.507,m.steel);
    }
    for(const z of [.598,1.211]) {
      for(const x of [-3.32,-2.36,-1.45]) {
        base.rod([x,.971,z],[x,1.265,z],.018,m.satin,8);
        base.box(x,1.121,z,.065,.052,.054,m.blue,.008);
      }
      base.rod([-3.42,1.25,z],[-1.32,1.25,z],.017,m.chrome,10);
    }
    base.box(-2.32,1.006,.26,1.28,.078,1.23,m.satin,.025);
    base.box(-2.36,1.053,-.008,1.0,.032,.66,m.satin,.007);
    const loadZ=-.266;
    base.box(-2.56,1.174,loadZ,.88,.226,.049,m.steel,.012);
    base.rod([-3.23,1.15,.1],[-2.8,1.15,.1],.059,m.chrome,14);
    base.rod([-3.12,1.15,.1],[-2.91,1.15,.1],.092,m.blue,14);
    base.tube([[-3.11,1.14,.18],[-3.21,.91,.26],[-3.14,.57,.29],[-2.74,.53,.14],[-2.61,.77,.01]],.02,m.cap);

    // Infeed drive and service routing hang below the accumulation table.
    base.box(-2.86,.819,1.125,.175,.155,.224,m.steel,.022);
    base.rod([-3.01,.812,1.122],[-2.92,.812,1.122],.096,m.satin,18);
    base.rod([-3.257,.812,1.122],[-3.004,.812,1.122],.082,m.blue,18);
    for(let i=0;i<6;i++) {
      const x=-3.225+i*.035;
      base.rod([x,.812,1.122],[x+.011,.812,1.122],.092,m.frame,16);
    }
    base.box(-3.117,.887,1.197,.136,.057,.108,m.rail,.014);
    base.tube([[-3.09,.868,1.247],[-2.98,.79,1.246],[-2.85,.707,1.194],
      [-2.49,.70,1.193],[-2.41,.692,1.121],[-2.40,.62,.71],[-2.26,.62,.50]],.016,m.black);
    for(const x of [-3.26,-2.78,-2.28,-1.78]) endPlate(x,.959,1.26);

    // The main conveyor. Different metallic rollers make the surface legible.
    base.box(.40,.983,0,5.95,.12,.94,m.rail,.025);
    for(let i=0;i<49;i++){
      const x=-2.55+i*.124;
      base.rod([x,1.045,-.457],[x,1.045,.457],.053,i%3===0?m.satin:m.chrome,12);
    }
    for(const z of [-.507,.507]){
      base.box(.385,.992,z,5.98,.13,.059,m.satin,.015);
      base.box(.38,.947,z+(z>0?.032:-.032),5.88,.018,.012,m.blue);
    }
    for(const x of [-2.42,-1.95,-.75,1.09,2.32,3.28]) endPlate(x,1.001,.539);
    // Powered roller beneath the outfeed, reduction gearbox and motor fins.
    base.rod([3.23,.968,.31],[3.23,.968,.593],.091,m.dark,16);
    base.box(3.24,.86,.621,.15,.222,.145,m.satin,.024);
    base.rod([3.24,.80,.633],[3.24,.571,.633],.071,m.blue,14);
    for(let j=0;j<4;j++)base.rod([3.24,.62+j*.037,.633],[3.24,.632+j*.037,.633],.081,m.frame,14);

    // MTU-122 heated tunnel: two roof fan assemblies and an open passage.
    const tx=.96, near=.594, far=-.584, left=.00, right=1.94, top=2.04, low=1.075;
    base.box(tx,1.55,far,2.0,.959,.07,m.satin,.034);
    base.box(tx,1.098,0,2.0,.085,1.13,m.dark,.018);
    base.box(tx,1.135,0,1.98,.012,1.003,m.rail);
    base.box(tx,1.928,-.53,1.91,.075,.08,m.rail);
    for(const x of [left+.037,right-.018]) {
      for(const z of [near-.066,far+.026])
        base.box(x,1.565,z,.111,.973,.084,m.shell,.017);
      base.box(x,1.99,0,.105,.128,1.18,m.shell,.02);
      base.box(x,1.09,0,.108,.1,1.17,m.satin,.014);
      // Heat curtains hang inside the ends, with separated flexible strips.
      for(let k=0;k<10;k++){
        const z=-.45+.099*k;
        base.box(x+.023,1.814+(k%3)*.008,z,.014,.231-(k%3)*.016,.087,m.dark,.005);
      }
    }
    for(const x of [.23,.35,.47,.59,1.30,1.42,1.54,1.66]){
      base.rod([x,1.34,-.527],[x,1.818,-.527],.015,m.heat,8);
      base.rod([x,1.80,-.51],[x,1.90,-.43],.015,m.heat,8);
    }
    shell.box(tx,1.556,near,1.985,.977,.091,m.shell,.045);
    shell.box(tx,2.034,.006,2.034,.091,1.251,m.ivory,.038);
    shell.box(tx,1.118,.644,1.91,.044,.019,m.satin,.006);
    for(const x of [.054,1.874]) for(const y of [1.16,1.946]) rivet(shell,x,y,.645,.016);
    for(const x of [.32,.43,.54,.65,.76,.87, .98,1.09,1.20,1.31,1.42,1.53])
      shell.box(x,1.225,.642,.059,.029,.008,m.dark,.009);
    shell.box(1.005,1.527,.643,.013,.713,.012,m.satin,.003);
    shell.box(1.124,1.695,.654,.089,.018,.025,m.dark,.005);
    shell.tube([[1.762,1.66,.655],[1.762,1.659,.684],[1.762,1.516,.684],[1.762,1.516,.656]],.014,m.rail,8);
    const caution=[[1.735,1.804,.644],[1.869,1.804,.644],[1.802,1.921,.644]];
    shell.tri(...caution,[0,0,1],[0,0,1],[0,0,1],m.amber);
    shell.tube([...caution,caution[0]],.0038,m.rail,5);
    for(let i=0;i<3;i++) {
      const x=1.786+i*.015;
      shell.tube([[x,1.828,.648],[x+.005,1.84,.648],[x-.002,1.852,.648],[x+.003,1.865,.648]],.0028,m.rail,5);
    }

    // A permanent model plate belongs to the actual shell, not to the interface.
    shell.box(.535,1.718,.646,.752,.195,.012,m.blue,.013);
    shell.box(.535,1.596,.648,.748,.009,.016,m.satin);
    for(const x of [.213,.862]) rivet(shell,x,1.716,.658,.011);
    // Raised relief pattern echoes the original film-and-box UPak emblem.
    const relief=m.paper;
    for(let j=0;j<3;j++){
      const xx=.272+j*.033;
      shell.tube([[xx,1.727,.658],[xx+.044,1.755,.658],[xx+.084,1.729,.658]],.006,relief,6);
      shell.tube([[xx,1.718,.658],[xx+.044,1.690,.658],[xx+.084,1.717,.658]],.006,relief,6);
    }
    // Painted Cyrillic stencil ВЕКТОР on the model plate, geometric strokes.
    const letters={
      'В':[[0,0,0,1, .52,1, .76,.83, .68,.59,.49,.5,0,.5],[.48,.5,.78,.39,.78,.16,.56,0,0,0]],
      'Е':[[.76,1,0,1,0,0,.76,0],[0,.51,.57,.51]],
      'К':[[0,0,0,1],[.75,1,.05,.45,.78,0]],
      'Т':[[0,1,.83,1],[.415,1,.415,0]],
      'О':[[.17,0,0,.18,0,.81,.18,1,.58,1,.77,.82,.77,.18,.60,0,.17,0]],
      'Р':[[0,0,0,1,.53,1,.77,.83,.77,.66,.57,.48,0,.48]]
    };
    for(const [index,char] of [...'ВЕКТОР'].entries()){
      for(const path of letters[char]){
        const coords=[];
        for(let j=0;j<path.length;j+=2) coords.push([.458+index*.058+path[j]*.051,1.688+path[j+1]*.058,.659]);
        shell.tube(coords,.0051,m.paper,5);
      }
    }
    fan(.477,top+.04,-.12); fan(1.462,top+.04,-.12);
    shell.tube([[.47,2.19,-.24],[.55,2.16,-.36],[1.45,2.16,-.36],[1.46,2.2,-.23]],.021,m.black);

    // Film feed, automatic knife and pneumatic cylinder gantry.
    for(const x of [-1.668,-.55]) for(const z of [-.54,.54])
      gantry.box(x,1.684,z,.082,1.253,.082,m.blue,.012);
    for(const x of [-1.663,-.55]){
      gantry.box(x,2.31,.0,.102,.135,1.187,m.frame,.015);
      gantry.box(x,1.164,0,.095,.111,1.138,m.frame,.013);
    }
    for(const z of [-.54,.54]){
      gantry.box(-1.10,2.318,z,1.219,.15,.097,m.frame,.015);
      gantry.box(-1.10,2.396,z,1.22,.022,.101,m.satin,.004);
    }
    gantry.box(-.66,1.632,.547,.232,.914,.105,m.frame,.013);
    gantry.rod([-.864,1.192,-.414],[-.864,2.265,-.414],.028,m.chrome,12);
    gantry.rod([-.864,1.192,.390],[-.864,2.265,.390],.028,m.chrome,12);
    gantry.rod([-.864,2.184,-.005],[-.864,2.419,-.005],.071,m.satin,16);
    gantry.rod([-.864,2.035,-.005],[-.864,2.345,-.005],.026,m.chrome,12);
    blade.box(-.862,2.016,0,.10,.087,.90,m.satin,.01);
    blade.box(-.862,1.972,0,.069,.027,.914,m.amber,.006);
    gantry.box(-1.51,1.099,-.62,.31,.245,.20,m.blue,.014);
    gantry.tube([[-.87,2.398,-.08],[-.87,2.48,-.12],[-1.13,2.52,-.28],[-1.49,2.398,-.44],[-1.52,1.24,-.57]],.016,m.blue);

    // Lower film spindle, unwinder drive, end bearings and pneumatic tubing.
    for(const z of [-.438,.438]) {
      base.box(-1.265,.763,z,.073,.315,.073,m.frame,.009);
      base.box(-1.265,.663,z,.172,.104,.078,m.blue,.012);
    }
    base.rod([-1.265,.672,-.514],[-1.265,.672,.528],.036,m.chrome,12);
    base.rod([-1.265,.672,-.360],[-1.265,.672,.362],.159,m.film,26);
    for(const z of [-.361,.361]) {
      base.rod([-1.265,.672,z-.004],[-1.265,.672,z+.006],.146,m.paper,24);
      base.rod([-1.265,.672,z-.009],[-1.265,.672,z+.010],.049,m.core,16);
    }
    base.rod([-1.265,.672,.477],[-1.265,.672,.529],.085,m.rail,18);
    for(let i=0;i<3;i++) {
      const z=-.277+i*.214;
      base.rod([-1.265,.672,z],[-1.265,.672,z+.005],.160,m.satin,24);
    }
    base.tube([[-.69,1.438,.57],[-.72,1.285,.609],[-.69,1.093,.587],
      [-.63,.826,.505],[-.48,.758,.46],[-.17,.754,.368]],.014,m.black,8);
    base.tube([[-.62,1.418,.571],[-.66,1.275,.625],[-.638,1.08,.604],
      [-.582,.849,.533],[-.456,.792,.477],[-.16,.792,.376]],.010,m.cap,7);
    for(const z of [-.34,.34])
      glass.tube([[-1.405,.733,z],[-1.456,.869,z],[-1.467,.985,z]],.0058,m.glassEdge,6);
    glass.quad([-1.405,.735,-.34],[-1.405,.735,.34],[-1.467,.985,.34],[-1.467,.985,-.34],m.glass);

    // Top reel and separate end disks with a cardboard core and polished shaft.
    for(const z of [-.536,.536]){
      gantry.box(-1.38,2.445,z,.19,.215,.05,m.steel,.01);
      gantry.rod([-1.38,2.493,z-.035],[-1.38,2.493,z+.041],.076,m.rail,14);
    }
    gantry.rod([-1.38,2.495,-.65],[-1.38,2.495,.648],.029,m.chrome,12);
    gantry.rod([-1.38,2.497,-.433],[-1.38,2.497,.433],.226,m.film,32);
    for(const z of [-.432,.435]){
      gantry.rod([-1.38,2.497,z-.003],[-1.38,2.497,z+.008],.212,m.paper,28);
      gantry.rod([-1.38,2.497,z-.007],[-1.38,2.497,z+.011],.077,m.core,24);
      gantry.rod([-1.38,2.497,z-.010],[-1.38,2.497,z+.014],.039,m.rail,16);
    }
    for(const z of [-.38,-.17,.075,.297])
      gantry.rod([-1.38,2.497,z],[-1.38,2.497,z+.007],.2264,m.satin,30);
    // Feed guide and transparent web link the roll to the wrapping station.
    gantry.rod([-1.786,2.236,-.434],[-1.786,2.236,.434],.046,m.chrome,16);
    gantry.rod([-1.743,1.900,-.431],[-1.743,1.900,.431],.032,m.chrome,14);
    glass.quad([-1.49,2.696,-.404],[-1.49,2.696,.405],[-1.80,2.269,.405],[-1.80,2.269,-.404],m.wrapper);
    glass.quad([-1.80,2.262,-.404],[-1.80,2.262,.405],[-1.739,1.898,.405],[-1.739,1.898,-.404],m.glass);
    for(const z of [-.412,.412])
      glass.tube([[-1.49,2.697,z],[-1.80,2.269,z],[-1.739,1.898,z]],.007,m.glassEdge,6);

    // Hinged clear machine guard is distinct from the consumable moving web.
    const guard=[[-2.054,2.487,-.55],[-1.53,2.852,-.55],[-1.53,2.852,.55],[-2.054,2.487,.55]];
    lift.quad(...guard,m.glass);
    lift.tube([...guard,guard[0]],.014,m.chrome,8);
    for(const z of [-.55,.55])
      gantry.rod([-1.664,2.348,z],[-1.532,2.85,z],.014,m.chrome,9);
    lift.tube([[-2.013,2.521,-.101],[-2.034,2.561,-.101],[-2.034,2.561,.101],[-2.013,2.521,.101]],.013,m.rubber,8);

    // Local controls, emergency stop, indicator light and a pneumatic service unit.
    const px=-.594, py=1.702, pz=.651;
    gantry.box(px,py,.585,.247,.673,.12,m.rail,.023);
    gantry.box(px,py,pz,.218,.605,.020,m.satin,.013);
    gantry.box(px,py+.166,pz+.014,.166,.152,.014,m.nearBlack,.009);
    gantry.box(px,py+.172,pz+.024,.125,.098,.009,m.hmi,.005);
    for(let j=0;j<3;j++) gantry.box(px-.027+j*.022,py+.17+j*.009,pz+.031,.013,.026+j*.016,.003,m.ink);
    for(let j=0;j<2;j++){
      gantry.rod([px-.055+j*.104,py+.015,pz],[px-.055+j*.104,py+.015,pz+.033],.025,m.rail,12);
      gantry.rod([px-.055+j*.104,py+.015,pz+.024],[px-.055+j*.104,py+.015,pz+.043],.019,j?m.led:m.dark,12);
    }
    gantry.rod([px,py-.116,pz],[px,py-.116,pz+.038],.056,m.amber,16);
    gantry.rod([px,py-.116,pz+.025],[px,py-.116,pz+.084],.036,m.red,16,.049);
    gantry.box(-.65,2.380,.47,.12,.079,.13,m.rail,.008);
    gantry.rod([-.65,2.396,.47],[-.65,2.528,.47],.023,m.chrome,12);
    for(const [dy,mat] of [[0,m.led],[.079,m.amber],[.158,m.red]])
      gantry.rod([-.65,2.51+dy,.47],[-.65,2.58+dy,.47],.039,mat,14);
    gantry.rod([-.65,2.74,.47],[-.65,2.758,.47],.04,m.rail,12);
    for(const z of [.566,-.566]) for(const x of [-1.658,-.55]) for(const y of [2.28,1.209])
      rivet(gantry,x,y,z,.015);
    base.box(-1.85,.79,.344,.33,.18,.19,m.blue,.018);
    for(const x of [-1.94,-1.79]){
      base.rod([x,.58,.361],[x,.727,.361],.041,m.film,16);
      base.rod([x,.569,.361],[x,.589,.361],.039,m.rail,12);
    }
    base.tube([[-1.94,.728,.44],[-1.91,.494,.5],[-1.68,.344,.51],[-1.41,.402,.50],[-1.28,.781,.493]],.016,m.cap);

    // PET bottles are turned with molded grip rings, a printed label and screw cap.
    bottle.profile([[.005,.101],[.020,.119],[.042,.124],[.064,.122],[.077,.117],
      [.10,.119],[.129,.123],[.154,.121],[.167,.116],[.180,.119],[.293,.120],
      [.319,.125],[.337,.124],[.374,.116],[.42,.094],[.463,.057],[.493,.04]],m.aqua,20);
    bottle.profile([[.177,.121],[.185,.123],[.306,.123],[.316,.122]],m.label,22);
    bottle.profile([[.184,.1235],[.207,.1235]],m.stripe,22);
    bottle.profile([[.288,.1236],[.295,.1236]],m.cap,22);
    bottle.profile([[.48,.038],[.503,.040],[.507,.053],[.519,.052],[.521,.041],[.529,.041]],m.liquid,18);
    bottle.profile([[.512,.048],[.523,.054],[.569,.054],[.578,.047]],m.cap,20);
    for(let j=0;j<12;j++){
      const a=j*TAU/12,x=Math.cos(a)*.054,z=Math.sin(a)*.054;
      bottle.rod([x,.528,z],[x,.56,z],.0026,m.stripe,5);
    }

    // A sealed sleeve has crinkled side seams and gathers over the upper corners.
    const lo=.015,hi=.591, hw=.408,hd=.274;
    const wrapPolygon=(sx,sz) => [sx*hw,lo,sz*hd];
    const wrapTop=(sx,sz) => [sx*(hw-.049),hi,sz*(hd-.039)];
    for(const side of [-1,1]){
      wrap.quad(wrapPolygon(-1,side),wrapPolygon(1,side),wrapTop(1,side),wrapTop(-1,side),m.wrapper);
      wrap.quad(wrapPolygon(side,-1),wrapPolygon(side,1),wrapTop(side,1),wrapTop(side,-1),m.wrapper);
      crease.tube([[side*hw,.047,hd],[side*(hw-.021),.249,hd-.012],wrapTop(side,1)],.0057,m.fold,6);
      crease.tube([[side*(hw-.01),.057,hd],[side*(hw-.051),.104,hd-.007],[side*(hw-.006),.221,hd-.018]],.004,m.fold,6);
      crease.tube([wrapTop(side,-1),[side*(hw-.018),hi+.001,-.06],[side*(hw-.012),hi-.008,.062],wrapTop(side,1)],.0056,m.fold,6);
    }
    wrap.quad(wrapTop(-1,-1),wrapTop(1,-1),wrapTop(1,1),wrapTop(-1,1),m.wrapper);
    crease.tube([wrapTop(-1,1),[-.108,hi+.006,hd-.048],[.173,hi+.003,hd-.039],wrapTop(1,1)],.006,m.fold,7);
    crease.tube([[.389,.073,-.222],[.394,.281,-.063],[.374,.433,.071],[.361,.527,.155]],.006,m.fold,6);
    // The thermal halo lies in the tunnel during the cutaway.
    halo.box(tx,1.137,.0,1.73,.009,.86,material(0xff9751,.1,.4,.2,.48));
    const warmAir=material(0xffa866,.16,.43,.68,.55);
    for(const x of [.26,.53,1.24,1.50]) {
      halo.tube([[x,1.234,-.38],[x+.049,1.319,-.399],[x+.025,1.399,-.409],
        [x-.036,1.476,-.409],[x-.041,1.55,-.407],[x,1.644,-.394]],.009,warmAir,7);
      halo.tube([[x+.086,1.23,.388],[x+.12,1.30,.37],[x+.093,1.369,.36],
        [x+.067,1.419,.34]],.006,warmAir,6);
    }
    const groundMat=material(0x203645,-1,.5);
    ground.quad([-10,.0,-9],[-10,0,9],[10,0,9],[10,0,-9],groundMat);
    for(const group of Object.values(parts)) group.seal();
    return parts;
  }

  const lightDirection=unit([-.48,.88,.53]);
  const lightRight=unit(cross([0,1,0],lightDirection));
  const lightUp=cross(lightDirection,lightRight);
  const floats = a => a.map(x=>x.toFixed(8)).join(',');
  const transformShader=`
    uniform vec3 uMove, uScale;
    uniform float uFlap;
    vec3 rotateFlap(vec3 p) {
      float s=sin(uFlap), c=cos(uFlap);
      return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);
    }
    vec3 modelPoint(vec3 p) {
      const vec3 pivot=vec3(-1.53,2.852,0.0);
      return (rotateFlap(p-pivot)+pivot)*uScale+uMove;
    }
    vec3 lightView(vec3 world) {
      vec3 v=world-vec3(0.0,1.1,0.0);
      return vec3(dot(v,vec3(${floats(lightRight)}))/5.25,
                  dot(v,vec3(${floats(lightUp)}))/4.25,
                 -dot(v,vec3(${floats(lightDirection)}))/7.0);
    }`;
  const depthVert=`
    attribute vec3 aPosition;
    ${transformShader}
    void main(){gl_Position=vec4(lightView(modelPoint(aPosition)),1.0);}`;
  const depthFrag=`
    precision highp float;
    void main() {
      float z=gl_FragCoord.z;
      float high=floor(z*255.0)/255.0;
      gl_FragColor=vec4(high,(z-high)*255.0,0.0,1.0);
    }`;
  const vert=`
    attribute vec3 aPosition, aNormal, aColor;
    attribute vec4 aSurface;
    uniform vec3 uRight, uUp, uEye, uCentre;
    uniform vec2 uView;
    varying vec3 vNormal, vColor, vWorld, vShadow;
    varying vec4 vSurface;
    ${transformShader}
    void main() {
      vNormal=normalize(rotateFlap(aNormal)/uScale);
      vColor=aColor;
      vSurface=aSurface;
      vWorld=modelPoint(aPosition);
      vShadow=lightView(vWorld)*.5+.5;
      vec3 p=vWorld-uCentre;
      gl_Position=vec4(dot(p,uRight)*uView.x,dot(p,uUp)*uView.y,-dot(p,uEye)/16.0,1.0);
    }`;
  const frag=`
    precision highp float;
    uniform vec3 uEye;
    uniform sampler2D uDepthTex;
    uniform float uHasShadow, uAlpha, uNight;
    varying vec3 vNormal, vColor, vWorld, vShadow;
    varying vec4 vSurface;
    const vec3 key=vec3(${floats(lightDirection)});
    float visibility(float ndl) {
      if(uHasShadow<.5 || vShadow.x<.001 || vShadow.x>.999 || vShadow.y<.001 || vShadow.y>.999) return 1.0;
      float v=0.0, z=vShadow.z-.00125-.0013*(1.0-ndl);
      for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) {
        vec2 sampleDepth=texture2D(uDepthTex,vShadow.xy+vec2(float(x),float(y))*(1.65/1024.0)).rg;
        v+=step(z,sampleDepth.x+sampleDepth.y/255.0);
      }
      return v/9.0;
    }
    void main() {
      float metal=vSurface.x, rough=vSurface.y;
      vec3 n=normalize(vNormal);
      if(!gl_FrontFacing && vSurface.z<.97) n=-n;
      float ndl=max(dot(n,key),0.0);
      float seen=visibility(ndl);
      if(metal<-.5) {
        vec2 xy=vWorld.xz;
        float longContact=exp(-pow(abs((xy.x-.03)/2.76),4.0)-pow(abs((xy.y+.02)/.79),2.0));
        float inletContact=exp(-pow(abs((xy.x+2.46)/1.04),4.0)-pow(abs((xy.y-.86)/.59),2.0));
        float a=max(longContact,inletContact)*mix(.14,.44,uNight)+(1.0-seen)*mix(.18,.27,uNight);
        if(a<.003) discard;
        gl_FragColor=vec4(mix(vec3(.22,.33,.40),vec3(.008,.024,.053),uNight),min(.72,a));
        return;
      }
      vec3 reflected=reflect(-uEye,n);
      vec3 base=pow(vColor,vec3(2.1));
      float hemi=.40+.30*max(n.y,0.0)+.10*max(n.z,0.0);
      float fill=max(dot(n,normalize(vec3(.54,.46,-.66))),0.0);
      float light=hemi+.72*ndl*(.38+.62*seen)+.23*fill;
      vec3 diffuse=base*light*(1.0-.49*metal);
      float sky=smoothstep(-.41,.85,reflected.y);
      vec3 env=mix(vec3(.07,.108,.155),vec3(.74,.86,.97),sky);
      float strip=exp(-pow(abs((reflected.y-.28)/(.069+.21*rough)),2.0));
      float strip2=exp(-pow(abs((reflected.y+.54)/(.037+.13*rough)),2.0));
      env+=vec3(.32,.38,.42)*(strip+.42*strip2);
      vec3 f0=mix(vec3(.035),base*.92,metal);
      float fres=pow(1.0-max(dot(n,uEye),0.0),4.0);
      float spec=pow(max(dot(n,normalize(key+uEye)),0.0),mix(106.0,13.0,rough))*(1.0-.61*rough)*(.40+.6*seen);
      vec3 color=diffuse+env*(f0+(.62-f0)*fres)*(.53+.26*metal)+spec*(f0+vec3(.17))*.93+base*vSurface.w;
      float a=clamp(vSurface.z*uAlpha,0.0,1.0);
      if(vSurface.z<.9 && metal>=0.0) {
        color+=vec3(.025,.048,.06)*fres;
        a=min(1.0,a+fres*.13*uAlpha);
      }
      gl_FragColor=vec4(pow(max(color,vec3(0.0)),vec3(.476)),a);
    }`;

  function program(gl,vs,fs) {
    const link=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(link,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(link);
    if(!gl.getProgramParameter(link,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(link));
    const labels=['Move','Scale','Flap','Right','Up','Eye','Centre','View','HasShadow','Alpha','Night','DepthTex'];
    return {link, u:Object.fromEntries(labels.map(label=>[label,gl.getUniformLocation(link,'u'+label)])),
      attr:['aPosition','aNormal','aColor','aSurface'].map(n=>gl.getAttribLocation(link,n))};
  }

  class GLView {
    constructor(canvas,parts) {
      const options={alpha:true,antialias:true,preserveDrawingBuffer:false,premultipliedAlpha:true,powerPreference:'low-power'};
      const gl=canvas.getContext('webgl',options);
      if(!gl) throw Error('WebGL unavailable');
      this.gl=gl;
      this.main=program(gl,vert,frag);
      this.depth=program(gl,depthVert,depthFrag);
      this.gpu={};
      for(const [name,mesh] of Object.entries(parts)){
        const buffer=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
        this.gpu[name]={buffer,count:mesh.data.length/13};
      }
      this.texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value);
      this.fbo=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.texture,0);
      const depthBuf=gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuf);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,1024,1024);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuf);
      this.hasShadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,null);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    }
    drawGroup(prog,node) {
      const gl=this.gl, gpu=this.gpu[node.name];
      gl.bindBuffer(gl.ARRAY_BUFFER,gpu.buffer);
      for(let i=0;i<4;i++){
        const attr=prog.attr[i];
        if(attr<0) continue;
        gl.enableVertexAttribArray(attr);
        gl.vertexAttribPointer(attr,i===3?4:3,gl.FLOAT,false,52,i*12);
      }
      gl.uniform3fv(prog.u.Move,node.pos);
      gl.uniform3fv(prog.u.Scale,node.scale);
      gl.uniform1f(prog.u.Flap,node.flap);
      gl.uniform1f(prog.u.Alpha,node.alpha);
      gl.drawArrays(gl.TRIANGLES,0,gpu.count);
    }
    draw(scene) {
      const gl=this.gl,{opaque,trans,view,night}=scene;
      if(gl.isContextLost()) return;
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      if(this.hasShadow && this.shadowState!==scene.shadowState) {
        this.shadowState=scene.shadowState;
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.viewport(0,0,1024,1024);
        gl.clearColor(1,1,1,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(this.depth.link);
        for(const n of opaque) this.drawGroup(this.depth,n);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const p=this.main;
      gl.useProgram(p.link);
      gl.uniform3fv(p.u.Right,view.right);
      gl.uniform3fv(p.u.Up,view.up);
      gl.uniform3fv(p.u.Eye,view.eye);
      gl.uniform3fv(p.u.Centre,view.centre);
      gl.uniform2fv(p.u.View,[view.sx,view.sy]);
      gl.uniform1f(p.u.HasShadow,this.hasShadow?1:0);
      gl.uniform1f(p.u.Night,night?1:0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.uniform1i(p.u.DepthTex,0);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this.drawGroup(p,groundNode);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      for(const n of opaque) this.drawGroup(p,n);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      for(const n of trans) this.drawGroup(p,n);
    }
  }

  const origin=[0,0,0], full=[1,1,1];
  const placement=(name,pos=origin,scale=full,alpha=1,flap=0)=>({name,pos,scale,alpha,flap});
  const groundNode=placement('ground');
  const fitBounds=[
    [-3.52,.85,.55],[-3.52,1.29,1.26],[-3.27,0,1.27],[-3.27,0,.54],[-2.61,0,-.54],
    [-1.95,0,1.28],[-2.64,1.28,-.58],[-2.09,2.56,-.59],[-2.11,2.58,.59],
    [-1.52,2.89,-.59],[-1.52,2.89,.59],[-.65,2.81,.52],[-.49,2.41,-.59],
    [.02,2.10,-.65],[1.49,2.43,-.29],[2.02,2.12,-.64],[2.03,2.12,.65],
    [3.44,1.13,-.54],[3.45,1.12,.66],[3.41,0,.61],[3.41,0,-.56],[3.5,.97,.67],
  ];
  function camera(width,height,yaw,pitch,isHero) {
    const c=Math.cos(pitch),s=Math.sin(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
    const eye=[sy*c,s,cy*c],right=[cy,0,-sy],up=[-sy*s,c,-cy*s];
    const xs=fitBounds.map(p=>dot(p,right)), ys=fitBounds.map(p=>dot(p,up));
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const mx=(minX+maxX)/2,my=(minY+maxY)/2;
    const centre=right.map((n,i)=>n*mx+up[i]*my);
    const marginX=isHero?.93:.94,marginY=isHero?.89:.88;
    const scale=Math.min(width*marginX/(maxX-minX),height*marginY/(maxY-minY));
    return {eye,right,up,centre,sx:2*scale/width,sy:2*scale/height};
  }

  function composeScene(width,height,hero,pointerX,pointerY,progress) {
    const p=clamp(progress);
    const yaw=hero?-.67+pointerX*.27+p*.18:-.46-smooth(.14,.57,p)*.09+smooth(.76,1,p)*.09;
    const pitch=hero?.36+pointerY*.095+p*.072:.286+smooth(.12,.46,p)*.046;
    const view=camera(width,height,yaw,pitch,hero);
    const opaque=[placement('base'),placement('gantry')],trans=[];
    // Opening the near cover exposes the heaters while the package is inside.
    const cut=hero?0:smooth(.50,.60,p)*(1-smooth(.77,.90,p));
    const cover=placement('shell',[0,.19*cut,-.095*cut],full,1-cut*.91);
    if(cut<.001) opaque.push(cover);
    else trans.push(cover,placement('halo',origin,full,cut));
    const knife=hero?.045+p*.28:smooth(.31,.397,p)*(1-smooth(.399,.477,p))*.52;
    opaque.push(placement('blade',[0,-knife,0]));
    trans.push(placement('glass'),placement('lift',origin,full,1,hero?-p*.53:0));

    function bundle(x,z,spreadX,spreadZ,film,looseness,size=1) {
      const bottom=1.098;
      for(const row of [-1,0,1]) for(const col of [-1,1]) {
        const pos=[x+row*spreadX*size,bottom,z+col*spreadZ*size];
        opaque.push(placement('bottle',pos,[size,size,size]));
      }
      if(film<=.002) return;
      const scale=[size*(1+looseness*.13),size*(1+looseness*.13),size*(1+looseness*.29)];
      const pos=[x,bottom,z];
      trans.push(placement('wrap',pos,scale,film),placement('crease',pos,scale,film));
    }
    if(hero) {
      bundle(-2.43+.19*p,.55-p*.18,.275,.139,0,0);
      bundle(2.766+.16*p,0,.254,.129,1,0);
    } else {
      let x,z;
      if(p<.24) {
        const q=smooth(0,.24,p);
        x=mix(-2.83,-2.28,q); z=mix(.90,0,q);
      } else if(p<.43) {
        x=mix(-2.28,-1.04,smooth(.24,.39,p)); z=0;
      } else if(p<.78) {
        x=mix(-1.04,1.62,smooth(.43,.78,p)); z=0;
      } else {
        x=mix(1.62,2.876,smooth(.78,1,p)); z=0;
      }
      const group=smooth(.025,.225,p),film=smooth(.292,.427,p),shrink=smooth(.52,.78,p);
      bundle(x,z,mix(.301,.254,group),mix(.165,.129,group),film,1-shrink,1.015);
    }
    return {view,opaque,trans,night:hero,shadowState:Math.round(p*4096)};
  }

  // A projected vector fallback keeps the equipment visible on devices with
  // WebGL turned off. Each face uses the same dimensions and materials.
  class VectorView {
    constructor(canvas,parts) {
      this.ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});
      this.faces={};
      const stride=13;
      for(const [name,mesh] of Object.entries(parts)){
        const data=mesh.data, faces=[];
        const point=(i)=>[data[i],data[i+1],data[i+2]];
        const same=(i,j)=>data[i]===data[j]&&data[i+1]===data[j+1]&&data[i+2]===data[j+2];
        for(let i=0;i<data.length;){
          const av=i,bv=i+stride,cv=i+stride*2,next=i+stride*3;
          const points=[point(av),point(bv),point(cv)];
          const n=cross(sub(points[1],points[0]),sub(points[2],points[0]));
          let mcount=3;
          if(next+stride*2<data.length && same(av,next) && same(cv,next+stride) && data[i+6]===data[next+6]){
            points.push(point(next+stride*2));
            mcount=6;
          }
          i+=mcount*stride;
          const size=Math.hypot(...n);
          if(size < .000145) continue;
          const normal=unit([0,1,2].map(k=>(data[av+3+k]+data[bv+3+k]+data[cv+3+k])/3));
          const centre=[0,1,2].map(k=>points.reduce((a,v)=>a+v[k],0)/points.length);
          const mat=Array.from(data.slice(av+6,av+13));
          faces.push({points,normal,centre,mat,faceN:n.map(v=>v/size)});
        }
        this.faces[name]=faces;
      }
    }
    draw(scene) {
      const ctx=this.ctx,w=ctx.canvas.width,h=ctx.canvas.height;
      ctx.clearRect(0,0,w,h);
      const cam=scene.view,scale=cam.sx*w/2,ox=w/2-dot(cam.centre,cam.right)*scale,oy=h/2+dot(cam.centre,cam.up)*scale;
      const px=p=>ox+dot(p,cam.right)*scale,py=p=>oy-dot(p,cam.up)*scale;
      const shadow=(x,z,rx,rz,opacity)=>{
        ctx.save();
        ctx.transform(cam.right[0]*scale*rx,-cam.up[0]*scale*rx,cam.right[2]*scale*rz,-cam.up[2]*scale*rz,px([x,0,z]),py([x,0,z]));
        const grad=ctx.createRadialGradient(0,0,.05,0,0,1);
        const color=scene.night?'2,9,26':'64,86,100';
        grad.addColorStop(0,'rgba('+color+','+opacity+')');
        grad.addColorStop(.53,'rgba('+color+','+(opacity*.62)+')');
        grad.addColorStop(1,'rgba('+color+',0)');
        ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      };
      shadow(.12,0,4.0,1.06,scene.night?.70:.23);
      shadow(-2.39,.82,1.58,.64,scene.night?.62:.18);
      const image=ctx.getImageData(0,0,w,h),pixels=image.data;
      this.depth ||= new Float32Array(w*h);
      if(this.depth.length!==w*h) this.depth=new Float32Array(w*h);
      const depth=this.depth;
      depth.fill(-100);
      const translucent=[];
      function triangle(a,b,c,color) {
        const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
        const maxX=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
        const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
        const maxY=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        const ax=a[0]-c[0],ay=a[1]-c[1],bx=b[0]-c[0],by=b[1]-c[1];
        const area=ax*by-ay*bx;
        if(Math.abs(area)<.13) return;
        const da=by/area,db=-ay/area, dzA=a[2]-c[2],dzB=b[2]-c[2];
        const alpha=color[3],solid=alpha>=.995;
        for(let y=minY;y<=maxY;y++){
          const scanY=y+.5-c[1],scanX=minX+.5-c[0];
          let wa=(scanX*by-scanY*bx)/area,wb=(ax*scanY-ay*scanX)/area;
          for(let x=minX,index=y*w+minX;x<=maxX;x++,index++,wa+=da,wb+=db) {
            if(wa<-.00001||wb<-.00001||wa+wb>1.00001) continue;
            const z=c[2]+wa*dzA+wb*dzB;
            if(z<depth[index]-.00012) continue;
            const offset=index*4;
            if(solid){
              depth[index]=z;
              pixels[offset]=color[0];pixels[offset+1]=color[1];pixels[offset+2]=color[2];pixels[offset+3]=255;
            } else {
              const remain=pixels[offset+3]/255*(1-alpha),out=alpha+remain;
              for(let k=0;k<3;k++) pixels[offset+k]=(color[k]*alpha+pixels[offset+k]*remain)/out;
              pixels[offset+3]=out*255;
            }
          }
        }
      }
      const highlight=unit(cam.eye.map((n,i)=>n+lightDirection[i]));
      for(const node of [...scene.opaque,...scene.trans]) {
        const {pos,scale:s,alpha,flap}=node;
        const sine=Math.sin(flap),cosine=Math.cos(flap);
        const world=p=>{
          const x=p[0]+1.53,y=p[1]-2.852;
          return [((flap?cosine*x-sine*y-1.53:p[0])*s[0])+pos[0],
            ((flap?sine*x+cosine*y+2.852:p[1])*s[1])+pos[1],p[2]*s[2]+pos[2]];
        };
        for(const f of this.faces[node.name]) {
          const mat=f.mat, a=mat[5]*alpha;
          if(a<.01 || (a>.92 && dot(f.faceN,cam.eye)<-.005)) continue;
          const n=f.normal,metal=mat[3],rough=mat[4];
          const ndl=Math.max(dot(n,lightDirection),0),facing=Math.abs(dot(n,cam.eye));
          const reflectedY=2*facing*n[1]-cam.eye[1];
          const light=.4+.3*Math.max(n[1],0)+.10*Math.max(n[2],0)+.72*ndl;
          const sky=smooth(-.41,.85,reflectedY);
          const strip=Math.exp(-(((reflectedY-.28)/(.069+.21*rough))**2));
          const env=.09+.73*sky+.343*strip;
          const spec=Math.max(0,dot(n,highlight))**mix(106,13,rough)*(1-.61*rough);
          const fres=(1-facing)**4;
          const color=[];
          for(let k=0;k<3;k++){
            const base=mat[k]**2.1, f0=mix(.035,base*.92,metal);
            const diffuse=base*light*(1-.49*metal);
            const reflect=env*(f0+(.62-f0)*fres)*(.53+.26*metal);
            color[k]=Math.min(255,255*(diffuse+reflect+spec*(f0+.17)*.93+base*mat[6])**.476);
          }
          color.push(a);
          const screen=f.points.map(point=>{
            const p=world(point);
            return [px(p),py(p),dot(p,cam.eye)];
          });
          if(a>=.995){
            triangle(screen[0],screen[1],screen[2],color);
            if(screen.length===4)triangle(screen[0],screen[2],screen[3],color);
          } else {
            translucent.push({z:dot(world(f.centre),cam.eye),screen,color});
          }
        }
      }
      translucent.sort((a,b)=>a.z-b.z);
      for(const {screen,color} of translucent){
        triangle(screen[0],screen[1],screen[2],color);
        if(screen.length===4)triangle(screen[0],screen[2],screen[3],color);
      }
      ctx.putImageData(image,0,0);
    }
  }

  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine=window.matchMedia('(hover: hover) and (pointer: fine)');
  let sharedParts;
  const sightCursor="url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='30' viewBox='0 0 30 30'%3E%3Cg fill='none' stroke='%230b2a46' stroke-width='2.7'%3E%3Ccircle cx='15' cy='15' r='6'/%3E%3Cpath d='M15 3v5m0 14v5M3 15h5m14 0h5'/%3E%3C/g%3E%3Cg fill='none' stroke='%23bde9ff' stroke-width='1.5'%3E%3Ccircle cx='15' cy='15' r='6'/%3E%3Cpath d='M15 3v5m0 14v5M3 15h5m14 0h5'/%3E%3C/g%3E%3C/svg%3E\") 15 15, crosshair";

  class LineCanvas {
    constructor(canvas,hero) {
      this.canvas=canvas;
      this.hero=hero;
      this.visible=false;
      this.progress=this.targetX=this.targetY=this.x=this.y=0;
      this.frame=0;
      this.resizeObserver=new ResizeObserver(()=>this.invalidate());
      this.observe();
    }
    observe(){
      const canvas=this.canvas;
      this.resizeObserver.observe(canvas);
      this.observer=new IntersectionObserver(entries=>{
        this.visible=entries.some(e=>e.isIntersecting);
        if(this.visible) this.invalidate();
        else if(this.frame) {cancelAnimationFrame(this.frame);this.frame=0;}
      });
      this.observer.observe(canvas);
      if(this.hero) {
        if(!canvas.hasAttribute('tabindex') && !canvas.closest('[aria-hidden="true"]')) canvas.tabIndex=0;
        if(!canvas.hasAttribute('aria-label') && !canvas.hasAttribute('aria-labelledby'))
          canvas.setAttribute('aria-label','Модель термоупаковочной линии МТУ «Вектор-600»');
        canvas.style.touchAction='pan-y pinch-zoom';
        canvas.style.cursor=fine.matches?sightCursor:'';
        const pointer=e=>{
          if(motion.matches || (e.pointerType==='touch' && !this.down)) return;
          const rect=canvas.getBoundingClientRect();
          this.targetX=clamp((e.clientX-rect.left)/rect.width*2-1,-1,1);
          this.targetY=clamp(1-(e.clientY-rect.top)/rect.height*2,-1,1);
          this.invalidate();
        };
        const rest=()=>{
          this.down=false;
          this.targetX=this.targetY=0;this.invalidate();
        };
        canvas.addEventListener('pointermove',pointer,{passive:true});
        canvas.addEventListener('pointerdown',e=>{this.down=true;pointer(e);},{passive:true});
        canvas.addEventListener('pointerup',()=>{this.down=false;},{passive:true});
        canvas.addEventListener('pointercancel',rest,{passive:true});
        canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'||this.down)rest();},{passive:true});
        canvas.addEventListener('keydown',e=>{
          if(motion.matches) return;
          if(e.key==='ArrowLeft') this.targetX=clamp(this.targetX-.4,-1,1);
          else if(e.key==='ArrowRight') this.targetX=clamp(this.targetX+.4,-1,1);
          else if(e.key==='ArrowUp') this.targetY=clamp(this.targetY+.4,-1,1);
          else if(e.key==='ArrowDown') this.targetY=clamp(this.targetY-.4,-1,1);
          else if(e.key==='Home'||e.key==='Escape') this.targetX=this.targetY=0;
          else return;
          e.preventDefault();this.invalidate();
        });
        canvas.addEventListener('blur',rest);
        window.addEventListener('scroll',()=>{if(this.visible&&!motion.matches)this.invalidate();},{passive:true});
      }
    }
    getRenderer() {
      sharedParts ||= buildLine();
      try {
        this.renderer=new GLView(this.canvas,sharedParts);
        this.canvas.dataset.lineRenderer='webgl';
        this.canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
        this.canvas.addEventListener('webglcontextrestored',()=>{this.renderer=null;this.lastKey='';this.invalidate();},{once:true});
      } catch {
        if(!this.canvas.getContext('2d',{alpha:true,willReadFrequently:true})) {
          const old=this.canvas;
          this.resizeObserver.unobserve(old);
          this.observer.disconnect();
          this.canvas=old.cloneNode(false);
          old.replaceWith(this.canvas);
          this.observe();
        }
        this.renderer=new VectorView(this.canvas,sharedParts);
        this.canvas.dataset.lineRenderer='vector';
      }
    }
    setProgress(value){
      if(!Number.isFinite(value)) return;
      const p=clamp(value);
      if(Math.abs(this.progress-p)<.0001) return;
      this.progress=p;
      this.invalidate();
    }
    invalidate(){
      if(this.visible && !this.frame && !document.hidden)
        this.frame=requestAnimationFrame(time=>this.paint(time));
    }
    paint(time) {
      this.frame=0;
      if(!this.visible || document.hidden) return;
      const rect=this.canvas.getBoundingClientRect();
      if(rect.width<=1||rect.height<=1) return;
      if(!this.renderer) this.getRenderer();
      const software=this.renderer instanceof VectorView;
      const dpr=software?clamp(window.devicePixelRatio||1,1.35,1.65):Math.min(window.devicePixelRatio||1,2.25);
      const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
      const resized=this.canvas.width!==w||this.canvas.height!==h;
      if(resized){this.canvas.width=w;this.canvas.height=h;}
      const reduced=motion.matches;
      if(reduced){this.targetX=this.targetY=this.x=this.y=0;}
      const elapsed=Math.min(120,Math.max(1,time-(this.lastTime||time-24)));
      if(!resized && elapsed<(software?42:15) && this.lastTime) {this.invalidate();return;}
      this.lastTime=time;
      const ease=1-Math.exp(-elapsed/54);
      this.x=mix(this.x,this.targetX,ease);this.y=mix(this.y,this.targetY,ease);
      if(Math.abs(this.x-this.targetX)<.002) this.x=this.targetX;
      if(Math.abs(this.y-this.targetY)<.002) this.y=this.targetY;
      let p=this.progress;
      if(this.hero){
        const start=Math.max(0,rect.top+window.scrollY-window.innerHeight*.64);
        p=reduced?0:clamp((window.scrollY-start)/Math.max(320,window.innerHeight*.75));
      } else if(reduced) {
        p=p<.25?.03:p<.49?.419:p<.81?.675:1;
      }
      const key=[w,h,this.x.toFixed(4),this.y.toFixed(4),p.toFixed(4)].join('/');
      if(resized || this.lastKey!==key) {
        this.renderer.draw(composeScene(w,h,this.hero,this.x,this.y,p));
        this.lastKey=key;
      }
      if(!reduced && (this.x!==this.targetX||this.y!==this.targetY)) this.invalidate();
    }
  }

  function initialize(){
    const heroes=[...document.querySelectorAll('canvas[data-line-hero]')].map(c=>new LineCanvas(c,true));
    const processes=[...document.querySelectorAll('canvas[data-line-process]')].map(c=>new LineCanvas(c,false));
    for(const item of processes) item.setProgress(Number(item.canvas.dataset.progress)||0);
    window.UpakLine={setProgress(progress){for(const item of processes)item.setProgress(Number(progress));}};
    const refresh=()=>{for(const view of [...heroes,...processes]) {view.lastKey='';view.invalidate();}};
    motion.addEventListener('change',refresh);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',refresh);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',initialize,{once:true});
  else initialize();
})();
