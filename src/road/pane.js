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

/**
 * Where a route's screen puts its panel and its map, in page pixels: the panel
 * a card down the left and the map beside it, or on a phone the panel as a sheet
 * along the bottom and the map above it.
 */
export function paneFor(w, h, strip) {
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
  const right = INSET_X + width;
  return {
    panel: { x: INSET_X, y: INSET_Y, w: width, h: h - INSET_Y * 2 },
    map: { x: right, y: 0, w: w - right, h, pad: 64 },
  };
}
