// the panel takes this share of a wide screen, never less than PANEL_MIN, and
// always leaves the map at least MAP_MIN
const PANEL_SHARE = 1.25 / 4;
const PANEL_MIN = 360;
const MAP_MIN = 320;
// on a wide screen the panel is a card set in from the page's edges, as a
// site's card is on the road (.overlay in Overlay.css)
const INSET_X = 30;
const INSET_Y = 26;
// on a phone the panel is a sheet up from the bottom, this much of the height,
// and the map sits above it, below the header strip
const SHEET = 0.48;
const STRIP_H = 76;
// a phone on its side: the panel's share of the width, between SIDE_MIN and
// all but SIDE_MAP_MIN, set in SIDE_INSET from the edges (as .route-panel is
// in RoutePanel.css), and the room the ticket button takes along the foot
const SIDE_SHARE = 0.45;
const SIDE_MIN = 300;
const SIDE_MAP_MIN = 260;
const SIDE_INSET = 10;
const SIDE_FOOT = 56;
// on a wide screen the ticket button stands on the credits band in the
// bottom left (60px on 24px): the map stops above it
const FOOT_ROOM = 84;

/**
 * Where a route's screen puts its panel and its map, in page pixels: the panel
 * a card down the right and the map beside it, clear of the ticket button, or on a phone the panel as a sheet
 * along the bottom and the map above it.
 */
export function paneFor(w, h, strip) {
  if (strip && w > h) {
    // on its side: a card down the right, as on a laptop, the map beside it
    // and above the ticket button in the bottom left
    const width = Math.min(Math.max(SIDE_MIN, w * SIDE_SHARE), w - SIDE_MAP_MIN);
    const left = w - SIDE_INSET - width;
    return {
      panel: { x: left, y: SIDE_INSET, w: width, h: h - SIDE_INSET * 2 },
      map: { x: 0, y: 0, w: left, h: h - SIDE_FOOT, pad: 24 },
    };
  }
  if (strip) {
    const top = h * (1 - SHEET);
    return {
      panel: { x: 0, y: top, w, h: h - top },
      map: { x: 0, y: STRIP_H, w, h: top - STRIP_H, pad: 28 },
    };
  }
  const width = Math.min(
    Math.max(PANEL_MIN, w * PANEL_SHARE),
    Math.max(0, w - MAP_MIN - INSET_X),
  );
  const left = w - INSET_X - width;
  return {
    panel: { x: left, y: INSET_Y, w: width, h: h - INSET_Y * 2 },
    map: { x: 0, y: 0, w: left, h: h - FOOT_ROOM, pad: 64 },
  };
}
