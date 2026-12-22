# Addis Landmark

![Addis Landmark on the web and on Android](docs/portfolio/hero.jpg)

A 3D map of Addis Ababa as a night map: black ground that fills the page, streets as light white
lines, a very light gold for the Ring Road, borders and landmarks. White clay landmark models open on click. Built to give a mental picture of the city,
sub-city by sub-city.

- The print is flat: real streets, city blocks, building outlines, rivers and rail from OpenStreetMap.
  The bigger the road, the wider and whiter its line. The Ring Road and highways are gold.
- Big streets have their real names printed along them. Arrows at the edge point to nearby towns.
- Every place has a gold ring and dot on its spot. 30 landmarks also have a black-and-gold badge with a picture sign on a gold stick.
- Click a marker (or its name) and that landmark rises as a detailed 3D model in white clay, with gold glass and metal. Only one is open at a time,
  so the map stays clear. Click elsewhere, press Home or Esc, and it goes away.
- "Colours" gives each sub-city its own soft, muted tint. The tint sits under the streets, so the street lines stay sharp.
- Click a sub-city, a marker or a dot for a card. Names that do not fit show up as you zoom in. "Tour" flies through all 10 sub-cities.
- When the view is still, the picture sharpens for a second or two: 72 frames with slightly
  different light are averaged into soft shadows. Then drawing stops, so an idle page costs nothing.

## Screenshots

### In motion

| Open a landmark | Sub-city colours | On the phone |
| --- | --- | --- |
| ![Flying to Holy Trinity Cathedral and the Commercial Bank tower](docs/gifs/web-landmarks.gif) | ![Turning on Colours and picking Yeka](docs/gifs/web-colours.gif) | <img src="docs/gifs/mobile.gif" width="240" alt="The Android app: a landmark, search and the guide"> |

### Web

| Whole city | A landmark open |
| --- | --- |
| ![Home view](docs/screenshots/web-home.jpg) | ![Holy Trinity Cathedral in 3D](docs/screenshots/web-landmark.jpg) |
| **A sub-city picked** | **Colours on** |
| ![Bole sub-city](docs/screenshots/web-subcity.jpg) | ![Each sub-city in its own tint](docs/screenshots/web-colours.jpg) |

### Android

| Whole city | A landmark open | A sub-city picked | Colours on |
| --- | --- | --- | --- |
| <img src="docs/screenshots/mobile-home.jpg" width="200" alt="Home view on a phone"> | <img src="docs/screenshots/mobile-landmark.jpg" width="200" alt="Holy Trinity Cathedral on a phone"> | <img src="docs/screenshots/mobile-subcity.jpg" width="200" alt="Yeka sub-city on a phone"> | <img src="docs/screenshots/mobile-colours.jpg" width="200" alt="Colours on a phone"> |

The phone shots and the phone GIF are from the real app on a Samsung Galaxy A34. Bigger portfolio images (3840 × 2160, and one 3200 × 3200) are in [`docs/portfolio/`](docs/portfolio).

## Run

```bash
python3 tools/serve.py
```

Then open http://localhost:4420. three.js and the fonts load from a CDN, so it needs internet.

## Files

- `src/data.js` — sub-city write-ups, places, which places get a model
- `src/models.js` — the 30 landmark models
- `src/pins.js` — the round markers and their signs
- `src/kit.js` — the building parts they are made from (walls, domes, roofs, trees, towers…)
- `src/textures.js` — wood, plaster, stone, tile, glass and grass, all drawn in code
- `src/scene.js` — the frame, the paper, and the print
- `src/view.js` — light, soft shadows, lens, colour
- `src/main.js` — camera moves, cards, search, tour, clicks
- `src/geo.js` — lat/lon → km, polygon helpers
- `data/boundaries.json` — borders. `data/map.bin` — street lines. `data/blocks.bin` — blocks, buildings, parks
- `tools/build_data.py` — turns raw OSM downloads into the data files
- `tools/build_streets.py` — picks the straight runs of named big roads for the street names (`data/streets.json`)
- `tools/check.mjs` — `node tools/check.mjs` lists the real sub-city of every place

## Rebuild the OSM data

1. Download each sub-city relation from `https://api.openstreetmap.org/api/0.6/relation/<id>/full.json` into `raw/rel/`.
2. With Overpass (`out geom`), download roads, rail and water into `raw/tiles/`, `way[building]` into `raw/bld/`,
   and parks and forest into `raw/green/`. Split the first two into 16 tiles, or the servers time out.
   Send a User-Agent header, or they refuse.
3. `python3 -I tools/build_data.py raw data` (add `blocks` at the end to rebuild only `blocks.bin`).
   Then `python3 -I tools/build_streets.py raw` for the street names.

## Honest limits

- OSM still has 10 sub-cities. Lemi Kura (the 11th, from 2020) is not split out yet, so its area shows as part of Bole and Yeka.
- Models are drawn far bigger than real life, like a souvenir map. They stand on the real spot.
- In the crowded centre the round badges lean apart. The needle tips do not move.
- Models were shaped from photos where good free ones exist. AU HQ, Africa Hall, Unity Park, AAU and
  Kazanchis had none, so those are from general knowledge.
- Building outlines only cover what OSM has mapped, so some areas look emptier than they are.
- Some place positions are a best guess (AU HQ, Africa Hall, Kaliti, Akaki, Lafto, Mekanisa, Saris…). The rest were checked against OSM.
- Map data © OpenStreetMap contributors, ODbL.

## Android app

`app/` is a Flutter app. It shows this same map in Android's own WebView, so the phone and the site always match. It uses no pub packages.

- The Gradle task `syncWeb` copies `index.html`, `style.css`, `src/` and `data/` into the APK on every build.
- `MapView.kt` answers `https://addis.app/...` from those files, so ES modules and `fetch()` work.
- three.js and the fonts still come from the web on first run. After that the WebView cache keeps them.
- The phone's back button closes the open card, list or tour first, then leaves the app.

```bash
cd app && flutter build apk --release --split-per-abi --target-platform android-arm64
```

The APK ends up in `app/build/app/outputs/flutter-apk/`.
