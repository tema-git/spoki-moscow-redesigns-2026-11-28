import * as T from "./vendor/three.module.min.js";

const tau = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const material = (color, metalness = 0.35, roughness = 0.38) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const palette = {
  enamel: material("#e1eef0", 0.34),
  bright: material("#f6f9f6", 0.42),
  steel: material("#9caeb4", 0.65),
  trim: material("#556a78", 0.72),
  ink: material("#1a303b", 0.36),
  gasket: material("#28383c", 0.05),
  light: material("#f5ffff", 0.23),
  blue: material("#146597", 0.43),
  cyan: material("#45b5d2", 0.32),
  red: material("#ac2c45", 0.11),
  berry: material("#bd3444", 0.03, 0.55),
  pink: material("#d74a55", 0.06, 0.57),
  frozen: material("#a6c0d5", 0.05, 0.68),
  green: material("#66814e", 0.03),
  amber: material("#f4aa43", 0.13),
  belt: material("#526d7a", 0.49, 0.59),
  copper: material("#bd8c6d", 0.53),
};
const unitBox = new T.BoxGeometry(1, 1, 1);
const cylinder = new T.CylinderGeometry(1, 1, 1, 24);
const ring = new T.TorusGeometry(1, 0.023, 6, 40);
const berry = new T.IcosahedronGeometry(1, 1);
const vane = new T.SphereGeometry(1, 12, 6);
const temp = new T.Object3D();

// Share geometry and draw repeated rollers, slats, rivets and fruit in batches.
class Fabrication {
  constructor(parent) {
    this.parent = parent;
    this.parts = new Map();
  }
  add(geometry, mat, x, y, z, sx, sy, sz, ax = 0, ay = 0, az = 0) {
    const m = typeof mat === "string" ? palette[mat] : mat;
    const key = geometry.uuid + m.uuid;
    if (!this.parts.has(key))
      this.parts.set(key, { geometry, m, transforms: [] });
    temp.position.set(x, y, z);
    temp.scale.set(sx, sy, sz);
    temp.rotation.set(ax, ay, az);
    temp.updateMatrix();
    this.parts.get(key).transforms.push(temp.matrix.clone());
  }
  box(m, x, y, z, w, h, d, ax = 0, ay = 0, az = 0) {
    this.add(unitBox, m, x, y, z, w, h, d, ax, ay, az);
  }
  cyl(m, x, y, z, r, length, axis = "y") {
    this.add(
      cylinder,
      m,
      x,
      y,
      z,
      r,
      length,
      r,
      axis === "z" ? Math.PI / 2 : 0,
      0,
      axis === "x" ? Math.PI / 2 : 0,
    );
  }
  rail(m, a, b, r = 0.035) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      vec = end.clone().sub(start);
    const rot = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      vec.clone().normalize(),
    );
    const e = new T.Euler().setFromQuaternion(rot);
    this.add(
      cylinder,
      m,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      vec.length(),
      r,
      e.x,
      e.y,
      e.z,
    );
  }
  finish() {
    for (const { geometry, m, transforms } of this.parts.values()) {
      const inst = new T.InstancedMesh(geometry, m, transforms.length);
      transforms.forEach((matrix, i) => inst.setMatrixAt(i, matrix));
      inst.computeBoundingSphere();
      this.parent.add(inst);
    }
  }
}
function feet(f, xs, zs, height) {
  for (const x of xs)
    for (const z of zs) {
      f.box("trim", x, height / 2 + 0.11, z, 0.13, height, 0.13);
      f.box("steel", x, height * 0.73, z, 0.16, height * 0.35, 0.16);
      f.cyl("trim", x, 0.12, z, 0.055, 0.21);
      f.cyl("steel", x, 0.045, z, 0.15, 0.07);
    }
}
function label(f, x, y, z, w, text) {
  const can = document.createElement("canvas");
  can.width = 640;
  can.height = 138;
  const c = can.getContext("2d");
  c.fillStyle = "#075781";
  c.fillRect(0, 0, 640, 138);
  c.fillStyle = "#70dcf6";
  c.fillRect(0, 0, 17, 138);
  c.fillStyle = "#fff";
  c.font = "bold 52px Arial";
  c.textBaseline = "middle";
  c.fillText(text, 32, 73);
  const ct = new T.CanvasTexture(can);
  ct.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshBasicMaterial({ map: ct });
  const panel = new T.Mesh(new T.PlaneGeometry(w, (w * 138) / 640), m);
  panel.position.set(x, y, z);
  f.parent.add(panel);
}
function fan(f, x, y, z, r) {
  f.box("trim", x, y, z - 0.045, r * 2.22, r * 2.22, 0.11);
  f.cyl("ink", x, y, z + 0.036, r, 0.13, "z");
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7 + 0.16;
    f.add(
      vane,
      "steel",
      x + Math.cos(a) * r * 0.44,
      y + Math.sin(a) * r * 0.44,
      z + 0.112,
      r * 0.46,
      r * 0.195,
      0.042,
      -0.2,
      0.12,
      a + 0.45,
    );
  }
  f.cyl("trim", x, y, z + 0.16, r * 0.21, 0.13, "z");
  for (let i = 1; i <= 6; i++) {
    const rad = r * (0.12 + i * 0.14);
    f.add(ring, "bright", x, y, z + 0.193, rad, rad, rad);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    f.rail(
      "steel",
      [x - Math.cos(a) * r, y - Math.sin(a) * r, z + 0.194],
      [x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.194],
      0.011,
    );
  }
  for (const dx of [-0.98, 0.98])
    for (const dy of [-0.98, 0.98])
      f.cyl("light", x + dx * r, y + dy * r, z + 0.03, 0.027, 0.05, "z");
}
function produce(f, xmin, xmax, width, iced, rows) {
  let seed = iced ? 992 : 510;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < rows; i++) {
    const x = xmin + (xmax - xmin) * rand(),
      z = (rand() - 0.5) * width,
      r = 0.065 + rand() * 0.052;
    const mat = iced ? "frozen" : i % 4 === 0 ? "pink" : "berry";
    f.add(
      berry,
      mat,
      x,
      1.395 + r * 0.65,
      z,
      r,
      r * 0.88,
      r,
      0,
      rand() * 1.8,
      0,
    );
    if (!iced && i % 3 === 0)
      f.add(
        vane,
        "green",
        x + 0.012,
        1.395 + r * 1.4,
        z,
        r * 0.48,
        0.012,
        r * 0.26,
        0,
        rand() * 3,
        0,
      );
  }
}
function conveyor(f, x1, x2, width, y = 1.31) {
  const mid = (x1 + x2) / 2,
    len = x2 - x1;
  f.box("ink", mid, y - 0.095, 0, len, 0.24, width + 0.1);
  f.box("belt", mid, y + 0.02, 0, len, 0.07, width - 0.025);
  for (let x = x1 + 0.04; x < x2; x += 0.116)
    f.box("steel", x, y + 0.066, 0, 0.041, 0.03, width - 0.045);
  const n = Math.round(width / 0.17);
  for (let i = 0; i <= n; i++)
    f.box(
      "trim",
      mid,
      y + 0.086,
      -width * 0.48 + (i * width * 0.96) / n,
      len - 0.03,
      0.018,
      0.018,
    );
  for (const z of [-(width + 0.1) / 2, (width + 0.1) / 2]) {
    f.box("enamel", mid, y - 0.09, z, len + 0.03, 0.15, 0.075);
    f.box("blue", mid, y - 0.16, z + 0.002, len - 0.03, 0.047, 0.079);
  }
  for (const x of [x1, x2]) {
    f.cyl("trim", x, y - 0.06, 0, 0.125, width + 0.13, "z");
    f.cyl("steel", x, y - 0.06, (width + 0.17) / 2, 0.069, 0.09, "z");
  }
}
function tunnel(f, h, fluid = false) {
  const near = 1.04,
    back = -near;
  conveyor(f, -4.6, 4.12, 1.59);
  feet(f, [-4.12, -2.45, -0.25, 2.42, 3.76], [-0.71, 0.71], 1.06);
  for (const z of [-0.74, 0.74]) {
    f.box("trim", -0.32, 0.56, z, 8.33, 0.08, 0.085);
    for (const x of [-3.98, 3.38])
      f.rail("steel", [x - 0.27, 0.63, z], [x + 0.29, 1.2, z], 0.035);
  }
  for (const x of [-2.7, -1.34, 0.02, 1.38, 2.72]) {
    for (const z of [near, back])
      f.box("bright", x, 2.01, z, 0.087, 1.77, 0.105);
    f.box("steel", x, 2.86, 0, 0.095, 0.11, 2.22);
  }
  f.box("steel", 0.01, 1.22, 0, 5.58, 0.35, 2.31);
  f.box("enamel", 0.01, 1.57, 1.075, 5.57, 0.38, 0.102);
  f.box("blue", 0.01, 1.406, 1.139, 5.59, 0.062, 0.065);
  f.box("enamel", 0.01, 2.1, -1.1, 5.56, 1.48, 0.115);
  f.box("trim", 0.01, 2.8, -0.93, 5.32, 0.19, 0.24);
  // Two exchanger fans and the fins remain visible inside the inspection bay.
  f.box("ink", -0.24, 2.05, -0.46, 3.67, 1.28, 0.19);
  for (let x = -1.91; x < 1.49; x += 0.074)
    f.box("steel", x, 2.05, -0.31, 0.028, 1.13, 0.15);
  for (const x of [-1.08, 0.56]) fan(f, x, 2.1, -0.07, 0.45);
  for (const x of [-2.07, -1.13, -0.2, 0.73, 1.67]) {
    h.box("enamel", x, 2.974, 0, 0.917, 0.18, 2.28);
    h.box("bright", x, 3.065, 0, 0.871, 0.025, 2.17);
  }
  h.box("enamel", 2.38, 2.974, 0, 0.46, 0.18, 2.28);
  for (const z of [-1.12, 1.12])
    h.box("bright", 0.01, 2.896, z, 5.62, 0.135, 0.13);
  for (const x of [-2.58, 2.55]) h.box("steel", x, 2.99, 0, 0.2, 0.23, 2.33);
  // The hood lifts as a single service assembly. The right access door remains closed.
  h.box("enamel", -1.97, 2.24, 1.082, 1.32, 1.06, 0.112);
  h.box("bright", -1.97, 2.24, 1.148, 1.17, 0.91, 0.023);
  h.box("blue", -1.98, 1.816, 1.169, 1.16, 0.055, 0.02);
  label(h, -1.97, 2.36, 1.167, 1.01, "РОССПЕЦХОЛОД");
  for (const [x, w] of [
    [1.92, 1.16],
    [2.6, 0.2],
  ]) {
    f.box("gasket", x, 2.15, 1.073, w + 0.05, 1.3, 0.09);
    f.box("enamel", x, 2.16, 1.145, w, 1.24, 0.085);
    for (const yy of [1.72, 2.58])
      f.box("trim", x - w * 0.42, yy, 1.205, 0.087, 0.105, 0.067);
  }
  f.box("trim", 2.28, 2.15, 1.213, 0.064, 0.27, 0.079);
  for (const z of [-1.014, 1.014])
    f.box("steel", -2.67, 1.99, z, 0.15, 1.62, 0.18);
  f.box("steel", -2.67, 2.63, 0, 0.15, 0.35, 2.22);
  f.box("gasket", -2.759, 2.32, 0, 0.09, 0.16, 1.72);
  for (let z = -0.74; z <= 0.75; z += 0.112) {
    const length = 0.43 + 0.09 * Math.cos(z * 9);
    f.box(
      "trim",
      -2.758,
      2.32 - length / 2,
      z,
      0.035,
      length,
      0.079,
      0.045 * Math.sin(z * 6),
      0,
      -0.16,
    );
  }
  f.box("bright", -2.77, 2.54, 0, 0.06, 0.24, 2.13);
  f.box("blue", -2.806, 2.44, 0, 0.014, 0.044, 1.98);
  for (const x of [-4.52, -3.4, 3.02, 4.04])
    for (const z of [-0.81, 0.81]) f.cyl("steel", x, 1.52, z, 0.025, 0.3);
  for (const z of [-0.81, 0.81]) {
    f.rail("bright", [-4.53, 1.66, z], [-2.83, 1.66, z], 0.031);
    f.rail("bright", [2.81, 1.66, z], [4.08, 1.66, z], 0.031);
  }
  for (const x of [
    -2.45, -2.08, -1.68, -1.3, -0.91, -0.51, -0.11, 0.3, 0.69, 1.1, 1.5, 1.9,
    2.3, 2.64,
  ])
    f.cyl("trim", x, 1.53, 1.14, 0.021, 0.026, "z");
  // Local control enclosure, status lamps and handle.
  f.box("trim", 2.27, 2.28, 1.225, 0.53, 0.79, 0.135);
  f.box("light", 2.27, 2.28, 1.309, 0.48, 0.74, 0.052);
  f.box("ink", 2.27, 2.4, 1.342, 0.3, 0.18, 0.01);
  f.box("cyan", 2.27, 2.41, 1.351, 0.24, 0.1, 0.012);
  for (const [dx, m] of [
    [-0.13, "cyan"],
    [0, "amber"],
    [0.13, "red"],
  ])
    f.cyl(m, 2.27 + dx, 2.19, 1.351, 0.04, 0.038, "z");
  for (let y = 1.99; y < 2.08; y += 0.033)
    f.box("trim", 2.27, y, 1.342, 0.23, 0.008, 0.01);
  f.cyl("trim", 2.42, 3.18, -0.76, 0.047, 0.28);
  f.cyl("amber", 2.42, 3.33, -0.76, 0.075, 0.13);
  produce(f, -4.45, -2.81, 1.32, false, 38);
  produce(f, 2.83, 4.05, 1.33, true, 31);
  if (fluid) {
    for (const x of [-0.7, 0.3, 1.3]) {
      h.cyl("steel", x, 3.23, -0.42, 0.2, 0.38);
      h.cyl("blue", x, 3.43, -0.42, 0.243, 0.068);
    }
  }
}
function plates(f) {
  feet(f, [-1.75, 1.75], [-1.05, 1.05], 0.69);
  f.box("blue", 0, 0.87, 0, 4.06, 0.45, 2.56);
  f.box("steel", 0, 1.09, 0, 3.91, 0.15, 2.45);
  for (let i = 0; i < 11; i++) {
    f.box("trim", 0, 1.17 + i * 0.157, 0, 3.65, 0.067, 2.19);
    f.box("enamel", 0, 1.204 + i * 0.157, 0.012, 3.74, 0.065, 2.22);
  }
  for (const x of [-1.93, 1.93])
    for (const z of [-1.13, 1.13]) {
      f.cyl("blue", x, 2.0, z, 0.138, 2.05);
      f.cyl("bright", x, 2.63, z, 0.075, 0.97);
    }
  f.box("enamel", 0, 3.0, 0, 4.11, 0.22, 2.55);
  for (const x of [-1.2, 1.2]) {
    f.box("blue", x, 3.17, 0, 0.27, 0.18, 2.49);
    f.cyl("trim", x, 3.37, 0.1, 0.2, 0.28);
  }
  for (let i = 0; i < 11; i++)
    f.rail(
      "copper",
      [-1.94, 1.2 + i * 0.157, -0.69],
      [-2.1, 1.25 + i * 0.157, 0.2],
      0.04,
    );
  label(f, 0, 0.88, 1.29, 1.52, "РОССПЕЦХОЛОД");
}
function spiral(f) {
  feet(f, [-1.45, 1.45], [-1.37, 1.37], 0.61);
  f.box("steel", 0, 0.67, 0, 3.45, 0.23, 3.2);
  f.cyl("trim", 0, 1.93, 0, 0.7, 2.5);
  f.cyl("steel", 0, 3.28, 0, 1.52, 0.13);
  for (let i = 0; i < 180; i++) {
    const a = (i * tau) / 30,
      y = 0.96 + i * 0.0126,
      x = 1.31 * Math.cos(a),
      z = 1.31 * Math.sin(a);
    f.box("enamel", x, y, z, 0.72, 0.067, 0.295, 0, -a, 0);
    f.rail(
      "steel",
      [1.65 * Math.cos(a), y + 0.13, 1.65 * Math.sin(a)],
      [1.65 * Math.cos(a + tau / 30), y + 0.143, 1.65 * Math.sin(a + tau / 30)],
      0.032,
    );
  }
  for (const x of [-1.56, 1.56])
    for (const z of [-1.49, 1.49])
      f.box("blue", x, 2.05, z, 0.125, 2.63, 0.125);
  f.box("steel", 0, 3.43, 0, 3.45, 0.15, 0.24);
  f.box("steel", 0, 3.43, 0, 0.24, 0.15, 3.25);
}
function chamber(f) {
  feet(f, [-1.8, 1.8], [-1.06, 1.06], 0.27);
  f.box("steel", 0, 0.33, 0, 4.12, 0.22, 2.55);
  for (let i = 0; i < 7; i++) {
    f.box("enamel", -1.8 + i * 0.6, 1.55, 0, 0.59, 2.29, 2.49);
    f.box("bright", -1.8 + i * 0.6, 2.73, 0, 0.58, 0.1, 2.54);
  }
  f.box("trim", -0.68, 1.46, 1.29, 1.53, 2.1, 0.09);
  f.box("bright", -0.68, 1.47, 1.36, 1.42, 1.99, 0.09);
  f.box("blue", -0.1, 1.43, 1.46, 0.085, 0.36, 0.1);
  for (const x of [-1.26, -0.12])
    for (const y of [0.7, 2.23]) f.box("trim", x, y, 1.43, 0.1, 0.14, 0.08);
  fan(f, 0.95, 1.98, 1.33, 0.43);
  label(f, 0.98, 0.87, 1.27, 1.35, "РОССПЕЦХОЛОД");
}
function envMap(renderer) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  [
    [0, "#dceaf0"],
    [0.22, "#ffffff"],
    [0.44, "#b9cfd5"],
    [0.53, "#51667a"],
    [0.68, "#8a9aa3"],
    [1, "#415363"],
  ].forEach(([a, b]) => g.addColorStop(a, b));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 384);
  for (const [x, y, w, h, v] of [
    [30, 65, 155, 85, "#ffffff"],
    [300, 115, 75, 80, "#f8ffff"],
    [470, 40, 170, 75, "#ffffff"],
    [200, 170, 140, 36, "#354351"],
  ]) {
    ctx.fillStyle = v;
    ctx.fillRect(x, y, w, h);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.mapping = T.EquirectangularReflectionMapping;
  const pm = new T.PMREMGenerator(renderer),
    rt = pm.fromEquirectangular(t);
  t.dispose();
  pm.dispose();
  return rt;
}
export function mountMachine(canvas, type = "tunnel") {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: canvas.hasAttribute("data-export"),
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new T.Scene(),
    env = envMap(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.0;
  const root = new T.Group(),
    body = new T.Group(),
    hood = new T.Group();
  root.add(body, hood);
  scene.add(root);
  const f = new Fabrication(body),
    h = new Fabrication(hood);
  if (type === "plates") plates(f);
  else if (type === "spiral") spiral(f);
  else if (type === "chamber") chamber(f);
  else tunnel(f, h, type === "fluid");
  f.finish();
  h.finish();
  scene.add(new T.HemisphereLight(0xe4f7ff, 0x566975, 0.92));
  const key = new T.DirectionalLight(0xfff7e6, 2.25);
  key.position.set(-4, 9, 6);
  scene.add(key);
  const edge = new T.DirectionalLight(0x9be5ff, 2);
  edge.position.set(4, 5, -5);
  scene.add(edge);
  const cam = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 100);
  const target = new T.Vector3(-0.23, 1.64, 0);
  if (!["tunnel", "fluid"].includes(type)) target.set(0, 1.7, 0);
  const point = new T.Vector3(),
    bounds = new T.Box3().setFromObject(root),
    corners = [];
  if (type === "tunnel" || type === "fluid") {
    for (const [x, top, depth] of [
      [-4.68, 1.72, 0.92],
      [-2.82, 3.09, 1.18],
      [2.55, 3.46, 1.37],
      [2.82, 3.09, 1.18],
      [4.2, 1.72, 0.92],
    ]) {
      for (const y of [0.03, top])
        for (const z of [-depth, depth]) corners.push(new T.Vector3(x, y, z));
    }
  } else {
    for (const x of [bounds.min.x, bounds.max.x])
      for (const y of [bounds.min.y, bounds.max.y + 0.1])
        for (const z of [bounds.min.z, bounds.max.z])
          corners.push(new T.Vector3(x, y, z));
  }
  let width = 0,
    height = 0;
  function draw(yaw = 0, tilt = 0, cut = 0) {
    const w = Math.max(1, canvas.clientWidth),
      ht = Math.max(1, canvas.clientHeight);
    if (w !== width || ht !== height) {
      width = w;
      height = ht;
      renderer.setSize(w, ht, false);
    }
    const phi = -0.62 + yaw * 0.36,
      theta = 0.46 + tilt * 0.15;
    cam.position.set(
      target.x + 18 * Math.sin(phi) * Math.cos(theta),
      target.y + 18 * Math.sin(theta),
      target.z + 18 * Math.cos(phi) * Math.cos(theta),
    );
    cam.lookAt(target);
    cam.updateMatrixWorld();
    const bb = new T.Box2();
    for (const corner of corners) {
      point.copy(corner);
      if (corner.y > 3) point.y += cut * 0.9;
      point.applyMatrix4(cam.matrixWorldInverse);
      bb.expandByPoint(new T.Vector2(point.x, point.y));
    }
    const size = bb.getSize(new T.Vector2()),
      center = bb.getCenter(new T.Vector2());
    const aspect = w / ht,
      half = Math.max(size.y * 0.54, (size.x / aspect) * 0.546);
    cam.left = center.x - half * aspect;
    cam.right = center.x + half * aspect;
    cam.bottom = center.y - half;
    cam.top = center.y + half;
    cam.updateProjectionMatrix();
    hood.position.y = cut * 1.0;
    hood.position.z = -cut * 0.2;
    renderer.render(scene, cam);
    canvas.dataset.pose = [yaw, tilt, cut].map((n) => n.toFixed(3)).join(",");
  }
  draw();
  return {
    draw,
    dispose() {
      env.dispose();
      renderer.dispose();
    },
  };
}
