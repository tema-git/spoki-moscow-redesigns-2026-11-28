(() => {
  const host = document.querySelector('.compare-live'),
    dlg = document.querySelector('.choice-dialog');
  if (!host || !dlg) return;
  const models = window.PMModels;
  const esc = (value) =>
    String(value).replace(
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
  const edit =
    '<svg class="i" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/></svg>';
  let pair = [models[0].id, models[1].id],
    slot = 0;
  const find = (id) => models.find((x) => x.id === id);
  const fields = [
    ['format', 'Формат'],
    ['speed', 'Скорость, копий/мин'],
    ['dpi', 'Разрешение печати, dpi'],
    ['paper', 'Плотность бумаги, г/м²'],
    ['price', 'Цена по каталогу'],
    ['stock', 'Наличие'],
  ];
  function render() {
    const sides = pair.map(find);
    const tops = sides
      .map(
        (m, i) =>
          '<article class="model-top react"><button type="button" class="switch-model" data-slot="' +
          i +
          '" aria-label="Сменить модель ' +
          esc(m.title) +
          '">' +
          edit +
          'Сменить модель</button><a class="model-photo" href="product/' +
          m.id +
          '.html" aria-label="Карточка ' +
          esc(m.title) +
          '"><img src="' +
          m.photo +
          '" width="' +
          m.aspect[0] +
          '" height="' +
          m.aspect[1] +
          '" loading="lazy" alt="' +
          esc(m.title) +
          '"></a><h3><a href="product/' +
          m.id +
          '.html">' +
          esc(m.title) +
          '</a></h3></article>',
      )
      .join('');
    const rows = fields
      .map(
        ([key, label]) =>
          '<tr><th scope="row">' +
          label +
          '</th>' +
          sides.map((m) => '<td>' + esc(m[key]) + '</td>').join('') +
          '</tr>',
      )
      .join('');
    const ctas = sides
      .map(
        (m) =>
          '<a class="btn primary" href="contacts.html?model=' +
          m.id +
          '#request" aria-label="В заявку. ' +
          esc(m.title) +
          '">В заявку' +
          arrow +
          '</a>',
      )
      .join('');
    host.innerHTML =
      '<div class="compare-heads"><div class="compare-symbol" aria-hidden="true"><i></i><i></i><i></i></div>' +
      tops +
      '</div><table class="compare-table"><caption class="sr">Сравнение выбранных ризографов</caption><thead class="sr"><tr><th>Характеристика</th>' +
      sides.map((m) => '<th scope="col">' + esc(m.title) + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows +
      '</tbody></table><div class="compare-cta"><span></span>' +
      ctas +
      '</div>';
  }
  host.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-slot]');
    if (!trigger) return;
    slot = Number(trigger.dataset.slot);
    dlg.querySelector('.model-options').innerHTML = models
      .map(
        (m) =>
          '<label><input type="radio" name="model" value="' +
          m.id +
          '" ' +
          (m.id === pair[slot] ? 'checked' : '') +
          '><span><b>' +
          esc(m.title) +
          '</b><small>' +
          esc(m.format) +
          ' · ' +
          esc(m.price) +
          '</small></span></label>',
      )
      .join('');
    dlg.showModal();
    dlg.querySelector('input:checked').focus();
  });
  dlg.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = dlg.querySelector('input:checked').value;
    if (v === pair[1 - slot]) pair[1 - slot] = pair[slot];
    pair[slot] = v;
    dlg.close();
    render();
    host
      .querySelector('[data-slot="' + slot + '"]')
      .focus({ preventScroll: true });
  });
  document
    .querySelector('[data-reset-compare]')
    .addEventListener('click', () => {
      pair = [models[0].id, models[1].id];
      render();
    });
  render();
})();
