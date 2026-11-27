(() => {
  const safe = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const svgArrow =
    '<svg class="arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 12h14.25m-6-6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  window.rsh = { safe, svgArrow };
  const menu = document.querySelector(".menu-btn"),
    nav = document.querySelector(".mobile-nav");
  function closeMenu(restore) {
    if (nav.hidden) return;
    nav.hidden = true;
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Открыть меню");
    if (restore) menu.focus();
  }
  menu.addEventListener("click", () => {
    if (!nav.hidden) {
      closeMenu(false);
      return;
    }
    nav.hidden = false;
    menu.setAttribute("aria-expanded", "true");
    menu.setAttribute("aria-label", "Закрыть меню");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !nav.hidden) {
      e.preventDefault();
      closeMenu(true);
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".top") || e.target.closest(".top a"))
      closeMenu(false);
  });
  document.querySelector(".top").addEventListener("focusout", (e) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
      closeMenu(false);
  });
  matchMedia("(min-width:1101px)").addEventListener("change", () =>
    closeMenu(false),
  );
  const pointer = matchMedia("(pointer:fine)"),
    reduced = matchMedia("(prefers-reduced-motion:reduce)");
  let frame = 0,
    event = null,
    lastRegion = null;
  function clear(el) {
    if (!el) return;
    for (const k of ["--px", "--py", "--dx", "--dy", "--mx", "--my"])
      el.style.removeProperty(k);
  }
  function paint() {
    frame = 0;
    if (!event || !pointer.matches || reduced.matches) return;
    const reg = event.target.closest?.(".react,.contact-nav");
    if (reg !== lastRegion) {
      clear(lastRegion);
      lastRegion = reg;
    }
    if (!reg) return;
    const r = reg.getBoundingClientRect(),
      x = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)),
      y = Math.max(0, Math.min(1, (event.clientY - r.top) / r.height));
    reg.style.setProperty("--px", (x * 100).toFixed(1) + "%");
    reg.style.setProperty("--py", (y * 100).toFixed(1) + "%");
    reg.style.setProperty("--dx", ((x - 0.5) * 13).toFixed(1) + "px");
    reg.style.setProperty("--dy", ((y - 0.5) * 10).toFixed(1) + "px");
    if (reg.classList.contains("contact-nav")) {
      reg.style.setProperty("--mx", ((x - 0.5) * 5).toFixed(1) + "px");
      reg.style.setProperty("--my", ((y - 0.5) * 4).toFixed(1) + "px");
    }
  }
  document.addEventListener(
    "pointermove",
    (e) => {
      event = e;
      if (
        !frame &&
        e.pointerType === "mouse" &&
        pointer.matches &&
        !reduced.matches
      )
        frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );
  document.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget) {
      clear(lastRegion);
      lastRegion = null;
    }
  });
  reduced.addEventListener("change", () => clear(lastRegion));
  const form = document.querySelector("#request-form");
  if (!form) return;
  const [name, how, task] = ["name", "contact", "task"].map(
      (id) => form.elements[id],
    ),
    done = document.querySelector(".form-done");
  function error(field, msg) {
    field.setAttribute("aria-invalid", String(Boolean(msg)));
    document.getElementById("error-" + field.name).textContent = msg;
  }
  function validateName() {
    return name.value.trim().length >= 2 && /[\p{L}]/u.test(name.value);
  }
  function validateContact() {
    const s = how.value.trim();
    return (
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ||
      (/^\+?[\d()\s.-]+$/.test(s) &&
        s.replace(/\D/g, "").length >= 10 &&
        s.replace(/\D/g, "").length <= 15)
    );
  }
  function showForm() {
    done.hidden = true;
    form.hidden = false;
  }
  function selectTopic(text, focus = true) {
    showForm();
    task.value = text.slice(0, 1400);
    if (focus) requestAnimationFrame(() => name.focus({ preventScroll: true }));
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const goodName = validateName(),
      goodContact = validateContact();
    error(name, goodName ? "" : "Укажите имя для обращения.");
    error(
      how,
      goodContact
        ? ""
        : "Введите телефон с кодом города или электронную почту.",
    );
    if (!goodName || !goodContact) {
      (goodName ? how : name).focus();
      return;
    }
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });
  form.querySelector("fieldset").disabled = false;
  form.querySelector("[type=submit]").disabled = false;
  name.addEventListener("input", () => {
    if (name.getAttribute("aria-invalid") === "true" && validateName())
      error(name, "");
  });
  how.addEventListener("input", () => {
    if (how.getAttribute("aria-invalid") === "true" && validateContact())
      error(how, "");
  });
  document.querySelector("#repeat-form").addEventListener("click", () => {
    form.reset();
    error(name, "");
    error(how, "");
    showForm();
    name.focus();
  });
  document.addEventListener("rsh-topic", (e) => {
    selectTopic(e.detail);
    location.hash = "request";
    document.getElementById("request").scrollIntoView();
  });
  const fromURL = new URLSearchParams(location.search).get("topic");
  if (fromURL) selectTopic(fromURL, false);
})();
