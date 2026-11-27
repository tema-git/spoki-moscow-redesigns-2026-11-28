(async () => {
  const { safe, svgArrow } = window.rsh;
  const response = await fetch("assets-2a6e5cd63ab6/data/selection.json");
  if (!response.ok) throw new Error("Прайс не загрузился");
  const { configurations: spec, typePrices: rates } = await response.json();
  const num = (n) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(n);
  const amount = (c) =>
    c.dailyKgMin === c.dailyKgMax
      ? num(c.dailyKgMax)
      : num(c.dailyKgMin) + "–" + num(c.dailyKgMax);
  const price = (n) => num(n) + " ₽";
  const temp = (t) => t.replaceAll("-", "−").replace("/", "…");
  const details = (c) => [
    ["Масса продукта за сутки", amount(c) + " кг"],
    ["Загрузка за цикл", num(c.cycleKg) + " кг"],
    ["Мощность", num(c.powerKw) + " кВт"],
    ["Диапазон температур", temp(c.temperatureRange)],
    ["Гастроёмкости и тележки", c.trays || "В таблице не указаны"],
    ["Габариты Ш × Г × В в прайсе", c.dimensionsAsPrinted],
    ["Суточный расход в единицах прайса", c.dailyEnergyAsPrinted],
    ["Цена исполнения", price(c.priceRub)],
  ];
  const q = document.querySelector("#compare-tool");
  if (q) {
    const defaults = [4, 5],
      values = [...defaults],
      letters = ["А", "Б"],
      pickers = [...q.querySelectorAll(".pick")];
    const chevron =
      '<svg class="chev" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 6 5 5 5-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    let active = -1;
    function close(restore = false) {
      if (active < 0) return;
      const el = pickers[active];
      el.querySelector(".pick-options").hidden = true;
      const btn = el.querySelector("button");
      btn.setAttribute("aria-expanded", "false");
      active = -1;
      if (restore) btn.focus({ preventScroll: true });
    }
    function open(i) {
      close(false);
      const el = pickers[i],
        list = el.querySelector(".pick-options"),
        btn = el.querySelector("button");
      active = i;
      const r = btn.getBoundingClientRect(),
        topBar = document.querySelector(".top").offsetHeight;
      const below = innerHeight - r.bottom - 12,
        above = el.getBoundingClientRect().top - topBar - 9;
      const opensUp = below < Math.min(270, above) && above > 115;
      list.classList.toggle("above", opensUp);
      list.style.maxHeight =
        Math.max(78, Math.min(280, opensUp ? above : below)) + "px";
      list.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      const choice = list.children[values[i]];
      choice.focus({ preventScroll: true });
      list.scrollTop =
        choice.offsetTop - (list.clientHeight - choice.offsetHeight) / 2;
      if (
        choice.offsetTop < list.scrollTop ||
        choice.offsetTop + choice.offsetHeight >
          list.scrollTop + list.clientHeight
      )
        list.scrollTop = choice.offsetTop - list.clientHeight / 2;
    }
    function render() {
      const cs = values.map((i) => spec[i]),
        div = document.querySelector("#comparison-rows");
      const rows = [
        ["Тип установки", ...cs.map((c) => safe(c.type))],
        ["Загрузка за цикл", ...cs.map((c) => num(c.cycleKg) + " кг")],
        [
          "Мощность",
          ...cs.map(
            (c) =>
              num(c.powerKw) +
              ' кВт<span class="meter" aria-hidden="true"><i style="width:' +
              (100 * c.powerKw) / Math.max(...cs.map((s) => s.powerKw)) +
              '%"></i></span>',
          ),
        ],
        [
          "Рабочие температуры",
          ...cs.map((c) => safe(temp(c.temperatureRange))),
        ],
        [
          "Гастроёмкости / тележки",
          ...cs.map((c) => safe(c.trays || "В прайсе не указаны")),
        ],
        ["Цена по прайсу", ...cs.map((c) => price(c.priceRub))],
      ];
      div.innerHTML = rows
        .map(
          ([t, a, b]) =>
            '<div class="compare-row' +
            (t === "Мощность" ? " power" : "") +
            '"><span>' +
            t +
            "</span><strong>" +
            a +
            "</strong><strong>" +
            b +
            "</strong></div>",
        )
        .join("");
      pickers.forEach((el, i) => {
        el.querySelector(".picked").textContent = amount(cs[i]) + " кг";
        [...el.querySelectorAll("[role=option]")].forEach((x, j) =>
          x.setAttribute("aria-selected", String(values[i] === j)),
        );
      });
    }
    pickers.forEach((el, i) => {
      const listId = "choices-" + i,
        labelId = "label-" + i,
        valueId = "picked-" + i;
      el.innerHTML =
        '<span class="pick-label" id="' +
        labelId +
        '">Установка ' +
        letters[i] +
        '</span><button class="pick-toggle" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="' +
        listId +
        '" aria-labelledby="' +
        labelId +
        " " +
        valueId +
        '"><span class="picked" id="' +
        valueId +
        '"></span>' +
        chevron +
        '</button><div class="pick-options" role="listbox" id="' +
        listId +
        '" aria-label="Суточная загрузка установки ' +
        letters[i] +
        '" hidden>' +
        spec
          .map(
            (c, j) =>
              '<div role="option" tabindex="-1" data-option="' +
              j +
              '">' +
              amount(c) +
              " кг</div>",
          )
          .join("") +
        "</div>";
      const btn = el.querySelector("button"),
        list = el.querySelector(".pick-options");
      btn.addEventListener("click", () =>
        active === i ? close(true) : open(i),
      );
      btn.addEventListener("keydown", (e) => {
        if (["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          open(i);
        }
      });
      function choose(j) {
        values[i] = j;
        render();
        close(true);
      }
      list.addEventListener("click", (e) => {
        const el = e.target.closest("[data-option]");
        if (el) choose(Number(el.dataset.option));
      });
      list.addEventListener("keydown", (e) => {
        const j = Number(document.activeElement.dataset.option ?? values[i]);
        if (e.key === "Escape") {
          e.preventDefault();
          close(true);
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          choose(j);
          return;
        }
        if (e.key === "Tab") {
          close(true);
          return;
        }
        let next;
        if (e.key === "ArrowDown") next = Math.min(spec.length - 1, j + 1);
        else if (e.key === "ArrowUp") next = Math.max(0, j - 1);
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = spec.length - 1;
        else return;
        e.preventDefault();
        list.children[next].focus({ preventScroll: true });
        const opt = list.children[next];
        if (opt.offsetTop < list.scrollTop) list.scrollTop = opt.offsetTop;
        else if (
          opt.offsetTop + opt.offsetHeight >
          list.scrollTop + list.clientHeight
        )
          list.scrollTop = opt.offsetTop + opt.offsetHeight - list.clientHeight;
      });
    });
    document.addEventListener("pointerdown", (e) => {
      if (active >= 0 && !pickers[active].contains(e.target)) close(false);
    });
    window.addEventListener("resize", () => close(false));
    document.getElementById("reset-compare").addEventListener("click", () => {
      close(false);
      values.splice(0, 2, ...defaults);
      render();
    });
    document.getElementById("transfer").addEventListener("click", () => {
      const lines = values.map((v, i) => {
        const c = spec[v];
        return (
          "Установка " +
          letters[i] +
          " — " +
          c.type.toLowerCase() +
          ", " +
          amount(c) +
          " кг/сутки, " +
          num(c.powerKw) +
          " кВт, " +
          num(c.cycleKg) +
          " кг/цикл. Цена по таблице " +
          price(c.priceRub) +
          "."
        );
      });
      document.dispatchEvent(
        new CustomEvent("rsh-topic", {
          detail:
            "Прошу подобрать оборудование и уточнить комплектацию.\n" +
            lines.join("\n"),
        }),
      );
    });
    render();
  }
  const rateList = document.querySelector("#rate-list");
  if (!rateList) return;
  rateList.innerHTML = ["Промышленные системы", "Коммерческие системы"]
    .map(
      (group, gi) =>
        (gi ? '<h3 class="subhead">' + group + "</h3>" : "") +
        rates
          .filter((r) => r.group === group)
          .map(
            (r) =>
              '<div class="rate"><div><h3>' +
              safe(r.type) +
              "</h3>" +
              (r.performance ? "<p>" + safe(r.performance) + "</p>" : "") +
              '</div><span class="rate-value">от ' +
              price(r.priceFromRub) +
              "</span></div>",
          )
          .join(""),
    )
    .join("");
  document.getElementById("all-specs").innerHTML = spec
    .map(
      (c, i) =>
        '<details class="record installation"><summary><span>' +
        safe(c.type) +
        "<small>" +
        amount(c) +
        " кг/сутки</small></span><strong>" +
        price(c.priceRub) +
        '</strong><i></i></summary><div class="info-rows">' +
        details(c)
          .map(
            ([t, v]) =>
              "<div><span>" +
              safe(t) +
              "</span><strong>" +
              safe(v) +
              "</strong></div>",
          )
          .join("") +
        '<p class="unit-note">В исходной таблице габариты подписаны в сантиметрах, а суточный расход — в кВт/ч. Единицы следует уточнить у производителя при расчёте.</p><a class="text-link" href="./?topic=' +
        encodeURIComponent(
          "Интересует " +
            c.type.toLowerCase() +
            " на " +
            amount(c) +
            " кг/сутки, " +
            num(c.powerKw) +
            " кВт.",
        ) +
        '#request">Запросить расчёт' +
        svgArrow +
        "</a></div></details>",
    )
    .join("");
})().catch(() => {
  const node =
    document.getElementById("comparison-rows") ||
    document.getElementById("rate-list");
  if (node)
    node.innerHTML =
      '<p class="load-status">Прайс можно открыть <a href="https://www.rsholod.ru/katalog/shokovaya-zamorozka/sistemy/">на сайте производителя</a>.</p>';
});
