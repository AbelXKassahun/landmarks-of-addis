import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CATEGORIES, MENTAL_MAP } from './data.js';
import { scene, layers, cells, byId, cellAt, landmarks, models, modelOf, PAPER, hideForBake, WASH } from './scene.js';
import { HEAD } from './pins.js';
import { createView } from './view.js';

const loading = document.getElementById('loading');
const canvas = document.getElementById('scene');
const camera = new THREE.PerspectiveCamera(32, 1, 0.4, 400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.maxPolarAngle = 1.36;
controls.minDistance = 3;
controls.maxDistance = 95;
const view = createView(canvas, scene, camera, controls, PAPER);
const MESKEL = landmarks.find((l) => l.name === 'Meskel Square');

let moved = true;

// ---------- State + look ----------
const state = { region: null, landmark: null, hoverRegion: null, hoverLm: null, active: null, cats: new Set(Object.keys(CATEGORIES)), tour: null, colours: false };
function applyLook() {
  for (const c of cells) {
    const sel = state.region === c && !state.landmark, hot = state.hoverRegion === c;
    c.wash.visible = state.colours || sel || hot;
    c.wash.material.opacity = sel ? WASH.picked : hot ? WASH.hover : WASH.on;
    c.outline.visible = sel;
  }
  const on = state.active;
  for (const l of landmarks) {
    if (l.host) continue;
    // the open model stands where its own marker was, and nothing may poke through it
    const under = on && Math.abs(l.xz[0] - on.xz[0]) < on.hx + 0.06 && Math.abs(l.xz[1] - on.xz[1]) < on.hz + 0.06;
    l.shown = state.cats.has(l.cat) && !under;
    l.mark.visible = l.shown;
    if (l.pin) l.pin.visible = l.shown;
  }
  styleLabels();
  document.querySelectorAll('#regions button').forEach((b) => {
    b.classList.toggle('active', state.region?.id === b.dataset.id);
    b.classList.toggle('hover', state.hoverRegion?.id === b.dataset.id);
  });
  moved = true;
}

// ---------- Camera flights ----------
let flight = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function flyTo(target, dist, polar = 0.85, azimuth = controls.getAzimuthalAngle(), ms = 1400) {
  if (innerWidth <= 900 && !detail.classList.contains('min')) { // the card covers the lower half, so slide the place up
    const k = dist * 0.13;
    target = target.clone().add(new THREE.Vector3(Math.sin(azimuth) * k, 0, Math.cos(azimuth) * k));
  }
  const to = new THREE.Vector3(
    target.x + dist * Math.sin(polar) * Math.sin(azimuth),
    target.y + dist * Math.cos(polar),
    target.z + dist * Math.sin(polar) * Math.cos(azimuth),
  );
  flight = { t0: performance.now(), ms, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), toPos: to, toTgt: target.clone() };
}
const aspectPull = () => Math.min(2.1, Math.max(1, 1.45 / (innerWidth / innerHeight))); // step back on narrow screens
const HOME = { target: new THREE.Vector3(-1.0, 0, -1.5), dist: 26, polar: 0.97, az: 0.52 };
const WHOLE = { target: new THREE.Vector3(PAPER.cx, 0, PAPER.cz + 0.6), dist: 70, polar: 0.62, az: 0.3 };
const go = (v, ms) => flyTo(v.target, v.dist * aspectPull(), v.polar, v.az, ms);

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
    <p class="hint">Click a round marker to see that landmark in 3D. Click the map to open a sub-city, or press <b>Tour</b>. Drag to orbit, right-drag to pan, scroll to zoom.</p>
    <p class="note">Borders, streets, rivers and rail: © OpenStreetMap contributors. OSM still shows 10 sub-cities; Lemi Kura (the 11th, from 2020) is not split out yet. Each marker's needle stands on the real spot. The 3D models are drawn bigger than real life.</p>`;
}
function lmItem(l, sub) {
  return `<li><button data-lm="${l.i}"><i class="dot"></i><span>${l.name}${l.model || l.host ? ' <em class="m3d">3D</em>' : ''}<small>${sub}</small></span></button></li>`;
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
    <div class="next">${c.next.map((id) => `<button data-region="${id}"><i class="sw" style="background:${byId[id].swatch}"></i>${byId[id].name}</button>`).join('')}</div>`;
}
function renderLandmark(l) {
  const c = l.cell, cat = CATEGORIES[l.cat];
  const near = landmarks.filter((o) => o !== l).map((o) => ({ o, d: Math.hypot(o.xz[0] - l.xz[0], o.xz[1] - l.xz[1]) })).sort((a, b) => a.d - b.d).slice(0, 3);
  detail.innerHTML = CLOSE + `
    <div class="bar" style="background:${cat.color}"></div>
    <div class="kicker"><i class="dot"></i> ${cat.label}</div>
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
showDetail(false);
detail.addEventListener('click', (e) => {
  if (e.target.closest('.close')) return showDetail(false);
  const b = e.target.closest('[data-lm],[data-region]');
  if (!b) return;
  stopTour();
  if (b.dataset.lm) selectLandmark(landmarks[+b.dataset.lm]);
  else selectRegion(byId[b.dataset.region]);
});

function selectRegion(c, opts = {}) {
  showDetail(!!c);
  state.region = c;
  state.landmark = null;
  openModel(null);
  if (!c) { renderIntro(); go(opts.view ?? HOME, opts.ms); }
  else {
    renderRegion(c);
    const lms = models.filter((l) => l.cell === c), n = lms.length || 1;
    const at = lms.length ? [0, 1].map((k) => lms.reduce((a, l) => a + l.xz[k], 0) / n) : c.labelAt;
    const d = Math.min(46, Math.max(17, Math.sqrt(c.area) * 3.4)) * aspectPull();
    flyTo(new THREE.Vector3(at[0], 0, at[1]), d, 0.86, opts.azimuth ?? controls.getAzimuthalAngle(), opts.ms);
  }
  applyLook();
}
// ---------- 3D models: one at a time, only when picked ----------
const pops = new Map(); // model -> { from, to, t0, ms }
function openModel(l) {
  const h = l && modelOf(l), old = state.active;
  if (h === old) return;
  const now = performance.now();
  if (old) pops.set(old, { from: old.obj.scale.x, to: 0, t0: now, ms: 260 });
  if (h) { h.obj.visible = true; h.obj.scale.setScalar(0.001); pops.set(h, { from: 0.001, to: 1, t0: now + (old ? 200 : 380), ms: 620 }); }
  state.active = h;
}
function animateModels(now) {
  for (const [h, p] of pops) {
    const t = Math.min(1, Math.max(0, (now - p.t0) / p.ms));
    const k = p.to ? 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2 : t * t; // rises with a small overshoot
    h.obj.scale.setScalar(Math.max(0.001, p.from + (p.to - p.from) * k));
    if (t >= 1) { pops.delete(h); if (!p.to) h.obj.visible = false; }
  }
}
function selectLandmark(l) {
  showDetail(true);
  state.region = l.cell;
  state.landmark = l;
  if (!state.cats.has(l.cat)) { state.cats.add(l.cat); renderLegend(); }
  renderLandmark(l);
  openModel(l);
  const h = state.active;
  if (h) flyTo(new THREE.Vector3(h.xz[0], h.top * 0.36, h.xz[1]), (2.6 + Math.max(h.hx * 1.15, h.hz, h.top) * 2.9) * aspectPull(), 1.0, 0.42);
  else flyTo(new THREE.Vector3(l.xz[0], 0, l.xz[1]), 9 * aspectPull(), 0.9);
  applyLook();
}

// region list
const ORDER = ['gullele', 'arada', 'addis-ketema', 'lideta', 'kirkos', 'yeka', 'bole', 'kolfe', 'nifas-silk', 'akaky-kaliti'];
const regionList = document.getElementById('regions');
regionList.innerHTML = ORDER.map((id) => {
  const c = byId[id];
  return `<li><button data-id="${id}"><i class="sw" style="background:${c.swatch}"></i><span><span class="name">${c.name}</span> <span class="eth">${c.amharic}</span><span class="vibe">${c.vibe}</span></span></button></li>`;
}).join('');
regionList.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  stopTour();
  selectRegion(state.region?.id === b.dataset.id && !state.landmark ? null : byId[b.dataset.id]);
});
regionList.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); state.hoverRegion = b ? byId[b.dataset.id] : null; applyLook(); });
regionList.addEventListener('pointerleave', () => { state.hoverRegion = null; applyLook(); });

// category filter
const legend = document.getElementById('legend');
function renderLegend() {
  legend.innerHTML = Object.entries(CATEGORIES).map(([k, v]) => `<li><button data-cat="${k}" class="${state.cats.has(k) ? '' : 'off'}"><i class="dot"></i>${v.label}</button></li>`).join('');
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
    ...cells.filter((c) => c.name.toLowerCase().includes(q) || c.amharic.includes(q)).map((c) => `<li><button data-region="${c.id}"><i class="sw" style="background:${c.swatch}"></i>${c.name}<small>sub-city</small></button></li>`),
    ...landmarks.filter((l) => l.name.toLowerCase().includes(q) || l.line.toLowerCase().includes(q)).map((l) => `<li><button data-lm="${l.i}"><i class="dot"></i>${l.name}<small>${l.cell.name}</small></button></li>`),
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
document.getElementById('meta').textContent = `${cells.length} sub-cities · ${landmarks.length} places · ${models.length} in 3D`;

// toolbar
document.getElementById('btn-overview').addEventListener('click', () => { stopTour(); selectRegion(null); });
document.getElementById('btn-whole').addEventListener('click', () => { stopTour(); selectRegion(null, { view: WHOLE }); });
const side = document.getElementById('side');
const sideBtn = document.getElementById('btn-side');
sideBtn.addEventListener('click', () => { const open = side.classList.toggle('open'); sideBtn.textContent = open ? 'Close' : 'Browse'; });
document.querySelectorAll('#toolbar .toggle[data-layer]').forEach((b) => b.addEventListener('click', () => {
  b.classList.toggle('on');
  const on = b.classList.contains('on');
  if (b.dataset.layer === 'colours') { state.colours = on; applyLook(); } else layers[b.dataset.layer].visible = on;
  moved = true;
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
  const x = e.clientX, y = e.clientY;
  let best = null;
  for (const l of landmarks) {
    if (!l.at2d || !l.shown || !layers[l.pin ? 'pins' : 'places'].visible) continue;
    const d = Math.hypot(x - l.at2d.x, y - l.at2d.y) - l.at2d.r, b = l.at2d.box;
    const in2 = d < 5 || (b && x > b[0] && x < b[2] && y > b[1] && y < b[3]);
    if (in2 && (!best || d < best.d)) best = { l, d };
  }
  if (best) return { lm: best.l };
  if (state.active && ray.intersectObject(state.active.obj, true).length) return { lm: state.active };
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

// ---------- Markers and names ----------
// Names are placed in order of importance. One that has no free room waits until you zoom in.
const FIRST = ['Meskel Square', 'Bole International Airport', 'Merkato', 'Menelik II Square', 'African Union HQ', 'Entoto Maryam', 'Commercial Bank HQ', 'Holy Trinity Cathedral', 'Bole Medhane Alem', 'Megenagna', 'National Museum', 'Unity Park', 'Kazanchis', 'Addis Ababa Stadium', 'La Gare'];
const rank = (l) => { const i = FIRST.indexOf(l.name); return i >= 0 ? i : l.model ? 50 : 100; };
const named = landmarks.filter((l) => !l.host).sort((a, b) => rank(a) - rank(b));
const names = document.getElementById('names');
for (const l of named) {
  const e = l.nameEl = document.createElement('span');
  e.textContent = l.name; e.className = l.model ? 'big' : 'small';
  names.append(e);
}
const measure = () => { for (const l of named) { l.nw = l.nameEl.offsetWidth; l.nh = l.nameEl.offsetHeight; } };
measure();
const tag = document.getElementById('tag'), v = new THREE.Vector3();
function styleLabels() { for (const l of named) l.nameEl.classList.toggle('hot', state.hoverLm === l); }
const toScreen = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight, v.z]; };

function placePins() {
  const dist = camera.position.distanceTo(controls.target), s = Math.min(1.5, Math.max(0.25, (dist / 26) ** 0.75));
  const az = controls.getAzimuthalAngle(), tilt = (Math.PI / 2 - controls.getPolarAngle()) * 0.8;
  for (const l of models) {
    const k = s * (state.hoverLm === l ? 1.18 : 1), head = l.pin.userData.head;
    l.pin.scale.setScalar(k);
    head.rotation.set(-tilt, az, 0);
  }
  for (const l of named) l.mark.scale.set(s, 1, s);
  return s;
}
const panels = ['side', 'detail', 'toolbar', 'compass'].map((id) => document.getElementById(id));
function placeNames(s) {
  const used = panels.map((p) => p.getBoundingClientRect()).filter((q) => q.width).map((q) => [q.left - 4, q.top - 4, q.right + 4, q.bottom + 4]);
  const free = (b) => b[0] > 4 && b[2] < innerWidth - 4 && !used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
  const f = innerHeight / 2 / Math.tan((camera.fov * Math.PI) / 360);
  for (const l of named) {
    l.at2d = null;
    if (!l.shown || !layers[l.pin ? 'pins' : 'places'].visible) continue;
    const y = l.pin ? HEAD.y * s : 0, x = l.xz[0] + (l.pin ? l.lean[0] * s : 0), z = l.xz[1] + (l.pin ? l.lean[1] * s : 0);
    const [sx, sy, sz] = toScreen(x, y, z);
    if (sz > 1 || sx < -40 || sy < -40 || sx > innerWidth + 40 || sy > innerHeight + 40) continue;
    const r = ((l.pin ? HEAD.r : 0.13) * s * f) / camera.position.distanceTo(v.set(x, y, z));
    l.at2d = { x: sx, y: sy, r };
    if (l.pin) used.push([sx - r, sy - r, sx + r, sy + r]);
  }
  if (state.active) { // keep names off the open model
    const h = state.active, t = toScreen(h.xz[0], h.top, h.xz[1]), b = toScreen(h.xz[0], 0, h.xz[1]), w = (h.hx * 1.15 * f) / camera.position.distanceTo(controls.target);
    used.push([b[0] - w, t[1] - 34, b[0] + w, b[1] + w * 0.45]);
  }
  for (const l of named) {
    const e = l.nameEl, a = l.at2d;
    let hit = null;
    if (a && state.landmark !== l) {
      const { x, y, r } = a, w = l.nw, h = l.nh, g = 3;
      const spots = [[x + r + g, y - h / 2], [x - r - g - w, y - h / 2], [x - w / 2, y + r + g - 1], [x - w / 2, y - r - g - h], [x + r * 0.75, y - r - h * 0.4], [x + r * 0.75, y + r - h * 0.6], [x - r * 0.75 - w, y - r - h * 0.4], [x - r * 0.75 - w, y + r - h * 0.6]];
      if (l.side) spots.unshift(spots[l.side]); // stay on the same side while the map turns
      for (let i = 0; i < spots.length && !hit; i++) {
        const [px, py] = spots[i], b = [px, py, px + w, py + h];
        if (free(b)) { hit = b; l.side = l.side ? (i === 0 ? l.side : i - 1) : i; }
      }
    }
    e.classList.toggle('off', !hit);
    if (hit) { used.push(hit); a.box = hit; e.style.transform = `translate(${hit[0].toFixed(1)}px, ${hit[1].toFixed(1)}px)`; }
  }
  const l = state.landmark;
  tag.classList.toggle('hide', !l);
  if (!l) return;
  if (tag.textContent !== l.name) tag.textContent = l.name;
  const h = state.active, [x, y] = h ? toScreen(h.xz[0], (h.top + 0.12) * h.obj.scale.y, h.xz[1]) : toScreen(l.xz[0], 0.2, l.xz[1]);
  tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
}

// ---------- Loop ----------
addEventListener('resize', () => { view.resize(); measure(); moved = true; });
controls.target.copy(HOME.target);
view.start();
view.bakeSky(hideForBake);
{ // open a little above the home view and settle into it
  const h = HOME, d = h.dist * aspectPull() * 1.35, p = h.polar - 0.22, a = h.az + 0.3;
  camera.position.set(h.target.x + d * Math.sin(p) * Math.sin(a), d * Math.cos(p), h.target.z + d * Math.sin(p) * Math.cos(a));
  controls.update();
}
go(HOME, 2600);
renderIntro();
applyLook();

controls.addEventListener('change', () => { moved = true; });
function frame(now) {
  if (flight) {
    const t = Math.min(1, (now - flight.t0) / flight.ms), k = ease(t);
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    controls.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    moved = true;
    if (t >= 1) flight = null;
  }
  controls.target.x = Math.min(PAPER.x1, Math.max(PAPER.x0, controls.target.x));
  controls.target.z = Math.min(PAPER.z1, Math.max(PAPER.z0, controls.target.z));
  controls.update();
  if (pops.size) { animateModels(now); moved = true; }
  if (moved) { camera.updateMatrixWorld(); placeNames(placePins()); }
  const working = view.frame(now, moved);
  if (moved) { needle.setAttribute('transform', `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI} 32 32)`); }
  moved = false;
  document.documentElement.dataset.ready = working ? '' : 'yes';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loading.classList.add('done');

// Coming back to the page (phone unlocked, app reopened). The map only draws when
// something moves, so draw it again by hand. If the GPU threw the map away while
// we were gone, load the page again: a fresh map beats a black screen.
function wake() { view.resize(); moved = true; }
addEventListener('pageshow', wake);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());

// small helper for checking views from the console: addis.look(x, z, distance, tilt, turn)
window.addis = { look(x, z, d, p, a, y = 0) { flight = null; const t = controls.target.set(x, y, z); camera.position.set(t.x + d * Math.sin(p) * Math.sin(a), y + d * Math.cos(p), t.z + d * Math.sin(p) * Math.cos(a)); moved = true; }, view, models, pick: (n) => selectLandmark(landmarks.find((l) => l.name === n)),
  wake,
  // phone back button: close the top thing that is open; false means nothing was open
  back() {
    if (!results.hidden) { search.value = ''; results.hidden = true; search.blur(); return true; }
    if (side.classList.contains('open')) { sideBtn.click(); return true; }
    if (state.tour) { stopTour(); return true; }
    if (state.landmark || state.region) { selectRegion(null); return true; }
    if (!detail.classList.contains('min')) { showDetail(false); return true; }
    return false;
  } };
