import * as THREE from 'three';
import { SUBCITIES, LANDMARKS } from './data.js';
import { project, pointInPoly, area, distToPoly, bbox, labelPoint } from './geo.js';
import { buildModel } from './models.js';
import { plaster, oak, speckle, surfaces, rng } from './textures.js';
import { paperMaterial } from './view.js';
import { makePins, BADGE } from './pins.js';

export const MODEL_SCALE = 2.3;
const INK = '#4a4650';

// ---------- load data + fonts ----------
const bin = (f) => fetch(f).then((r) => r.arrayBuffer()).then(parseLines);
const [bounds, LINES, LAND] = await Promise.all([
  fetch('data/boundaries.json').then((r) => r.json()), bin('data/map.bin'), bin('data/blocks.bin'),
  document.fonts.load('900 80px Montserrat'), document.fonts.load('700 40px Montserrat'), document.fonts.load('600 40px "Noto Sans Ethiopic"', 'አዲስ'),
]);
function parseLines(buf) {
  const dv = new DataView(buf), out = {}, dec = new TextDecoder();
  let o = 2;
  for (let c = dv.getUint16(0, true); c > 0; c--) {
    const len = dv.getUint8(o); o += 1;
    const name = dec.decode(new Uint8Array(buf, o, len)); o += len;
    const lines = new Array(dv.getUint32(o, true)); o += 4;
    for (let i = 0; i < lines.length; i++) {
      const np = dv.getUint16(o, true); o += 2;
      const arr = new Float32Array(np * 2);
      for (let k = 0; k < np * 2; k++, o += 2) arr[k] = dv.getInt16(o, true) / 1000;
      lines[i] = arr;
    }
    out[name] = lines;
  }
  return out;
}

// ---------- sub-cities ----------
export const cells = SUBCITIES.map((s) => {
  const ring = bounds.subcities.find((b) => b.name === s.osm).rings[0];
  return { ...s, ring, area: Math.abs(area(ring)) };
});
export const byId = Object.fromEntries(cells.map((c) => [c.id, c]));
const cityRing = bounds.city[0], cb = bbox(cityRing);
export const PAPER = { x0: cb.x0 - 2.4, x1: cb.x1 + 2.4, z0: cb.z0 - 5.6, z1: cb.z1 + 2.6 };
PAPER.w = PAPER.x1 - PAPER.x0; PAPER.d = PAPER.z1 - PAPER.z0;
PAPER.cx = (PAPER.x0 + PAPER.x1) / 2; PAPER.cz = (PAPER.z0 + PAPER.z1) / 2;
PAPER.r = Math.hypot(PAPER.w, PAPER.d) / 2 + 2;

// A small picture with one colour per sub-city, for fast "where am I" lookups.
const MASK = 1024, mc = document.createElement('canvas');
mc.width = mc.height = MASK;
const mctx = mc.getContext('2d', { willReadFrequently: true });
const toMask = (x, z) => [((x - PAPER.x0) / PAPER.w) * MASK, ((z - PAPER.z0) / PAPER.d) * MASK];
cells.forEach((c, i) => {
  mctx.fillStyle = `rgb(${i + 1},0,0)`; mctx.beginPath();
  c.ring.forEach(([x, z], k) => (k ? mctx.lineTo : mctx.moveTo).call(mctx, ...toMask(x, z)));
  mctx.fill();
});
const mask = mctx.getImageData(0, 0, MASK, MASK).data;
export function cellAt(x, z) {
  const [u, v] = toMask(x, z).map(Math.floor);
  if (u < 0 || v < 0 || u >= MASK || v >= MASK) return null;
  return cells[mask[(v * MASK + u) * 4] - 1] ?? null;
}
const inCity = (x, z) => !!cellAt(x, z);
for (const a of cells) {
  const pts = a.ring.filter((_, i) => i % 4 === 0);
  a.next = cells.filter((b) => b !== a && pts.some((p) => distToPoly(p, b.ring) < 0.05)).map((b) => b.id);
}

// ---------- landmarks ----------
export const landmarks = LANDMARKS.map((l, i) => {
  const xz = project(...l.at);
  return { ...l, i, xz, cell: cells.find((c) => pointInPoly(xz, c.ring)) };
});
export const models = landmarks.filter((l) => l.model);
const probe = document.createElement('canvas').getContext('2d');
for (const l of landmarks) if (l.noBadge) { // drawn inside another landmark's model
  l.host = models.reduce((p, o) => (Math.hypot(o.xz[0] - l.xz[0], o.xz[1] - l.xz[1]) < Math.hypot(p.xz[0] - l.xz[0], p.xz[1] - l.xz[1]) ? o : p));
}
// Models are only made when someone opens them. They stand on their real spot.
export function modelOf(l) {
  const h = l.host ?? l;
  if (!h.model) return null;
  if (!h.obj) {
    const g = h.obj = new THREE.Group(), m = buildModel(h.model, h.i * 7919 + 13);
    h.size = MODEL_SCALE * (h.scale ?? 1);
    m.scale.setScalar(h.size);
    m.rotation.y = ((h.rot ?? 0) * Math.PI) / 180;
    g.add(m);
    const b = new THREE.Box3().setFromObject(g);
    h.top = b.max.y; h.hx = Math.max(b.max.x, -b.min.x); h.hz = Math.max(b.max.z, -b.min.z);
    g.position.set(h.xz[0], 0.012, h.xz[1]);
    g.visible = false;
    layers.models.add(g);
  }
  return h;
}

// ---------- scene ----------
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#b9b3aa');
export const layers = { colours: new THREE.Group(), streets: new THREE.Group(), models: new THREE.Group(), pins: new THREE.Group(), places: new THREE.Group() };
Object.values(layers).forEach((g) => scene.add(g));
layers.colours.visible = false;

{ // plaster wall
  const p = plaster();
  for (const t of [p.map, p.bump]) t.repeat.set(20, 20);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c2bdb7', map: p.map, bumpMap: p.bump, bumpScale: 5, roughness: 0.96 }));
  m.position.set(PAPER.cx, -0.9, PAPER.cz); m.renderOrder = -2; m.receiveShadow = true; scene.add(m);
}
{ // paper
  const grain = speckle(512, 243, 255, 128, 2, 77);
  grain.repeat.set(PAPER.w / 2.2, PAPER.d / 2.2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(PAPER.w + 0.2, PAPER.d + 0.2).rotateX(-Math.PI / 2), paperMaterial({ color: '#fbfafa', map: grain, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 40 })); // pushed back a hair so the ink on it never flickers
  m.position.set(PAPER.cx, 0, PAPER.cz); m.receiveShadow = true; scene.add(m);
}
{ // oak box frame, mitred corners. Profile = [distance out from the paper, height]
  const F = 1.15, T = 1.25, R = 0.07, prof = [[0, -0.02], [0, T - R]];
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; prof.push([R - Math.cos(a) * R, T - R + Math.sin(a) * R]); }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; prof.push([F - R + Math.sin(a) * R, T - R + Math.cos(a) * R]); }
  prof.push([F, -0.9]);
  const corner = (o) => [[PAPER.x0 - o, PAPER.z0 - o], [PAPER.x1 + o, PAPER.z0 - o], [PAPER.x1 + o, PAPER.z1 + o], [PAPER.x0 - o, PAPER.z1 + o]];
  const at = [0]; for (let i = 1; i < prof.length; i++) at.push(at[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  for (let s = 0; s < 4; s++) {
    const pos = [], uv = [], nor = [], along = s % 2 ? 1 : 0, L = 15.5, V = 4.2;
    const w = oak(11 + s * 7);
    w.map.wrapS = w.bump.wrapS = THREE.MirroredRepeatWrapping; // one long board, no seam
    for (let i = 0; i < prof.length - 1; i++) {
      const [a, b] = [prof[i], prof[i + 1]], ca = corner(a[0]), cb2 = corner(b[0]);
      const P = [ca[s], ca[(s + 1) % 4], cb2[(s + 1) % 4], cb2[s]], Y = [a[1], a[1], b[1], b[1]], VV = [at[i], at[i], at[i + 1], at[i + 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(P[k][0], Y[k], P[k][1]); uv.push(P[k][along] / L + s * 0.37, VV[k] / V + s * 0.21); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: w.map, bumpMap: w.bump, bumpScale: 2.2, roughness: 0.66, side: THREE.DoubleSide, color: '#d6cdc2' }));
    m.castShadow = m.receiveShadow = true; m.material.shadowSide = THREE.DoubleSide; scene.add(m);
  }
}

// ---------- printing ----------
let order = 1;
const ink = (color, o = {}) => paperMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...o });
function print(geo, mat, parent = scene, y = 0.003) {
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y; m.renderOrder = order++; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const EDGE = 0.12;
const inPaper = (x, z) => x > PAPER.x0 + EDGE && x < PAPER.x1 - EDGE && z > PAPER.z0 + EDGE && z < PAPER.z1 - EDGE;
// Split lines into the part inside the city and the part outside it (up to the paper edge)
function split(lines) {
  const inside = [], outside = [];
  for (const L of lines) {
    let cur = [], where = null;
    const flush = () => { if (cur.length >= 4 && where) (where === 1 ? inside : outside).push(new Float32Array(cur)); };
    for (let i = 0; i < L.length; i += 2) {
      const x = L[i], z = L[i + 1], w = inCity(x, z) ? 1 : inPaper(x, z) ? 2 : 0;
      if (w !== where) { if (w && where) cur.push(x, z); flush(); cur = w && where ? [x, z] : []; where = w; if (cur.length) continue; }
      if (w) cur.push(x, z);
    }
    flush();
  }
  return { inside, outside };
}
// Thick lines with round ends. h > 0 makes a raised strip with side walls.
function ribbon(lines, width, h = 0, caps = true) {
  const pos = [], idx = [], half = width / 2;
  for (const L of lines) {
    const n = L.length / 2;
    if (n < 2) continue;
    const start = pos.length / 3, S = h ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = L[i * 2], z = L[i * 2 + 1];
      let dx = L[b * 2] - L[a * 2], dz = L[b * 2 + 1] - L[a * 2 + 1];
      const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      pos.push(x - dz * half, h, z + dx * half, x + dz * half, h, z - dx * half);
      if (h) pos.push(x - dz * half, 0, z + dx * half, x + dz * half, 0, z - dx * half);
    }
    for (let i = 0; i < n - 1; i++) {
      const p = start + i * S, q = p + S;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
      if (h) idx.push(p + 2, q + 2, p, p, q + 2, q, p + 1, q + 1, p + 3, p + 3, q + 1, q + 3);
    }
    if (caps) for (const i of [0, n - 1]) {
      const c = pos.length / 3, x = L[i * 2], z = L[i * 2 + 1];
      pos.push(x, h, z);
      for (let k = 0; k < 8; k++) pos.push(x + Math.cos((k * Math.PI) / 4) * half, h, z + Math.sin((k * Math.PI) / 4) * half);
      for (let k = 0; k < 8; k++) idx.push(c, c + 1 + ((k + 1) % 8), c + 1 + k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (h) return g;
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
const raised = (lines, w, h) => { const g = ribbon(lines, w, h).toNonIndexed(); g.computeVertexNormals(); return g; };
// Filled shapes. pick(i, area) gives each one its colour.
function fills(shapes, pick) {
  const pos = [], col = [], c = new THREE.Color();
  shapes.forEach((L, i) => {
    const pts = [];
    for (let k = 0; k < L.length; k += 2) pts.push(new THREE.Vector2(L[k], L[k + 1]));
    if (pts.length > 3 && pts[0].equals(pts[pts.length - 1])) pts.pop();
    if (pts.length < 3) return;
    c.set(pick(i, Math.abs(THREE.ShapeUtils.area(pts))));
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) for (const k of t) { pos.push(pts[k].x, 0, pts[k].y); col.push(c.r, c.g, c.b); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const S = layers.streets, r = rng(99);
const BLOCK = ['#ddd5e2', '#d3c8da', '#e6e0ea', '#cbbfd4', '#ece8ee', '#d8cedf', '#c5b8cf'];
print(fills(LAND.block, (_, a) => (a > 0.5 ? '#ebe6ed' : BLOCK[(r() * BLOCK.length) | 0])), ink('#fff', { vertexColors: true }), S);
print(fills(LAND.green, () => '#cfdcbd'), ink('#fff', { vertexColors: true, opacity: 0.9 }), S);
const HOUSE = ['#ae9ebb', '#a392b2', '#b9abc4', '#9988a9'];
print(fills(LAND.building, () => HOUSE[(r() * 4) | 0]), ink('#fff', { vertexColors: true }), S);
// sub-city colours: off until asked for, or while one is picked
for (const c of cells) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(c.ring.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(Math.PI / 2);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  c.wash = print(g, ink(c.color, { opacity: 0.2, blending: THREE.MultiplyBlending, premultipliedAlpha: true }));
  c.wash.material.blending = THREE.NormalBlending; c.wash.material.premultipliedAlpha = false;
}
const river = split(LINES.river), stream = split(LINES.stream);
print(ribbon([...river.inside, ...river.outside], 0.06), ink('#b3cbdc'), S);
print(ribbon(stream.inside, 0.022, 0, false), ink('#c3d5e2'), S);
const road = Object.fromEntries(['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'rail', 'light_rail'].map((k) => [k, split(LINES[k])]));
print(ribbon(road.minor.inside, 0.026, 0, false), ink('#fbfafb'), S);
print(ribbon(road.minor.inside, 0.0085, 0, false), ink('#a59bb0'), S);
const outer = ink('#cfc8d3', { opacity: 0.55 });
print(ribbon([...road.tertiary.outside, ...road.secondary.outside], 0.022), outer, S);
print(ribbon([...road.primary.outside, ...road.trunk.outside], 0.05), ink('#c3bbcb', { opacity: 0.8 }), S);
const line = (k, w, edge, fill) => { print(ribbon(road[k].inside, w + 0.02), ink(edge), S); print(ribbon(road[k].inside, w), ink(fill), S); };
line('tertiary', 0.028, '#a59db1', '#cfc7d8');
line('secondary', 0.045, '#8c83a0', '#b3aac6');
line('primary', 0.064, '#756c93', '#968db3');
print(ribbon(road.rail.inside, 0.028), ink('#8d8791'), S);
print(ribbon(road.light_rail.inside, 0.075), ink('#fbf9fa'), S);
print(ribbon(road.light_rail.inside, 0.042), ink('#4f8f6d'), S);
{ // the big ring road and highways: dark asphalt laid on top of the print
  const a = new THREE.Mesh(raised(road.trunk.inside, 0.235, 0.03), new THREE.MeshStandardMaterial({ color: '#8f8982', roughness: 0.95, envMapIntensity: 0.4 }));
  const b = new THREE.Mesh(raised(road.trunk.inside, 0.198, 0.045), new THREE.MeshStandardMaterial({ color: '#333233', roughness: 0.96, envMapIntensity: 0.4 }));
  const c = new THREE.Mesh(ribbon(road.trunk.inside, 0.01, 0, false), new THREE.MeshStandardMaterial({ color: '#a89d84', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 }));
  c.position.y = 0.0465;
  for (const m of [a, b, c]) { m.castShadow = m !== c; m.receiveShadow = true; S.add(m); }
}
for (const c of cells) {
  const ring = new Float32Array([...c.ring, c.ring[0]].flat());
  // dashes, cut from the real border
  const dash = []; let cur = [ring[0], ring[1]], left = 0.24, on = true;
  for (let i = 2; i < ring.length; i += 2) {
    let x = ring[i - 2], z = ring[i - 1]; const X = ring[i], Z = ring[i + 1];
    let d = Math.hypot(X - x, Z - z);
    while (d > left) { x += ((X - x) * left) / d; z += ((Z - z) * left) / d; d -= left; if (on) { cur.push(x, z); dash.push(new Float32Array(cur)); } on = !on; left = on ? 0.24 : 0.16; cur = [x, z]; }
    left -= d; if (on) cur.push(X, Z);
  }
  print(ribbon(dash, 0.03, 0, false), ink('#7c7386', { opacity: 0.9 }));
  c.outline = print(ribbon([ring], 0.12), ink(c.color)); c.outline.visible = false;
}

// ---------- printed words ----------
function word(draw, wc, hc, widthKm, x, z, parent = scene, y = 0.004) {
  const c = document.createElement('canvas'); c.width = wc; c.height = hc;
  draw(c.getContext('2d'), wc, hc);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const m = print(new THREE.PlaneGeometry(widthKm, (widthKm * hc) / wc).rotateX(-Math.PI / 2), ink('#fff', { map: t }), parent, y);
  m.position.x = x; m.position.z = z; m.renderOrder = 900;
  return m;
}
function spaced(g, text, x, y, gap) {
  const ch = [...text], w = ch.map((q) => g.measureText(q).width), total = w.reduce((a, b) => a + b, 0) + gap * (ch.length - 1);
  g.textAlign = 'left';
  let cx = x - total / 2;
  ch.forEach((q, i) => { g.fillText(q, cx, y); cx += w[i] + gap; });
  return total;
}
// one line of text, sized in km
function textLine(text, km, x, z, { weight = 700, color = INK, gap = 0.06, alpha = 1, font = 'Montserrat', halo = false, y = 0.004, parent = scene } = {}) {
  const px = 72; probe.font = `${weight} ${px}px ${font}`;
  const w = Math.ceil([...text].reduce((a, q) => a + probe.measureText(q).width + px * gap, 0)) + (halo ? 48 : 24), h = 104;
  return word((g) => { g.font = `${weight} ${px}px ${font}`; g.fillStyle = color; g.globalAlpha = alpha; g.textBaseline = 'middle';
    if (halo) { g.save(); g.fillStyle = 'rgba(250,248,249,.9)'; g.filter = 'blur(9px)'; g.fillRect(20, 22, w - 40, h - 44); g.restore(); g.fillStyle = color; }
    spaced(g, text, w / 2, h / 2, px * gap); }, w, h, (km * w) / px, x, z, parent, y);
}
word((g, W) => {
  g.fillStyle = '#3b3a3d'; g.textBaseline = 'alphabetic';
  g.font = '900 280px Montserrat'; spaced(g, 'ADDIS ABABA', W / 2, 270, 8);
  g.font = '800 112px Montserrat'; g.textAlign = 'right'; g.fillText('ETHIOPIA', W / 2 - 26, 410);
  g.font = '600 104px "Noto Sans Ethiopic"'; g.fillStyle = '#4d4853'; g.textAlign = 'left'; g.fillText('አዲስ አበባ', W / 2 + 26, 408);
}, 2300, 460, 12.8, PAPER.cx - 0.9, PAPER.z0 + 3.0);
word((g, W) => { // scale bar
  const k = W / 6.4; g.fillStyle = g.strokeStyle = INK; g.lineWidth = 5; g.font = '700 38px Montserrat'; g.textAlign = 'center';
  for (let i = 0; i < 5; i++) { if (i % 2 === 0) g.fillRect(k * 0.5 + i * k, 40, k, 16); g.strokeRect(k * 0.5 + i * k, 40, k, 16); }
  for (let i = 0; i <= 5; i++) g.fillText(i === 5 ? '5 km' : i, k * 0.5 + i * k, 104);
}, 1280, 130, 6.4, PAPER.x0 + 4.4, PAPER.z1 - 1.1);
textLine('Map data © OpenStreetMap contributors', 0.27, PAPER.x1 - 4, PAPER.z1 - 0.7, { weight: 600, gap: 0.02, alpha: 0.75 });

// Sub-city names go in the roomiest free spot inside their own border.
const small = landmarks.filter((l) => !l.host).flatMap((l) => (l.model ? [[l.xz[0], l.xz[1]], [l.xz[0], l.xz[1] - 0.45], [l.xz[0], l.xz[1] - 0.9]] : [-0.5, 0, 0.5].map((k) => [l.xz[0] + k, l.xz[1] + 0.2])));
const trunk = road.trunk.inside.flatMap((L) => Array.from({ length: L.length / 2 }, (_, i) => [L[i * 2], L[i * 2 + 1]]));
for (const c of cells) {
  const b = bbox(c.ring), name = c.name.toUpperCase(), full = Math.min(0.82, Math.max(0.42, Math.sqrt(c.area) * 0.085));
  c.labelAt = labelPoint(c.ring);
  let spot = null;
  for (const size of [full, full * 0.8, full * 0.62, full * 0.48]) {
    const hw = name.length * size * 0.5, hh = size * 1.15;
    for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
      const x = b.x0 + ((b.x1 - b.x0) * i) / 30, z = b.z0 + ((b.z1 - b.z0) * j) / 30;
      if (![-1, -0.5, 0, 0.5, 1].every((k) => pointInPoly([x + hw * k * 0.96, z], c.ring))) continue;
      const hits = (ps) => ps.filter(([X, Z]) => Math.abs(X - x) < hw + 0.2 && Z > z - hh * 0.7 && Z < z + hh * 1.7).length;
      const score = Math.min(1.5, distToPoly([x, z], c.ring)) - hits(small) * 1.5 - Math.min(2, hits(trunk) * 0.2);
      if (!spot || score > spot.score) spot = { x, z, size, score };
    }
    if (spot?.score > 0.2) break;
  }
  if (!spot) continue;
  const col = '#' + new THREE.Color(c.color).lerp(new THREE.Color('#5a5168'), 0.45).getHexString();
  textLine(name, spot.size, spot.x, spot.z, { weight: 800, color: col, gap: 0.22, alpha: 0.92 });
  textLine(c.amharic, spot.size * 0.72, spot.x, spot.z + spot.size * 1.15, { weight: 600, color: col, gap: 0, font: '"Noto Sans Ethiopic"', alpha: 0.8 });
}

// ---------- put the landmarks on the map ----------
for (const l of landmarks) {
  if (l.host) continue;
  l.mark = new THREE.Group();
  (l.model ? layers.pins : layers.places).add(l.mark);
  dot(...l.xz, BADGE[l.cat], l.model ? 0.75 : 1, l.mark);
}
makePins(models, layers.pins);
function dot(x, z, col, k, parent) {
  const g = (q) => new THREE.CircleGeometry(q * k, 28).rotateX(-Math.PI / 2);
  parent.position.set(x, 0, z);
  print(g(0.15), ink('#fff'), parent, 0.0045); print(g(0.105), ink(col), parent, 0.0045);
}

// used while the sky shadow is baked: the frame throws shade but is not drawn
export function hideForBake() {
  const mats = new Set(Object.values(surfaces()).map((s) => s.mat));
  const flats = [];
  layers.pins.visible = false;
  scene.traverse((o) => { if (o.isMesh && !mats.has(o.material) && !o.castShadow && o.visible) { flats.push(o); o.visible = false; } else if (o.isMesh) mats.add(o.material); });
  mats.forEach((m) => { m.colorWrite = false; m.depthWrite = false; });
  return () => { layers.pins.visible = true; flats.forEach((o) => { o.visible = true; }); mats.forEach((m) => { m.colorWrite = true; m.depthWrite = true; }); };
}
