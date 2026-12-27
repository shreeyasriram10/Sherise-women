import * as THREE from "three";

/**
 * SheRise's own guides, built from simple shapes in code, so there are no model
 * files to download. Clothes are plain and modern on purpose: no community's
 * dress, jewellery or symbols are copied or invented.
 */
export const GUIDES = {
  asha: { skin: "#8a5236", hair: "#1d1412", hairStyle: "braid", top: "#d9772b", trim: "#f3c26b", bottom: "#5a2a4d", lips: "#8f3a3c", scarf: "#7d2f5f" },
  nila: { skin: "#b97a54", hair: "#2a1a16", hairStyle: "curls", top: "#7b3a72", trim: "#e7a9cf", bottom: "#2f3a5c", lips: "#a34a50" },
  devi: { skin: "#6f4029", hair: "#8d8684", hairStyle: "bun", top: "#2f7a6b", trim: "#bfe3d3", bottom: "#3a2a35", lips: "#7d3336", glasses: true, scarf: "#e8c27a" },
  sara: { skin: "#cf9a76", hair: "#3a2620", hairStyle: "headscarf", top: "#c4577f", trim: "#f6d3df", bottom: "#4a2742", lips: "#b0525c", cover: "#f0dfe8" }
};

const ease = (k) => k * k * (3 - 2 * k);
const damp = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

function material(color, roughness = 0.62, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, ...extra });
}
function mesh(geometry, mat, [x = 0, y = 0, z = 0] = [], [sx = 1, sy = sx, sz = sx] = []) {
  const object = new THREE.Mesh(geometry, mat);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  return object;
}
const sphere = (radius, w = 32, h = 24) => new THREE.SphereGeometry(radius, w, h);
const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 8, 20);
const lathe = (points) => new THREE.LatheGeometry(new THREE.SplineCurve([...points].sort((a, b) => a[1] - b[1]).map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 48);
function tube(points, radius, mat, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), closed);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 12, closed), mat);
}

function softSpot(rgb, strength) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext("2d");
  const fade = paint.createRadialGradient(64, 64, 2, 64, 64, 62);
  fade.addColorStop(0, `rgba(${rgb},${strength})`);
  fade.addColorStop(1, `rgba(${rgb},0)`);
  paint.fillStyle = fade;
  paint.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function headGeometry() {
  const geometry = sphere(0.5, 56, 44);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    const low = Math.max(0, -point.y / 0.5);
    point.x *= 0.93 - 0.17 * low ** 1.6;
    point.z *= 0.93 - 0.1 * low ** 2;
    point.y *= point.y < 0 ? 1.02 : 1;
    // Soft cheeks.
    if (point.z > 0) point.z += 0.018 * Math.exp(-(((Math.abs(point.x) - 0.24) / 0.12) ** 2) - ((point.y + 0.14) / 0.12) ** 2);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A shell around the skull with an opening for the face. */
function hairShell(mat, { size = 0.55, front = 0.3, sides = -0.12, back = -0.42 }) {
  const geometry = sphere(size, 72, 56);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  const index = [];
  const keep = [];
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    const around = Math.atan2(point.x, point.z);
    const turn = Math.min(1, Math.abs(around) / Math.PI);
    const edge = turn < 0.33 ? front - 0.1 * (turn / 0.33) ** 2 : turn < 0.48 ? THREE.MathUtils.lerp(front - 0.1, sides, ease((turn - 0.33) / 0.15)) : THREE.MathUtils.lerp(sides, back, ease((turn - 0.48) / 0.52));
    keep[i] = point.y >= edge;
    // Pull the rim inwards so the edge looks like hair, not a helmet.
    const near = THREE.MathUtils.clamp((point.y - edge) / 0.09, 0, 1);
    point.multiplyScalar(0.92 + 0.08 * ease(near));
    if (point.y < edge) point.y = edge;
    position.setXYZ(i, point.x * 0.95, point.y * 1.04, point.z * 0.98);
  }
  const old = geometry.index.array;
  for (let i = 0; i < old.length; i += 3) if (keep[old[i]] || keep[old[i + 1]] || keep[old[i + 2]]) index.push(old[i], old[i + 1], old[i + 2]);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, mat);
}

function buildHair(look, hair) {
  const group = new THREE.Group();
  const { hairStyle } = look;
  if (hairStyle === "headscarf") {
    const cloth = material(look.cover, 0.85, { side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.6 });
    group.add(hairShell(cloth, { size: 0.575, front: 0.27, sides: -0.4, back: -0.56 }));
    group.add(tube([[-0.45, 0.02, 0.24], [-0.4, -0.3, 0.27], [-0.22, -0.55, 0.3], [0, -0.63, 0.31], [0.22, -0.55, 0.3], [0.4, -0.3, 0.27], [0.45, 0.02, 0.24], [0.36, 0.24, 0.34], [0, 0.33, 0.43], [-0.36, 0.24, 0.34]], 0.075, cloth, true));
    group.add(mesh(sphere(0.4, 32, 24), cloth, [0, -0.5, -0.08], [1, 0.8, 0.86]));
    group.add(mesh(lathe([[0.2, 0.18], [0.36, 0.08], [0.46, -0.06], [0.5, -0.18], [0.44, -0.24]]), cloth, [0, -0.66, 0.02], [1, 1, 0.85]));
    return group;
  }
  group.add(hairShell(hair, { front: 0.27, sides: -0.1, back: -0.44 }));
  if (hairStyle === "curls") {
    // A fixed pattern, so she looks the same every time.
    for (let i = 0; i < 95; i += 1) {
      const y = 1 - (i / 94) * 1.42;
      const around = i * 2.39996;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const [x, z] = [Math.sin(around) * r, Math.cos(around) * r];
      if (z > 0.35 && y < 0.5) continue;
      if (z > 0.05 && y < -0.1 && Math.abs(x) < 0.8) continue;
      group.add(mesh(sphere(0.125 + 0.025 * Math.sin(i * 7.3), 14, 10), hair, [x * 0.55, y * 0.55 + 0.03, z * 0.54 - 0.02]));
    }
  } else {
    // A side parting that sweeps across the forehead.
    group.add(tube([[-0.16, 0.51, 0.2], [0.08, 0.43, 0.38], [0.31, 0.25, 0.36], [0.43, 0.02, 0.2]], 0.07, hair));
    group.add(tube([[-0.16, 0.51, 0.2], [-0.3, 0.38, 0.32], [-0.42, 0.18, 0.24], [-0.45, 0, 0.12]], 0.062, hair));
  }
  if (hairStyle === "bun") {
    group.add(mesh(sphere(0.24), hair, [0, 0.38, -0.46], [1, 0.95, 0.9]));
    group.add(mesh(new THREE.TorusGeometry(0.17, 0.05, 12, 32), hair, [0, 0.4, -0.6]));
  }
  if (hairStyle === "braid") {
    for (let i = 0; i < 11; i += 1) {
      const k = i / 10;
      const bead = mesh(sphere(0.115 - 0.045 * k, 16, 12), hair, [0.33 + 0.15 * Math.sin(k * 2.3), -0.3 - k * 1.02, -0.2 + 0.52 * ease(Math.min(1, k * 1.6))], [1.1, 0.85, 0.95]);
      bead.rotation.z = i % 2 ? 0.5 : -0.5;
      group.add(bead);
    }
    group.add(mesh(new THREE.TorusGeometry(0.062, 0.026, 10, 20), material(look.trim, 0.5), [0.44, -1.3, 0.32]));
  }
  return group;
}

function buildHead(look) {
  const head = new THREE.Group();
  const skin = material(look.skin, 0.55, { sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ff9d7a") });
  const hair = material(look.hair, 0.42, { sheen: 0.5, sheenRoughness: 0.35, sheenColor: new THREE.Color(look.hair).lerp(new THREE.Color("#c98d6a"), 0.4) });
  head.add(mesh(headGeometry(), skin));
  if (look.hairStyle !== "headscarf") {
    for (const side of [-1, 1]) {
      head.add(mesh(sphere(0.095, 20, 16), skin, [side * 0.45, -0.06, 0], [0.5, 1, 0.75]));
      head.add(mesh(sphere(0.028, 14, 10), material("#e6b04a", 0.25, { metalness: 0.8 }), [side * 0.475, -0.16, 0.03]));
    }
  }

  const eyes = [];
  const white = material("#fffaf5", 0.18, { clearcoat: 1, clearcoatRoughness: 0.08 });
  const dark = new THREE.MeshBasicMaterial({ color: "#120a08" });
  const brown = material("#4b2715", 0.25);
  const glint = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.178, 0.005, 0.405);
    eye.rotation.y = side * 0.2;
    const ball = mesh(sphere(0.1, 28, 22), white, [0, 0, 0], [1.02, 0.9, 0.5]);
    const iris = new THREE.Group();
    iris.position.z = 0.042;
    iris.add(mesh(sphere(0.06, 24, 18), brown, [0, 0, 0], [1, 1, 0.32]), mesh(sphere(0.034, 18, 14), dark, [0, 0, 0.013], [1, 1, 0.35]), mesh(sphere(0.0145, 10, 8), glint, [0.021, 0.025, 0.028]), mesh(sphere(0.007, 8, 6), glint, [-0.018, -0.018, 0.026]));
    // Upper lid and lashes: rolls down to blink.
    const socket = new THREE.Group();
    socket.scale.set(1.03, 0.93, 0.53);
    const lid = new THREE.Group();
    const round = (degrees) => { const a = (degrees * Math.PI) / 180; return [Math.sin(a) * 0.107, 0, Math.cos(a) * 0.107]; };
    const outer = round(side * 88);
    lid.add(mesh(new THREE.SphereGeometry(0.106, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin), tube([-88, -60, -30, 0, 30, 60, 88].map(round), 0.0115, dark), tube([round(side * 70), outer, [outer[0] * 1.17, 0.022, outer[2] - 0.01]], 0.0085, dark));
    socket.add(lid);
    eye.add(ball, iris, socket);
    const brow = tube([[-0.1, 0, 0], [-0.03, 0.026, 0.016], [0.05, 0.022, 0.01], [0.105, -0.008, -0.018]].map(([x, y, z]) => [x * side, y, z]), 0.0165, look.hairStyle === "bun" ? material("#6d6563", 0.7) : hair);
    brow.position.set(side * 0.18, 0.165, 0.45);
    head.add(eye, brow);
    eyes.push({ iris, lid, brow, side });
  }

  head.add(mesh(sphere(0.052, 20, 16), skin, [0, -0.115, 0.475], [0.95, 0.8, 0.85]));
  for (const side of [-1, 1]) {
    head.add(mesh(sphere(0.03, 14, 10), skin, [side * 0.04, -0.125, 0.452], [1, 0.8, 0.9]));
    const blush = mesh(new THREE.PlaneGeometry(0.24, 0.2), new THREE.MeshBasicMaterial({ color: "#e0594f", map: softSpot("255,255,255", 1), transparent: true, opacity: 0.34, depthWrite: false }), [side * 0.27, -0.13, 0.422]);
    blush.rotation.y = side * 0.62;
    head.add(blush);
  }

  // The mouth is redrawn as she smiles and speaks.
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.265, 0.425);
  const lips = new THREE.Mesh(new THREE.BufferGeometry(), material(look.lips, 0.35, { clearcoat: 0.4 }));
  const inside = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#4a1518" }));
  const teeth = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#fff8f0" }));
  mouth.add(inside, teeth, lips);
  head.add(mouth);
  let drawn = "";
  const setMouth = (smile, open, round = 0) => {
    const key = `${smile.toFixed(2)}/${open.toFixed(2)}/${round.toFixed(2)}`;
    if (key === drawn) return;
    drawn = key;
    const width = 0.115 + 0.03 * smile - 0.05 * round;
    const lift = 0.042 * smile;
    const bend = (x) => -0.35 * x * x; // follows the curve of the face
    const at = (k, y) => { const x = (k * 2 - 1) * width; return [x, y, bend(x)]; };
    const top = (k) => lift * (2 * k - 1) ** 2 + 0.004;
    const bottom = (k) => top(k) - (0.008 + 0.085 * open) * Math.sin(Math.PI * k) ** 0.8;
    const steps = 16;
    const strip = (upper, lower, z) => {
      const points = [], index = [];
      for (let i = 0; i <= steps; i += 1) { const k = i / steps; const [a, b] = [at(k, upper(k)), at(k, lower(k))]; points.push(a[0], a[1], a[2] + z, b[0], b[1], b[2] + z); if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geometry.setIndex(index);
      return geometry;
    };
    for (const part of [lips, inside, teeth]) part.geometry.dispose();
    inside.geometry = strip(top, bottom, 0.022);
    teeth.geometry = strip(top, (k) => Math.max(bottom(k), top(k) - 0.034 * Math.sin(Math.PI * k)), 0.026);
    const outline = [];
    for (let i = 0; i <= 10; i += 1) outline.push(at(i / 10, top(i / 10) + 0.004));
    for (let i = 9; i >= 1; i -= 1) outline.push(at(i / 10, bottom(i / 10) - 0.007));
    lips.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline.map(([x, y, z]) => new THREE.Vector3(x, y, z + 0.024)), true), 48, 0.0125, 8, true);
  };
  setMouth(0.8, 0.3);

  if (look.glasses) {
    const frame = material("#3a2430", 0.3);
    for (const side of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.128, 0.0115, 10, 40), frame, [side * 0.178, 0, 0.5]);
      ring.rotation.y = side * 0.16;
      head.add(ring, tube([[side * 0.3, 0.03, 0.47], [side * 0.45, 0.03, 0.22], [side * 0.48, 0, 0]], 0.0105, frame));
    }
    head.add(tube([[-0.055, 0.01, 0.52], [0, 0.026, 0.53], [0.055, 0.01, 0.52]], 0.0105, frame));
  }
  head.add(buildHair(look, hair));
  return { head, eyes, setMouth, skin };
}

function buildArm(side, sleeve, trim, skin) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.31, 0.5, 0);
  shoulder.add(mesh(sphere(0.108, 24, 18), sleeve), mesh(capsule(0.095, 0.3), sleeve, [0, -0.22, 0]));
  const elbow = new THREE.Group();
  elbow.position.y = -0.44;
  shoulder.add(elbow);
  elbow.add(mesh(sphere(0.1, 20, 16), sleeve), mesh(new THREE.CylinderGeometry(0.1, 0.092, 0.2, 24), sleeve, [0, -0.09, 0]), mesh(new THREE.TorusGeometry(0.09, 0.018, 10, 28), trim, [0, -0.19, 0]));
  elbow.children.at(-1).rotation.x = Math.PI / 2;
  elbow.add(mesh(capsule(0.062, 0.18), skin, [0, -0.29, 0]));
  const hand = new THREE.Group();
  hand.position.y = -0.44;
  elbow.add(hand);
  hand.add(mesh(sphere(0.078, 20, 16), skin, [0, -0.03, 0], [0.95, 1.05, 0.58]));
  const fingers = [];
  for (let i = 0; i < 4; i += 1) {
    const finger = new THREE.Group();
    finger.position.set((i - 1.5) * 0.034, -0.09, 0);
    finger.rotation.z = (i - 1.5) * 0.09;
    finger.add(mesh(capsule(0.0178, [0.07, 0.086, 0.082, 0.062][i]), skin, [0, -0.045, 0]));
    hand.add(finger);
    fingers.push(finger);
  }
  const thumb = mesh(capsule(0.02, 0.06), skin, [-side * 0.082, -0.03, 0.015]);
  thumb.rotation.z = -side * 0.75;
  hand.add(thumb);
  return { shoulder, elbow, hand, fingers, side };
}

function buildPerson(name) {
  const look = GUIDES[name] ?? GUIDES.asha;
  const root = new THREE.Group();
  const top = material(look.top, 0.78, { sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(look.trim) });
  const trim = material(look.trim, 0.6);
  const bottom = material(look.bottom, 0.8);
  const { head, eyes, setMouth, skin } = buildHead(look);

  const hips = new THREE.Group();
  hips.position.y = 1.3;
  root.add(hips);
  const chest = new THREE.Group();
  hips.add(chest);
  // A plain long tunic.
  chest.add(mesh(lathe([[0.12, 0.68], [0.25, 0.63], [0.345, 0.52], [0.345, 0.36], [0.285, 0.14], [0.3, -0.04], [0.37, -0.28], [0.44, -0.6], [0.45, -0.64]]), top, [0, 0, 0], [1, 1, 0.76]));
  chest.add(mesh(new THREE.TorusGeometry(0.446, 0.02, 10, 64), trim, [0, -0.63, 0], [1, 0.76, 1]));
  chest.children.at(-1).rotation.x = Math.PI / 2;
  chest.add(mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.22, 28), skin, [0, 0.73, 0]));
  chest.add(tube([[-0.13, 0.66, 0.02], [-0.07, 0.6, 0.17], [0, 0.5, 0.235], [0.07, 0.6, 0.17], [0.13, 0.66, 0.02]], 0.018, trim));
  for (let i = 0; i < 3; i += 1) chest.add(mesh(sphere(0.017, 12, 10), trim, [0, 0.42 - i * 0.09, [0.272, 0.268, 0.248][i]]));
  if (look.scarf) {
    const cloth = material(look.scarf, 0.85, { sheen: 0.6, sheenRoughness: 0.6 });
    chest.add(tube([[-0.24, 0.6, 0.02], [-0.17, 0.62, 0.2], [0, 0.53, 0.29], [0.17, 0.62, 0.2], [0.24, 0.6, 0.02], [0.14, 0.68, -0.16], [-0.14, 0.68, -0.16]], 0.062, cloth, true));
    const end = mesh(capsule(0.07, 0.42), cloth, [-0.2, 0.24, 0.265], [1, 1, 0.4]);
    end.rotation.set(-0.06, 0, -0.07);
    chest.add(end);
  }
  const neck = new THREE.Group();
  neck.position.y = 0.84;
  head.position.y = 0.44;
  neck.add(head);
  chest.add(neck);

  const arms = [buildArm(-1, top, trim, skin), buildArm(1, top, trim, skin)];
  for (const arm of arms) chest.add(arm.shoulder);

  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.155, -0.42, 0);
    leg.add(mesh(new THREE.CylinderGeometry(0.135, 0.092, 0.74, 28), bottom, [0, -0.36, 0]));
    leg.add(mesh(sphere(0.105, 24, 18), material("#4a2a26", 0.5), [0, -0.79, 0.055], [0.85, 0.62, 1.55]));
    hips.add(leg);
    return leg;
  });
  return { root, hips, chest, neck, head, eyes, setMouth, arms, legs };
}

/* ---------- Movements. Each returns where the joints should be at time t. ---------- */

const rest = () => ({ l: [0, -0.13, 0.12, 0.1], r: [0, 0.13, 0.12, -0.1], chest: [0, 0, 0], head: [0, 0, 0], y: 0, curl: [0.35, 0.35], wrist: [0, 0], smile: 0.75, open: 0, round: 0, brow: 0, legs: 0, eyes: [0, 0] });
// Arms are [forward, outward, elbow forward, elbow sideways]; "l" is on the left of the screen.
const ACTIONS = {
  idle: (p, t) => { p.chest[1] = Math.sin(t * 0.55) * 0.05; p.head[2] = Math.sin(t * 0.6) * 0.035; },
  wave: (p, t) => {
    p.l = [0.25, -2.25, 0, -0.45 + Math.sin(t * 8.5) * 0.32];
    p.wrist[0] = Math.sin(t * 8.5 - 0.6) * 0.25; p.curl[0] = 0; p.head[2] = 0.11; p.smile = 1; p.open = 0.5; p.brow = 0.5;
  },
  pointRight: (p, t) => { p.r = [0.35, 1.38 + Math.sin(t * 3) * 0.05, 0.1, 0.08]; p.curl[1] = "point"; p.chest[1] = 0.2; p.head[1] = 0.42; p.smile = 0.9; p.open = 0.2; p.brow = 0.3; },
  pointLeft: (p, t) => { p.l = [0.35, -1.38 - Math.sin(t * 3) * 0.05, 0.1, -0.08]; p.curl[0] = "point"; p.chest[1] = -0.2; p.head[1] = -0.42; p.smile = 0.9; p.open = 0.2; p.brow = 0.3; },
  explain: (p, t) => {
    p.l = [-0.42 + Math.sin(t * 2.1) * 0.12, -0.24, -1.35 + Math.sin(t * 2.6) * 0.16, -0.35]; p.r = [-0.42 + Math.sin(t * 2.1 + 1.6) * 0.12, 0.24, -1.35 + Math.sin(t * 2.6 + 1.9) * 0.16, 0.35];
    p.curl = [0.12, 0.12]; p.head[0] = Math.sin(t * 2.4) * 0.05; p.head[2] = Math.sin(t * 1.3) * 0.05; p.smile = 0.7; p.open = 0.18 + 0.16 * Math.abs(Math.sin(t * 6.5) * Math.sin(t * 2.9)); p.brow = 0.25;
  },
  listen: (p, t) => { p.l = [-0.5, 0.1, -1.95, 0.5]; p.head = [0.1 + Math.max(0, Math.sin(t * 2)) * 0.06, 0.05, 0.13]; p.curl[0] = 0.5; p.smile = 0.45; p.brow = 0.35; },
  care: (p, t) => { p.l = [-0.55, 0.28, -1.75, 0.75]; p.r = [-0.6, -0.24, -1.7, -0.8]; p.head = [0.12, 0, 0.1 + Math.sin(t) * 0.02]; p.curl = [0.2, 0.2]; p.smile = 0.35; p.brow = -0.45; },
  // Quieter movements for a real conversation.
  attend: (p, t) => { p.head = [0.07 + Math.max(0, Math.sin(t * 1.3) - 0.55) * 0.16, Math.sin(t * 0.4) * 0.04, 0.09]; p.chest[0] = 0.04; p.smile = 0.5; p.brow = 0.3; p.l = [-0.12, -0.16, -0.5, 0.35]; p.r = [-0.12, 0.16, -0.5, -0.35]; },
  think: (p, t) => { p.head = [-0.05, 0.14, 0.1 + Math.sin(t * 0.8) * 0.03]; p.eyes = [0.55 + Math.sin(t * 0.7) * 0.12, 0.45]; p.smile = 0.3; p.brow = 0.35; p.l = [-0.55, 0.12, -1.9, 0.62]; p.curl[0] = 0.8; },
  converse: (p, t) => {
    const beat = Math.sin(t * 1.9) * Math.sin(t * 0.83);
    p.l = [-0.26 + beat * 0.12, -0.18, -0.95 - Math.max(0, beat) * 0.35, -0.12]; p.r = [-0.22 - beat * 0.1, 0.18, -0.85 + Math.min(0, beat) * 0.4, 0.12];
    p.curl = [0.2, 0.2]; p.head = [Math.sin(t * 1.7) * 0.035, Math.sin(t * 0.6) * 0.06, Math.sin(t * 0.9) * 0.045]; p.smile = 0.6; p.brow = 0.2 + beat * 0.15;
  },
  unsure: (p, t) => { p.head = [0.03, -0.08, -0.17 + Math.sin(t) * 0.02]; p.smile = 0.35; p.brow = 0.75; p.l = [-0.2, -0.3, -0.9, -0.3]; p.r = [-0.2, 0.3, -0.9, 0.3]; p.curl = [0.1, 0.1]; },
  glad: (p, t) => { p.head = [Math.sin(t * 5) * 0.07, 0, 0.05]; p.smile = 1; p.open = 0.22; p.brow = 0.55; p.l = [-0.5, 0.2, -1.8, 0.7]; p.r = [-0.5, -0.2, -1.8, -0.7]; p.curl = [0.2, 0.2]; },
  comfort: (p, t) => { p.head = [0.09 + Math.sin(t * 0.8) * 0.02, 0, 0.12]; p.smile = 0.3; p.brow = -0.4; p.l = [-0.5, 0.24, -1.7, 0.75]; p.curl[0] = 0.25; },
  celebrate: (p, t) => {
    const beat = Math.abs(Math.sin(t * 4.4)); p.l = [0, -2.65 + beat * 0.2, 0, -0.2]; p.r = [0, 2.65 - beat * 0.2, 0, 0.2]; p.y = beat * 0.15; p.curl = [0, 0]; p.smile = 1; p.open = 0.95; p.brow = 0.8; p.head[2] = Math.sin(t * 4.4) * 0.07;
  },
  walk: (p, t) => { const swing = Math.sin(t * 7.5); p.legs = swing * 0.42; p.l = [swing * 0.4, -0.13, -0.35, 0]; p.r = [-swing * 0.4, 0.13, -0.35, 0]; p.y = Math.abs(Math.cos(t * 7.5)) * 0.035; p.chest[1] = swing * 0.06; p.smile = 0.9; }
};
const ONCE = { wave: 2.8, celebrate: 2.6, glad: 1.9 };

export function createGuide(canvas, { name = "asha", view = "full", still = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: still });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  scene.add(new THREE.HemisphereLight("#fff1ea", "#b987ad", 1.9));
  for (const [color, power, ...at] of [["#fff0dd", 2.6, 2.4, 4.6, 4.5], ["#ff9cc4", 2.2, -4, 2.6, -2.2], ["#b9a2ff", 1.6, 4, 1.8, -3]]) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(...at);
    scene.add(light);
  }
  const person = buildPerson(name);
  scene.add(person.root);

  const shadow = mesh(new THREE.PlaneGeometry(1.9, 1.1), new THREE.MeshBasicMaterial({ map: softSpot("58,26,50", 0.42), transparent: true, depthWrite: false }), [0, 0.005, 0]);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const views = { full: { height: 3.75, center: 1.62 }, half: { height: 2.35, center: 2.28 }, face: { height: 1.55, center: 2.62 } };
  function resize() {
    const width = canvas.clientWidth || canvas.width;
    const height = canvas.clientHeight || canvas.height;
    if (!width || !height) return;
    renderer.setPixelRatio(still ? 2 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const frame = views[view];
    const tall = Math.max(frame.height, (view === "full" ? 2.5 : 1.7) / camera.aspect);
    camera.position.set(0, frame.center + 0.12, tall / 2 / Math.tan((camera.fov * Math.PI) / 360) + 0.4);
    camera.lookAt(0, frame.center, 0);
    camera.updateProjectionMatrix();
  }

  const pose = rest();
  const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
  let action = "idle", since = 0, time = 0, blinkAt = 1.6, entering = 0, enterFrom = 0, talking = false, lips = null;

  function step(dt) {
    time += dt;
    since += dt;
    if (ONCE[action] && since > ONCE[action]) { action = "idle"; since = 0; }
    const target = rest();
    ACTIONS.idle(target, time);
    if (entering > 0) {
      entering = Math.max(0, entering - dt);
      ACTIONS.walk(target, time);
      person.root.position.x = enterFrom * ease(entering / 1.7);
      person.root.rotation.y = -Math.sign(enterFrom) * 0.95 * Math.min(1, entering * 2.4);
      if (entering === 0) { person.root.rotation.y = 0; act("wave"); }
    } else ACTIONS[action](target, since);
    if (talking && action !== "explain") target.open = Math.max(target.open, 0.16 + 0.24 * Math.abs(Math.sin(time * 9) * Math.sin(time * 3.7)));

    // While real sound plays, the mouth follows it and nothing else.
    const shape = lips?.();
    if (shape) { target.open = shape.open; target.round = shape.round; target.smile *= 0.75; }

    for (const key of ["l", "r", "chest", "head"]) for (let i = 0; i < pose[key].length; i += 1) pose[key][i] = damp(pose[key][i], target[key][i], action === "wave" && key === "l" ? 13 : 8, dt);
    for (const key of ["y", "smile", "brow", "legs"]) pose[key] = damp(pose[key], target[key], 12, dt);
    pose.open = damp(pose.open, target.open, shape ? 34 : 20, dt);
    pose.round = damp(pose.round, target.round, 24, dt);
    for (let i = 0; i < 2; i += 1) pose.eyes[i] = damp(pose.eyes[i], target.eyes[i], 6, dt);

    const breath = Math.sin(time * 1.7);
    person.hips.position.y = 1.3 + pose.y;
    person.chest.scale.set(1 + breath * 0.006, 1 + breath * 0.004, 1 + breath * 0.012);
    person.chest.rotation.set(...pose.chest);
    gaze.x = damp(gaze.x, gaze.tx, 5, dt);
    gaze.y = damp(gaze.y, gaze.ty, 5, dt);
    person.neck.rotation.set(pose.head[0] - gaze.y * 0.16, pose.head[1] + gaze.x * 0.32, pose.head[2]);
    person.arms.forEach((arm, i) => {
      const [forward, outward, bend, twist] = i ? pose.r : pose.l;
      arm.shoulder.rotation.set(forward, 0, outward + breath * 0.012 * arm.side);
      arm.elbow.rotation.set(bend, 0, twist);
      arm.hand.rotation.z = damp(arm.hand.rotation.z, target.wrist[i], 12, dt);
      const curl = target.curl[i];
      arm.fingers.forEach((finger, index) => {
        const inner = arm.side > 0 ? 0 : 3;
        const bendTo = curl === "point" ? (index === inner ? 0 : 1.75) : curl;
        finger.rotation.x = damp(finger.rotation.x, bendTo, 10, dt);
      });
    });
    person.legs.forEach((leg, i) => { leg.rotation.x = (i ? -1 : 1) * pose.legs; });

    blinkAt -= dt;
    if (blinkAt < -0.16) blinkAt = 2.2 + Math.abs(Math.sin(time * 12.9)) * 2.6;
    const blink = blinkAt < 0 ? Math.sin((-blinkAt / 0.16) * Math.PI) : 0;
    const squint = 0.1 + pose.smile * 0.1;
    for (const eye of person.eyes) {
      eye.lid.rotation.x = -0.92 + squint + blink * (1.25 - squint);
      eye.iris.position.x = (gaze.x + pose.eyes[0]) * 0.024;
      eye.iris.position.y = (gaze.y + pose.eyes[1]) * 0.016 - 0.004;
      eye.brow.position.y = 0.165 + pose.brow * 0.028;
      eye.brow.rotation.z = pose.brow < 0 ? eye.side * pose.brow * 0.42 : 0;
    }
    person.setMouth(pose.smile, pose.open, pose.round);
    shadow.position.x = person.root.position.x;
    shadow.scale.setScalar(1 - pose.y * 1.4);
  }

  const act = (next) => { if (ACTIONS[next]) { action = next; since = 0; } };
  const draw = () => renderer.render(scene, camera);

  let frame = 0, last = 0, running = false;
  const loop = (now) => {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    // 30 frames a second is smooth enough, and easier on small phones.
    if (now - last < 31) return;
    step(Math.min(0.08, (now - last) / 1000));
    last = now;
    draw();
  };
  resize();

  return {
    act,
    enter: (from = -3.4) => { entering = 1.7; enterFrom = from; person.root.position.x = from; },
    talk: (value) => { talking = value; },
    // A function giving { open, round } from the sound now playing, or null when silent.
    lipsFrom: (read) => { lips = read; },
    mouth: () => pose.open,
    look: (x, y) => { gaze.tx = THREE.MathUtils.clamp(x, -1, 1); gaze.ty = THREE.MathUtils.clamp(y, -1, 1); },
    start: () => { if (!running) { running = true; last = performance.now(); frame = requestAnimationFrame(loop); } },
    stop: () => { running = false; cancelAnimationFrame(frame); },
    resize: () => { resize(); draw(); },
    // For still pictures: jump to a moment in a movement.
    pose: (next, seconds = 1) => { act(next); for (let i = 0; i < seconds * 60; i += 1) step(1 / 60); draw(); },
    dispose: () => {
      running = false;
      cancelAnimationFrame(frame);
      scene.traverse((object) => { object.geometry?.dispose(); object.material?.map?.dispose(); object.material?.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
