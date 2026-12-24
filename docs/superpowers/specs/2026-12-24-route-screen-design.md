# Route screen (map + side panel), with the 3D road as "Immersive view"

## Why

Picking a route today drops the visitor straight onto the 3D road. Not every
visitor will find that easy to use, or have a machine that runs it well. A
map with a side panel, like Google Maps, is something everyone already knows.
The 3D road stays, as an optional mode called **Immersive view**.

## Goals

- Picking a route opens a **route screen**: a panel on the left, the map on
  the right.
- The map on the right is the landing page's own drawn map, not a new one.
- Every site on the chosen route shows as a numbered pin with its name, as on
  the landing map at 2× zoom.
- Clicking a pin, or a site in the panel's list, opens that site in the panel.
- The 3D road and the Cinematic Tour are reached from the panel.

## Non-goals

- No change to the landing map itself, the 3D road, the tour, or the site
  content (photos, text, panoramas).
- No new map drawing, tiles or data.

## Anti-goals (a failure even if it works)

- The map on the route screen looks different from the landing map.
- The 3D road loads, or keeps the graphics card busy, while nobody is in
  Immersive view.
- Moving between landing map, route screen and Immersive view feels like
  jumping between separate pages rather than one map moving.

## Approaches considered

1. **Reuse the landing map in a "route screen" mode (chosen).** The corner
   map already carries a route's artwork from the full map onto a box and
   fits it there (`cornerBox`, `fitChart`, `framing` in RouteMap). The route
   screen is the same move onto a much larger box: the right 2.75/4 of the
   screen. It's one map, so every pin, haze, bird and zoom tweak applies to
   both.
2. **A separate map component for the route screen.** Rejected: a second copy
   of the same drawing to keep in step, and the two would drift.
3. **Keep the 3D road loaded behind the route screen.** Rejected: it keeps the
   graphics card busy for nothing, and it's the very part that may not suit
   everyone.

## The design

### Layout (desktop and tablet)

```
┌──────────────┬──────────────────────────────────────────┐
│  panel       │   map: the chosen route fitted here,     │
│  1.25/4 wide │   its sites pinned ① ② ③ with names      │
│              │   other routes faded, still clickable    │
└──────────────┴──────────────────────────────────────────┘
```

- **Panel:** the left 1.25/4 of the screen (about 31%), full height, inside the frame,
  in the site panel's existing style (paper, drawn frame, same type).
- **Map:** the right 2.75/4. The chosen route is fitted into it and drawn in
  full colour. The other two routes stay on the map, faded; clicking one
  switches the route screen to that route.
- **Pins:** every site of the chosen route is pinned, with number and name,
  using the existing 2× pins (`map-pin`), shown all the time rather than only
  at 2×. Clicking a pin opens that site. The site open in the panel has its
  pin marked.
- **Header and booking button** stay where they are now. The credits band
  hides, as on a route today. The zoom ruler and the corner map don't show.

### The panel: route card, then site card

**Route card** (what a route opens on):
- the route's name and colour, and a line or two about it
  (`cinematic.json` already has a title and subtitle per route),
- the numbered list of its sites, with the "km from Site N" notes (the
  existing `RouteStops` list, laid out as a column),
- two buttons: **Immersive view** and **Cinematic Tour**.

**Site card** (a pin or list item clicked):
- the existing site content: photo carousel with its counter, panoramas,
  name, date, number, text (from `SiteOverlay`),
- a back arrow to the route card,
- previous and next site, so a visitor can walk the route without the map.

### Moving between them

- Landing map → route screen: as today, the map carries the route's artwork
  to its new place, now into the right pane instead of the corner.
- **Esc:** site card → route card → landing map. The logo also goes home.
- **Immersive view:** opens the 3D road at the site open in the panel (the
  first site from the route card). The road loads only now. Inside it,
  everything works as it does today: scrolling travels, the corner map, the
  site panels, X for the tour.
- **Leaving Immersive view** (Esc, or a "Map view" button there) returns to
  the route screen with the panel on the site you were last at.
- **Cinematic Tour** from the route card enters Immersive view and starts the
  tour from the beginning. Ending it leaves you in Immersive view, as now.

### Phones

The panel becomes a sheet along the bottom, about half the screen high, with
the map above it, like Google Maps on a phone. The route fits into the space
above the sheet.

## Constraints

- React 19, Vite, plain CSS, no new libraries.
- The site content and its behaviour (carousel, counter, panorama with fade
  out, preloaded photos) are reused, not rewritten.
- Never build into the project's `dist/`.

## My calls (the user can overrule any of these)

- The map on the route screen fits the whole route and doesn't zoom or pan
  in the first version; the route fills the pane, so there's little to zoom
  into. Zoom can be added later with the landing map's own zoom.
- Panel width: 1.25/4 of the screen, but never narrower than about 360px, so
  the photos and text stay readable on smaller laptops (the map gets the
  rest).
- Hovering a pin or a list item lights the other: pin and list row together.
- The Immersive view button names what it is: "Immersive view (3D road)".

## Left to the builder

- Exact timings of the moves, within the feel of today's transitions.
- How the site card's previous and next controls look, in the existing style.
- How the existing site panel component is split so the route screen and
  Immersive view share the content without duplicating it.

## Changes after the first look (2026-12-24)

- The route screen shows the chosen route alone, whole, at 80% of the size that would fill the pane, with the trees and birds of the map around it: no other routes, grey roads or haze. Switching routes goes through the landing map.
- Pins carry their numbers only; the panel lists the names.
- The route card reads: heading, rule, sites, rule, then the Immersive view and Cinematic Tour buttons; the three parts spread from the panel's top to its foot.
- The logo sits in a band across the panel's top; the card scrolls below it.
- Leaving Immersive view or the tour always returns to the route's own card, never a site card.
- On phones the logo stays in the top strip and the booking button moves up beside it, clear of the sheet.
- A click anywhere off the route and its pins goes back to the full map.
- The route's sites call out with the same sonar as on the full map, until opened.
- Cards turn with a slide: into a site, or on to a later one, from the right; back, or to an earlier one, from the left.
- Back on the full map, the ticket button rises with the credits band.
- The route screen's panel wears the road's site card look: a card set in 30px from the left and 26px from top and bottom, with the hand-drawn frame and soft shadow; the map takes the page to its right (paneFor). On phones it stays a sheet along the bottom, with the same frame.
- Cards and the panorama draw their own scroll thumb in place of the browser's: thin and pale, only while scrolled or pointed at, draggable (ScrollThumb).
