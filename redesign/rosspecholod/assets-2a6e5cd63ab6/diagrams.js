(() => {
  const rect = (x, y, w, h, fill, extra = "") =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    fill +
    '" ' +
    extra +
    "/>";
  const line = (x1, y1, x2, y2, color, width = 2, extra = "") =>
    '<path d="M' +
    x1 +
    " " +
    y1 +
    "L" +
    x2 +
    " " +
    y2 +
    '" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '" fill="none" ' +
    extra +
    "/>";
  const circle = (cx, cy, r, fill, extra = "") =>
    '<circle cx="' +
    cx +
    '" cy="' +
    cy +
    '" r="' +
    r +
    '" fill="' +
    fill +
    '" ' +
    extra +
    "/>";
  const outline = "#a1d3e2",
    shade = "#397d9a",
    light = "#d7eef6",
    blue = "#255c78";
  function rotor(cx, cy, r, i) {
    let blades = "";
    for (let n = 0; n < 6; n++)
      blades +=
        '<path transform="rotate(' +
        n * 60 +
        ')" d="M0 0Q-9 -12 0 -' +
        (r - 3) +
        "Q15 -" +
        (r - 6) +
        ' 7 -4Z" fill="' +
        shade +
        '" stroke="' +
        outline +
        '" stroke-width=".7"/>';
    return (
      '<g transform="translate(' +
      cx +
      " " +
      cy +
      ')">' +
      circle(0, 0, r, blue, 'stroke="' + outline + '" stroke-width="1.8"') +
      '<g class="rotor" data-rotor="' +
      i +
      '">' +
      blades +
      "</g>" +
      circle(0, 0, r * 0.125, light) +
      "</g>"
    );
  }
  function mechanism(kind) {
    let a = "";
    if (kind === "spiral") {
      for (let t = 0; t < 4; t++) {
        let x = 28 + t * 57;
        a += rect(
          x,
          37,
          49,
          87,
          "none",
          'stroke="' + outline + '" stroke-width="1.4"',
        );
        for (let q = 0; q < 10; q++)
          a +=
            '<ellipse cx="' +
            (x + 24.5) +
            '" cy="' +
            (49 + q * 7.1) +
            '" rx="21.8" ry="4.1" fill="none" stroke="' +
            outline +
            '" stroke-width="1.05"/>';
        a +=
          line(x + 24, 39, x + 24, 122, shade, 1) +
          line(x + 6, 124, x + 6, 133, light) +
          line(x + 42, 124, x + 42, 133, light);
      }
    } else if (kind === "plates") {
      a +=
        rect(39, 107, 182, 11, shade, 'stroke="' + outline + '"') +
        rect(36, 39, 188, 8, blue, 'stroke="' + outline + '"');
      for (let i = 0; i < 10; i++)
        a += rect(52, 52 + i * 5.5, 156, 2.3, i % 2 ? outline : light);
      for (const x of [44, 212])
        a +=
          rect(x, 36, 4, 77, light) +
          rect(x - 2, 72, 8, 39, shade) +
          rect(x - 2, 117, 7, 16, outline);
      a += line(47, 135, 217, 135, shade, 1);
    } else if (kind === "chamber") {
      a +=
        rect(
          39,
          44,
          181,
          81,
          blue,
          'stroke="' + outline + '" stroke-width="2"',
        ) +
        rect(53, 53, 67, 71, shade, 'stroke="' + light + '"') +
        line(111, 86, 111, 96, light, 3) +
        rotor(174, 73, 21, 0);
      for (let i = 0; i < 4; i++)
        a += line(135, 105 + i * 4, 207, 105 + i * 4, outline, 1);
    } else {
      a +=
        rect(10, 105, 241, 7, shade, 'stroke="' + outline + '"') +
        rect(
          47,
          53,
          158,
          51,
          blue,
          'stroke="' + outline + '" stroke-width="2"',
        ) +
        rect(44, 47, 164, 7, shade, 'stroke="' + outline + '"');
      a += rotor(95, 77, 16, 0) + rotor(146, 77, 16, 1);
      for (const x of [20, 64, 141, 196, 240])
        a +=
          rect(x, 113, 4, 20, outline) + line(x - 3, 134, x + 8, 134, shade, 2);
      for (let i = 0; i < 28; i++)
        a += line(13 + i * 8.5, 106, 13 + i * 8.5, 110, light, 1);
      a +=
        rect(180, 63, 17, 27, shade, 'stroke="' + light + '"') +
        rect(183, 67, 11, 6, blue);
    }
    return a;
  }
  function reports(scope = document) {
    scope.querySelectorAll("[data-drawing]:not([data-built])").forEach((el) => {
      el.dataset.built = "yes";
      el.innerHTML =
        '<svg viewBox="0 20 263 128" aria-hidden="true"><g class="drawing-art">' +
        mechanism(el.dataset.drawing) +
        "</g></svg>";
    });
  }
  window.drawSchematics = reports;
  reports();
  const target = document.querySelector("#line-scene");
  if (!target) return;
  let art = "";
  art +=
    rect(
      86,
      145,
      522,
      16,
      "#386d86",
      'rx="7" stroke="#b1dfed" stroke-width="2"',
    ) +
    rect(166, 55, 345, 88, "#154059", 'stroke="#a8d7e5" stroke-width="2"') +
    rect(160, 49, 358, 8, "#5895ad", 'stroke="#c9eaf4" stroke-width="1.4"');
  for (let i = 0; i < 16; i++)
    art += line(176 + i * 21, 61, 176 + i * 21, 129, "#386881", 1);
  art += rotor(243, 88, 25, 0) + rotor(344, 88, 25, 1) + rotor(445, 88, 25, 2);
  let jets = "";
  for (let i = 0; i < 10; i++) {
    const x = 205 + i * 30;
    jets +=
      '<path d="M' +
      x +
      ' 109q11 9 0 20t-2 14" fill="none" stroke="#80e2fa" stroke-width="2.2" stroke-dasharray="5 5"/>';
  }
  art += '<g id="jets">' + jets + "</g>";
  for (const x of [102, 176, 304, 446, 505, 588])
    art += rect(x, 161, 5, 39, outline) + line(x - 4, 201, x + 9, 201, outline);
  art += line(78, 207, 619, 207, "#45718b", 1);
  let slats = "";
  for (let i = 0; i < 65; i++)
    slats += line(83 + i * 8.1, 148, 83 + i * 8.1, 157, "#91b5c7", 1.6);
  art +=
    '<defs><clipPath id="railsclip"><rect x="90" y="145" width="515" height="17"/></clipPath></defs><g clip-path="url(#railsclip)"><g id="slats">' +
    slats +
    "</g></g>";
  let fruit = "";
  for (const [x, y, r] of [
    [-16, 137, 6.5],
    [-8, 134, 7],
    [0, 138, 6.2],
    [11, 134, 7],
    [19, 139, 5],
    [-2, 127, 6],
    [7, 126, 6],
  ])
    fruit +=
      circle(x, y, r, "currentColor") +
      circle(x - 1.5, y - 1.8, r * 0.26, "#fff", 'opacity=".42"');
  art += '<g id="moving-product">' + fruit + "</g>";
  target.innerHTML =
    '<svg viewBox="64 34 570 195" role="img" aria-label="Подача продукта на ленту, охлаждение воздухом в тоннеле и выход замороженной партии">' +
    art +
    "</svg>";
  const sticky = document.querySelector(".process-track"),
    section = document.querySelector(".process-section"),
    fruitEl = target.querySelector("#moving-product"),
    jetsEl = target.querySelector("#jets"),
    slatsEl = target.querySelector("#slats"),
    rotors = target.querySelectorAll(".rotor"),
    steps = section.querySelectorAll(".stage"),
    progressBar = section.querySelector(".line-progress i");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let queued = false,
    inView = false;
  function draw() {
    queued = false;
    const box = sticky.getBoundingClientRect();
    const p = Math.min(
      1,
      Math.max(
        0,
        (innerHeight * 0.85 - box.top) / (box.height + innerHeight * 0.12),
      ),
    );
    const v = reduced.matches ? 0.53 : p;
    const x = 102 + v * 484,
      freeze = Math.min(1, Math.max(0, (v - 0.25) / 0.56));
    const color = (a, b) => Math.round(a + (b - a) * freeze);
    fruitEl.setAttribute("transform", "translate(" + x.toFixed(2) + " 0)");
    fruitEl.style.color =
      "rgb(" +
      color(222, 167) +
      "," +
      color(62, 211) +
      "," +
      color(83, 229) +
      ")";
    rotors.forEach((r, i) =>
      r.setAttribute(
        "transform",
        "rotate(" + (v * 420 + i * 13).toFixed(2) + ")",
      ),
    );
    jetsEl.style.opacity = String(0.23 + 0.74 * Math.sin(v * Math.PI));
    jetsEl.setAttribute("stroke-dashoffset", String(-v * 58));
    slatsEl.setAttribute(
      "transform",
      "translate(" + ((v * 110) % 8.1).toFixed(2) + " 0)",
    );
    progressBar.style.transform = "scaleX(" + v + ")";
    const active = Math.min(2, Math.floor(p * 3));
    steps.forEach((s, i) =>
      s.classList.toggle("current", reduced.matches || i === active),
    );
    section.dataset.progress = v.toFixed(4);
  }
  function request() {
    if (inView && !queued) {
      queued = true;
      requestAnimationFrame(draw);
    }
  }
  const io = new IntersectionObserver(
    ([e]) => {
      inView = e.isIntersecting;
      if (inView) request();
    },
    { rootMargin: "170px" },
  );
  io.observe(section);
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  reduced.addEventListener("change", request);
  draw();
})();
