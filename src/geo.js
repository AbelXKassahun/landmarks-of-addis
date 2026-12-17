// Map maths with no three.js, so it also runs in node for checks.
import { CITY, BOUNDARY, SUBCITIES } from './data.js';

const KM_PER_LAT = 110.6;
const KM_PER_LON = 111.32 * Math.cos((CITY.center.lat * Math.PI) / 180);

// lat/lon -> flat km. x = east, z = south (three.js style).
export function project(lat, lon) {
  return [(lon - CITY.center.lon) * KM_PER_LON, -(lat - CITY.center.lat) * KM_PER_LAT];
}

// Keep the part of a polygon where a*x + b*z <= c.
function clipHalfPlane(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = a * p[0] + b * p[1] - c;
    const fq = a * q[0] + b * q[1] - c;
    if (fp <= 0) out.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) {
      const t = fp / (fp - fq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

// Power diagram: point x is in cell i when |x-pi|^2 - wi is the smallest.
// Each pair gives one straight cut, so every cell is the outline clipped by lines.
export function buildCells() {
  const outline = BOUNDARY.map(([la, lo]) => project(la, lo));
  const seeds = SUBCITIES.map((s) => project(...s.seed));
  return SUBCITIES.map((s, i) => {
    let poly = outline.slice();
    const [xi, zi] = seeds[i];
    SUBCITIES.forEach((t, j) => {
      if (i === j) return;
      const [xj, zj] = seeds[j];
      const a = 2 * (xj - xi);
      const b = 2 * (zj - zi);
      const c = xj * xj + zj * zj - t.weight - (xi * xi + zi * zi - s.weight);
      poly = clipHalfPlane(poly, a, b, c);
    });
    return { ...s, poly, seedXZ: seeds[i] };
  });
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

export function centroid(poly) {
  let cx = 0, cz = 0, a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    const f = x1 * z2 - x2 * z1;
    cx += (x1 + x2) * f;
    cz += (z1 + z2) * f;
    a += f;
  }
  return [cx / (3 * a), cz / (3 * a)];
}

export function distToPoly([x, z], poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + t * dx - x, pz = az + t * dz - z;
    best = Math.min(best, Math.hypot(px, pz));
  }
  return best;
}
