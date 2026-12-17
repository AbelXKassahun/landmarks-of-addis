// node tools/check.mjs — lists which real sub-city each landmark falls in, and flags any outside the city.
import { readFileSync } from 'node:fs';
import { LANDMARKS, SUBCITIES } from '../src/data.js';
import { project, pointInPoly, area } from '../src/geo.js';

const b = JSON.parse(readFileSync(new URL('../data/boundaries.json', import.meta.url)));
const subs = b.subcities.map((s) => ({ ...s, meta: SUBCITIES.find((m) => m.osm === s.name) }));
let bad = 0;
for (const s of subs) {
  if (!s.meta) { bad++; console.log(`No write-up for OSM sub-city "${s.name}"`); }
  else console.log(`${s.meta.name.padEnd(18)} ${area(s.rings[0]).toFixed(1).padStart(6)} km²`);
}
for (const l of LANDMARKS) {
  const p = project(...l.at);
  const hit = subs.find((s) => pointInPoly(p, s.rings[0]));
  if (!hit) { bad++; console.log(`OUTSIDE ${l.name}`); }
  else console.log(`  ${l.name.padEnd(28)} ${hit.meta?.name}`);
}
console.log(bad ? `${bad} problem(s)` : 'All landmarks inside a sub-city');
process.exit(bad ? 1 : 0);
