(() => {
  'use strict';
  const root = document.body.dataset.root || '';
  const $ = (selector, where = document) => where.querySelector(selector);
  const $$ = (selector, where = document) => [
    ...where.querySelectorAll(selector),
  ];
  const clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(h, n));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const toggle = $('.menu-switch'),
    menu = $('#mobile-nav');
  function menuState(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.hidden = !open;
  }
  toggle.addEventListener('click', () => menuState(menu.hidden));
  menu.addEventListener('click', () => menuState(false));
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !e.target.closest('.masthead')) menuState(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!menu.hidden) {
      menuState(false);
      toggle.focus();
    }
    const details = $('.group-picker[open]');
    if (details) {
      details.open = false;
      $('summary', details).focus();
    }
  });
  matchMedia('(min-width: 1031px)').addEventListener('change', () =>
    menuState(false),
  );
  const headContact = $('.head-contact'),
    skin = $('span', headContact);
  headContact.addEventListener('pointermove', (e) => {
    if (!finePointer.matches || motion.matches) return;
    const b = headContact.getBoundingClientRect(),
      x = (e.clientX - b.left) / b.width - 0.5,
      y = (e.clientY - b.top) / b.height - 0.5;
    skin.style.transform = 'translate(' + x * 7 + 'px,' + y * 5 + 'px)';
  });
  headContact.addEventListener('pointerleave', () => {
    skin.style.transform = '';
  });
  // Move ink and registration lines inside the surface, keeping link geometry fixed.
  let current = null,
    queued = false,
    px = 0,
    py = 0;
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!finePointer.matches || motion.matches) return;
      const hit = e.target.closest(
        '.react, .hero-copy, .press-stage, .request-text',
      );
      if (hit !== current) {
        if (current) {
          current.style.removeProperty('--mx');
          current.style.removeProperty('--my');
        }
        current = hit;
      }
      if (!hit) return;
      px = e.clientX;
      py = e.clientY;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!current) return;
        const b = current.getBoundingClientRect();
        current.style.setProperty(
          '--mx',
          clamp((px - b.left) / b.width, 0, 1).toFixed(3),
        );
        current.style.setProperty(
          '--my',
          clamp((py - b.top) / b.height, 0, 1).toFixed(3),
        );
      });
    },
    { passive: true },
  );
  const story = $('.story');
  if (story) {
    const wheel = $('.wheel', story),
      master = $('.master', story),
      feed = $('.incoming', story),
      page = $('.flying-sheet', story),
      stack = $$('.stack-sheet', story),
      steps = $$('.steps li', story);
    let scheduled = false;
    function renderStory() {
      scheduled = false;
      const box = story.getBoundingClientRect();
      if (box.bottom < -80 || box.top > innerHeight + 80) return;
      const v = motion.matches
        ? 0.78
        : clamp(
            (innerHeight * 0.87 - box.top) /
              (box.height + innerHeight * 0.13 - 120),
          );
      const masterP = clamp(v / 0.38),
        feedP = clamp((v - 0.16) / 0.4),
        delivery = clamp((v - 0.42) / 0.51);
      story.dataset.progress = v.toFixed(3);
      master.setAttribute(
        'transform',
        'translate(' + -58 * (1 - masterP) + ' ' + -38 * (1 - masterP) + ')',
      );
      wheel.setAttribute('transform', 'rotate(' + v * 310 + ' 231 182)');
      feed.setAttribute(
        'transform',
        'translate(' + (-63 + 75 * feedP) + ' ' + (-19 + 24 * feedP) + ')',
      );
      page.setAttribute(
        'transform',
        'translate(' +
          (-54 + 117 * delivery) +
          ' ' +
          (-17 + 75 * delivery) +
          ') rotate(' +
          -8 * (1 - delivery) +
          ' 359 200)',
      );
      for (let i = 0; i < stack.length; i++) {
        const shown = clamp((v - 0.38) * 24 - i * 0.73);
        stack[i].setAttribute('opacity', String(i === 0 ? 1 : shown));
        stack[i].setAttribute(
          'transform',
          'translate(' + 4 * (1 - shown) + ' ' + -11 * (1 - shown) + ')',
        );
      }
      const active = v < 0.33 ? 0 : v < 0.62 ? 1 : 2;
      steps.forEach((step, i) => step.classList.toggle('active', i === active));
    }
    const schedule = () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(renderStory);
      }
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    schedule();
  }
  const box = $('.lightbox');
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-zoom]');
    if (!target || !box?.showModal || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const img = $('img', box),
      caption = target.dataset.caption || '';
    img.src = target.href;
    img.alt = caption;
    $('figcaption', box).textContent = caption;
    box.showModal();
    $('.dialog-close', box).focus();
  });
  $$('dialog').forEach((d) => {
    $('.dialog-close', d)?.addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const rect = d.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
        d.close();
    });
  });
  const form = $('.request-form');
  if (form) {
    const name = form.elements.name,
      contact = form.elements.contact,
      interest = form.elements.interest,
      done = $('.form-success'),
      again = $('[data-again]');
    const query = new URLSearchParams(location.search);
    const topics = {
      demo: 'Хочу посмотреть оборудование в демозале.',
      lease: 'Нужны условия лизинга оборудования.',
    };
    let initial = topics[query.get('topic')] || '';
    interest.value = initial;
    if (/^\d{1,6}$/.test(query.get('model') || '')) {
      fetch(root + 'assets/names.json')
        .then((res) => res.json())
        .then((names) => {
          const model = names[query.get('model')];
          if (model) {
            initial = 'Интересует ' + model + '.';
            if (!interest.value) interest.value = initial;
          }
        })
        .catch(() => {});
    }
    function assess(field) {
      const val = field.value.trim();
      let msg = '';
      if (field === name && !val) msg = 'Укажите ваше имя.';
      if (
        field === contact &&
        !(
          /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(val) ||
          (/^\+?[\d\s().-]+$/.test(val) &&
            /^\d{10,15}$/.test(val.replace(/\D/g, '')))
        )
      )
        msg = 'Укажите телефон с кодом города или действующий адрес почты.';
      const small = $('.error', field.parentElement);
      small.hidden = !msg;
      small.textContent = msg;
      small.id = 'error-' + field.name;
      if (msg) {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', small.id);
      } else {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
      }
      return !msg;
    }
    form.addEventListener('input', (e) => {
      if (e.target.hasAttribute('aria-invalid')) assess(e.target);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const invalid = [name, contact].filter((field) => !assess(field));
      if (invalid.length) {
        invalid[0].focus();
        return;
      }
      form.reset();
      form.hidden = true;
      done.hidden = false;
      done.focus();
    });
    form.querySelector('button[type=submit]').disabled = false;
    again?.addEventListener('click', () => {
      form.hidden = false;
      done.hidden = true;
      interest.value = initial;
      name.focus();
    });
  }
  const priceFilter = $('#price-filter');
  if (priceFilter) {
    const rows = $$('.price-table tbody tr'),
      count = $('#price-count');
    priceFilter.addEventListener('input', () => {
      const q = priceFilter.value.trim().toLocaleLowerCase('ru');
      let n = 0;
      for (const row of rows) {
        row.hidden = !row.textContent.toLocaleLowerCase('ru').includes(q);
        if (!row.hidden) n++;
      }
      count.textContent = 'Позиций в прайс-листе — ' + n;
    });
  }
})();
