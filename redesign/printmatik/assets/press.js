import * as T from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const stage = document.querySelector('.press-stage');
const canvas = stage?.querySelector('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let renderer;
function activatePress() {
  if (!canvas || renderer || reduced.matches) return;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: location.search === '?poster',
    });
    mountPress(renderer);
  } catch {
    /* The first-paint illustration remains available. */
  }
}
activatePress();
reduced.addEventListener('change', activatePress);

function mountPress(renderer) {
  const scene = new T.Scene();
  const assembly = new T.Group();
  scene.add(assembly);
  const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.01, 60);
  const surfaces = new Map();
  const geometries = new Map();
  function finish(color, metal = 0, rough = 0.62) {
    const id = color + '/' + metal + '/' + rough;
    if (!surfaces.has(id))
      surfaces.set(
        id,
        new T.MeshStandardMaterial({
          color,
          metalness: metal,
          roughness: rough,
        }),
      );
    return surfaces.get(id);
  }
  function box(group, x, y, z, w, h, d, color, bevel = 0.018) {
    const key = [w, h, d, bevel].join('|');
    if (!geometries.has(key))
      geometries.set(
        key,
        bevel
          ? new RoundedBoxGeometry(
              w,
              h,
              d,
              2,
              Math.min(bevel, w / 4, h / 4, d / 4),
            )
          : new T.BoxGeometry(w, h, d),
      );
    const obj = new T.Mesh(
      geometries.get(key),
      typeof color === 'string' ? finish(color) : color,
    );
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function roller(group, x, y, z, r, len, color, axis = 'z') {
    const k = [r, len].join('|');
    if (!geometries.has(k))
      geometries.set(k, new T.CylinderGeometry(r, r, len, 20));
    const mesh = new T.Mesh(geometries.get(k), finish(color));
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function spriteCanvas(
    group,
    x,
    y,
    z,
    w,
    h,
    width,
    height,
    painter,
    rx = 0,
    ry = 0,
  ) {
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    painter(sheet.getContext('2d'), width, height);
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    group.add(mesh);
    return mesh;
  }
  const shell = '#e0dfdc',
    front = '#dededb',
    side = '#c6c7c6',
    light = '#eeedeb',
    seam = '#4c5053',
    graphite = '#22272a',
    rail = '#424a4d',
    blue = '#426c8c';
  // Swivelling casters and two doors under the printer's dark structural rail.
  for (const x of [-0.81, 0.81])
    for (const z of [-0.53, 0.55]) {
      box(assembly, x, 0.2, z, 0.15, 0.19, 0.14, seam, 0.028);
      roller(assembly, x, 0.115, z, 0.105, 0.13, graphite, 'x');
      roller(assembly, x + 0.061, 0.115, z, 0.044, 0.018, '#83898a', 'x');
    }
  box(assembly, 0, 0.68, 0, 1.98, 0.87, 1.44, side, 0.045);
  box(assembly, 0, 0.71, 0.719, 1.96, 0.83, 0.028, seam, 0.005);
  for (const x of [-0.488, 0.488]) {
    box(assembly, x, 0.715, 0.745, 0.966, 0.81, 0.045, shell, 0.012);
    for (let i = 0; i < 9; i++)
      box(
        assembly,
        x,
        0.39 + i * 0.075,
        0.769,
        0.932,
        0.005,
        0.005,
        '#c6c8c8',
        0,
      );
    box(assembly, x, 0.992, 0.77, 0.21, 0.021, 0.009, '#a2a7a7', 0.004);
  }
  box(assembly, 0, 1.149, 0, 1.83, 0.13, 1.31, graphite, 0.026);
  box(assembly, 0, 1.31, 0, 2.07, 0.205, 1.54, side, 0.04);
  box(assembly, 0, 1.322, 0.773, 2.03, 0.17, 0.026, front, 0.016);
  // The platen, ink-drum door, pull handle and side exhaust.
  box(assembly, 0, 2.038, -0.015, 2.02, 1.31, 1.48, seam, 0.052);
  box(assembly, 0.003, 2.029, 0.01, 2.06, 1.27, 1.48, side, 0.043);
  box(assembly, -0.795, 2.042, 0.756, 0.43, 1.252, 0.08, light, 0.025);
  box(assembly, 0.234, 2.042, 0.759, 1.58, 1.252, 0.086, front, 0.027);
  box(assembly, -0.553, 2.046, 0.81, 0.022, 0.31, 0.012, '#909393', 0.005);
  for (let i = 0; i < 13; i++)
    box(
      assembly,
      1.036,
      2.28 - i * 0.034,
      -0.32,
      0.013,
      0.014,
      0.48,
      '#898f90',
      0.004,
    );
  box(assembly, 1.036, 1.53, 0.34, 0.012, 0.175, 0.22, '#b5b8b6', 0.006);
  for (const z of [-0.58, 0.63])
    for (const y of [1.49, 2.57])
      roller(assembly, 1.04, y, z, 0.018, 0.012, '#969a99', 'x');
  spriteCanvas(assembly, 0.25, 2.4, 0.807, 0.44, 0.124, 320, 90, (c) => {
    c.fillStyle = '#363a3b';
    c.font = '800 62px Arial';
    c.fillText('RISO', 37, 65);
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(15, 46, 10, 18, 0.5, 0, 2 * Math.PI);
    c.strokeStyle = '#363a3b';
    c.stroke();
  });
  spriteCanvas(assembly, 0.72, 1.324, 0.79, 0.47, 0.092, 450, 90, (c, w, h) => {
    c.fillStyle = '#d49033';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'white';
    c.font = 'italic bold 52px Arial';
    c.fillText('SF 5030', 32, 64);
  });
  box(assembly, 0, 2.726, 0, 2.1, 0.14, 1.56, light, 0.045);
  box(assembly, 0, 2.806, -0.12, 1.95, 0.043, 1.18, '#757d80', 0.022);
  box(assembly, 0, 2.835, -0.12, 1.78, 0.024, 1.03, '#a1b6b5', 0.012);
  for (const x of [-0.71, 0.71])
    roller(assembly, x, 2.849, -0.67, 0.058, 0.3, seam, 'x');
  const lid = new T.Group();
  lid.position.set(0, 2.85, -0.7);
  assembly.add(lid);
  box(lid, 0, 0.056, 0.59, 1.98, 0.106, 1.23, '#d6d8d6', 0.06);
  box(lid, 0, 0.098, 0.6, 1.87, 0.083, 1.1, light, 0.047);
  box(lid, 0, 0.025, 1.18, 0.62, 0.038, 0.074, graphite, 0.012);
  // Operator fascia: LCD, numeric keypad, ink indicators and coloured start key.
  const control = new T.Group();
  control.position.set(0, 2.725, 0.735);
  control.rotation.x = -0.71;
  assembly.add(control);
  box(control, 0, 0, 0, 2.06, 0.253, 0.082, '#e6e5e1', 0.027);
  spriteCanvas(control, 0, 0, 0.044, 1.965, 0.215, 1150, 148, (c, w, h) => {
    c.fillStyle = '#d7d8d5';
    c.fillRect(0, 6, w, h - 12);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = '#919591';
      c.fillRect(33 + i * 36, 32, 22, 8);
      c.fillStyle = '#b2b5b2';
      c.fillRect(34 + i * 36, 56, 18, 21);
    }
    c.fillStyle = '#393e42';
    c.fillRect(342, 14, 230, 116);
    c.fillStyle = '#a0b6ae';
    c.fillRect(355, 24, 204, 93);
    c.fillStyle = '#4b6461';
    c.font = 'bold 30px monospace';
    c.fillText('A4', 371, 61);
    c.font = '21px monospace';
    c.fillText('100%', 452, 91);
    c.fillRect(371, 81, 61, 3);
    c.fillRect(371, 90, 39, 3);
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 5; col++) {
        c.fillStyle = '#798184';
        c.fillRect(620 + col * 34, 24 + row * 33, 24, 20);
      }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#668eab', '#c98276', '#66a79e'][i];
      c.beginPath();
      c.arc(884 + i * 65, 77, 17 + (i === 2 ? 6 : 0), 0, 2 * Math.PI);
      c.fill();
    }
  });
  // Left feed table with lifts, paper stack and side fences.
  const feed = new T.Group();
  feed.position.set(-1.0, 1.465, 0);
  feed.rotation.z = 0.04;
  assembly.add(feed);
  box(feed, -0.65, 0, 0, 1.35, 0.09, 1.1, graphite, 0.023);
  box(feed, -1.17, 0.05, 0, 0.54, 0.055, 0.93, rail, 0.016);
  for (const z of [-0.44, 0.45]) {
    box(feed, -0.44, 0.15, z, 0.77, 0.24, 0.033, side, 0.015);
    roller(feed, -0.7, 0.115, z + 0.03, 0.073, 0.044, blue);
  }
  for (let i = 0; i < 9; i++)
    box(
      feed,
      -0.66,
      0.08 + i * 0.01,
      0,
      1.11,
      0.012,
      0.78,
      i % 3 === 0 ? '#cccfcd' : '#f3f1e9',
      0.002,
    );
  // Receiving table and moveable slotted black fences on the opposite side.
  const out = new T.Group();
  out.position.set(1.0, 1.48, -0.008);
  out.rotation.z = -0.105;
  assembly.add(out);
  box(out, 0.67, 0, 0, 1.47, 0.077, 1.16, graphite, 0.026);
  box(out, 1.38, 0.052, 0, 0.13, 0.13, 1.12, rail, 0.017);
  for (const z of [-0.51, 0.51]) {
    box(out, 0.63, 0.105, z, 1.14, 0.15, 0.046, rail, 0.021);
    box(out, 0.63, 0.477, z, 1.1, 0.061, 0.05, graphite, 0.024);
    for (const x of [0.122, 0.35, 0.6, 0.85, 1.11]) {
      const bar = box(out, x, 0.292, z, 0.068, 0.39, 0.056, graphite, 0.021);
      bar.rotation.z = -0.12;
    }
    for (const x of [0.4, 0.85])
      box(out, x, 0.22, z + 0.032, 0.071, 0.21, 0.042, blue, 0.012);
  }
  for (let i = 0; i < 8; i++)
    box(
      out,
      0.61,
      0.054 + i * 0.008,
      0,
      1.17,
      0.01,
      0.85,
      i % 2 ? '#edece5' : '#c6c8c7',
      0.002,
    );
  const sheet = new T.Group();
  out.add(sheet);
  box(sheet, 0.62, 0.126, 0, 1.14, 0.013, 0.835, '#faf8ed', 0.002);
  spriteCanvas(
    sheet,
    0.62,
    0.134,
    0,
    1.05,
    0.76,
    480,
    320,
    (c, w, h) => {
      c.fillStyle = '#bb3224';
      c.beginPath();
      c.arc(334, 168, 104, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#262a29';
      c.fillRect(36, 47, 167, 13);
      for (let i = 0; i < 5; i++) c.fillRect(37, 190 + i * 12, 128 - i * 9, 3);
    },
    -Math.PI / 2,
  );
  const hemi = new T.HemisphereLight(0xfcfcfa, 0x85888c, 2.05);
  scene.add(hemi);
  const key = new T.DirectionalLight(0xfff7e9, 2.55);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const fill = new T.DirectionalLight(0xc3d8f5, 1.05);
  fill.position.set(4, 2, -3);
  scene.add(fill);
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  let px = 0,
    py = 0,
    scroll = 0,
    x = 0,
    y = 0,
    progress = 0,
    raf = 0,
    visible = true;
  function draw() {
    raf = 0;
    if (!visible || reduced.matches) return;
    x += (px - x) * 0.16;
    y += (py - y) * 0.16;
    progress += (scroll - progress) * 0.19;
    const yaw = 0.44 + x * 0.3 + progress * 0.1,
      pitch = 0.25 - y * 0.092 + progress * 0.065;
    const targetY = 1.54 + progress * 0.07;
    camera.position.set(
      9 * Math.sin(yaw) * Math.cos(pitch),
      targetY + 9 * Math.sin(pitch),
      9 * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(0, targetY, 0);
    lid.rotation.x = -0.035 - progress * 0.64;
    sheet.position.x = 0.012 + progress * 0.4;
    sheet.rotation.z = progress * 0.055;
    renderer.render(scene, camera);
    stage.classList.add('press-ready');
    stage.dataset.angle = yaw.toFixed(3);
    stage.dataset.open = progress.toFixed(3);
    if (
      Math.abs(px - x) + Math.abs(py - y) + Math.abs(scroll - progress) >
      0.001
    )
      schedule();
  }
  function schedule() {
    if (!raf && visible) raf = requestAnimationFrame(draw);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const vertical = Math.max(3.55, (5.3 * h) / w);
    camera.top = vertical / 2;
    camera.bottom = -vertical / 2;
    camera.left = (-vertical * w) / h / 2;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    schedule();
  }
  function onScroll() {
    const hero = stage.closest('.hero').getBoundingClientRect();
    scroll = Math.min(
      1,
      Math.max(0, (-hero.top + 74) / Math.min(hero.height, innerHeight)),
    );
    schedule();
  }
  function move(ev) {
    if (ev.pointerType === 'touch' && ev.type !== 'pointerdown') return;
    const b = stage.getBoundingClientRect();
    px = Math.max(-1, Math.min(1, (2 * (ev.clientX - b.left)) / b.width - 1));
    py = Math.max(-1, Math.min(1, (2 * (ev.clientY - b.top)) / b.height - 1));
    schedule();
  }
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerdown', move);
  stage.addEventListener('pointerleave', () => {
    px = 0;
    py = 0;
    schedule();
  });
  stage.addEventListener('pointerup', (ev) => {
    if (ev.pointerType === 'touch') {
      px = 0;
      py = 0;
      schedule();
    }
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      onScroll();
      resize();
    }
  });
  observer.observe(stage);
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('scroll', onScroll, { passive: true });
  reduced.addEventListener('change', () => {
    stage.classList.toggle('press-ready', !reduced.matches);
    if (!reduced.matches) schedule();
  });
  canvas.addEventListener('webglcontextlost', () =>
    stage.classList.remove('press-ready'),
  );
  resize();
  onScroll();
}
