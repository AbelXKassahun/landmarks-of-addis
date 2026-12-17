# Addis Landmark

A 3D map of Addis Ababa, made to look like a framed paper map print with
miniature landmark models on it. Built to give a mental picture of the city,
sub-city by sub-city.

- Real sub-city borders, streets, rivers and rail from OpenStreetMap.
- 29 big miniature models spread over all 10 sub-cities: Meskel Square, Piazza +
  St. George's, Holy Trinity, Merkato + Anwar Mosque, AU HQ, Commercial Bank tower,
  the airport, Entoto Maryam, Megenagna, Autobus Tera, Kaliti depot, Akaki town…
- Opens on the whole framed print. Neighbourhood names are printed on the paper.
- Blue-and-white minibuses, bajajs (outer areas only), light-rail trains, a plane.
- Click a sub-city, a model, or a place badge for a card. "Tour" flies through all 10.

## Run

```bash
python3 tools/serve.py
```

Then open http://localhost:4420. three.js and the fonts load from a CDN, so it needs internet.

## Files

- `src/data.js` — sub-city write-ups, places, which places get a model
- `src/models.js` — the miniature models, built from simple shapes
- `src/main.js` — the scene, the paper print, traffic, UI
- `src/geo.js` — lat/lon → km, polygon helpers
- `data/boundaries.json`, `data/map.bin` — processed OSM data (borders; streets as int16 metres)
- `tools/build_data.py` — turns raw OSM downloads into the two data files
- `tools/check.mjs` — `node tools/check.mjs` lists the real sub-city of every place

## Rebuild the OSM data

1. Download each sub-city relation from `https://api.openstreetmap.org/api/0.6/relation/<id>/full.json` into `raw/rel/`.
2. Download roads/rail/rivers/parks with Overpass (`out geom`) into `raw/tiles/` (split into tiles; the servers time out on big queries).
3. `python3 -I tools/build_data.py raw data`

## Honest limits

- OSM still has 10 sub-cities. Lemi Kura (the 11th, from 2020) is not split out yet, so its area shows as part of Bole and Yeka.
- Models are drawn about 3x too big, like a souvenir map. In the crowded centre they
  are pushed apart (up to ~2.5 km); a pin line points to each real spot.
- Some place positions are my best guess (AU HQ, Africa Hall, Kaliti, Akaki, Lafto, Mekanisa, Saris…). The rest were checked against OSM.
- Map data © OpenStreetMap contributors, ODbL.
