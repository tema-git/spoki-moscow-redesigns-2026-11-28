(() => {
  'use strict';
  const one = (selector, node = document) => node.querySelector(selector);
  const many = (selector, node = document) => Array.from(node.querySelectorAll(selector));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const root = document.body.dataset.root || '';
  const menu = one('.menu-button');
  const mobileNav = one('.mobile-nav');

  function setMenu(open) {
    mobileNav.hidden = !open;
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  menu.addEventListener('click', () => setMenu(mobileNav.hidden));
  mobileNav.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', event => {
    if (!mobileNav.hidden && !event.target.closest('.mast')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !mobileNav.hidden) {
      setMenu(false);
      menu.focus();
    }
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', event => {
    if (event.matches) setMenu(false);
  });

  const magnet = one('.magnet');
  const magnetFace = one('.magnetic-face', magnet);
  magnet.addEventListener('pointermove', event => {
    if (!fine.matches || reduce.matches) return;
    const rect = magnet.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - .5) * 7;
    const y = ((event.clientY - rect.top) / rect.height - .5) * 5;
    magnetFace.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  });
  magnet.addEventListener('pointerleave', () => { magnetFace.style.transform = ''; });

  let frame = 0;
  let upcoming;
  function paintReaction() {
    frame = 0;
    if (!upcoming) return;
    const {node, x, y} = upcoming;
    node.style.setProperty('--px', x.toFixed(2) + '%');
    node.style.setProperty('--py', y.toFixed(2) + '%');
    node.style.setProperty('--hand', ((x-50)*.8).toFixed(2) + 'deg');
    node.style.setProperty('--rule', (18 + x*.82).toFixed(2) + '%');
  }
  many('[data-reactive]').forEach(node => {
    node.addEventListener('pointermove', event => {
      if (!fine.matches || reduce.matches || event.pointerType === 'touch') return;
      const rect = node.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width * 100;
      const y = (event.clientY - rect.top) / rect.height * 100;
      upcoming = {node, x, y};
      if (!frame) frame = requestAnimationFrame(paintReaction);
    }, {passive: true});
    node.addEventListener('pointerleave', () => {
      if (upcoming?.node === node) upcoming = null;
      ['--px','--py','--hand','--rule'].forEach(key => node.style.removeProperty(key));
    });
  });

  const time = one('[data-msk]');
  if (time) {
    const clock = new Intl.DateTimeFormat('ru-RU', {timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
    let timer;
    function tick() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      const reading = clock.format(now);
      time.textContent = reading;
      time.dateTime = reading;
      timer = setTimeout(tick, 1010 - now.getMilliseconds());
    }
    document.addEventListener('visibilitychange',tick);
    tick();
  }

  const catalog = one('[data-catalog]');
  if (catalog) {
    const buttons = many('[data-cat-filter]',catalog);
    const products = many('[data-filter-group]',catalog);
    const status = one('.filter-info',catalog);
    function filter(value) {
      let count = 0;
      products.forEach(card => {
        card.hidden = value !== 'all' && card.dataset.filterGroup !== value;
        if (!card.hidden) count++;
      });
      buttons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.catFilter === value)));
      status.textContent = 'Направлений в подборке — ' + count;
    }
    buttons.forEach(button => button.addEventListener('click',() => filter(button.dataset.catFilter)));
    filter('all');
  }

  const archive = one('[data-archive]');
  if (archive) {
    const rows = many('[data-article-kind]',archive);
    const buttons = many('[data-article-filter]',archive);
    const query = one('[data-article-query]',archive);
    const info = one('.filter-info',archive);
    const index = rows.map(row => ({row, text:row.textContent.toLocaleLowerCase('ru')}));
    let active = 'all';
    function applyFilters() {
      let count = 0;
      const term = query.value.trim().toLocaleLowerCase('ru');
      index.forEach(({row,text}) => {
        row.hidden = (active !== 'all' && row.dataset.articleKind !== active) || !text.includes(term);
        if (!row.hidden) count++;
      });
      buttons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.articleFilter === active)));
      info.textContent = count ? 'Публикаций — ' + count : 'По этому запросу публикаций не найдено.';
    }
    buttons.forEach(button => button.addEventListener('click',() => {
      active = button.dataset.articleFilter;
      applyFilters();
    }));
    query.addEventListener('input',applyFilters);
    applyFilters();
  }

  const selector = one('[data-selector]');
  const form = one('[data-enquiry]');
  if (selector && form) {
    const places = {
      facade:{name:'Фасад',preview:'Часы на фасаде',title:'Фасадные часы',draw:'facade',slug:'chasy-bashennye',detail:'Циферблат 0,8–3,5 м подбираем под здание. Для расчёта пригодятся фото фасада и размеры ниши.'},
      tower:{name:'Башня или храм',preview:'Часы на башне',title:'Башенные часы',draw:'tower',slug:'bashennye-chasy',detail:'Уточните число сторон башни, размеры проёмов, нужен ли бой. Часы и стрелки изготавливаем по чертежам.'},
      street:{name:'Улица или парк',preview:'Часы на улице',title:'Городские часы',draw:'street',slug:'chasy-gorodskie',detail:'Для размещения на опоре подойдут двусторонние модели. НГ 1000 — 420 000 ₽ с НДС, на заказ. НГ 800.Б — по смете.'},
      station:{name:'Вокзал',preview:'Часы на вокзале',title:'Вокзальные часы',draw:'multi',slug:'chasy-vokzalnye',detail:'Для проекта важны место установки, число циферблатов и точки обзора. Приложите к реальному запросу фотографию зала или платформы.'},
      interior:{name:'Интерьер',preview:'Часы в интерьере',title:'Интерьерные часы',draw:'interior',slug:'chasy-interernye',detail:'Для торговых и бизнес-центров выбираем размер, отделку и крепление. Укажите габариты пространства и откуда посетители увидят часы.'}
    };
    const tasks = {
      make:{name:'Изготовление'},
      repair:{name:'Ремонт',title:'Ремонт и реконструкция',slug:'remont-i-obsluzhivanie-chasov',detail:'Опишите неисправность, адрес и доступ к механизму. Мастерская определит, возможен ли ремонт на месте или потребуется демонтаж.'},
      service:{name:'Обслуживание',title:'Техническое обслуживание',slug:'servis',detail:'Укажите адрес, количество часов и состояние оборудования. В обслуживание входят осмотры, профилактика и ремонт по необходимости.'},
      kit:{name:'Часовой комплект',title:'Часовой комплект',slug:'chasovye-komplekty',detail:'Укажите размеры циферблата, количество сторон и состав комплекта. Подбор может включать механизм, блок управления, стрелки и циферблат.'}
    };
    const label = one('[data-choice-label]',selector);
    const title = one('[data-choice-title]',selector);
    const body = one('[data-choice-body]',selector);
    const next = one('.choice-next',selector);
    const submit = one('[data-select-result]',selector);
    const draw = one('[data-choice-drawing]',selector);
    const details = one('[data-choice-link]',selector);
    const transfer = one('[data-transfer]',selector);
    let brief = '';
    function selection() {
      const placeKey = one('input[name=place]:checked',selector).value;
      const taskKey = one('input[name=task]:checked',selector).value;
      return {placeKey, taskKey, place:places[placeKey], task:tasks[taskKey]};
    }
    function render(showResult) {
      const {placeKey,taskKey,place,task} = selection();
      const result = taskKey === 'make' ? place : task;
      draw.replaceChildren(one('template[data-drawing="' + (taskKey==='kit'?'kit':place.draw) + '"]',selector).content.cloneNode(true));
      label.textContent = showResult ? 'Подходящее решение' : 'Ваш объект';
      title.textContent = showResult ? result.title : place.preview;
      body.textContent = showResult ? result.detail + (taskKey==='make' && placeKey==='street' ? '' : ' Стоимость — по смете.') : 'Укажите место и задачу. Подберём направление, покажем условия и подскажем, что потребуется для расчёта.';
      next.hidden = !showResult;
      if (showResult) {
        details.href = root + 'materialy/' + result.slug + '.html';
        brief = 'Место установки — '+place.name.toLocaleLowerCase('ru')+'. Задача — '+task.name.toLocaleLowerCase('ru')+'. Интересует решение «'+result.title+'».';
      } else {
        brief = '';
      }
    }
    selector.addEventListener('change',() => render(false));
    submit.addEventListener('click',() => {
      render(true);
      const result = one('.choice-copy',selector);
      result.focus({preventScroll:true});
      if (result.getBoundingClientRect().bottom > innerHeight - 18) {
        one('.choice-result',selector).scrollIntoView({block:'center'});
      }
    });
    one('[data-choice-reset]',selector).addEventListener('click',() => {
      ['place','task'].forEach(name=>{one('input[name="'+name+'"]',selector).checked=true;});
      render(false);
      one('input[name=place]',selector).focus();
    });
    transfer.addEventListener('click',() => {
      showForm();
      form.elements.message.value = brief;
      // The explicit request link moves the visitor to the named form section.
      requestAnimationFrame(()=>form.elements.name.focus({preventScroll:true}));
    });

    const completed = one('.form-success');
    const error = one('.form-error',form);
    function showForm() {
      form.hidden = false;
      completed.hidden = true;
      error.hidden = true;
    }
    form.addEventListener('input', event => {
      if (event.target.setCustomValidity) event.target.setCustomValidity('');
      error.hidden = true;
    });
    form.addEventListener('invalid',()=> {
      error.textContent = 'Проверьте имя, адрес почты и описание задачи.';
      error.hidden = false;
    },true);
    form.addEventListener('submit',event => {
      event.preventDefault();
      ['name','message'].forEach(name=>{
        const input = form.elements[name];
        input.setCustomValidity(input.value.trim() ? '' : 'Заполните это поле.');
      });
      if (!form.reportValidity()) return;
      form.reset();
      form.hidden = true;
      completed.hidden = false;
      completed.focus({preventScroll:true});
    });
    one('[data-form-again]').addEventListener('click',()=> {
      form.reset(); showForm(); form.elements.name.focus();
    });
    const preset=new URLSearchParams(location.search).get('request');
    if(preset) form.elements.message.value='Интересует '+preset.slice(0,250)+'.';
    render(false);
  }

  const dialog = one('.lightbox');
  if (!dialog || !dialog.showModal) return;
  const enlarged = one('[data-lb-img]', dialog);
  const caption = one('[data-lb-caption]', dialog);
  const index = one('[data-lb-index]', dialog);
  const nextPhoto = one('[data-lb-next]', dialog);
  const prevPhoto = one('[data-lb-prev]', dialog);
  const close = one('[data-lb-close]', dialog);
  let gallery = [], current = 0, returnTo;
  function showPhoto(number) {
    current = (number + gallery.length) % gallery.length;
    const link = gallery[current];
    enlarged.src = link.href;
    enlarged.alt = link.dataset.caption;
    caption.textContent = link.dataset.caption;
    index.textContent = (current+1) + ' / ' + gallery.length;
    prevPhoto.hidden = nextPhoto.hidden = gallery.length < 2;
  }
  document.addEventListener('click',event => {
    const link = event.target.closest('[data-gallery-photo]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    returnTo = link;
    gallery = many('[data-gallery-photo]',link.closest('[data-photo-gallery]'));
    showPhoto(gallery.indexOf(link));
    dialog.showModal();
    close.focus({preventScroll:true});
  });
  close.addEventListener('click',()=>dialog.close());
  nextPhoto.addEventListener('click',()=>showPhoto(current+1));
  prevPhoto.addEventListener('click',()=>showPhoto(current-1));
  dialog.addEventListener('keydown',event=>{
    if(event.key==='ArrowRight' || event.key==='ArrowLeft') {
      event.preventDefault();
      showPhoto(current+(event.key==='ArrowRight'?1:-1));
    }
  });
  dialog.addEventListener('close',()=> {
    enlarged.removeAttribute('src');
    if(returnTo?.isConnected)returnTo.focus({preventScroll:true});
  });
  const stage=one('.lightbox-stage',dialog);
  let touchX=0,touchY=0;
  stage.addEventListener('touchstart',event=>{
    if(event.touches.length===1){touchX=event.touches[0].clientX;touchY=event.touches[0].clientY;}
    else touchX=NaN;
  },{passive:true});
  stage.addEventListener('touchend',event=>{
    const point=event.changedTouches[0];
    if(!point || !Number.isFinite(touchX) || event.touches.length) return;
    const dx=point.clientX-touchX,dy=point.clientY-touchY;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.6)showPhoto(current+(dx<0?1:-1));
    touchX=NaN;
  },{passive:true});
})();
