/**
 * Which screen the page shows, and where each key and button leads from it.
 *
 * - landing: the full map with all three routes
 * - route: a route's screen (leaving Immersive view comes back to its own card), the map beside a panel; `site` is the site whose
 *   card is open in the panel, or null for the route's own card
 * - immersive: the 3D road, at `site`, with the cinematic tour playing if
 *   `tour`
 */
export const LANDING = { mode: "landing" };

const onRoute = (route, site = null) => ({ mode: "route", route, site });
const immersive = (route, site, tour = false) => ({ mode: "immersive", route, site, tour });

/** The view after `action`; the same object when nothing changes. */
export function step(view, action) {
  switch (action.type) {
    case "route":
      return view.mode === "landing" || view.mode === "route"
        ? onRoute(action.route)
        : view;
    case "site":
      return view.mode === "route" && view.site !== action.index
        ? onRoute(view.route, action.index)
        : view;
    case "immersive":
      return view.mode === "route" ? immersive(view.route, view.site ?? 0) : view;
    case "tour":
      return view.mode === "route" || view.mode === "immersive"
        ? immersive(view.route, 0, true)
        : view;
    case "reached":
      return view.mode === "immersive" && view.site !== action.index
        ? immersive(view.route, action.index, view.tour)
        : view;
    // ends the tour only if one is playing, so the tour's own end and an Esc
    // pressed in its last moments don't both step back
    case "endTour":
      return view.mode === "immersive" && view.tour ? immersive(view.route, view.site) : view;
    case "map":
      return view.mode === "immersive" ? onRoute(view.route) : view;
    case "back":
      if (view.mode === "immersive")
        return view.tour ? immersive(view.route, view.site) : onRoute(view.route);
      if (view.mode === "route")
        return view.site == null ? LANDING : onRoute(view.route);
      return view;
    case "home":
      return view.mode === "landing" ? view : LANDING;
    default:
      return view;
  }
}
