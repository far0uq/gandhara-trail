# Travel the road: design

Status: approved 2026-12-20
Look and feel reference: `prototypes/road.html` (throwaway code, approved look)

## Why

The route view felt like a generic map app laid over hand-drawn art: stock teardrop pins, boxed icons, a bouncy hover card, and a distance layer that tangled the path. What should come first is **the journey**. It should look sketched, and feel like being there.

## Goals

- Opening any of the three routes puts you on its road, and you scroll to travel it.
- All 19 stops are reached this way, using the existing drawings.
- One pen-drawn map, seen full size or small in the corner.
- Clicking a place opens its details on the right.

## Not goals

- Geographic accuracy on the road. It is an illustration: the traced shape is kept, the bends are exaggerated. Distances shown are always the real ones.
- New site drawings, new site text, or free roaming off the road.

## It has failed if

- It still reads as a map app, or anything bounces.
- Long stretches feel like a chore to scroll.
- Someone who only wants one stop has to scroll past the others to reach it.

## Approaches considered

| | Trade-off |
|---|---|
| A. Sketchbook map, seen from above | Smallest build, but you are still looking at a map |
| **B. Travel the road (chosen)** | Makes the journey something you do. Larger build; the road is drawn in code |
| C. Eye-level scene at every stop | Most immersive, but needs 19 new illustrations |

B was picked, then confirmed by trying a rough Udegram to Saidu Stupa stretch.

## How it works

### 1. The map

The same drawing in two sizes, in the style of the prototype's corner map: a loose route-coloured line, ink dots and handwritten names.

- **Full size** is the home screen, showing all three routes. It replaces the current painted routes and their hover/press video clips. Hovering a route darkens its line; names appear for that route only.
- **Corner size**, bottom left, shows the route you are on, with a dot for your position. Dots are stops: hover for the name, click to go there.
- Choosing a route drops the view down onto its road while the map shrinks into the corner. Clicking the corner map's frame, or Esc, reverses it.
- The route legend and "Book your tickets" stay on the full map. On the road the ticket link stays, moved so it does not collide with the corner map.

### 2. The road

- Scroll, drag (touch) or arrow keys move you forwards and back. Movement eases; it never snaps.
- Each route is one continuous road through its stops in order, in its own colour and ink.
- **Leg lengths are compressed.** Real legs run from 2 km to 113 km, so length on the road grows much more slowly than real distance. Longer legs still feel longer.
- **Milestones carry real kilometres,** at a spacing (1, 5, 10 or 20 km) that gives at most about a dozen per leg. This replaces Toggle Distances.
- Clicking a milestone opens the existing leg panel, so car, bike and walk times are kept.
- Where a route doubles back (Route 3, Barikot to Udegram) the road simply carries on, and the corner map shows the dot retracing its line.

### 3. Arriving at a stop

- A stop shows as faint pencil in the distance, then is brushed in with ink as you near it, with its name and age handwritten below.
- The view climbs to a lookout on approach, so drawings made from above sit naturally.
- Stops alternate sides of the road. Trees keep clear of the view to them.

### 4. Opening a place

- Clicking an inked drawing or its name opens the existing details panel from the right. Clicking one still in pencil takes you to it first.
- On hover the ink darkens slightly and the underline redraws. Nothing scales or bounces.
- While the panel is open the view turns so the drawing stays visible to its left, and travel pauses. Scrolling over the panel scrolls the panel.
- Esc, or a click outside the panel, closes it and leaves you where you were.
- 13 of the 19 sites have no photos. Their panel shows the site's drawing instead of today's blank block.
- The panel takes the sketchbook look: same paper, handwritten title, readable body font for the text.

### 5. The cinematic tour

X still starts it. The narration, pause and timer stay; the camera now travels the road to each stop instead of zooming the old map.

## Constraints

- React, Vite and plain CSS as today. The road is drawn on a canvas with no new library.
- Phones get their own framing: the stop is centred and fully visible, the corner map is a slim strip at the top, and the panel covers the screen.
- Every stop and milestone is reachable by keyboard and named for screen readers.
- With reduced motion set, the lines stop shimmering and travel jumps rather than glides.
- Must stay smooth on an ordinary laptop and a mid-range phone.

## Order of work

1. The road for all three routes, with stops, milestones and the panel on click.
2. The map, full and corner sizes, and the move between them.
3. The tour on the road.
4. Phone layout, keyboard, reduced motion.
5. Remove the old pins, cards, distance layer and clips once nothing uses them.

## From the owner, not blocking

Code-drawn placeholders are used until these exist:

- A few roadside sketches: trees, grass, stones.
- One or two things to pass on the longer legs, such as a river, bridge or village.

## Calls made here, open to correction

- "A full map like this" is read as: the home map is redrawn in the corner map's style.
- Leg lengths are compressed.
- Milestones open the travel-times panel.
- The site list in the bottom right goes, since the corner map does its job.
- The "Askoa rock edicts" label is corrected to "Ashoka Rock Edicts".

## Left to the builder

Exact leg compression, bend shapes, landscape variation per route, easing, and file structure.
