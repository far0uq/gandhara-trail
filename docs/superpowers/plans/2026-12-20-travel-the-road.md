# Travel the Road Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the pin-and-card route view with a hand-sketched road you scroll along, for all three routes, with one pen-drawn map seen full size at home and small in the corner.

**Architecture:** Pure modules in `src/road/` turn the traced legs into one road per route (geometry, camera, scenery, travel maths). A canvas renderer draws them, and `RoadView` mounts the canvas with real DOM buttons over the drawings. `SketchMap` draws the map at both sizes. `MapView` keeps owning which route, panel and tour are active. The painted home map keeps working until Task 7 replaces it.

**Tech Stack:** React 19, Vite 8, plain CSS, Canvas 2D, SVG, `node --test` (Node 22, built in).

**Spec:** `docs/superpowers/specs/2026-12-20-travel-the-road-design.md`. Look reference: `prototypes/road.html`. Port its drawing code; don't reinvent the look.

## Global Constraints

- No new dependencies.
- Distances shown are always the real ones from `segments.json`.
- Nothing scales or bounces on hover.
- Every stop and milestone is a named, keyboard-focusable `<button>`.
- `prefers-reduced-motion`: no line shimmer, no camera bob, travel jumps instead of gliding.
- Breakpoints stay: phone below 768px, tablet 768 to 1024px, desktop above.
- Handwriting font: Reenie Beanie, for names, titles and numbers. Body text stays Poppins.
- Work on branch `travel-the-road`. Stage only files named in the task; never `.claude/` or `.gitignore`.

## Review Focus

1. Firefox and some mice report wheel movement in lines, not pixels: one notch should travel a similar distance everywhere. (Task 2)
2. Returning to a backgrounded tab gives one huge time step: travel must settle on its target, never overshoot. (Task 2)
3. A hard flick past either end of a route: stops at the end, and scrolling back responds at once. (Task 2)
4. A site drawing fails to load: the name still appears and still opens the panel. (Task 4)
5. The window is resized while a panel is open: the drawing stays visible beside the panel. (Task 5)

## Shared numbers

| Name | Value | Why |
|---|---|---|
| `legLength(km)` | `60 + 24 * Math.sqrt(km)` | 2 km is 94 units, 113 km is 315 |
| `LOOK` | 37 | how far short of a stop the traveller halts |
| `LEAD_IN` | 45 | road travelled before the first stop |
| `STOP_OFFSET` | 13.7 | stop's distance from the centreline |
| `MAX_TURN` | 0.02 rad per unit | stops the Route 3 double-back whipping the view round |
| Wheel | 8px per unit | Route 3 is about 9,500px of scrolling |

---

### Task 1: Roads from the traced legs

**Files:**
- Create: `src/data/routes.js`, `src/road/path.js`, `src/road/path.test.js`
- Modify: `src/components/MapView.jsx` (import `ROUTES` from the new file), `package.json` (script `"test": "node --test \"src/**/*.test.js\""`)

**Interfaces:**
- Produces: `ROUTES` (moved unchanged, except "Askoa rock edicts" becomes "Ashoka Rock Edicts"); `legLength(km): number`; `milestoneStep(km): 1|5|10|20`; constants `LOOK`, `LEAD_IN`, `STOP_OFFSET`; and
  `buildRoad(sites, legs, segments)` returning
  `{ length, min, max, stops: [{ id, index, s, side: -1|1, x, z }], legs: [{ index, key, km, from, to }], milestones: [{ leg, km, s, x, z }], at(s): [x, z], heading(s): radians, beside(s, off): [x, z], chartAt(s): [u, v] }`

Positive `off` is right of travel. `min = stops[0].s - LOOK - LEAD_IN`; `max = last.s - LOOK`; `stops[0].s = LOOK`. `at` and `beside` work from `min - 30` to `last.s + 200`.

- [ ] **Step 1: Write the failing tests**, loading the JSON with `readFileSync`

```js
for (const route of ROUTES) {
  const road = buildRoad(route.sites, LEGS, SEGMENTS);
  test(`${route.label}: one stop per site, in order, sides alternating`, () => {
    assert.deepEqual(road.stops.map((s) => s.id), route.sites.map((s) => s.id));
    road.stops.forEach((s, i) => assert.equal(s.side, i % 2 ? 1 : -1));
  });
  test(`${route.label}: never turns faster than MAX_TURN`, () => {
    for (let s = road.min; s < road.max + 100; s++)
      assert.ok(Math.abs(road.heading(s + 1) - road.heading(s)) <= 0.0201);
  });
  test(`${route.label}: is continuous and unit speed`, () => {
    for (let s = road.min; s < road.max; s++) {
      const [a, b] = [road.at(s), road.at(s + 1)];
      assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 1) < 0.05);
    }
  });
  test(`${route.label}: the chart lands on each stop's pin`, () => {
    road.stops.forEach((stop, i) => {
      const [u, v] = road.chartAt(stop.s), [pu, pv] = route.sites[i].pin;
      assert.ok(Math.hypot(u - pu, v - pv) < 0.02);
    });
  });
  test(`${route.label}: milestones are real km, at most 12 a leg`, () => {
    road.legs.forEach((leg) => {
      const own = road.milestones.filter((m) => m.leg === leg.index);
      assert.ok(own.length <= 12);
      own.forEach((m) => assert.ok(m.km > 0 && m.km < leg.km && m.s > leg.from && m.s < leg.to));
    });
  });
}
test("milestone spacing", () => {
  assert.deepEqual([2, 10, 13, 16, 42, 113].map(milestoneStep), [1, 1, 1, 5, 5, 10]);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `path.js`.** Per leg, resample the trace by arc length into headings (chart y points down, so `z = -y`), unwrap them, and stretch to `legLength(km)`. Over the whole route: Gaussian-smooth the headings (sigma 18 units), add bends of `0.28 * sin(s * 0.05) + 0.2 * sin(s * 0.021 + 1)` radians, clamp the change per unit to `MAX_TURN`, then integrate to positions in a 1-unit table and interpolate. Headings hold constant beyond both ends. `chartAt` walks the unsmoothed trace. Milestones sit 3.1 units right of the centreline, stops at `side * STOP_OFFSET`.
- [ ] **Step 4:** Run `npm test` (expected: PASS) and `npm run build` (expected: succeeds).
- [ ] **Step 5: Commit** `feat: build a travellable road from each route's traced legs`

---

### Task 2: Camera and travel maths

**Files:**
- Create: `src/road/camera.js`, `src/road/travel.js`, `src/road/camera.test.js`, `src/road/travel.test.js`

**Interfaces:**
- Consumes: `buildRoad`, `LOOK`
- Produces, in `camera.js`:
  - `lookout(road, pos): 0..1`, which is 1 when halted at a stop and 0 midway along a leg
  - `cameraAt(road, pos, { w, h, altitude = 0, shift = 0, drop = 0, bob = true }): cam` with `{ pos, x, z, fx, fz, yaw, h, horizon, focal, cx }`
  - `toView(cam, x, z): [X, Z]`, `project(cam, X, Y, Z): [px, py]`
  - `panelShift(stopX, w, panelLeft): number`, the shift that centres a stop in the space left of a panel
- Produces, in `travel.js`: `clampPos(road, pos)`, `wheelToUnits({ deltaY, deltaMode }, viewH)`, `ease(pos, target, dt)`, `tripMs(distance)`, `neighbourStop(road, pos, dir): index`

- [ ] **Step 1: Write the failing tests**

```js
test("a halted traveller sees the stop in front, on its own side", () => {
  road.stops.forEach((stop) => {
    const cam = cameraAt(road, stop.s - LOOK, { w: 1440, h: 900, bob: false });
    const [X, Z] = toView(cam, stop.x, stop.z);
    assert.ok(Z > 20 && Z < 50);
    assert.equal(Math.sign(X), stop.side);
    assert.equal(lookout(road, stop.s - LOOK), 1);
  });
});
test("phones centre the stop", () => {
  const cam = cameraAt(road, road.stops[1].s - LOOK, { w: 390, h: 844, bob: false });
  const [X, Z] = toView(cam, road.stops[1].x, road.stops[1].z);
  assert.ok(Math.abs(project(cam, X, 0, Z)[0] - 195) < 12);
});
test("an open panel leaves the stop centred in the space beside it", () => {
  for (const [w, left] of [[1440, 890], [1100, 630], [800, 310]])
    assert.ok(Math.abs(w * 0.7 + panelShift(w * 0.7, w, left) - left / 2) < 1);
});
test("wheel lines and pixels travel alike", () => {
  const px = wheelToUnits({ deltaY: 100, deltaMode: 0 }, 900);
  const lines = wheelToUnits({ deltaY: 3, deltaMode: 1 }, 900);
  assert.equal(px, 12.5);
  assert.ok(lines / px > 0.4 && lines / px < 1.5);
});
test("a 30 second frame settles without overshooting", () => {
  assert.ok(Math.abs(ease(0, 100, 30) - 100) < 0.01);
  assert.ok(ease(0, 100, 30) <= 100);
});
test("flicking past the end clamps", () => {
  assert.equal(clampPos(road, 1e6), road.max);
  assert.equal(clampPos(road, -1e6), road.min);
});
test("trips to far stops stay short", () => {
  assert.ok(tripMs(1200) <= 2400 && tripMs(90) >= 600);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new files FAIL.
- [ ] **Step 3: Implement.** Port `aim`, `view` and `proj` from the prototype: eye height `3 + lookout * 8.5 + altitude`; horizon `h * (0.45 - lookout * 0.17) + drop`; aim at a point 24 units ahead. Focal length is `min(h * 0.95, w * 0.85)`, or `min(h * 0.95, w * 1.35)` below 768px, where `cx` also moves by `-lookout * (stop's projected offset)`. Lookout rises over the 40 units before a halt and falls over the 34 after. `ease` is `pos + (target - pos) * (1 - exp(-dt * 4.5))`. One wheel line is 24px.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add the road camera and travel maths`

---

### Task 3: Roadside scenery

**Files:**
- Create: `src/road/scenery.js`, `src/road/scenery.test.js`

**Interfaces:**
- Consumes: `buildRoad` result
- Produces: `buildScenery(road, routeIndex): [{ type, s, x, z, seed, size }]` sorted by `s`, where `type` is `tuft | stone | tree | poplar | house | river`. Same input gives the same output.

- [ ] **Step 1: Write the failing tests**

```js
const tall = (t) => ["tree", "poplar", "house"].includes(t.type);
test("nothing tall stands on any part of the road", () => {
  for (const t of things.filter(tall))
    for (let s = road.min; s < road.max + 100; s += 2) {
      const [x, z] = road.at(s);
      assert.ok(Math.hypot(t.x - x, t.z - z) >= 6);
    }
});
test("nothing tall blocks the view of a stop", () => {
  for (const stop of road.stops)
    for (const t of things.filter(tall)) {
      const ahead = t.s > stop.s - 42 && t.s < stop.s + 12;
      const off = signedOffset(road, t);
      assert.ok(!(ahead && Math.sign(off) === stop.side && Math.abs(off) < 34));
    }
});
test("every leg of 28 km or more has something to pass", () => {
  for (const leg of road.legs.filter((l) => l.km >= 28))
    assert.ok(things.some((t) => ["river", "house"].includes(t.type) && t.s > leg.from && t.s < leg.to));
});
test("is repeatable", () => assert.deepEqual(buildScenery(road, 2), buildScenery(road, 2)));
```

`signedOffset` is a test helper: the offset from `road.at(t.s)` along the right-hand normal.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use the prototype's hash and spread, at about 2 items per unit of road. Long legs alternate a river (crosses at the leg's midpoint, road passes over on a plank bridge) and a village (5 to 8 houses, 10 to 30 units out). Mix per route, as tree / poplar shares of the non-tuft items: Route 1 `0.7 / 0.1`, Route 2 `0.2 / 0.2` with the rest stones (drier towards Khyber), Route 3 `0.3 / 0.5`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: lay out roadside scenery for each route`

---

### Task 4: Draw and travel the road in the app

**Files:**
- Create: `src/road/pen.js`, `src/road/drawRoad.js`, `src/road/siteArt.js`, `src/components/RoadView.jsx`, `src/components/RoadView.css`, `src/hooks/useTravel.js`
- Modify: `src/components/MapView.jsx`, `index.html` (add Reenie Beanie to the Google Fonts link)

**Interfaces:**
- Consumes: everything from Tasks 1 to 3
- Produces:
  - `drawRoad(ctx, { cam, road, scenery, art, colour, ink, boil, inked })`
  - `loadArt(src): Promise<{ paper, pencil, ink, box } | null>`, resolving to `null` on failure
  - `<RoadView ref route panelOpen panelLeft onSelectStop(index) onSelectLeg(index) onTravel(pos) altitude drop />`, with ref methods `travelTo(index)`, `travelToStart()` and `nudge(units)`
  - `useTravel({ road, locked }): { posRef, travelTo(pos), nudge(units) }`

- [ ] **Step 1: Port the renderer** from the prototype, split as: `pen.js` (noise, wobbly strokes, smooth fills), `siteArt.js` (crop, torn edge, pencil layer, brush-in), `drawRoad.js` (hills, road, scenery, stops). Take `colour` and `ink` as arguments instead of the fixed reds. Draw only scenery with `s` from `cam.pos - 10` to `cam.pos + 190`, so a nearby loop of road never shows through. Add the `house` and `river` drawings in the same pen.
- [ ] **Step 2: Build `useTravel`.** Wheel (ignored when `ctrlKey` is set, for pinch zoom), one-finger vertical drag, Up/Down for 12 units, Left/Right for the neighbouring stop, Home/End. `locked` ignores all of it. `travelTo` glides for `tripMs`; with reduced motion it jumps.
- [ ] **Step 3: Build `RoadView`.** A canvas at up to 2x pixel density, plus one transparent `<button>` per visible stop and milestone, placed each frame over its drawing by ref (no React state per frame). Clicking a stop more than 4 units from its halt point travels there; otherwise it calls `onSelectStop`. On hover or focus the ink darkens and the underline redraws. If art is `null`, draw only the name and keep the button. Stop the frame loop while `document.hidden`.
- [ ] **Step 4: Wire into `MapView`.** When `focusedRoute` is set, render `RoadView` in place of the zoomed painted route, pins and distances. Remove the distance toggle and site list. `onSelectStop` calls `handlePinSelect`; `onSelectLeg` calls `handleSegmentSelect`. Entering a route starts at `road.min` and glides to the first stop. Opening a panel sets `locked`.
- [ ] **Step 5: Check in the browser** at 1440x900, for each route: scroll from end to end.
  Expected: every stop goes from pencil to ink, names match `routes.js`, no console errors, and Route 3 turns back smoothly after Barikot.
- [ ] **Step 6: Check a failed drawing.** Block `Saidu_Stupa_Icon.png` in the browser and travel to it. Expected: "Saidu Stupa" still appears and opens its panel.
- [ ] **Step 7:** Run `npm test && npm run lint && npm run build`. Expected: all pass.
- [ ] **Step 8: Commit** `feat: travel each route along a sketched road`

---

### Task 5: Panels beside the road

**Files:**
- Modify: `src/components/SiteOverlay.jsx`, `PathOverlay.jsx`, `Overlay.css`, `RoadView.jsx`, `MapView.jsx`

**Interfaces:**
- Consumes: `panelShift`, `RoadView` props `panelOpen` and `panelLeft`
- Produces: overlay site data gains `icon: string`

- [ ] **Step 1: Keep the drawing in view.** `MapView` measures the panel's resting left edge from its computed width and `right` (its slide-in transform must not affect it), on open and on every resize, and passes `panelLeft`. `RoadView` eases the camera `shift` to `panelShift(...)`, and back to 0 on close. Below 768px there is no shift.
- [ ] **Step 2: Closing.** Esc, or a click anywhere outside the panel, closes it and leaves `pos` unchanged. That click must not also open something else. Scrolling over the panel scrolls only the panel.
- [ ] **Step 3: Photos.** When a site has no usable photo, show `site.icon` on paper in the media area with `alt` set to the site's name, instead of the blank block.
- [ ] **Step 4: Sketchbook look.** Paper `#fdf9e3`, a wobbly ink border (an inline SVG path) instead of the 2px box and hard shadow, Reenie Beanie for name, number and distance, Poppins for descriptions at no less than 16px. The leg preview uses the corner map's line style.
- [ ] **Step 5: Check in the browser.** Open a left-side stop, a right-side stop and a milestone at 1440, 1100 and 800px wide, then resize from 1440 to 800 with the panel open. Expected: the whole drawing stays visible beside the panel each time.
- [ ] **Step 6:** Run `npm test && npm run lint && npm run build`. Expected: pass.
- [ ] **Step 7: Commit** `feat: open site and leg panels beside the road`

---

### Task 6: The corner map

**Files:**
- Create: `src/road/chart.js`, `src/road/chart.test.js`, `src/components/SketchMap.jsx`, `src/components/SketchMap.css`
- Modify: `src/components/MapView.jsx`, `MapView.css`

**Interfaces:**
- Consumes: `road.chartAt`, `ROUTES`, `RoadView` ref and `onTravel`
- Produces:
  - `mapPoint(route, [u, v], breakpoint): [x, y]` in a frame of 1440x900 desktop, 820x1180 tablet, 390x844 phone
  - `fitChart(points, w, h, pad): { scale, tx, ty }`
  - `placeNames(stops: [{ x, y, w, h }]): [{ x, y }]`
  - `<SketchMap size="full"|"corner" routes activeRoute position onPickRoute(label) onPickStop(index) onExpand />`

- [ ] **Step 1: Write the failing tests**

```js
test("matches where the painted map puts Taxila Museum", () => {
  const [x, y] = mapPoint(ROUTES[0], ROUTES[0].sites[0].pin, "desktop");
  assert.ok(Math.abs(x - 711) < 3 && Math.abs(y - 585) < 3);
});
test("names never overlap each other", () => {
  for (const route of ROUTES) assert.equal(countOverlaps(placeNames(stopsOf(route))), 0);
});
test("a tall route still fits the corner", () => {
  const f = fitChart(chartPoints(ROUTES[2]), 240, 150, 12);
  for (const [x, y] of chartPoints(ROUTES[2]).map((p) => apply(f, p)))
    assert.ok(x >= 11 && x <= 229 && y >= 11 && y <= 139);
});
```

`countOverlaps`, `stopsOf` (widths estimated at 11px a character, 30px high), `chartPoints` and `apply` are test helpers.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement `chart.js`.** `mapPoint` reproduces today's `offset`, `offsetTablet` and `offsetMobile` transforms about the frame's centre, with art drawn at full frame width and a 977:648 ratio. `placeNames` tries below, above, right, then left of each dot and takes the first that is clear.
- [ ] **Step 4: Build `SketchMap` at corner size:** 240x150, bottom left, with the route line, a dot button per stop (name on hover and focus), and an ink marker at `chartAt(pos + LOOK)` updated by ref. A visible "full map" button above it calls `onExpand`. Clicking a dot calls `travelTo`.
- [ ] **Step 5:** Move "Book your tickets" to the top right on the road, with the Esc and X hints beneath it. Expected: nothing overlaps at 1440, 1024 and 800px wide.
- [ ] **Step 6:** Run `npm test && npm run lint && npm run build`. Expected: pass.
- [ ] **Step 7: Commit** `feat: add the corner map to the road`

---

### Task 7: The full map and the drop onto the road

**Files:**
- Modify: `SketchMap.jsx`, `SketchMap.css`, `MapView.jsx`, `MapView.css`, `LoadingScreen.jsx`

**Interfaces:**
- Consumes: `SketchMap`, and `RoadView`'s `altitude` prop

- [ ] **Step 1: Build `SketchMap` at full size:** all three routes on the existing map paper, route-coloured lines 16 units wide with a loose second pass, ink dots. Hovering or focusing a route darkens its line, shows that route's names only, and bolds its legend entry; hovering a legend entry does the same. Each route has one wide invisible hit path, labelled for screen readers, that opens with click or Enter.
- [ ] **Step 2: Replace the painted map** in `MapView`: the route images, clips, alpha hit-testing and zoom measuring are no longer rendered or run. The intro draws the three lines in, one after another. `LoadingScreen` now waits for `/Map_Background.png` and the 19 site drawings.
- [ ] **Step 3: The drop.** Over 900ms the chosen route's line moves and scales to its exact corner position, the other routes fade, and the road fades in with `altitude` easing from 40 to 0. Esc or "full map" runs it backwards. It must reverse cleanly from any midpoint. With reduced motion, cross-fade over 150ms.
- [ ] **Step 4: Check in the browser.** For each route: open, press Esc halfway, open again, then press Esc five times quickly. Expected: it always ends on either the full map or the road, with no leftover layers.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: pass.
- [ ] **Step 6: Commit** `feat: redraw the home map in pen and drop from it onto the road`

---

### Task 8: The tour travels the road

**Files:**
- Modify: `CinematicMode.jsx`, `Cinematic.css`, `MapView.jsx`

**Interfaces:**
- Consumes: `RoadView` ref methods, and `drop`

- [ ] **Step 1:** `onBeat(index)` calls `travelTo(index)`; the opening passage calls `travelToStart()`. Remove the end-of-tour `onBeat(null)`, so the tour finishes at the last stop. Travel is locked to the visitor during the tour.
- [ ] **Step 2:** While touring, set `drop` to 26% of the frame height so the drawing sits below the narration. Remove the site icon from the caption, since the drawing itself is on screen.
- [ ] **Step 3:** Point the pause greying and other `.map-paths` / `.map-pins` rules in `Cinematic.css` at the road canvas.
- [ ] **Step 4: Check in the browser** that each route's full tour runs: play, pause, previous, jump, and X to leave. Expected: text never covers a drawing at 1440x900 or 390x844, and leaving returns scroll control at the same spot.
- [ ] **Step 5:** Run `npm run lint && npm run build`. Expected: pass.
- [ ] **Step 6: Commit** `feat: take the cinematic tour along the road`

---

### Task 9: Phones, keyboard, reduced motion and speed

**Files:**
- Modify: `RoadView.jsx`, `RoadView.css`, `SketchMap.css`, `Overlay.css`, `MapView.css`

- [ ] **Step 1: Phone.** The corner map becomes a strip across the top, at most 84px tall; the panel fills the screen with a visible close button; targets are at least 44px. Check at 390x844: each stop is fully visible and nothing overlaps.
- [ ] **Step 2: Keyboard.** Using only Tab, Enter, arrows and Esc: open a route, reach its last stop, open and close its panel. Expected: focus is always visible, moves into the panel on open and returns to the stop on close.
- [ ] **Step 3: Reduced motion.** Emulate it. Expected: lines are still, and travel and the drop don't glide.
- [ ] **Step 4: Speed.** Average draw time over a full Route 3 trip. Expected: under 8ms a frame at 1440x900, and under 16ms with 4x CPU throttling at 390x844. If over, cut distant tufts first.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: pass.
- [ ] **Step 6: Commit** `feat: fit the road to phones, keyboards and reduced motion`

---

### Task 10: Remove what nothing uses

**Files:**
- Delete: `RoutePins.jsx`, `RouteDistances.jsx`, `pinGeometry.js`, `pinIcons.js`, `public/paths/route-01`, `route-02` and `route-03`, `prototypes/road.html`
- Modify: `MapView.jsx`, `MapView.css`, `Cinematic.css`, `routes.js` (drop `idle`, `dashless`, `zoomBoost`, clip paths and `iconSide`), `README.md`

- [ ] **Step 1:** For each file, search `src`, `scripts` and `index.html` for references. Expected: none, then delete it. The painted routes stay recoverable from git history.
- [ ] **Step 2:** Remove the matching CSS rules and update the README's description of the map and route view.
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build`, then go through home, road, panel and tour once. Expected: no 404s and no console errors.
- [ ] **Step 4: Commit** `refactor: remove the painted routes, pins and distance layer`
