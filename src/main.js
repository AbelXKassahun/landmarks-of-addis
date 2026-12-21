import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CATEGORIES, MENTAL_MAP } from './data.js';
import { scene, layers, cells, byId, cellAt, landmarks, models, PAPER, hideForBake } from './scene.js';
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

// ---------- State + look ----------
const state = { region: null, landmark: null, hoverRegion: null, hoverLm: null, cats: new Set(Object.keys(CATEGORIES)), tour: null, colours: false };
function applyLook() {
  for (const c of cells) {
    const sel = state.region === c && !state.landmark, hot = state.hoverRegion === c;
    c.wash.visible = state.colours || sel || hot;
    c.wash.material.opacity = sel ? 0.3 : hot ? 0.17 : 0.2;
    c.outline.visible = sel;
  }
  for (const l of landmarks) l.obj.visible = state.cats.has(l.cat);
  document.querySelectorAll('#regions button').forEach((b) => {
    b.classList.toggle('active', state.region?.id === b.dataset.id);
    b.classList.toggle('hover', state.hoverRegion?.id === b.dataset.id);
  });
  view.changed();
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
const aspectPull = () => Math.max(1, 1.45 / (innerWidth / innerHeight)); // step back on narrow screens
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
    <p class="hint">Click a sub-city or a model, or press <b>Tour</b>. Drag to orbit, right-drag to pan, scroll to zoom.</p>
    <p class="note">Borders, streets, rivers and rail: © OpenStreetMap contributors. OSM still shows 10 sub-cities; Lemi Kura (the 11th, from 2020) is not split out yet. Models are drawn big, like a souvenir map. Where they crowd, they are nudged apart and a thin printed line leads to the real spot.</p>`;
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
  if (!c) { renderIntro(); go(opts.view ?? HOME, opts.ms); }
  else {
    renderRegion(c);
    const lms = models.filter((l) => l.cell === c), n = lms.length || 1;
    const at = lms.length ? [0, 1].map((k) => lms.reduce((a, l) => a + l.pos[k], 0) / n) : c.labelAt;
    const d = Math.min(46, Math.max(17, Math.sqrt(c.area) * 3.4)) * aspectPull();
    flyTo(new THREE.Vector3(at[0], 0, at[1]), d, 0.86, opts.azimuth ?? controls.getAzimuthalAngle(), opts.ms);
  }
  applyLook();
}
// Turn to the side where the fewest tall neighbours stand in the way.
function clearSide(l, polar) {
  let best = { cost: Infinity, az: 0.45 };
  for (let az = -0.8; az <= 0.81; az += 0.1) {
    const dx = Math.sin(az), dz = Math.cos(az), slope = 1 / Math.tan(polar);
    let cost = Math.abs(az - 0.45) * 0.25;
    for (const m of models) {
      if (m === l) continue;
      const x = m.pos[0] - l.pos[0], z = m.pos[1] - l.pos[1], along = x * dx + z * dz, off = Math.abs(x * dz - z * dx);
      if (along <= 0) continue;
      const cover = l.hx * 0.8 + m.hx * 0.7 - off, high = m.top - along * slope;
      if (cover > 0 && high > 0) cost += cover * high;
    }
    if (cost < best.cost) best = { cost, az };
  }
  return best.az;
}
function selectLandmark(l) {
  showDetail(true);
  state.region = l.cell;
  state.landmark = l;
  if (!state.cats.has(l.cat)) { state.cats.add(l.cat); renderLegend(); }
  renderLandmark(l);
  flyTo(new THREE.Vector3(l.pos[0], l.top * 0.35, l.pos[1]), (l.model ? 5.2 + Math.max(l.hx, l.hz, l.top) * 2.6 : 9) * aspectPull(), l.model ? 0.98 : 0.9, clearSide(l, 0.98));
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
document.getElementById('btn-whole').addEventListener('click', () => { stopTour(); selectRegion(null, { view: WHOLE }); });
const side = document.getElementById('side');
const sideBtn = document.getElementById('btn-side');
sideBtn.addEventListener('click', () => { const open = side.classList.toggle('open'); sideBtn.textContent = open ? 'Close' : 'Browse'; });
document.querySelectorAll('#toolbar .toggle[data-layer]').forEach((b) => b.addEventListener('click', () => {
  b.classList.toggle('on');
  const on = b.classList.contains('on');
  if (b.dataset.layer === 'colours') { state.colours = on; applyLook(); } else layers[b.dataset.layer].visible = on;
  view.changed();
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
  const vis = models.map((l) => l.obj).filter((g) => g.visible && g.parent.visible);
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
  const near = !p.lm && layers.places.visible && ray.ray.intersectPlane(ground, hitPoint) && landmarks.find((l) => !l.model && !l.noBadge && Math.hypot(l.xz[0] - hitPoint.x, l.xz[1] - hitPoint.z) < 0.32);
  if (p.lm ?? near) selectLandmark(p.lm ?? near);
  else if (p.cell) selectRegion(p.cell === state.region && !state.landmark ? null : p.cell);
});
canvas.addEventListener('wheel', () => { flight = null; stopTour(); }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.activeElement !== search) { stopTour(); selectRegion(null); } });

// ---------- Name tag for the picked landmark ----------
const tag = document.getElementById('tag'), v = new THREE.Vector3();
function placeTag() {
  const l = state.landmark;
  tag.classList.toggle('hide', !l);
  if (!l) return;
  if (tag.textContent !== l.name) tag.textContent = l.name;
  v.set(l.pos[0], l.top + 0.25, l.pos[1]).project(camera);
  tag.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

// ---------- Loop ----------
addEventListener('resize', view.resize);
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

let moved = true;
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
  const working = view.frame(now, moved);
  if (moved) { needle.setAttribute('transform', `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI} 32 32)`); }
  placeTag();
  moved = false;
  document.documentElement.dataset.ready = working ? '' : 'yes';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loading.classList.add('done');

// small helper for checking views from the console: addis.look(x, z, distance, tilt, turn)
window.addis = { look(x, z, d, p, a, y = 0) { flight = null; const t = controls.target.set(x, y, z); camera.position.set(t.x + d * Math.sin(p) * Math.sin(a), y + d * Math.cos(p), t.z + d * Math.sin(p) * Math.cos(a)); moved = true; }, view, models, pick: (n) => selectLandmark(landmarks.find((l) => l.name === n)) };
