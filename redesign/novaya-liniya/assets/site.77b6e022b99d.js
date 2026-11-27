(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = value => Math.max(0,Math.min(1,value));
  const header = $('.mast'), trigger = $('.menu-trigger'), menu = $('#mobile-nav');
  function menuState(open, focusTrigger = false) {
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    trigger.setAttribute('aria-label',open ? 'Закрыть меню' : 'Открыть меню');
    trigger.classList.toggle('is-open',open);
    if(focusTrigger) trigger.focus({preventScroll:true});
  }
  trigger.addEventListener('click',()=>menuState(menu.hidden));
  menu.addEventListener('click',event=>{if(event.target.closest('a')) menuState(false);});
  document.addEventListener('pointerdown',event=>{if(!menu.hidden && !header.contains(event.target)) menuState(false);});
  header.addEventListener('focusout',event=>{if(!menu.hidden && event.relatedTarget && !header.contains(event.relatedTarget))menuState(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape' && !menu.hidden) {event.preventDefault();menuState(false,true);}});
  matchMedia('(min-width:996px)').addEventListener('change',event=>{if(event.matches)menuState(false);});
  const magnetic=$('.contact-top');
  magnetic.addEventListener('pointermove',e=>{
    if(reduced.matches||!fine.matches)return;
    const r=magnetic.getBoundingClientRect();
    magnetic.style.setProperty('--mag-x',((e.clientX-r.left)/r.width-.5)*6+'px');
    magnetic.style.setProperty('--mag-y',((e.clientY-r.top)/r.height-.5)*4+'px');
  });
  magnetic.addEventListener('pointerleave',()=>{magnetic.style.removeProperty('--mag-x');magnetic.style.removeProperty('--mag-y');});
  let reactive=null,hoverFrame=0,position=0;
  function clearReactive(){if(reactive){reactive.style.removeProperty('--track');reactive=null;}}
  document.addEventListener('pointermove',event=>{
    if(reduced.matches||!fine.matches)return;
    const next=event.target.closest('.response');
    if(next!==reactive){clearReactive();reactive=next;}
    if(!next)return;
    position=event.clientX;
    if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
      hoverFrame=0;if(!reactive)return;
      const r=reactive.getBoundingClientRect();
      reactive.style.setProperty('--track',(12+clamp((position-r.left)/r.width)*88)+'%');
    });
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',clearReactive);
  const modelStage=$('.model-stage');
  if(modelStage){
    const control=$('.model-control',modelStage);
    control.addEventListener('click',()=>{
      const open=modelStage.classList.toggle('expanded');
      control.setAttribute('aria-pressed',String(open));
      $('span',control).textContent=open?'Собрать':'Разобрать';
      modelStage.dispatchEvent(new Event('modelchange'));
    });
  }
  const scene=$('.line-scene');
  if(scene){
    let pending=0, visible=false;
    const units=$$('.line-steps li',scene);
    function paint(){
      pending=0;
      const box=scene.getBoundingClientRect(),vh=window.innerHeight;
      const mast=header.offsetHeight,endsAt=Math.min(box.height*.52,vh*.52);
      const p=reduced.matches?1:clamp((vh*.96-box.top)/(vh*.96+box.height-endsAt-mast));
      const fade=(lo,hi)=>clamp((p-lo)/(hi-lo));
      const ease=amount=>amount*amount*(3-2*amount);
      const prep=ease(fade(0,.38)),vat=ease(fade(.10,.57)),lid=ease(fade(.22,.65)),end=ease(fade(.38,.81)),cap=ease(fade(.49,.86)),tray=ease(fade(.69,1));
      const values={'prep-x':-72*(1-prep),'prep-y':18*(1-prep),'vat-y':23*(1-vat),'lid-x':-16*(1-lid),'lid-y':-48*(1-lid),'pack-x':63*(1-end),'pack-y':16*(1-end),'head-x':69*(1-cap),'head-y':-45*(1-cap),'tray-x':-37*(1-tray)};
      for(const [k,v] of Object.entries(values))scene.style.setProperty('--'+k,v.toFixed(2)+'px');
      scene.style.setProperty('--tray-alpha',(0.10+tray*.90).toFixed(3));
      scene.style.setProperty('--line-alpha',(.22+.78*fade(.38,.89)).toFixed(3));
      units.forEach((item,i)=>item.style.setProperty('--done',(clamp(p*3-i)*100).toFixed(1)+'%'));
    }
    function schedule(){if(!pending)pending=requestAnimationFrame(paint);}
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();},{rootMargin:'150px'}).observe(scene);
    window.addEventListener('scroll',()=>{if(visible)schedule();},{passive:true});
    window.addEventListener('resize',schedule,{passive:true});reduced.addEventListener('change',schedule);paint();
  }
  const stock=$('#stock-list');
  if(stock){
    const rows=$$('.stock-row',stock), input=$('#stock-search'), buttons=$$('[data-category]'), details=$('.filter-details');
    const count=$('#stock-count'), clear=$('.reset-filter'), more=$('.more-stock'), empty=$('.empty-result');
    const size=16;
    let category='', visible=size;
    function restore(){
      const q=new URLSearchParams(location.search);
      category=buttons.some(b=>b.dataset.category===q.get('category'))?q.get('category'):'';
      input.value=q.get('q')||'';visible=size;
      apply(false);
    }
    const normalize=text=>String(text).toLocaleLowerCase('ru').replaceAll('ё','е').trim();
    function apply(write){
      const query=normalize(input.value), words=query.split(/\s+/).filter(Boolean);
      const matches=rows.filter(row=>(!category||row.dataset.cat===category) && words.every(word=>normalize(row.dataset.terms).includes(word)));
      const shown=new Set(matches.slice(0,visible));rows.forEach(row=>row.hidden=!shown.has(row));
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
      const chosen=buttons.find(b=>b.dataset.category===category);
      $('summary',details).firstChild.textContent=category?chosen.textContent:'Категории оборудования';
      count.textContent=matches.length?'Показано '+shown.size+' из '+matches.length:'Найдено 0 позиций';
      more.hidden=matches.length<=visible;empty.hidden=matches.length>0;clear.hidden=!query&&!category;
      if(write){
        const url=new URL(location.href);
        if(category)url.searchParams.set('category',category);else url.searchParams.delete('category');
        if(input.value.trim())url.searchParams.set('q',input.value.trim());else url.searchParams.delete('q');
        history.replaceState(null,'',url);
      }
    }
    input.addEventListener('input',()=>{visible=size;apply(true);});
    buttons.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.category;visible=size;details.open=false;apply(true);$('summary',details).focus({preventScroll:true});}));
    details.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){details.open=false;$('summary',details).focus();}});
    clear.addEventListener('click',()=>{input.value='';category='';visible=size;apply(true);input.focus({preventScroll:true});});
    more.addEventListener('click',()=>{
      const before=new Set(rows.filter(r=>!r.hidden));
      visible+=size;apply(false);
      const next=rows.find(r=>!r.hidden&&!before.has(r));const anchor=next&&$('.stock-desc a',next);
      if(anchor)anchor.focus({preventScroll:true});
    });
    window.addEventListener('popstate',restore);restore();
  }
  const json=$('#picker-data');
  if(json){
    const data=JSON.parse(json.textContent), form=$('#request-form'), task=$('#request');
    const pBtns=$$('[data-process]'), taskWrap=$('.task-options');
    const price=$('#pick-price'), title=$('#pick-title'), description=$('#pick-desc'), picture=$('#pick-photo'), pic=$('img',picture);
    const apply=$('.pick-apply'), detail=$('.pick-detail');
    let process=0, taskIndex=0;
    const contact=$('#contact'), panelTitle=$('#request-heading'), success=$('.form-success');
    form.hidden=false;
    function showForm(){panelTitle.hidden=false;form.hidden=false;success.hidden=true;}
    function prefill(code){
      const e=data.entries[code];if(!e)return;
      showForm();task.value='Интересует '+e.name+'. ';
    }
    function setPicker(recreate){
      const choices=data.processes[process][1];const [label,code,desc]=choices[taskIndex], e=data.entries[code];
      pBtns.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===process)));
      if(recreate){
        taskWrap.replaceChildren(...choices.map(([n],i)=>{
          const b=document.createElement('button');b.type='button';b.dataset.task=i;b.textContent=n;return b;
        }));
      }
      $$('[data-task]',taskWrap).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===taskIndex)));
      title.textContent=e.name;price.textContent=e.price;description.textContent=desc;
      picture.href=e.url;pic.src=e.pic;pic.alt=e.name;pic.width=e.w;pic.height=e.h;
      detail.href=e.url;apply.href='index.html?item='+code+'#contact';apply.dataset.code=code;
    }
    pBtns.forEach((b,i)=>b.addEventListener('click',()=>{process=i;taskIndex=0;setPicker(true);}));
    taskWrap.addEventListener('click',event=>{const b=event.target.closest('[data-task]');if(!b)return;taskIndex=Number(b.dataset.task);setPicker(false);});
    $('.reset-pick').addEventListener('click',()=>{process=0;taskIndex=0;setPicker(true);pBtns[0].focus({preventScroll:true});});
    apply.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();prefill(apply.dataset.code);
      const url=new URL(location.href);url.searchParams.set('item',apply.dataset.code);url.hash='contact';
      history.pushState(null,'',url);contact.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
      $('#visitor').focus({preventScroll:true});
    });
    const fromUrl=()=>prefill(new URLSearchParams(location.search).get('item'));fromUrl();window.addEventListener('popstate',fromUrl);
    const visitor=$('#visitor'),reply=$('#reply');
    function error(input,message){
      input.setAttribute('aria-invalid',message?'true':'false');$('#'+input.id+'-error').textContent=message;return !message;
    }
    function valid(input){
      const v=input.value.trim();
      if(input===visitor)return error(visitor,v?'':'Введите имя.');
      const mail=/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(v);
      const phone=/^\+?[\d\s()-]+$/.test(v)&&/^\d{10,15}$/.test(v.replace(/\D/g,''));
      return error(reply,mail||phone?'':'Введите электронную почту или телефон из 10–15 цифр.');
    }
    [visitor,reply].forEach(input=>input.addEventListener('input',()=>{if(input.getAttribute('aria-invalid')==='true')valid(input);}));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const results=[valid(visitor),valid(reply)];
      if(results.includes(false)){[visitor,reply][results.indexOf(false)].focus();return;}
      form.reset();[visitor,reply].forEach(e=>error(e,''));panelTitle.hidden=true;form.hidden=true;success.hidden=false;success.focus();
    });
    $('.repeat-form').addEventListener('click',()=>{showForm();form.reset();visitor.focus();});
    setPicker(false);
  }
  const lightbox=$('.lightbox');
  if(lightbox && typeof lightbox.showModal==='function'){
    const img=$('.lightbox-image img',lightbox), title=$('.lightbox-title',lightbox), nav=$('.lightbox-nav',lightbox);
    let objects=[],selected=0,opener=null;
    function show(){
      const link=objects[selected];if(!link)return;
      img.src=link.href;img.alt=link.dataset.caption;title.textContent=link.dataset.caption;
      nav.hidden=objects.length<2;$('span',nav).textContent=(selected+1)+' / '+objects.length;
    }
    function step(delta){if(objects.length){selected=(selected+delta+objects.length)%objects.length;show();}}
    document.addEventListener('click',event=>{
      const link=event.target.closest('[data-photo]');if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();opener=link;
      objects=$$('[data-photo]').filter(l=>l.dataset.group===link.dataset.group);selected=objects.indexOf(link);
      show();lightbox.showModal();$('.close-light',lightbox).focus();
    });
    $$('[data-step]',nav).forEach(b=>b.addEventListener('click',()=>step(Number(b.dataset.step))));
    $('.close-light',lightbox).addEventListener('click',()=>lightbox.close());
    lightbox.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}});
    lightbox.addEventListener('click',e=>{if(e.target===lightbox){const r=lightbox.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)lightbox.close();}});
    lightbox.addEventListener('close',()=>{img.removeAttribute('src');if(opener)opener.focus({preventScroll:true});});
  }
})();
