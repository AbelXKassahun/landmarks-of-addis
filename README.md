# Addis Landmark

A 3D map of Addis Ababa, made to look like a framed paper print with detailed
miniature landmarks standing on it. Built to give a mental picture of the city,
sub-city by sub-city.

- The print is flat: real streets, city blocks, building outlines, rivers and rail from OpenStreetMap.
- Only the landmarks are 3D: 30 models over all 10 sub-cities (Meskel Square, Piazza + St. George's,
  Holy Trinity, Merkato + Anwar Mosque, AU HQ, Commercial Bank tower, Tiglachin, the airport, Entoto Maryam…).
- The Ring Road and highways are a thin raised strip of asphalt.
- Click a sub-city, a model or a dot for a card. "Tour" flies through all 10 sub-cities.
- When the view is still, the picture sharpens for a second or two: 72 frames with slightly
  different light are averaged into soft shadows. Then drawing stops, so an idle page costs nothing.

## Run

```bash
python3 tools/serve.py
```

Then open http://localhost:4420. three.js and the fonts load from a CDN, so it needs internet.

## Files

- `src/data.js` — sub-city write-ups, places, which places get a model
- `src/models.js` — the 30 landmark models
- `src/kit.js` — the building parts they are made from (walls, domes, roofs, trees, towers…)
- `src/textures.js` — wood, plaster, stone, tile, glass and grass, all drawn in code
- `src/scene.js` — the frame, the paper, the print, and where each model stands
- `src/view.js` — light, soft shadows, lens, colour
- `src/main.js` — camera moves, cards, search, tour, clicks
- `src/geo.js` — lat/lon → km, polygon helpers
- `data/boundaries.json` — borders. `data/map.bin` — street lines. `data/blocks.bin` — blocks, buildings, parks
- `tools/build_data.py` — turns raw OSM downloads into the data files
- `tools/check.mjs` — `node tools/check.mjs` lists the real sub-city of every place

## Rebuild the OSM data

1. Download each sub-city relation from `https://api.openstreetmap.org/api/0.6/relation/<id>/full.json` into `raw/rel/`.
2. With Overpass (`out geom`), download roads, rail and water into `raw/tiles/`, `way[building]` into `raw/bld/`,
   and parks and forest into `raw/green/`. Split the first two into 16 tiles, or the servers time out.
   Send a User-Agent header, or they refuse.
3. `python3 -I tools/build_data.py raw data` (add `blocks` at the end to rebuild only `blocks.bin`).

## Honest limits

- OSM still has 10 sub-cities. Lemi Kura (the 11th, from 2020) is not split out yet, so its area shows as part of Bole and Yeka.
- Models are drawn far bigger than real life, like a souvenir map. In the crowded centre they are
  moved apart (up to 1.8 km). A thin printed line leads to the real spot when the model does not cover it.
- Models were shaped from photos where good free ones exist. AU HQ, Africa Hall, Unity Park, AAU and
  Kazanchis had none, so those are from general knowledge.
- Building outlines only cover what OSM has mapped, so some areas look emptier than they are.
- Some place positions are a best guess (AU HQ, Africa Hall, Kaliti, Akaki, Lafto, Mekanisa, Saris…). The rest were checked against OSM.
- Map data © OpenStreetMap contributors, ODbL.
