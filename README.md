# The Gandhara Trail

Three routes through the Gandharan sites of Khyber Pakhtunkhwa and Taxila, drawn by hand and travelled along the road.

- **The map** is home: three painted routes, joined up into one road. A small map shows where in Khyber Pakhtunkhwa they are. Pick one and you drop down onto its road, while the map shrinks into the corner. Click anywhere on the corner map to go there; "full map", the logo or Esc brings you back. The route's sites are listed bottom right. Pointing at a route on the map lists its sites before you go.
- **The road** is the map's own line, scaled up, and runs through every stop in order. Scroll, drag or use the arrow keys to travel. Milestones carry real distances; stops go from pencil to ink as you arrive, and open their details when clicked.
- **X** starts the route's cinematic tour. **Esc** steps back.

## Running it

```bash
npm install
npm run dev      # start locally
npm test         # road, camera, scenery and map layout
npm run lint
npm run build
npm run images   # rebuild the photo lists after adding files to public/sites
npm run distances  # refresh distances from OpenRouteService (needs a key in .env)
```

## Where things are

| Path | What it does |
|---|---|
| `src/data/` | Routes, sites, legs and tour text. Most content changes happen here |
| `src/road/path.js` | Turns a route's traced legs into one road |
| `src/road/drawRoad.js` | Draws the road, hills, scenery and stops |
| `src/road/chart.js` | Lays out the map |
| `src/components/RoadView.jsx` | The road on screen, with its buttons |
| `src/road/links.js` | The roads that join the routes on the map, and carry on from them |
| `src/data/land.js` | KP's outline for the locator (Natural Earth, public domain) |
| `src/components/RouteMap.jsx` | The map, full size and in the corner |
| `src/components/RouteStops.jsx` | The list of a route's sites |
| `src/components/SitePreview.jsx` | The same list on the full map, for the route pointed at |

The design and plan behind it are in `docs/superpowers/`.
