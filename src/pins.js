import * as THREE from 'three';
import { CATEGORIES } from './data.js';

// A marker for each landmark: a round enamel badge with a picture sign, on a brass
// needle. The needle tip is always at the real spot. In the crowded centre only
// the badges lean away from each other.
export const HEAD = { r: 0.32, y: 0.68 };

// ---------- signs, drawn in a 100 x 100 box ----------
const box = (g, ...r) => r.forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
const shape = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ring = (g, x, y, rx, ry, w) => { g.lineWidth = w; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.stroke(); };
const cut = (g, f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };
const star = (g, x, y, r) => shape(g, ...Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }));
const tree = (g, x, y, s) => { disc(g, x, y, 17 * s); disc(g, x - 11 * s, y + 10 * s, 13 * s); disc(g, x + 11 * s, y + 10 * s, 13 * s); g.fillRect(x - 3.5 * s, y + 14 * s, 7 * s, 28 * s); };
const holes = (g, x, y, nx, ny, dx, dy, w, h) => cut(g, () => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.fillRect(x + i * dx, y + j * dy, w, h); });
const wheels = (g, y, ...xs) => { cut(g, () => xs.forEach((x) => disc(g, x, y, 10))); xs.forEach((x) => disc(g, x, y, 6.5)); };

const SIGNS = {
  church(g) { box(g, [47, 8, 6, 24], [39, 14, 22, 6], [26, 56, 48, 34]); g.beginPath(); g.arc(50, 54, 22, Math.PI, 0); g.fill(); cut(g, () => { g.beginPath(); g.arc(50, 74, 8, Math.PI, 0); g.fill(); g.fillRect(42, 74, 16, 16); }); },
  fire(g) { g.beginPath(); g.moveTo(52, 10); g.bezierCurveTo(56, 32, 80, 42, 76, 66); g.bezierCurveTo(74, 82, 62, 90, 50, 90); g.bezierCurveTo(36, 90, 24, 80, 24, 64); g.bezierCurveTo(24, 50, 34, 46, 36, 34); g.bezierCurveTo(42, 38, 44, 42, 45, 46); g.bezierCurveTo(52, 36, 54, 24, 52, 10); g.fill(); cut(g, () => { g.beginPath(); g.moveTo(51, 56); g.bezierCurveTo(62, 66, 62, 84, 50, 84); g.bezierCurveTo(38, 84, 40, 68, 51, 56); g.fill(); }); },
  rider(g) { // rearing horse with rider, on a block
    box(g, [30, 74, 40, 16]);
    shape(g, [34, 72], [38, 54], [30, 60], [28, 54], [40, 42], [56, 36], [64, 22], [76, 24], [80, 33], [72, 36], [70, 48], [80, 46], [84, 54], [78, 55], [66, 56], [56, 58], [50, 72], [44, 72], [46, 60], [40, 72]);
    disc(g, 50, 15, 6); shape(g, [45, 22], [56, 22], [58, 40], [44, 44]);
  },
  needle(g) { star(g, 50, 17, 13); shape(g, [45, 32], [55, 32], [59, 80], [41, 80]); box(g, [28, 80, 44, 10]); },
  columns(g) { shape(g, [50, 12], [88, 36], [12, 36]); box(g, [18, 41, 11, 34], [36, 41, 11, 34], [53, 41, 11, 34], [71, 41, 11, 34], [12, 79, 76, 10]); },
  cap(g) { shape(g, [50, 20], [92, 40], [50, 60], [8, 40]); shape(g, [27, 54], [50, 65], [73, 54], [73, 71], [50, 82], [27, 71]); box(g, [83, 42, 5, 30]); disc(g, 85.5, 74, 5.5); },
  globe(g) { ring(g, 50, 50, 37, 37, 7); ring(g, 50, 50, 16, 37, 6); box(g, [13, 47, 74, 6], [20, 28, 60, 5], [20, 67, 60, 5]); },
  flags(g) { box(g, [20, 14, 6, 76], [58, 14, 6, 76]); shape(g, [26, 16], [52, 20], [26, 44]); shape(g, [64, 16], [90, 20], [64, 44]); },
  tree(g) { tree(g, 38, 36, 1.15); tree(g, 72, 52, 0.85); },
  stall(g) { shape(g, [18, 18], [82, 18], [92, 44], [8, 44]); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(18.5 + i * 21, 44, 10.5, 0, Math.PI); g.fill(); } box(g, [16, 58, 7, 32], [77, 58, 7, 32], [16, 68, 68, 9]); },
  bus(g) { g.beginPath(); g.roundRect(10, 26, 80, 46, 8); g.fill(); holes(g, 17, 34, 4, 1, 18, 0, 12, 15); wheels(g, 73, 30, 70); },
  tower(g) { shape(g, [36, 18], [64, 8], [64, 90], [36, 90]); box(g, [14, 70, 18, 20], [68, 70, 18, 20]); g.strokeStyle = '#000'; cut(g, () => { g.lineWidth = 4; for (let y = 30; y < 90; y += 15) { g.beginPath(); g.moveTo(36, y); g.lineTo(64, y - 10); g.stroke(); } }); },
  skyline(g) { box(g, [14, 42, 22, 48], [40, 14, 22, 76], [66, 32, 20, 58]); holes(g, 19, 48, 2, 4, 8, 10, 4, 5); holes(g, 45, 22, 2, 6, 8, 11, 4, 6); holes(g, 70, 40, 2, 4, 8, 11, 4, 6); },
  stadium(g) { ring(g, 50, 52, 38, 26, 11); g.beginPath(); g.ellipse(50, 52, 23, 12, 0, 0, 7); g.fill(); cut(g, () => g.fillRect(48.5, 38, 3, 28)); },
  train(g) { g.beginPath(); g.roundRect(26, 10, 48, 62, 12); g.fill(); holes(g, 33, 22, 1, 1, 0, 0, 34, 20); cut(g, () => { disc(g, 37, 58, 5); disc(g, 63, 58, 5); }); shape(g, [36, 74], [44, 74], [32, 91], [23, 91]); shape(g, [56, 74], [64, 74], [77, 91], [68, 91]); },
  plane(g) { g.save(); g.translate(50, 50); g.rotate(0.75); g.translate(-50, -50); shape(g, [50, 6], [56, 16], [56, 36], [92, 58], [92, 67], [56, 56], [55, 76], [67, 85], [67, 92], [50, 88], [33, 92], [33, 85], [45, 76], [44, 56], [8, 67], [8, 58], [44, 36], [44, 16]); g.restore(); },
  hall(g) { g.beginPath(); g.arc(50, 62, 38, Math.PI, 0); g.lineTo(88, 82); g.lineTo(12, 82); g.fill(); cut(g, () => { for (let i = 0; i < 4; i++) g.fillRect(24 + i * 15, 62, 7, 20); }); },
  factory(g) { shape(g, [12, 90], [12, 52], [32, 38], [32, 52], [52, 38], [52, 52], [70, 40], [70, 14], [84, 14], [86, 90]); holes(g, 21, 64, 3, 1, 18, 0, 10, 11); },
  roundabout(g) { ring(g, 50, 50, 21, 21, 12); box(g, [44, 6, 12, 22], [44, 72, 12, 22], [6, 44, 22, 12], [72, 44, 22, 12]); disc(g, 50, 50, 6); },
  flats(g) { box(g, [14, 34, 32, 56], [52, 16, 34, 74]); holes(g, 20, 42, 2, 4, 12, 11, 7, 6); holes(g, 59, 25, 2, 5, 12, 12, 7, 7); },
  houses(g) { shape(g, [34, 20], [62, 46], [6, 46]); box(g, [13, 46, 42, 32]); shape(g, [70, 42], [94, 64], [46, 64]); box(g, [53, 64, 35, 26]); cut(g, () => { g.fillRect(27, 56, 12, 22); g.fillRect(65, 72, 11, 18); }); },
};
const SIGN_OF = {
  meskel: 'fire', piazza: 'rider', trinity: 'church', medhanealem: 'church', entoto: 'church', museum: 'columns', aau: 'cap', legation: 'houses',
  palace: 'tree', botanic: 'tree', merkato: 'stall', market: 'stall', busstation: 'bus', tiglachin: 'needle', au: 'globe', africahall: 'flags', cbe: 'tower',
  skyline: 'skyline', stadium: 'stadium', lagare: 'train', depot: 'train', airport: 'plane', hall: 'hall', industry: 'factory', reppie: 'factory',
  junction: 'roundabout', condos: 'flats', town: 'houses',
};

function face(l) {
  const S = 256, c = document.createElement('canvas'), s = document.createElement('canvas');
  c.width = c.height = s.width = s.height = S;
  const g = c.getContext('2d'), q = s.getContext('2d');
  g.fillStyle = BADGE[l.cat]; g.fillRect(0, 0, S, S);
  q.translate(S * 0.2, S * 0.19); q.scale((S * 0.6) / 100, (S * 0.6) / 100);
  q.fillStyle = q.strokeStyle = '#fff';
  SIGNS[SIGN_OF[l.model]](q);
  g.drawImage(s, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// stronger versions of the place-type colours, so the badges stand out on the pale map
export const BADGE = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => {
  const c = new THREE.Color(v.color), h = c.getHSL({});
  if (k === 'area') c.set('#5d6b85'); else if (k === 'faith') c.set('#b98a12'); else if (k === 'culture') c.set('#7a3fb0'); else if (h.s > 0.2) c.setHSL(h.h, Math.min(0.85, h.s * 1.2), h.l * 0.86);
  return [k, '#' + c.getHexString()];
}));

const R = HEAD.r, D = 0.045;
const rim = new THREE.LatheGeometry([[0, -D], [R - 0.03, -D], [R - 0.008, -D * 0.6], [R, 0], [R - 0.008, D * 0.6], [R - 0.03, D], [R - 0.042, D], [R - 0.046, D * 0.7], [0, D * 0.7]].map((p) => new THREE.Vector2(...p)), 48).rotateX(Math.PI / 2);
const plate = new THREE.CircleGeometry(R - 0.045, 48).translate(0, 0, D * 0.78);
const needle = new THREE.CylinderGeometry(0.02, 0.009, 1, 10).translate(0, 0.5, 0);
const cream = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.4, emissive: '#fffaf0', emissiveIntensity: 0.3 });
const brass = new THREE.MeshStandardMaterial({ color: '#b98d3e', roughness: 0.35, metalness: 0.7, envMapIntensity: 2 });

// a little glow of its own, so the sign stays bright when the badge faces away from the light
const enamel = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.38, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.34 });
function buildPin(l) {
  const g = new THREE.Group(), head = new THREE.Group();
  const to = new THREE.Vector3(l.lean[0], HEAD.y, l.lean[1]);
  const stem = new THREE.Mesh(needle, brass);
  stem.scale.y = to.length(); stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().normalize());
  const a = new THREE.Mesh(rim, cream), b = new THREE.Mesh(plate, enamel(face(l)));
  head.add(a, b); head.position.copy(to); head.rotation.order = 'YXZ';
  for (const m of [stem, a]) m.castShadow = m.receiveShadow = true;
  g.add(stem, head);
  g.position.set(l.xz[0], 0, l.xz[1]);
  g.userData.head = head;
  return g;
}

// Lean the badges apart, measured the way they look from the first view.
function spread(list, az) {
  const c = Math.cos(az), s = Math.sin(az), P = list.map((l) => [l.xz[0] * c - l.xz[1] * s, (l.xz[0] * s + l.xz[1] * c) * 0.62]), H = P.map((p) => [...p]), need = R * 2 + 0.03;
  for (let it = 0; it < 500; it++) {
    for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) {
      const dx = H[j][0] - H[i][0], dy = H[j][1] - H[i][1], d = Math.hypot(dx, dy) || 1e-6;
      if (d >= need) continue;
      const k = (need - d) / d / 2;
      H[i][0] -= dx * k; H[i][1] -= dy * k; H[j][0] += dx * k; H[j][1] += dy * k;
    }
    if (it < 440) H.forEach((h, i) => { h[0] += (P[i][0] - h[0]) * 0.03; h[1] += (P[i][1] - h[1]) * 0.03; });
  }
  list.forEach((l, i) => { const u = H[i][0] - P[i][0], w = (H[i][1] - P[i][1]) / 0.62; l.lean = [u * c + w * s, -u * s + w * c]; });
}

export function makePins(list, parent, az = 0.52) {
  spread(list, az);
  for (const l of list) { l.pin = buildPin(l); parent.add(l.pin); }
}
