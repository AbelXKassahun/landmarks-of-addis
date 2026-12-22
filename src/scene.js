import * as THREE from 'three';
import { SUBCITIES, LANDMARKS } from './data.js';
import { project, pointInPoly, area, distToPoly, bbox, labelPoint } from './geo.js';
import { buildModel } from './models.js';
import { plaster, oak, speckle, surfaces, rng } from './textures.js';
import { paperMaterial } from './view.js';
import { makePins } from './pins.js';

export const MODEL_SCALE = 2.3;
export const BLUE = '#0946f8', WHITE = '#f5f7ff';
const INK = WHITE, MONO = '"Space Mono"';

// ---------- load data + fonts ----------
const bin = (f) => fetch(f).then((r) => r.arrayBuffer()).then(parseLines);
const [bounds, LINES, LAND, STREETS] = await Promise.all([
  fetch('data/boundaries.json').then((r) => r.json()), bin('data/map.bin'), bin('data/blocks.bin'), fetch('data/streets.json').then((r) => r.json()),
  document.fonts.load('700 80px "Space Mono"'), document.fonts.load('400 40px "Space Mono"'), document.fonts.load('600 40px "Noto Sans Ethiopic"', 'አዲስ'),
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
// White clay with blue-grey shade, like an architect's model on the blue print.
// Dark parts stay a little darker so windows, roofs and trees still read.
const CLAY = new Map(), LIT = new THREE.Color('#ffffff'), SHADE = new THREE.Color('#7f9bf0'), _k = new THREE.Color();
function clay(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material, shiny = src.metalness > 0.2;
    if (!CLAY.has(src)) {
      const m = src.clone();
      m.map = null; m.color.set(shiny ? '#5d86ff' : '#ffffff');
      if (shiny) { m.metalness = 0.4; m.roughness = Math.max(0.12, src.roughness); }
      CLAY.set(src, m);
    }
    o.material = CLAY.get(src);
    const c = o.geometry.attributes.color;
    if (!c) return;
    for (let i = 0; i < c.count; i++) {
      const L = 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), t = shiny ? 1 : Math.min(1, 0.25 + Math.pow(L, 0.5) * 0.95);
      _k.copy(SHADE).lerp(LIT, t); c.setXYZ(i, _k.r, _k.g, _k.b);
    }
  });
}
export function modelOf(l) {
  const h = l.host ?? l;
  if (!h.model) return null;
  if (!h.obj) {
    const g = h.obj = new THREE.Group(), m = buildModel(h.model, h.i * 7919 + 13);
    clay(m);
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
scene.background = new THREE.Color('#c9cbd0');
export const layers = { colours: new THREE.Group(), streets: new THREE.Group(), models: new THREE.Group(), pins: new THREE.Group(), places: new THREE.Group() };
Object.values(layers).forEach((g) => scene.add(g));
layers.colours.visible = false;

{ // plaster wall
  const p = plaster();
  for (const t of [p.map, p.bump]) t.repeat.set(20, 20);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d2d4d8', map: p.map, bumpMap: p.bump, bumpScale: 2.6, roughness: 0.96 }));
  m.position.set(PAPER.cx, -0.9, PAPER.cz); m.renderOrder = -2; m.receiveShadow = true; scene.add(m);
}
{ // paper
  const grain = speckle(512, 243, 255, 128, 2, 77);
  grain.repeat.set(PAPER.w / 2.2, PAPER.d / 2.2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(PAPER.w + 0.2, PAPER.d + 0.2).rotateX(-Math.PI / 2), paperMaterial({ color: BLUE, map: grain, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 40 })); // pushed back a hair so the ink on it never flickers
  m.position.set(PAPER.cx, 0, PAPER.cz); m.receiveShadow = true; scene.add(m);
}
{ // white painted wooden box frame, mitred corners. Profile = [distance out from the paper, height]
  const F = 1.15, T = 1.25, R = 0.07, prof = [[0, -0.02], [0, T - R]];
  for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; prof.push([R - Math.cos(a) * R, T - R + Math.sin(a) * R]); }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; prof.push([F - R + Math.sin(a) * R, T - R + Math.cos(a) * R]); }
  prof.push([F, -0.9]);
  const corner = (o) => [[PAPER.x0 - o, PAPER.z0 - o], [PAPER.x1 + o, PAPER.z0 - o], [PAPER.x1 + o, PAPER.z1 + o], [PAPER.x0 - o, PAPER.z1 + o]];
  const at = [0]; for (let i = 1; i < prof.length; i++) at.push(at[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const paint = speckle(256, 238, 255, 48, 2, 31);
  for (let s = 0; s < 4; s++) {
    const pos = [], uv = [], nor = [], along = s % 2 ? 1 : 0, L = 15.5, V = 4.2;
    const w = oak(11 + s * 7);
    w.bump.wrapS = THREE.MirroredRepeatWrapping; // one long board, no seam: the grain shows through the paint
    for (let i = 0; i < prof.length - 1; i++) {
      const [a, b] = [prof[i], prof[i + 1]], ca = corner(a[0]), cb2 = corner(b[0]);
      const P = [ca[s], ca[(s + 1) % 4], cb2[(s + 1) % 4], cb2[s]], Y = [a[1], a[1], b[1], b[1]], VV = [at[i], at[i], at[i + 1], at[i + 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(P[k][0], Y[k], P[k][1]); uv.push(P[k][along] / L + s * 0.37, VV[k] / V + s * 0.21); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paint, bumpMap: w.bump, bumpScale: 0.9, roughness: 0.55, side: THREE.DoubleSide, color: '#f3f2ef' }));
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
// Cut lines into dashes: on km of line, then off km of gap.
function dashes(lines, on, off) {
  const out = [];
  for (const L of lines) {
    let cur = [L[0], L[1]], left = on, draw = true;
    for (let i = 2; i < L.length; i += 2) {
      let x = L[i - 2], z = L[i - 1]; const X = L[i], Z = L[i + 1];
      let d = Math.hypot(X - x, Z - z);
      while (d > left) { x += ((X - x) * left) / d; z += ((Z - z) * left) / d; d -= left; if (draw) { cur.push(x, z); out.push(new Float32Array(cur)); } draw = !draw; left = draw ? on : off; cur = [x, z]; }
      left -= d; if (draw) cur.push(X, Z);
    }
    if (draw && cur.length >= 4) out.push(new Float32Array(cur));
  }
  return out;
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
function fills(shapes, pick, tile = 1) {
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
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 !== 1).map((v) => v / tile), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const S = layers.streets;
// halftone: a white dot on blue, tiled. Far away the dots blur into a lighter blue.
function dots(r, two = false) {
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = BLUE; g.fillRect(0, 0, N, N); g.fillStyle = WHITE;
  const at = two ? [[16, 16], [48, 48]] : [[32, 32]];
  for (const [x, y] of at) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}
print(fills(LAND.block, () => '#fff', 0.034), ink('#fff', { vertexColors: true, map: dots(6.2) }), S);
print(fills(LAND.green, () => '#fff', 0.05), ink('#fff', { vertexColors: true, map: dots(5.4, true) }), S);
print(fills(LAND.building, () => '#2c5ffa'), ink('#fff', { vertexColors: true }), S);
// sub-city colours: shades of deep blue, so next-door sub-cities differ. Off until asked for, or while one is picked.
const NAVY = '#001766', TONES = [0.1, 0.55, 0.28, 0.62, 0.18, 0.44, 0.04, 0.58, 0.36, 0.22];
cells.forEach((c, i) => { c.tone = TONES[i % TONES.length]; c.swatch = '#' + new THREE.Color(BLUE).lerp(new THREE.Color(NAVY), c.tone).getHexString(); });
// sub-city colours: off until asked for, or while one is picked
const river = split(LINES.river), stream = split(LINES.stream);
print(ribbon([...river.inside, ...river.outside], 0.055), ink('#7d9fff'), S);
print(ribbon(stream.inside, 0.02, 0, false), ink('#5b86fb'), S);
const road = Object.fromEntries(['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'rail', 'light_rail'].map((k) => [k, split(LINES[k])]));
print(ribbon([...road.tertiary.outside, ...road.secondary.outside], 0.012), ink(WHITE, { opacity: 0.35 }), S);
print(ribbon([...road.primary.outside, ...road.trunk.outside], 0.03), ink(WHITE, { opacity: 0.6 }), S);
// blue streets with thin white edges. All edges first, then all fills, so crossings join cleanly.
export const ROAD_W = { minor: 0.022, tertiary: 0.036, secondary: 0.052, primary: 0.072, trunk: 0.15 };
const EDGE_W = { minor: 0.0032, tertiary: 0.0045, secondary: 0.0055, primary: 0.0065, trunk: 0.01 };
for (const k in ROAD_W) print(ribbon(road[k].inside, ROAD_W[k] + EDGE_W[k] * 2, 0, k !== 'minor'), ink(WHITE), S);
for (const k in ROAD_W) print(ribbon(road[k].inside, ROAD_W[k], 0, k !== 'minor'), ink(BLUE), S);
{ // railway: a thin line with ties. Light rail: a double line.
  const ties = [];
  for (const L of road.rail.inside) {
    let left = 0;
    for (let i = 2; i < L.length; i += 2) {
      const x0 = L[i - 2], z0 = L[i - 1], dx = L[i] - x0, dz = L[i + 1] - z0, d = Math.hypot(dx, dz) || 1;
      for (; left < d; left += 0.09) { const x = x0 + (dx * left) / d, z = z0 + (dz * left) / d, nx = (-dz / d) * 0.022, nz = (dx / d) * 0.022; ties.push(new Float32Array([x - nx, z - nz, x + nx, z + nz])); }
      left -= d;
    }
  }
  print(ribbon(road.rail.inside, 0.008), ink(WHITE), S);
  print(ribbon(ties, 0.008, 0, false), ink(WHITE), S);
  print(ribbon(dashes(road.light_rail.inside, 0.07, 0.045), 0.013, 0, false), ink(WHITE), S);
}
for (const c of cells) {
  const ring = new Float32Array([...c.ring, c.ring[0]].flat()), dash = dashes([ring], 0.2, 0.12);
  print(ribbon(dash, 0.026, 0, false), ink(WHITE, { opacity: 0.85 }));
  c.outline = print(ribbon([ring], 0.09), ink(WHITE)); c.outline.visible = false;
}

// the shades go over the streets, so a whole sub-city reads as one patch
for (const c of cells) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(c.ring.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(Math.PI / 2);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  c.wash = print(g, ink(NAVY, { opacity: c.tone }));
}

// ---------- printed words ----------
function word(draw, wc, hc, widthKm, x, z, parent = scene, y = 0.004, rot = 0) {
  const c = document.createElement('canvas'); c.width = wc; c.height = hc;
  draw(c.getContext('2d'), wc, hc);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const m = print(new THREE.PlaneGeometry(widthKm, (widthKm * hc) / wc).rotateX(-Math.PI / 2).rotateY(rot), ink('#fff', { map: t }), parent, y);
  m.position.x = x; m.position.z = z; m.renderOrder = 900;
  return m;
}
function spaced(g, text, x, y, gap, align = 'center') {
  const ch = [...text], w = ch.map((q) => g.measureText(q).width), total = w.reduce((a, b) => a + b, 0) + gap * (ch.length - 1);
  g.textAlign = 'left';
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ch.forEach((q, i) => { g.fillText(q, cx, y); cx += w[i] + gap; });
  return total;
}
const textWidth = (text, px, weight, font, gap) => { probe.font = `${weight} ${px}px ${font}`; return [...text].reduce((a, q) => a + probe.measureText(q).width + px * gap, 0) - px * gap; };
// one line of text, sized in km. plate = a blue band behind the letters (km high), so street lines stop at the name.
// halo = a blue edge hugging the letters, so they read on top of the busy streets.
function textLine(text, km, x, z, { weight = 700, color = INK, gap = 0.06, alpha = 1, font = MONO, under = false, plate = 0, halo = 0, rot = 0, y = 0.004, parent = scene } = {}) {
  const px = 72, tw = textWidth(text, px, weight, font, gap), pad = Math.ceil(halo * px) + 12, w = Math.ceil(tw) + pad * 2, h = 104 + pad;
  return word((g) => {
    if (plate) { g.fillStyle = BLUE; const ph = (plate / km) * px; g.fillRect(0, h / 2 - ph / 2, w, ph); }
    g.font = `${weight} ${px}px ${font}`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const ty = h / 2 + px * 0.04, uy = h / 2 + px * 0.5, uh = px * 0.07;
    if (halo) {
      g.strokeStyle = g.fillStyle = BLUE; g.lineWidth = halo * px * 2;
      const ch = [...text]; let cx = w / 2 - tw / 2;
      ch.forEach((q) => { g.strokeText(q, cx, ty); cx += g.measureText(q).width + px * gap; });
      if (under) g.fillRect(w / 2 - tw / 2 - halo * px, uy - halo * px, tw + halo * px * 2, uh + halo * px * 2);
    }
    g.fillStyle = color; g.globalAlpha = alpha;
    spaced(g, text, w / 2, ty, px * gap);
    if (under) g.fillRect(w / 2 - tw / 2, uy, tw, uh);
  }, w, h, (km * w) / px, x, z, parent, y, rot);
}
// a small arrow, drawn on a canvas: dir 0 = right, 1 = down, 2 = left, 3 = up
function arrow(g, x, y, r, dir) {
  const a = (dir * Math.PI) / 2, p = [[r, 0], [-r * 0.8, -r * 0.85], [-r * 0.8, r * 0.85]];
  g.beginPath(); p.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a))); g.fill();
}
word((g, W) => {
  g.fillStyle = WHITE; g.textBaseline = 'alphabetic';
  g.font = `700 250px ${MONO}`; const tw = spaced(g, 'ADDIS ABABA', W / 2, 250, 36);
  g.fillRect(W / 2 - tw / 2, 300, tw, 12);
  g.font = `700 84px ${MONO}`; spaced(g, 'ETHIOPIA', W / 2 - 40, 430, 22, 'right');
  g.font = '600 92px "Noto Sans Ethiopic"'; g.textAlign = 'left'; g.fillText('አዲስ አበባ', W / 2 + 40, 430);
  g.fillRect(W / 2 - 8, 392, 16, 16);
  g.font = `400 50px ${MONO}`; g.globalAlpha = 0.8; spaced(g, '9°01′N  38°45′E  ·  2,355 M', W / 2, 520, 10);
}, 2300, 560, 12.8, PAPER.cx - 0.9, PAPER.z0 + 3.0);
word((g, W) => { // north arrow + scale bar
  const k = W / 7.4, x0 = k * 1.5; g.fillStyle = g.strokeStyle = INK; g.lineWidth = 5; g.font = `700 36px ${MONO}`; g.textAlign = 'center';
  arrow(g, k * 0.5, 44, 22, 3); g.fillText('N', k * 0.5, 104);
  for (let i = 0; i < 5; i++) { if (i % 2 === 0) g.fillRect(x0 + i * k, 40, k, 16); g.strokeRect(x0 + i * k, 40, k, 16); }
  for (let i = 0; i <= 5; i++) g.fillText(i === 5 ? '5 KM' : i, x0 + i * k, 104);
}, 1480, 130, 7.4, PAPER.x0 + 4.4, PAPER.z1 - 1.1);
textLine('MAP DATA © OPENSTREETMAP CONTRIBUTORS', 0.22, PAPER.x1 - 4.2, PAPER.z1 - 0.7, { weight: 400, gap: 0.08, alpha: 0.75 });

// Sub-city names go in the roomiest free spot inside their own border.
const small = landmarks.filter((l) => !l.host).flatMap((l) => (l.model ? [[l.xz[0], l.xz[1]], [l.xz[0], l.xz[1] - 0.45], [l.xz[0], l.xz[1] - 0.9]] : [-0.5, 0, 0.5].map((k) => [l.xz[0] + k, l.xz[1] + 0.2])));
const trunk = road.trunk.inside.flatMap((L) => Array.from({ length: L.length / 2 }, (_, i) => [L[i * 2], L[i * 2 + 1]]));
const taken = []; // [x0, z0, x1, z1] boxes the street names keep out of
for (const c of cells) {
  const b = bbox(c.ring), name = c.name.toUpperCase(), full = Math.min(0.74, Math.max(0.4, Math.sqrt(c.area) * 0.078));
  c.labelAt = labelPoint(c.ring);
  let spot = null;
  for (const size of [full, full * 0.8, full * 0.62, full * 0.48]) {
    const hw = name.length * size * 0.44, hh = size * 1.15;
    for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
      const x = b.x0 + ((b.x1 - b.x0) * i) / 30, z = b.z0 + ((b.z1 - b.z0) * j) / 30;
      if (![-1, -0.5, 0, 0.5, 1].every((k) => pointInPoly([x + hw * k * 0.96, z], c.ring))) continue;
      const hits = (ps) => ps.filter(([X, Z]) => Math.abs(X - x) < hw + 0.2 && Z > z - hh * 0.7 && Z < z + hh * 1.7).length;
      const score = Math.min(1.5, distToPoly([x, z], c.ring)) - hits(small) * 1.5 - Math.min(2, hits(trunk) * 0.2);
      if (!spot || score > spot.score) spot = { x, z, size, score, hw };
    }
    if (spot?.score > 0.2) break;
  }
  if (!spot) continue;
  textLine(name, spot.size, spot.x, spot.z, { gap: 0.16, halo: 0.09, under: true });
  textLine(c.amharic, spot.size * 0.62, spot.x, spot.z + spot.size * 1.2, { weight: 600, gap: 0.04, font: '"Noto Sans Ethiopic"', halo: 0.1 });
  taken.push([spot.x - spot.hw - 0.15, spot.z - spot.size * 0.7, spot.x + spot.hw + 0.15, spot.z + spot.size * 1.8]);
}

// Street names, laid along the straightest long piece of each big road.
{
  const SIZE = [0.092, 0.07, 0.058, 0.05], WIDTH = [ROAD_W.trunk, ROAD_W.trunk, ROAD_W.primary, ROAD_W.secondary], ADV = 0.6 + 0.14;
  const marks = landmarks.filter((l) => !l.host).map((l) => l.xz), placed = [];
  for (const [name, ax, az, bx, bz, rank] of STREETS) {
    const L = Math.hypot(bx - ax, bz - az);
    let km = SIZE[rank];
    const need = (q) => [...name].length * ADV * q + q * 2;
    if (need(km) > L) km = Math.max(SIZE[rank] * 0.8, (L / need(1)));
    if (need(km) > L || km < SIZE[rank] * 0.8) continue;
    const half = (need(km) - km * 2) / 2, [ux, uz] = [(bx - ax) / L, (bz - az) / L], cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const pts = []; for (let t = -half; t <= half + 1e-6; t += km * 1.2) pts.push([cx + ux * t, cz + uz * t]);
    if (!pts.every(([x, z]) => inCity(x, z))) continue;
    if (pts.some(([x, z]) => placed.some(([X, Z]) => Math.hypot(X - x, Z - z) < 0.32) || marks.some(([X, Z]) => Math.hypot(X - x, Z - z) < 0.3) || taken.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]))) continue;
    placed.push(...pts);
    const flip = ux < 0 ? -1 : 1;
    textLine(name, km, cx, cz, { gap: 0.14, plate: Math.min(WIDTH[rank], km * 1.25), rot: Math.atan2(-uz * flip, ux * flip), y: 0.0042, parent: S });
  }
}

// Arrows at the paper's edge to the towns down the main roads.
{
  const from = project(9.0107, 38.7613), M = 0.75;
  for (const [name, lat, lon] of [['SULULTA', 9.183, 38.752], ['LEGETAFO', 9.07, 38.905], ['BISHOFTU', 8.752, 38.979], ['SEBETA', 8.911, 38.621], ['BURAYU', 9.065, 38.66]]) {
    const to = project(lat, lon), dx = to[0] - from[0], dz = to[1] - from[1], km = Math.round(Math.hypot(dx, dz));
    const tx = dx > 0 ? (PAPER.x1 - M - PAPER.cx) / dx : (PAPER.x0 + M - PAPER.cx) / dx, tz = dz > 0 ? (PAPER.z1 - M - PAPER.cz) / dz : (PAPER.z0 + M - PAPER.cz) / dz;
    const t = Math.min(tx, tz), side = tx < tz ? (dx > 0 ? 0 : 2) : dz > 0 ? 1 : 3;
    let x = PAPER.cx + dx * t, z = PAPER.cz + dz * t;
    const text = `${name}  ${km} KM`, px = 72, tw = textWidth(text, px, 700, MONO, 0.1), w = Math.ceil(tw + px * 1.6) + 16, kmH = 0.3, wk = (kmH * w) / px;
    if (side === 0) x -= wk / 2; else if (side === 2) x += wk / 2;
    x = Math.min(PAPER.x1 - M - wk / 2, Math.max(PAPER.x0 + M + wk / 2, x));
    word((g) => {
      g.fillStyle = INK; g.font = `700 ${px}px ${MONO}`; g.textBaseline = 'middle';
      const right = side === 0, ax = right ? w - px * 0.45 - 8 : px * 0.45 + 8;
      arrow(g, ax, 52, px * 0.32, side);
      spaced(g, text, right ? ax - px * 0.75 : ax + px * 0.75, 55, px * 0.1, right ? 'right' : 'left');
    }, w, 104, wk, x, z);
  }
}

// ---------- put the landmarks on the map ----------
for (const l of landmarks) {
  if (l.host) continue;
  l.mark = new THREE.Group();
  (l.model ? layers.pins : layers.places).add(l.mark);
  target(...l.xz, l.model ? 1 : 0.72, l.mark, !l.model);
}
makePins(models, layers.pins);
// the white ring from the reference print, on a blue disc so the streets under it stop
function target(x, z, k, parent, centre) {
  const flat = (g) => g.rotateX(-Math.PI / 2);
  parent.position.set(x, 0, z);
  print(flat(new THREE.CircleGeometry(0.2 * k, 40)), ink(BLUE), parent, 0.0045);
  print(flat(new THREE.RingGeometry(0.115 * k, 0.165 * k, 48)), ink(WHITE), parent, 0.0045);
  if (centre) print(flat(new THREE.CircleGeometry(0.045 * k, 24)), ink(WHITE), parent, 0.0045);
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
