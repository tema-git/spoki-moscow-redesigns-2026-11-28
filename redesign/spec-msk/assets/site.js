const one = (selector, parent = document) => parent.querySelector(selector);
const all = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const root = document.body.dataset.root;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const number = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1}).format(value);

function navigation() {
  const toggle = one('.menu-toggle');
  const menu = one('#mobile-menu');
  const setOpen = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.hidden = !open;
  };
  toggle.addEventListener('click', () => setOpen(menu.hidden));
  document.addEventListener('click', event => {
    if (!menu.hidden && (!event.target.closest('.topbar') || event.target.closest('a'))) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia('(min-width: 931px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
}

function pointerDetails() {
  let current = null;
  let frame = 0;
  let pointer = null;
  function clear() {
    if (!current) return;
    current.element.style.removeProperty('--px');
    current.element.style.removeProperty('--mx');
    current.element.style.removeProperty('--my');
    current.element.style.removeProperty('--photo-x');
    current.element.style.removeProperty('--photo-y');
    current = null;
  }
  function draw() {
    frame = 0;
    if (!current || !pointer || reduced.matches) return;
    const {element, box} = current;
    const x = Math.min(1, Math.max(0, (pointer.x - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (pointer.y - box.top) / box.height));
    element.style.setProperty('--px', (x * 100) + '%');
    element.style.setProperty('--photo-x', ((x - 0.5) * 9) + 'px');
    element.style.setProperty('--photo-y', ((y - 0.5) * 5) + 'px');
    if (element.classList.contains('head-contact')) {
      element.style.setProperty('--mx', ((x - 0.5) * 6) + 'px');
      element.style.setProperty('--my', ((y - 0.5) * 4) + 'px');
    }
  }
  document.addEventListener('pointermove', event => {
    if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
    const element = event.target.closest('[data-reactive], .head-contact, .stat, .selector-result, .contact-info, .terms-grid');
    if (!element) { clear(); return; }
    if (current?.element !== element) {
      clear();
      current = {element, box: element.getBoundingClientRect()};
    }
    pointer = {x: event.clientX, y: event.clientY};
    if (!frame) frame = requestAnimationFrame(draw);
  }, {passive: true});
  document.documentElement.addEventListener('pointerleave', clear);
  window.addEventListener('scroll', clear, {passive: true});
  window.addEventListener('resize', clear, {passive: true});
  reduced.addEventListener('change', clear);
}

function requestForm() {
  const form = one('#rental-form');
  if (!form) return;
  const person = one('#person');
  const phone = one('#telephone');
  const tech = one('#equipment');
  const success = one('#request-success');
  const fields = [person, phone, tech];
  const setError = (field, message) => {
    const line = one('.field-error', field.parentElement);
    line.id = field.id + '-error';
    line.textContent = message;
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', line.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  };
  const validate = field => {
    if (!field.value.trim()) return field === person ? 'Введите имя.' : field === phone ? 'Введите номер телефона.' : 'Укажите вид техники.';
    if (field === phone) {
      const value = field.value.trim();
      const digits = value.replace(/\D/g, '');
      if (!/^[+\d()\s-]+$/.test(value) || (digits.length !== 10 && !(digits.length === 11 && /^[78]/.test(digits)))) {
        return 'Введите номер из 10 цифр или 11 цифр с 7 или 8 в начале.';
      }
    }
    return '';
  };
  const openForm = () => { form.hidden = false; success.hidden = true; };
  const preset = new URLSearchParams(location.search).get('tech');
  if (preset) tech.value = preset.slice(0, tech.maxLength);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const invalid = [];
    for (const field of fields) {
      const message = validate(field);
      setError(field, message);
      if (message) invalid.push(field);
    }
    if (invalid.length) { invalid[0].focus(); return; }
    one('#success-summary').textContent = 'Выбранная техника — ' + tech.value.trim() + '.';
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
  form.addEventListener('input', e => {
    if (e.target.getAttribute('aria-invalid') === 'true') setError(e.target, validate(e.target));
  });
  one('#repeat-request').addEventListener('click', () => {
    form.reset(); fields.forEach(f => setError(f, '')); openForm(); person.focus();
  });
  document.addEventListener('rental-pick', event => {
    openForm();
    tech.value = String(event.detail).slice(0, tech.maxLength);
    setError(tech, '');
  });
}

function cranePicker() {
  const config = one('#pick-data');
  if (!config) return;
  const options = JSON.parse(config.textContent);
  const sliders = all('[data-constraint]');
  const request = one('#result-request');
  const card = one('#result-card');
  let chosenDescription;
  function update() {
    const values = {};
    sliders.forEach(slider => {
      const key = slider.dataset.constraint;
      const value = options[key][Number(slider.value)];
      values[key] = value;
      const label = key === 'boom' && !value ? 'Любая' : number(value) + ({capacity: ' т', boom: ' м', budget: ' ₽'}[key]);
      one('#out-' + key).value = label;
      slider.setAttribute('aria-valuetext', label);
      slider.style.setProperty('--pct', (100 * Number(slider.value) / Number(slider.max)) + '%');
    });
    const candidates = options.options.filter(o => o.capacity >= values.capacity && (!values.boom || (o.boom && o.boom >= values.boom)) && o.price <= values.budget);
    candidates.sort((a,b) => a.price - b.price || a.capacity - b.capacity || (a.boom || 0) - (b.boom || 0));
    const item = candidates[0];
    one('#result-kicker').textContent = item ? 'Подходящая комплектация' : 'По заданным параметрам';
    one('#result-name').textContent = item ? item.model : 'Вариант не найден';
    one('#result-details').textContent = item ? (item.boom ? item.spec : 'Длина стрелы уточняется при заказе.') : 'Увеличьте бюджет или уменьшите требования к классу и стреле.';
    one('#result-price').hidden = !item;
    card.hidden = !item;
    if (item) {
      one('#result-price b').textContent = number(item.price) + ' ₽';
      card.href = root + item.card;
      chosenDescription = item.model + (item.boom ? ', ' + item.spec.toLowerCase() : '') + ', ' + number(item.price) + ' ₽ за смену';
    } else {
      chosenDescription = 'Автокран от ' + number(values.capacity) + ' т' + (values.boom ? ', стрела от ' + number(values.boom) + ' м' : '') + ', бюджет до ' + number(values.budget) + ' ₽ за смену';
    }
    one('span', request).textContent = item ? 'В заявку' : 'Обсудить подбор';
    request.href = '#rental-form';
  }
  sliders.forEach(s => s.addEventListener('input', update));
  one('#pick-reset').addEventListener('click', () => {
    sliders.forEach(s => { s.value = s.defaultValue; }); update();
  });
  request.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('rental-pick', {detail:chosenDescription}));
  });
  update();
}

function pricesFilter() {
  const input = one('#price-search');
  if (!input) return;
  const normalize = value => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
  const groups = all('[data-price-group]').map(el => {
    const category = normalize(el.dataset.priceGroup);
    return {el, category, jump:one('.jump-list a[href="#' + el.id + '"]'), rows:all('tbody tr', el).map(row => ({row, name:normalize(row.cells[0].textContent)}))};
  });
  input.addEventListener('input', () => {
    const query = normalize(input.value);
    let count = 0;
    groups.forEach(group => {
      const groupMatches = group.category.includes(query);
      let visible = 0;
      group.rows.forEach(({row, name}) => {
        row.hidden = !(groupMatches || name.includes(query));
        if (!row.hidden) visible++;
      });
      group.el.hidden = visible === 0;
      if (group.jump) group.jump.hidden = group.el.hidden;
      count += visible;
    });
    one('#price-empty').hidden = count !== 0;
  });
}

function photos() {
  const dialog = one('#lightbox');
  if (!dialog) return;
  const photo = one('#lightbox-photo');
  let group = [];
  let index = 0;
  function fit() {
    if (!dialog.open || !photo.naturalWidth) return;
    const barHeight = one('.lightbox-bar', dialog).offsetHeight + one('.lightbox-foot', dialog).offsetHeight;
    const scale = Math.max(.1, Math.min(2.8, window.innerWidth * .94 / photo.naturalWidth, Math.max(90, window.innerHeight * .93 - Math.max(112, barHeight+8)) / photo.naturalHeight, 1150 / photo.naturalWidth));
    dialog.style.width = Math.floor(photo.naturalWidth * scale) + 'px';
  }
  function show(next) {
    index = (next + group.length) % group.length;
    const item = group[index];
    one('#lightbox-title').textContent = item.dataset.caption;
    photo.alt = item.dataset.caption;
    photo.src = item.dataset.photo;
    one('#lightbox-count').textContent = (index + 1) + ' / ' + group.length;
    one('[data-prev]', dialog).hidden = group.length === 1;
    one('[data-next]', dialog).hidden = group.length === 1;
    if (photo.complete) fit();
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-photo]');
    if (!trigger) return;
    group = all('[data-photo]', trigger.closest('.media-grid, .product-grid, .service-grid') || document);
    if (!group.length) return;
    dialog.showModal();
    document.body.classList.add('viewing-photo');
    show(group.indexOf(trigger));
    one('[data-close]', dialog).focus({preventScroll:true});
  });
  photo.addEventListener('load', fit);
  window.addEventListener('resize', fit, {passive:true});
  one('[data-close]', dialog).addEventListener('click', () => dialog.close());
  one('[data-prev]', dialog).addEventListener('click', () => show(index - 1));
  one('[data-next]', dialog).addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
  });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('viewing-photo');
    dialog.style.removeProperty('width');
  });
}

async function craneScenes() {
  const hero = one('#hero-crane');
  if (!hero) return;
  const {mountCrane, renderLift} = await import(new URL(document.body.dataset.crane, document.baseURI).href);
  mountCrane(hero);
  const board = one('.lift-board');
  const host = one('#lift-crane');
  const label = one('#lift-phase');
  const steps = all('.lift-steps li');
  let active = false;
  let frame = 0;
  let phase = -1;
  let previous = -1;
  function draw() {
    frame = 0;
    if (!active) return;
    const r = board.getBoundingClientRect();
    const start = innerHeight * .91;
    const end = innerHeight * .18 - r.height * .24;
    const raw = Math.min(1, Math.max(0, (start - r.top) / (start - end)));
    const p = reduced.matches ? 1 : raw;
    if (Math.abs(previous - p) < .0004) return;
    previous = p;
    board.style.setProperty('--progress', p.toFixed(4));
    renderLift(host,p);
    const next = p < .3 ? 0 : p < .68 ? 1 : 2;
    if (phase !== next) {
      phase = next;
      steps.forEach((step,i) => step.classList.toggle('is-current', i === next));
      label.textContent = one('b', steps[next]).textContent;
    }
  }
  const schedule = () => { if (active && !frame) frame = requestAnimationFrame(draw); };
  const observer = new IntersectionObserver(entries => {
    active = entries.some(entry => entry.isIntersecting);
    if (active) schedule();
  }, {rootMargin:'15% 0px'});
  observer.observe(board);
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', () => { previous = -1; schedule(); }, {passive:true});
  reduced.addEventListener('change', () => { previous = -1; schedule(); });
}

navigation();
pointerDetails();
requestForm();
cranePicker();
pricesFilter();
photos();
craneScenes();
