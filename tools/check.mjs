// node tools/check.mjs — checks each landmark sits inside its own sub-city cell.
import { LANDMARKS, BOUNDARY } from '../src/data.js';
import { buildCells, project, pointInPoly, area } from '../src/geo.js';

const cells = buildCells();
const outline = BOUNDARY.map(([a, b]) => project(a, b));
console.log(`City outline: ${area(outline).toFixed(0)} km² (real: ~527)`);
for (const c of cells) console.log(`${c.name.padEnd(18)} ${area(c.poly).toFixed(1).padStart(6)} km²`);

let bad = 0;
for (const [name, lat, lon, id] of LANDMARKS) {
  const p = project(lat, lon);
  const hit = cells.find((c) => pointInPoly(p, c.poly));
  if (!hit || hit.id !== id) {
    bad++;
    console.log(`MISS ${name}: wanted ${id}, got ${hit ? hit.id : 'outside'}`);
  }
}
console.log(bad ? `${bad} landmark(s) in the wrong cell` : 'All landmarks in their cell');
process.exit(bad ? 1 : 0);
