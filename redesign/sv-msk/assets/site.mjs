const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover: hover) and (pointer: fine)');
const root=document.body.dataset.root;
const params=new URLSearchParams(location.search);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const currency=new Intl.NumberFormat('ru-RU');
const ops={cut:'Резка',fold:'Фальцовка',bind:'Переплёт каналом',glue:'Термопереплёт',crease:'Биговка',lam:'Ламинирование'};
const arrow='<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-7-7 7 7-7 7"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let catalogPromise;
function catalogData(){if(!catalogPromise)catalogPromise=fetch(root+'assets/models.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).catch(err=>{catalogPromise=null;throw err;});return catalogPromise;}
const toggle=$('#menu-toggle'),nav=$('#small-nav');
function menu(open,focus=false){nav.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');if(focus)toggle.focus();}
toggle?.addEventListener('click',()=>menu(nav.hidden));
nav?.addEventListener('click',e=>{if(e.target.closest('a'))menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nav.hidden)menu(false,true);});
document.addEventListener('click',e=>{if(!nav.hidden&&!e.target.closest('.mast'))menu(false);});
matchMedia('(min-width: 991px)').addEventListener('change',e=>{if(e.matches)menu(false);});

function trackTargets(){
  const targets=$$('[data-tilt],.contact-target,.service-strip a,.contact-panel,.form-panel');
  for(const el of targets){let frame=0,px=0,py=0;
    function set(){frame=0;el.style.setProperty('--px',px.toFixed(3));el.style.setProperty('--py',py.toFixed(3));el.style.setProperty('--spot',((px+1)*50).toFixed(1)+'%');}
    el.addEventListener('pointermove',e=>{if(!fine.matches||reduced.matches)return;const r=el.getBoundingClientRect();px=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);py=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);if(!frame)frame=requestAnimationFrame(set);},{passive:true});
    el.addEventListener('pointerleave',()=>{px=py=0;if(!frame)frame=requestAnimationFrame(set);});
  }
}
trackTargets();

async function enableHero(){
  const stage=$('#machine-stage');if(!stage)return;
  const {model,paint}=await import('./equipment.mjs');
  const machine=model('cut'),canvas=$('#machine-canvas'),poster=$('#machine-poster'),hero=$('.hero');
  if(!canvas.getContext('2d'))return;
  let visible=true,frame=0,x=0,y=0,dx=0,dy=0,scroll=0,targetScroll=0;
  function schedule(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);}
  function draw(){frame=0;if(!visible||document.hidden)return;
    const ratio=Math.min(1.7,devicePixelRatio||1),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
    if(w<1||h<1)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    if(reduced.matches){x=y=scroll=0;}else{x+=(dx-x)*.22;y+=(dy-y)*.22;scroll+=(targetScroll-scroll)*.22;}
    paint(canvas,machine,{x,y,scroll});canvas.style.opacity='1';poster.style.opacity='0';
    stage.style.setProperty('--turn',x.toFixed(3));
    if(!reduced.matches&&Math.abs(dx-x)+Math.abs(dy-y)+Math.abs(scroll-targetScroll)>.002)schedule();
  }
  function progress(){const r=hero.getBoundingClientRect();targetScroll=clamp(-r.top/Math.max(320,r.height*.77),0,1);schedule();}
  stage.addEventListener('pointermove',e=>{if(reduced.matches||e.pointerType==='touch')return;const r=stage.getBoundingClientRect();dx=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);dy=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);schedule();},{passive:true});
  stage.addEventListener('pointerleave',()=>{dx=dy=0;schedule();});
  new ResizeObserver(progress).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)progress();},{rootMargin:'60px'}).observe(stage);
  window.addEventListener('scroll',()=>{if(visible)progress();},{passive:true});
  reduced.addEventListener('change',()=>{dx=dy=0;progress();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)progress();});progress();
}
enableHero();

async function enableBook(){
  const el=$('.book-sequence');if(!el)return;
  const {bookSvg}=await import('./book.mjs'),art=$('#book-art'),labels=['Листы','Блок','Клей','Обложка'],steps=$$('.process-steps li',el),caption=$('#book-caption'),bar=$('.progress-rule i',el);
  let visible=true,frame=0,last=-2;
  function update(){frame=0;if(!visible||document.hidden)return;
    const r=el.getBoundingClientRect(),vh=innerHeight;
    const start=vh*.91,travel=Math.max(vh*.85,r.height+start-Math.min(vh*.58,470));
    const p=reduced.matches?1:clamp((start-r.top)/travel,0,1);
    if(Math.abs(last-p)<.001)return;last=p;art.innerHTML=bookSvg(p);
    const step=Math.min(3,Math.floor(p*4));steps.forEach((s,i)=>s.classList.toggle('on',i===step));caption.textContent='0'+(step+1)+' / '+labels[step];bar.style.transform='scaleX('+p+')';
  }
  function queue(){if(!frame&&visible)frame=requestAnimationFrame(update);}
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)queue();},{rootMargin:'90px'}).observe(el);
  window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);reduced.addEventListener('change',()=>{last=-2;queue();});queue();
}
enableBook();

function enableZoom(){
  const triggers=$$('[data-zoom]');if(!triggers.length)return;
  const dialog=document.createElement('dialog');dialog.className='viewer';dialog.setAttribute('aria-labelledby','zoom-title');
  dialog.innerHTML='<div class="viewer-bar"><div><strong id="zoom-title"></strong><span id="zoom-credit"></span></div><button type="button" class="icon-close" aria-label="Закрыть фотографию"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14m0-14L5 19"/></svg></button></div><div class="viewer-frame"><img alt=""></div>';
  document.body.append(dialog);const img=$('img',dialog),close=$('button',dialog);let opener;
  triggers.forEach(btn=>btn.addEventListener('click',()=>{opener=btn;$('#zoom-title',dialog).textContent=btn.dataset.title;$('#zoom-credit',dialog).textContent=btn.dataset.meta;img.alt=btn.dataset.title;img.src=btn.dataset.zoom;dialog.showModal();document.documentElement.classList.add('modal-open');close.focus();}));
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.className==='viewer-frame')dialog.close();});
  dialog.addEventListener('close',()=>{document.documentElement.classList.remove('modal-open');opener?.focus({preventScroll:true});});
}
enableZoom();

function enableCatalog(){
  const grid=$('#catalog-grid');if(!grid)return;
  const cards=$$('[data-model]',grid),radios=$$('input[name="family"]'),search=$('#model-search'),more=$('#more-models'),empty=$('#empty-models'),status=$('.list-status');
  let limit=12;const chosen=radios.find(o=>o.value===params.get('operation'));if(chosen)chosen.checked=true;
  function display(){const current=radios.find(r=>r.checked)?.value||'all',q=search.value.trim().toLowerCase().replaceAll('ё','е');
    const list=cards.filter(card=>(current==='all'||card.dataset.op===current)&&card.dataset.search.replaceAll('ё','е').includes(q));
    const seen=new Set(list.slice(0,limit));cards.forEach(card=>card.hidden=!seen.has(card));empty.hidden=list.length>0;more.hidden=list.length<=limit;status.textContent='Показано '+Math.min(limit,list.length)+' из '+list.length;}
  radios.forEach(r=>r.addEventListener('change',()=>{limit=12;display();}));search.addEventListener('input',()=>{limit=12;display();});
  more.addEventListener('click',()=>{const old=new Set(cards.filter(c=>!c.hidden));limit+=12;display();cards.find(c=>!c.hidden&&!old.has(c))?.querySelector('a')?.focus({preventScroll:true});});
  $('#clear-models').addEventListener('click',()=>{search.value='';radios[0].checked=true;limit=12;display();search.focus();});display();
}
enableCatalog();

function enableRequest(){
  const form=$('#request');if(!form)return;const ok=$('#form-success'),msg=$('.error',form);
  const name=form.elements.customer,contact=form.elements.contact,notes=form.elements.task;
  if(params.get('model'))catalogData().then(items=>{const item=items.find(m=>m.id===params.get('model'));if(item&&!notes.value)notes.value='Запрос на '+item.name+'.';}).catch(()=>{});
  form.addEventListener('input',e=>{if(e.target.matches('input,textarea'))e.target.removeAttribute('aria-invalid');msg.hidden=true;});
  form.addEventListener('submit',e=>{e.preventDefault();const c=contact.value.trim(),digits=c.replace(/\D/g,'');const validPhone=/^\+?[\d()\s.-]+$/.test(c)&&digits.length>=7&&digits.length<=15;
    const invalid=!name.value.trim()?[name,'Введите ваше имя.']:!(/^[^\s@]+@[^\s@.]+(?:\.[^\s@]+)+$/.test(c)||validPhone)?[contact,'Укажите телефон или полный адрес электронной почты.']:null;
    if(invalid){invalid[0].setAttribute('aria-invalid','true');msg.textContent=invalid[1];msg.hidden=false;invalid[0].focus();return;}
    form.reset();msg.hidden=true;form.hidden=true;ok.hidden=false;ok.focus({preventScroll:true});});
  $('#form-reset').addEventListener('click',()=>{ok.hidden=true;form.hidden=false;form.reset();name.focus();});
}
enableRequest();

function enablePicker(){
  const form=$('#picker');if(!form)return;
  const error=$('.error',form),result=$('#result-content'),box=$('#pick-result'),custom=$('.custom-size',form),rule=$('#pick-rule');
  const formats={a4:[210,297],a3:[297,420],sra3:[320,450],a5:[148,210]};
  const rules={cut:'Для резки проверяем длинную сторону листа как линию реза.',fold:'Для фальцовки проверяем обе стороны листа и пределы подачи.',bind:'Для книжной ориентации корешок идёт вдоль длинной стороны листа. Подбираем аппарат для металлического канала.',glue:'Для книжной ориентации сравниваем длинную сторону листа с допустимой длиной корешка.',crease:'Подача короткой стороной. Проверяем рабочую ширину и длину листа.',lam:'Подача короткой стороной. Проверяем ширину ламинирования.'};
  const defaultContent=result.innerHTML;let serial=0,brief='';
  function resetView(){serial++;custom.hidden=form.elements.format.value!=='custom';for(const inp of $$('input',custom)){inp.disabled=custom.hidden;inp.removeAttribute('aria-invalid');}
    rule.textContent=rules[form.elements.op.value];error.hidden=true;result.innerHTML=defaultContent;box.classList.remove('is-ready');}
  form.addEventListener('change',resetView);form.addEventListener('input',e=>{if(e.target.type==='number')resetView();});
  result.addEventListener('click',e=>{const modelChoice=e.target.closest('[data-use]'),again=e.target.closest('[data-again]');
    if(modelChoice){const req=$('#request'),ok=$('#form-success');if(req.hidden){ok.hidden=true;req.hidden=false;}req.elements.task.value=brief+(modelChoice.dataset.use?' Модель: '+modelChoice.dataset.use+'.':'');}
    if(again){form.reset();resetView();form.querySelector('input[name="op"]:checked').focus();}
  });
  function fits(m,op,a,b){const cap=m.cap;if(m.op!==op)return false;if(op==='bind'&&!m.name.includes('OPUS'))return false;
    if(op==='fold'||op==='crease'){if(!cap.max||!cap.max[0]||!cap.max[1])return false;return a<=cap.max[0]&&b<=cap.max[1]&&(!cap.min||(a>=cap.min[0]&&b>=cap.min[1]));}
    return cap.span>0&&(op==='lam'?a:b)<=cap.span;}
  function plural(n){const mod=n%100;return mod>=11&&mod<=14?'моделей':n%10===1?'модель':n%10>=2&&n%10<=4?'модели':'моделей';}
  form.addEventListener('submit',async e=>{e.preventDefault();const token=++serial,op=form.elements.op.value,fmt=form.elements.format.value;let sides=formats[fmt];
    if(fmt==='custom'){const inputs=[form.elements.namedItem('width'),form.elements.namedItem('length')];const bad=inputs.find(i=>!i.value||!i.validity.valid||!Number.isInteger(+i.value));if(bad){bad.setAttribute('aria-invalid','true');error.textContent='Введите две целые стороны листа от 1 до 5 000 мм.';error.hidden=false;bad.focus();return;}sides=inputs.map(i=>+i.value);}
    const [a,b]=[...sides].sort((i,j)=>i-j);
    let data;try{data=await catalogData();}catch{if(token===serial){error.textContent='Каталог не загрузился. Повторите подбор или откройте раздел «Каталог».';error.hidden=false;}return;}
    if(token!==serial)return;
    const matches=data.filter(m=>fits(m,op,a,b)).sort((x,y)=>(x.price||Infinity)-(y.price||Infinity));
    const size=(fmt==='custom'?'':fmt.toUpperCase()+' · ')+a+' × '+b+' мм';brief=ops[op]+'. Формат '+size+'.';
    const make=m=>'<li><div><a class="result-model" href="'+root+'catalog/'+encodeURIComponent(m.id)+'/">'+esc(m.name)+arrow+'</a><small>'+esc(m.summary)+'</small><span>'+(m.price?currency.format(m.price)+' ₽ / '+esc(m.unit):'Цена по запросу')+'</span></div><a href="#contacts" class="pick-use" data-use="'+esc(m.name)+'" aria-label="В заявку — '+esc(m.name)+'">В заявку '+arrow+'</a></li>';
    result.innerHTML='<span class="size-summary">'+esc(ops[op])+' / '+esc(size)+'</span><h3 tabindex="-1">'+(matches.length?matches.length+' '+plural(matches.length)+' по размеру':'Нужна консультация')+'</h3>'+
      (matches.length?'<p>'+esc(rules[op])+' Наличие и комплектацию уточнит менеджер.</p><ul class="result-models">'+matches.slice(0,3).map(make).join('')+'</ul>'+
        (matches.length>3?'<details class="other-matches"><summary>Ещё '+(matches.length-3)+' '+plural(matches.length-3)+'</summary><ul class="result-models">'+matches.slice(3).map(make).join('')+'</ul></details>':''):
        '<p>В подборке нет машины с подтверждёнными параметрами для этого формата. Передайте размеры менеджеру для индивидуального подбора.</p><a class="button primary" href="#contacts" data-use="">Уточнить подбор '+arrow+'</a>')+
      '<button type="button" class="reset-link" data-again>Начать заново</button>';
    box.classList.add('is-ready');const h=$('h3',result);h.focus({preventScroll:true});if(innerWidth<851)box.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  });
  resetView();
}
enablePicker();
