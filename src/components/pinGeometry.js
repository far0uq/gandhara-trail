// One place for the pin's measurements. MapView reserves headroom for the
// pins when it zooms into a route, RouteDistances keeps its labels clear of
// them and RoutePins places the location cards around them - all three read
// from here. --pin-w in MapView.css must match PIN_WIDTH_RATIO.

// pin width as a fraction of the artwork's width. Phones keep the old size:
// there the route is barely zoomed, so the pin is already only ~18px wide and
// any smaller would be hard to tap.
export const PIN_WIDTH_RATIO = {
  desktop: 0.026,
  tablet: 0.03,
  mobile: 0.04,
};

export const pinWidthRatio = (breakpoint) =>
  PIN_WIDTH_RATIO[breakpoint] ?? PIN_WIDTH_RATIO.desktop;

// the badge SVG's viewBox: an 80-wide balloon on a short stem whose tip is
// the pin's anchor, sitting on the site's dot
export const PIN_VIEW_W = 80;
export const PIN_VIEW_H = 152;
export const PIN_ASPECT = PIN_VIEW_H / PIN_VIEW_W;

// where the balloon's centre sits down the pin, as a fraction of its height
export const PIN_HEAD_CENTRE = 39 / PIN_VIEW_H;
