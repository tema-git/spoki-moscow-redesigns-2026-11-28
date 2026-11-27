const stage = document.querySelector(".model-wrap");
const canvas = document.getElementById("hero-model");
const cutButton = document.getElementById("cutaway");
const preference = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
if (stage && canvas) {
  let model,
    drawFrame = 0,
    visible = true,
    dragOrigin = null,
    lastDrag = null;
  let yaw = 0,
    tilt = 0,
    cut = 0,
    targetX = 0,
    targetY = 0,
    cutOn = false,
    scrollPart = 0;
  const render = () => {
    drawFrame = 0;
    if (!visible && model) return;
    const x = preference.matches ? 0 : targetX;
    const y = preference.matches ? 0 : targetY;
    const open = cutOn ? 1 : preference.matches ? 0 : scrollPart * 0.74;
    const gain = preference.matches ? 1 : 0.22;
    yaw += (x - yaw) * gain;
    tilt += (y - tilt) * gain;
    cut += (open - cut) * gain;
    if (model) {
      model.draw(yaw, tilt, cut);
      stage.classList.add("model-on");
    } else {
      stage.style.setProperty("--ry", yaw * 9 + "deg");
      stage.style.setProperty("--rise", -cut * 9 + "px");
    }
    if (Math.abs(x - yaw) + Math.abs(y - tilt) + Math.abs(cut - open) > 0.015)
      requestDraw();
  };
  function requestDraw() {
    if (!drawFrame && visible) drawFrame = requestAnimationFrame(render);
  }
  function scrollInput() {
    const box = document.querySelector(".hero").getBoundingClientRect();
    scrollPart = clamp(-box.top / (box.height * 0.68), 0, 1);
    requestDraw();
  }
  function track(e) {
    if (
      preference.matches ||
      (e.pointerType !== "mouse" && dragOrigin === null)
    )
      return;
    const r = stage.getBoundingClientRect();
    if (dragOrigin) {
      const dx = e.clientX - dragOrigin.x,
        dy = e.clientY - dragOrigin.y;
      if (Math.abs(dy) > Math.abs(dx) * 1.3 && e.pointerType !== "mouse")
        return;
      targetX = clamp(lastDrag.x + (dx / r.width) * 4, -1, 1);
      targetY = clamp(lastDrag.y - (dy / r.height) * 1.3, -1, 1);
    } else {
      targetX = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      targetY = clamp(0.9 - ((e.clientY - r.top) / r.height) * 1.8, -1, 1);
    }
    requestDraw();
  }
  canvas.addEventListener("pointermove", track);
  canvas.addEventListener("pointerdown", (e) => {
    if (preference.matches) return;
    dragOrigin = { x: e.clientX, y: e.clientY };
    lastDrag = { x: targetX, y: targetY };
    if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
  });
  function endDrag() {
    dragOrigin = null;
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse" && !dragOrigin) {
      targetX = targetY = 0;
      requestDraw();
    }
  });
  canvas.addEventListener("keydown", (e) => {
    const deltas = {
      ArrowLeft: [-0.32, 0],
      ArrowRight: [0.32, 0],
      ArrowUp: [0, 0.3],
      ArrowDown: [0, -0.3],
      Home: [-targetX, -targetY],
    };
    if (!deltas[e.key]) return;
    e.preventDefault();
    targetX = clamp(targetX + deltas[e.key][0], -1, 1);
    targetY = clamp(targetY + deltas[e.key][1], -1, 1);
    requestDraw();
  });
  cutButton.addEventListener("click", () => {
    cutOn = !cutOn;
    cutButton.setAttribute("aria-pressed", String(cutOn));
    cutButton.querySelector("span").textContent = cutOn
      ? "Закрыть разрез"
      : "В разрезе";
    if (!model) {
      stage.querySelector(".model-poster").src = cutOn
        ? "assets-2a6e5cd63ab6/art/hero-open.webp"
        : "assets-2a6e5cd63ab6/art/hero-closed.webp";
    }
    requestDraw();
  });
  const observer = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible) scrollInput();
    },
    { rootMargin: "65px" },
  );
  observer.observe(stage);
  new ResizeObserver(requestDraw).observe(stage);
  preference.addEventListener("change", requestDraw);
  window.addEventListener(
    "scroll",
    () => {
      if (visible) scrollInput();
    },
    { passive: true },
  );
  scrollInput();
  try {
    const { mountMachine } = await import("./machine.js");
    model = mountMachine(canvas);
    requestDraw();
  } catch {
    stage.classList.add("static-model");
    requestDraw();
  }
}
