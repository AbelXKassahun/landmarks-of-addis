import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SUBCITIES, LANDMARKS, CATEGORIES, ROUTES, MENTAL_MAP, BOUNDARY } from './data.js';
import { buildCells, project, pointInPoly, area, centroid, distToPoly } from './geo.js';

// ---------- Height model ----------
// 1 unit = 1 km across. Heights are stretched 3x so the slope reads.
const VEX = 3;
const elevY = (m) => ((m - 2000) / 1000) * VEX;
const BASE_Y = -1.4;

const smooth = (a, b, t) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const bump = (x, z, cx, cz, h, r) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

const MOUNTAINS = [
  { name: 'Entoto hills', lat: 9.118, lon: 38.765 },
  { name: 'Mt. Wechecha', lat: 8.975, lon: 38.585 },
  { name: 'Mt. Yerer', lat: 8.955, lon: 38.955 },
  { name: 'Mt. Furi', lat: 8.885, lon: 38.69 },
].map((m) => ({ ...m, xz: project(m.lat, m.lon) }));

// Rough ground height (metres) around the city.
function elevAt(x, z) {
  const [wx, wz] = MOUNTAINS[1].xz;
  const [yx, yz] = MOUNTAINS[2].xz;
  const [fx, fz] = MOUNTAINS[3].xz;
  const ridgeZ = -13.2 + 1.2 * Math.sin(x * 0.25);
  const ridge = 620 * Math.exp(-(((z - ridgeZ) / 3.2) ** 2)) * smooth(-24, -10, x) * (1 - smooth(14, 26, x));
  return (
    2390 - 11 * z + ridge +
    bump(x, z, wx, wz, 1000, 5) + bump(x, z, yx, yz, 800, 4.5) + bump(x, z, fx, fz, 450, 2.6) +
    45 * Math.sin(0.33 * x + 1.3) * Math.cos(0.29 * z) + 25 * Math.sin(0.7 * x - 0.5 * z) + 15 * Math.cos(1.3 * z + 0.4 * x)
  );
}

// ---------- City shapes ----------
const outline = BOUNDARY.map(([a, b]) => project(a, b));
const cells = buildCells().map((c) => ({
  ...c,
  area: area(c.poly),
  center: centroid(c.poly),
  top: elevY(c.elev),
  base: new THREE.Color(c.color),
}));
const byId = Object.fromEntries(cells.map((c) => [c.id, c]));
const cellAt = (x, z) => cells.find((c) => pointInPoly([x, z], c.poly));
const groundY = (x, z) => {
  const c = cellAt(x, z);
  return c ? c.top : elevY(elevAt(x, z));
};

const landmarks = LANDMARKS.map(([name, lat, lon, region, cat, line], i) => {
  const xz = project(lat, lon);
  return { i, name, lat, lon, region, cat, line, xz, y: byId[region].top };
});
const MESKEL = landmarks.find((l) => l.name === 'Meskel Square');

// Neighbours: two cells touch if some corner of one lies on the other's edge.
for (const a of cells) {
  a.next = cells.filter((b) => b !== a && a.poly.some((p) => distToPoly(p, b.poly) < 0.02)).map((b) => b.id);
}

// ---------- Scene ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const SKY = new THREE.Color('#efe7d9');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 85, 190);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.32;
controls.minDistance = 3;
controls.maxDistance = 95;
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight('#fff8ec', '#8c7a5b', 1.25));
const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
sun.position.set(-30, 45, -18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.03;
scene.add(sun);

// ---------- Terrain around the city ----------
{
  const SIZE = 110, SEG = 260;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  geo.translate(2, 0, 3);
  const pos = geo.attributes.position;
  const colors = [];
  const low = new THREE.Color('#d6c49b');
  const mid = new THREE.Color('#a9b384');
  const high = new THREE.Color('#5e7a4a');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const inside = pointInPoly([x, z], outline);
    const e = elevAt(x, z);
    let y;
    if (inside) y = BASE_Y - 0.2;
    else {
      const d = distToPoly([x, z], outline);
      y = elevY(e) - 0.45 * (1 - smooth(0, 3, d));
    }
    pos.setY(i, y);
    const t = (e - 2150) / 900;
    if (t < 0.5) tmp.copy(low).lerp(mid, Math.max(0, t / 0.5));
    else tmp.copy(mid).lerp(high, Math.min(1, (t - 0.5) / 0.5));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ---------- Sub-city slabs ----------
const slabMeshes = [];
for (const c of cells) {
  const shape = new THREE.Shape(c.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: c.top - BASE_Y, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, BASE_Y, 0);
  const topMat = new THREE.MeshStandardMaterial({ color: c.base.clone(), roughness: 0.9 });
  const sideMat = new THREE.MeshStandardMaterial({ color: c.base.clone().multiplyScalar(0.62), roughness: 1 });
  const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.cell = c;
  c.mesh = mesh;
  c.mats = { topMat, sideMat };
  slabMeshes.push(mesh);
  scene.add(mesh);

  const edge = new THREE.BufferGeometry().setFromPoints(c.poly.map(([x, z]) => new THREE.Vector3(x, c.top + 0.01, z)));
  const line = new THREE.LineLoop(edge, new THREE.LineBasicMaterial({ color: '#2b2118', transparent: true, opacity: 0.35 }));
  c.edge = line;
  scene.add(line);
}

// ---------- Buildings and trees (symbolic, not real footprints) ----------
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// count, height range (km, stylised), footprint range
const TEXTURE = {
  arada:         [260, 0.05, 0.16, 0.10, 0.20],
  'addis-ketema':[320, 0.04, 0.11, 0.09, 0.18],
  lideta:        [180, 0.05, 0.20, 0.10, 0.20],
  kirkos:        [230, 0.06, 0.70, 0.10, 0.22],
  bole:          [430, 0.05, 0.55, 0.10, 0.22],
  yeka:          [320, 0.04, 0.16, 0.10, 0.18],
  gullele:       [140, 0.04, 0.12, 0.10, 0.16],
  kolfe:         [330, 0.04, 0.14, 0.10, 0.18],
  'nifas-silk':  [340, 0.05, 0.28, 0.10, 0.20],
  'akaky-kaliti':[260, 0.04, 0.11, 0.14, 0.32],
  'lemi-kura':   [220, 0.04, 0.22, 0.10, 0.22],
};

const AIRPORT = project(8.9779, 38.7993);
const buildingsGroup = new THREE.Group();
scene.add(buildingsGroup);
const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const dummy = new THREE.Object3D();

function randomIn(c, rand, margin) {
  const xs = c.poly.map((p) => p[0]), zs = c.poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  for (let k = 0; k < 60; k++) {
    const p = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
    if (pointInPoly(p, c.poly) && distToPoly(p, c.poly) > margin) return p;
  }
  return null;
}

for (const c of cells) {
  const [n, h0, h1, f0, f1] = TEXTURE[c.id];
  const rand = rng(c.id.length * 977 + n);
  const mesh = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), n);
  const tint = new THREE.Color('#f3eee6').lerp(c.base, 0.22);
  mesh.material.color.copy(tint);
  c.bmat = mesh.material;
  c.btint = tint;
  let k = 0;
  for (let tries = 0; k < n && tries < n * 4; tries++) {
    const p = randomIn(c, rand, 0.18);
    if (!p) continue;
    // keep the airfield and landmark spots clear
    if (Math.hypot(p[0] - AIRPORT[0], p[1] - AIRPORT[1]) < 2.0) continue;
    if (landmarks.some((l) => Math.hypot(p[0] - l.xz[0], p[1] - l.xz[1]) < 0.28)) continue;
    // taller buildings cluster near the sub-city's busiest spots
    const nearLm = Math.min(...landmarks.filter((l) => l.region === c.id).map((l) => Math.hypot(p[0] - l.xz[0], p[1] - l.xz[1])), 9);
    const boost = Math.exp(-nearLm / 1.4);
    const h = h0 + (h1 - h0) * Math.pow(rand(), 2.2 - boost * 1.6);
    const w = f0 + rand() * (f1 - f0), d = f0 + rand() * (f1 - f0);
    dummy.position.set(p[0], c.top, p[1]);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(k++, dummy.matrix);
  }
  mesh.count = k;
  mesh.castShadow = mesh.receiveShadow = true;
  buildingsGroup.add(mesh);
}

// Airport runways (Bole runs roughly ENE–WSW)
{
  const mat = new THREE.MeshStandardMaterial({ color: '#4a4640', roughness: 0.9 });
  const top = byId.bole.top;
  for (const off of [-0.28, 0.28]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 0.09), mat);
    r.rotation.y = 0.35;
    r.position.set(AIRPORT[0] + off * Math.sin(0.35), top + 0.015, AIRPORT[1] + off * Math.cos(0.35));
    r.receiveShadow = true;
    buildingsGroup.add(r);
  }
}

// Trees: the Entoto ridge and green Gullele
{
  const rand = rng(42);
  const pts = [];
  for (let k = 0; k < 2400 && pts.length < 900; k++) {
    const x = -16 + rand() * 32, z = -19 + rand() * 9;
    if (pointInPoly([x, z], outline)) continue;
    const e = elevAt(x, z);
    if (e < 2650) continue;
    pts.push([x, elevY(e), z]);
  }
  const g = byId.gullele;
  for (let k = 0; k < 320; k++) {
    const p = randomIn(g, rand, 0.15);
    if (p && !landmarks.some((l) => Math.hypot(p[0] - l.xz[0], p[1] - l.xz[1]) < 0.25)) pts.push([p[0], g.top, p[1]]);
  }
  const geo = new THREE.ConeGeometry(0.11, 0.42, 6).translate(0, 0.21, 0);
  const trees = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#3f5f34', roughness: 1, flatShading: true }), pts.length);
  pts.forEach(([x, y, z], i) => {
    const s = 0.7 + rand() * 0.7;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
  });
  trees.castShadow = true;
  scene.add(trees);
}

// ---------- Routes ----------
const layers = { roads: new THREE.Group(), rail: new THREE.Group(), buildings: buildingsGroup, landmarks: new THREE.Group() };
scene.add(layers.roads, layers.rail, layers.landmarks);

for (const r of ROUTES) {
  const isRail = r.id.startsWith('lrt');
  const flat = new THREE.CatmullRomCurve3(r.pts.map(([a, b]) => { const [x, z] = project(a, b); return new THREE.Vector3(x, 0, z); }), !!r.loop);
  const n = Math.max(40, Math.round(flat.getLength() * 10));
  const pts = flat.getSpacedPoints(n).map((p) => new THREE.Vector3(p.x, groundY(p.x, p.z) + (isRail ? 0.2 : 0.04), p.z));
  if (r.loop) pts.pop();
  const curve = new THREE.CatmullRomCurve3(pts, !!r.loop);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, n * 2, r.width * 0.65, 6, !!r.loop),
    new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.6, emissive: r.color, emissiveIntensity: isRail ? 0.25 : 0.1 }),
  );
  tube.castShadow = true;
  (isRail ? layers.rail : layers.roads).add(tube);
  r.labelAt = pts[Math.floor(pts.length * (r.loop ? 0.62 : 0.5))];
}

// ---------- Landmark markers ----------
const hitTargets = [];
const headGeo = new THREE.SphereGeometry(0.13, 16, 12);
const stemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6).translate(0, 0.31, 0);
const ringGeo = new THREE.RingGeometry(0.12, 0.2, 24).rotateX(-Math.PI / 2);
const hitGeo = new THREE.SphereGeometry(0.32, 8, 6);
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const stemMat = new THREE.MeshStandardMaterial({ color: '#2b2118' });

for (const l of landmarks) {
  const color = CATEGORIES[l.cat].color;
  const g = new THREE.Group();
  g.position.set(l.xz[0], l.y, l.xz[1]);
  const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.4 }));
  head.position.y = 0.72;
  head.castShadow = true;
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }));
  ring.position.y = 0.012;
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.position.y = 0.6;
  hit.userData.landmark = l;
  g.add(new THREE.Mesh(stemGeo, stemMat), head, ring, hit);
  l.group = g;
  l.head = head;
  hitTargets.push(hit);
  layers.landmarks.add(g);
}

// ---------- Labels ----------
const labelRoot = document.getElementById('labels');
const labels = [];
function addLabel(html, cls, world, extra = {}) {
  const el = document.createElement('div');
  el.className = `lbl ${cls}`;
  el.innerHTML = html;
  labelRoot.appendChild(el);
  const lbl = { el, world, w: 0, h: 0, ...extra };
  labels.push(lbl);
  return lbl;
}
for (const c of cells) {
  c.label = addLabel(`<b>${c.name}</b><span>${c.amharic}</span>`, 'region', new THREE.Vector3(c.center[0], c.top + 0.35, c.center[1]), { kind: 'region', cell: c });
}
for (const m of MOUNTAINS) {
  addLabel(`▲ ${m.name}`, 'mount', new THREE.Vector3(m.xz[0], elevY(elevAt(...m.xz)) + 0.5, m.xz[1]), { kind: 'mount' });
}
for (const l of landmarks) {
  l.label = addLabel(`<i class="dot" style="background:${CATEGORIES[l.cat].color}"></i>${l.name}`, 'mark', new THREE.Vector3(l.xz[0], l.y + 1.0, l.xz[1]), { kind: 'mark', lm: l });
}

// ---------- State ----------
const state = { region: null, landmark: null, hoverRegion: null, hoverLm: null, cats: new Set(Object.keys(CATEGORIES)), tour: null };
const dimGrey = new THREE.Color('#d9d2c5');

function applyLook() {
  for (const c of cells) {
    const dim = state.region && state.region !== c;
    const hot = state.hoverRegion === c;
    c.mats.topMat.color.copy(c.base).lerp(dimGrey, dim ? 0.65 : 0);
    c.mats.sideMat.color.copy(c.mats.topMat.color).multiplyScalar(0.62);
    c.mats.topMat.emissive.copy(hot ? c.base : new THREE.Color(0)).multiplyScalar(hot ? 0.25 : 0);
    c.bmat.color.copy(c.btint).lerp(dimGrey, dim ? 0.5 : 0);
    c.edge.material.opacity = state.region === c ? 0.9 : 0.35;
    c.label.el.classList.toggle('dim', !!dim);
  }
  for (const l of landmarks) {
    const on = state.cats.has(l.cat);
    l.group.visible = on;
    const hot = state.hoverLm === l || state.landmark === l;
    l.head.scale.setScalar(hot ? 1.6 : 1);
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

function flyTo(target, dist, polar = 0.9, azimuth = controls.getAzimuthalAngle(), ms = 1400) {
  const to = new THREE.Vector3(
    target.x + dist * Math.sin(polar) * Math.sin(azimuth),
    target.y + dist * Math.cos(polar),
    target.z + dist * Math.sin(polar) * Math.cos(azimuth),
  );
  flight = { t0: performance.now(), ms, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), toPos: to, toTgt: target.clone() };
}

const OVERVIEW = { target: new THREE.Vector3(2.5, 0.6, 2.5), dist: 52, polar: 0.78 };
function overview(ms) {
  flyTo(OVERVIEW.target, OVERVIEW.dist, OVERVIEW.polar, 0, ms);
}

// ---------- Words for "where is it" ----------
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function whereFromMeskel([x, z]) {
  const dx = x - MESKEL.xz[0], dz = z - MESKEL.xz[1];
  const km = Math.hypot(dx, dz);
  if (km < 0.6) return 'right at Meskel Square';
  const ang = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const dir = DIRS[Math.round(((ang + 360) % 360) / 45) % 8];
  return `<b>${km.toFixed(1)} km ${dir}</b> of Meskel Square`;
}

// ---------- Panels ----------
const detail = document.getElementById('detail');
const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

function renderIntro() {
  detail.innerHTML = `
    <div class="kicker">How to picture it</div>
    <h2>Hold the city in your head</h2>
    <ol class="rules">
      ${MENTAL_MAP.map(([t, d]) => `<li><b>${t}</b>${d}</li>`).join('')}
    </ol>
    <p class="hint">Click a sub-city on the map or the list, or press <b>Tour</b>. Drag to orbit, right-drag to pan, scroll to zoom.</p>
    <p class="note">Sub-city borders here are a sketch, drawn from rough centres, not official lines. Landmark spots and heights are approximate. Height is stretched 3× so the slope shows.</p>`;
}

function renderRegion(c) {
  const lms = landmarks.filter((l) => l.region === c.id);
  detail.innerHTML = `
    <div class="bar" style="background:${c.color}"></div>
    <div class="kicker">Sub-city</div>
    <h2>${c.name}</h2>
    <div class="eth">${c.amharic}</div>
    <p class="vibe">${c.vibe}</p>
    <p>${esc(c.about)}</p>
    <div class="chips">${c.feel.map((f) => `<span class="chip">${f}</span>`).join('')}</div>
    <div class="where">Its middle is ${whereFromMeskel(c.center)}.</div>
    <div class="stats">
      <div><b>~${c.elev.toLocaleString()} m</b><span>typical height</span></div>
      <div><b>~${Math.round(c.area)} km²</b><span>on this sketch</span></div>
      <div><b>${lms.length}</b><span>landmarks here</span></div>
    </div>
    <h3>Landmarks</h3>
    <ul class="lm-list">${lms.map((l) => `<li><button data-lm="${l.i}"><i class="dot" style="background:${CATEGORIES[l.cat].color}"></i><span>${l.name}<small>${esc(l.line)}</small></span></button></li>`).join('')}</ul>
    <h3>Next door</h3>
    <div class="next">${c.next.map((id) => `<button data-region="${id}"><i class="dot" style="background:${byId[id].color}"></i>${byId[id].name}</button>`).join('')}</div>`;
}

function renderLandmark(l) {
  const c = byId[l.region];
  const cat = CATEGORIES[l.cat];
  const near = landmarks
    .filter((o) => o !== l)
    .map((o) => ({ o, d: Math.hypot(o.xz[0] - l.xz[0], o.xz[1] - l.xz[1]) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  detail.innerHTML = `
    <div class="bar" style="background:${cat.color}"></div>
    <div class="kicker"><i class="dot" style="background:${cat.color}"></i> ${cat.label}</div>
    <h2>${l.name}</h2>
    <p class="vibe">${esc(l.line)}</p>
    <p>In <button class="link" data-region="${c.id}">${c.name}</button> <span class="eth" style="font-size:13px">${c.amharic}</span></p>
    <div class="where">${l.name === 'Meskel Square' ? 'This is the centre point we measure from.' : `It is ${whereFromMeskel(l.xz)}.`}</div>
    <h3>Close by</h3>
    <ul class="lm-list">${near.map(({ o, d }) => `<li><button data-lm="${o.i}"><i class="dot" style="background:${CATEGORIES[o.cat].color}"></i><span>${o.name}<small>${d.toFixed(1)} km away · ${byId[o.region].name}</small></span></button></li>`).join('')}</ul>
    <p class="hint"><button class="link" data-region="${c.id}">← Back to ${c.name}</button></p>`;
}

detail.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lm],[data-region]');
  if (!b) return;
  stopTour();
  if (b.dataset.lm) selectLandmark(landmarks[+b.dataset.lm]);
  else selectRegion(byId[b.dataset.region]);
});

function selectRegion(c, opts = {}) {
  state.region = c;
  state.landmark = null;
  if (!c) {
    renderIntro();
    overview(opts.ms);
  } else {
    renderRegion(c);
    const d = Math.min(30, Math.max(9, Math.sqrt(c.area) * 2.6));
    flyTo(new THREE.Vector3(c.center[0], c.top, c.center[1]), d, 0.82, opts.azimuth ?? controls.getAzimuthalAngle(), opts.ms);
  }
  applyLook();
}

function selectLandmark(l) {
  state.region = byId[l.region];
  state.landmark = l;
  if (!state.cats.has(l.cat)) { state.cats.add(l.cat); renderLegend(); }
  renderLandmark(l);
  flyTo(new THREE.Vector3(l.xz[0], l.y + 0.3, l.xz[1]), 9, 0.9);
  applyLook();
}

// Region list
const regionList = document.getElementById('regions');
const ORDER = ['gullele', 'arada', 'addis-ketema', 'lideta', 'kirkos', 'yeka', 'bole', 'lemi-kura', 'kolfe', 'nifas-silk', 'akaky-kaliti'];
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
regionList.addEventListener('pointerover', (e) => {
  const b = e.target.closest('button');
  state.hoverRegion = b ? byId[b.dataset.id] : null;
  applyLook();
});
regionList.addEventListener('pointerleave', () => { state.hoverRegion = null; applyLook(); });

// Legend = category filter
const legend = document.getElementById('legend');
function renderLegend() {
  legend.innerHTML = Object.entries(CATEGORIES).map(([k, v]) =>
    `<li><button data-cat="${k}" class="${state.cats.has(k) ? '' : 'off'}"><i class="dot" style="background:${v.color}"></i>${v.label}</button></li>`).join('');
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

// Search
const search = document.getElementById('search');
const results = document.getElementById('results');
function matches(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const r = cells.filter((c) => c.name.toLowerCase().includes(q) || c.amharic.includes(q)).map((c) => ({ type: 'region', c }));
  const l = landmarks.filter((x) => x.name.toLowerCase().includes(q) || x.line.toLowerCase().includes(q)).map((x) => ({ type: 'lm', l: x }));
  return [...r, ...l].slice(0, 8);
}
search.addEventListener('input', () => {
  const m = matches(search.value);
  results.hidden = !m.length;
  results.innerHTML = m.map((x) => x.type === 'region'
    ? `<li><button data-region="${x.c.id}"><i class="dot" style="background:${x.c.color}"></i>${x.c.name}<small>sub-city</small></button></li>`
    : `<li><button data-lm="${x.l.i}"><i class="dot" style="background:${CATEGORIES[x.l.cat].color}"></i>${x.l.name}<small>${byId[x.l.region].name}</small></button></li>`).join('');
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

document.getElementById('meta').textContent = `${cells.length} sub-cities · ${landmarks.length} landmarks`;

// Toolbar
document.getElementById('btn-overview').addEventListener('click', () => { stopTour(); selectRegion(null); });
document.querySelectorAll('#toolbar .toggle').forEach((b) => b.addEventListener('click', () => {
  b.classList.toggle('on');
  layers[b.dataset.layer].visible = b.classList.contains('on');
  if (b.dataset.layer === 'landmarks') labels.filter((l) => l.kind === 'mark').forEach((l) => (l.off = !b.classList.contains('on')));
}));

// Tour
const tourBtn = document.getElementById('btn-tour');
const TOUR_MS = 6500;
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
  const az = controls.getAzimuthalAngle() + 0.35;
  selectRegion(byId[ORDER[t.i]], { ms: 2200, azimuth: az });
  tourBtn.textContent = `■ Stop tour (${t.i + 1}/${ORDER.length})`;
  t.i++;
  t.timer = setTimeout(tourStep, TOUR_MS);
}
tourBtn.addEventListener('click', () => {
  if (state.tour) { stopTour(); return; }
  state.tour = { i: 0 };
  tourStep();
});

// Compass
const needle = document.getElementById('needle');
document.getElementById('compass').addEventListener('click', () => {
  const d = camera.position.distanceTo(controls.target);
  flyTo(controls.target.clone(), d, controls.getPolarAngle(), 0, 900);
});

// ---------- Picking ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = document.getElementById('tip');
let down = null;

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (layers.landmarks.visible) {
    const h = ray.intersectObjects(hitTargets.filter((t) => state.cats.has(t.userData.landmark.cat)), false)[0];
    if (h) return { lm: h.object.userData.landmark };
  }
  const s = ray.intersectObjects(slabMeshes, false)[0];
  return s ? { cell: s.object.userData.cell } : {};
}

canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) { tip.hidden = true; return; }
  const p = pick(e);
  const changed = p.lm !== state.hoverLm || (p.cell ?? null) !== state.hoverRegion;
  state.hoverLm = p.lm ?? null;
  state.hoverRegion = p.lm ? null : p.cell ?? null;
  canvas.style.cursor = p.lm || p.cell ? 'pointer' : 'grab';
  if (p.lm || p.cell) {
    tip.hidden = false;
    tip.innerHTML = p.lm ? `${p.lm.name}<small>${byId[p.lm.region].name} · ${CATEGORIES[p.lm.cat].label}</small>` : `${p.cell.name}<small>${p.cell.vibe}</small>`;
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
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.activeElement !== search) { stopTour(); selectRegion(null); }
});

// ---------- Labels each frame ----------
const v = new THREE.Vector3();
function placeLabels() {
  const W = innerWidth, H = innerHeight;
  const placed = [];
  const camDist = camera.position.distanceTo(controls.target);
  const showAllMarks = camDist < 16;

  const show = (lbl, x, y) => {
    lbl.el.style.transform = `translate(${Math.round(x - lbl.w / 2)}px, ${Math.round(y - lbl.h)}px)`;
    lbl.el.classList.remove('hide');
  };
  const rectOf = (lbl, x, y) => [x - lbl.w / 2 - 3, y - lbl.h - 2, x + lbl.w / 2 + 3, y + 2];
  const hits = (a) => placed.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);

  const items = [];
  for (const lbl of labels) {
    if (!lbl.w) { lbl.w = lbl.el.offsetWidth; lbl.h = lbl.el.offsetHeight; }
    v.copy(lbl.world).project(camera);
    if (v.z > 1 || lbl.off) { lbl.el.classList.add('hide'); continue; }
    const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    let pri;
    if (lbl.kind === 'region') pri = state.region === lbl.cell ? 0 : 2;
    else if (lbl.kind === 'mount') pri = 4;
    else {
      const l = lbl.lm;
      if (!state.cats.has(l.cat) || !layers.landmarks.visible) { lbl.el.classList.add('hide'); continue; }
      const hot = state.hoverLm === l || state.landmark === l;
      const mine = state.region && state.region.id === l.region;
      if (!hot && !mine && !showAllMarks) { lbl.el.classList.add('hide'); continue; }
      pri = hot ? -1 : mine ? 1 : 3;
    }
    items.push({ lbl, x, y, pri, d: v.z });
  }
  items.sort((a, b) => a.pri - b.pri || a.d - b.d);
  for (const it of items) {
    const r = rectOf(it.lbl, it.x, it.y);
    if (it.pri > -1 && hits(r)) { it.lbl.el.classList.add('hide'); continue; }
    placed.push(r);
    show(it.lbl, it.x, it.y);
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

camera.position.set(OVERVIEW.target.x, OVERVIEW.target.y + 120 * Math.cos(0.5), OVERVIEW.target.z + 120 * Math.sin(0.5));
controls.target.copy(OVERVIEW.target);
overview(2600);
renderIntro();
applyLook();

function frame(now) {
  if (flight) {
    const t = Math.min(1, (now - flight.t0) / flight.ms);
    const k = ease(t);
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    if (t >= 1) flight = null;
  } else if (state.tour) {
    // slow drift while touring
    const off = camera.position.clone().sub(controls.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.0012);
    camera.position.copy(controls.target).add(off);
  }
  controls.update();
  const ms = Math.min(1.5, Math.max(0.45, camera.position.distanceTo(controls.target) / 20));
  for (const l of landmarks) {
    l.group.scale.setScalar(ms);
    l.label.world.y = l.y + 0.95 * ms + 0.1;
  }
  needle.setAttribute('transform', `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI} 32 32)`);
  renderer.render(scene, camera);
  placeLabels();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.getElementById('loading').classList.add('done');
