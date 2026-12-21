import * as THREE from 'three';
import { Kit, G } from './kit.js';

// Miniatures of the landmarks. Shapes and colours follow photos of the real places.
const { PI, cos, sin, abs, hypot, max, min } = Math;
const V = (x, y) => new THREE.Vector2(x, y);
const CREAM = '#efe4cc', STONE = '#cdbb9c', RED_TILE = '#b5502f', ASPH = '#55565a', LAWN = '#7f9a4e', PAVE = '#d9d1c3';
const CARS = ['#b8322a', '#e9e7e2', '#2f62a8', '#d9a520', '#2b2d31', '#8f979d'];
const ETH = ['#1d8a43', '#f2c81e', '#cf2f2a'];

// ---------- shared pieces ----------
function churchDome(k, x, y, z, r, color, drum, o = {}) {
  const n = o.n ?? 8, dh = o.dh ?? r * 1.1;
  k.poly(r * 1.02, n, dh, 'paint', drum, x, y, z);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    k.box(r * 0.3, dh * 0.62, 0.003, 'window', o.win ?? '#3a4650', x + sin(a) * r * 0.955, y + dh * 0.18, z + cos(a) * r * 0.955, { ry: a });
    k.cyl(r * 0.07, r * 0.07, dh, 6, 'paint', o.trim ?? '#fbf4e4', x + sin(a + PI / n) * r * 1.02, y, z + cos(a + PI / n) * r * 1.02);
  }
  k.cyl(r * 1.16, r * 1.1, r * 0.13, 28, 'paint', o.trim ?? '#fbf4e4', x, y + dh, z);
  k.dome(r, o.surf ?? 'metal', color, x, y + dh + r * 0.12, z, { sy: o.tall ?? 1.12 });
  for (let i = 0; i < 12; i++) { // ribs
    const a = (i / 12) * PI * 2, g = new THREE.TorusGeometry(r * 1.005, r * 0.022, 4, 12, PI / 2);
    k.add(g, 'metal', o.rib ?? color, { x, y: y + dh + r * 0.12, z, ry: a, sy: o.tall ?? 1.12 });
  }
  const top = y + dh + r * 0.12 + r * (o.tall ?? 1.12);
  k.cyl(r * 0.13, r * 0.17, r * 0.28, 10, 'paint', o.trim ?? '#fbf4e4', x, top - r * 0.05, z);
  k.ball(r * 0.13, 'metal', '#d8a531', x, top + r * 0.28, z);
  k.cross(x, top + r * 0.3, z, o.cross ?? r * 24);
}
function plane(k, x, z, s, ry, y = G) {
  k.at(x, y, z, ry, () => {
    k.add(new THREE.CapsuleGeometry(0.0085, 0.092, 6, 16), 'paint', '#f7f6f2', { y: 0.0145, rz: PI / 2 });
    k.box(0.082, 0.0016, 0.0164, 'window', '#2b3843', 0.002, 0.0152, 0);
    k.box(0.005, 0.0024, 0.0085, 'window', '#1c242b', 0.0498, 0.0168, 0);
    for (const m of [1, -1]) {
      const w = new THREE.Shape([V(0.017, 0), V(-0.004, 0), V(-0.026, 0.056), V(-0.017, 0.056)]);
      k.add(new THREE.ExtrudeGeometry(w, { depth: 0.0016, bevelEnabled: false }).rotateX(PI / 2), 'metal', '#cfd4d8', { y: 0.0128, sz: m, ...(m < 0 ? { sz: 1, rx: PI, y: 0.0112 } : {}) });
      const t = new THREE.Shape([V(-0.043, 0), V(-0.053, 0), V(-0.062, 0.021), V(-0.055, 0.021)]);
      k.add(new THREE.ExtrudeGeometry(t, { depth: 0.0012, bevelEnabled: false }).rotateX(PI / 2), 'paint', '#f2f1ec', { y: 0.018, ...(m < 0 ? { rx: PI, y: 0.0168 } : {}) });
      k.add(new THREE.CylinderGeometry(0.0036, 0.003, 0.014, 12), 'metal', '#8f979d', { x: 0.006, y: 0.0078, z: m * 0.0215, rz: PI / 2 });
    }
    // green, yellow, red tail
    ETH.forEach((c, i) => {
      const a = i * 0.0062, b = (i + 1) * 0.0062;
      const f = new THREE.Shape([V(-0.038 - a, 0.022), V(-0.038 - b, 0.022), V(-0.05 - b * 0.9, 0.046), V(-0.05 - a * 0.9, 0.046)]);
      k.add(new THREE.ExtrudeGeometry(f, { depth: 0.0018, bevelEnabled: false }).translate(0, 0, -0.0009), 'paint', c, {});
    });
    for (const [a, b] of [[0.034, 0], [-0.006, 0.007], [-0.006, -0.007]]) k.cyl(0.0014, 0.0014, 0.008, 6, 'paint', '#3a3c40', a, 0, b);
  }, s);
}
function stalls(k, x0, z0, nx, nz, dx, dz, skip = () => false) {
  const tarp = ['#2f6fb5', '#cc3b2d', '#e9b32a', '#2f8f55', '#e5e1d6', '#d9642a', '#1f8f98'];
  const goods = ['#d8432e', '#e8a427', '#4f9a3d', '#7b4a9c', '#f1e3c4', '#2a6fae', '#a4572c'];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + i * dx + (k.rand() - 0.5) * 0.004, z = z0 + j * dz + (k.rand() - 0.5) * 0.004;
    if (skip(x, z)) continue;
    const w = dx * 0.86, d = dz * 0.72, h = 0.02 + k.rand() * 0.012, r = k.rand();
    k.box(w, h, d * 0.8, 'paint', ['#d9cdb4', '#a9c3b4', '#d6b98d', '#b7c4cc'][(k.rand() * 4) | 0], x, G, z - d * 0.08, { jitter: 0.2 });
    if (r < 0.42) { // slanted tarp
      k.box(w * 1.06, 0.0016, d * 1.12, 'paint', tarp[(k.rand() * tarp.length) | 0], x, G + h + 0.002, z + d * 0.04, { rx: 0.16, jitter: 0.15 });
    } else k.gable(w, 0.008 + k.rand() * 0.004, d, 'tin', r < 0.68 ? '#a8623f' : '#aeb4b8', x, G + h, z - d * 0.05, { over: 0.003, thick: 0.002, wall: '#c9bda4' });
    for (let g = 0; g < 4; g++) k.box(0.005, 0.0045, 0.005, 'paint', goods[(k.rand() * goods.length) | 0], x - w * 0.36 + g * w * 0.24, G, z + d * 0.44);
  }
}
function oldHouse(k, x, z, w, d, h, wall, roof, ry = 0, surf = 'tin') {
  k.at(x, 0, z, ry, () => {
    k.box(w, h, d, 'paint', wall, 0, G, 0);
    k.hip(w, h * 0.55, d, surf, roof, 0, G + h, 0);
    const n = max(2, Math.round(w / 0.022));
    for (let i = 0; i < n; i++) for (const s of [1, -1]) k.box(0.0075, h * 0.42, 0.002, 'window', '#3b444b', -w / 2 + (w * (i + 0.5)) / n, G + h * 0.3, s * (d / 2 + 0.0005));
  });
}
function road(k, pts, w = 0.032) { // short asphalt pieces inside a plot
  for (const [x, z, l, ry] of pts) k.patch(l, w, 'road', ASPH, x, z, { ry });
}
function rider(k, y, s) { // Menelik II on a rearing horse
  k.at(0, y, 0, 0, () => {
    const B = '#6b4d2c', b = (r, x, yy, z, sx, sy, sz, rz = 0) => k.ball(r, 'metal', B, x, yy, z, { sx, sy, sz, rz });
    b(0.01, 0, 0.026, 0, 1.55, 0.86, 0.8, 0.5);
    b(0.0062, 0.0155, 0.038, 0, 0.8, 1.7, 0.62, -0.5);
    b(0.0046, 0.0225, 0.0465, 0, 1.75, 0.8, 0.7, -0.5);
    for (const z of [0.0045, -0.0045]) {
      k.cyl(0.0024, 0.0016, 0.021, 7, 'metal', B, -0.0115, 0, z, { rz: 0.12 });
      k.cyl(0.0021, 0.0014, 0.0145, 7, 'metal', B, 0.0165, 0.0195, z, { rz: 1.15 });
      k.cyl(0.0016, 0.0012, 0.009, 7, 'metal', B, 0.0225, 0.0165, z, { rz: -0.35 });
    }
    k.cyl(0.0026, 0.0009, 0.02, 7, 'metal', B, -0.0185, 0.004, 0, { rz: -0.35 });
    b(0.0055, -0.0015, 0.044, 0, 0.82, 1.6, 0.95);
    b(0.0036, -0.0002, 0.0555, 0, 1, 1.1, 1);
    k.cyl(0.0032, 0.0028, 0.0042, 8, 'metal', '#b98a35', -0.0002, 0.0578, 0);
    k.cyl(0.0014, 0.0014, 0.019, 6, 'metal', B, 0.0065, 0.036, 0.0032, { rz: 1.1 });
  }, s);
}

const BUILD = {
  // Meskel Square: wide steps in a half circle, open plaza, the Demera bonfire.
  meskel(k) {
    k.plot(0.6, 0.48, 'paving', '#cdb291');
    const cz = -0.045;
    for (let i = 0; i < 6; i++) k.arc(0.038 + i * 0.022, 0.049 + i * 0.022, 0.0012, PI * 1.02, PI * 1.98, 'paving', i % 2 ? '#a8674b' : '#e6d8bf', 0, G, cz, { });
    for (let i = 0; i < 10; i++) {
      const r = 0.168 + i * 0.0115;
      k.arc(r, r + 0.0115, 0.0065 * (i + 1), PI * 1.06, PI * 1.94, i % 3 === 2 ? 'grass' : 'stone', i % 3 === 2 ? '#86a054' : '#c4a585', 0, G, cz);
    }
    for (const a of [1.2, 1.36, 1.5, 1.64, 1.8]) { // stairways
      for (let i = 0; i < 10; i++) { const r = 0.1735 + i * 0.0115; k.box(0.0125, 0.0065 * (i + 1) + 0.0022, 0.0118, 'paint', '#efe5d2', cos(a * PI) * r, G, cz - sin(a * PI) * r, { ry: a * PI + PI / 2 }); }
    }
    for (let i = 0; i < 26; i++) { const a = PI * (1.07 + (i / 25) * 0.86); k.tree(cos(a) * 0.292, cz - sin(a) * 0.268, 0.95, i % 3 ? 'round' : 'cypress'); }
    // Demera
    k.cyl(0.05, 0.053, 0.004, 40, 'stone', '#dccbb0', 0, G, cz);
    for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2, t = 0.92; k.cyl(0.0014, 0.0026, 0.098, 5, 'paint', i % 2 ? '#8a5c33' : '#74492a', cos(a) * 0.0145, G + 0.004, cz + sin(a) * 0.0145, { rz: cos(a) * 0.23 * t, rx: -sin(a) * 0.23 * t }); }
    k.cone(0.022, 0.088, 12, 'paint', '#7c5230', 0, G + 0.004, cz);
    for (let i = 0; i < 46; i++) { const a = k.rand() * PI * 2, t = k.rand(), r = 0.029 * (1 - t) + 0.004; k.ball(0.0034, 'leaf', '#f0c021', cos(a) * r, G + 0.006 + t * 0.075, cz + sin(a) * r); }
    k.cross(0, G + 0.099, cz, 1.25);
    // plaza edge: road, flags, screens
    k.patch(0.585, 0.05, 'road', ASPH, 0, -0.2);
    for (let i = 0; i < 12; i++) k.patch(0.022, 0.0025, 'paint', '#efece2', -0.26 + i * 0.047, -0.2, { lift: 0.0012 });
    for (let i = 0; i < 13; i++) k.flag(-0.27 + i * 0.045, -0.165, ETH, 0.062);
    for (const x of [-0.262, 0.262]) { k.box(0.05, 0.03, 0.006, 'paint', '#2a2d33', x, G + 0.032, 0.0, { ry: x < 0 ? 0.7 : -0.7 }); k.cyl(0.003, 0.003, 0.034, 6, 'metal', '#8d9296', x, G, 0); }
    ['#b8322a', '#e9e7e2', '#2f62a8', '#e9e7e2'].forEach((c, i) => k.car(-0.2 + i * 0.12, -0.2 + (i % 2 ? 0.012 : -0.012), c, i % 2 ? PI : 0));
  },

  stadium(k) {
    k.plot(0.46, 0.36, 'paving', PAVE);
    const oval = (rx, rz, inner) => { const s = new THREE.Shape(); s.absellipse(0, 0, rx, rz, 0, PI * 2); if (inner) { const h = new THREE.Path(); h.absellipse(0, 0, inner[0], inner[1], 0, PI * 2); s.holes.push(h); } return s; };
    k.slab(oval(0.142, 0.092), 0.002, 'road', '#b2543a', 0, G, 0, { curve: 40 });
    for (let i = 0; i < 4; i++) k.slab(oval(0.115 + i * 0.0075, 0.066 + i * 0.0075, [0.1143 + i * 0.0075, 0.0653 + i * 0.0075]), 0.0004, 'paint', '#f3e9dc', 0, G + 0.002, 0, { curve: 40 });
    k.slab(oval(0.108, 0.06), 0.0008, 'grass', '#6d9a45', 0, G + 0.002, 0, { curve: 40 });
    for (let i = 0; i < 7; i++) k.box(0.0135, 0.0004, 0.072, 'grass', '#83b157', -0.081 + i * 0.027, G + 0.0027, 0);
    for (const [w, d, x] of [[0.17, 0.001, 0], [0.001, 0.076, 0], [0.001, 0.076, 0.085], [0.001, 0.076, -0.085]]) for (const z of w > d ? [-0.038, 0.038] : [0]) k.box(w, 0.0005, d, 'paint', '#fff', x, G + 0.003, z);
    const seat = ['#2c8a4b', '#e6bd2b', '#c73a2e', '#2c8a4b'];
    for (let i = 0; i < 8; i++) k.slab(oval(0.149 + i * 0.0068, 0.099 + i * 0.0068, [0.1423 + i * 0.0068, 0.0923 + i * 0.0068]), 0.007 + i * 0.0058, 'paint', i % 2 ? '#cfc7b8' : seat[(i / 2) | 0], 0, G, 0, { curve: 44 });
    k.slab(oval(0.203, 0.153, [0.197, 0.147]), 0.056, 'stone', '#d8cdb9', 0, G, 0, { curve: 44 });
    for (let i = 0; i < 44; i++) { const a = (i / 44) * PI * 2; k.box(0.0045, 0.058, 0.009, 'paint', '#efe8da', cos(a) * 0.204, G, sin(a) * 0.154, { ry: -a }); }
    // roof over the main stand
    k.arc(0.128, 0.176, 0.0035, PI * 0.28, PI * 0.72, 'tin', '#e2e4e4', 0, G + 0.079, 0.028);
    for (let i = 0; i < 8; i++) { const a = PI * (0.3 + i * 0.057); k.cyl(0.0016, 0.0016, 0.046, 6, 'metal', '#d5d8da', cos(a) * 0.166, G + 0.035, 0.028 - sin(a) * 0.166); }
    for (const [x, z] of [[-0.198, -0.142], [0.198, -0.142], [-0.198, 0.142], [0.198, 0.142]]) {
      k.cyl(0.0018, 0.0034, 0.15, 8, 'metal', '#b9bfc3', x, G, z);
      k.box(0.026, 0.017, 0.004, 'paint', '#fbf7e6', x, G + 0.146, z, { ry: -Math.atan2(z, x) + PI / 2 });
    }
    k.grove(16, 0.44, 0.34, (x, z) => (x / 0.215) ** 2 + (z / 0.165) ** 2 > 1.06 && abs(x) < 0.21, { s: 0.75 });
  },

  // Commercial Bank HQ: 209 m, folded dark-blue glass, two faceted halls below.
  cbe(k) {
    k.plot(0.34, 0.34, 'paving', PAVE);
    const N = 14, H = 0.56, ys = Array.from({ length: N + 1 }, (_, i) => G + 0.012 + (H * i) / N);
    const prof = (t) => {
      const f = Math.round(t * N) % 2 ? 1 : 0.93, s = 1 - 0.1 * t, a = 0.062 * s, b = 0.043 * s;
      return [[a * f, -b * 0.42], [a * f, b * 0.42], [a * 0.45, b * (1.93 - f)], [-a * 0.45, b * (1.93 - f)], [-a * f, b * 0.42], [-a * f, -b * 0.42], [-a * 0.45, -b * (1.93 - f)], [a * 0.45, -b * (1.93 - f)]];
    };
    k.loft(prof, ys, 'glass', '#6f9fc6', { x: 0.03, z: -0.03 });
    // bronze fins that follow the folds
    for (let i = 0; i < N; i++) {
      const p = prof(i / N), q = prof((i + 1) / N);
      p.forEach(([x, z], j) => {
        for (const m of [0, 1]) {
          const e = q[(j + m) % 8]; if (m !== i % 2) continue;
          const a = new THREE.Vector3(x, ys[i], z), b = new THREE.Vector3(e[0], ys[i + 1], e[1]), d = b.clone().sub(a);
          const g = new THREE.BoxGeometry(0.0022, d.length(), 0.0022).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
          const c = a.add(b).multiplyScalar(0.5); k.add(g, 'metal', '#c9a873', { x: c.x + 0.03, y: c.y, z: c.z - 0.03 });
        }
      });
    }
    // open crown
    const top = prof(1), yT = ys[N];
    k.loft((t) => top.map(([x, z]) => [x * (1 + t * 0.03), z * (1 + t * 0.03)]), [yT, (x) => yT + 0.036 + x * 0.42], 'glass', '#5c8bb3', { x: 0.03, z: -0.03 });
    k.box(0.13, 0.012, 0.1, 'stone', '#b9b0a2', 0.03, G, -0.03);
    // two halls
    const hall = (x, z, r) => {
      const p = (t) => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * PI * 2 + (t > 0.4 && t < 0.9 ? 0.35 : 0), q = r * [0.86, 1, 0.8][min(2, Math.round(t * 2))]; return [cos(a) * q, sin(a) * q * 0.85]; });
      k.loft(p, [G, G + 0.026, G + 0.05], 'glass', '#6d97b5', { x, z });
      k.cyl(r * 0.55, r * 0.55, 0.004, 9, 'metal', '#c9a873', x, G + 0.05, z);
    };
    hall(-0.085, 0.045, 0.058); hall(0.075, 0.095, 0.05);
    k.patch(0.3, 0.03, 'road', ASPH, 0, 0.15);
    CARS.slice(0, 4).forEach((c, i) => k.car(-0.11 + i * 0.062, 0.15, c));
    k.hedge(-0.15, -0.15, 0.15, -0.15).hedge(-0.15, -0.14, -0.15, -0.02);
    k.grove(16, 0.3, 0.3, (x, z) => z < 0.13 && hypot(x - 0.03, z + 0.03) > 0.1 && hypot(x + 0.085, z - 0.045) > 0.07 && hypot(x - 0.075, z - 0.095) > 0.062, { s: 0.75 });
  },

  // African Union: slim tower with stone fins, big domed hall in a curved arm.
  au(k) {
    k.plot(0.52, 0.42, 'grass', LAWN);
    k.arc(0.0, 0.17, 0.002, 0, PI * 2, 'paving', PAVE, 0.055, G, 0.02);
    // tower
    k.box(0.075, 0.34, 0.05, 'glass', '#6f8b97', -0.165, G, -0.09);
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.box(0.0036, 0.35, 0.0065, 'paint', '#d9c39b', -0.2 + i * 0.00875, G, -0.09 + s * 0.027);
    for (const s of [1, -1]) k.box(0.007, 0.36, 0.057, 'stone', '#cfb68a', -0.165 + s * 0.041, G, -0.09);
    for (let i = 1; i < 7; i++) k.box(0.079, 0.0022, 0.056, 'paint', '#cdb88f', -0.165, G + i * 0.05, -0.09);
    k.box(0.06, 0.012, 0.036, 'paint', '#a9a49a', -0.165, G + 0.34, -0.09);
    // domed plenary hall
    k.cyl(0.092, 0.096, 0.026, 60, 'glass', '#5f7f90', 0.055, G, 0.02);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; k.box(0.0034, 0.029, 0.009, 'paint', '#e6dcc6', 0.055 + cos(a) * 0.096, G, 0.02 + sin(a) * 0.096, { ry: -a }); }
    k.cyl(0.104, 0.101, 0.004, 60, 'paint', '#efe8d8', 0.055, G + 0.028, 0.02);
    k.dome(0.09, 'metal', '#b7a27c', 0.055, G + 0.031, 0.02, { sy: 0.52, seg: 48 });
    for (let i = 0; i < 24; i++) k.add(new THREE.TorusGeometry(0.0903, 0.0009, 4, 14, PI / 2), 'metal', '#e9dcc0', { x: 0.055, y: G + 0.031, z: 0.02, ry: (i / 24) * PI * 2, sy: 0.52 });
    k.cyl(0.02, 0.022, 0.006, 24, 'glass', '#7fa0b0', 0.055, G + 0.075, 0.02);
    // curved office arm
    k.arc(0.128, 0.156, 0.044, PI * 0.12, PI * 1.02, 'glass', '#748f9b', 0.055, G, 0.02);
    for (let i = 0; i < 40; i++) { const a = PI * (0.12 + (i / 39) * 0.9); for (const r of [0.127, 0.157]) k.box(0.005, 0.047, 0.003, 'paint', '#e2d3b2', 0.055 + cos(a) * r, G, 0.02 - sin(a) * r, { ry: a }); }
    k.arc(0.124, 0.16, 0.0035, PI * 0.11, PI * 1.03, 'paint', '#efe8d8', 0.055, G + 0.045, 0.02);
    // pool and flags in front
    k.patch(0.1, 0.026, 'water', '#4d8fa8', 0.055, 0.163, { lift: 0.0015 });
    const F = [ETH, ['#1f8a4a', '#f4f4f0', '#1f8a4a'], ['#c8352b', '#f4f4f0', '#222'], ['#2a62ad', '#f2c81e', '#2a62ad'], ['#f08a24', '#f4f4f0', '#1f8a4a'], ['#222', '#c8352b', '#1f8a4a']];
    for (let i = 0; i < 16; i++) k.flag(-0.13 + i * 0.023, 0.192, F[i % 6], 0.05);
    k.grove(30, 0.48, 0.38, (x, z) => hypot(x - 0.055, z - 0.02) > 0.178 && !(abs(x + 0.165) < 0.065 && abs(z + 0.09) < 0.05) && z < 0.17, { s: 0.85 });
  },

  // Holy Trinity: grey-brown stone, gabled front with three arches, copper dome, bell tower.
  trinity(k) {
    k.plot(0.42, 0.36, 'grass', LAWN);
    const S = '#b9a98f', D = '#94836b', L = '#d8c9ac';
    k.patch(0.2, 0.33, 'paving', PAVE, 0, 0);
    for (let i = 0; i < 4; i++) k.box(0.2 - i * 0.008, 0.004 * (i + 1), 0.235 - i * 0.012, 'stone', '#cfc3ae', 0, G, 0.006 - i * 0.002);
    const y = G + 0.016;
    k.box(0.132, 0.072, 0.172, 'stone', S, 0, y, -0.012);
    // side bays: pillars, windows, statues on top
    for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
      const z = -0.088 + i * 0.0217;
      k.box(0.007, 0.078, 0.0055, 'stone', D, s * 0.0675, y, z);
      k.cyl(0.0016, 0.0026, 0.013, 6, 'stone', L, s * 0.0675, y + 0.078, z);
      if (i < 7) { k.box(0.003, 0.034, 0.0095, 'window', '#3b3f45', s * 0.0662, y + 0.018, z + 0.0108); k.box(0.0034, 0.004, 0.0125, 'stone', L, s * 0.0664, y + 0.053, z + 0.0108); }
    }
    k.box(0.142, 0.005, 0.182, 'stone', L, 0, y + 0.072, -0.012);
    // front: three arches under a stepped gable
    k.box(0.138, 0.06, 0.004, 'window', '#2f2a26', 0, y, 0.077);
    k.arcade(0.152, 0.066, 0.02, 3, 'stone', S, 0, y, 0.09, { open: 0.33, top: 0.8 });
    for (let i = 0; i < 4; i++) k.cyl(0.0042, 0.0046, 0.062, 10, 'stone', L, -0.0745 + i * 0.0497, y, 0.1015);
    k.box(0.158, 0.005, 0.026, 'stone', L, 0, y + 0.066, 0.09);
    const g = new THREE.Shape([V(-0.074, 0), V(0.074, 0), V(0.074, 0.012), V(0.052, 0.014), V(0.046, 0.028), V(0.026, 0.031), V(0.02, 0.043), V(0, 0.054), V(-0.02, 0.043), V(-0.026, 0.031), V(-0.046, 0.028), V(-0.052, 0.014), V(-0.074, 0.012)]);
    k.add(new THREE.ExtrudeGeometry(g, { depth: 0.01, bevelEnabled: false }), 'stone', S, { y: y + 0.071, z: 0.085 });
    k.cyl(0.0095, 0.0095, 0.012, 20, 'window', '#8a5a2c', 0, y + 0.087, 0.09, { rx: PI / 2 });
    for (const [x, h] of [[-0.071, 0.012], [-0.049, 0.026], [-0.023, 0.041], [0.023, 0.041], [0.049, 0.026], [0.071, 0.012]]) { k.cyl(0.0014, 0.003, 0.016, 6, 'stone', L, x, y + 0.071 + h, 0.09); k.ball(0.0024, 'stone', L, x, y + 0.089 + h, 0.09); }
    k.cross(0, y + 0.124, 0.09, 0.8, '#7f8a86');
    k.gable(0.16, 0.022, 0.118, 'tile', '#8f7f6c', 0, y + 0.077, -0.016, { ry: PI / 2 });
    // copper dome and bell tower
    churchDome(k, 0, y + 0.082, -0.05, 0.036, '#b5694a', S, { trim: L, surf: 'tin', rib: '#96523a', cross: 0.8, dh: 0.032 });
    k.box(0.034, 0.112, 0.034, 'stone', S, 0.09, y, 0.072);
    for (const yy of [0.04, 0.078, 0.112]) k.box(0.039, 0.004, 0.039, 'stone', L, 0.09, y + yy, 0.072);
    for (let f = 0; f < 4; f++) for (const yy of [0.052, 0.088]) k.box(0.011, 0.018, 0.0355, 'window', '#2f2d2c', 0.09, y + yy, 0.072, { ry: (f * PI) / 2 });
    k.poly(0.017, 8, 0.032, 'stone', S, 0.09, y + 0.116, 0.072);
    for (let i = 0; i < 8; i++) k.cyl(0.0018, 0.0018, 0.034, 6, 'stone', L, 0.09 + cos(i * PI / 4) * 0.017, y + 0.116, 0.072 + sin(i * PI / 4) * 0.017);
    k.cyl(0.02, 0.02, 0.003, 16, 'stone', L, 0.09, y + 0.148, 0.072);
    k.dome(0.0165, 'tin', '#8d8172', 0.09, y + 0.151, 0.072, { sy: 1.15 });
    k.cyl(0.003, 0.006, 0.014, 8, 'stone', L, 0.09, y + 0.168, 0.072);
    k.cross(0.09, y + 0.182, 0.072, 0.85, '#7f8a86');
    for (const x of [-0.05, 0.05]) { k.box(0.013, 0.012, 0.013, 'stone', L, x, G, 0.15); k.cyl(0.002, 0.0042, 0.016, 8, 'stone', '#a39884', x, G + 0.012, 0.15); }
    k.grove(26, 0.4, 0.34, (x) => abs(x) > 0.125, { kind: ['round', 'round', 'cypress', 'tall'], s: 1.05 });
  },

  // Piazza: Menelik II on his roundabout, St. George's behind it, old Italian-time shops.
  piazza(k) {
    k.plot(0.6, 0.42, 'paving', PAVE);
    // roundabout
    k.at(-0.125, 0, 0.055, 0, () => {
      k.arc(0.068, 0.118, 0.0022, 0, PI * 2, 'road', ASPH, 0, G, 0);
      k.arc(0.092, 0.0935, 0.0026, 0, PI * 2, 'paint', '#ece8dc', 0, G, 0);
      k.cyl(0.066, 0.068, 0.006, 48, 'stone', '#cfc4b1', 0, G, 0);
      k.cyl(0.062, 0.062, 0.0066, 48, 'grass', LAWN, 0, G, 0, { uv: undefined });
      for (let i = 0; i < 26; i++) k.tree(cos(i * 0.2417) * 0.055, sin(i * 0.2417) * 0.055, 0.85, 'bush', G + 0.006);
      for (let i = 0; i < 6; i++) k.tree(cos(i * 1.047 + 0.4) * 0.04, sin(i * 1.047 + 0.4) * 0.04, 0.7, 'palm', G + 0.006);
      k.cyl(0.03, 0.031, 0.004, 8, 'stone', '#d8ccb8', 0, G + 0.006, 0);
      k.taper(0.036, 0.027, 0.03, 0.021, 0.046, 'stone', '#bd9f8b', 0, G + 0.01, 0);
      k.box(0.037, 0.004, 0.028, 'stone', '#d9cbb7', 0, G + 0.055, 0);
      rider(k, G + 0.059, 1.18);
      [0.3, 1.9, 3.4, 4.8].forEach((a, i) => k.car(cos(a) * 0.081, sin(a) * 0.081, CARS[i], -a - PI / 2));
    });
    // St. George's: dark eight-sided stone, green cornice, silver dome
    k.at(0.13, 0, -0.045, 0, () => {
      const S = '#7d766d', L = '#c9b48e', T = '#6f9a94';
      k.cyl(0.118, 0.118, 0.001, 48, 'grass', LAWN, 0, G, 0, { uv: undefined });
      for (let i = 0; i < 3; i++) k.poly(0.099 - i * 0.004, 8, 0.004 * (i + 1), 'stone', '#b8ad9b', 0, G, 0);
      const y = G + 0.012, R = 0.082, ap = R * cos(PI / 8);
      k.poly(R, 8, 0.056, 'stone', S, 0, y, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        k.at(sin(a) * ap, 0, cos(a) * ap, a, () => {
          for (const x of [-0.0155, 0.0155]) { k.box(0.0085, 0.027, 0.003, 'window', '#31383c', x, y + 0.014, 0); k.box(0.0125, 0.0036, 0.006, 'stone', L, x, y + 0.042, 0); k.box(0.0125, 0.0026, 0.006, 'stone', L, x, y + 0.0115, 0); }
          k.box(0.064, 0.0055, 0.0075, 'stone', L, 0, y + 0.0505, 0);
          if (i % 2 === 0) { // doors with little gables
            k.box(0.02, 0.043, 0.01, 'stone', L, 0, y, 0.002); k.box(0.0115, 0.033, 0.011, 'paint', '#8c5a2a', 0, y, 0.003);
            k.gable(0.013, 0.0085, 0.026, 'stone', L, 0, y + 0.043, 0.002, { ry: PI / 2, over: 0.002, thick: 0.002, wall: L });
          }
          k.box(0.005, 0.056, 0.0055, 'stone', L, 0.0315, y, -0.001);
        });
      }
      k.poly(R * 1.05, 8, 0.013, 'tin', T, 0, y + 0.056, 0, { top: R * 0.66 });
      k.poly(R * 0.62, 8, 0.013, 'stone', S, 0, y + 0.068, 0);
      k.poly(R * 0.67, 8, 0.009, 'tin', T, 0, y + 0.081, 0, { top: R * 0.42 });
      churchDome(k, 0, y + 0.088, 0, 0.0305, '#c5ccd1', S, { trim: '#8fb0aa', rib: '#a3acb2', n: 8, dh: 0.022, cross: 0.8, tall: 0.95 });
      k.grove(15, 0.27, 0.25, (x, z) => { const r = hypot(x, z); return r > 0.108 && r < 0.13; }, { s: 1.05, kind: ['round', 'cypress'] });
    });
    // shops
    const shop = (x, z, w, d, fl, wall, ry) => k.at(x, 0, z, ry, () => {
      const h = fl * 0.017;
      k.box(w, h, d, 'paint', wall, 0, G, 0);
      k.box(w - 0.004, 0.009, 0.004, 'window', '#3a3a38', 0, G + 0.001, d / 2);
      const n = Math.round(w / 0.014);
      for (let f = 1; f < fl; f++) for (let i = 0; i < n; i++) { k.box(0.0055, 0.0095, 0.002, 'paint', '#5d8f86', -w / 2 + (w * (i + 0.5)) / n, G + f * 0.017 + 0.003, d / 2 + 0.0004); }
      for (let f = 1; f <= fl; f++) k.box(w + 0.003, 0.0018, d + 0.003, 'paint', '#fbf3e2', 0, G + f * 0.017 - 0.001, 0);
      k.box(w, 0.0014, 0.012, 'paint', ['#c23c30', '#2f6db0', '#dba62a'][(k.rand() * 3) | 0], 0, G + 0.0125, d / 2 + 0.006, { rx: 0.3 });
      k.hip(w, 0.012, d, 'tile', RED_TILE, 0, G + h, 0, { over: 0.004 });
    });
    shop(-0.245, -0.145, 0.07, 0.042, 3, '#e7c98f', 0.0); shop(-0.16, -0.155, 0.08, 0.042, 2, '#dba58a', 0); shop(-0.07, -0.155, 0.078, 0.042, 3, '#efe2c4', 0);
    shop(0.085, 0.165, 0.085, 0.04, 2, '#e3d3a8', PI); shop(0.185, 0.165, 0.09, 0.04, 3, '#c9d3bd', PI);
    k.patch(0.05, 0.42 - 0.02, 'road', ASPH, -0.265, 0.0, { });
  },

  // Bole Medhane Alem: cream arches on every side, turquoise domes.
  medhanealem(k) {
    k.plot(0.46, 0.42, 'paving', PAVE);
    const W = '#f3e3b8', T = '#2fa59a', L = '#fff8e8';
    for (let i = 0; i < 4; i++) k.box(0.31 - i * 0.012, 0.004 * (i + 1), 0.235 - i * 0.012, 'stone', '#d6cbb8', 0, G, 0);
    const y = G + 0.016;
    k.box(0.205, 0.062, 0.125, 'paint', W, 0, y, 0);
    for (const s of [1, -1]) {
      k.arcade(0.245, 0.06, 0.007, 9, 'paint', L, 0, y, s * 0.084, { open: 0.34, top: 0.86 });
      k.arcade(0.168, 0.06, 0.007, 6, 'paint', L, s * 0.119, y, 0, { open: 0.34, top: 0.86, ry: PI / 2 });
      for (let i = 0; i < 9; i++) k.box(0.0115, 0.032, 0.002, 'window', '#6b3f28', -0.0905 + i * 0.0226, y + 0.004, s * 0.063);
      for (let i = 0; i < 10; i++) k.cyl(0.0026, 0.003, 0.034, 8, 'paint', '#fffdf5', -0.1225 + i * 0.0272, y, s * 0.0885);
    }
    k.box(0.258, 0.006, 0.182, 'paint', L, 0, y + 0.06, 0);
    k.box(0.246, 0.009, 0.17, 'paint', W, 0, y + 0.066, 0);
    for (let i = 0; i < 24; i++) for (const s of [1, -1]) k.box(0.0055, 0.006, 0.004, 'paint', L, -0.119 + i * 0.01035, y + 0.075, s * 0.0835);
    k.box(0.236, 0.002, 0.16, 'paint', '#cfc6b2', 0, y + 0.0745, 0);
    // big front porch with a round gable
    k.box(0.06, 0.062, 0.02, 'paint', W, 0, y, 0.088);
    k.cyl(0.03, 0.03, 0.022, 28, 'paint', L, 0, y + 0.051, 0.088, { rx: PI / 2 });
    k.cyl(0.0205, 0.0205, 0.024, 28, 'window', '#4a83a3', 0, y + 0.05, 0.088, { rx: PI / 2 });
    k.box(0.022, 0.036, 0.0225, 'paint', '#6b3f28', 0, y, 0.0885);
    churchDome(k, 0, y + 0.075, 0, 0.05, T, W, { n: 12, trim: L, rib: '#5fc4b8', dh: 0.046, cross: 1.3, tall: 1.05 });
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      k.box(0.044, 0.028, 0.044, 'paint', W, sx * 0.1, y + 0.07, sz * 0.062);
      k.box(0.048, 0.004, 0.048, 'paint', L, sx * 0.1, y + 0.097, sz * 0.062);
      churchDome(k, sx * 0.1, y + 0.1, sz * 0.062, 0.0195, T, W, { trim: L, rib: '#5fc4b8', dh: 0.032, cross: 0.85, tall: 1.1 });
    }
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.tree(s * 0.205, -0.17 + i * 0.043, 0.9, i % 2 ? 'cypress' : 'palm');
    k.hedge(-0.18, 0.185, -0.045, 0.185).hedge(0.045, 0.185, 0.18, 0.185);
    for (let i = 0; i < 9; i++) k.tree(-0.17 + i * 0.043, -0.18, 1);
  },

  // Merkato: packed stalls and tarps, shop blocks, the Anwar Mosque.
  merkato(k) {
    k.plot(0.68, 0.54, 'paving', '#cfc3ae');
    const inMosque = (x, z) => x > 0.04 && z < -0.005, inShops = (x, z) => x < -0.13 && z < -0.12;
    stalls(k, -0.305, -0.232, 14, 10, 0.047, 0.0505, (x, z) => inMosque(x, z) || inShops(x, z) || abs(z - 0.021) < 0.02 || abs(x + 0.04) < 0.018);
    k.patch(0.66, 0.024, 'road', '#77726b', 0, 0.022).patch(0.024, 0.52, 'road', '#77726b', -0.04, 0);
    k.block(-0.27, -0.2, 0.09, 0.08, 0.1, { floors: 6, wall: '#e2b45c', glass: '#3b5a6b' });
    k.block(-0.175, -0.205, 0.075, 0.07, 0.075, { floors: 5, wall: '#c96f4a', glass: '#33424f' });
    k.tower(-0.27, -0.12 + 0.0, 0.07, 0.045, 0.085, { tint: '#49a08f', band: 0.028 });
    // mosque
    const M = '#f1eee2', T = '#2c9a6b', y = G;
    k.at(0.185, 0, -0.135, 0, () => {
      k.patch(0.265, 0.235, 'paving', '#e6dfd0', 0, 0);
      k.box(0.17, 0.05, 0.105, 'paint', M, 0, y, -0.02);
      for (const s of [1, -1]) k.arcade(0.2, 0.05, 0.007, 8, 'paint', '#fbf9f0', 0, y, -0.02 + s * 0.066, { open: 0.37, top: 0.9 });
      for (const s of [1, -1]) k.arcade(0.132, 0.05, 0.007, 5, 'paint', '#fbf9f0', s * 0.0965, y, -0.02, { open: 0.37, top: 0.9, ry: PI / 2 });
      k.box(0.206, 0.005, 0.145, 'paint', T, 0, y + 0.05, -0.02);
      for (let i = 0; i < 20; i++) for (const s of [1, -1]) k.cone(0.0045, 0.009, 4, 'paint', T, -0.0975 + i * 0.01026, y + 0.055, -0.02 + s * 0.069);
      k.cyl(0.036, 0.038, 0.014, 24, 'paint', M, 0, y + 0.055, -0.02);
      k.dome(0.036, 'metal', T, 0, y + 0.069, -0.02, { sy: 1.08 });
      k.cyl(0.0008, 0.0018, 0.018, 6, 'metal', '#d8a531', 0, y + 0.106, -0.02); k.ball(0.0032, 'metal', '#d8a531', 0, y + 0.113, -0.02);
      for (const x of [-0.07, 0.07]) { k.cyl(0.013, 0.014, 0.008, 16, 'paint', M, x, y + 0.055, -0.02); k.dome(0.013, 'metal', T, x, y + 0.063, -0.02, { sy: 1.1 }); }
      for (const [x, h] of [[-0.108, 0.17], [0.108, 0.14]]) {
        k.box(0.021, h * 0.45, 0.021, 'paint', M, x, y, 0.062);
        k.cyl(0.0085, 0.0095, h * 0.5, 16, 'paint', M, x, y + h * 0.45, 0.062);
        for (const f of [0.45, 0.78]) { k.cyl(0.0145, 0.011, 0.006, 16, 'paint', '#fbf9f0', x, y + h * f, 0.062); k.cyl(0.0148, 0.0148, 0.0025, 16, 'paint', T, x, y + h * f + 0.006, 0.062); }
        k.cyl(0.0078, 0.0078, 0.016, 12, 'paint', M, x, y + h * 0.95, 0.062); k.dome(0.0088, 'metal', T, x, y + h * 0.95 + 0.016, 0.062, { sy: 1.3 }); k.cyl(0.0006, 0.0012, 0.012, 5, 'metal', '#d8a531', x, y + h * 0.95 + 0.027, 0.062);
      }
      for (let i = 0; i < 5; i++) k.tree(-0.1 + i * 0.05, 0.102, 0.7, 'palm');
    });
    [[-0.2, '#2f62a8'], [0.05, '#e9e7e2'], [0.2, '#c23c30']].forEach(([x, c], i) => k.bus(x, 0.022, c, i % 2 ? PI : 0));
  },

  // Unity Park: Menelik's palace halls and verandas in a garden.
  palace(k) {
    k.plot(0.5, 0.42, 'grass', LAWN);
    k.patch(0.03, 0.4, 'paving', PAVE, 0, 0).patch(0.48, 0.026, 'paving', PAVE, 0, 0.075);
    // long banquet hall with three gables
    k.at(-0.115, 0, -0.06, 0, () => {
      k.box(0.19, 0.045, 0.1, 'paint', CREAM, 0, G, 0);
      k.arcade(0.2, 0.043, 0.006, 10, 'paint', '#fbf4e4', 0, G, 0.062, { open: 0.33 });
      for (let i = 0; i < 3; i++) k.gable(0.118, 0.028, 0.066, 'tin', '#b34a35', -0.0633 + i * 0.0633, G + 0.045, 0.002, { ry: PI / 2, wall: CREAM });
      for (let i = 0; i < 3; i++) k.cyl(0.008, 0.008, 0.002, 16, 'window', '#35556b', -0.0633 + i * 0.0633, G + 0.054, 0.0605, { rx: PI / 2 });
    });
    // two-floor pavilion with green and red wooden verandas
    k.at(0.13, 0, -0.085, 0, () => {
      k.box(0.09, 0.07, 0.07, 'paint', '#f5ecd6', 0, G, 0);
      for (const yy of [0, 0.034]) {
        k.box(0.122, 0.003, 0.102, 'paint', '#7d4a2b', 0, G + yy, 0);
        for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.box(0.0026, 0.034, 0.0026, 'paint', '#2d7a55', -0.0585 + i * 0.01463, G + yy, s * 0.0485);
        for (let i = 1; i < 7; i++) for (const s of [1, -1]) k.box(0.0026, 0.034, 0.0026, 'paint', '#2d7a55', s * 0.0585, G + yy, -0.0485 + i * 0.0139);
        for (const s of [1, -1]) { k.box(0.118, 0.0022, 0.0018, 'paint', '#b8322a', 0, G + yy + 0.012, s * 0.0488); k.box(0.0018, 0.0022, 0.098, 'paint', '#b8322a', s * 0.0588, G + yy + 0.012, 0); }
        for (let i = 0; i < 5; i++) for (const s of [1, -1]) k.box(0.008, 0.02, 0.002, 'window', '#39444b', -0.034 + i * 0.017, G + yy + 0.007, s * 0.0355);
      }
      k.hip(0.124, 0.024, 0.104, 'tin', '#b34a35', 0, G + 0.069, 0);
      k.box(0.03, 0.024, 0.03, 'paint', '#f5ecd6', 0, G + 0.08, 0); k.hip(0.034, 0.018, 0.034, 'tin', '#b34a35', 0, G + 0.104, 0); k.cone(0.0015, 0.018, 6, 'metal', '#d8a531', 0, G + 0.12, 0);
    });
    // garden: pond, flower beds, fountain
    k.cyl(0.04, 0.041, 0.004, 32, 'stone', '#d6cbb8', 0.13, G, 0.145); k.cyl(0.036, 0.036, 0.0046, 32, 'water', '#4d9ab0', 0.13, G, 0.145, { uv: undefined }); k.cyl(0.004, 0.007, 0.02, 10, 'stone', '#e6ddcc', 0.13, G, 0.145); k.cyl(0.012, 0.004, 0.005, 14, 'stone', '#e6ddcc', 0.13, G + 0.018, 0.145);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) k.ball(0.0042, 'leaf', ['#d8432e', '#efb827', '#b9509c'][i], -0.19 + j * 0.017, G + 0.003, 0.115 + i * 0.026);
    k.hedge(-0.21, 0.1, -0.04, 0.1).hedge(-0.21, 0.185, -0.04, 0.185);
    k.grove(30, 0.48, 0.4, (x, z) => (z < -0.13 || abs(x) > 0.215) && !(x > 0.05 && x < 0.21 && z > -0.15 && z < 0) && abs(x) > 0.025, { s: 1.1, kind: ['round', 'round', 'tall'] });
  },

  // Africa Hall (UN ECA): long office slab, round hall, a line of flags.
  africahall(k) {
    k.plot(0.48, 0.34, 'grass', LAWN);
    k.patch(0.46, 0.09, 'paving', PAVE, 0, 0.11);
    k.block(-0.06, -0.075, 0.27, 0.07, 0.095, { floors: 6, bay: 0.0165, wall: '#ece4d4', glass: '#32485a', units: 4 });
    k.box(0.012, 0.108, 0.076, 'stone', '#b0704c', 0.081, G, -0.075);
    // hall: a drum with brown mosaic bands and a thin wide roof
    k.box(0.1, 0.03, 0.11, 'paint', '#e6dcc8', 0.15, G, -0.03);
    k.cyl(0.06, 0.056, 0.04, 40, 'stone', '#b98a5e', 0.15, G + 0.014, -0.02);
    for (let i = 0; i < 32; i++) { const a = (i / 32) * PI * 2; k.box(0.0035, 0.044, 0.006, 'paint', i % 2 ? '#f3ead7' : '#7d5435', 0.15 + cos(a) * 0.0595, G + 0.012, -0.02 + sin(a) * 0.0595, { ry: -a }); }
    k.cyl(0.073, 0.068, 0.005, 48, 'paint', '#f6f0e3', 0.15, G + 0.055, -0.02); k.dome(0.05, 'metal', '#c7ccce', 0.15, G + 0.059, -0.02, { sy: 0.24 });
    k.arcade(0.25, 0.024, 0.005, 14, 'paint', '#f6f0e3', -0.06, G, -0.02, { open: 0.4, top: 0.94 }); k.box(0.256, 0.003, 0.034, 'paint', '#f6f0e3', -0.06, G + 0.024, -0.034);
    const F = ['#1f8a4a', '#c8352b', '#2a62ad', '#f2c81e', '#222', '#f08a24', '#f4f4f0'];
    for (let i = 0; i < 20; i++) k.flag(-0.215 + i * 0.0215, 0.07, [F[i % 7], F[(i * 3 + 2) % 7], F[(i * 5 + 4) % 7]], 0.055);
    k.cyl(0.032, 0.033, 0.005, 32, 'stone', '#d6cbb8', -0.06, G, 0.115); k.cyl(0.028, 0.028, 0.0056, 32, 'water', '#4d9ab0', -0.06, G, 0.115, { uv: undefined });
    k.hedge(-0.22, 0.15, 0.22, 0.15);
    k.grove(20, 0.46, 0.32, (x, z) => z < -0.125 || (z > -0.12 && z < 0.05 && x < -0.205), { s: 1 });
  },

  // Kazanchis: a cluster of glass towers and hotels.
  skyline(k) {
    k.plot(0.5, 0.42, 'paving', PAVE);
    k.patch(0.485, 0.036, 'road', ASPH, 0, 0.035).patch(0.034, 0.405, 'road', ASPH, 0.035, 0);
    for (let i = 0; i < 11; i++) k.patch(0.018, 0.002, 'paint', '#efece2', -0.22 + i * 0.044, 0.035, { lift: 0.0012 });
    k.box(0.125, 0.018, 0.1, 'stone', '#d6cdbd', -0.155, G, -0.105);
    k.tower(-0.17, -0.11, 0.066, 0.056, 0.3, { tint: '#7db4dc', top: 'slope', band: 0.075 });
    k.cyl(0.032, 0.032, 0.225, 32, 'glass', '#63b0c4', -0.062, G, -0.13);
    for (let i = 1; i < 12; i++) k.cyl(0.0335, 0.0335, 0.0022, 32, 'metal', '#dfe5e8', -0.062, G + i * 0.0188, -0.13);
    k.dome(0.032, 'glass', '#7cc3d4', -0.062, G + 0.225, -0.13, { sy: 0.7 }); k.cyl(0.0008, 0.002, 0.04, 5, 'metal', '#e4e6e8', -0.062, G + 0.245, -0.13);
    k.tower(0.11, -0.12, 0.062, 0.062, 0.36, { tint: '#6a9cc8', top: 'mast', band: 0.09, fin: '#dfe6ea' });
    k.tower(0.195, -0.105, 0.052, 0.07, 0.215, { tint: '#c39a4a', fin: '#efe2bd', band: 0.043 });
    k.block(-0.17, 0.125, 0.095, 0.07, 0.17, { floors: 13, bay: 0.0135, wall: '#f1eadb', glass: '#2f4254' });
    k.box(0.11, 0.017, 0.084, 'paint', '#d9cdb4', -0.17, G, 0.125);
    k.block(-0.055, 0.13, 0.08, 0.075, 0.115, { floors: 9, bay: 0.016, wall: '#c98d63', glass: '#33424f' });
    k.tower(0.115, 0.125, 0.07, 0.06, 0.25, { tint: '#4aa79a', band: 0.05, fin: '#e6efee' });
    k.block(0.2, 0.13, 0.06, 0.08, 0.14, { floors: 11, bay: 0.015, wall: '#dcd8d0', glass: '#3a6078' });
    CARS.forEach((c, i) => k.car(-0.2 + i * 0.077, 0.035 + (i % 2 ? 0.009 : -0.009), c, i % 2 ? PI : 0));
    for (let i = 0; i < 11; i++) for (const z of [0.063, 0.006]) if (abs(-0.22 + i * 0.043 - 0.035) > 0.025) k.tree(-0.22 + i * 0.043, z, 0.72);
  },

  // Old railway station: ochre walls, blue fan window, red tin roofs, the Lion of Judah.
  lagare(k) {
    k.plot(0.46, 0.34, 'paving', PAVE);
    const O = '#e3b75f', L = '#f7ead0', R = '#a83a30', z = -0.05;
    for (const s of [1, -1]) {
      k.box(0.115, 0.05, 0.055, 'paint', O, s * 0.1, G, z);
      k.arcade(0.115, 0.024, 0.005, 6, 'paint', L, s * 0.1, G, z + 0.031, { open: 0.3 });
      for (let i = 0; i < 6; i++) k.box(0.0085, 0.0145, 0.002, 'paint', '#5b86a5', s * 0.1 - 0.048 + i * 0.0192, G + 0.029, z + 0.028);
      k.box(0.119, 0.0026, 0.059, 'paint', L, s * 0.1, G + 0.0245, z).hip(0.115, 0.022, 0.055, 'tin', R, s * 0.1, G + 0.05, z);
      k.box(0.03, 0.062, 0.064, 'paint', O, s * 0.166, G, z).hip(0.03, 0.02, 0.064, 'tin', R, s * 0.166, G + 0.062, z, { ridge: 0 });
    }
    k.box(0.082, 0.072, 0.074, 'paint', O, 0, G, z).gable(0.074, 0.03, 0.082, 'tin', R, 0, G + 0.072, z, { ry: PI / 2, wall: O });
    k.box(0.086, 0.003, 0.078, 'paint', L, 0, G + 0.036, z);
    k.cyl(0.024, 0.024, 0.003, 32, 'paint', L, 0, G + 0.05, z + 0.0365, { rx: PI / 2 }); k.cyl(0.0205, 0.0205, 0.004, 32, 'window', '#2f8fc4', 0, G + 0.05, z + 0.0365, { rx: PI / 2 });
    for (let i = 0; i < 5; i++) k.box(0.0014, 0.021, 0.001, 'paint', L, sin(-1 + i * 0.5) * 0.0105, G + 0.0415 + cos(-1 + i * 0.5) * 0.0105, z + 0.039, { rz: 1 - i * 0.5 });
    for (const x of [-0.024, 0, 0.024]) k.box(0.013, 0.025, 0.003, 'paint', '#6b4426', x, G, z + 0.037);
    // platform, tracks, old engine
    k.box(0.4, 0.006, 0.03, 'stone', '#c7bcab', 0, G, -0.1);
    for (const tz of [-0.13, -0.152]) {
      k.patch(0.44, 0.016, 'road', '#8f8576', 0, tz);
      for (let i = 0; i < 44; i++) k.patch(0.003, 0.0125, 'paint', '#5b4632', -0.215 + i * 0.01, tz, { lift: 0.001 });
      for (const s of [1, -1]) k.box(0.44, 0.0018, 0.0012, 'metal', '#9aa0a5', 0, G + 0.0034, tz + s * 0.0042);
    }
    k.at(-0.09, G + 0.005, -0.13, 0, () => {
      k.cyl(0.0075, 0.0075, 0.042, 18, 'metal', '#2f3a36', 0.012, -0.009, 0, { rz: PI / 2 }); k.box(0.02, 0.021, 0.0155, 'paint', '#2f6a4c', -0.018, 0.003, 0); k.box(0.023, 0.002, 0.018, 'paint', '#b8322a', -0.018, 0.024, 0);
      k.cyl(0.003, 0.002, 0.01, 10, 'metal', '#2f3a36', 0.028, 0.018, 0); k.dome(0.0035, 'metal', '#d8a531', 0.011, 0.019, 0); k.box(0.062, 0.004, 0.0135, 'paint', '#b8322a', 0, 0.002, 0);
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) k.cyl(0.0042, 0.0042, 0.0016, 14, 'metal', '#3a3f42', -0.02 + i * 0.0135, 0.0032, s * 0.0075, { rx: PI / 2 });
    });
    for (let c = 0; c < 3; c++) { k.box(0.05, 0.02, 0.0155, 'paint', c % 2 ? '#d9b45a' : '#3f7f64', -0.032 + c * 0.055, G + 0.008, -0.13); k.box(0.052, 0.002, 0.017, 'tin', '#9aa0a5', -0.032 + c * 0.055, G + 0.028, -0.13); }
    // Lion of Judah
    k.cyl(0.036, 0.037, 0.004, 32, 'stone', '#cfc4b1', 0, G, 0.085); k.cyl(0.032, 0.032, 0.005, 32, 'grass', LAWN, 0, G, 0.085, { uv: undefined });
    k.taper(0.026, 0.026, 0.021, 0.021, 0.034, 'stone', '#4a4745', 0, G + 0.005, 0.085); k.box(0.024, 0.003, 0.024, 'stone', '#6a6663', 0, G + 0.039, 0.085);
    const Au = '#d9a42c', yy = G + 0.042;
    k.ball(0.0065, 'metal', Au, 0, yy + 0.0095, 0.085, { sx: 1.6, sy: 0.8, sz: 0.75 }).ball(0.0056, 'metal', Au, 0.0095, yy + 0.014, 0.085).ball(0.003, 'metal', Au, 0.0145, yy + 0.0135, 0.085);
    for (const [a, b] of [[0.0075, 0.003], [0.0075, -0.003], [-0.0075, 0.003], [-0.0075, -0.003]]) k.cyl(0.0014, 0.0014, 0.008, 6, 'metal', Au, a, yy, 0.085 + b);
    k.flag(-0.075, 0.09, ETH, 0.08).flag(0.075, 0.09, ETH, 0.08);
    k.car(-0.13, 0.06, '#2f62a8', 0.4).car(0.13, 0.07, '#e9e7e2', -0.5).car(-0.12, 0.12, '#3f86c4', 0);
    for (let i = 0; i < 8; i++) if (abs(i - 3.5) > 1) k.tree(-0.2 + i * 0.057, 0.15, 1, i % 2 ? 'round' : 'palm');
  },

  // Tiglachin: 50 m stone needle with a red star, bronze soldiers in front.
  tiglachin(k) {
    k.plot(0.32, 0.3, 'grass', LAWN);
    for (let i = 0; i < 4; i++) k.cyl(0.112 - i * 0.009, 0.114 - i * 0.009, 0.0045, 48, 'stone', i % 2 ? '#d9cfbd' : '#c7bba6', 0, G + i * 0.0045, 0);
    const y = G + 0.018;
    k.patch(0.05, 0.1, 'paving', PAVE, 0, 0.1);
    k.box(0.05, 0.014, 0.05, 'stone', '#e8e2d6', 0, y, -0.012);
    k.taper(0.034, 0.03, 0.017, 0.015, 0.33, 'stone', '#d3b88d', 0, y + 0.014, -0.012);
    for (const s of [1, -1]) k.taper(0.007, 0.034, 0.004, 0.0185, 0.318, 'stone', '#e6d2ad', s * 0.0075, y + 0.014, -0.012);
    k.box(0.018, 0.01, 0.016, 'stone', '#b99f78', 0, y + 0.342, -0.012);
    k.cyl(0.0014, 0.0022, 0.012, 6, 'metal', '#a9843a', 0, y + 0.352, -0.012);
    const st = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 + PI / 2, r = i % 2 ? 0.0055 : 0.0135; (i ? st.lineTo : st.moveTo).call(st, cos(a) * r, sin(a) * r); }
    k.add(new THREE.ExtrudeGeometry(st, { depth: 0.003, bevelEnabled: false }).translate(0, 0, -0.0015), 'paint', '#cf241f', { y: y + 0.375, z: -0.012 });
    // bronze group with a flag
    k.box(0.05, 0.022, 0.026, 'stone', '#efeae0', 0, y, 0.045);
    for (const [x, h, z] of [[-0.012, 0.03, 0.046], [0, 0.036, 0.042], [0.012, 0.031, 0.047], [0.005, 0.025, 0.053]]) { k.cyl(0.003, 0.0048, h * 0.72, 8, 'metal', '#5c4630', x, y + 0.022, z); k.ball(0.0033, 'metal', '#5c4630', x, y + 0.022 + h * 0.8, z); }
    k.cyl(0.001, 0.001, 0.066, 5, 'metal', '#5c4630', -0.004, y + 0.022, 0.038); k.box(0.021, 0.024, 0.003, 'metal', '#5c4630', -0.015, y + 0.06, 0.038, { rz: 0.12 });
    // two relief walls
    for (const s of [1, -1]) k.at(s * 0.088, 0, 0.012, -s * 1.15, () => { k.box(0.058, 0.032, 0.006, 'stone', '#cfae8f', 0, y - 0.009, 0); for (let i = 0; i < 9; i++) k.cyl(0.002, 0.003, 0.016, 6, 'metal', '#5c4630', -0.024 + i * 0.006, y - 0.005, 0.0045); });
    k.grove(28, 0.3, 0.28, (x, z) => hypot(x, z) > 0.126 && !(z > 0 && abs(x) < 0.03), { s: 1.05, kind: ['round', 'cypress', 'tall'] });
  },

  airport(k) {
    k.plot(1.0, 0.52, 'grass', '#90a85c', { round: 0.04 });
    k.patch(0.96, 0.052, 'road', ASPH, 0, -0.185).patch(0.9, 0.026, 'road', '#6a6b6e', 0, -0.095);
    for (let i = 0; i < 24; i++) k.patch(0.02, 0.0024, 'paint', '#f3f1ea', -0.43 + i * 0.0375, -0.185, { lift: 0.0012 });
    for (const s of [1, -1]) { for (let i = 0; i < 6; i++) k.patch(0.026, 0.0034, 'paint', '#f3f1ea', s * 0.458, -0.204 + i * 0.0076, { lift: 0.0012 }); k.patch(0.026, 0.1, 'road', '#6a6b6e', s * 0.36, -0.14, { ry: s * 0.35 }); }
    for (let i = 0; i < 30; i++) k.patch(0.014, 0.0012, 'paint', '#e8c23a', -0.43 + i * 0.0297, -0.095, { lift: 0.0012 });
    k.patch(0.72, 0.14, 'paving', '#c3c1bc', 0, -0.012);
    // terminal: glass box under one long wavy roof
    k.box(0.4, 0.034, 0.066, 'glass', '#5a90b0', 0, G, 0.1);
    for (let i = 0; i <= 26; i++) for (const s of [1, -1]) k.box(0.003, 0.036, 0.005, 'paint', '#f2f0ea', -0.2 + i * 0.01538, G, 0.1 + s * 0.0345);
    const roof = new THREE.Shape(); roof.moveTo(-0.06, 0); roof.quadraticCurveTo(-0.028, 0.034, 0.0, 0.021); roof.quadraticCurveTo(0.028, 0.01, 0.062, 0.017); roof.lineTo(0.062, 0.021); roof.quadraticCurveTo(0.028, 0.014, 0.001, 0.025); roof.quadraticCurveTo(-0.03, 0.039, -0.063, 0.002);
    k.add(new THREE.ExtrudeGeometry(roof, { depth: 0.43, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -0.215).rotateY(PI / 2), 'metal', '#e9ebec', { y: G + 0.034, z: 0.1 });
    // piers with gates
    for (const x of [-0.15, 0.0, 0.15]) { k.box(0.02, 0.018, 0.085, 'glass', '#6a9bb5', x, G + 0.006, 0.026); k.box(0.024, 0.003, 0.09, 'metal', '#e9ebec', x, G + 0.024, 0.026); }
    [[-0.2, 0.012, 0.35], [-0.098, 0.012, -0.35], [-0.052, 0.012, 0.35], [0.052, 0.012, -0.35], [0.098, 0.012, 0.35], [0.202, 0.012, -0.35]].forEach(([x, z, a]) => plane(k, x, z, 0.82, PI / 2 + a));
    plane(k, 0.29, -0.095, 1, PI); plane(k, -0.27, -0.185, 1.15, 0);
    // tower
    k.cyl(0.0085, 0.012, 0.1, 16, 'paint', '#ece7da', 0.265, G, 0.09); k.cyl(0.021, 0.014, 0.011, 16, 'paint', '#d8d2c4', 0.265, G + 0.1, 0.09); k.cyl(0.0235, 0.019, 0.015, 16, 'glass', '#3f7391', 0.265, G + 0.111, 0.09); k.cyl(0.024, 0.024, 0.003, 16, 'metal', '#e9ebec', 0.265, G + 0.126, 0.09); k.cyl(0.0008, 0.0016, 0.03, 5, 'metal', '#c23c30', 0.265, G + 0.129, 0.09);
    // hangar, cargo, parking
    k.box(0.1, 0.034, 0.08, 'paint', '#dfe3e4', 0.39, G, 0.08); k.cyl(0.05, 0.05, 0.082, 24, 'tin', '#c2c9cc', 0.39, G - 0.007, 0.08, { rx: PI / 2, sz: 0.5 }); k.box(0.082, 0.028, 0.004, 'paint', ETH[0], 0.39, G, 0.0405); k.box(0.082, 0.004, 0.005, 'paint', ETH[1], 0.39, G + 0.012, 0.0405);
    k.block(-0.32, 0.1, 0.09, 0.06, 0.05, { floors: 4, wall: '#e9e2d2' });
    k.patch(0.5, 0.075, 'road', ASPH, 0, 0.2);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 20; i++) if (k.rand() < 0.72) k.car(-0.225 + i * 0.0235, 0.177 + r * 0.023, CARS[(k.rand() * 6) | 0], PI / 2);
    k.grove(26, 0.96, 0.48, (x, z) => z > 0.15 && abs(x) > 0.27, { s: 1 });
  },

  industry(k) {
    k.plot(0.52, 0.42, 'paving', '#c9c4b8');
    for (let i = 0; i < 3; i++) {
      const x = -0.15 + i * 0.145, col = ['#dfe3e4', '#5a86ab', '#e4d9c0'][i];
      k.box(0.125, 0.042, 0.16, 'tin', col, x, G, -0.095);
      for (let j = 0; j < 5; j++) { // saw-tooth roof with glass on one side
        const s = new THREE.Shape([V(-0.016, 0), V(0.016, 0), V(0.016, 0.017)]);
        k.add(new THREE.ExtrudeGeometry(s, { depth: 0.125, bevelEnabled: false }).translate(0, 0, -0.0625).rotateY(-PI / 2), 'tin', '#b3babd', { x, y: G + 0.042, z: -0.159 + j * 0.032 });
        k.box(0.115, 0.0125, 0.001, 'glass', '#86b4c9', x, G + 0.044, -0.159 + j * 0.032 + 0.0163);
      }
      for (let j = 0; j < 3; j++) k.box(0.024, 0.026, 0.003, 'tin', '#c0522f', x - 0.04 + j * 0.04, G, -0.0145);
    }
    for (const [x, h] of [[0.225, 0.2], [0.225, 0.165]]) { const z = h > 0.18 ? -0.14 : -0.09; k.cyl(0.0085, 0.013, h, 20, 'stone', '#c4826a', x, G, z); for (const f of [0.82, 0.92]) k.cyl(0.0095, 0.0095, h * 0.05, 20, 'paint', '#f0ece2', x, G + h * f, z); }
    for (let i = 0; i < 3; i++) { k.cyl(0.021, 0.021, 0.048, 28, 'metal', '#d5d9da', -0.2 + i * 0.048, G, 0.06); k.cone(0.0215, 0.009, 28, 'metal', '#c3c8ca', -0.2 + i * 0.048, G + 0.048, 0.06); k.cyl(0.0216, 0.0216, 0.003, 28, 'paint', '#c0522f', -0.2 + i * 0.048, G + 0.03, 0.06); }
    const box = ['#c0392b', '#2f6db0', '#d99a27', '#3a8a5a', '#e6e2d8', '#7b4a35'];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) for (let l = 0; l < 1 + k.rand() * 3; l++) k.box(0.036, 0.0148, 0.0145, 'tin', box[(k.rand() * 6) | 0], -0.02 + i * 0.039, G + l * 0.0149, 0.05 + j * 0.0175);
    k.patch(0.5, 0.04, 'road', ASPH, 0, 0.135);
    for (let i = 0; i < 4; i++) k.at(-0.17 + i * 0.115, G + 0.002, 0.135 + (i % 2 ? 0.01 : -0.01), i % 2 ? PI : 0, () => { k.box(0.038, 0.017, 0.0125, 'tin', box[i], -0.005, 0.0045, 0); k.box(0.0115, 0.013, 0.0122, 'paint', '#e9e7e2', 0.022, 0.002, 0); k.box(0.001, 0.0055, 0.0105, 'window', '#222b33', 0.0278, 0.008, 0); });
    k.hedge(-0.24, 0.185, 0.24, 0.185); k.grove(8, 0.5, 0.05, () => true, { s: 0.9 });
  },

  condos(k) {
    k.plot(0.52, 0.44, 'grass', LAWN);
    k.patch(0.5, 0.026, 'road', ASPH, 0, 0.005).patch(0.026, 0.42, 'road', ASPH, 0, 0);
    const pal = ['#d9875a', '#e6c36a', '#7fa88f', '#d8a08c', '#8fa9bd', '#c96f4a'];
    let n = 0;
    for (const x of [-0.19, -0.075, 0.075, 0.19]) for (const z of [-0.155, -0.065, 0.075, 0.165]) {
      const h = 0.085 + ((n * 7) % 3) * 0.017, c = pal[n++ % 6];
      k.block(x, z, 0.085, 0.042, h, { floors: Math.round(h / 0.017), bay: 0.017, wall: '#efe5cf', glass: '#3f4d58', units: 3, roof: '#a8a195' });
      k.box(0.016, h + 0.008, 0.047, 'paint', c, x, G, z);
      for (let f = 1; f < Math.round(h / 0.017); f++) for (const s of [-0.027, 0.027]) k.box(0.02, 0.0065, 0.008, 'paint', c, x + s, G + f * 0.017, z + 0.0235);
    }
    k.grove(34, 0.5, 0.42, (x, z) => abs(x) > 0.018 && abs(z - 0.005) > 0.018 && [-0.155, -0.065, 0.075, 0.165].every((q) => abs(z - q) > 0.032 || [-0.19, -0.075, 0.075, 0.19].every((p) => abs(x - p) > 0.052)), { s: 0.75, gap: 0.022 });
    CARS.forEach((c, i) => k.car(-0.2 + i * 0.08, 0.005 + (i % 2 ? 0.006 : -0.006), c));
  },

  // Entoto Maryam: eight-sided church, blue posts, flag-coloured rail, in the forest on the hill.
  entoto(k) {
    k.plot(0.52, 0.44, 'grass', '#7d8f4b');
    const hill = (x, z) => G + 0.05 * max(0, 1 - ((x / 0.25) ** 2 + (z / 0.21) ** 2)) ** 0.7;
    const g = new THREE.PlaneGeometry(0.5, 0.42, 40, 34).rotateX(-PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, hill(x, z) - 0.0008 + (hill(x, z) > G + 0.002 ? sin(x * 90) * cos(z * 80) * 0.0012 : 0)); }
    g.computeVertexNormals(); k.add(g, 'grass', '#7f9449');
    const y = G + 0.044, S = '#8b7d6b', B = '#2b8fc0', R = 0.1;
    k.poly(R * 1.1, 8, 0.03, 'stone', S, 0, y - 0.006, 0); k.poly(R * 1.13, 8, 0.003, 'stone', '#b5a78f', 0, y + 0.024, 0);
    const f = y + 0.027; k.poly(R * 0.72, 8, 0.036, 'stone', '#a08f79', 0, f, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4, ap = R * cos(PI / 8);
      k.at(sin(a) * ap, 0, cos(a) * ap, a, () => {
        for (let j = 0; j < 4; j++) k.box(0.003, 0.036, 0.003, 'paint', B, -0.0375 + j * 0.025, f, 0);
        ETH.forEach((c, j) => k.box(0.074, 0.0026, 0.002, 'paint', c, 0, f + 0.011 - j * 0.0032, 0.001));
        k.box(0.078, 0.004, 0.004, 'paint', '#2f9a8a', 0, f + 0.034, 0);
        for (let j = 0; j < 12; j++) k.box(0.0034, 0.004, 0.0015, 'paint', ['#e8c23a', '#cf3b30', '#2f9a8a'][j % 3], -0.034 + j * 0.0062, f + 0.03, 0.0022);
        k.box(0.012, 0.02, 0.002, 'window', '#a8322a', 0, f + 0.004, -(ap - R * 0.72 * cos(PI / 8)) + 0.001);
      });
    }
    k.poly(R * 1.13, 8, 0.02, 'tin', '#8e9b98', 0, f + 0.037, 0, { top: R * 0.42 }); k.poly(R * 0.4, 8, 0.013, 'paint', '#3aa392', 0, f + 0.056, 0); k.poly(R * 0.5, 8, 0.013, 'tin', '#8e9b98', 0, f + 0.069, 0, { top: 0.008 });
    k.cyl(0.009, 0.006, 0.007, 12, 'metal', '#dfe3e4', 0, f + 0.081, 0); k.cross(0, f + 0.087, 0, 1.05, '#e6e9ea');
    for (let i = 0; i < 7; i++) k.box(0.03, 0.005, 0.008, 'stone', '#b5a78f', 0, y + 0.02 - i * 0.0055, R * 1.07 + i * 0.0075);
    k.at(0.175, 0, 0.105, 0.3, () => { const yy = hill(0.175, 0.105) - 0.004; k.box(0.04, 0.03, 0.04, 'paint', '#4a7a55', 0, yy, 0); k.box(0.044, 0.003, 0.044, 'stone', '#b5a78f', 0, yy + 0.03, 0); k.dome(0.021, 'metal', '#e0ab2c', 0, yy + 0.033, 0); k.cross(0, yy + 0.053, 0, 0.6); });
    k.grove(84, 0.5, 0.42, (x, z) => hypot(x, z) > 0.135 && !(z > 0.02 && z > abs(x) * 0.55) && hypot(x - 0.175, z - 0.105) > 0.045, { kind: ['tall', 'tall', 'tall', 'round'], s: 1.3, gap: 0.021, y: (x, z) => hill(x, z) - 0.002 });
  },

  botanic(k) {
    k.plot(0.52, 0.42, 'grass', '#7f9d4a');
    k.patch(0.022, 0.4, 'paving', PAVE, 0.02, 0).patch(0.5, 0.02, 'paving', PAVE, 0, 0.09);
    // glasshouse
    const Gx = -0.1, Gz = -0.045;
    k.box(0.16, 0.012, 0.075, 'stone', '#cfc4b1', Gx, G, Gz); k.cyl(0.036, 0.036, 0.156, 24, 'glass', '#bfe3df', Gx, G - 0.066, Gz, { rz: PI / 2 });
    for (let i = 0; i < 13; i++) k.add(new THREE.TorusGeometry(0.0365, 0.001, 5, 20, PI), 'paint', '#fdfdf8', { x: Gx - 0.078 + i * 0.013, y: G + 0.012, z: Gz, ry: PI / 2 });
    for (let i = 0; i < 5; i++) { const a = (i + 0.5) * PI / 5; k.box(0.158, 0.0016, 0.0016, 'paint', '#fdfdf8', Gx, G + 0.011 + sin(a) * 0.0365, Gz + cos(a) * 0.0365); }
    k.cyl(0.03, 0.03, 0.03, 24, 'glass', '#cdeae4', Gx, G + 0.03, Gz); k.dome(0.031, 'glass', '#cdeae4', Gx, G + 0.06, Gz); k.ball(0.003, 'metal', '#d8a531', Gx, G + 0.093, Gz);
    // flower beds and pond
    const F = ['#d8432e', '#efb827', '#b9509c', '#f4f1ea', '#e67a2e'];
    for (let r = 0; r < 5; r++) for (let i = 0; i < 12; i++) k.ball(0.0045, 'leaf', F[r], -0.22 + i * 0.0185, G + 0.003, 0.118 + r * 0.0155);
    const s = new THREE.Shape(); s.absellipse(0, 0, 0.066, 0.036, 0, PI * 2, false, 0.3); k.slab(s, 0.0018, 'stone', '#c7bba6', 0.14, G, 0.02); const w = new THREE.Shape(); w.absellipse(0, 0, 0.061, 0.031, 0, PI * 2, false, 0.3); k.slab(w, 0.0026, 'water', '#4a93a6', 0.14, G, 0.02);
    k.grove(72, 0.5, 0.4, (x, z) => abs(x - 0.02) > 0.022 && abs(z - 0.09) > 0.02 && !(x < 0.0 && z > 0.09) && !(abs(x - Gx) < 0.1 && abs(z - Gz) < 0.06) && ((x - 0.14) / 0.08) ** 2 + ((z - 0.02) / 0.05) ** 2 > 1, { kind: ['round', 'round', 'tall', 'cypress'], s: 1.2, gap: 0.024 });
  },

  // AAU main campus: Haile Selassie's old palace.
  aau(k) {
    k.plot(0.46, 0.38, 'grass', LAWN);
    k.patch(0.034, 0.17, 'paving', PAVE, 0, 0.09).patch(0.4, 0.024, 'paving', PAVE, 0, 0.03);
    k.box(0.2, 0.064, 0.082, 'paint', '#f0e1bd', 0, G, -0.06);
    for (const f of [0, 1]) for (let i = 0; i < 11; i++) for (const s of [1, -1]) k.box(0.0085, 0.019, 0.002, 'window', '#3f5563', -0.085 + i * 0.017, G + 0.007 + f * 0.031, -0.06 + s * 0.0415);
    k.box(0.206, 0.003, 0.088, 'paint', '#fff8e8', 0, G + 0.031, -0.06).box(0.208, 0.005, 0.09, 'paint', '#fff8e8', 0, G + 0.062, -0.06).hip(0.2, 0.026, 0.082, 'tile', RED_TILE, 0, G + 0.066, -0.06);
    k.box(0.07, 0.008, 0.034, 'stone', '#d6cbb8', 0, G, -0.006);
    for (let i = 0; i < 6; i++) k.cyl(0.0032, 0.0036, 0.054, 12, 'paint', '#fffaf0', -0.03 + i * 0.012, G + 0.008, 0.006);
    k.box(0.074, 0.005, 0.03, 'paint', '#fff8e8', 0, G + 0.062, -0.005).gable(0.028, 0.017, 0.07, 'tile', RED_TILE, 0, G + 0.067, -0.005, { ry: PI / 2, wall: '#f0e1bd', over: 0.003 });
    k.block(-0.165, 0.11, 0.08, 0.06, 0.06, { floors: 4, wall: '#d9b48a' }); k.block(0.165, 0.11, 0.08, 0.06, 0.075, { floors: 5, wall: '#e6dcc8' });
    // spiral stair monument
    for (let i = 0; i < 13; i++) k.box(0.014, 0.003, 0.0055, 'stone', '#e8e0d0', -0.1 + cos(i * 0.48) * 0.008, G + i * 0.0036, 0.06 + sin(i * 0.48) * 0.008, { ry: -i * 0.48 });
    k.cyl(0.0022, 0.0022, 0.05, 8, 'stone', '#e8e0d0', -0.1, G, 0.06);
    k.flag(0.05, 0.05, ETH, 0.08);
    k.grove(34, 0.44, 0.36, (x, z) => (z < -0.115 || abs(x) > 0.125) && abs(z - 0.03) > 0.02 && !(abs(abs(x) - 0.165) < 0.052 && abs(z - 0.11) < 0.042), { s: 1.1, kind: ['round', 'round', 'tall'] });
  },

  reppie(k) {
    k.plot(0.42, 0.34, 'paving', '#c9c4b8');
    k.box(0.15, 0.1, 0.1, 'tin', '#7f9fb5', -0.06, G, -0.03); k.box(0.156, 0.006, 0.106, 'paint', '#e6e9ea', -0.06, G + 0.1, -0.03);
    for (let i = 0; i < 3; i++) k.box(0.152, 0.004, 0.102, 'paint', ['#e6e9ea', '#2f8f55', '#e6e9ea'][i], -0.06, G + 0.035 + i * 0.02, -0.03);
    k.box(0.09, 0.066, 0.085, 'tin', '#d7dcdd', 0.065, G, -0.03); k.box(0.08, 0.04, 0.07, 'glass', '#5f8aa3', 0.065, G + 0.01, -0.02);
    k.cyl(0.0115, 0.0155, 0.27, 24, 'paint', '#eceae4', 0.15, G, -0.08); for (const f of [0.78, 0.86, 0.94]) k.cyl(0.0128, 0.0128, 0.012, 24, 'paint', '#c23c30', 0.15, G + 0.27 * f, -0.08);
    for (let i = 0; i < 2; i++) { k.cyl(0.02, 0.02, 0.055, 24, 'metal', '#d5d9da', 0.14, G, 0.0 + i * 0.05); k.cone(0.0205, 0.01, 24, 'metal', '#c3c8ca', 0.14, G + 0.055, i * 0.05); }
    k.box(0.012, 0.012, 0.13, 'tin', '#d99a27', -0.12, G + 0.045, 0.07, { rx: 0.42 });
    k.blob(0.045, -0.13, G - 0.004, 0.125, '#7b6b52', 0.5, 2); k.blob(0.032, -0.075, G - 0.004, 0.14, '#8a7a5e', 0.5, 2);
    k.at(0.03, G + 0.002, 0.1, 0.2, () => { k.box(0.03, 0.017, 0.013, 'paint', '#2f8f55', -0.005, 0.003, 0); k.box(0.01, 0.0125, 0.0128, 'paint', '#e9e7e2', 0.0165, 0.002, 0); });
    k.hedge(-0.19, -0.145, 0.19, -0.145);
  },

  museum(k) {
    k.plot(0.42, 0.34, 'grass', LAWN);
    k.patch(0.12, 0.14, 'paving', PAVE, 0, 0.09);
    k.block(0, -0.05, 0.23, 0.095, 0.074, { floors: 4, bay: 0.021, wall: '#e9dfc9', glass: '#394854', units: 3 });
    k.box(0.07, 0.084, 0.012, 'stone', '#b98a5e', 0, G, 0.001);
    k.box(0.058, 0.02, 0.03, 'paint', '#f4ecdb', 0, G, 0.014); k.box(0.066, 0.003, 0.038, 'paint', '#f4ecdb', 0, G + 0.02, 0.016);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) k.box(0.0075, 0.0075, 0.003, 'paint', ['#c8402e', '#e0b02c', '#2f8f72', '#2f62a8'][(i + j * 2) % 4], -0.022 + i * 0.011, G + 0.036 + j * 0.013, 0.007);
    k.cyl(0.02, 0.021, 0.006, 28, 'stone', '#d6cbb8', 0, G, 0.1); k.taper(0.012, 0.012, 0.009, 0.009, 0.026, 'stone', '#8f8678', 0, G + 0.006, 0.1); k.cyl(0.0022, 0.0042, 0.02, 8, 'metal', '#6b4d2c', 0, G + 0.032, 0.1); k.ball(0.0034, 'metal', '#6b4d2c', 0, G + 0.055, 0.1);
    k.hedge(-0.07, 0.03, -0.07, 0.15).hedge(0.07, 0.03, 0.07, 0.15).flag(-0.045, 0.05, ETH, 0.075);
    k.grove(28, 0.4, 0.32, (x, z) => abs(x) > 0.085 && z > 0.015 || z < -0.118 || abs(x) > 0.14, { s: 1.15, kind: ['round', 'round', 'cypress'] });
  },

  hall(k) {
    k.plot(0.42, 0.34, 'paving', PAVE);
    k.box(0.27, 0.036, 0.145, 'tin', '#c0453a', 0, G, -0.055);
    k.cyl(0.0735, 0.0735, 0.28, 40, 'tin', '#eef0f0', 0, G - 0.104, -0.055, { rz: PI / 2, sy: 0.62 * 1 });
    k.box(0.1, 0.034, 0.02, 'glass', '#5a90b0', 0, G, 0.027); k.box(0.11, 0.0035, 0.034, 'metal', '#e9ebec', 0, G + 0.034, 0.032);
    for (let i = 0; i < 7; i++) k.flag(-0.09 + i * 0.03 - 0.003, 0.058, ['#2f62a8', '#f4f1ea', '#c8402e'].slice(i % 2), 0.05);
    k.patch(0.39, 0.075, 'road', ASPH, 0, 0.115);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) if (k.rand() < 0.75) k.car(-0.178 + i * 0.0237, 0.092 + r * 0.023, CARS[(k.rand() * 6) | 0], PI / 2);
    k.hedge(-0.19, -0.15, 0.19, -0.15);
  },

  busstation(k) {
    k.plot(0.46, 0.36, 'paving', '#c9c0ae');
    k.box(0.34, 0.034, 0.045, 'paint', '#e3c07a', 0, G, -0.135).gable(0.34, 0.016, 0.05, 'tin', '#a8492f', 0, G + 0.034, -0.135, { wall: '#e3c07a' }); k.arcade(0.34, 0.03, 0.004, 14, 'paint', '#f7ead0', 0, G, -0.109, { open: 0.36 });
    k.patch(0.43, 0.215, 'road', '#6d6c6b', 0, 0.02);
    const C = ['#e0b02c', '#f0eee6', '#2f62a8', '#c23c30', '#2f8f55', '#e67a2e'];
    for (const z of [-0.05, 0.03, 0.1]) { for (let i = 0; i < 17; i++) k.patch(0.0014, 0.05, 'paint', '#ece8dc', -0.2 + i * 0.025, z, { lift: 0.0012 }); for (let i = 0; i < 16; i++) if (k.rand() < 0.76) k.bus(-0.1875 + i * 0.025, z, C[(k.rand() * 6) | 0], PI / 2 * (k.rand() < 0.5 ? 1 : -1)); }
    k.box(0.4, 0.0025, 0.03, 'tin', '#aeb4b8', 0, G + 0.032, -0.009); for (let i = 0; i < 9; i++) k.cyl(0.0014, 0.0014, 0.032, 6, 'metal', '#8d9296', -0.19 + i * 0.0475, G, -0.009);
    for (let i = 0; i < 9; i++) k.tree(-0.2 + i * 0.05, 0.158, 0.85);
  },

  // Megenagna: the big east-side roundabout.
  junction(k) {
    k.round(0.23, 'paving', PAVE);
    k.arc(0.06, 0.125, 0.0024, 0, PI * 2, 'road', ASPH, 0, G, 0); k.arc(0.0915, 0.093, 0.0028, 0, PI * 2, 'paint', '#ece8dc', 0, G, 0);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.35; k.box(0.115, 0.0023, 0.052, 'road', ASPH, cos(a) * 0.166, G, -sin(a) * 0.166, { ry: a }); for (let j = 0; j < 3; j++) k.box(0.014, 0.0027, 0.002, 'paint', '#ece8dc', cos(a) * (0.145 + j * 0.028), G, -sin(a) * (0.145 + j * 0.028), { ry: a }); }
    k.cyl(0.058, 0.06, 0.006, 48, 'stone', '#d6cbb8', 0, G, 0); k.cyl(0.054, 0.054, 0.0066, 48, 'grass', LAWN, 0, G, 0, { uv: undefined }); k.cyl(0.026, 0.026, 0.0075, 32, 'water', '#4d9ab0', 0, G, 0, { uv: undefined }); k.cyl(0.0025, 0.006, 0.05, 10, 'stone', '#efe8da', 0, G + 0.006, 0); k.cyl(0.014, 0.004, 0.005, 16, 'stone', '#efe8da', 0, G + 0.03, 0);
    for (let i = 0; i < 22; i++) k.tree(cos(i * 0.2856) * 0.046, sin(i * 0.2856) * 0.046, 0.8, 'bush', G + 0.006);
    const at = (i, r = 0.178) => { const a = (i * PI) / 2 + 0.35 + PI / 4; return [cos(a) * r, -sin(a) * r]; };
    k.tower(...at(0), 0.06, 0.05, 0.17, { tint: '#4f93b8', band: 0.034 }); k.block(...at(1), 0.066, 0.052, 0.12, { floors: 8, bay: 0.016, wall: '#e6c79a' }); k.tower(...at(2), 0.052, 0.052, 0.14, { tint: '#b98d43', fin: '#efe2bd', top: 'mast' }); k.block(...at(3), 0.07, 0.05, 0.1, { floors: 7, bay: 0.0175, wall: '#e9e4da', glass: '#3a6078' });
    ['#2f62a8', '#e9e7e2', '#2f62a8', '#b8322a', '#e0b02c', '#e9e7e2', '#2b2d31'].forEach((c, i) => { const a = i * 0.9, r = i % 2 ? 0.077 : 0.108; k.car(cos(a) * r, -sin(a) * r, c, a + PI / 2); });
    for (let i = 0; i < 28; i++) { const a = i * 0.2244, near = [0, 1, 2, 3].some((j) => abs(((a - (j * PI) / 2 - 0.35 + PI * 3) % (PI * 2)) - PI) < 0.16); if (!near) k.tree(cos(a) * 0.134, -sin(a) * 0.134, 0.62); }
  },

  market(k) {
    k.plot(0.42, 0.34, 'paving', '#cfc3ae');
    stalls(k, -0.175, -0.135, 8, 6, 0.05, 0.054, (x, z) => abs(z - 0.0) < 0.012 || (x > 0.09 && z < 0));
    k.block(0.148, -0.085, 0.075, 0.1, 0.07, { floors: 4, wall: '#d98f5a', glass: '#33424f' });
    for (let i = 0; i < 6; i++) k.tree(-0.18 + i * 0.05, 0.158, 0.8);
  },

  legation(k) {
    k.plot(0.42, 0.36, 'grass', LAWN);
    k.patch(0.026, 0.2, 'paving', PAVE, 0, 0.07);
    k.box(0.13, 0.05, 0.075, 'stone', '#cbb691', 0, G, -0.045);
    k.arcade(0.15, 0.026, 0.005, 8, 'paint', '#fbf4e4', 0, G, 0.005, { open: 0.36 }); k.box(0.154, 0.003, 0.022, 'paint', '#7d4a2b', 0, G + 0.026, -0.002);
    for (let i = 0; i < 9; i++) k.box(0.002, 0.021, 0.002, 'paint', '#7d4a2b', -0.074 + i * 0.0185, G + 0.028, 0.006); k.box(0.15, 0.002, 0.0015, 'paint', '#fbf4e4', 0, G + 0.037, 0.006);
    for (let i = 0; i < 6; i++) k.box(0.009, 0.015, 0.002, 'window', '#4a6a5a', -0.05 + i * 0.02, G + 0.03, -0.007);
    k.hip(0.156, 0.034, 0.105, 'tin', '#a9402f', 0, G + 0.05, -0.035); for (const x of [-0.035, 0.035]) k.box(0.008, 0.026, 0.008, 'stone', '#b9a98f', x, G + 0.066, -0.04);
    k.flag(0.05, 0.075, ['#1f3f99', '#f4f4f4', '#d23a33'], 0.08);
    k.grove(64, 0.4, 0.34, (x, z) => !(abs(x) < 0.1 && z > -0.11 && z < 0.055) && !(z > 0 && abs(x) < 0.15), { kind: ['tall', 'round', 'tall', 'round'], s: 1.35, gap: 0.026 });
    k.grove(12, 0.3, 0.1, (x, z) => { return abs(x) > 0.03; }, { kind: 'bush', s: 1.2, gap: 0.03 });
  },

  // Kaliti: light-rail depot.
  depot(k) {
    k.plot(0.48, 0.36, 'paving', '#bdb8ac');
    k.box(0.17, 0.06, 0.24, 'tin', '#d4d9da', 0.13, G, -0.02); k.gable(0.25, 0.026, 0.175, 'tin', '#3f79a8', 0.13, G + 0.06, -0.02, { ry: PI / 2, wall: '#d4d9da' });
    for (let i = 0; i < 5; i++) {
      const z = -0.115 + i * 0.047;
      k.box(0.004, 0.04, 0.032, 'window', '#23282d', 0.0438, G, z); k.patch(0.26, 0.017, 'road', '#8f8576', -0.1, z);
      for (let j = 0; j < 26; j++) k.patch(0.003, 0.0135, 'paint', '#9b9488', -0.225 + j * 0.01, z, { lift: 0.0008 });
      for (const s of [1, -1]) k.box(0.27, 0.0018, 0.0012, 'metal', '#9aa0a5', -0.095, G + 0.003, z + s * 0.0044);
      for (let c = 0; c < 2 + (i % 2); c++) { const x = -0.185 + (i % 3) * 0.018 + c * 0.059; k.box(0.056, 0.0195, 0.0145, 'paint', '#f0f1ec', x, G + 0.006, z); k.box(0.0535, 0.0075, 0.015, 'window', '#27323a', x, G + 0.0145, z); k.box(0.0565, 0.0035, 0.0149, 'paint', i % 2 ? '#2f62a8' : '#2f8f55', x, G + 0.008, z); k.box(0.02, 0.003, 0.009, 'paint', '#c3c8ca', x, G + 0.0255, z); }
    }
    for (let i = 0; i < 4; i++) { k.cyl(0.0012, 0.0018, 0.046, 6, 'metal', '#8d9296', -0.21 + i * 0.075, G, -0.138); k.cyl(0.0012, 0.0018, 0.046, 6, 'metal', '#8d9296', -0.21 + i * 0.075, G, 0.098); k.box(0.0012, 0.0012, 0.236, 'metal', '#8d9296', -0.21 + i * 0.075, G + 0.044, -0.02); }
    k.block(-0.13, 0.14, 0.11, 0.04, 0.035, { floors: 2, wall: '#e6c79a' }); k.hedge(0.0, 0.155, 0.22, 0.155);
  },

  town(k) {
    k.plot(0.44, 0.36, 'grass', '#8c9f55');
    k.patch(0.42, 0.022, 'road', '#a08c6d', 0, 0.045).patch(0.02, 0.34, 'road', '#a08c6d', -0.06, 0);
    const W = ['#e8d2a4', '#c9d3bd', '#dba58a', '#e6e0d0', '#a9c3c9', '#e3b75f'], R = ['#a8623f', '#aeb4b8', '#b5502f', '#8c9499'], got = [];
    for (let t = 0; t < 900 && got.length < 42; t++) {
      const x = (k.rand() - 0.5) * 0.4, z = (k.rand() - 0.5) * 0.32;
      if (abs(z - 0.045) < 0.028 || abs(x + 0.06) < 0.027 || hypot(x - 0.07, z + 0.07) < 0.072 || got.some((q) => hypot(q[0] - x, q[1] - z) < 0.037)) continue;
      got.push([x, z]); oldHouse(k, x, z, 0.026 + k.rand() * 0.01, 0.018 + k.rand() * 0.005, 0.013 + k.rand() * 0.007, W[(k.rand() * 6) | 0], R[(k.rand() * 4) | 0], (k.rand() < 0.5 ? 0 : PI / 2) + (k.rand() - 0.5) * 0.2);
    }
    k.at(0.07, 0, -0.07, 0, () => {
      k.cyl(0.062, 0.062, 0.002, 32, 'paving', PAVE, 0, G, 0, { uv: undefined }); k.poly(0.036, 8, 0.03, 'paint', '#f0dfae', 0, G, 0);
      for (let i = 0; i < 8; i++) k.box(0.009, 0.018, 0.002, 'paint', i % 2 ? '#2b8fc0' : '#a8322a', sin((i * PI) / 4) * 0.034, G + 0.003, cos((i * PI) / 4) * 0.034, { ry: (i * PI) / 4 });
      k.poly(0.046, 8, 0.02, 'tin', '#4f9a80', 0, G + 0.03, 0, { top: 0.014 }); k.poly(0.013, 8, 0.01, 'paint', '#f0dfae', 0, G + 0.05, 0); k.poly(0.018, 8, 0.011, 'tin', '#4f9a80', 0, G + 0.06, 0, { top: 0.002 }); k.cross(0, G + 0.069, 0, 0.85);
    });
    k.grove(30, 0.42, 0.34, (x, z) => abs(z - 0.045) > 0.02 && abs(x + 0.06) > 0.02 && got.every((q) => hypot(q[0] - x, q[1] - z) > 0.023) && hypot(x - 0.07, z + 0.07) > 0.055, { kind: ['round', 'tall', 'round'], s: 0.95, gap: 0.02 });
  },
};

export function buildModel(kind, seed = 1) {
  const k = new Kit(seed);
  BUILD[kind](k);
  return k.build();
}
export const MODEL_KINDS = Object.keys(BUILD);
