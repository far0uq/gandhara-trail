# Route Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Picking a route opens a Google-Maps-style route screen (panel on the left, the landing map fitted into the right 2.75/4 with every site pinned); the 3D road becomes an optional "Immersive view".

**Architecture:** A pure view reducer (`src/road/view.js`) decides which screen shows and what Esc does. A pure layout helper (`src/road/pane.js`) gives the map pane and panel boxes. `RouteMap` gains a `screen` mode that carries the route's artwork into the pane (the corner map's own move, onto a bigger box) and shows that route's pins permanently. A new `RoutePanel` holds the route card and the site card, reusing `RouteStops` and `SiteOverlay`. `RoadView` mounts only in Immersive view.

**Tech Stack:** React 19, Vite, plain CSS, node --test, oxlint, playwright-core scripts in the scratchpad for browser checks.

**Spec:** docs/superpowers/specs/2026-12-24-route-screen-design.md

## Global Constraints

- No new libraries.
- Never build into the project's `dist/`; build checks go to `/private/tmp/claude-501/s/733773836452/scratchpad/build`.
- Site content (carousel, counter, panoramas and their fade out, preloaded photos) is reused, not rewritten.
- The map on the route screen is the landing map's own artwork, moved; never a second drawing.
- `RoadView` is not mounted unless the view is Immersive.
- Panel: 1.25/4 of the width, never under 360px; the map pane takes the rest. Phones (the existing `STRIP` query): panel is a bottom sheet about half the height, map above.
- Commits only when the user asks; never stage `.gitignore` or `.claude/`.

## Review Focus

1. Esc while a panorama is open on the site card: closes the panorama only, not the card (PanoramaView already takes Escape; the reducer must not also act).
2. Resizing the window on the route screen: the route refits into the new pane and the pins stay on their dots.
3. Switching routes from a faded route on the route screen while a site card is open: the panel goes to the new route's card, not a site of the old route.
4. Leaving Immersive view mid-tour (Esc): tour ends first, then a second Esc returns to the route screen at the site last reached.
5. A narrow laptop (1100×700): panel at 360px, pins and names readable, nothing under the header or booking button.

---

### Task 1: The view reducer

**Files:**
- Create: `src/road/view.js`
- Test: `src/road/view.test.js`

**Interfaces:**
- Produces: `export const LANDING = { mode: "landing" }` and `export function step(view, action)`. Views: `{ mode: "landing" }`, `{ mode: "route", route: string, site: number | null }`, `{ mode: "immersive", route: string, site: number, tour: boolean }`. Actions: `{ type: "route", route }`, `{ type: "site", index }`, `{ type: "back" }`, `{ type: "immersive" }`, `{ type: "tour" }`, `{ type: "reached", index }`, `{ type: "map" }`. Unknown or inapplicable actions return the same view object.

- [ ] **Step 1: Write the failing tests**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { LANDING, step } from "./view.js";

const route = (site = null) => ({ mode: "route", route: "Route#02", site });
const deep = (site, tour = false) => ({ mode: "immersive", route: "Route#02", site, tour });

test("a route opens on its route card", () => {
  assert.deepEqual(step(LANDING, { type: "route", route: "Route#02" }), route());
});
test("a pin or list item opens its site card", () => {
  assert.deepEqual(step(route(), { type: "site", index: 3 }), route(3));
});
test("another route, picked with a site card open, opens on its own card", () => {
  assert.deepEqual(step(route(3), { type: "route", route: "Route#01" }), { mode: "route", route: "Route#01", site: null });
});
test("Esc steps back one layer at a time", () => {
  assert.deepEqual(step(route(3), { type: "back" }), route());
  assert.deepEqual(step(route(), { type: "back" }), LANDING);
  assert.equal(step(LANDING, { type: "back" }), LANDING);
});
test("Immersive view opens at the open site, or the first", () => {
  assert.deepEqual(step(route(4), { type: "immersive" }), deep(4));
  assert.deepEqual(step(route(), { type: "immersive" }), deep(0));
});
test("travelling in Immersive view keeps track of the site reached", () => {
  assert.deepEqual(step(deep(0), { type: "reached", index: 2 }), deep(2));
});
test("leaving Immersive view returns to that site's card", () => {
  assert.deepEqual(step(deep(2), { type: "map" }), route(2));
  assert.deepEqual(step(deep(2), { type: "back" }), route(2));
});
test("the tour starts from the beginning, and Esc ends it first", () => {
  assert.deepEqual(step(route(5), { type: "tour" }), deep(0, true));
  assert.deepEqual(step(deep(3), { type: "tour" }), deep(0, true));
  assert.deepEqual(step(deep(4, true), { type: "back" }), deep(4));
});
```

- [ ] **Step 2: Run, expect FAIL** — `node --test src/road/view.test.js` → fails with "Cannot find module ... view.js".
- [ ] **Step 3: Implement `step(view, action)` in `src/road/view.js`** as a switch on `action.type`, returning new objects only when the view changes.
- [ ] **Step 4: Run, expect PASS** — `node --test src/road/view.test.js` → `# fail 0`.

### Task 2: The pane layout

**Files:**
- Create: `src/road/pane.js`
- Test: `src/road/pane.test.js`

**Interfaces:**
- Produces: `export function paneFor(w, h, strip)` → `{ panel: { x, y, w, h }, map: { x, y, w, h, pad } }` in page pixels. Desktop: `panel.w = Math.max(360, w * 1.25 / 4)` (but at most `w - 320`), `panel = { x: 0, y: 0, w, h }`, `map = { x: panel.w, y: 0, w: w - panel.w, h, pad: 64 }`. Strip (phones): `panel = { x: 0, y: h * 0.52, w, h: h * 0.48 }`, `map = { x: 0, y: 76, w, h: h * 0.52 - 76, pad: 28 }` (76 clears the header strip).

- [ ] **Step 1: Write the failing tests**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { paneFor } from "./pane.js";

test("on a wide screen the map takes 2.75/4", () => {
  const { panel, map } = paneFor(1600, 900, false);
  assert.equal(panel.w, 500);
  assert.equal(map.x, 500);
  assert.equal(map.w, 1100);
});
test("the panel never gets narrower than 360px", () => {
  assert.equal(paneFor(1100, 700, false).panel.w, 360);
});
test("on a phone the panel is a sheet along the bottom, the map above", () => {
  const { panel, map } = paneFor(390, 844, true);
  assert.equal(panel.w, 390);
  assert.ok(panel.y > 400 && panel.y + panel.h === 844);
  assert.ok(map.y + map.h <= panel.y);
});
```

- [ ] **Step 2: Run, expect FAIL** — `node --test src/road/pane.test.js` → module not found.
- [ ] **Step 3: Implement `paneFor`** with the values above.
- [ ] **Step 4: Run, expect PASS** — `# fail 0`.

### Task 3: RouteMap's route screen mode

**Files:**
- Modify: `src/components/RouteMap.jsx` (props, `box`, `pins`, pin clicks), `src/components/RouteMap.css` (pin counter-scale, faded routes, pins clickable)

**Interfaces:**
- Consumes: `paneFor` (Task 2).
- Produces: new `RouteMap` props `screen: boolean` (route screen when `activeRoute` is set and `screen` is true; corner map when `activeRoute` is set and `screen` is false), `openSite: number | null`, `pointedSite: number | null`, `onPointSite(index | null)`. Existing `onOpenStop(index)` fires on a pin click; `onPickRoute(label)` fires on a faded route's click.

- [ ] **Step 1: Write the browser check** `scratchpad/screen.cjs` (WebKit, 1440×900): opens Route 3 from the legend, waits 2s, then prints `pins` (count of `.map-pin .stops-dot`), the bounding box of the first `.map-pin .stops-dot` (must lie in x ≥ 450), whether `.corner-patch` exists, and page errors.
- [ ] **Step 2: Run, expect FAIL** — `node scratchpad/screen.cjs` → `pins 0` (the corner map shows, no pins).
- [ ] **Step 3: Implement.** When `screen`: `box = paneFor(w, h, strip).map` instead of `cornerBox(...)`; `pins = active's dots` always (other routes' dots excluded); set `--k` on `.map-paths` to the transform's scale and use `scale(calc(1 / (var(--z, 1) * var(--k, 1))))` on `.map-pin` so pins keep their on-screen size; pins get `pointer-events: auto`, `onClick={() => onOpenStop(dot.index)}`, `is-open` when `dot.index === openSite`, `is-pointed` with `pointedSite`, and `onMouseEnter/Leave → onPointSite`. Other routes' paths get class `is-faded` (opacity ~0.35) and keep their click → `onPickRoute`. No `.corner-patch`, `.corner`, zoom ruler or travel marker in screen mode.
- [ ] **Step 4: Run, expect PASS** — `pins 8`, first pin x ≥ 450, `corner-patch false`, `errors []`. Read the screenshot it saves and compare with the landing map at 2×: same pin look.

### Task 4: RoutePanel (route card and site card)

**Files:**
- Create: `src/components/RoutePanel.jsx`, `src/components/RoutePanel.css`
- Modify: `src/components/RouteStops.jsx` (a `column` prop: one column, no `is-here` travel semantics, `onPick` opens the site)

**Interfaces:**
- Consumes: `RouteStops`, `SiteOverlay` (as content; unchanged), `STORIES[route.label]` for title/subtitle, `SITES` for site data.
- Produces: `RoutePanel({ route, site, pointed, onPoint, onSite(index), onBack(), onImmersive(), onTour() })`. Renders an `<aside className="route-panel">` at the `paneFor(...).panel` box. With `site == null`: route name and colour, subtitle, `RouteStops column`, buttons "Immersive view (3D road)" and "Cinematic Tour". With a site: a back arrow, the `SiteOverlay` content for that site (same data shape `openStop` builds today), and previous/next site buttons calling `onSite(index ∓ 1)` (hidden at the ends).

- [ ] **Step 1: Extend `screen.cjs`**: after opening Route 3, print the text of `.route-panel h2`, the count of `.route-panel .stops-item`, then click the third pin and print `.route-panel .site-overlay-title` (or the site title element `SiteOverlay` renders) and whether `.route-panel .site-back` exists.
- [ ] **Step 2: Run, expect FAIL** — `.route-panel` not found.
- [ ] **Step 3: Implement `RoutePanel`** and the `column` variant of `RouteStops`. Panel style follows `.overlay` (paper, drawn frame, inner scroller with the fading scrollbar from `OverlayPanel`), positioned at the panel box, sliding in from the left.
- [ ] **Step 4: Run, expect PASS** — route title printed, `8` items, site title "Jamal Ghari" (site 3 on Route 3), back arrow `true`. Read the screenshot.

### Task 5: MapView wiring with the reducer

**Files:**
- Modify: `src/components/MapView.jsx`, `src/components/MapView.css`

**Interfaces:**
- Consumes: `step`, `LANDING` (Task 1); `RouteMap` screen props (Task 3); `RoutePanel` (Task 4).
- Produces: one `view` state via `useReducer(step, LANDING)`. `focusedRoute` derives from `view.route`; `cinematic` from `view.tour`; `RoadView` mounts only when `view.mode === "immersive"`, with `startStop={view.site}`. `RoadView`'s current stop reports dispatch `{ type: "reached", index }` (use `onTravel` → `nearestStop`, only when the index changes). Esc dispatches `back` unless a panorama is open (it stops propagation already; check `e.defaultPrevented`). X dispatches `tour` in Immersive view. The logo dispatches `back` until landing. In Immersive view a "Map view" hint/button dispatches `map`; the hints read `[esc] - Map view`.

- [ ] **Step 1: Extend `screen.cjs`** to walk: legend → route screen (no `canvas` element: print `canvas count 0`) → pin 3 → "Immersive view" button (canvas count 1, `.stops-item.is-here` is site 3) → Esc (canvas count 0 after 1.5s, panel shows site 3) → Esc (route card) → Esc (landing: `.map-legend` visible). Then route → "Cinematic Tour" (timer reads `1/`).
- [ ] **Step 2: Run, expect FAIL** at the first assertion that needs the reducer (the road mounts on picking a route).
- [ ] **Step 3: Implement** the wiring, removing the old `focusedRoute`/`cinematic`/`startStop` state in favour of the reducer; keep `useExitTransition` for the road's lift-away and the tour's exit.
- [ ] **Step 4: Run, expect PASS**, then `npm test` (all pass) and `npx oxlint src` (no output).

### Task 6: Phones and the review focus

**Files:**
- Modify: `src/components/RoutePanel.css`, `src/components/RouteMap.css`

- [ ] **Step 1: Add phone and narrow-laptop runs to `screen.cjs`**: 390×844 (panel top ≥ 420, map pins above it), 1100×700 (panel width 360, no pin under `.map-header` or `.map-cta`), and a resize from 1440×900 to 1100×700 while on the route screen (first pin still within 3px of its painted dot). Also: open a panorama on a site card and press Esc (panorama closes, site card stays); with site card open, click a faded route (panel shows the new route's card).
- [ ] **Step 2: Run, expect FAIL** on the phone layout (no sheet styles yet).
- [ ] **Step 3: Implement** the sheet styles under the `STRIP` media query and any fixes the other checks surface.
- [ ] **Step 4: Run, expect PASS** on every line; `npm test`; `npx oxlint src`; Firefox run of the same script for errors and a screenshot.
