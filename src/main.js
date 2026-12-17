import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SUBCITIES, LANDMARKS, CATEGORIES, MENTAL_MAP } from './data.js';
import { project, pointInPoly, area, distToPoly, bbox, labelPoint } from './geo.js';
import { buildModel, minibus, bajaj, train, jet } from './models.js';

const MODEL_SCALE = 3.6;
const VEH = 2.8; // vehicles are blown up too, so they read from far away
const INK = '#3a3b3f';

// ---------- Load data + fonts ----------
const loading = document.getElementById('loading');
const [bounds, mapBuf] = await Promise.all([
  fetch('data/boundaries.json').then((r) => r.json()),
  fetch('data/map.bin').then((r) => r.arrayBuffer()),
  document.fonts.load('900 80px Montserrat'),
  document.fonts.load('700 40px Montserrat'),
  document.fonts.load('600 40px "Noto Sans Ethiopic"'),
]);

function parseLines(buf) {
  const dv = new DataView(buf);
  let o = 0;
  const n = dv.getUint16(o, true); o += 2;
  const out = {};
  const dec = new TextDecoder();
  for (let c = 0; c < n; c++) {
    const len = dv.getUint8(o); o += 1;
    const name = dec.decode(new Uint8Array(buf, o, len)); o += len;
    const count = dv.getUint32(o, true); o += 4;
    const lines = new Array(count);
    for (let i = 0; i < count; i++) {
      const np = dv.getUint16(o, true); o += 2;
      const arr = new Float32Array(np * 2);
      for (let k = 0; k < np * 2; k++) { arr[k] = dv.getInt16(o, true) / 1000; o += 2; }
      lines[i] = arr;
    }
    out[name] = lines;
  }
  return out;
}
const LINES = parseLines(mapBuf);

// ---------- City + sub-cities ----------
const cityRing = bounds.city[0];
const cells = bounds.subcities.map((s) => {
  const meta = SUBCITIES.find((m) => m.osm === s.name);
  const ring = s.rings[0];
  return { ...meta, ring, area: area(ring), base: new THREE.Color(meta.color) };
});
const byId = Object.fromEntries(cells.map((c) => [c.id, c]));

const cb = bbox(cityRing);
const PAPER = { x0: cb.x0 - 4, x1: cb.x1 + 4, z0: cb.z0 - 7.5, z1: cb.z1 + 4 };
PAPER.w = PAPER.x1 - PAPER.x0;
PAPER.d = PAPER.z1 - PAPER.z0;
PAPER.cx = (PAPER.x0 + PAPER.x1) / 2;
PAPER.cz = (PAPER.z0 + PAPER.z1) / 2;

// A small picture of the map, one colour per sub-city, for fast "where am I" lookups.
const MASK = 1024;
const maskCanvas = document.createElement('canvas');
maskCanvas.width = maskCanvas.height = MASK;
const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
const toMask = (x, z) => [((x - PAPER.x0) / PAPER.w) * MASK, ((z - PAPER.z0) / PAPER.d) * MASK];
cells.forEach((c, i) => {
  mctx.fillStyle = `rgb(${i + 1},0,0)`;
  mctx.beginPath();
  c.ring.forEach(([x, z], k) => (k ? mctx.lineTo : mctx.moveTo).call(mctx, ...toMask(x, z)));
  mctx.fill();
});
const maskData = mctx.getImageData(0, 0, MASK, MASK).data;
function cellAt(x, z) {
  const [u, v] = toMask(x, z).map(Math.floor);
  if (u < 0 || v < 0 || u >= MASK || v >= MASK) return null;
  const i = maskData[(v * MASK + u) * 4];
  return i ? cells[i - 1] : null;
}
const inCity = (x, z) => !!cellAt(x, z);

// Neighbours: sample one border, see if it runs along another.
for (const a of cells) {
  const pts = a.ring.filter((_, i) => i % 4 === 0);
  a.next = cells.filter((b) => b !== a && pts.some((p) => distToPoly(p, b.ring) < 0.05)).map((b) => b.id);
}

// Landmarks with their real sub-city
const landmarks = LANDMARKS.map((l, i) => {
  const xz = project(...l.at);
  const cell = cells.find((c) => pointInPoly(xz, c.ring));
  return { ...l, i, xz, cell };
});
const MESKEL = landmarks.find((l) => l.name === 'Meskel Square');

// Build the models now, so we know how much room each one needs.
// Like the printed souvenir maps, models are drawn far bigger than real life.
// So in the crowded centre they are pushed apart a little, and a pin line
// shows where each one really is.
const models = landmarks.filter((l) => l.model);
for (const l of models) {
  const g = buildModel(l.model, l.i * 7919 + 13);
  g.scale.setScalar(MODEL_SCALE * (l.scale ?? 1));
  g.rotation.y = ((l.rot ?? 0) * Math.PI) / 180;
  const b = new THREE.Box3().setFromObject(g);
  l.obj = g;
  l.top = b.max.y;
  l.r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 * 0.82;
  l.pos = [...l.xz];
}
for (let it = 0; it < 900; it++) {
  for (let i = 0; i < models.length; i++) for (let j = i + 1; j < models.length; j++) {
    const a = models[i], b = models[j];
    let dx = b.pos[0] - a.pos[0], dz = b.pos[1] - a.pos[1];
    let d = Math.hypot(dx, dz);
    const min = a.r + b.r + 0.12;
    if (d >= min) continue;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
    const push = min - d, ma = a.r * a.r, mb = b.r * b.r;
    const ka = (push * mb) / (ma + mb), kb = (push * ma) / (ma + mb);
    a.pos[0] -= (dx / d) * ka; a.pos[1] -= (dz / d) * ka;
    b.pos[0] += (dx / d) * kb; b.pos[1] += (dz / d) * kb;
  }
  if (it >= 700) continue; // last rounds only push, so nothing is left overlapping
  for (const l of models) {
    const pull = inCity(l.pos[0], l.pos[1]) ? 0.02 : 0.15;
    l.pos[0] += (l.xz[0] - l.pos[0]) * pull;
    l.pos[1] += (l.xz[1] - l.pos[1]) * pull;
  }
}
for (const l of landmarks) {
  if (l.pos) continue;
  l.pos = l.xz;
  // a place drawn inside a model (St. George's in Piazza) moves with it
  if (l.noBadge) {
    const m = models.map((o) => ({ o, d: Math.hypot(o.xz[0] - l.xz[0], o.xz[1] - l.xz[1]) })).sort((a, b) => a.d - b.d)[0].o;
    l.pos = [l.xz[0] + m.pos[0] - m.xz[0], l.xz[1] + m.pos[1] - m.xz[1]];
  }
}
const modelSpots = models.map((l) => l.pos);

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e7e3dc');
scene.fog = new THREE.Fog('#e7e3dc', 110, 220);

const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.25;
controls.minDistance = 1.6;
controls.maxDistance = 110;

scene.add(new THREE.HemisphereLight('#ffffff', '#b8ae9f', 1.6));
const sun = new THREE.DirectionalLight('#fff4e2', 2.4);
sun.position.set(-28, 40, -22);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
sun.target.position.set(PAPER.cx, 0, PAPER.cz);
sun.position.add(sun.target.position);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ---------- Table, frame, paper ----------
function noiseTexture(size, base, spread) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const n = base + (Math.random() - 0.5) * spread;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = n;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#b48a5c'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 25},${30 + Math.random() * 20},${0.12 + Math.random() * 0.2})`;
    g.lineWidth = 0.6 + Math.random() * 1.8;
    g.beginPath();
    const y = Math.random() * 64;
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

{
  const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#dcd6cc', roughness: 1 }));
  table.rotation.x = -Math.PI / 2;
  table.position.set(PAPER.cx, -0.5, PAPER.cz);
  table.receiveShadow = true;
  scene.add(table);

  const paperTex = noiseTexture(256, 247, 10);
  paperTex.repeat.set(PAPER.w / 3, PAPER.d / 3);
  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(PAPER.w, 0.5, PAPER.d),
    new THREE.MeshStandardMaterial({ color: '#faf8f3', map: paperTex, roughness: 0.95 }),
  );
  paper.position.set(PAPER.cx, -0.25, PAPER.cz);
  paper.receiveShadow = true;
  scene.add(paper);

  // wooden frame around the print
  const F = 1.1, H = 0.55;
  const woodH = woodTexture();
  const woodV = woodTexture();
  woodV.rotation = Math.PI / 2;
  const side = (w, d, x, z, tex) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    m.position.set(x, H / 2 - 0.5, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  side(PAPER.w + 2 * F, F, PAPER.cx, PAPER.z0 - F / 2, woodH);
  side(PAPER.w + 2 * F, F, PAPER.cx, PAPER.z1 + F / 2, woodH);
  side(F, PAPER.d, PAPER.x0 - F / 2, PAPER.cz, woodV);
  side(F, PAPER.d, PAPER.x1 + F / 2, PAPER.cz, woodV);
}

// ---------- Flat map layers ----------
let order = 1;
const flatMat = (color, opacity = 1) => new THREE.MeshLambertMaterial({
  color, transparent: opacity < 1, opacity, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 - order * 2,
});
function addFlat(mesh, y, parent = scene) {
  mesh.position.y = y;
  mesh.renderOrder = order++;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Thick lines as triangle strips. h > 0 makes a raised road with walls.
function ribbonGeometry(lines, width, h = 0) {
  const pos = [], idx = [];
  const half = width / 2;
  for (const L of lines) {
    const n = L.length / 2;
    if (n < 2) continue;
    const start = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let dx = L[b * 2] - L[a * 2], dz = L[b * 2 + 1] - L[a * 2 + 1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const x = L[i * 2], z = L[i * 2 + 1];
      pos.push(x - dz * half, h, z + dx * half, x + dz * half, h, z - dx * half);
      if (h) pos.push(x - dz * half, 0, z + dx * half, x + dz * half, 0, z - dx * half);
    }
    const S = h ? 4 : 2;
    for (let i = 0; i < n - 1; i++) {
      const p = start + i * S, q = p + S;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
      if (h) {
        idx.push(p + 2, q + 2, p, p, q + 2, q);
        idx.push(p + 1, q + 1, p + 3, p + 3, q + 1, q + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function lineSegments(lines, colorIn, colorOut) {
  const pos = [], col = [];
  const ci = new THREE.Color(colorIn), co = new THREE.Color(colorOut);
  for (const L of lines) {
    const inside = inCity(L[0], L[1]) || inCity(L[L.length - 2], L[L.length - 1]);
    const c = inside ? ci : co;
    for (let i = 0; i < L.length / 2 - 1; i++) {
      pos.push(L[i * 2], 0, L[i * 2 + 1], L[i * 2 + 2], 0, L[i * 2 + 3]);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const M = 0.15; // keep lines off the frame
const inPaper = (x, z) => x > PAPER.x0 + M && x < PAPER.x1 - M && z > PAPER.z0 + M && z < PAPER.z1 - M;
// Cut lines at the paper edge (split into pieces, don't join across the gap).
const clipLines = (lines) => {
  const out = [];
  for (const L of lines) {
    let cur = [];
    for (let i = 0; i < L.length; i += 2) {
      if (inPaper(L[i], L[i + 1])) cur.push(L[i], L[i + 1]);
      else { if (cur.length >= 4) out.push(new Float32Array(cur)); cur = []; }
    }
    if (cur.length >= 4) out.push(new Float32Array(cur));
  }
  return out;
};

const layers = { colours: new THREE.Group(), streets: new THREE.Group(), models: new THREE.Group(), vehicles: new THREE.Group(), places: new THREE.Group() };
Object.values(layers).forEach((g) => scene.add(g));

// parks + forest as pale green fills
{
  const pos = [];
  for (const L of [...LINES.park, ...LINES.forest]) {
    const n = L.length / 2;
    if (n < 4 || L[0] !== L[L.length - 2] || L[1] !== L[L.length - 1] || !inPaper(L[0], L[1])) continue;
    const contour = [];
    for (let i = 0; i < n - 1; i++) contour.push(new THREE.Vector2(L[i * 2], L[i * 2 + 1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      for (const k of [a, b, c]) pos.push(contour[k].x, 0, contour[k].y);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = addFlat(new THREE.Mesh(g, flatMat('#dbe7c9')), 0.001);
  m.material.side = THREE.DoubleSide;
}

// sub-city colour washes
for (const c of cells) {
  const shape = new THREE.Shape(c.ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, flatMat(c.color, 0.1));
  m.material.side = THREE.DoubleSide;
  c.wash = addFlat(m, 0.002, layers.colours);
}

// rivers and streams
addFlat(new THREE.Mesh(ribbonGeometry(clipLines(LINES.river), 0.05), flatMat('#a7cfe2')), 0.003);
addFlat(new THREE.LineSegments(lineSegments(clipLines(LINES.stream), '#bcdbe8', '#d3e6ee'), new THREE.LineBasicMaterial({ vertexColors: true, depthWrite: false })), 0.003);

// streets, light to bold
const streets = layers.streets;
addFlat(new THREE.LineSegments(
  lineSegments(clipLines(LINES.minor), '#bab6af', '#d8d5cf'),
  new THREE.LineBasicMaterial({ vertexColors: true, depthWrite: false }),
), 0.004, streets);
addFlat(new THREE.Mesh(ribbonGeometry(clipLines(LINES.tertiary), 0.045), flatMat('#c9c5d1')), 0.005, streets);
addFlat(new THREE.Mesh(ribbonGeometry(clipLines(LINES.secondary), 0.075), flatMat('#bbb6c8')), 0.006, streets);
addFlat(new THREE.Mesh(ribbonGeometry(clipLines(LINES.primary), 0.11), flatMat('#a7a2b8')), 0.007, streets);
// main highways (Ring Road, expressways) are raised asphalt, like a model road
const ASPH_H = 0.05;
const trunkLines = clipLines(LINES.trunk);
{
  const m = new THREE.Mesh(ribbonGeometry(trunkLines, 0.22, ASPH_H), new THREE.MeshStandardMaterial({ color: '#606268', roughness: 0.85 }));
  m.castShadow = m.receiveShadow = true;
  streets.add(m);
  addFlat(new THREE.Mesh(ribbonGeometry(trunkLines, 0.014), flatMat('#e8e2cf')), ASPH_H + 0.001, streets);
}
// railways: old line as a grey band, light rail raised on posts
addFlat(new THREE.Mesh(ribbonGeometry(clipLines(LINES.rail), 0.05), flatMat('#8b8580')), 0.008, streets);
const RAIL_Y = 0.16;
const lightRail = clipLines(LINES.light_rail);
{
  const deck = new THREE.Mesh(ribbonGeometry(lightRail, 0.13, 0.03), new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.8 }));
  deck.position.y = RAIL_Y - 0.03;
  deck.castShadow = deck.receiveShadow = true;
  streets.add(deck);
  const posts = [];
  for (const L of lightRail) {
    let acc = 0;
    for (let i = 0; i < L.length / 2 - 1; i++) {
      acc += Math.hypot(L[i * 2 + 2] - L[i * 2], L[i * 2 + 3] - L[i * 2 + 1]);
      if (acc > 0.5) { acc = 0; posts.push([L[i * 2], L[i * 2 + 1]]); }
    }
  }
  const pg = new THREE.CylinderGeometry(0.02, 0.02, RAIL_Y - 0.03, 6).translate(0, (RAIL_Y - 0.03) / 2, 0);
  const pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: '#c9c5bd' }), Math.max(1, posts.length));
  const d = new THREE.Object3D();
  posts.forEach(([x, z], i) => { d.position.set(x, 0, z); d.updateMatrix(); pm.setMatrixAt(i, d.matrix); });
  pm.count = posts.length;
  pm.castShadow = true;
  streets.add(pm);
  const stripe = new THREE.Mesh(ribbonGeometry(lightRail, 0.03), new THREE.MeshStandardMaterial({ color: '#2f8f55' }));
  stripe.position.y = RAIL_Y + 0.001;
  streets.add(stripe);
}

// sub-city borders: dashed grey; city edge solid
for (const c of cells) {
  const pts = [...c.ring, c.ring[0]].map(([x, z]) => new THREE.Vector3(x, 0.012, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#8d877e', dashSize: 0.18, gapSize: 0.12, depthWrite: false }));
  line.computeLineDistances();
  line.renderOrder = order++;
  scene.add(line);
  const ring = new Float32Array(pts.flatMap((p) => [p.x, p.z]));
  c.outline = addFlat(new THREE.Mesh(ribbonGeometry([ring], 0.09), flatMat(c.color)), 0.013);
  c.outline.visible = false;
}
addFlat(new THREE.Mesh(ribbonGeometry([new Float32Array([...cityRing, cityRing[0]].flat())], 0.07), flatMat('#77726b')), 0.011);

// ---------- Printed text on the paper ----------
function textPlane(draw, wCanvas, hCanvas, widthKm, x, z, y = 0.015) {
  const c = document.createElement('canvas');
  c.width = wCanvas; c.height = hCanvas;
  draw(c.getContext('2d'), wCanvas, hCanvas);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const h = (widthKm * hCanvas) / wCanvas;
  const g = new THREE.PlaneGeometry(widthKm, h).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -200 }));
  m.position.set(x, y, z);
  m.renderOrder = 500;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
function spaced(g, text, x, y, spacing) {
  const chars = [...text];
  const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const align = g.textAlign;
  g.textAlign = 'left';
  let cx = x - total / 2;
  chars.forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + spacing; });
  g.textAlign = align;
  return total;
}

// Title, top-right like a poster
textPlane((g, w) => {
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  g.font = '900 250px Montserrat';
  const tw = g.measureText('ADDIS ABABA').width;
  g.textAlign = 'right';
  g.fillText('ADDIS ABABA', w - 20, 260);
  g.font = '700 84px Montserrat';
  spaced(g, 'ETHIOPIA', w - 20 - tw + 250, 390, 26);
  g.font = '600 90px "Noto Sans Ethiopic"';
  g.fillStyle = '#b5462b';
  g.textAlign = 'right';
  g.fillText('አዲስ አበባ', w - 24, 392);
}, 2400, 440, 17, PAPER.x1 - 9.4, PAPER.z0 + 3.4);

// Scale bar + north arrow, bottom-left
textPlane((g, w) => {
  const kmPx = (w - 220) / 5;
  g.strokeStyle = INK; g.lineWidth = 5;
  for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#faf8f3' : INK; g.fillRect(60 + i * kmPx, 110, kmPx, 22); }
  g.strokeRect(60, 110, kmPx * 5, 22);
  g.fillStyle = INK; g.font = '700 44px Montserrat'; g.textAlign = 'center';
  for (const k of [0, 1, 2, 3, 4, 5]) g.fillText(k === 5 ? '5 km' : String(k), 60 + k * kmPx, 192);
  g.font = '800 54px Montserrat';
  g.fillText('N', w - 60, 66);
  g.beginPath(); g.moveTo(w - 60, 82); g.lineTo(w - 84, 170); g.lineTo(w - 60, 150); g.lineTo(w - 36, 170); g.closePath(); g.fill();
}, 1100, 220, (1100 / (1100 - 220)) * 5, PAPER.x0 + 4.6, PAPER.z1 - 1.7);

// Credit, bottom-right (OSM licence asks for this)
textPlane((g, w) => {
  g.fillStyle = '#8a857d'; g.font = '600 40px Manrope'; g.textAlign = 'right';
  g.fillText('Map data © OpenStreetMap contributors (ODbL)', w - 10, 60);
}, 1100, 90, 7, PAPER.x1 - 4.2, PAPER.z1 - 1.0);

// Sub-city names, printed in their own colour
for (const c of cells) {
  const p = labelPoint(c.ring, modelSpots);
  c.labelAt = p;
  const w = Math.min(6.5, Math.max(2.6, Math.sqrt(c.area) * 0.62));
  const col = new THREE.Color(c.color).multiplyScalar(0.62).getStyle();
  textPlane((g, W) => {
    g.textBaseline = 'middle';
    g.fillStyle = col;
    let size = 92, sp = 22;
    const name = c.name.toUpperCase();
    const fit = () => [...name].reduce((a, ch) => a + g.measureText(ch).width, 0) + sp * (name.length - 1);
    g.font = `800 ${size}px Montserrat`;
    while (fit() > W - 40 && sp > 4) sp -= 2;
    while (fit() > W - 40 && size > 40) { size -= 4; g.font = `800 ${size}px Montserrat`; }
    spaced(g, name, W / 2, 92, sp);
    g.font = '600 64px "Noto Sans Ethiopic"';
    g.globalAlpha = 0.8;
    g.textAlign = 'center';
    g.fillText(c.amharic, W / 2, 198);
  }, 1024, 260, w, p[0], p[1], 0.016);
}

// Neighbourhood names, printed small in ink, like a street atlas
for (const l of landmarks) {
  if (l.cat !== 'area' || l.model) continue;
  const name = l.name.toUpperCase();
  const w = 0.5 + name.length * 0.2;
  textPlane((g, W, H) => {
    g.font = '700 64px Montserrat';
    g.fillStyle = INK;
    g.globalAlpha = 0.72;
    g.textBaseline = 'middle';
    spaced(g, name, W / 2, H / 2, 10);
  }, 96 * name.length + 120, 110, w, l.xz[0], l.xz[1] + 0.45, 0.017);
}

// ---------- Landmark models + place badges ----------
const hitTargets = [];
for (const l of landmarks) {
  if (l.model) {
    const g = l.obj;
    g.position.set(l.pos[0], 0, l.pos[1]);
    g.traverse((o) => { if (o.isMesh) o.userData.landmark = l; });
    layers.models.add(g);
    // pin line from the model back to the real spot
    const off = Math.hypot(l.pos[0] - l.xz[0], l.pos[1] - l.xz[1]);
    if (off > l.r * 0.55) {
      const ink = new THREE.MeshLambertMaterial({ color: INK });
      const len = off;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.045), ink);
      bar.position.set((l.pos[0] + l.xz[0]) / 2, 0.014, (l.pos[1] + l.xz[1]) / 2);
      bar.rotation.y = -Math.atan2(l.pos[1] - l.xz[1], l.pos[0] - l.xz[0]);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.034, 24), new THREE.MeshLambertMaterial({ color: CATEGORIES[l.cat].color }));
      ring.position.set(l.xz[0], 0.015, l.xz[1]);
      dot.position.set(l.xz[0], 0.017, l.xz[1]);
      for (const m of [bar, ring, dot]) { m.receiveShadow = true; m.userData.landmark = l; g.parent.add(m); }
    }
  } else if (l.noBadge) {
    l.obj = new THREE.Group();
    l.top = 0.05;
    layers.places.add(l.obj);
  } else {
    const g = new THREE.Group();
    const col = CATEGORIES[l.cat].color;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }));
    base.position.y = 0.015;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.032, 28), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
    dot.position.y = 0.017;
    g.add(base, dot);
    g.position.set(l.pos[0], 0, l.pos[1]);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.landmark = l; } });
    l.obj = g;
    l.dot = dot;
    l.top = 0.05;
    layers.places.add(g);
  }
  hitTargets.push(l.obj);
}

// Warn (dev only) when two models sit on top of each other.
{
  const boxes = landmarks.filter((l) => l.model).map((l) => ({ l, b: new THREE.Box3().setFromObject(l.obj) }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i].b, b = boxes[j].b;
    const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
    const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
    if (ox > 0.02 && oz > 0.02) console.warn(`models overlap: ${boxes[i].l.name} / ${boxes[j].l.name} (${ox.toFixed(2)} x ${oz.toFixed(2)} km)`);
  }
}

// ---------- Vehicles ----------
function pathOf(L, y) {
  const pts = [];
  for (let i = 0; i < L.length; i += 2) pts.push(new THREE.Vector3(L[i], y, L[i + 1]));
  const seg = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, seg, len: seg[seg.length - 1] };
}
function sample(path, s, out) {
  let i = 1;
  while (i < path.seg.length - 1 && path.seg[i] < s) i++;
  const a = path.pts[i - 1], b = path.pts[i];
  const t = (s - path.seg[i - 1]) / (path.seg[i] - path.seg[i - 1] || 1);
  out.pos.lerpVectors(a, b, Math.min(1, Math.max(0, t)));
  out.dir.subVectors(b, a);
  return out;
}
const lenOf = (L) => { let s = 0; for (let i = 2; i < L.length; i += 2) s += Math.hypot(L[i] - L[i - 2], L[i + 1] - L[i - 1]); return s; };
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const shuffle = (arr) => arr.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const movers = [];
function spawn(obj, L, y, speed, scale) {
  const path = pathOf(L, y);
  obj.scale.setScalar(scale);
  layers.vehicles.add(obj);
  movers.push({ obj, path, s: rnd() * path.len, dir: rnd() < 0.5 ? 1 : -1, speed });
}
const mainRoads = [...clipLines(LINES.primary), ...clipLines(LINES.secondary)].filter((L) => inCity(L[0], L[1]) && lenOf(L) > 0.9);
shuffle(mainRoads).slice(0, 70).forEach((L) => spawn(minibus(), L, 0.008, 0.3 + rnd() * 0.2, VEH));
shuffle(trunkLines.filter((L) => lenOf(L) > 1.2)).slice(0, 18).forEach((L) => spawn(minibus(), L, ASPH_H, 0.5, VEH));
// bajaj are kept out of the centre, so they live on outer streets
const outer = clipLines([...LINES.tertiary, ...LINES.minor]).filter((L) => {
  const d = Math.hypot(L[0] - MESKEL.xz[0], L[1] - MESKEL.xz[1]);
  return d > 6 && inCity(L[0], L[1]) && lenOf(L) > 0.6;
});
shuffle(outer).slice(0, 45).forEach((L) => spawn(bajaj(), L, 0.006, 0.18 + rnd() * 0.1, VEH));
lightRail.filter((L) => lenOf(L) > 1.5).sort((a, b) => lenOf(b) - lenOf(a)).slice(0, 6).forEach((L) => spawn(train(), L, RAIL_Y + 0.002, 0.6, VEH));

const airport = landmarks.find((l) => l.model === 'airport');
const plane = jet();
plane.scale.setScalar(MODEL_SCALE);
layers.vehicles.add(plane);

// chimney smoke
const puffs = [];
{
  const geo = new THREE.SphereGeometry(0.03 * MODEL_SCALE / 1.25, 10, 8);
  for (const l of landmarks) {
    for (const s of l.obj.userData.smoke ?? []) {
      const world = new THREE.Vector3(...s).multiplyScalar(MODEL_SCALE * (l.scale ?? 1)).applyAxisAngle(new THREE.Vector3(0, 1, 0), l.obj.rotation.y).add(l.obj.position);
      for (let k = 0; k < 7; k++) {
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#f2f0ec', transparent: true, depthWrite: false }));
        layers.models.add(m);
        puffs.push({ m, base: world, phase: k / 7 });
      }
    }
  }
}

// ---------- HTML labels for landmarks ----------
const labelRoot = document.getElementById('labels');
for (const l of landmarks) {
  const el = document.createElement('div');
  el.className = 'lbl mark hide';
  el.innerHTML = `<i class="dot" style="background:${CATEGORIES[l.cat].color}"></i>${l.name}`;
  labelRoot.appendChild(el);
  l.label = { el, w: 0, h: 0, world: new THREE.Vector3(l.pos[0], l.top + 0.25, l.pos[1]) };
}

// ---------- State + look ----------
const state = { region: null, landmark: null, hoverRegion: null, hoverLm: null, cats: new Set(Object.keys(CATEGORIES)), tour: null };
function applyLook() {
  for (const c of cells) {
    const sel = state.region === c, hot = state.hoverRegion === c;
    c.wash.material.opacity = sel ? (state.landmark ? 0.14 : 0.3) : hot ? 0.22 : state.region ? 0.05 : 0.1;
    c.outline.visible = sel || hot;
    c.outline.material.transparent = !sel;
    c.outline.material.opacity = sel ? 1 : 0.6;
  }
  for (const l of landmarks) {
    l.obj.visible = state.cats.has(l.cat);
    const hot = state.hoverLm === l || state.landmark === l;
    if (l.dot) l.obj.scale.setScalar(hot ? 1.6 : 1);
    l.label.el.classList.toggle('hot', hot);
  }
  document.querySelectorAll('#regions button').forEach((b) => {
    b.classList.toggle('active', state.region?.id === b.dataset.id);
    b.classList.toggle('hover', state.hoverRegion?.id === b.dataset.id);
  });
}

// ---------- Camera flights ----------
let flight = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function flyTo(target, dist, polar = 0.85, azimuth = controls.getAzimuthalAngle(), ms = 1400) {
  const to = new THREE.Vector3(
    target.x + dist * Math.sin(polar) * Math.sin(azimuth),
    target.y + dist * Math.cos(polar),
    target.z + dist * Math.sin(polar) * Math.cos(azimuth),
  );
  flight = { t0: performance.now(), ms, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), toPos: to, toTgt: target.clone() };
}
const OVERVIEW = { target: new THREE.Vector3(PAPER.cx + 1, 0, PAPER.cz + 1.5), dist: 64, polar: 0.72, az: -0.22 };
const overview = (ms) => flyTo(OVERVIEW.target, OVERVIEW.dist, OVERVIEW.polar, OVERVIEW.az, ms);

// ---------- Panels ----------
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function whereFromMeskel([x, z]) {
  const dx = x - MESKEL.xz[0], dz = z - MESKEL.xz[1];
  const km = Math.hypot(dx, dz);
  if (km < 0.6) return 'right at Meskel Square';
  const ang = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return `<b>${km.toFixed(1)} km ${DIRS[Math.round(((ang + 360) % 360) / 45) % 8]}</b> of Meskel Square`;
}
const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const detail = document.getElementById('detail');
const CLOSE = '<button class="close" title="Hide this card" aria-label="Hide this card">×</button>';

function renderIntro() {
  detail.innerHTML = CLOSE + `
    <div class="kicker">How to picture it</div>
    <h2>Hold the city in your head</h2>
    <ol class="rules">${MENTAL_MAP.map(([t, d]) => `<li><b>${t}</b>${d}</li>`).join('')}</ol>
    <p class="hint">Click a sub-city or a model, or press <b>Tour</b>. Drag to orbit, right-drag to pan, scroll to zoom.</p>
    <p class="note">Borders, streets, rivers and rail: © OpenStreetMap contributors. OSM still shows 10 sub-cities; Lemi Kura (the 11th, from 2020) is not split out yet. Models are drawn big, like a souvenir map. Where they crowd, they are nudged apart and a pin line shows the real spot.</p>`;
}
function lmItem(l, sub) {
  return `<li><button data-lm="${l.i}"><i class="dot" style="background:${CATEGORIES[l.cat].color}"></i><span>${l.name}${l.model ? ' <em class="m3d">3D</em>' : ''}<small>${sub}</small></span></button></li>`;
}
function renderRegion(c) {
  const lms = landmarks.filter((l) => l.cell === c);
  detail.innerHTML = CLOSE + `
    <div class="bar" style="background:${c.color}"></div>
    <div class="kicker">Sub-city</div>
    <h2>${c.name}</h2>
    <div class="eth">${c.amharic}</div>
    <p class="vibe">${c.vibe}</p>
    <p>${esc(c.about)}</p>
    <div class="chips">${c.feel.map((f) => `<span class="chip">${f}</span>`).join('')}</div>
    <div class="where">Its middle is ${whereFromMeskel(c.labelAt)}.</div>
    <div class="stats">
      <div><b>${c.area.toFixed(c.area < 20 ? 1 : 0)} km²</b><span>area (OSM)</span></div>
      <div><b>~${c.elev.toLocaleString()} m</b><span>typical height</span></div>
      <div><b>${lms.length}</b><span>places</span></div>
    </div>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    <h3>Places</h3>
    <ul class="lm-list">${lms.map((l) => lmItem(l, esc(l.line))).join('')}</ul>
    <h3>Next door</h3>
    <div class="next">${c.next.map((id) => `<button data-region="${id}"><i class="dot" style="background:${byId[id].color}"></i>${byId[id].name}</button>`).join('')}</div>`;
}
function renderLandmark(l) {
  const c = l.cell, cat = CATEGORIES[l.cat];
  const near = landmarks.filter((o) => o !== l).map((o) => ({ o, d: Math.hypot(o.xz[0] - l.xz[0], o.xz[1] - l.xz[1]) })).sort((a, b) => a.d - b.d).slice(0, 3);
  detail.innerHTML = CLOSE + `
    <div class="bar" style="background:${cat.color}"></div>
    <div class="kicker"><i class="dot" style="background:${cat.color}"></i> ${cat.label}</div>
    <h2>${l.name}</h2>
    <p class="vibe">${esc(l.line)}</p>
    <p>In <button class="link" data-region="${c.id}">${c.name}</button> <span class="eth" style="font-size:13px">${c.amharic}</span></p>
    <div class="where">${l === MESKEL ? 'This is the centre point we measure from.' : `It is ${whereFromMeskel(l.xz)}.`}</div>
    <h3>Close by</h3>
    <ul class="lm-list">${near.map(({ o, d }) => lmItem(o, `${d.toFixed(1)} km away · ${o.cell.name}`)).join('')}</ul>
    <p class="hint"><button class="link" data-region="${c.id}">← Back to ${c.name}</button></p>`;
}
const guideBtn = document.getElementById('btn-guide');
function showDetail(on) {
  detail.classList.toggle('min', !on);
  guideBtn.classList.toggle('on', on);
}
guideBtn.addEventListener('click', () => showDetail(detail.classList.contains('min')));
showDetail(innerWidth > 1400);
detail.addEventListener('click', (e) => {
  if (e.target.closest('.close')) return showDetail(false);
  const b = e.target.closest('[data-lm],[data-region]');
  if (!b) return;
  stopTour();
  if (b.dataset.lm) selectLandmark(landmarks[+b.dataset.lm]);
  else selectRegion(byId[b.dataset.region]);
});

function selectRegion(c, opts = {}) {
  if (c) showDetail(true);
  state.region = c;
  state.landmark = null;
  if (!c) { renderIntro(); overview(opts.ms); }
  else {
    renderRegion(c);
    const d = Math.min(56, Math.max(24, Math.sqrt(c.area) * 4.5));
    flyTo(new THREE.Vector3(c.labelAt[0], 0, c.labelAt[1]), d, 0.78, opts.azimuth ?? controls.getAzimuthalAngle(), opts.ms);
  }
  applyLook();
}
function selectLandmark(l) {
  showDetail(true);
  state.region = l.cell;
  state.landmark = l;
  if (!state.cats.has(l.cat)) { state.cats.add(l.cat); renderLegend(); }
  renderLandmark(l);
  flyTo(new THREE.Vector3(l.pos[0], l.top * 0.35, l.pos[1]), l.model === 'airport' ? 18 : l.model ? 10 : 8, 0.9);
  applyLook();
}

// region list
const ORDER = ['gullele', 'arada', 'addis-ketema', 'lideta', 'kirkos', 'yeka', 'bole', 'kolfe', 'nifas-silk', 'akaky-kaliti'];
const regionList = document.getElementById('regions');
regionList.innerHTML = ORDER.map((id) => {
  const c = byId[id];
  return `<li><button data-id="${id}"><i class="sw" style="background:${c.color}"></i><span><span class="name">${c.name}</span> <span class="eth">${c.amharic}</span><span class="vibe">${c.vibe}</span></span></button></li>`;
}).join('');
regionList.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  stopTour();
  selectRegion(state.region?.id === b.dataset.id ? null : byId[b.dataset.id]);
});
regionList.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); state.hoverRegion = b ? byId[b.dataset.id] : null; applyLook(); });
regionList.addEventListener('pointerleave', () => { state.hoverRegion = null; applyLook(); });

// category filter
const legend = document.getElementById('legend');
function renderLegend() {
  legend.innerHTML = Object.entries(CATEGORIES).map(([k, v]) => `<li><button data-cat="${k}" class="${state.cats.has(k) ? '' : 'off'}"><i class="dot" style="background:${v.color}"></i>${v.label}</button></li>`).join('');
}
legend.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.cat;
  state.cats.has(k) ? state.cats.delete(k) : state.cats.add(k);
  renderLegend();
  applyLook();
});
renderLegend();

// search
const search = document.getElementById('search');
const results = document.getElementById('results');
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase();
  const m = !q ? [] : [
    ...cells.filter((c) => c.name.toLowerCase().includes(q) || c.amharic.includes(q)).map((c) => `<li><button data-region="${c.id}"><i class="dot" style="background:${c.color}"></i>${c.name}<small>sub-city</small></button></li>`),
    ...landmarks.filter((l) => l.name.toLowerCase().includes(q) || l.line.toLowerCase().includes(q)).map((l) => `<li><button data-lm="${l.i}"><i class="dot" style="background:${CATEGORIES[l.cat].color}"></i>${l.name}<small>${l.cell.name}</small></button></li>`),
  ].slice(0, 8);
  results.hidden = !m.length;
  results.innerHTML = m.join('');
});
search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') results.querySelector('button')?.click();
  if (e.key === 'Escape') { search.value = ''; results.hidden = true; search.blur(); }
});
results.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  stopTour();
  if (b.dataset.lm) selectLandmark(landmarks[+b.dataset.lm]);
  else selectRegion(byId[b.dataset.region]);
  search.value = '';
  results.hidden = true;
});
document.getElementById('meta').textContent = `${cells.length} sub-cities · ${landmarks.length} places · ${landmarks.filter((l) => l.model).length} models`;

// toolbar
document.getElementById('btn-overview').addEventListener('click', () => { stopTour(); selectRegion(null); });
document.querySelectorAll('#toolbar .toggle[data-layer]').forEach((b) => b.addEventListener('click', () => {
  b.classList.toggle('on');
  layers[b.dataset.layer].visible = b.classList.contains('on');
}));

// tour
const tourBtn = document.getElementById('btn-tour');
function stopTour() {
  if (!state.tour) return;
  clearTimeout(state.tour.timer);
  state.tour = null;
  tourBtn.textContent = '▶ Tour';
}
function tourStep() {
  const t = state.tour;
  if (!t) return;
  if (t.i >= ORDER.length) { stopTour(); selectRegion(null, { ms: 2200 }); return; }
  selectRegion(byId[ORDER[t.i]], { ms: 2200, azimuth: controls.getAzimuthalAngle() + 0.3 });
  tourBtn.textContent = `■ Stop tour (${t.i + 1}/${ORDER.length})`;
  t.i++;
  t.timer = setTimeout(tourStep, 6500);
}
tourBtn.addEventListener('click', () => {
  if (state.tour) return stopTour();
  state.tour = { i: 0 };
  tourStep();
});

// compass
const needle = document.getElementById('needle');
document.getElementById('compass').addEventListener('click', () => {
  flyTo(controls.target.clone(), camera.position.distanceTo(controls.target), controls.getPolarAngle(), 0, 900);
});

// ---------- Picking ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const tip = document.getElementById('tip');
let down = null;

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const vis = hitTargets.filter((g) => g.visible && g.parent.visible);
  const h = ray.intersectObjects(vis, true)[0];
  if (h && h.object.userData.landmark) return { lm: h.object.userData.landmark };
  if (ray.ray.intersectPlane(ground, hitPoint)) return { cell: cellAt(hitPoint.x, hitPoint.z) };
  return {};
}
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) { tip.hidden = true; return; }
  const p = pick(e);
  const lm = p.lm ?? null, cell = lm ? null : p.cell ?? null;
  const changed = lm !== state.hoverLm || cell !== state.hoverRegion;
  state.hoverLm = lm;
  state.hoverRegion = cell;
  canvas.style.cursor = lm || cell ? 'pointer' : 'grab';
  if (lm || cell) {
    tip.hidden = false;
    tip.innerHTML = lm ? `${lm.name}<small>${lm.cell.name} · ${CATEGORIES[lm.cat].label}</small>` : `${cell.name}<small>${cell.vibe}</small>`;
    tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 14}px)`;
  } else tip.hidden = true;
  if (changed) applyLook();
});
canvas.addEventListener('pointerleave', () => { tip.hidden = true; state.hoverLm = state.hoverRegion = null; applyLook(); });
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; stopTour(); flight = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const p = pick(e);
  if (p.lm) selectLandmark(p.lm);
  else if (p.cell) selectRegion(p.cell === state.region && !state.landmark ? null : p.cell);
});
canvas.addEventListener('wheel', () => { flight = null; stopTour(); }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement !== search) { stopTour(); selectRegion(null); } });

// ---------- Labels each frame ----------
const v = new THREE.Vector3();
function placeLabels(camDist) {
  const W = innerWidth, H = innerHeight;
  const placed = [];
  const items = [];
  for (const l of landmarks) {
    const lbl = l.label;
    const hot = state.hoverLm === l || state.landmark === l;
    const mine = state.region === l.cell;
    const show = l.obj.visible && l.obj.parent.visible && (hot || mine || l.model || (camDist < 16 && l.cat !== 'area'));
    if (!show) { lbl.el.classList.add('hide'); continue; }
    if (!lbl.w) { lbl.el.classList.remove('hide'); lbl.w = lbl.el.offsetWidth; lbl.h = lbl.el.offsetHeight; }
    v.copy(lbl.world).project(camera);
    if (v.z > 1) { lbl.el.classList.add('hide'); continue; }
    items.push({ lbl, x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, pri: hot ? 0 : l.model ? 1 : mine ? 2 : 3, d: v.z });
  }
  items.sort((a, b) => a.pri - b.pri || a.d - b.d);
  for (const it of items) {
    const r = [it.x - it.lbl.w / 2 - 3, it.y - it.lbl.h - 2, it.x + it.lbl.w / 2 + 3, it.y + 2];
    if (it.pri > 0 && placed.some((b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1])) { it.lbl.el.classList.add('hide'); continue; }
    placed.push(r);
    it.lbl.el.style.transform = `translate(${Math.round(it.x - it.lbl.w / 2)}px, ${Math.round(it.y - it.lbl.h)}px)`;
    it.lbl.el.classList.remove('hide');
  }
}

// ---------- Loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// Start on the whole print, like the photo of a framed map.
controls.target.copy(OVERVIEW.target);
camera.position.set(OVERVIEW.target.x - 40, 120, OVERVIEW.target.z + 90);
overview(2600);
renderIntro();
applyLook();

const tmp = { pos: new THREE.Vector3(), dir: new THREE.Vector3() };
const up = new THREE.Vector3(0, 1, 0);
const sideV = new THREE.Vector3();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (flight) {
    const t = Math.min(1, (now - flight.t0) / flight.ms);
    const k = ease(t);
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    if (t >= 1) flight = null;
  } else if (state.tour) {
    const off = camera.position.clone().sub(controls.target).applyAxisAngle(up, 0.0012);
    camera.position.copy(controls.target).add(off);
  }
  controls.target.x = Math.min(PAPER.x1, Math.max(PAPER.x0, controls.target.x));
  controls.target.z = Math.min(PAPER.z1, Math.max(PAPER.z0, controls.target.z));
  controls.update();

  if (layers.vehicles.visible) {
    for (const m of movers) {
      m.s += m.dir * m.speed * dt;
      if (m.s > m.path.len) { m.s = m.path.len; m.dir = -1; }
      if (m.s < 0) { m.s = 0; m.dir = 1; }
      sample(m.path, m.s, tmp);
      sideV.set(-tmp.dir.z, 0, tmp.dir.x).normalize().multiplyScalar(-0.022 * VEH * m.dir); // keep right
      m.obj.position.copy(tmp.pos).add(sideV);
      m.obj.rotation.y = Math.atan2(-tmp.dir.z * m.dir, tmp.dir.x * m.dir);
    }
    const a = now * 0.00012;
    plane.position.set(airport.pos[0] + Math.cos(a) * 6, 3.2 + Math.sin(a * 2) * 0.4, airport.pos[1] + Math.sin(a) * 4.2);
    const vx = -Math.sin(a) * 6, vz = Math.cos(a) * 4.2;
    plane.rotation.set(0, Math.atan2(-vz, vx), 0);
    plane.rotateX(-0.25);
  }
  for (const p of puffs) {
    const t = (now * 0.00025 + p.phase) % 1;
    p.m.position.set(p.base.x + t * 0.7, p.base.y + t * 1.4, p.base.z - t * 0.3);
    p.m.scale.setScalar(0.6 + t * 2.2);
    p.m.material.opacity = 0.7 * (1 - t);
  }

  needle.setAttribute('transform', `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI} 32 32)`);
  renderer.render(scene, camera);
  placeLabels(camera.position.distanceTo(controls.target));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loading.classList.add('done');
