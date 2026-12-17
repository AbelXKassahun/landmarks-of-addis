// Miniature landmark models, built from simple shapes.
// Units are km, like the map, but everything is blown up ~20x so it reads from above.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...o });

export const MAT = {
  cream: std('#efe6d4'),
  white: std('#f6f4ef'),
  stone: std('#d8c9ae'),
  sand: std('#cdb48c'),
  terracotta: std('#b4553a'),
  roofGrey: std('#8f8f93'),
  patina: std('#7fa393'),
  gold: std('#d6a630', { metalness: 0.4, roughness: 0.35 }),
  bronze: std('#5e4a32', { metalness: 0.3, roughness: 0.5 }),
  grass: std('#8db263'),
  lawn: std('#a5c27a'),
  leaf: std('#4f7a3a', { flatShading: true }),
  leafDark: std('#3e6431', { flatShading: true }),
  trunk: std('#7a5b3e'),
  paving: std('#e4ddd0'),
  asphalt: std('#55575c'),
  tin: std('#a7adb4', { metalness: 0.35, roughness: 0.45 }),
  rust: std('#a86d4a'),
  water: std('#79b2cf', { roughness: 0.2 }),
  track: std('#b4583f'),
  pitch: std('#6ea24f'),
  green: std('#2f8f55'),
  mint: std('#d7efe3'),
  red: std('#c8402e'),
  blue: std('#2f6fb3'),
  yellow: std('#f2c230'),
  dark: std('#2d2f33'),
  concrete: std('#cfcac2'),
  glassTeal: std('#5d8ea6', { metalness: 0.3, roughness: 0.25 }),
};

// ---------- window textures for towers ----------
function windowTexture(base, glass, rows = 24, cols = 6) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 256);
  const rh = 256 / rows, cw = 64 / cols;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    g.fillStyle = glass;
    g.globalAlpha = 0.75 + Math.random() * 0.25;
    g.fillRect(k * cw + 1.5, r * rh + 2, cw - 3, rh - 3.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const TOWER = {
  blue: () => std('#ffffff', { map: windowTexture('#9fb7c9', '#3c6585'), metalness: 0.25, roughness: 0.35 }),
  teal: () => std('#ffffff', { map: windowTexture('#b5cbc9', '#3f7076'), metalness: 0.25, roughness: 0.35 }),
  cream: () => std('#ffffff', { map: windowTexture('#eee6d6', '#6f8aa0', 18, 5) }),
  bronze: () => std('#ffffff', { map: windowTexture('#c2a578', '#6a5638', 26, 6), metalness: 0.3, roughness: 0.4 }),
  white: () => std('#ffffff', { map: windowTexture('#f3f1ec', '#7d93a6', 14, 5) }),
};

// ---------- little helpers ----------
function add(g, mesh, x = 0, y = 0, z = 0) { mesh.position.set(x, y, z); g.add(mesh); return mesh; }
const box = (g, w, h, d, mat, x = 0, y = 0, z = 0) => add(g, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y + h / 2, z);
const cyl = (g, rt, rb, h, seg, mat, x = 0, y = 0, z = 0) => add(g, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat), x, y + h / 2, z);
const dome = (g, r, mat, x = 0, y = 0, z = 0, seg = 20) => add(g, new THREE.Mesh(new THREE.SphereGeometry(r, seg, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat), x, y, z);
const ball = (g, r, mat, x = 0, y = 0, z = 0) => add(g, new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat), x, y, z);

// Gable roof: a triangle prism along x.
function gable(g, w, h, d, mat, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2);
  geo.rotateY(Math.PI / 2);
  return add(g, new THREE.Mesh(geo, mat), x, y, z);
}

function roundedRect(w, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// The little green base every model sits on (like a diorama plot).
function plot(g, w, d, mat = MAT.grass, h = 0.03) {
  const geo = new THREE.ExtrudeGeometry(roundedRect(w, d, Math.min(w, d) * 0.12), { depth: h, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return add(g, new THREE.Mesh(geo, mat), 0, 0, 0);
}
function disc(g, r, h, mat, x = 0, y = 0, z = 0, seg = 40) { return cyl(g, r, r, h, seg, mat, x, y, z); }

function tree(g, x, z, s = 1, y = 0.03, tall = false) {
  cyl(g, 0.006 * s, 0.009 * s, (tall ? 0.09 : 0.04) * s, 5, MAT.trunk, x, y, z);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035 * s, 0), Math.random() < 0.5 ? MAT.leaf : MAT.leafDark);
  crown.scale.set(1, tall ? 1.9 : 1.1, 1);
  add(g, crown, x, y + (tall ? 0.12 : 0.06) * s, z);
}
function trees(g, n, w, d, s = 1, avoid = () => false, tall = false, rand = Math.random) {
  for (let i = 0, k = 0; i < n && k < n * 6; k++) {
    const x = (rand() - 0.5) * w, z = (rand() - 0.5) * d;
    if (avoid(x, z)) continue;
    tree(g, x, z, s * (0.8 + rand() * 0.5), 0.03, tall);
    i++;
  }
}
function cross(g, x, y, z, s = 1, mat = MAT.gold) {
  box(g, 0.006 * s, 0.05 * s, 0.006 * s, mat, x, y, z);
  box(g, 0.03 * s, 0.006 * s, 0.006 * s, mat, x, y + 0.03 * s, z);
}
function flag(g, x, z, colors, h = 0.12) {
  cyl(g, 0.003, 0.003, h, 4, MAT.white, x, 0.03, z);
  colors.forEach((c, i) => box(g, 0.045, 0.01, 0.003, std(c), x + 0.024, 0.03 + h - 0.012 - i * 0.01, z));
}
const ETH_FLAG = ['#078930', '#fcdd09', '#da121a'];

// ---------- the models ----------
const BUILDERS = {
  // Stepped terraces on the north side, big plaza, and the Demera bonfire cone.
  meskel(g) {
    plot(g, 0.54, 0.46, MAT.paving);
    for (let i = 0; i < 6; i++) {
      const r0 = 0.15 + i * 0.024;
      const s = new THREE.Shape();
      s.absarc(0, 0, r0 + 0.03, Math.PI * 0.12, Math.PI * 0.88, false);
      s.absarc(0, 0, r0, Math.PI * 0.88, Math.PI * 0.12, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012 * (i + 1), bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      add(g, new THREE.Mesh(geo, i % 2 ? MAT.stone : MAT.cream), 0, 0.03, 0.1);
    }
    disc(g, 0.05, 0.006, MAT.sand, 0, 0.03, 0.05);
    const demera = cyl(g, 0.001, 0.028, 0.16, 8, MAT.trunk, 0, 0.036, 0.05);
    demera.material = MAT.rust;
    ball(g, 0.012, MAT.yellow, 0, 0.2, 0.05);
    cross(g, 0, 0.21, 0.05, 0.7);
    // Adey Abeba (yellow Meskel daisies) around the bonfire
    for (let i = 0; i < 14; i++) ball(g, 0.008, MAT.yellow, Math.cos(i) * 0.08, 0.035, 0.05 + Math.sin(i) * 0.08);
  },

  // Menelik II Square: a roundabout with the equestrian statue, and St. George's next to it.
  menelik(g, rand, inner) {
    if (!inner) plot(g, 0.42, 0.42, MAT.paving);
    disc(g, 0.18, 0.006, MAT.asphalt, 0, 0.03);
    disc(g, 0.13, 0.012, MAT.lawn, 0, 0.03);
    cyl(g, 0.045, 0.055, 0.07, 8, MAT.stone, 0, 0.04);
    // horse + rider
    const h = new THREE.Group();
    box(h, 0.09, 0.035, 0.03, MAT.bronze, 0, 0.04, 0);
    for (const [x, z] of [[-0.032, -0.01], [-0.032, 0.01], [0.032, -0.01], [0.032, 0.01]]) box(h, 0.008, 0.04, 0.008, MAT.bronze, x, 0, z);
    box(h, 0.02, 0.045, 0.018, MAT.bronze, 0.05, 0.06, 0).rotation.z = -0.5;
    box(h, 0.018, 0.05, 0.02, MAT.bronze, -0.005, 0.075, 0);
    ball(h, 0.011, MAT.bronze, -0.005, 0.135, 0);
    add(g, h, 0, 0.11, 0);
  },

  // Piazza top: Menelik II roundabout (south-east) and St. George's (north-west).
  piazza(g, rand) {
    plot(g, 0.62, 0.48, MAT.paving);
    const r = new THREE.Group();
    BUILDERS.menelik(r, rand, true);
    r.position.set(0.12, 0, 0.07);
    g.add(r);
    const c = new THREE.Group();
    BUILDERS.stgeorge(c, rand, true);
    c.scale.setScalar(0.8);
    c.position.set(-0.14, 0, -0.08);
    g.add(c);
  },

  // Octagonal stone church with a dome.
  stgeorge(g, rand, inner) {
    if (!inner) plot(g, 0.36, 0.36, MAT.grass);
    else disc(g, 0.17, 0.006, MAT.grass, 0, 0.03, 0, 8);
    trees(g, 8, 0.32, 0.32, 0.9, (x, z) => Math.hypot(x, z) < 0.13 || Math.hypot(x, z) > 0.17);
    cyl(g, 0.11, 0.11, 0.08, 8, MAT.stone, 0, 0.03);
    cyl(g, 0.115, 0.115, 0.01, 8, MAT.cream, 0, 0.11);
    cyl(g, 0.075, 0.075, 0.05, 8, MAT.stone, 0, 0.12);
    dome(g, 0.07, MAT.patina, 0, 0.17);
    cross(g, 0, 0.24, 0, 1.2);
  },

  // Holy Trinity: long nave, central dome, two front towers, copper-green domes.
  trinity(g) {
    plot(g, 0.5, 0.4, MAT.grass);
    trees(g, 14, 0.46, 0.36, 0.9, (x, z) => Math.abs(x) < 0.2 && Math.abs(z) < 0.1);
    box(g, 0.32, 0.09, 0.12, MAT.stone, 0, 0.03);
    gable(g, 0.32, 0.05, 0.12, MAT.patina, 0, 0.12);
    box(g, 0.1, 0.1, 0.18, MAT.stone, 0.02, 0.03); // transept
    cyl(g, 0.045, 0.045, 0.06, 16, MAT.stone, 0.02, 0.15);
    dome(g, 0.05, MAT.patina, 0.02, 0.21);
    cross(g, 0.02, 0.26, 0, 1.1);
    for (const z of [-0.045, 0.045]) {
      box(g, 0.05, 0.2, 0.05, MAT.stone, -0.16, 0.03, z);
      dome(g, 0.026, MAT.patina, -0.16, 0.23, z, 12);
      cross(g, -0.16, 0.255, z, 0.7);
    }
  },

  // Merkato: rows of tin-roof stalls, coloured tarps, the Grand Anwar Mosque.
  merkato(g, rand) {
    plot(g, 0.8, 0.62, MAT.paving);
    const tarps = [MAT.blue, MAT.red, MAT.yellow, MAT.green];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
      const x = -0.34 + c * 0.075, z = -0.24 + r * 0.075;
      if (x > 0.05 && z < 0.05) continue; // room for the mosque
      const w = 0.06, d = 0.055, h = 0.025 + rand() * 0.02;
      box(g, w, h, d, rand() < 0.5 ? MAT.cream : MAT.concrete, x, 0.03, z);
      gable(g, w + 0.006, 0.014, d + 0.006, rand() < 0.15 ? tarps[Math.floor(rand() * 4)] : rand() < 0.4 ? MAT.rust : MAT.tin, x, 0.03 + h, z);
    }
    // mosque
    const mx = 0.2, mz = -0.12;
    box(g, 0.2, 0.07, 0.15, MAT.white, mx, 0.03, mz);
    dome(g, 0.05, MAT.green, mx, 0.1, mz);
    ball(g, 0.008, MAT.gold, mx, 0.155, mz);
    for (const x of [mx - 0.11, mx + 0.11]) {
      cyl(g, 0.012, 0.014, 0.2, 8, MAT.white, x, 0.03, mz + 0.08);
      cyl(g, 0.017, 0.017, 0.008, 8, MAT.green, x, 0.18, mz + 0.08);
      add(g, new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 8), MAT.green), x, 0.25, mz + 0.08);
    }
  },

  // African Union HQ: tall bronze tower + round plenary hall + flags.
  au(g) {
    plot(g, 0.55, 0.45, MAT.grass);
    trees(g, 12, 0.5, 0.4, 0.9, (x, z) => Math.hypot(x + 0.05, z) < 0.2);
    const tower = box(g, 0.08, 0.55, 0.06, TOWER.bronze(), -0.1, 0.03, -0.06);
    tower.material.map.repeat.set(1, 1);
    box(g, 0.06, 0.04, 0.045, MAT.sand, -0.1, 0.58, -0.06);
    cyl(g, 0.14, 0.15, 0.06, 32, MAT.cream, 0.06, 0.03, 0.06);
    dome(g, 0.14, MAT.roofGrey, 0.06, 0.09, 0.06, 32).scale.y = 0.35;
    for (let i = 0; i < 6; i++) flag(g, -0.22 + i * 0.03, 0.18, i % 2 ? ['#2a8a3a', '#f2c230'] : ['#ffffff', '#2a8a3a'], 0.08);
  },

  // Commercial Bank of Ethiopia HQ — the tallest tower in town.
  cbe(g) {
    plot(g, 0.3, 0.3, MAT.paving);
    const t = box(g, 0.08, 0.95, 0.08, TOWER.blue(), 0, 0.03);
    t.material.map.repeat.set(1, 3);
    box(g, 0.05, 0.12, 0.05, TOWER.blue(), 0, 0.98);
    box(g, 0.006, 0.12, 0.006, MAT.white, 0, 1.1);
    box(g, 0.16, 0.06, 0.14, TOWER.white(), 0.03, 0.03, 0.06);
  },

  // A small downtown skyline (Kazanchis / Bole Road towers).
  skyline(g, rand) {
    plot(g, 0.55, 0.45, MAT.paving);
    const kinds = ['blue', 'teal', 'cream', 'white', 'blue', 'teal', 'cream'];
    const spots = [[-0.17, -0.12, 0.55], [-0.04, -0.14, 0.75], [0.1, -0.11, 0.45], [0.2, 0.0, 0.35], [-0.18, 0.08, 0.3], [-0.03, 0.06, 0.5], [0.12, 0.12, 0.22]];
    spots.forEach(([x, z, h], i) => {
      const w = 0.06 + rand() * 0.04, d = 0.06 + rand() * 0.03;
      const m = box(g, w, h, d, TOWER[kinds[i]](), x, 0.03, z);
      m.material.map.repeat.set(1, Math.max(1, Math.round(h / 0.3)));
      if (rand() < 0.5) box(g, w * 0.7, 0.03, d * 0.7, MAT.concrete, x, 0.03 + h, z);
    });
  },

  // Bole airport: terminal, tower, two runways, little Ethiopian-liveried planes.
  airport(g) {
    plot(g, 1.9, 0.9, MAT.lawn);
    for (const z of [-0.22, 0.22]) {
      box(g, 1.8, 0.006, 0.06, MAT.asphalt, 0, 0.03, z);
      for (let i = -8; i <= 8; i++) box(g, 0.05, 0.007, 0.006, MAT.white, i * 0.1, 0.03, z);
    }
    box(g, 0.9, 0.005, 0.16, MAT.concrete, 0, 0.03, 0.02);
    const term = box(g, 0.5, 0.05, 0.12, std('#ffffff', { map: windowTexture('#e9eef2', '#4d6f8d', 4, 14) }), 0, 0.03, 0.12);
    term.material.map.repeat.set(3, 1);
    gable(g, 0.52, 0.025, 0.14, MAT.white, 0, 0.08, 0.12);
    cyl(g, 0.012, 0.016, 0.17, 10, MAT.white, 0.33, 0.03, 0.12);
    cyl(g, 0.03, 0.022, 0.03, 10, MAT.glassTeal, 0.33, 0.2, 0.12);
    plane(g, -0.2, 0.0, 0.25, 0.65);
    plane(g, 0.05, 0.04, 0.25, 0);
    plane(g, 0.62, -0.22, 0.22, Math.PI / 2);
  },

  // Bole Medhane Alem: big cathedral, central dome, four corner domes.
  medhanealem(g) {
    plot(g, 0.48, 0.48, MAT.paving);
    trees(g, 10, 0.44, 0.44, 0.9, (x, z) => Math.abs(x) < 0.17 && Math.abs(z) < 0.17);
    box(g, 0.26, 0.1, 0.16, MAT.cream, 0, 0.03);
    box(g, 0.16, 0.1, 0.26, MAT.cream, 0, 0.03);
    cyl(g, 0.06, 0.06, 0.08, 20, MAT.cream, 0, 0.13);
    dome(g, 0.065, MAT.gold, 0, 0.21);
    cross(g, 0, 0.27, 0, 1.3);
    for (const [x, z] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) {
      cyl(g, 0.025, 0.025, 0.12, 12, MAT.cream, x, 0.03, z);
      dome(g, 0.026, MAT.gold, x, 0.15, z, 12);
    }
  },

  // Entoto Maryam: octagonal church in a eucalyptus forest on the ridge.
  entoto(g, rand) {
    plot(g, 0.7, 0.55, MAT.grass);
    trees(g, 55, 0.66, 0.5, 1.1, (x, z) => Math.hypot(x, z) < 0.12, true, rand);
    cyl(g, 0.08, 0.085, 0.06, 8, MAT.cream, 0, 0.03);
    cyl(g, 0.095, 0.095, 0.008, 8, MAT.red, 0, 0.09);
    cyl(g, 0.05, 0.05, 0.04, 8, MAT.cream, 0, 0.098);
    add(g, new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.06, 8), MAT.roofGrey), 0, 0.168, 0);
    cross(g, 0, 0.2, 0, 1.1);
  },

  // Addis Ababa Stadium: oval bowl, running track, pitch, floodlights.
  stadium(g) {
    plot(g, 0.5, 0.38, MAT.paving);
    const bowl = new THREE.Shape();
    bowl.absellipse(0, 0, 0.2, 0.14, 0, Math.PI * 2);
    bowl.holes.push(new THREE.Path().absellipse(0, 0, 0.15, 0.095, 0, Math.PI * 2, true));
    const geo = new THREE.ExtrudeGeometry(bowl, { depth: 0.05, bevelEnabled: false, curveSegments: 40 });
    geo.rotateX(-Math.PI / 2);
    add(g, new THREE.Mesh(geo, MAT.concrete), 0, 0.03, 0);
    const t = disc(g, 0.15, 0.004, MAT.track, 0, 0.03); t.scale.z = 0.095 / 0.15;
    box(g, 0.17, 0.005, 0.09, MAT.pitch, 0, 0.031);
    for (const [x, z] of [[-0.2, -0.14], [0.2, -0.14], [-0.2, 0.14], [0.2, 0.14]]) {
      cyl(g, 0.004, 0.005, 0.14, 5, MAT.concrete, x, 0.03, z);
      box(g, 0.03, 0.015, 0.006, MAT.white, x, 0.17, z);
    }
  },

  // Unity Park: the old palace in green grounds with a pond.
  palace(g, rand) {
    plot(g, 0.5, 0.42, MAT.grass);
    trees(g, 24, 0.46, 0.38, 1, (x, z) => (Math.abs(x) < 0.12 && Math.abs(z + 0.04) < 0.08) || Math.hypot(x - 0.13, z - 0.11) < 0.06, false, rand);
    box(g, 0.2, 0.06, 0.1, MAT.cream, 0, 0.03, -0.04);
    gable(g, 0.21, 0.04, 0.11, MAT.terracotta, 0, 0.09, -0.04);
    box(g, 0.06, 0.09, 0.06, MAT.cream, -0.06, 0.03, -0.04);
    gable(g, 0.065, 0.035, 0.065, MAT.terracotta, -0.06, 0.12, -0.04);
    const pond = disc(g, 0.05, 0.004, MAT.water, 0.13, 0.03, 0.11); pond.scale.z = 0.7;
  },

  // Africa Hall: long modernist block with a row of flags.
  africahall(g) {
    plot(g, 0.48, 0.3, MAT.lawn);
    const b = box(g, 0.34, 0.07, 0.09, std('#ffffff', { map: windowTexture('#f1ece2', '#5a7590', 6, 18) }), 0, 0.03, -0.03);
    b.material.map.repeat.set(2, 1);
    box(g, 0.08, 0.11, 0.07, MAT.cream, -0.14, 0.03, -0.03);
    const cols = [['#2a8a3a', '#f2c230', '#c8402e'], ['#3b5ba5', '#ffffff'], ETH_FLAG, ['#c8402e', '#ffffff'], ['#2a8a3a', '#ffffff', '#2a8a3a']];
    for (let i = 0; i < 10; i++) flag(g, -0.2 + i * 0.042, 0.1, cols[i % cols.length], 0.07);
  },

  // AAU Sidist Kilo: the old palace building turned main campus, with a big lawn.
  aau(g, rand) {
    plot(g, 0.5, 0.42, MAT.grass);
    trees(g, 18, 0.46, 0.38, 1, (x, z) => Math.abs(x) < 0.16 && z < 0.1, false, rand);
    box(g, 0.24, 0.07, 0.08, MAT.cream, 0, 0.03, -0.06);
    gable(g, 0.25, 0.035, 0.09, MAT.terracotta, 0, 0.1, -0.06);
    for (let i = 0; i < 6; i++) cyl(g, 0.006, 0.006, 0.06, 6, MAT.white, -0.05 + i * 0.02, 0.03, -0.015);
    box(g, 0.13, 0.008, 0.012, MAT.white, 0, 0.09, -0.015);
    box(g, 0.3, 0.003, 0.12, MAT.lawn, 0, 0.03, 0.08);
  },

  // Factory sheds with saw-tooth roofs and smoking chimneys.
  industry(g, rand) {
    plot(g, 0.65, 0.5, MAT.concrete);
    for (let i = 0; i < 4; i++) {
      const x = -0.18 + (i % 2) * 0.3, z = -0.12 + Math.floor(i / 2) * 0.22;
      box(g, 0.22, 0.05, 0.14, i % 2 ? MAT.cream : MAT.white, x, 0.03, z);
      for (let k = 0; k < 4; k++) gable(g, 0.22, 0.025, 0.035, i === 1 ? MAT.blue : MAT.tin, x, 0.08, z - 0.052 + k * 0.035);
    }
    const chimneys = [];
    for (const [x, z] of [[0.27, -0.2], [0.27, 0.0]]) {
      cyl(g, 0.012, 0.018, 0.26, 10, MAT.concrete, x, 0.03, z);
      cyl(g, 0.0125, 0.0125, 0.02, 10, MAT.red, x, 0.25, z);
      chimneys.push([x, 0.3, z]);
    }
    g.userData.smoke = chimneys;
    for (let i = 0; i < 4; i++) box(g, 0.05, 0.03, 0.025, i % 2 ? MAT.blue : MAT.red, -0.25 + i * 0.07, 0.03, 0.22);
  },

  // Condominium blocks (Jemo, Ayat): rows of same-size blocks with colour bands.
  condos(g, rand) {
    plot(g, 0.6, 0.5, MAT.lawn);
    const bands = [MAT.blue, MAT.red, MAT.yellow, MAT.green];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = -0.21 + c * 0.14, z = -0.15 + r * 0.15;
      const h = 0.1 + Math.floor(rand() * 3) * 0.025;
      const b = box(g, 0.09, h, 0.06, std('#ffffff', { map: windowTexture('#efe7d8', '#5f7688', 8, 6) }), x, 0.03, z);
      b.material.map.repeat.set(1, 1);
      box(g, 0.092, 0.012, 0.062, bands[(r + c) % 4], x, 0.03 + h * 0.6, z);
    }
    trees(g, 10, 0.56, 0.46, 0.8, (x, z) => true && Math.abs(((x + 0.21) % 0.14) - 0) < 0.06, false, rand);
  },

  // Reppie waste-to-energy plant.
  reppie(g) {
    plot(g, 0.5, 0.36, MAT.concrete);
    box(g, 0.24, 0.12, 0.14, std('#7e98ad'), -0.05, 0.03, 0);
    box(g, 0.1, 0.08, 0.12, MAT.white, 0.14, 0.03, 0);
    cyl(g, 0.014, 0.02, 0.32, 10, MAT.white, -0.15, 0.03, -0.1);
    cyl(g, 0.015, 0.015, 0.02, 10, MAT.red, -0.15, 0.31, -0.1);
    g.userData.smoke = [[-0.15, 0.36, -0.1]];
  },

  // Gullele Botanic Garden: forest and a glasshouse.
  botanic(g, rand) {
    plot(g, 0.6, 0.48, MAT.grass);
    trees(g, 45, 0.56, 0.44, 1.1, (x, z) => Math.hypot(x, z) < 0.08, true, rand);
    const glass = dome(g, 0.07, std('#cfe8ec', { transparent: true, opacity: 0.75, roughness: 0.1 }), 0, 0.03, 0);
    glass.scale.y = 0.8;
  },

  // La Gare: the old French-built railway station with tracks in front.
  lagare(g) {
    plot(g, 0.48, 0.3, MAT.paving);
    box(g, 0.28, 0.07, 0.08, MAT.cream, 0, 0.03, -0.05);
    gable(g, 0.29, 0.035, 0.09, MAT.terracotta, 0, 0.1, -0.05);
    box(g, 0.07, 0.1, 0.09, MAT.cream, 0, 0.03, -0.05);
    gable(g, 0.075, 0.04, 0.095, MAT.terracotta, 0, 0.13, -0.05);
    for (const z of [0.05, 0.09]) {
      box(g, 0.44, 0.004, 0.02, MAT.sand, 0, 0.03, z);
      for (const o of [-0.006, 0.006]) box(g, 0.44, 0.004, 0.002, MAT.dark, 0, 0.034, z + o);
    }
    // a little old steam engine
    cyl(g, 0.014, 0.014, 0.06, 10, MAT.dark, -0.1, 0.045, 0.05).rotation.z = Math.PI / 2;
    box(g, 0.025, 0.03, 0.025, MAT.red, -0.06, 0.035, 0.05);
  },

  // National Museum: long low cream building with a column front, Lucy on a plinth.
  museum(g, rand) {
    plot(g, 0.5, 0.4, MAT.grass);
    box(g, 0.32, 0.07, 0.14, MAT.cream, 0, 0.03, -0.06);
    box(g, 0.34, 0.012, 0.16, MAT.stone, 0, 0.1, -0.06);
    for (let i = 0; i < 7; i++) cyl(g, 0.007, 0.007, 0.06, 8, MAT.white, -0.15 + i * 0.05, 0.03, 0.025);
    box(g, 0.34, 0.01, 0.03, MAT.stone, 0, 0.09, 0.025);
    box(g, 0.03, 0.03, 0.03, MAT.stone, 0, 0.03, 0.12);
    cyl(g, 0.007, 0.009, 0.04, 8, MAT.bronze, 0, 0.06, 0.12);
    ball(g, 0.008, MAT.bronze, 0, 0.105, 0.12);
    trees(g, 12, 0.46, 0.36, 1, (x, z) => z < 0.05 || Math.abs(x) < 0.05, false, rand);
  },

  // Millennium Hall: a huge round-roofed expo hall with a car park.
  hall(g) {
    plot(g, 0.56, 0.42, MAT.paving);
    box(g, 0.38, 0.05, 0.22, MAT.white, 0, 0.03, -0.06);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 24, 1, false, 0, Math.PI), MAT.tin);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    add(g, roof, 0, 0.08, -0.06).scale.set(1, 1, 0.5);
    box(g, 0.08, 0.06, 0.03, MAT.blue, 0, 0.03, 0.065);
    const cars = [MAT.red, MAT.white, MAT.blue, MAT.yellow, MAT.dark];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) {
      if ((r * 9 + c) % 3 === 1) continue;
      box(g, 0.022, 0.012, 0.012, cars[(r * 7 + c) % 5], -0.2 + c * 0.05, 0.03, 0.12 + r * 0.04);
    }
  },

  // Autobus Tera: the long-distance bus station, a long shed and rows of coaches.
  busstation(g) {
    plot(g, 0.56, 0.42, MAT.paving);
    box(g, 0.46, 0.05, 0.06, MAT.cream, 0, 0.03, -0.15);
    gable(g, 0.47, 0.025, 0.07, MAT.rust, 0, 0.08, -0.15);
    const coach = [MAT.yellow, MAT.white, MAT.blue, MAT.red];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
      if ((r + c) % 5 === 3) continue;
      const x = -0.2 + c * 0.057, z = -0.06 + r * 0.09;
      box(g, 0.04, 0.03, 0.075, coach[(r * 3 + c) % 4], x, 0.03, z);
      box(g, 0.041, 0.008, 0.076, std('#3a4a5a'), x, 0.05, z);
    }
  },

  // Megenagna: the big roundabout, with towers around it and buses on the ring.
  junction(g, rand) {
    disc(g, 0.27, 0.03, MAT.paving, 0, 0, 0, 48);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.15, 48).rotateX(-Math.PI / 2), MAT.asphalt);
    add(g, ring, 0, 0.031, 0);
    disc(g, 0.08, 0.035, MAT.grass, 0, 0, 0);
    tree(g, 0, 0, 1.4, 0.035);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      box(g, 0.32, 0.004, 0.06, MAT.asphalt, Math.cos(a) * 0.15, 0.03, Math.sin(a) * 0.15).rotation.y = -a;
    }
    const towers = [TOWER.blue, TOWER.teal, TOWER.cream, TOWER.white];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3 + Math.PI / 4;
      const h = 0.12 + rand() * 0.12;
      box(g, 0.06, h, 0.06, towers[i](), Math.cos(a) * 0.21, 0.03, Math.sin(a) * 0.21);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = box(g, 0.03, 0.016, 0.014, i % 2 ? MAT.blue : MAT.white, Math.cos(a) * 0.115, 0.034, Math.sin(a) * 0.115);
      b.rotation.y = -a + Math.PI / 2;
    }
  },

  // A local market (Shola): tin-roof stalls and coloured tarps, no mosque.
  market(g, rand) {
    plot(g, 0.5, 0.4, MAT.paving);
    const tarps = [MAT.blue, MAT.red, MAT.yellow, MAT.green];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const x = -0.19 + c * 0.075, z = -0.13 + r * 0.085;
      const h = 0.022 + rand() * 0.015;
      box(g, 0.06, h, 0.06, rand() < 0.5 ? MAT.cream : MAT.concrete, x, 0.03, z);
      gable(g, 0.066, 0.014, 0.066, rand() < 0.3 ? tarps[Math.floor(rand() * 4)] : rand() < 0.5 ? MAT.rust : MAT.tin, x, 0.03 + h, z);
    }
  },

  // French Legation: an old stone house with a red tin roof in big trees.
  legation(g, rand) {
    plot(g, 0.48, 0.4, MAT.grass);
    box(g, 0.18, 0.06, 0.1, MAT.stone, 0, 0.03, 0);
    gable(g, 0.2, 0.05, 0.12, MAT.red, 0, 0.09, 0);
    box(g, 0.18, 0.004, 0.03, MAT.white, 0, 0.06, 0.065);
    for (let i = 0; i < 5; i++) cyl(g, 0.004, 0.004, 0.03, 6, MAT.white, -0.08 + i * 0.04, 0.03, 0.078);
    flag(g, 0.14, 0.1, ['#1f3f99', '#f4f4f4', '#d23a33']);
    trees(g, 24, 0.44, 0.36, 1.2, (x, z) => Math.abs(x) < 0.15 && Math.abs(z) < 0.11, true, rand);
  },

  // Kaliti: the light-rail depot at the south end, with trains in the shed.
  depot(g) {
    plot(g, 0.56, 0.4, MAT.concrete);
    for (let i = 0; i < 4; i++) {
      const z = -0.12 + i * 0.07;
      box(g, 0.5, 0.004, 0.03, MAT.sand, 0, 0.03, z);
      for (let k = 0; k < 2; k++) {
        const x = -0.18 + k * 0.17 + (i % 2) * 0.08;
        box(g, 0.085, 0.032, 0.03, MAT.mint, x, 0.034, z);
        box(g, 0.086, 0.01, 0.031, MAT.green, x, 0.042, z);
      }
    }
    box(g, 0.2, 0.07, 0.3, std('#c7ccd1'), 0.16, 0.03, -0.015);
    gable(g, 0.2, 0.04, 0.3, MAT.blue, 0.16, 0.1, -0.015).rotation.y = 0;
    for (let i = 0; i < 3; i++) box(g, 0.07, 0.03, 0.025, i % 2 ? MAT.yellow : MAT.red, -0.18 + i * 0.09, 0.03, 0.16);
  },

  // Akaki: an old small town, tin-roof houses round a church, eucalyptus around.
  town(g, rand) {
    plot(g, 0.5, 0.42, MAT.lawn);
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2, d = 0.07 + rand() * 0.13;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8;
      const w = 0.04 + rand() * 0.02, h = 0.02 + rand() * 0.015;
      const b = box(g, w, h, 0.035, rand() < 0.5 ? MAT.cream : MAT.sand, x, 0.03, z);
      b.rotation.y = rand() * 0.6;
      gable(g, w + 0.006, 0.014, 0.04, rand() < 0.6 ? MAT.rust : MAT.tin, x, 0.03 + h, z).rotation.y = b.rotation.y;
    }
    cyl(g, 0.04, 0.04, 0.05, 8, MAT.cream, 0, 0.03, 0);
    add(g, new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.04, 8), MAT.terracotta), 0, 0.1, 0);
    cross(g, 0, 0.12, 0, 1);
    trees(g, 14, 0.48, 0.4, 1.1, (x, z) => Math.hypot(x, z / 0.8) < 0.22, true, rand);
  },
};

function plane(g, x, z, s, rot) {
  const p = new THREE.Group();
  cyl(p, 0.012, 0.012, 0.16, 10, MAT.white).rotation.z = Math.PI / 2;
  p.children[0].position.set(0, 0, 0);
  add(p, new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 10), MAT.white), 0.095, 0, 0).rotation.z = -Math.PI / 2;
  box(p, 0.035, 0.003, 0.16, MAT.white, 0.0, -0.003, 0);
  box(p, 0.02, 0.003, 0.06, MAT.white, -0.07, 0.0, 0);
  // green / yellow / red tail
  box(p, 0.025, 0.045, 0.003, MAT.green, -0.072, 0.005, 0);
  box(p, 0.02, 0.012, 0.0035, MAT.yellow, -0.074, 0.03, 0);
  box(p, 0.015, 0.008, 0.0035, MAT.red, -0.076, 0.042, 0);
  p.scale.setScalar(s / 0.2);
  p.rotation.y = rot;
  add(g, p, x, 0.06, z);
  return p;
}

export function buildModel(kind, seed = 1) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const g = new THREE.Group();
  BUILDERS[kind](g, rand);
  g.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

// ---------- vehicles ----------
export function minibus() {
  const g = new THREE.Group();
  box(g, 0.1, 0.028, 0.045, MAT.blue, 0, 0.012);
  box(g, 0.1, 0.022, 0.045, MAT.white, 0, 0.04);
  box(g, 0.004, 0.018, 0.038, std('#3a4a5a'), 0.05, 0.042);
  for (const [x, z] of [[-0.03, -0.024], [0.03, -0.024], [-0.03, 0.024], [0.03, 0.024]]) {
    cyl(g, 0.01, 0.01, 0.006, 8, MAT.dark, x, 0.006, z).rotation.x = Math.PI / 2;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function bajaj() {
  const g = new THREE.Group();
  box(g, 0.055, 0.03, 0.035, MAT.blue, 0, 0.008);
  box(g, 0.06, 0.006, 0.04, std('#1f3b66'), -0.003, 0.045);
  for (const [x, z] of [[0.022, 0], [-0.02, -0.016], [-0.02, 0.016]]) {
    cyl(g, 0.007, 0.007, 0.005, 8, MAT.dark, x, 0.004, z).rotation.x = Math.PI / 2;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function train() {
  const g = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    box(g, 0.085, 0.032, 0.036, MAT.mint, -0.045 + i * 0.09, 0.004);
    box(g, 0.086, 0.01, 0.037, MAT.green, -0.045 + i * 0.09, 0.012);
    box(g, 0.086, 0.01, 0.037, std('#3a4a5a'), -0.045 + i * 0.09, 0.024);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function jet() {
  const g = new THREE.Group();
  plane(g, 0, 0, 0.35, 0);
  g.children[0].position.y = 0;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
