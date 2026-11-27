(async () => {
  const { safe, svgArrow } = window.rsh;
  const isProject = !!document.getElementById("projects-app"),
    pageName = isProject ? "projects.html" : "catalog.html";
  const el = document.querySelector("#catalog-app,#projects-app");
  if (!el) return;
  const path = new URLSearchParams(location.search).get("item") || "";
  const fetchJSON = async (name) => {
    const r = await fetch("assets-2a6e5cd63ab6/data/" + name + ".json");
    if (!r.ok) throw new Error(name);
    return r.json();
  };
  const listing = await fetchJSON("catalog-index"),
    map = new Map(listing.cards.map((c) => [c.path, c]));
  const link = (p, mode = pageName) =>
    mode + "?item=" + encodeURIComponent(p).replaceAll("%2F", "/");
  const anchor = (url, text, cls = "text-link") =>
    '<a class="' +
    cls +
    '" href="' +
    safe(url) +
    '">' +
    safe(text) +
    svgArrow +
    "</a>";
  const original = (p) => "https://www.rsholod.ru" + p;
  const root = isProject ? "Объекты" : "Каталог";
  const pathLinks = (v) => {
    let items =
      '<a href="./">Главная</a><span>/</span><a href="' +
      pageName +
      '">' +
      root +
      "</a>";
    if (!isProject && v) {
      const ancestors = [];
      let parent = map.get(v.parent);
      while (parent) {
        ancestors.unshift(parent);
        parent = map.get(parent.parent);
      }
      items += ancestors
        .map(
          (a) =>
            '<span>/</span><a href="' +
            safe(link(a.path)) +
            '">' +
            safe(a.name) +
            "</a>",
        )
        .join("");
    }
    return items;
  };
  const setIntro = (v, title, desc) => {
    document.title = title + " | РосСпецХолод";
    document.querySelector(".intro h1").textContent = title;
    const p = document.querySelector(".intro p");
    p.textContent = desc || "";
    p.hidden = !desc;
    document.querySelector(".bread").innerHTML = pathLinks(v);
    document.querySelector(".intro").classList.add("detail-intro");
  };
  const specSheet = (rows) =>
    '<div class="info-rows">' +
    rows
      .filter((r) => r[0] && r[1])
      .map(
        ([k, v]) =>
          "<div><span>" +
          safe(k) +
          "</span><strong>" +
          safe(v) +
          "</strong></div>",
      )
      .join("") +
    "</div>";
  function techTable(t, i) {
    if (!t.rows?.length) return "";
    const title = t.title || "Технические данные" + (i ? " · " + (i + 1) : "");
    const body = t.rows
      .map(
        (row, j) =>
          "<tr>" +
          row
            .map((v, k) => {
              const cell = t.layout?.[j]?.[k] || [];
              const first =
                  j === 0 &&
                  (cell[0] === "th" || (t.rows.length > 1 && row.length > 2)),
                tag = first || cell[0] === "th" ? "th" : "td";
              return (
                "<" +
                tag +
                (cell[1] > 1 ? ' colspan="' + Number(cell[1]) + '"' : "") +
                (cell[2] > 1 ? ' rowspan="' + Number(cell[2]) + '"' : "") +
                ">" +
                safe(v || "—") +
                "</" +
                tag +
                ">"
              );
            })
            .join("") +
          "</tr>",
      )
      .join("");
    return (
      '<details class="record data-table"' +
      (i === 0 ? " open" : "") +
      "><summary>" +
      safe(title) +
      '<i></i></summary><div class="table-scroll" tabindex="0" role="region" aria-label="' +
      safe(title) +
      '"><table><tbody>' +
      body +
      "</tbody></table></div></details>"
    );
  }
  const artType = (p) =>
    p.includes("spiral")
      ? "spiral"
      : /(plitochn|plitoc)/.test(p)
        ? "plates"
        : /(tonnel|tonneln|iqf|konveyer|asmf|flyuid|kompleksnye-linii)/i.test(p)
          ? "tunnel"
          : "chamber";
  const nextSteps = (p, topic, isWork = false) =>
    '<div class="detail-actions">' +
    anchor(
      "./?topic=" +
        encodeURIComponent(
          "Интересует " + topic + ". Прошу уточнить параметры и комплектацию.",
        ) +
        "#request",
      "Запросить расчёт",
      "btn primary",
    ) +
    anchor(
      original(p),
      isWork ? "Фотоотчёт компании" : "Карточка производителя",
    ) +
    "</div>";
  const norm = (s) =>
    s
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  function entryRow(c, isObj = false) {
    let sub = "";
    if (isObj) {
      sub =
        c.specs.find(
          (row) =>
            [
              "Производительность",
              "Производительность установки",
              "Нагрузка",
              "Температура",
              "Объект",
            ].includes(row[0]) && row[1].length <= 60,
        )?.[1] || "";
    } else {
      sub = c.price || "";
    }
    return (
      '<a class="entry-link" href="' +
      safe(link(c.path, isObj ? "projects.html" : "catalog.html")) +
      '"><span>' +
      safe(c.name || c.title) +
      "</span>" +
      (sub ? "<small>" + safe(sub) + "</small>" : "") +
      svgArrow +
      "</a>"
    );
  }
  function listControl(
    container,
    items,
    placeholder,
    obj = false,
    filters = false,
  ) {
    const query = new URLSearchParams(location.search).get("q") || "";
    const choices = [
      ["", "Все объекты"],
      ["tonnel", "Тоннели"],
      ["spiral", "Спиральные линии"],
      ["plit", "Плиточные аппараты"],
    ];
    container.innerHTML =
      '<div class="search-field"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="1.9"/><path d="m16 16 5 5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg><input type="search" placeholder="' +
      safe(placeholder) +
      '" aria-label="' +
      safe(placeholder) +
      '" value="' +
      safe(query) +
      '"></div>' +
      (filters
        ? '<div class="filter-row" role="group" aria-label="Тип объекта">' +
          choices
            .map(
              ([key, t], i) =>
                '<button type="button" data-filter="' +
                key +
                '" aria-pressed="' +
                (i === 0) +
                '">' +
                t +
                "</button>",
            )
            .join("") +
          "</div>"
        : "") +
      '<p class="result-count" role="status"></p><div class="entries"></div><button type="button" class="load-more">Показать ещё' +
      svgArrow +
      "</button>";
    const input = container.querySelector("input"),
      count = container.querySelector(".result-count"),
      entries = container.querySelector(".entries"),
      more = container.querySelector(".load-more");
    let limit = 18,
      filter = "";
    const searchable = items.map((x) => ({
      entry: x,
      text: norm([x.title, x.name || "", obj ? "" : x.path].join(" ")),
    }));
    function render() {
      const words = norm(input.value).split(" ").filter(Boolean);
      const filtered = searchable
        .filter(
          (o) =>
            (!filter || o.entry.path.includes(filter)) &&
            words.every((w) => o.text.includes(w)),
        )
        .map((o) => o.entry);
      const view = filtered.slice(0, limit);
      count.textContent = filtered.length
        ? "Найдено позиций: " + filtered.length
        : "Совпадений нет. Попробуйте другое название.";
      entries.innerHTML = view.map((c) => entryRow(c, obj)).join("");
      more.hidden = view.length >= filtered.length;
    }
    input.addEventListener("input", () => {
      limit = 18;
      render();
    });
    more.addEventListener("click", () => {
      const prev = limit;
      limit += 24;
      render();
      entries.children[prev]?.focus({ preventScroll: true });
    });
    container.querySelectorAll("[data-filter]").forEach((btn) =>
      btn.addEventListener("click", () => {
        filter = btn.dataset.filter;
        container
          .querySelectorAll("[data-filter]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        limit = 18;
        render();
      }),
    );
    render();
  }
  if (isProject) {
    const projects = await fetchJSON("projects");
    if (path) {
      const p = projects.find((p) => p.path === path);
      if (!p) {
        el.innerHTML = anchor("projects.html", "Вернуться ко всем объектам");
        setIntro(null, "Объект не найден", "");
        return;
      }
      setIntro(null, p.title, p.description || "");
      const related = p.related.filter((v) => map.has(v));
      el.innerHTML =
        '<div class="project-detail"><div><p class="line-label">Паспорт объекта</p><h2>Что установлено</h2>' +
        specSheet(p.specs) +
        '</div><aside class="work-gallery"><div class="report-field"><div class="report-diagram" data-drawing="' +
        artType(p.path) +
        '"></div></div><div class="gallery-copy"><h3>Фото с объекта</h3><p>В галерее производителя ' +
        p.photos +
        " " +
        (p.photos % 10 === 1 && p.photos % 100 !== 11
          ? "фотография"
          : p.photos % 10 >= 2 &&
              p.photos % 10 <= 4 &&
              !(p.photos % 100 >= 12 && p.photos % 100 <= 14)
            ? "фотографии"
            : "фотографий") +
        ".</p>" +
        anchor(original(p.path), "Посмотреть фотоотчёт") +
        "</div></aside></div>" +
        nextSteps(p.path, p.title, true) +
        (related.length
          ? '<div class="related"><h3>Оборудование для этой задачи</h3>' +
            related.map((r) => entryRow(map.get(r))).join("") +
            "</div>"
          : "");
      window.drawSchematics?.(el);
    } else
      listControl(el, projects, "Найти объект или оборудование", true, true);
    return;
  }
  if (!path) {
    const order = [
      "shokovaya-zamorozka",
      "promyshlennoe-oborudovanie",
      "kholodilnye-kamery",
      "kompleksnye-linii",
      "agrokompleks",
      "kholodilnye-sklady",
      "avtomatizatsiya",
      "stroitelstvo",
      "uslugi",
    ];
    const groups = order
      .map((s) => listing.sections["/katalog/" + s + "/"])
      .filter(Boolean);
    groups.push(listing.sections["/shop/"]);
    el.innerHTML =
      '<div class="catalog-groups">' +
      groups
        .map(
          (g) =>
            '<a href="' +
            safe(link(g.path)) +
            '" class="group-card react"><h2>' +
            safe(g.title) +
            "</h2><p>" +
            safe(g.description) +
            "</p>" +
            svgArrow +
            "</a>",
        )
        .join("") +
      '</div><div class="section-head search-intro"><h2>Поиск по каталогу</h2></div><div id="full-list"></div>';
    listControl(
      document.querySelector("#full-list"),
      listing.cards,
      "Название оборудования или модель",
    );
    return;
  }
  const c = map.get(path);
  if (!c) {
    setIntro(null, "Позиция не найдена", "");
    el.innerHTML = anchor("catalog.html", "Вернуться в каталог");
    return;
  }
  const data = (await fetchJSON(c.file))[path] || {},
    children = listing.cards.filter((x) => x.parent === path);
  setIntro(c, c.title, data.description);
  const focusArt = {
    "/katalog/shokovaya-zamorozka/tonnelnye-kamery/": "tunnel",
    "/katalog/shokovaya-zamorozka/plitochnye-skoromorozilnye-apparaty/":
      "plates",
    "/katalog/shokovaya-zamorozka/asmf-flyuidizatsionnye-apparaty/": "fluid",
    "/katalog/shokovaya-zamorozka/spiralnye-konveyery/": "spiral",
  };
  const scopedArt = focusArt[c.path];
  const terms = [data.condition, ...(data.terms || [])].filter(Boolean);
  const info =
    (data.specs?.length ? specSheet(data.specs) : "") +
    (terms.length
      ? '<div class="detail-terms"><h3>Условия и комплектация</h3>' +
        [...new Set(terms)].map((t) => "<p>" + safe(t) + "</p>").join("") +
        "</div>"
      : "");
  let lead =
    '<div class="detail-lead"><div>' +
    (c.price
      ? '<p class="line-label">Цена производителя</p><p class="catalog-price">' +
        safe(c.price) +
        "</p>"
      : "") +
    (c.parent !== "/katalog/"
      ? '<p class="category-context">Раздел: ' +
        safe(map.get(c.parent)?.title || "Оборудование") +
        "</p>"
      : "") +
    nextSteps(path, c.title) +
    "</div>" +
    (scopedArt
      ? '<div class="browse-art react"><img src="assets-2a6e5cd63ab6/art/' +
        scopedArt +
        '.webp" alt="Схема типа оборудования"></div>'
      : "") +
    "</div>";
  const childH = children.length
    ? '<section class="inner-section"><h2>Модели и направления</h2><div id="child-list"></div></section>'
    : "";
  const fullTable = (data.tables || []).map(techTable).join("");
  const priceActions = data.pricesPage
    ? '<div class="price-bridge">' +
      anchor("prices.html", "Цены и комплектации", "btn primary") +
      anchor("./#comparison", "Сравнить мощность") +
      "</div>"
    : "";
  const related = (data.related || [])
    .filter(
      (p) => p !== path && map.has(p) && !children.some((c) => c.path === p),
    )
    .slice(0, 16);
  const topics =
    data.topics?.length && !fullTable && !data.specs?.length && !children.length
      ? '<section class="related topics"><h3>В карточке производителя</h3><ul>' +
        data.topics.map((t) => "<li>" + safe(t) + "</li>").join("") +
        "</ul>" +
        anchor(original(path), "Открыть описание и материалы") +
        "</section>"
      : "";
  el.innerHTML =
    lead +
    priceActions +
    info +
    childH +
    (fullTable
      ? '<section class="inner-section"><h2>Характеристики</h2>' +
        fullTable +
        "</section>"
      : "") +
    topics +
    (related.length
      ? '<section class="related"><h3>Смотрите также</h3>' +
        related.map((p) => entryRow(map.get(p))).join("") +
        "</section>"
      : "");
  if (children.length > 20)
    listControl(
      document.getElementById("child-list"),
      children,
      "Найти в этом разделе",
    );
  else if (children.length)
    document.getElementById("child-list").innerHTML = children
      .map((c) => entryRow(c))
      .join("");
  const displayWork = c.path.startsWith("/katalog/");
  if (displayWork) {
    const works = await fetchJSON("projects");
    let matches = works.filter((p) => p.related.includes(c.path));
    if (!matches.length && c.parent !== "/katalog/")
      matches = works.filter((p) => p.related.includes(c.parent));
    if (matches.length)
      el.insertAdjacentHTML(
        "beforeend",
        '<section class="related"><h3>Объекты этого направления</h3>' +
          matches
            .slice(0, 4)
            .map((p) => entryRow(p, true))
            .join("") +
          anchor("projects.html", "Все объекты") +
          "</section>",
      );
  }
})().catch(() => {
  const el = document.querySelector("#catalog-app,#projects-app");
  if (el)
    el.innerHTML =
      '<p class="load-status">Не удалось открыть данные. Обновите страницу или перейдите в <a href="https://www.rsholod.ru/">каталог производителя</a>.</p>';
});
