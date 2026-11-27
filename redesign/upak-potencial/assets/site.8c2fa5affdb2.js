(() => {
  'use strict';
  const q = (selector, context = document) => context.querySelector(selector);
  const root = document.body.dataset.root || './';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const arrow = '<svg class="icon arrow" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12h15m-6-6 6 6-6 6"/></svg>';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const key = source => String(source || '').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim();
  window.Upak = {arrow, escapeHtml, key, root};
  const trigger = q('.menu-trigger');
  const menu = q('#mobile-nav');
  function closeMenu(focus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-label','Открыть меню');
    if (focus) trigger.focus();
  }
  trigger.addEventListener('click', () => {
    if (menu.hidden) {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded','true');
      trigger.setAttribute('aria-label','Закрыть меню');
    } else closeMenu();
  });
  menu.addEventListener('click', e => { if(e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', e => { if(e.key==='Escape' && !menu.hidden) closeMenu(true); });
  document.addEventListener('pointerdown', e => { if(!menu.hidden && !e.target.closest('.site-header')) closeMenu(); });
  document.addEventListener('focusin', e => { if(!menu.hidden && !e.target.closest('.site-header')) closeMenu(); });
  window.matchMedia('(max-width:1020px)').addEventListener('change', e => { if(!e.matches) closeMenu(); });

  const contacts = q('.head-contacts');
  contacts.addEventListener('pointermove', e => {
    if (reduced.matches || !fine.matches) return;
    const b = contacts.getBoundingClientRect();
    contacts.style.setProperty('--mx',((e.clientX-b.left)/b.width-.5)*6+'px');
    contacts.style.setProperty('--my',((e.clientY-b.top)/b.height-.5)*4+'px');
  });
  contacts.addEventListener('pointerleave', () => {
    contacts.style.removeProperty('--mx');
    contacts.style.removeProperty('--my');
  });
  let lit = null;
  document.addEventListener('pointermove', e => {
    if (reduced.matches || !fine.matches) return;
    const card = e.target.closest('.machine-card,.sample-card,.service-grid>div,.workbench,.detail-hero-photo,.contact-info');
    if (card !== lit && lit) {
      lit.style.removeProperty('--pos');
      lit.style.removeProperty('--shine');
      lit.style.removeProperty('--rise');
    }
    lit = card;
    if (!card) return;
    const b = card.getBoundingClientRect();
    const x = Math.max(0,Math.min(1,(e.clientX-b.left)/b.width));
    card.style.setProperty('--pos',(x*100).toFixed(1)+'%');
    card.style.setProperty('--shine',(x*.7+.3).toFixed(2));
    card.style.setProperty('--rise',((x-.5)*8).toFixed(2)+'px');
  },{passive:true});

  document.addEventListener('click', e => {
    const close = e.target.closest('[data-close]');
    if (close) close.closest('dialog')?.close();
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('keydown', e => {
      if(e.key==='Escape' && dialog.open) { e.preventDefault(); e.stopPropagation(); dialog.close(); }
    });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if(e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
    });
  });
  const photo = q('#photo-dialog');
  if (photo) {
    const large = q('#photo-large'), label = q('#photo-label');
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-photo]');
      if (!b) return;
      large.alt = q('img',b)?.alt || 'Фотография';
      label.textContent = large.alt;
      large.src = b.dataset.photo;
      photo.showModal();
      q('[data-close]',photo).focus();
    });
    photo.addEventListener('close', () => { large.removeAttribute('src'); });
  }
  const tabs = document.querySelectorAll('[data-feature]');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(tab => {
      const active = tab===t;
      tab.setAttribute('aria-pressed', String(active));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    });
  }));

  const scene = q('.process-run');
  if (scene) {
    const canvas = q('[data-line-process]',scene), steps = [...scene.querySelectorAll('.process-steps li')];
    let queued = false;
    const clamp = v => Math.max(0,Math.min(1,v));
    function drawProgress() {
      queued = false;
      const box = scene.getBoundingClientRect();
      if (box.top > innerHeight || box.bottom < 0) return;
      const headerHeight = q('.site-header').getBoundingClientRect().height;
      const stickyHeight = q('.process-sticky',scene).getBoundingClientRect().height;
      const start = Math.min(innerHeight*.78, innerHeight-70);
      const stop = Math.max(1, box.height-stickyHeight-headerHeight+start);
      const progress = reduced.matches ? 1 : clamp((start-box.top)/stop);
      canvas.dataset.progress = progress.toFixed(4);
      window.UpakLine?.setProgress(progress);
      steps.forEach((step,i) => {
        step.style.setProperty('--fill',clamp(progress*4-i).toFixed(3));
        step.classList.toggle('is-current', Math.min(3,Math.floor(progress*4)) === i);
      });
    }
    function schedule(){ if(!queued){queued=true;requestAnimationFrame(drawProgress);} }
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    reduced.addEventListener('change',schedule);
    window.addEventListener('load',schedule,{once:true});
    schedule();
  }

  const form = q('#enquiry');
  if (form) {
    const task = form.elements.task, who = form.elements.name, reply = form.elements.reply;
    const success = q('#enquiry-success');
    const feedback = new Map([[task,q('#task-error')],[who,q('#name-error')],[reply,q('#reply-error')]]);
    function validate(field) {
      const value = field.value.trim();
      if (field===task && !value) return 'Опишите продукцию или укажите модель.';
      if (field===who && !value) return 'Укажите ваше имя.';
      if (field===reply) {
        if (!value) return 'Укажите телефон или электронную почту.';
        const phone = /^[+\d\s().\-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g,''));
        if (!phone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Проверьте телефон или адрес почты.';
      }
      return '';
    }
    function mark(field) {
      const message = validate(field);
      field.setAttribute('aria-invalid',String(Boolean(message)));
      feedback.get(field).textContent = message;
      return !message;
    }
    feedback.forEach((_node,field) => field.addEventListener('input',() => {
      if(field.getAttribute('aria-invalid')==='true') mark(field);
    }));
    function openForm() { form.hidden=false; success.hidden=true; }
    window.Upak.fillTask = text => {
      openForm();
      const current=task.value.trim();
      if(!current || current===task.dataset.fromPicker) task.value=text;
      else if(!current.includes(text)) task.value=current+'\n'+text;
      task.dataset.fromPicker=task.value;
      if(task.getAttribute('aria-invalid')==='true') mark(task);
    };
    const incoming = new URLSearchParams(location.search).get('interest');
    if (incoming) window.Upak.fillTask(incoming.slice(0,500));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const bad = [...feedback.keys()].filter(field=>!mark(field));
      if (bad.length) {bad[0].focus();return;}
      form.hidden=true;success.hidden=false;success.focus({preventScroll:true});
      if(success.getBoundingClientRect().top < q('.site-header').offsetHeight || success.getBoundingClientRect().bottom > innerHeight) success.scrollIntoView({block:'center'});
    });
    form.querySelector('button[type=submit]').disabled=false;
    q('[data-new-enquiry]').addEventListener('click',() => {
      form.reset();delete task.dataset.fromPicker;
      feedback.forEach((node,field)=>{node.textContent='';field.removeAttribute('aria-invalid');});
      openForm();task.focus();
    });
  }
})();
