(() => {
  'use strict';
  const one = (selector,scope=document) => scope.querySelector(selector);
  const many = (selector,scope=document) => Array.from(scope.querySelectorAll(selector));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const arrow = '<svg class="icon arrow" aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13m-6-6 6 6-6 6"/></svg>';
  const down = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65"><path d="m6 9 6 6 6-6"/></svg>';
  function initMenu() {
    const trigger=one('.menu-trigger'), menu=one('#site-menu');
    if(!trigger || !menu) return;
    function set(open,returnFocus=false) {
      menu.hidden=!open;
      trigger.setAttribute('aria-expanded', String(open));
      trigger.setAttribute('aria-label',open ? 'Закрыть меню' : 'Разделы сайта');
      if(returnFocus) trigger.focus({preventScroll:true});
    }
    trigger.addEventListener('click',()=>set(menu.hidden));
    menu.addEventListener('click',event=>{if(event.target.closest('a')) set(false);});
    document.addEventListener('pointerdown',event=>{if(!menu.hidden&&!menu.contains(event.target)&&!trigger.contains(event.target)) set(false);});
    document.addEventListener('focusin',event=>{if(!menu.hidden&&!menu.contains(event.target)&&!trigger.contains(event.target)) set(false);});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){event.preventDefault();set(false,true);}});
  }
  function initPointer() {
    const contact=one('.header-contact'); let target=null, point=null, frame=0;
    function clear() {
      if(target) ['--px','--py','--mag-x','--mag-y','--turn-x','--turn-y'].forEach(key=>target.style.removeProperty(key));
      target=null;
    }
    function draw() {
      frame=0;
      if(!target||!point||!fine.matches||reduced.matches){clear();return;}
      const rect=target.getBoundingClientRect();
      if(!rect.width||!rect.height) return;
      const x=Math.max(0,Math.min(1,(point.x-rect.left)/rect.width));
      const y=Math.max(0,Math.min(1,(point.y-rect.top)/rect.height));
      if(target===contact){
        target.style.setProperty('--mag-x',((x-.5)*6)+'px');
        target.style.setProperty('--mag-y',((y-.5)*5)+'px');
      }else{
        target.style.setProperty('--px',(x*100)+'%');
        target.style.setProperty('--py',(y*100)+'%');
        target.style.setProperty('--turn-y',((x-.5)*2.7)+'deg');
        target.style.setProperty('--turn-x',((.5-y)*2.3)+'deg');
      }
    }
    document.addEventListener('pointermove',event=>{
      if(!fine.matches||reduced.matches) return;
      const el=event.target.closest('.header-contact,[data-react]');
      if(el!==target){clear();target=el;}
      if(!el)return;
      point={x:event.clientX,y:event.clientY};
      if(!frame)frame=requestAnimationFrame(draw);
    },{passive:true});
    document.addEventListener('pointerout',event=>{if(!event.relatedTarget)clear();},{passive:true});
    reduced.addEventListener('change',clear);
  }
  function initPhotos() {
    const dialog=one('.lightbox');
    if(!dialog || !dialog.showModal)return;
    const frame=one('.lb-img',dialog),caption=one('figcaption',dialog),counter=one('.lb-count',dialog);
    const prev=one('[data-lb-prev]',dialog),next=one('[data-lb-next]',dialog);
    let group=[],pos=0,source=null;
    function display(index) {
      pos=(index+group.length)%group.length;
      const item=group[pos],desc=item.dataset.caption||'Фотография верфи';
      frame.src=item.href; frame.alt=desc; caption.textContent=desc;
      counter.textContent=group.length>1 ? String(pos+1)+' / '+group.length : '';
      prev.hidden=next.hidden=group.length<=1;
    }
    document.addEventListener('click',event=>{
      const item=event.target.closest('a[data-photo]');
      if(!item||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();source=item;
      const area=item.closest('[data-gallery],.work-pair,.project-archive,.collection-grid')||document;
      group=many('a[data-photo]',area);
      display(group.indexOf(item));dialog.showModal();
      document.documentElement.classList.add('viewing-photo');
      one('.lb-close',dialog).focus({preventScroll:true});
    });
    one('.lb-close',dialog).addEventListener('click',()=>dialog.close());
    prev.addEventListener('click',()=>display(pos-1));next.addEventListener('click',()=>display(pos+1));
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.addEventListener('keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
        event.preventDefault();display(pos+(event.key==='ArrowLeft'?-1:1));
      }
    });
    let firstTouch=null;
    frame.addEventListener('touchstart',event=>{firstTouch=event.touches.length===1?event.touches[0].clientX:null;},{passive:true});
    frame.addEventListener('touchend',event=>{
      if(firstTouch!==null){const distance=event.changedTouches[0].clientX-firstTouch;if(Math.abs(distance)>55)display(pos+(distance>0?-1:1));}
      firstTouch=null;
    },{passive:true});
    dialog.addEventListener('close',()=>{
      document.documentElement.classList.remove('viewing-photo');
      frame.removeAttribute('src');
      if(source)source.focus({preventScroll:true});
    });
  }
  const num=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
  function plan(model,index){
    const len=model.length*9.8, beam=model.beam*9.8, d=beam*.145;
    const left=(194-len)/2, top=(84-beam)/2, cabin=len*.53;
    function hull(y){return '<path d="M2 '+y+' H'+(len-13)+' Q'+(len-4)+' '+y+' '+len+' '+(y+d/2)+' Q'+(len-8)+' '+(y+d)+' '+(len-18)+' '+(y+d)+' H1 Z"/>';}
    return '<svg class="plan-hull plan-'+index+'" viewBox="0 0 194 88" aria-hidden="true"><g transform="translate('+left+' '+top+')" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none">'+hull(0)+hull(beam-d)+'<path fill="currentColor" fill-opacity=".1" d="M7 '+d+' H'+(len-21)+' L'+(len-9)+' '+(beam*.32)+' V'+(beam*.68)+' L'+(len-21)+' '+(beam-d)+' H7 Z"/><rect x="'+(len*.24)+'" y="'+(d+2)+'" width="'+cabin+'" height="'+(beam-d*2-4)+'" rx="3"/><path d="M'+(len*.33)+' '+(d+3)+' v'+(beam-d*2-6)+' M'+(len*.66)+' '+(d+3)+' v'+(beam-d*2-6)+'" opacity=".65"/></g></svg>';
  }
  function initComparison() {
    const shell=one('[data-compare]');if(!shell)return;
    const models=JSON.parse(one('#compare-data',shell).textContent);
    const selected=[0,1], slots=many('[data-choice]',shell);
    let popup=-1;
    const labels=['Первая модель','Вторая модель'];
    const keyFor=i=>'cmp-'+i;
    slots.forEach((slot,i)=>{
      const id=keyFor(i),opts=models.map((m,j)=>'<button type="button" role="option" tabindex="-1" data-index="'+j+'">'+m.name+'</button>').join('');
      slot.innerHTML='<div class="combo"><span class="combo-label" id="'+id+'-label">'+labels[i]+'</span><button type="button" class="combo-trigger" role="combobox" aria-labelledby="'+id+'-label '+id+'-value" aria-expanded="false" aria-haspopup="listbox" aria-controls="'+id+'-list"><span id="'+id+'-value"></span>'+down+'</button><div id="'+id+'-list" class="combo-options" role="listbox" aria-labelledby="'+id+'-label" hidden>'+opts+'</div></div><div class="plan-zone" aria-hidden="true"></div>';
    });
    const trigger=i=>one('.combo-trigger',slots[i]), list=i=>one('.combo-options',slots[i]), options=i=>many('[role="option"]',slots[i]);
    function close(i=popup,focus=false){
      if(i===-1)return;
      list(i).hidden=true;trigger(i).setAttribute('aria-expanded','false');popup=-1;
      if(focus)trigger(i).focus({preventScroll:true});
    }
    function open(i,pos=selected[i]){
      if(popup!==-1)close();
      popup=i;const box=list(i),rect=trigger(i).getBoundingClientRect();
      const room=window.innerHeight-rect.bottom;
      box.classList.toggle('above',room<200&&rect.top>Number(one('.mast')?.offsetHeight||0)+195);
      box.hidden=false;trigger(i).setAttribute('aria-expanded','true');
      options(i)[pos].focus({preventScroll:true});
    }
    function render(){
      slots.forEach((slot,i)=>{
        const m=models[selected[i]];
        one('#'+keyFor(i)+'-value',slot).textContent=m.name;
        options(i).forEach((opt,j)=>opt.setAttribute('aria-selected',String(j===selected[i])));
        one('.plan-zone',slot).innerHTML=plan(m,i);
      });
      const [a,b]=selected.map(n=>models[n]);
      const row=(name,x,y)=>'<tr><th scope="row">'+name+'</th><td>'+x+'</td><td>'+y+'</td></tr>';
      const cols='<thead><tr><th scope="col">Параметр</th><th scope="col">'+a.name+'</th><th scope="col">'+b.name+'</th></tr></thead>';
      const rows=[
        row('Назначение',a.kind,b.kind),row('Длина',num(a.length)+' м',num(b.length)+' м'),row('Ширина',num(a.beam)+' м',num(b.beam)+' м'),
        row('Каюты',a.cabins,b.cabins),row('Спальные места',a.berths,b.berths),row('Вместимость',a.people+' чел.',b.people+' чел.'),
        row('Базовая цена',a.price,b.price),
        row('Карточка','<a class="textlink" href="'+a.url+'" aria-label="Подробнее о '+a.name+'"><span>Подробнее</span>'+arrow+'</a>','<a class="textlink" href="'+b.url+'" aria-label="Подробнее о '+b.name+'"><span>Подробнее</span>'+arrow+'</a>')
      ].join('');
      one('#comparison-table',shell).innerHTML='<table class="compare-facts" aria-label="Сравнение выбранных моделей">'+cols+'<tbody>'+rows+'</tbody></table>';
      const larger=a.length>b.length?a:b,smaller=larger===a?b:a;
      let msg;
      if(a.length===b.length&&a.beam===b.beam){
        msg='В спецификациях верфи габариты этих моделей совпадают. '+a.name+' и '+b.name+' рассчитаны на '+a.beds+' спальных мест каждая. Сравните назначение судов и условия комплектации.';
      }else{
        msg=larger.name+' длиннее на '+num(larger.length-smaller.length)+' м и шире на '+num(larger.beam-smaller.beam)+' м. Спальных мест на борту — '+larger.beds+' против '+smaller.beds+' у '+smaller.name+'.';
      }
      one('.comparison-result',shell).textContent=msg;
    }
    slots.forEach((slot,i)=>{
      trigger(i).addEventListener('click',()=>{if(popup===i)close(i,true);else open(i);});
      trigger(i).addEventListener('keydown',ev=>{
        if(['ArrowDown','ArrowUp','Home','End'].includes(ev.key)){
          ev.preventDefault();open(i,ev.key==='Home'?0:ev.key==='End'?models.length-1:selected[i]);
        }
      });
      list(i).addEventListener('click',ev=>{
        const opt=ev.target.closest('[data-index]');if(!opt)return;
        const next=Number(opt.dataset.index),peer=1-i;
        if(next===selected[peer])selected[peer]=selected[i];
        selected[i]=next;close(i,true);render();
      });
      list(i).addEventListener('keydown',ev=>{
        const n=Number(ev.target.dataset.index);
        const positions={ArrowDown:(n+1)%models.length,ArrowUp:(n-1+models.length)%models.length,Home:0,End:models.length-1};
        if(ev.key in positions){ev.preventDefault();options(i)[positions[ev.key]].focus({preventScroll:true});}
        if(ev.key==='Escape'){ev.preventDefault();close(i,true);}
        if(ev.key==='Tab'){trigger(i).focus({preventScroll:true});close(i);}
      });
    });
    document.addEventListener('pointerdown',event=>{if(popup!==-1&&!slots[popup].contains(event.target))close();});
    document.addEventListener('focusin',event=>{if(popup!==-1&&!slots[popup].contains(event.target))close();});
    one('.reset-compare',shell).addEventListener('click',()=>{close();selected[0]=0;selected[1]=1;render();});
    one('#apply-comparison',shell).addEventListener('click',()=>{
      window.dispatchEvent(new CustomEvent('arthouse-inquiry',{detail:'Сравнение моделей '+models[selected[0]].name+' и '+models[selected[1]].name+'.'}));
    });
    render();
  }
  function initInquiry(){
    const form=one('#inquiry');if(!form)return;
    const name=one('#guest-name'),reply=one('#reply-to'),subject=one('#subject'),success=one('#form-success');
    const submit=one('button[type="submit"]',form);submit.disabled=false;
    function showForm(seed=''){
      success.hidden=true;form.hidden=false;
      if(seed){subject.value=seed.slice(0,1800);}
    }
    const seed=new URLSearchParams(location.search).get('model')||'';
    if(seed) showForm(seed);
    window.addEventListener('arthouse-inquiry',e=>showForm(String(e.detail||'')));
    function check(field){
      const value=field.value.trim(),error=one(field===name?'#name-error':'#reply-error');
      let msg='';
      if(field===name&&value.length<2)msg='Введите имя, минимум две буквы.';
      if(field===reply){
        const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        const phone=/^\+?[\d\s()-]+$/.test(value)&&/^\d{7,15}$/.test(value.replace(/\D/g,''));
        if(!email&&!phone)msg='Укажите телефон с кодом или электронную почту.';
      }
      field.setAttribute('aria-invalid',String(Boolean(msg)));error.textContent=msg;return !msg;
    }
    [name,reply].forEach(field=>field.addEventListener('input',()=>{if(field.getAttribute('aria-invalid')==='true')check(field);}));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const invalid=[name,reply].filter(field=>!check(field));
      if(invalid.length){invalid[0].focus();return;}
      form.reset();form.hidden=true;success.hidden=false;success.focus();
    });
    one('#form-again').addEventListener('click',()=>{form.reset();showForm();name.focus();});
  }
  function initQuiz(){
    const quiz=one('[data-quiz]');if(!quiz)return;
    const result=one('.quiz-result',quiz),proceed=one('[data-quiz-apply]',quiz);
    function refresh(){
      const groups=many('fieldset',quiz);
      const answers=groups.flatMap(group=>{
        const checked=many('input:checked',group).map(field=>field.value);
        return checked.length ? [one('legend',group).textContent+' — '+checked.join(', ')] : [];
      });
      result.textContent=answers.length?answers.join('. ')+'.':'Выберите пожелания к будущему судну.';
      const dest=new URL(quiz.dataset.inquiryPath,document.baseURI);
      if(answers.length)dest.searchParams.set('model',answers.join('. ')+'.');
      proceed.href=dest.href;
    }
    quiz.addEventListener('change',refresh);quiz.addEventListener('reset',()=>requestAnimationFrame(refresh));refresh();
  }
  initMenu();initPointer();initPhotos();initComparison();initInquiry();initQuiz();
})();
