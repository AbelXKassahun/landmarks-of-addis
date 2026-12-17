# Addis Landmark

A 3D map of Addis Ababa by sub-city, to build a mental picture of the city.

- 11 sub-cities as raised tiles. Higher tile = higher ground (north is uphill).
- 47 landmarks, colour-coded by type.
- Ring Road, Bole Road, Churchill Ave, both light-rail lines.
- Entoto hills and nearby mountains for orientation.
- Click a sub-city or landmark for a card. "Tour" flies through all 11.

## Run

ES modules need a server (not `file://`):

```bash
python3 -m http.server 4420
```

Then open http://localhost:4420. three.js and fonts load from a CDN, so it needs internet.

## Files

- `src/data.js` — sub-cities, landmarks, routes, the "mental map" rules
- `src/geo.js` — lat/lon to km, sub-city shapes, polygon helpers
- `src/main.js` — the three.js scene and the UI
- `tools/check.mjs` — `node tools/check.mjs` checks each landmark sits in its own sub-city

## Honest limits

- Sub-city borders are a sketch. Each sub-city has a centre point; the shapes come from who is closest (a weighted Voronoi). Not official lines.
- Landmark spots, heights and some sub-city assignments are approximate.
- Buildings are symbolic: denser/taller where the area is busier.
