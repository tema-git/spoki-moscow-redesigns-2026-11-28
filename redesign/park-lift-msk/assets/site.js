const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
const number = new Intl.NumberFormat('ru-RU');

function mobileNavigation() {
  const trigger = $('#menu-toggle');
  const menu = $('#nav-menu');
  const close = (restore = false) => {
    if (menu.hidden) return;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', 'Открыть меню');
    menu.hidden = true;
    if (restore) trigger.focus();
  };
  trigger.addEventListener('click', () => {
    if (!menu.hidden) { close(); return; }
    trigger.setAttribute('aria-expanded', 'true');
    trigger.setAttribute('aria-label', 'Закрыть меню');
    menu.hidden = false;
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.site-head')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') close(true);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.site-head')) close();
  });
  matchMedia('(min-width: 951px)').addEventListener('change', event => {
    if (event.matches) close();
  });
}

function pointerDetails() {
  let current = null;
  let frame = 0;
  let point;
  function reset() {
    if (current) {
      for (const key of ['--shift-x','--shift-y','--origin','--mag-x','--mag-y']) current.style.removeProperty(key);
      current = null;
    }
  }
  function render() {
    frame = 0;
    if (!current || !fine.matches || reduced.matches) return;
    const rect = current.getBoundingClientRect();
    const x = clamp((point.x - rect.left) / rect.width);
    const y = clamp((point.y - rect.top) / rect.height);
    current.style.setProperty('--origin', (x * 100).toFixed(1) + '%');
    current.style.setProperty('--shift-x', ((x-.5)*9).toFixed(1) + 'px');
    current.style.setProperty('--shift-y', ((y-.5)*6).toFixed(1) + 'px');
    current.style.setProperty('--mag-x', ((x-.5)*6).toFixed(1) + 'px');
    current.style.setProperty('--mag-y', ((y-.5)*4).toFixed(1) + 'px');
  }
  document.addEventListener('pointermove', event => {
    if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
    const target = event.target.closest('.react, .head-contact, .form-box, .fit-output');
    if (current !== target) { reset(); current = target; }
    if (current) {
      point = {x:event.clientX, y:event.clientY};
      if (!frame) frame = requestAnimationFrame(render);
    }
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', reset);
  reduced.addEventListener('change', reset);
  fine.addEventListener('change', reset);
}

function modelFilters() {
  const filters = $$('[data-filter]');
  if (!filters.length) return;
  const cards = $$('.model-card');
  const status = document.createElement('span');
  status.className = 'visually-hidden';
  status.setAttribute('role','status');
  $('.filters').after(status);
  for (const button of filters) {
    button.addEventListener('click', () => {
      for (const item of filters) item.setAttribute('aria-pressed', String(button === item));
      for (const card of cards) card.hidden = button.dataset.filter !== 'all' && card.dataset.type !== button.dataset.filter;
      status.textContent = 'Семейств в каталоге: ' + cards.filter(c => !c.hidden).length + '.';
    });
  }
}

function photoViewer() {
  const launchers = $$('.photo-open');
  if (!launchers.length) return;
  const dialog = $('#lightbox');
  const display = $('#light-image');
  const prev = $('#light-prev');
  const next = $('#light-next');
  let group = [];
  let index = 0;
  let opener;
  let start = null;
  function show(at) {
    index = (at + group.length) % group.length;
    const item = group[index];
    const img = $('img',item);
    display.src = img.src;
    display.alt = img.alt;
    display.width = Number(img.getAttribute('width'));
    display.height = Number(img.getAttribute('height'));
    $('#light-title').textContent = item.dataset.caption;
    $('#light-count').textContent = (index + 1) + ' / ' + group.length;
    prev.hidden = next.hidden = group.length < 2;
  }
  for (const item of launchers) {
    item.addEventListener('click', () => {
      opener = item;
      group = launchers.filter(other => other.dataset.group === item.dataset.group);
      show(group.indexOf(item));
      document.documentElement.classList.add('modal-open');
      dialog.showModal();
      $('#light-close').focus({preventScroll:true});
    });
  }
  $('#light-close').addEventListener('click', () => dialog.close());
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('modal-open');
    display.removeAttribute('src');
    start = null;
    if (opener) opener.focus({preventScroll:true});
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  $('.light-stage').addEventListener('click', event => {
    if (event.target === event.currentTarget) dialog.close();
  });
  display.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? [event.touches[0].clientX, event.touches[0].clientY] : null;
  }, {passive:true});
  display.addEventListener('touchend', event => {
    if (!start || event.touches.length || (window.visualViewport?.scale || 1) > 1.05) { start = null; return; }
    const dx = event.changedTouches[0].clientX - start[0];
    const dy = event.changedTouches[0].clientY - start[1];
    if (Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*2 && group.length>1) show(index + (dx<0 ? 1 : -1));
    start = null;
  }, {passive:true});
}

function element(name, text, className) {
  const n = document.createElement(name);
  if (text) n.textContent = text;
  if (className) n.className = className;
  return n;
}

function inquiryForm() {
  const form = $('#inquiry');
  if (!form) return;
  const name = $('#inq-name');
  const contact = $('#inq-contact');
  const brief = $('#inq-brief');
  const done = $('#inquiry-done');
  const button = $('button[type=submit]', form);
  const model = new URL(location.href).searchParams.get('model');
  const modelCard = $$('.model-card').find(card => card.getAttribute('href') === 'catalog/' + model + '/');
  if (modelCard) brief.value = 'Интересует система ' + $('h3', modelCard).textContent + '.';
  button.disabled = false;
  function resetErrors() {
    for (const field of [name, contact]) {
      field.removeAttribute('aria-invalid');
      document.getElementById(field.getAttribute('aria-describedby')).textContent = '';
    }
  }
  function openForm() {
    done.hidden = true;
    form.hidden = false;
    resetErrors();
  }
  form.addEventListener('input', event => {
    const field = event.target;
    if (!field.hasAttribute('aria-invalid')) return;
    field.removeAttribute('aria-invalid');
    document.getElementById(field.getAttribute('aria-describedby')).textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    resetErrors();
    const value = contact.value.trim();
    const digits = value.replace(/\D/g, '');
    const email = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value);
    const telephone = /^\+?[\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
    const errors = [];
    if (!name.value.trim()) errors.push([name,'Укажите имя.']);
    if (!email && !telephone) errors.push([contact,'Укажите адрес почты или номер телефона с кодом.']);
    for (const [field, message] of errors) {
      field.setAttribute('aria-invalid', 'true');
      document.getElementById(field.getAttribute('aria-describedby')).textContent = message;
    }
    if (errors.length) { errors[0][0].focus(); return; }
    form.hidden = true;
    form.reset();
    done.hidden = false;
    done.focus({preventScroll:true});
    if (done.getBoundingClientRect().top < 0 || done.getBoundingClientRect().top > innerHeight) done.scrollIntoView({block:'center'});
  });
  $('#inquiry-reset').addEventListener('click', () => {
    form.reset(); openForm(); name.focus();
  });
  return text => {
    openForm();
    brief.value = text;
    location.hash = 'contacts';
    $('#contacts').scrollIntoView({block:'start'});
    name.focus({preventScroll:true});
  };
}

function dimensionPicker(transfer) {
  const form = $('#fit-form');
  if (!form) return;
  const data = JSON.parse($('#fit-specs').textContent);
  const fields = $$('[data-dim]', form);
  const idle = $('#fit-idle');
  const out = $('#fit-results');
  const live = $('#fit-status');
  const readout = $('#dimension-readout');
  function values() { return Object.fromEntries(fields.map(field => [field.dataset.dim, field.valueAsNumber])); }
  function dimensions(v) { return [v.length,v.width,v.height].map(num => Number.isFinite(num) ? number.format(num) : '…').join(' × ') + ' мм'; }
  function clearResult() {
    idle.hidden = false;
    out.hidden = true;
    out.replaceChildren();
    live.textContent = '';
    $('#fit-error').textContent = '';
    const v = values();
    readout.textContent = dimensions(v) + ' · ' + (Number.isFinite(v.mass) ? number.format(v.mass) : '…') + ' кг';
  }
  function resultRow(list, title, slug, details) {
    const li = element('li');
    const link = element('a',title);
    link.href = 'catalog/' + slug + '/#specs';
    li.append(link,element('p',details));
    list.append(li);
  }
  form.addEventListener('input', event => {
    event.target.removeAttribute('aria-invalid'); clearResult();
  });
  form.addEventListener('reset', () => {
    for (const f of fields) f.removeAttribute('aria-invalid');
    requestAnimationFrame(clearResult);
  });
  clearResult();
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearResult();
    const v = values();
    const invalid = fields.filter(field => !Number.isSafeInteger(field.valueAsNumber) || field.valueAsNumber < 1);
    if (invalid.length) {
      for (const input of invalid) input.setAttribute('aria-invalid','true');
      $('#fit-error').textContent = 'Заполните все четыре поля целыми положительными числами. Габариты укажите в миллиметрах, массу — в килограммах.';
      invalid[0].focus(); return;
    }
    const fits = data.variants.filter(row => data.fields.every(field => v[field] <= row[field]));
    const names = [...new Set(fits.map(m=>m.name))];
    const title = fits.length ? 'В пределах габаритов' : 'Совпадений по таблицам нет';
    const heading = element('h3',title);
    heading.tabIndex = -1;
    const params = dimensions(v) + ' · ' + number.format(v.mass) + ' кг';
    out.append(heading,element('p',params,'result-params'));
    if (fits.length) {
      const matches = element('ul', '', 'match-list');
      for (const row of fits) {
        const maximum = 'До ' + dimensions(row) + ' и ' + number.format(row.mass) + ' кг.';
        const specifics = row.slug === 'underpark' ? ' ' + row.note : '';
        resultRow(matches,row.name + ' · ' + row.version,row.slug,maximum + specifics);
      }
      out.append(matches);
    } else {
      out.append(element('p','Для введённых размеров или массы опубликованных исполнений с полным набором параметров не найдено. Инженер может проверить другую комплектацию.','result-message'));
    }
    const unverified = data.unverified.filter(row => v.mass <= row.mass);
    if (unverified.length) {
      const details = element('details');
      details.append(element('summary','Нужна сверка размеров · ' + unverified.map(row=>row.name).join(', ')));
      const list = element('ul','', 'match-list');
      for (const row of unverified) resultRow(list,row.name,row.slug,row.note);
      details.append(list); out.append(details);
    }
    const apply = element('button','', 'btn primary');
    apply.type='button'; apply.append(element('span','Перенести в заявку'));
    apply.append($('.arrow',$('.hero-copy')).cloneNode(true));
    apply.addEventListener('click', () => {
      const fitNames = names.length ? 'По габаритам подходят для предварительного рассмотрения: ' + names.join(', ') + '.' : 'Прошу подобрать исполнение индивидуально.';
      transfer('Автомобиль: ' + params + '. ' + fitNames);
    });
    out.append(apply); idle.hidden=true; out.hidden=false;
    live.textContent = title + '. Исполнений: ' + fits.length + '.';
    if (matchMedia('(max-width:735px)').matches) {
      heading.focus({preventScroll:true});
      out.scrollIntoView({block:'start'});
    }
  });
}

async function drawings() {
  const stage = $('#hero-stage');
  if (!stage) return;
  const module = await import(new URL(document.body.dataset.mechanism, document.baseURI));
  const model = module.mountHero(stage);
  const section = $('.cycle-section');
  const sticky = $('.cycle-sticky');
  const cycleStage = $('#cycle-stage');
  const rail = $('.cycle-progress');
  const steps = $$('.cycle-steps li');
  let cycle;
  let heroVisible = true;
  let cycleVisible = false;
  let x = 0, y = 0, frame = 0;
  let lastPhase = -1;
  const phaseStops = [0, .42, .78, 1];
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function paint() {
    frame = 0;
    if (heroVisible) {
      const heroProgress = clamp(-$('.hero').getBoundingClientRect().top / Math.max(1,stage.clientHeight));
      model.setPose(reduced.matches ? 0 : x, reduced.matches ? 0 : y, reduced.matches ? 0 : heroProgress);
    }
    if (!cycleVisible || !cycle) return;
    const block = section.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const entry = innerHeight * .9;
    const travel = Math.max(innerHeight * .32, block.height - sticky.offsetHeight - 2 * (parseFloat(getComputedStyle($('.cycle-track')).paddingTop) || 0));
    const progress = clamp(block.top > top ? .23 * (entry - block.top) / Math.max(1,entry - top) : .23 + .77 * (top - block.top) / travel);
    const phase = progress < .12 ? 0 : progress < .42 ? 1 : progress < .78 ? 2 : 3;
    cycle.setProgress(reduced.matches ? phaseStops[phase] : progress);
    rail.style.setProperty('--progress', progress.toFixed(4));
    if (phase !== lastPhase) {
      lastPhase=phase;
      steps.forEach((li,i)=>li.classList.toggle('active',i===phase));
      $('#phase-num').textContent=String(phase+1).padStart(2,'0');
      $('#phase-title').textContent=$('h3',steps[phase]).textContent;
    }
  }
  const observer = new IntersectionObserver(records => {
    for (const record of records) {
      if (record.target === stage) heroVisible = record.isIntersecting;
      if (record.target === section) {
        cycleVisible = record.isIntersecting;
        if (cycleVisible && !cycle) { cycle = module.mountCycle(cycleStage); section.classList.add('motion-ready'); }
      }
    }
    schedule();
  },{rootMargin:'32px'});
  observer.observe(stage); observer.observe(section);
  stage.addEventListener('pointermove',event => {
    if (reduced.matches || !fine.matches || event.pointerType === 'touch') return;
    const box = stage.getBoundingClientRect();
    x=clamp((event.clientX-box.left)/box.width)*2-1;
    y=clamp((event.clientY-box.top)/box.height)*2-1;
    schedule();
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{ x=0; y=0; schedule(); });
  addEventListener('scroll',()=>{ if (heroVisible || cycleVisible) schedule(); },{passive:true});
  const sizing = new ResizeObserver(schedule);
  sizing.observe(stage); sizing.observe(sticky);
  reduced.addEventListener('change', schedule);
  addEventListener('resize',schedule,{passive:true}); schedule();
}

mobileNavigation();
pointerDetails();
modelFilters();
photoViewer();
dimensionPicker(inquiryForm());
drawings();
