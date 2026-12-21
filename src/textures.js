import * as THREE from 'three';

// All surface textures are painted here in code, so there are no image files to load.

export function rng(seed) {
  let s = (seed * 48271 + 11) % 2147483647;
  return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

// Smooth tiling value noise, several octaves, 0..1
function noiseField(size, cells, octaves, rand) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o;
    const g = Float32Array.from({ length: n * n }, rand);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
        const a = g[y0 * n + x0] * (1 - sx) + g[y0 * n + x1] * sx;
        const b = g[y1 * n + x0] * (1 - sx) + g[y1 * n + x1] * sx;
        out[y * size + x] += (a * (1 - sy) + b * sy) * amp;
      }
    }
    total += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}
function fieldCanvas(f, size, map) {
  const [c, g] = canvas(size);
  const im = g.createImageData(size, size);
  for (let i = 0; i < f.length; i++) {
    const v = map(f[i], i % size, (i / size) | 0);
    const [r, gg, b] = Array.isArray(v) ? v : [v, v, v];
    im.data.set([r, gg, b, 255], i * 4);
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function speckle(size, lo, hi, cells = 32, octaves = 3, seed = 5) {
  const f = noiseField(size, cells, octaves, rng(seed));
  return tex(fieldCanvas(f, size, (v) => lo + (hi - lo) * Math.min(1, Math.max(0, (v - 0.25) * 2))));
}

// Rough plaster wall the frame sits on: big soft dents plus fine grit.
export function plaster() {
  const S = 1024;
  const a = noiseField(S, 10, 5, rng(3)), b = noiseField(S, 90, 2, rng(8));
  const h = a.map((v, i) => {
    const ridge = 1 - Math.abs(v * 2 - 1);
    return ridge ** 3 * 0.75 + b[i] * 0.25;
  });
  return {
    map: tex(fieldCanvas(h, S, (v) => 226 + v * 26)),
    bump: tex(fieldCanvas(h, S, (v) => v * 255), { srgb: false }),
  };
}

// Oak: long wavy grain, dark pores, a few wider rings. u runs along the board.
export function oak(seed = 1) {
  const W = 2048, H = 512, r = rng(seed);
  const n1 = noiseField(512, 4, 5, r), n2 = noiseField(512, 64, 2, r);
  const at = (f, x, y) => f[(((y % 512) + 512) % 512 | 0) * 512 + (((x % 512) + 512) % 512 | 0)];
  const [c, g] = canvas(W, H), [bc, bg] = canvas(W, H);
  const im = g.createImageData(W, H), bm = bg.createImageData(W, H);
  const dark = [128, 98, 68], light = [203, 174, 138];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const warp = at(n1, x / 9, y * 0.8) * 5.5 + at(n1, x / 40 + 200, y * 0.3) * 4;
    const ring = Math.abs(((y / 30 + warp) % 1) * 2 - 1);
    const fibre = at(n2, x / 14, y * 2.7), broad = at(n1, x / 22 + 90, y * 0.25);
    let t = 0.3 + ring ** 2 * 0.24 + fibre * 0.34 + (broad - 0.5) * 0.7;
    const pore = at(n2, x / 26 + 31, y * 4.1);
    if (pore > 0.7) t -= (pore - 0.7) * 1.7;
    t = Math.min(1, Math.max(0, t));
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) im.data[i + k] = dark[k] + (light[k] - dark[k]) * t;
    im.data[i + 3] = 255;
    const bv = 90 + t * 130;
    bm.data.set([bv, bv, bv, 255], i);
  }
  g.putImageData(im, 0, 0); bg.putImageData(bm, 0, 0);
  return { map: tex(c, { aniso: 16 }), bump: tex(bc, { srgb: false, aniso: 16 }) };
}

// ---------- building surfaces ----------
function stone() {
  const S = 512, r = rng(21), [c, g] = canvas(S), [b, h] = canvas(S);
  g.fillStyle = '#a9a39a'; g.fillRect(0, 0, S, S);
  h.fillStyle = '#404040'; h.fillRect(0, 0, S, S);
  const rows = 10, rh = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = y % 2 ? -26 : 0;
    while (x < S) {
      const w = 42 + r() * 34, v = 205 + r() * 50;
      g.fillStyle = `rgb(${v | 0},${(v - r() * 8) | 0},${(v - 4 - r() * 14) | 0})`;
      g.fillRect(x + 1.5, y * rh + 1.5, w - 3, rh - 3);
      h.fillStyle = grey(180 + r() * 70); h.fillRect(x + 2, y * rh + 2, w - 4, rh - 4);
      x += w;
    }
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = grey(r() < 0.5 ? 90 : 255, 0.1); g.fillRect(r() * S, r() * S, 2, 2); }
  return { map: tex(c), bump: tex(b, { srgb: false }) };
}
function roofTile() {
  const S = 256, r = rng(4), [c, g] = canvas(S), [b, h] = canvas(S);
  const n = 8, w = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 185 + r() * 70;
    g.fillStyle = `rgb(${v | 0},${(v * 0.97) | 0},${(v * 0.94) | 0})`; g.fillRect(x * w, y * w, w, w);
    const gr = g.createLinearGradient(x * w, 0, x * w + w, 0);
    gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.4, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = gr; g.fillRect(x * w, y * w, w, w);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x * w, y * w, w, 4);
    const br = h.createLinearGradient(x * w, 0, x * w + w, 0);
    br.addColorStop(0, '#111'); br.addColorStop(0.5, '#fff'); br.addColorStop(1, '#111');
    h.fillStyle = br; h.fillRect(x * w, y * w, w, w);
  }
  return { map: tex(c), bump: tex(b, { srgb: false }) };
}
function tin() {
  const S = 256, r = rng(9), [c, g] = canvas(S), [b, h] = canvas(S);
  const n = 16, w = S / n;
  for (let x = 0; x < n; x++) {
    const v = 205 + r() * 40;
    const gr = g.createLinearGradient(x * w, 0, x * w + w, 0);
    gr.addColorStop(0, grey(v * 0.62)); gr.addColorStop(0.5, grey(v)); gr.addColorStop(1, grey(v * 0.62));
    g.fillStyle = gr; g.fillRect(x * w, 0, w, S);
    const br = h.createLinearGradient(x * w, 0, x * w + w, 0);
    br.addColorStop(0, '#000'); br.addColorStop(0.5, '#fff'); br.addColorStop(1, '#000');
    h.fillStyle = br; h.fillRect(x * w, 0, w, S);
  }
  for (let i = 0; i < 90; i++) { // stains
    const x = r() * S, y = r() * S, l = 20 + r() * 70;
    g.fillStyle = `rgba(110,70,40,${r() * 0.16})`; g.fillRect(x, y, 5 + r() * 12, l);
  }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, S, 3); g.fillRect(0, S / 2, S, 3);
  return { map: tex(c), bump: tex(b, { srgb: false }) };
}
// Curtain wall: every pane a little different, thin frames, a darker band per floor.
function glass() {
  const S = 512, r = rng(33), [c, g] = canvas(S), [b, h] = canvas(S);
  const n = 16, w = S / n;
  g.fillStyle = '#e9eef0'; g.fillRect(0, 0, S, S);
  h.fillStyle = '#fff'; h.fillRect(0, 0, S, S);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = r() < 0.1 ? 232 + r() * 23 : 158 + r() * 60;
    g.fillStyle = `rgb(${(v * 0.9) | 0},${(v * 0.97) | 0},${v | 0})`;
    g.fillRect(x * w + 1.5, y * w + 2, w - 3, w - 4);
    g.fillStyle = 'rgba(10,18,28,.34)'; g.fillRect(x * w + 1.5, y * w + w * 0.68, w - 3, w * 0.28);
    h.fillStyle = grey(30 + r() * 40); h.fillRect(x * w + 2, y * w + 2, w - 4, w - 4);
  }
  return { map: tex(c), bump: tex(b, { srgb: false }) };
}
function paving() {
  const S = 256, r = rng(14), [c, g] = canvas(S), [b, h] = canvas(S);
  g.fillStyle = '#b3ada2'; g.fillRect(0, 0, S, S); h.fillStyle = '#222'; h.fillRect(0, 0, S, S);
  const n = 8, w = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 218 + r() * 37;
    g.fillStyle = `rgb(${v | 0},${(v - 3) | 0},${(v - 8) | 0})`; g.fillRect(x * w + 1, y * w + 1, w - 2, w - 2);
    h.fillStyle = grey(200 + r() * 55); h.fillRect(x * w + 1, y * w + 1, w - 2, w - 2);
  }
  return { map: tex(c), bump: tex(b, { srgb: false }) };
}
function lawn() {
  const S = 512, f = noiseField(S, 12, 6, rng(40)), k = noiseField(S, 128, 1, rng(41));
  return {
    map: tex(fieldCanvas(f, S, (v, x, y) => {
      const t = 0.62 + (v - 0.5) * 0.9 + (k[y * S + x] - 0.5) * 0.5;
      return [205 * t + 45, 215 * t + 40, 165 * t + 40].map((q) => Math.min(255, Math.max(0, q)));
    })),
    bump: tex(fieldCanvas(k, S, (v) => v * 255), { srgb: false }),
  };
}

let cache = null;
// name -> { mat, size }: size = how many model units one texture tile covers
export function surfaces() {
  if (cache) return cache;
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...o });
  const st = stone(), rt = roofTile(), tn = tin(), gl = glass(), pv = paving(), lw = lawn();
  const fine = speckle(256, 214, 255, 32, 3, 5);
  cache = {
    paint: { size: 0.12, mat: M({ map: fine, roughness: 0.8 }) },
    stone: { size: 0.1, mat: M({ map: st.map, bumpMap: st.bump, bumpScale: 1.2, roughness: 0.92 }) },
    tile: { size: 0.05, mat: M({ map: rt.map, bumpMap: rt.bump, bumpScale: 1.6, roughness: 0.78 }) },
    tin: { size: 0.07, mat: M({ map: tn.map, bumpMap: tn.bump, bumpScale: 1.2, roughness: 0.5, metalness: 0.3 }) },
    glass: { size: 0.13, mat: M({ map: gl.map, bumpMap: gl.bump, bumpScale: 0.4, roughness: 0.14, metalness: 0.5, envMapIntensity: 3.2 }) },
    window: { size: 0.1, mat: M({ roughness: 0.12, metalness: 0.5, envMapIntensity: 1.4 }) },
    metal: { size: 0.1, mat: M({ roughness: 0.32, metalness: 0.85, envMapIntensity: 1.5 }) },
    paving: { size: 0.1, mat: M({ map: pv.map, bumpMap: pv.bump, bumpScale: 0.8, roughness: 0.9 }) },
    grass: { size: 0.22, mat: M({ map: lw.map, bumpMap: lw.bump, bumpScale: 2.2, roughness: 1 }) },
    road: { size: 0.1, mat: M({ map: speckle(256, 170, 255, 64, 2, 17), roughness: 0.94 }) },
    leaf: { size: 0.05, mat: M({ map: speckle(128, 120, 255, 16, 3, 23), roughness: 1, flatShading: true }) },
    water: { size: 0.1, mat: M({ roughness: 0.06, metalness: 0.25, envMapIntensity: 1.6 }) },
  };
  return cache;
}
