import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaces, rng } from './textures.js';

// A small building kit. Shapes are collected per surface and merged at the end,
// so a model with 2,000 parts still draws in about 10 calls.
// Units: a normal plot is about 0.5 wide. y = 0 is the paper.

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
export const G = 0.022; // top of a plot

export class Kit {
  constructor(seed = 1) {
    this.rand = rng(seed);
    this.parts = {};
    this.m = new THREE.Matrix4();
    this.stack = [];
  }
  // move/turn everything built inside fn
  at(x, y, z, ry, fn, s = 1) {
    this.stack.push(this.m.clone());
    this.m.multiply(_m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, ry), _s.set(s, s, s)));
    fn();
    this.m = this.stack.pop();
    return this;
  }
  // o: x,y,z, rx,ry,rz, sx,sy,sz, uv (true = keep own uvs, [u,v] = scale them), jitter
  add(geo, surf, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
    g.applyMatrix4(_m.compose(_p.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), _q, _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1)));
    const P = g.attributes.position, N = g.attributes.normal, n = P.count;
    const uv = new Float32Array(n * 2), size = surfaces()[surf].size;
    if (o.uv) {
      const [su, sv] = o.uv === true ? [1, 1] : o.uv;
      for (let i = 0; i < n; i++) { uv[i * 2] = (g.attributes.uv.getX(i) * su) / size; uv[i * 2 + 1] = (g.attributes.uv.getY(i) * sv) / size; }
    } else {
      for (let i = 0; i < n; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
        const h = Math.hypot(nx, nz);
        if (h < 0.15) { uv[i * 2] = x / size; uv[i * 2 + 1] = z / size; continue; }
        const tx = nz / h, tz = -nx / h; // level direction on the face
        uv[i * 2] = (x * tx + z * tz) / size;
        uv[i * 2 + 1] = (Math.abs(ny) > 0.05 ? y / h : y) / size;
      }
    }
    const col = new Float32Array(n * 3);
    _c.set(color ?? '#fff');
    const j = o.jitter ? 1 + (this.rand() - 0.5) * o.jitter : 1;
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r * j; col[i * 3 + 1] = _c.g * j; col[i * 3 + 2] = _c.b * j; }
    if (o.tint) for (let i = 0; i < n; i++) { const t = o.tint(P.getX(i), P.getY(i), P.getZ(i)); col[i * 3] *= t; col[i * 3 + 1] *= t; col[i * 3 + 2] *= t; }
    const out = new THREE.BufferGeometry();
    g.applyMatrix4(this.m);
    out.setAttribute('position', g.attributes.position);
    out.setAttribute('normal', g.attributes.normal);
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (this.parts[surf] ??= []).push(out);
    return this;
  }

  // ---------- basic shapes; y is always the bottom ----------
  box(w, h, d, surf, color, x = 0, y = G, z = 0, o = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), surf, color, { x, y: y + h / 2, z, ...o });
  }
  cyl(rt, rb, h, seg, surf, color, x = 0, y = G, z = 0, o = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), surf, color, { x, y: y + h / 2, z, uv: [Math.PI * 2 * Math.max(rt, rb), h], ...o });
  }
  dome(r, surf, color, x, y, z, o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.seg ?? 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), surf, color, { x, y, z, uv: [Math.PI * 2 * r, r * 1.5], ...o });
  }
  ball(r, surf, color, x, y, z, o = {}) {
    return this.add(new THREE.SphereGeometry(r, 14, 10), surf, color, { x, y, z, uv: [6 * r, 3 * r], ...o });
  }
  cone(r, h, seg, surf, color, x, y, z, o = {}) {
    return this.add(new THREE.ConeGeometry(r, h, seg), surf, color, { x, y: y + h / 2, z, uv: [6 * r, h], ...o });
  }
  // square block that gets thinner to the top
  taper(wb, db, wt, dt, h, surf, color, x = 0, y = G, z = 0, o = {}) {
    const g = new THREE.BoxGeometry(1, h, 1), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const top = P.getY(i) > 0; P.setX(i, P.getX(i) * (top ? wt : wb)); P.setZ(i, P.getZ(i) * (top ? dt : db)); }
    g.computeVertexNormals();
    return this.add(g, surf, color, { x, y: y + h / 2, z, ...o });
  }
  // flat outline pushed up
  slab(shape, h, surf, color, x = 0, y = G, z = 0, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: o.curve ?? 24 }).rotateX(-Math.PI / 2);
    return this.add(g, surf, color, { x, y, z, ...o });
  }
  poly(r, seg, h, surf, color, x, y, z, o = {}) { // n-sided block with flat faces
    const g = new THREE.CylinderGeometry(o.top ?? r, r, h, seg).toNonIndexed();
    g.computeVertexNormals();
    return this.add(g, surf, color, { x, y: y + h / 2, z, ry: Math.PI / seg, ...o });
  }
  // gable roof, ridge along x, with a small overhang
  gable(w, h, d, surf, color, x, y, z, o = {}) {
    const t = o.thick ?? 0.005, over = o.over ?? 0.008, L = Math.hypot(d / 2, h) + over, a = Math.atan2(h, d / 2);
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(w + over * 2, t, L).translate(0, t / 2, L / 2).rotateX(a);
      if (s < 0) g.rotateY(Math.PI);
      this.add(g, surf, color, { x, y: y + h, z, ry: o.ry ?? 0 });
    }
    if (o.wall) {
      const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
      this.add(new THREE.ExtrudeGeometry(s, { depth: w - 0.004, bevelEnabled: false }).translate(0, 0, -w / 2 + 0.002).rotateY(Math.PI / 2), o.wallSurf ?? 'paint', o.wall, { x, y, z, ry: o.ry ?? 0 });
    }
    return this;
  }
  // hip roof (four slopes), ridge along the longer side
  hip(w, h, d, surf, color, x, y, z, o = {}) {
    const over = o.over ?? 0.008, a = w / 2 + over, b = d / 2 + over, r = o.ridge ?? Math.max(0, w - d) / 2;
    const v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-r, h, 0], [r, h, 0]];
    const f = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4], [0, 1, 2], [0, 2, 3]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap((t) => t.flatMap((i) => v[i])), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(f.length * 6).fill(0), 2));
    g.computeVertexNormals();
    this.add(g, surf, color, { x, y: y + 0.003, z, ry: o.ry ?? 0 });
    return this.box(w + over * 2, 0.004, d + over * 2, 'paint', o.eave ?? '#e9e2d4', x, y, z, { ry: o.ry ?? 0 });
  }
  // a wall with real arched openings, facing +z
  arcade(w, h, t, n, surf, color, x, y, z, o = {}) {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
    const bay = w / n, r = bay * (o.open ?? 0.36), top = (o.top ?? 0.86) * h;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + bay * (i + 0.5), p = new THREE.Path();
      p.moveTo(cx - r, o.sill ?? 0.0005); p.lineTo(cx + r, o.sill ?? 0.0005); p.lineTo(cx + r, top - r);
      p.absarc(cx, top - r, r, 0, Math.PI, false); p.lineTo(cx - r, o.sill ?? 0.0005);
      s.holes.push(p);
    }
    return this.add(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -t / 2), surf, color, { x, y, z, ry: o.ry ?? 0 });
  }
  // stack of outlines: pts(t) -> [[x,z]...] going round, ys = heights
  loft(pts, ys, surf, color, o = {}) {
    const pos = [], uv = [];
    const rings = ys.map((y, i) => pts(i / (ys.length - 1)).map(([x, z]) => [x, typeof y === 'function' ? y(x, z) : y, z]));
    const n = rings[0].length;
    for (let i = 0; i < rings.length - 1; i++) {
      let u = 0;
      for (let k = 0; k < n; k++) {
        const a = rings[i][k], b = rings[i][(k + 1) % n], c = rings[i + 1][(k + 1) % n], d = rings[i + 1][k];
        const w = Math.hypot(b[0] - a[0], b[2] - a[2]);
        pos.push(...a, ...d, ...c, ...a, ...c, ...b);
        uv.push(u, a[1], u, d[1], u + w, c[1], u, a[1], u + w, c[1], u + w, b[1]);
        u += w;
      }
    }
    const last = rings[rings.length - 1];
    for (let k = 1; k < n - 1; k++) { pos.push(...last[0], ...last[k + 1], ...last[k]); uv.push(0, 0, 0, 0, 0, 0); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return this.add(g, surf, color, { uv: true, ...o });
  }
  // part of a ring, like stadium steps. angles in radians
  arc(ri, ro, h, a0, a1, surf, color, x, y, z, o = {}) {
    const s = new THREE.Shape();
    s.absarc(0, 0, ro, a0, a1, false); s.absarc(0, 0, ri, a1, a0, true); s.closePath();
    return this.slab(s, h, surf, color, x, y, z, { curve: 40, ...o });
  }

  // ---------- ready-made pieces ----------
  // The base each landmark stands on: a stone kerb with grass or paving on top.
  plot(w, d, surf = 'grass', color = '#7f9a4e', o = {}) {
    const r = (a, b, k) => {
      const s = new THREE.Shape(), x = -a / 2, y = -b / 2;
      s.moveTo(x + k, y); s.lineTo(x + a - k, y); s.quadraticCurveTo(x + a, y, x + a, y + k);
      s.lineTo(x + a, y + b - k); s.quadraticCurveTo(x + a, y + b, x + a - k, y + b);
      s.lineTo(x + k, y + b); s.quadraticCurveTo(x, y + b, x, y + b - k);
      s.lineTo(x, y + k); s.quadraticCurveTo(x, y, x + k, y);
      return s;
    };
    const k = o.round ?? 0.02;
    this.slab(r(w, d, k), G - 0.004, 'stone', o.kerb ?? '#a79f92', 0, 0, 0, { curve: 5 });
    return this.slab(r(w - 0.014, d - 0.014, k), 0.004, surf, color, 0, G - 0.004, 0, { curve: 5 });
  }
  round(r, surf, color, kerb = '#a79f92') {
    this.cyl(r, r, G - 0.004, 56, 'stone', kerb, 0, 0, 0);
    return this.cyl(r - 0.007, r - 0.007, 0.004, 56, surf, color, 0, G - 0.004, 0, { uv: undefined });
  }
  patch(w, d, surf, color, x, z, o = {}) { return this.box(w, 0.0025, d, surf, color, x, G - 0.0005 + (o.lift ?? 0), z, o); }

  blob(r, x, y, z, color, sy = 1, detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, seed = this.rand() * 50;
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i);
      const k = 1 + 0.17 * Math.sin(a * 5.1 + seed) * Math.cos(c * 4.7 - seed) + 0.13 * Math.sin(b * 6.3 + a * 3.1 + seed * 2);
      P.setXYZ(i, a * k, b * k, c * k);
    }
    return this.add(g, 'leaf', color, { x, y, z, sx: r, sy: r * sy, sz: r, uv: [0.2, 0.2], jitter: 0.3, tint: (_, py) => 0.62 + 0.5 * Math.min(1, Math.max(0, (py - y) / (r * sy) * 0.5 + 0.5)) });
  }
  tree(x, z, s = 1, kind = 'round', y = G) {
    const r = this.rand, pick = (a) => a[(r() * a.length) | 0];
    if (kind === 'tall') { // eucalyptus
      const h = 0.085 * s * (0.85 + r() * 0.4), c = pick(['#5f7a48', '#4d6a3e', '#6d8650', '#567350']);
      this.cyl(0.0022 * s, 0.004 * s, h, 5, 'paint', '#a99c86', x, y, z);
      this.blob(0.017 * s, x, y + h * 0.8, z, c, 1.7);
      this.blob(0.013 * s, x + 0.008 * s, y + h * 0.55, z - 0.005 * s, c, 1.4);
      return this.blob(0.012 * s, x - 0.006 * s, y + h * 1.08, z + 0.004 * s, c, 1.5);
    }
    if (kind === 'cypress') {
      return this.blob(0.012 * s, x, y + 0.036 * s, z, '#3d5a34', 3);
    }
    if (kind === 'palm') {
      this.cyl(0.002 * s, 0.0032 * s, 0.05 * s, 5, 'paint', '#8d7452', x, y, z);
      for (let i = 0; i < 8; i++) this.box(0.026 * s, 0.0016, 0.005 * s, 'leaf', '#5f8a3c', x + Math.cos(i * 0.785) * 0.012 * s, y + 0.049 * s, z - Math.sin(i * 0.785) * 0.012 * s, { ry: i * 0.785, rz: -0.3 });
      return this;
    }
    if (kind === 'bush') return this.blob(0.0085 * s, x, y + 0.005 * s, z, pick(['#5d7d36', '#4c6d2f', '#7a9340']), 0.85);
    const c = pick(['#5b7a33', '#48682c', '#6c8a3b', '#527238']), h = 0.024 * s;
    this.cyl(0.0024 * s, 0.0038 * s, h, 5, 'paint', '#6d553c', x, y, z);
    this.blob(0.019 * s, x, y + h + 0.012 * s, z, c, 0.95);
    for (let i = 0; i < 3; i++) {
      const a = r() * 6.28;
      this.blob(0.012 * s, x + Math.cos(a) * 0.013 * s, y + h + (0.002 + r() * 0.016) * s, z + Math.sin(a) * 0.013 * s, c);
    }
    return this;
  }
  // scatter trees; keep(x, z) = true where a tree may stand
  grove(n, w, d, keep, { kind = 'round', s = 1, gap = 0.03, y } = {}) {
    const got = [];
    for (let k = 0; got.length < n && k < n * 25; k++) {
      const x = (this.rand() - 0.5) * w, z = (this.rand() - 0.5) * d;
      if (!keep(x, z) || got.some((q) => Math.hypot(q[0] - x, q[1] - z) < gap)) continue;
      got.push([x, z]);
      this.tree(x, z, s * (0.75 + this.rand() * 0.55), Array.isArray(kind) ? kind[(this.rand() * kind.length) | 0] : kind, typeof y === 'function' ? y(x, z) : y);
    }
    return this;
  }
  hedge(x0, z0, x1, z1, s = 1) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / (0.013 * s)));
    for (let i = 0; i <= n; i++) this.tree(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, s * 0.85, 'bush');
    return this;
  }
  flag(x, z, cols, h = 0.075, y = G) {
    this.cyl(0.0012, 0.0016, h, 5, 'metal', '#d9dadc', x, y, z);
    cols.forEach((c, i) => this.box(0.026, 0.0058, 0.0014, 'paint', c, x + 0.0135, y + h - 0.0058 * (i + 1), z));
    return this;
  }
  cross(x, y, z, s = 1, color = '#d8a531') {
    this.box(0.0032 * s, 0.034 * s, 0.0032 * s, 'metal', color, x, y, z);
    this.box(0.019 * s, 0.0032 * s, 0.0032 * s, 'metal', color, x, y + 0.019 * s, z);
    return this.ball(0.0038 * s, 'metal', color, x, y, z);
  }
  car(x, z, color, ry = 0, y = G + 0.002) {
    return this.at(x, y, z, ry, () => {
      this.box(0.017, 0.0042, 0.008, 'metal', color, 0, 0.0012, 0);
      this.box(0.0095, 0.0036, 0.0072, 'window', '#27313a', -0.0008, 0.0054, 0);
      this.box(0.0085, 0.0006, 0.007, 'metal', color, -0.0008, 0.009, 0);
    });
  }
  bus(x, z, color, ry = 0, y = G + 0.002) {
    return this.at(x, y, z, ry, () => {
      this.box(0.044, 0.0165, 0.0125, 'paint', color, 0, 0.0018, 0);
      this.box(0.0405, 0.0055, 0.0129, 'window', '#1f2a33', 0, 0.0098, 0);
      this.box(0.0004, 0.007, 0.0105, 'window', '#1f2a33', 0.0222, 0.009, 0);
      this.box(0.0445, 0.0022, 0.0128, 'paint', '#d8d5cc', 0, 0.0048, 0);
    });
  }
  // Concrete building: dark glass core behind real floor slabs and posts.
  block(x, z, w, d, h, { floors = 6, bay = 0.022, wall = '#e8e0d0', glass = '#33424f', pier = 0.004, slab = 0.0045, y = G, roof = '#b8b2a6', units = 2, surf = 'paint' } = {}) {
    this.box(w - 0.009, h, d - 0.009, 'window', glass, x, y, z);
    const fh = h / floors;
    for (let i = 0; i <= floors; i++) this.box(w, slab, d, surf, wall, x, y + i * fh - (i ? slab : 0), z);
    if (pier) for (const [len, side] of [[w, 0], [d, 1]]) {
      const n = Math.max(1, Math.round(len / bay));
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + pier / 2 + ((len - pier) * i) / n;
        for (const s of [1, -1]) {
          if (side) this.box(0.005, h, pier, surf, wall, x + s * (w / 2 - 0.0025), y, z + t);
          else this.box(pier, h, 0.005, surf, wall, x + t, y, z + s * (d / 2 - 0.0025));
        }
      }
    }
    // roof edge + water tanks
    this.box(w + 0.003, 0.003, d + 0.003, surf, wall, x, y + h, z);
    this.box(w - 0.01, 0.0015, d - 0.01, 'paint', roof, x, y + h + 0.0028, z);
    for (let i = 0; i < units; i++) this.box(0.012 + this.rand() * 0.014, 0.006 + this.rand() * 0.008, 0.011 + this.rand() * 0.01, 'paint', '#cfcac0', x + (this.rand() - 0.5) * w * 0.5, y + h + 0.003, z + (this.rand() - 0.5) * d * 0.5);
    return this;
  }
  // Glass tower: tinted curtain wall, thin fins, a crown.
  tower(x, z, w, d, h, { tint = '#5d93b8', fin = '#cfd8dd', bay = 0.017, band = 0, y = G, top = 'flat' } = {}) {
    this.box(w, h, d, 'glass', tint, x, y, z);
    for (const [len, side] of [[w, 0], [d, 1]]) {
      const n = Math.max(2, Math.round(len / bay));
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (len * i) / n, k = i === 0 || i === n ? 0.0042 : 0.0016;
        for (const s of [1, -1]) {
          if (side) this.box(0.003, h, k, 'metal', fin, x + s * (w / 2 + 0.0007), y, z + t);
          else this.box(k, h, 0.003, 'metal', fin, x + t, y, z + s * (d / 2 + 0.0007));
        }
      }
    }
    if (band) for (let yy = band; yy < h; yy += band) this.box(w + 0.0045, 0.0028, d + 0.0045, 'metal', fin, x, y + yy, z);
    if (top === 'flat') {
      this.box(w + 0.005, 0.006, d + 0.005, 'metal', fin, x, y + h, z);
      this.box(w * 0.5, 0.016, d * 0.5, 'paint', '#a9adae', x, y + h + 0.005, z);
    } else if (top === 'slope') {
      const g = new THREE.BoxGeometry(w, 0.05, d), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) if (P.getY(i) > 0 && P.getX(i) < 0) P.setY(i, -0.022);
      g.computeVertexNormals();
      this.add(g, 'glass', tint, { x, y: y + h + 0.025, z });
    } else if (top === 'mast') {
      this.box(w * 0.72, 0.022, d * 0.72, 'glass', tint, x, y + h, z);
      this.box(w * 0.76, 0.004, d * 0.76, 'metal', fin, x, y + h + 0.021, z);
      this.cyl(0.0012, 0.0032, 0.085, 6, 'metal', '#e4e6e8', x, y + h + 0.024, z);
    }
    return this;
  }

  build() {
    const g = new THREE.Group(), S = surfaces();
    for (const [name, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(mergeGeometries(list), S[name].mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    this.parts = {};
    return g;
  }
}
