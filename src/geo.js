// Map maths with no three.js, so it also runs in node for checks.
// Must match tools/build_data.py.
const LAT0 = 9.0, LON0 = 38.76;
const KM_PER_LAT = 110.6;
const KM_PER_LON = 111.32 * Math.cos((LAT0 * Math.PI) / 180);

// lat/lon -> flat km. x = east, z = south (three.js style).
export function project(lat, lon) {
  return [(lon - LON0) * KM_PER_LON, -(lat - LAT0) * KM_PER_LAT];
}

export function pointInPoly([x, z], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    s += x1 * z2 - x2 * z1;
  }
  return Math.abs(s) / 2;
}

export function distToPoly([x, z], poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx - x, az + t * dz - z));
  }
  return best;
}

export function bbox(poly) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  return { x0, x1, z0, z1 };
}

// A roomy spot inside the shape for its printed name: far from the edge,
// and (if given) away from spots to keep clear.
export function labelPoint(poly, avoid = []) {
  const b = bbox(poly);
  let best = null, bestScore = -Infinity;
  const N = 36;
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const p = [b.x0 + ((b.x1 - b.x0) * i) / N, b.z0 + ((b.z1 - b.z0) * j) / N];
    if (!pointInPoly(p, poly)) continue;
    const edge = distToPoly(p, poly);
    const clear = Math.min(9, ...avoid.map((a) => Math.hypot(a[0] - p[0], a[1] - p[1])));
    const score = Math.min(edge * 1.6, clear) + edge * 0.3;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}
