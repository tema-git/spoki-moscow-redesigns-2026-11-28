(() => {
  'use strict';
  const base = document.body.dataset.base || './';
  const select = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const money = value => value ? new Intl.NumberFormat('ru-RU').format(value) + ' ₽' : 'Цена по запросу';
  const localProduct = slug => base + 'product/' + encodeURIComponent(slug) + '/';
  const status = select('#app-status');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'vyazma-demo:equipment:v1';
  let order = [];

  function node(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content != null) el.textContent = content;
    return el;
  }
  function arrow() {
    const source = select('.icon-arrow');
    return source.cloneNode(true);
  }
  function makeLink(url, label, cls = 'text-link') {
    const el = node('a', cls, label);
    el.href = url;
    el.append(arrow());
    return el;
  }

  const menuButton = select('.menu-toggle');
  const menu = select('#mobile-nav');
  function closeMenu(focus) {
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Открыть меню');
    if (focus) menuButton.focus();
  }
  menuButton.addEventListener('click', () => {
    if (!menu.hidden) return closeMenu(false);
    menu.hidden = false;
    menuButton.setAttribute('aria-expanded', 'true');
    menuButton.setAttribute('aria-label', 'Закрыть меню');
  });
  menu.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(false); });
  document.addEventListener('click', event => {
    if (!menu.hidden && !event.target.closest('.mast')) closeMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!menu.hidden && !event.target.closest('.mast')) closeMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
  });
  matchMedia('(min-width: 1011px)').addEventListener('change', event => {
    if (event.matches) closeMenu(false);
  });

  const lightbox = select('#photo-view');
  const large = select('img', lightbox);
  const title = select('#photo-caption', lightbox);
  let opener;
  document.addEventListener('click', event => {
    const photo = event.target.closest('.zoom-photo');
    if (!photo) return;
    opener = photo;
    const caption = photo.dataset.caption || '';
    title.textContent = caption;
    large.alt = caption;
    large.src = photo.dataset.full;
    lightbox.showModal();
  });
  select('button', lightbox).addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', event => {
    if (event.target !== lightbox) return;
    const box = lightbox.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) lightbox.close();
  });
  lightbox.addEventListener('close', () => {
    large.removeAttribute('src');
    if (opener?.isConnected) opener.focus({preventScroll:true});
  });

  function safeItem(item) {
    return item && /^[a-z0-9-]+$/.test(item.slug) && typeof item.name === 'string' &&
      item.name.length < 250 && Number.isInteger(item.qty) && item.qty >= 1 && item.qty <= 999 &&
      Number.isFinite(item.price) && item.price >= 0;
  }
  function readOrder() {
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      if (Array.isArray(stored)) order = stored.filter(safeItem);
    } catch { /* The current document still supports a request without storage. */ }
  }
  function saveOrder() {
    try {
      if (order.length) sessionStorage.setItem(storageKey, JSON.stringify(order));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Private modes can restrict session storage. */ }
  }
  function addItem(newItem) {
    const match = order.find(item => item.slug === newItem.slug);
    if (match) match.qty = Math.min(999, match.qty + newItem.qty);
    else order.push(newItem);
    saveOrder();
    renderOrder();
  }
  function renderOrder() {
    const count = order.reduce((acc, item) => acc + item.qty, 0);
    all('[data-bag-count]').forEach(el => {
      el.textContent = String(count);
      el.hidden = count === 0;
      el.closest('a').setAttribute('aria-label', 'Выбранное оборудование, единиц: ' + count);
    });
    const cart = select('[data-cart]');
    if (!cart) return;
    cart.replaceChildren();
    if (!count) return;
    const list = node('div', 'cart-list');
    list.append(node('h3', '', 'Выбранное оборудование'));
    order.forEach(item => {
      const row = node('div', 'cart-line');
      const product = node('a', '', item.name);
      product.href = localProduct(item.slug);
      const remove = node('button', '', 'Убрать');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Убрать ' + item.name);
      remove.addEventListener('click', () => {
        order = order.filter(entry => entry.slug !== item.slug);
        saveOrder(); renderOrder();
        (select('.cart-line button', cart) || select('[name=person]'))?.focus();
      });
      row.append(product, node('span', '', item.qty + ' шт.'), remove);
      list.append(row);
    });
    if (order.every(item => item.price > 0)) {
      const total = node('div', 'cart-total');
      total.append(node('span', '', 'По ценам каталога'), node('b', '', money(order.reduce((sum, item) => sum + item.price*item.qty, 0))));
      list.append(total);
    }
    cart.append(list);
  }
  readOrder();
  renderOrder();
  window.addEventListener('pageshow', () => { readOrder(); renderOrder(); });
  const addForm = select('[data-add]');
  if (addForm) {
    addForm.addEventListener('submit', event => {
      event.preventDefault();
      const qty = Number(addForm.elements.qty.value);
      if (!Number.isInteger(qty) || qty < 1 || qty > 999) return addForm.elements.qty.reportValidity();
      addItem({slug:addForm.dataset.add, name:addForm.dataset.model, qty, price:Number(addForm.dataset.price)});
      const note = select('.add-note');
      note.replaceChildren(document.createTextNode('Оборудование добавлено.'));
      const url = new URL(base + 'contacts/', location.href);
      url.searchParams.set('model', addForm.dataset.model);
      url.hash = 'request';
      const open = node('a', '', 'Перейти к заявке');
      open.href = url.href;
      note.append(open);
    });
  }

  const picker = select('[data-picker]');
  if (picker) {
    const entries = JSON.parse(select('#washer-data').textContent);
    const output = select('[data-output]');
    const load = picker.elements.load;
    const range = picker.elements.range;
    const error = select('.picker-error', picker);
    function result() {
      const amount = Number(load.value);
      if (!load.validity.valid || !Number.isInteger(amount)) {
        error.textContent = 'Укажите загрузку целым числом от 1 до 240 кг.';
        error.hidden = false;
        load.setAttribute('aria-invalid','true'); load.focus(); return;
      }
      error.hidden = true;
      load.removeAttribute('aria-invalid');
      range.value = String(amount);
      const speed = Number(picker.elements.rpm.value);
      const fits = entries.filter(p => p.capacity >= amount && (!speed || (p.rpm && p.rpm >= speed)));
      output.replaceChildren();
      if (!fits.length) {
        const empty = node('div','pick-empty');
        empty.append(node('h3','','Моделей с такими параметрами нет'),node('p','','Уменьшите загрузку или выберите любую скорость отжима.'));
        empty.append(makeLink(base+'contacts/#request','Уточнить у представителя'));
        output.append(empty);return;
      }
      const first = fits[0], resultEl=node('div','pick-result-main');
      const photo=node('a','pick-photo');
      photo.href=localProduct(first.slug);photo.setAttribute('aria-label','Характеристики '+first.name);
      if(first.image){
        const image=node('img');image.src=base+first.image;image.width=first.w;image.height=first.h;image.alt=first.name;photo.append(image);
      }
      const copy = node('div','pick-copy');
      copy.append(node('span','pick-type',first.type ? first.type+' машина' : 'Стиральная машина'),node('h3','',first.code),node('p','',first.capacity+' кг'+(first.rpm ? ' · '+first.rpm+' об/мин' : '')),node('strong','',money(first.price)),makeLink(localProduct(first.slug),'Характеристики'));
      resultEl.append(photo,copy);
      const use=node('button','btn primary pick-to-request','Выбрать для заявки');
      use.append(arrow());use.type='button';
      use.addEventListener('click',()=>{
        const inquiry=select('[data-inquiry]');
        const note='Интересует '+first.name+'. Загрузка от '+amount+' кг за цикл'+(speed ? ', отжим от '+speed+' об/мин.' : '.');
        inquiry.elements.task.value=note;
        const success=select('[data-success]');
        success.hidden=true;inquiry.hidden=false;
        location.hash='request';
        inquiry.elements.task.focus({preventScroll:true});
      });
      output.append(resultEl,use);
      if(fits.length>1){
        const alternatives=node('div','pick-alts');
        alternatives.append(node('small','','Другие подходящие машины'),node('br'));
        fits.slice(1,4).forEach(p=>{
          const a=node('a','',p.code+' · '+p.capacity+' кг');a.href=localProduct(p.slug);alternatives.append(a);
        });
        output.append(alternatives);
      }
    }
    load.addEventListener('input',()=>{if(load.validity.valid) range.value=load.value;});
    range.addEventListener('input',()=>{load.value=range.value;load.removeAttribute('aria-invalid');error.hidden=true;});
    picker.addEventListener('submit',event=>{event.preventDefault();result();});
    picker.noValidate=true;
    picker.addEventListener('reset',()=>{requestAnimationFrame(result);});
    result();
  }

  const inquiry = select('[data-inquiry]');
  if (inquiry) {
    const error = select('[data-error]',inquiry);
    const success = select('[data-success]');
    const task = inquiry.elements.task;
    const parameter = new URLSearchParams(location.search).get('model');
    if (parameter && !task.value) {
      const listed = order.some(item=>item.name===parameter);
      if (!listed) task.value='Интересует '+parameter.slice(0,180)+'.';
    }
    const validate = () => {
      const nameField = inquiry.elements.person;
      const contact = inquiry.elements.contact;
      const value=contact.value.trim();
      const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const phone=/^\+?[\d\s().-]+$/.test(value) && /^\d{10,15}$/.test(value.replace(/\D/g,''));
      nameField.removeAttribute('aria-invalid');contact.removeAttribute('aria-invalid');
      if (!nameField.value.trim()) return [nameField,'Введите имя или название организации.'];
      if (!email && !phone) return [contact,'Укажите действующий адрес почты или номер телефона с кодом.'];
      return null;
    };
    inquiry.addEventListener('submit', event => {
      event.preventDefault();
      const issue=validate();
      if (issue) {
        error.textContent=issue[1];error.hidden=false;
        issue[0].setAttribute('aria-invalid','true');issue[0].focus();return;
      }
      error.hidden=true;
      inquiry.hidden=true;
      success.hidden=false;
      success.focus({preventScroll:true});
      success.scrollIntoView({block:'nearest',behavior:'instant'});
    });
    select('button[type=submit]',inquiry).disabled=false;
    select('[data-again]').addEventListener('click',()=>{
      inquiry.reset();error.hidden=true;
      all('[aria-invalid]',inquiry).forEach(el=>el.removeAttribute('aria-invalid'));
      success.hidden=true;inquiry.hidden=false;
      inquiry.elements.person.focus();
    });
  }

  const listing = select('[data-products]');
  if (listing) {
    const cards=all('[data-card]',listing);
    const filter=select('[data-filter]');
    const choices=select('.sort');
    const normalize=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
    const search=cards.map((el,i)=>({el,i,txt:normalize(el.dataset.search),price:Number(el.dataset.price)}));
    let sort='default';
    function refresh(){
      const q=normalize(filter.value);
      const items=search.slice().sort((a,b)=>{
        if(sort==='default')return a.i-b.i;
        if(!a.price||!b.price)return Number(!a.price)-Number(!b.price)||a.i-b.i;
        return (sort==='low'?a.price-b.price:b.price-a.price)||a.i-b.i;
      });
      let found=0;
      items.forEach(it=>{const match=it.txt.includes(q);it.el.hidden=!match;if(match) found++;listing.append(it.el);});
      select('[data-result-count]').textContent=found;
      select('[data-nothing]').hidden=found>0;
    }
    filter.addEventListener('input',refresh);
    all('[data-sort]').forEach(btn=>btn.addEventListener('click',()=>{
      sort=btn.dataset.sort;select('[data-sort-label]').textContent=btn.textContent;
      choices.open=false;select('summary',choices).focus();refresh();
    }));
    document.addEventListener('click',event=>{if(choices.open&&!choices.contains(event.target)) choices.open=false;});
    choices.addEventListener('focusout',event=>{if(event.relatedTarget&&!choices.contains(event.relatedTarget)) choices.open=false;});
    choices.addEventListener('keydown',event=>{
      if(event.key==='Escape'){choices.open=false;select('summary',choices).focus();return;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
      event.preventDefault();choices.open=true;const options=all('button',choices);
      const index=options.indexOf(document.activeElement);
      const next=event.key==='Home'?0:event.key==='End'?options.length-1:event.key==='ArrowDown'?(index+1)%options.length:(index<=0?options.length-1:index-1);
      options[next].focus();
    });
    select('[data-clear]').addEventListener('click',()=>{filter.value='';refresh();filter.focus();});
  }

  const sequence=select('[data-sequence]');
  if(sequence){
    let index=-1;
    function mark(){
      const current=Math.min(2,Math.floor((parseFloat(sequence.style.getPropertyValue('--progress'))||0)*3));
      if(current===index)return;
      index=current;all('.stages li',sequence).forEach((el,i)=>el.classList.toggle('active',i===index));
    }
    new MutationObserver(mark).observe(sequence,{attributes:true,attributeFilter:['style']});
    mark();
  }

  const mobileContact=select('.contacts-link');
  let active=null,frame=0,point;
  const selector='.cat-card,.model-card,.offer,.contact-section,.info-tile,.contacts-link,.pick-output,.exhibit-photo,.service-strip>div,.product-gallery .zoom-photo';
  function clearPointer(){
    if (!active) return;
    ['--lx','--ly','--px','--py','--pr','--mx','--my'].forEach(prop=>active.style.removeProperty(prop));
    active=null;
  }
  function paint(){
    frame=0;if(!active||!point)return;
    const box=active.getBoundingClientRect();
    const x=Math.max(0,Math.min(1,(point.x-box.left)/Math.max(box.width,1)));
    const y=Math.max(0,Math.min(1,(point.y-box.top)/Math.max(box.height,1)));
    active.style.setProperty('--lx',(x*100)+'%');active.style.setProperty('--ly',(y*100)+'%');
    if(active===mobileContact){
      active.style.setProperty('--mx',((x-.5)*6)+'px');active.style.setProperty('--my',((y-.5)*4)+'px');return;
    }
    active.style.setProperty('--px',((x-.5)*12)+'px');
    active.style.setProperty('--py',((y-.5)*8)+'px');
    active.style.setProperty('--pr',((x-.5)*2.2)+'deg');
  }
  document.addEventListener('pointermove',event=>{
    if(!fine.matches||reduced.matches||event.pointerType==='touch')return;
    const target=event.target.closest?.(selector)||null;
    if(target!==active){clearPointer();active=target;}
    if(!active)return;
    point={x:event.clientX,y:event.clientY};
    if(!frame) frame=requestAnimationFrame(paint);
  },{passive:true});
  document.addEventListener('pointerout',event=>{if(!event.relatedTarget)clearPointer();});
  reduced.addEventListener('change',clearPointer);
})();
