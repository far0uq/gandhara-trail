# The Gandhara Trail

Three routes through the Gandharan sites of Khyber Pakhtunkhwa and Taxila, drawn by hand and travelled along the road.

- **The map** is home: three painted routes, laid on the real country around them: the Indus, Kabul and Swat rivers, the mountains to the north, and the roads that join the routes up. It isn't to scale, but north is up. Pick one and you drop down onto its road, while the map shrinks into the corner. Click anywhere on the corner map to go there; "full map", the logo or Esc brings you back. The route's sites are listed bottom left.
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
| `src/map/` | Fits real rivers and towns round the routes, and draws the land |
| `src/data/land.js` | Rivers, towns and KP's outline (Natural Earth, public domain) |
| `src/components/RouteMap.jsx` | The map, full size and in the corner |
| `src/components/RouteStops.jsx` | The list of a route's sites |

The design and plan behind it are in `docs/superpowers/`.
