const clamp=v=>Math.max(0,Math.min(1,v));
function portion(p,from,to){const t=clamp((p-from)/(to-from));return t*t*(3-2*t);}
export function bookSvg(progress=.1) {
  const stack=portion(progress,.01,.42),glue=portion(progress,.36,.65),close=portion(progress,.6,.97);
  const yaw=.52+.10*close, pitch=.48-.07*close, parts=[];
  function project(x,y,z){return [315+1.43*(x*Math.cos(yaw)-z*Math.sin(yaw)),256+1.43*((x*Math.sin(yaw)+z*Math.cos(yaw))*Math.sin(pitch)-y*Math.cos(pitch))].map(n=>n.toFixed(2)).join(',');}
  function shape(pts,c,stroke='',w=.65){parts.push('<polygon points="'+pts.map(p=>project(...p)).join(' ')+'" fill="'+c+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round"':'')+'/>');}
  function flat(x,y,z,w,d,c){shape([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],c);}
  const W=126,D=154,L=-57,B=-70;
  function cover(face){
    const t=Math.PI*(1-close),cy=14,sz=8*(1-glue);
    const S=(u,v,n=0)=>[L+u*Math.cos(t)-n*Math.sin(t)-sz,cy+u*Math.sin(t)+n*Math.cos(t),B+v];
    const rect=(x,z,w,d,c)=>shape([S(x,z,.2),S(x+w,z,.2),S(x+w,z+d,.2),S(x,z+d,.2)],c);
    shape([S(-2,-2),S(W+2,-2),S(W+2,D+2),S(-2,D+2)],face?'#5bbacf':'#398ca7','#9bcfd2');
    if(face){rect(10,10,5,132,'#1c566b');rect(20,16,86,5,'#164257');rect(20,27,55,2.5,'#266278');
      for(let i=0;i<9;i++)rect(23+i*8,36,3.2,18+i*5,'#e4f6e7');
      rect(22,123,72,2,'#205467');rect(22,129,55,2,'#205467');
      ['#1a5d74','#e37287','#f3ce64','#23343c'].forEach((c,i)=>rect(22+i*11,139,9,4,c));}
  }
  flat(L-3,0,B-2,W+5,D+4,'#4b9ebb');
  if(close<.5)cover(false);
  for(let i=0;i<7;i++){
    const dx=(1-stack)*(i-2.7)*8.0, dz=(1-stack)*(i-2.8)*5.6;
    const x=L+dx,z=B+dz,y=1+i*1.8+(1-stack)*i*7.4;
    shape([[x,y,z+D],[x+W,y,z+D],[x+W,y+1.5,z+D],[x,y+1.5,z+D]],'#cecdbb','#a0a193',.35);
    shape([[x+W,y,z],[x+W,y,z+D],[x+W,y+1.5,z+D],[x+W,y+1.5,z]],'#e1dec7','#a1a693',.35);
    flat(x,y+1.5,z,W,D,i%2?'#fbf7df':'#f4efdc');
    if(i===6 || stack<.9) {
      flat(x+13,y+1.6,z+14,W-28,4,'#31474b');
      for(let c=0;c<2;c++)for(let row=0;row<7;row++)flat(x+13+c*49,y+1.7,z+35+row*7,row===6?30:44,1.6,'#839593');
      flat(x+14,y+1.75,z+101,42,34,'#99c4b7');flat(x+62,y+1.75,z+101,44,34,'#d3c07e');
    }
  }
  if(glue>.01) shape([[L-1,0,B],[L-1,14*glue,B],[L-1,14*glue,B+D],[L-1,0,B+D]],'#d6aa52');
  if(close>=.5)cover(true);else if(close>.03)cover(false);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 385">'+parts.join('')+'</svg>';
}
