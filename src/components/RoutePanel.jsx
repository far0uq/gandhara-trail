import { useRef, useState } from "react";
import RouteStops from "./RouteStops";
import SiteOverlay from "./SiteOverlay";
import { DrawnFrame } from "./OverlayPanel";
import ScrollThumb from "./ScrollThumb";
import useMediaQuery from "../hooks/useMediaQuery";
import useSheetDrag from "../hooks/useSheetDrag";
import SiteSteps from "./SiteSteps";
import { ARROW_BACK, ARROW_ON } from "./arrows";
import { siteCard } from "../data/siteCard";
import STORIES from "../data/cinematic.json";
import "./Overlay.css";
import "./RoutePanel.css";

function Arrow({ on }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={on ? ARROW_ON : ARROW_BACK} />
    </svg>
  );
}

/**
 * The left of a route's screen. With no `site` it's the route's card: what the
 * route is, its sites in order, and the ways into the road, and a cross back
 * to the full map (`onClose`). With one, that
 * site's card: its photos and story, a way back to the route, and the sites
 * either side of it.
 */
// a phone, either way up: the panel is a sheet (RoutePanel.css, STRIP in MapView.jsx)
const SHEET = "(max-width: 767px), (max-height: 500px)";
// on the sheet, pull it down from the top of its card to shut it: a site's
// card goes back to the route's, the route's goes back to the map. The rows
// are buttons too, so a pull may start on one
const PULL = { sideways: false, skip: ".scroll-rail", slideOff: true };

function RoutePanel({
  route,
  site,
  isExiting = false,
  pointed,
  onPoint,
  onSite,
  onBack,
  onClose,
  onImmersive,
  onTour,
}) {
  const [scroller, setScroller] = useState(null);
  const panelRef = useRef(null);
  const sheet = useMediaQuery(SHEET);
  useSheetDrag(panelRef, scroller, site == null ? onClose : onBack, sheet, PULL);
  const story = STORIES[route.label];
  const count = route.sites.length;
  // a new card slides in from the side it's headed: into a site, or on to a
  // later one, from the right; back to the route, or to an earlier site, from
  // the left. The first card comes in with the panel itself
  const [shown, setShown] = useState({ site, turn: null });
  if (shown.site !== site) {
    const back = site == null || (shown.site != null && site < shown.site);
    setShown({ site, turn: back ? "is-back" : "is-on" });
  }

  return (
    <aside
      ref={panelRef}
      className={`route-panel${site == null ? "" : " is-site"}${isExiting ? " is-exiting" : ""}`}
      style={{ "--route": route.color }}
      aria-label={site == null ? `${route.label}: ${story.title}` : "Site details"}
    >
      <DrawnFrame />
      {/* the route's own card closes, back to the full map, where a site's
          card on the road does: a site's card here goes back by its arrow */}
      {site == null && (
        <button type="button" className="overlay-close" aria-label="Close the route" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5.6C9 9.4 14.6 14.4 19 19M18.8 4.8C14.4 9.6 9.8 14 5.2 19.2" />
          </svg>
        </button>
      )}
      {/* the card scrolls; a site's way to the sites either side stays put at
          its foot */}
      <div className="route-panel-body">
        <div
          // a new card starts at its top
          key={site ?? "route"}
          ref={setScroller}
          className={`overlay-inner route-panel-inner${shown.turn ? ` ${shown.turn}` : ""}`}
          tabIndex={0}
        >
          {site == null ? (
            // heading at the top, the sites between, the buttons at the foot
            <div className="route-panel-card">
              <div>
                <p className="route-panel-kicker">
                  <span className="route-panel-swatch" />
                  {route.label} · {count} sites
                </p>
                <h2 className="route-panel-title">{story.title}</h2>
                {story.subtitle && <p className="route-panel-sub">{story.subtitle}</p>}
                <hr className="overlay-rule" />
              </div>
              <RouteStops
                route={route}
                column
                current={null}
                pointed={pointed}
                onPoint={onPoint}
                onPick={onSite}
                onOpen={onSite}
              />
              <div>
                <hr className="overlay-rule" />
                <div className="route-panel-actions">
                  <button type="button" className="route-panel-button is-primary" onClick={onImmersive}>
                    Immersive View <span className="route-panel-aside">(3D Road)</span>
                  </button>
                  {/* only while the tour is open (TOUR_OPEN in MapView.jsx) */}
                  {onTour && (
                    <button type="button" className="route-panel-button" onClick={onTour}>
                      Cinematic Tour
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="route-panel-bar">
                <button type="button" className="site-back" onClick={onBack}>
                  <Arrow />
                  {story.title}
                </button>
                <button type="button" className="route-panel-button is-small" onClick={onImmersive}>
                  Immersive View
                </button>
              </div>
              <SiteOverlay key={route.sites[site].id} site={siteCard(route, site)} />
            </>
          )}
        </div>
        <ScrollThumb scroller={scroller} />
      </div>
      {site != null && <SiteSteps route={route} site={site} onSite={onSite} />}
    </aside>
  );
}

export default RoutePanel;
