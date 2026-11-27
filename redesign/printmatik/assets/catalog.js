(() => {
  const data = window.PMCatalog;
  if (!data) return;
  const $ = (s) => document.querySelector(s),
    params = new URLSearchParams(location.search);
  const id = params.get('group'),
    g = data.groups[id],
    title = $('#catalog-title'),
    list = $('#catalog-list'),
    more = $('.load-more'),
    search = $('#catalog-search'),
    stock = $('#available');
  const esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[c],
    );
  const arrow =
    '<svg class="i i-arrow" aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 12h13m-6-6 6 6-6 6"/></svg>';
  const filterText = (v) =>
    v.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').trim();
  search.value = params.get('q') || '';
  stock.checked = params.get('stock') === '1';
  const money = (p) =>
    p ? new Intl.NumberFormat('ru-RU').format(p) + ' ₽' : 'По запросу';
  const groupLink = (i, txt) =>
    '<a href="catalog.html?group=' +
    encodeURIComponent(i) +
    '">' +
    esc(txt) +
    '</a>';
  if (g) {
    title.textContent = g.title || g.t;
    document.title = title.textContent + ' — Принтматик';
    $('.group-picker summary').firstChild.textContent = 'Сменить раздел';
    const crumb = $('.crumb');
    crumb.innerHTML =
      '<a href="index.html">Главная</a><span class="slash">/</span><a href="catalog.html">Каталог</a>' +
      g.parents
        .map(
          (i) =>
            '<span class="slash">/</span>' +
            groupLink(i, data.groups[i]?.t || 'Раздел'),
        )
        .join('') +
      '<span class="slash">/</span><span>' +
      esc(g.t) +
      '</span>';
    const cats = g.sub.filter((i) => data.groups[i]);
    $('.subcats').innerHTML = cats
      .map((k) => groupLink(k, data.groups[k].t))
      .join('');
    const desc = document.querySelector('.inner-lead > p:last-child');
    if (g.desc.length)
      desc.textContent =
        g.desc[0].length < 370
          ? g.desc[0]
          : 'Модели и материалы раздела «' + g.t + '».';
    else desc.textContent = 'Модели и материалы из раздела «' + g.t + '».';
    if (g.pics.length || g.desc.length > 1)
      $('.cat-extra').innerHTML =
        '<details class="complete-terms"><summary>О разделе' +
        arrow +
        '</summary><div class="reading">' +
        g.desc.map((t) => '<p>' + esc(t) + '</p>').join('') +
        '</div><div class="category-media">' +
        g.pics
          .map(
            (m) =>
              '<a class="zoom cat-illustration" data-zoom data-caption="' +
              esc(m.alt) +
              '" href="' +
              m.file +
              '"><img src="' +
              m.file +
              '" width="' +
              m.w +
              '" height="' +
              m.h +
              '" alt="' +
              esc(m.alt) +
              '" loading="lazy"></a>',
          )
          .join('') +
        '</div></details>';
  }
  let found = [],
    shown = 0;
  function card(p) {
    const category = data.groups[p.g[0]]?.t || 'Оборудование',
      url = 'product/' + p.id + '.html';
    const image = p.img
      ? '<a href="' +
        url +
        '" class="card-photo" aria-label="' +
        esc(p.t) +
        '"><img src="' +
        p.img +
        '" width="' +
        p.w +
        '" height="' +
        p.h +
        '" alt="' +
        esc(p.t) +
        '" loading="lazy" decoding="async"></a>'
      : '';
    return (
      '<article class="product-card react">' +
      image +
      '<div class="card-info"><span class="meta">' +
      esc(category) +
      '</span><h3><a href="' +
      url +
      '">' +
      esc(p.t) +
      '</a></h3><p class="card-stock">' +
      esc(p.s) +
      '</p><div class="card-foot"><strong>' +
      money(p.p) +
      '</strong><a class="circle-link" href="' +
      url +
      '" aria-label="Карточка. ' +
      esc(p.t) +
      '">' +
      arrow +
      '</a></div></div></article>'
    );
  }
  function next(shiftFocus = false) {
    const batch = found.slice(shown, shown + 18);
    const firstIndex = shown;
    list.insertAdjacentHTML('beforeend', batch.map(card).join(''));
    shown += batch.length;
    more.hidden = shown >= found.length;
    if (shiftFocus && batch.length)
      list.children[firstIndex]?.querySelector('a')?.focus();
  }
  function refresh(changeURL = false) {
    const q = filterText(search.value);
    found = data.items.filter(
      (p) =>
        (!g || p.g.includes(id)) &&
        (!stock.checked || p.s === 'Есть в наличии') &&
        filterText(p.t + ' ' + p.sku + ' ' + p.id).includes(q),
    );
    shown = 0;
    list.replaceChildren();
    $('.result-count').textContent = 'Найдено позиций — ' + found.length;
    next();
    if (!found.length)
      list.innerHTML =
        '<div class="no-results"><h2>Совпадений нет</h2><p>Измените название модели или откройте весь каталог.</p><a href="catalog.html" class="btn secondary">Сбросить фильтры' +
        arrow +
        '</a></div>';
    if (changeURL) {
      const u = new URL(location.href);
      if (q) u.searchParams.set('q', search.value.trim());
      else u.searchParams.delete('q');
      if (stock.checked) u.searchParams.set('stock', '1');
      else u.searchParams.delete('stock');
      history.replaceState(null, '', u);
    }
  }
  search.addEventListener('input', () => refresh(true));
  stock.addEventListener('change', () => refresh(true));
  more.addEventListener('click', (e) => next(e.detail === 0));
  refresh();
  document.addEventListener('click', (e) => {
    const box = $('.group-picker');
    if (box.open && !box.contains(e.target)) box.open = false;
  });
})();
