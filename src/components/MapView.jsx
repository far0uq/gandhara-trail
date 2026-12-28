import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Compass from "./Compass";
import GandharaLogo from "./GandharaLogo";
import RouteMap from "./RouteMap";
import SitePreview from "./SitePreview";
import RoadView from "./RoadView";
import CinematicMode from "./CinematicMode";
import OverlayPanel from "./OverlayPanel";
import SiteSteps from "./SiteSteps";
import ScrollHint from "./ScrollHint";
import useScrollHint from "../hooks/useScrollHint";
import SiteOverlay from "./SiteOverlay";
import PathOverlay from "./PathOverlay";
import RoutePanel from "./RoutePanel";
import { LANDING, step } from "../road/view";
import { roadFor } from "../road/roads";
import { nearestStop } from "../road/travel";
import { siteCard } from "../data/siteCard";
import useExitTransition from "../hooks/useExitTransition";
import useMediaQuery from "../hooks/useMediaQuery";
import { ROUTES } from "../data/routes";
import SEGMENTS from "../data/segments.json";
import STORIES from "../data/cinematic.json";
import "./MapView.css";
import "./Cinematic.css";

function ArrowIcon({ ref }) {
  return (
    <svg
      ref={ref}
      className="map-cta-arrow"
      xmlns="http://www.w3.org/2000/svg"
      width="17"
      height="18"
      viewBox="0 0 17 18"
      fill="none"
    >
      <path
        d="M16.7186 0.983609C16.7096 0.431399 16.2546 -0.00891798 15.7024 0.000134397L6.70357 0.147656C6.15136 0.156709 5.71104 0.611703 5.72009 1.16391C5.72915 1.71612 6.18414 2.15644 6.73635 2.14739L14.7353 2.01626L14.8664 10.0152C14.8755 10.5674 15.3305 11.0077 15.8827 10.9987C16.4349 10.9896 16.8752 10.5346 16.8661 9.9824L16.7186 0.983609ZM0.71875 16.5L1.43735 17.1954L16.4374 1.69542L15.7187 1L15.0001 0.304579L0.000147879 15.8046L0.71875 16.5Z"
        fill="#FCFAE9"
      />
    </svg>
  );
}

// the cinematic tour is shut for now, on every screen: no button for it, no
// key, no hint. Set true to open it again
const TOUR_OPEN = false;

const CTA_LABEL = "Book your tickets";
const CTA_HREF = "https://kparchaeology.gkp.pk/";

// three tiers so each route's map position/scale can be tuned per device
// class: desktop (default), tablet (768-1024px, matches the app's existing
// mobile CSS breakpoint), and phone (<768px, or any screen under 500px tall:
// a phone on its side)
function useBreakpoint() {
  const phone = useMediaQuery("(max-width: 767px), (max-height: 500px)");
  const tablet = useMediaQuery("(max-width: 1024px)");
  return phone ? "mobile" : tablet ? "tablet" : "desktop";
}

// screens too small for the corner map carry it as a strip along the top:
// phones, either way up. Must match the query in MapView.css
const STRIP = "(max-width: 767px), (max-height: 500px)";

// how long the road stays mounted while it lifts away - must cover the map's
// move back to full size in RouteMap.css
const ROAD_EXIT_MS = 900;

// must match --chrome-fade, the credits band's rise in MapView.css
const CREDITS_RISE_MS = 450;
// must match the overlay-slide-out animation in Overlay.css
const OVERLAY_EXIT_MS = 380;
// must match .route-panel.is-exiting in RoutePanel.css
const ROUTE_PANEL_EXIT_MS = 380;

// must match the border transition in Cinematic.css
const CINEMATIC_EXIT_MS = 1300;

// X stays inert until the chrome has finished getting out of the way, and
// again until it has finished coming back
const CINEMATIC_ENTER_LOCK_MS = 550;
const CINEMATIC_EXIT_LOCK_MS = 800;

// how far down the tour lowers the view, as a fraction of its height, to
// leave the sky to the narration
const CINEMATIC_DROP = 0.26;

// places picked on the corner map are reached without delay
const QUICK = { quick: true };

function MapView({ intro = "done" }) {
  const ctaRef = useRef(null);
  const arrowRef = useRef(null);
  const hoverTl = useRef(null);
  const roadRef = useRef(null);
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const breakpoint = useBreakpoint();
  const strip = useMediaQuery(STRIP);

  const [hoveredRoute, setHoveredRoute] = useState(null);
  const [pressedRoute, setPressedRoute] = useState(null);

  // released anywhere, so a route never gets stuck pressed
  useEffect(() => {
    const onUp = () => setPressedRoute(null);
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, []);

  // which screen shows: the full map, a route's screen (its map beside a
  // panel), or Immersive view (the road), and where each key leads from it
  const [view, dispatch] = useReducer(step, LANDING);
  const focusedRoute = view.mode === "landing" ? null : view.route;
  // back on the full map, the ticket button rises with the credits band for
  // as long as that band takes (.map-credits' transition in MapView.css)
  const [, routeLeaving] = useExitTransition(focusedRoute, CREDITS_RISE_MS);
  const activeRoute = ROUTES.find((r) => r.label === focusedRoute);
  const immersive = view.mode === "immersive";
  // the site pointed at on a route's screen: its pin and its row light together
  const [pointedSite, setPointedSite] = useState(null);
  // how far into the full map: 0 whole; 1 (1.3x on) the chrome gets paper behind
  // it; 2 (2x on) a hovered route's sites are pinned on the map, not listed
  const [zoomStage, setZoomStage] = useState(0);
  // the road is only there in Immersive view, and outlives it by one
  // animation so it can lift away instead of vanishing
  const [shownRoute, roadLeaving] = useExitTransition(
    immersive ? view.route : null,
    ROAD_EXIT_MS,
  );
  const focusRoute = ROUTES.find((r) => r.label === shownRoute);
  const focus = focusRoute && { route: focusRoute };
  // a route's panel, closed back to the map, goes the way it came in (into
  // the road it just goes: the road covers it). It keeps the card it had
  const onRouteScreen = view.mode === "route";
  const [panelRoute, panelLeaving] = useExitTransition(
    onRouteScreen ? view.route : null,
    ROUTE_PANEL_EXIT_MS,
  );
  const panelSite = useRef(null);
  if (onRouteScreen) panelSite.current = view.site;
  const panelOf = onRouteScreen ? view.route : panelRoute;
  const panelShown = onRouteScreen || (panelLeaving && view.mode === "landing" && !!panelOf);

  // { type: "site" | "path", data }
  const [overlay, setOverlay] = useState(null);
  // the sites whose panels have been opened: their dots stop calling
  const [seen, setSeen] = useState(() => new Set());
  const [shownOverlay, overlayExiting] = useExitTransition(
    overlay,
    OVERLAY_EXIT_MS,
  );

  // the route currently playing its story, or null
  const cinematic = immersive && view.tour ? view.route : null;
  // "scroll to move" on the road, when nothing else has the screen
  const hint = useScrollHint(immersive, cinematic || overlay);
  // the tour unmounts a beat later than the class comes off, so its words and
  // the border have something to transition back from
  const [shownCinematic, cinematicExiting] = useExitTransition(
    cinematic,
    CINEMATIC_EXIT_MS,
  );
  const cinematicRoute = ROUTES.find((r) => r.label === shownCinematic);

  // bumped on every start so the tour remounts and replays from the top
  const [cinematicRun, setCinematicRun] = useState(0);
  const cinematicLock = useRef(null);

  const lockCinematic = (ms) => {
    clearTimeout(cinematicLock.current);
    cinematicLock.current = setTimeout(() => {
      cinematicLock.current = null;
    }, ms);
  };

  useEffect(() => () => clearTimeout(cinematicLock.current), []);

  // the tour ends where it is, on the road
  const exitCinematic = useCallback(() => dispatch({ type: "endTour" }), []);
  const startTour = () => {
    setOverlay(null);
    setCinematicRun((run) => run + 1);
    dispatch({ type: "tour" });
    lockCinematic(CINEMATIC_ENTER_LOCK_MS);
  };

  // each passage travels to the stop it describes; the opening one waits
  // where the road begins. Returns how long the way there takes
  const handleCinematicBeat = (siteIndex) =>
    (siteIndex == null
      ? roadRef.current?.travelToStart()
      : roadRef.current?.travelTo(siteIndex)) ?? 0;

  // what the tour is telling: which stop, and where its words end on screen
  const [told, setTold] = useState(null);

  const travelFromMap = (go) => {
    setOverlay(null);
    go(roadRef.current);
  };

  // a dot picked on the full map opens its route with that site's card
  const openRoute = (label, stop = null) => {
    setHoveredRoute(null);
    setPointedSite(null);
    dispatch({ type: "route", route: label });
    if (stop != null) dispatch({ type: "site", index: stop });
  };

  const goHome = useCallback(() => {
    setOverlay(null);
    dispatch({ type: "home" });
  }, []);

  // from the road back to the route's screen, at the site last reached
  const toMapView = useCallback(() => {
    setOverlay(null);
    dispatch({ type: "map" });
  }, []);

  // Escape steps back one layer at a time; X starts and stops the tour
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        // a site's panel on the road closes first, the tour before the road
        if (overlay && !cinematic) setOverlay(null);
        else dispatch({ type: "back" });
        return;
      }
      // X starts and stops the tour, on the road
      if (!TOUR_OPEN || e.key.toLowerCase() !== "x" || cinematicLock.current != null) return;
      if (cinematic) {
        exitCinematic();
        lockCinematic(CINEMATIC_EXIT_LOCK_MS);
      } else if (immersive && STORIES[view.route]) {
        startTour();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // where the open panel's left edge rests. offsetLeft ignores the slide-in
  // transform, so this is right from the first frame
  const [panelLeft, setPanelLeft] = useState(null);
  useLayoutEffect(() => {
    if (!shownOverlay) return undefined;
    const measure = () => setPanelLeft(overlayRef.current?.offsetLeft ?? null);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [shownOverlay]);

  // the preview shape is derived from where the two pins sit, so each leg's
  // thumbnail leans the way the real one does
  const buildSegmentPreview = (from, to, colour) => {
    const W = 620;
    const H = 360;
    const pad = 66;
    const dx = to.pin[0] - from.pin[0];
    const dy = to.pin[1] - from.pin[1];
    const lean = Math.max(-1, Math.min(1, dy / (Math.abs(dx) || 1)));
    const x1 = pad;
    const x2 = W - pad;
    const y1 = H / 2 - lean * 85;
    const y2 = H / 2 + lean * 85;
    return {
      color: colour,
      d: `M${x1} ${y1}C${x1 + (x2 - x1) * 0.35} ${y1} ${x1 + (x2 - x1) * 0.65} ${y2} ${x2} ${y2}`,
      from: [x1, y1],
      to: [x2, y2],
    };
  };

  const openLeg = (index) => {
    const { route } = focus;
    const from = route.sites[index];
    const to = route.sites[index + 1];
    const id = `${from.id}--${to.id}`;
    const record = SEGMENTS[id];
    if (!record) return;

    setOverlay({
      type: "path",
      data: {
        ...record,
        id,
        from: { number: index + 1, name: from.name },
        to: { number: index + 2, name: to.name },
        preview: buildSegmentPreview(from, to, route.color),
      },
    });
  };

  // a site's card on a route's screen; its dot stops calling too
  const openSite = (index) => {
    const id = activeRoute.sites[index].id;
    if (!seen.has(id)) setSeen((was) => new Set(was).add(id));
    dispatch({ type: "site", index });
  };

  const openStop = (index) => {
    const site = focus.route.sites[index];
    if (!seen.has(site.id)) setSeen((was) => new Set(was).add(site.id));
    setOverlay({ type: "site", data: siteCard(focus.route, index) });
  };

  const { contextSafe } = useGSAP({ scope: ctaRef });

  const handleEnter = contextSafe(() => {
    hoverTl.current?.kill();
    const letters = ctaRef.current.querySelectorAll(".map-cta-letter");

    hoverTl.current = gsap
      .timeline()
      // text bolds left to right
      .to(letters, {
        fontWeight: 700,
        duration: 0.12,
        stagger: 0.025,
        ease: "none",
      })
      // arrow goes bold
      .to(arrowRef.current, {
        scale: 1.25,
        duration: 0.15,
        ease: "power2.out",
      });
  });

  const handleLeave = contextSafe(() => {
    hoverTl.current?.kill();
    const letters = ctaRef.current.querySelectorAll(".map-cta-letter");

    hoverTl.current = gsap
      .timeline()
      .to(
        letters,
        { fontWeight: 500, duration: 0.15, stagger: 0.015, ease: "none" },
        0,
      )
      .to(arrowRef.current, { rotate: 0, scale: 1, duration: 0.2 }, 0);
  });

  return (
    <div
      className={`map-view${focusedRoute ? " is-route-focused" : ""}${
        routeLeaving ? " is-leaving-route" : ""
      }${
        view.mode === "route" ? " is-route-screen" : ""
      }${immersive ? " is-immersive" : ""}${
        cinematic ? " is-cinematic" : ""
      }${cinematicExiting ? " is-cinematic-exiting" : ""}${
        roadLeaving ? " is-returning" : ""
      }${zoomStage > 0 ? " is-zoomed-in" : ""}${
        intro !== "done" ? ` is-intro-${intro}` : ""
      }`}
      style={{
        // the focused route tints every piece of chrome; back on the full map
        // the token falls back to its default and eases home
        ...(activeRoute ? { "--ink": activeRoute.ink } : {}),
        ...(cinematicRoute
          ? {
              "--vignette": cinematicRoute.vignette,
              "--route-accent": cinematicRoute.color,
            }
          : {}),
      }}
    >
      {focus && (
        <RoadView
          key={focusRoute.label}
          ref={roadRef}
          route={focusRoute}
          startStop={immersive ? view.site : 0}
          locked={!!cinematic}
          leaving={roadLeaving}
          drop={cinematic ? CINEMATIC_DROP : 0}
          tour={cinematic ? told : null}
          panel={
            overlay && panelLeft != null
              ? {
                  left: panelLeft,
                  stop:
                    overlay.type === "site" ? overlay.data.number - 1 : null,
                }
              : null
          }
          onSelectStop={openStop}
          onSelectLeg={openLeg}
          onTravel={(pos) => {
            mapRef.current?.setPosition(pos);
            // keeps track of the site reached, for coming back to the map
            dispatch({ type: "reached", index: nearestStop(roadFor(focusRoute), pos) });
          }}
        />
      )}

      <RouteMap
        ref={mapRef}
        routes={ROUTES}
        breakpoint={breakpoint}
        strip={strip}
        activeRoute={focusedRoute}
        screen={view.mode === "route"}
        openSite={view.mode === "route" ? view.site : null}
        pointedSite={pointedSite}
        onPointSite={setPointedSite}
        touring={!!cinematic}
        hoveredRoute={hoveredRoute}
        pressedRoute={pressedRoute}
        intro={intro}
        inert={!!cinematic || intro !== "done"}
        onHoverRoute={setHoveredRoute}
        onPressRoute={setPressedRoute}
        onPickRoute={openRoute}
        onPickStop={(i) => travelFromMap((road) => road?.travelTo(i, QUICK))}
        onOpenStop={(i) =>
          view.mode === "route" ? openSite(i) : openStop(i)
        }
        onPickPoint={(pos) => travelFromMap((road) => road?.travelToPoint(pos, QUICK))}
        onStep={(dir) => travelFromMap((road) => road?.step(dir, QUICK))}
        onExpand={toMapView}
        onAway={goHome}
        onZoomed={setZoomStage}
        seen={seen}
      />

      <Compass />

      <header className="map-header">
        {/* on a route, the logo is the way home */}
        <button
          type="button"
          className="map-home"
          aria-label="Back to the full map"
          disabled={!focusedRoute}
          onClick={goHome}
        >
          <GandharaLogo />
        </button>
        <h1 className="map-title">The Gandhara Trail</h1>
      </header>

      <div className="map-legend" inert={!!focusedRoute}>
        {ROUTES.map((route) => (
          <button
            type="button"
            className={`route-row${hoveredRoute === route.label ? " is-lit" : ""}`}
            key={route.label}
            style={{ borderColor: route.color }}
            onMouseEnter={() => setHoveredRoute(route.label)}
            onMouseLeave={() => setHoveredRoute(null)}
            onMouseDown={() => setPressedRoute(route.label)}
            onFocus={() => setHoveredRoute(route.label)}
            onBlur={() => setHoveredRoute(null)}
            onClick={() => openRoute(route.label)}
          >
            <span className="route-top">
              <span
                className="route-swatch"
                style={{ background: route.color }}
              />
              <span className="route-label">{route.label}</span>
            </span>
            <span className="route-line" />
          </button>
        ))}
      </div>

      <SitePreview
        routes={ROUTES}
        shown={!focusedRoute && breakpoint === "desktop" && zoomStage < 2 ? hoveredRoute : null}
      />

      <footer className="map-credits" inert={immersive || !!cinematic}>
        <span className="is-long">Designed and developed by Farouq Haider</span>
        <span className="is-long">
          In collaboration with the Directorate of Archaeology &amp; Museums, Khyber
          Pakhtunkhwa
        </span>
        <span className="is-long">Photography courtesy of the Directorate</span>
        {/* narrower screens: the same, on one line that fits them */}
        <span className="is-mid">
          Made by Farouq Haider | Images courtesy of the Directorate of Archaeology &amp;
          Museums, KP
        </span>
        <span className="is-short">Made by Farouq Haider | Images courtesy of the Directorate</span>
      </footer>

      <a
        className="map-cta"
        ref={ctaRef}
        href={CTA_HREF}
        target="_blank"
        rel="noopener noreferrer"
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
      >
        <span className="map-cta-text">
          {[...CTA_LABEL].map((char, i) => (
            <span key={i} className="map-cta-letter">
              {char}
            </span>
          ))}
        </span>
        <ArrowIcon ref={arrowRef} />
      </a>

      {panelShown && (
        <RoutePanel
          key={`panel-${panelOf}`}
          route={ROUTES.find((r) => r.label === panelOf)}
          site={panelSite.current}
          isExiting={!onRouteScreen}
          pointed={pointedSite}
          onPoint={setPointedSite}
          onSite={openSite}
          onBack={() => dispatch({ type: "back" })}
          onClose={goHome}
          onImmersive={() => dispatch({ type: "immersive" })}
          onTour={TOUR_OPEN ? startTour : null}
        />
      )}

      {focus && !roadLeaving && (
        <div className="route-hints">
          <span className="route-hint">
            <span className="route-hint-key">scroll</span> - Travel
          </span>
          <span className="route-hint">
            <span className="route-hint-key">[esc]</span> - Map view
          </span>
          {TOUR_OPEN && (
            <span className="route-hint">
              <span className="route-hint-key">[X]</span> - Cinematic Tour
            </span>
          )}
        </div>
      )}

      {cinematicRoute && (
        <CinematicMode
          key={cinematicRun}
          story={STORIES[shownCinematic]}
          route={cinematicRoute}
          isExiting={cinematicExiting}
          onBeat={handleCinematicBeat}
          onTell={setTold}
          onExit={exitCinematic}
        />
      )}

      {immersive && <ScrollHint shown={hint} />}

      {overlay && (
        <div className="overlay-away" onClick={() => setOverlay(null)} />
      )}

      {shownOverlay && (
        <OverlayPanel
          panelRef={overlayRef}
          isExiting={overlayExiting}
          onClose={() => setOverlay(null)}
          label={
            shownOverlay.type === "site" ? "Site details" : "Path details"
          }
          footer={
            shownOverlay.type === "site" && focus && (
              <SiteSteps
                route={focus.route}
                site={shownOverlay.data.number - 1}
                // on along the road to it, and its card in this one's place
                onSite={(i) => {
                  roadRef.current?.travelTo(i, QUICK);
                  openStop(i);
                }}
              />
            )
          }
        >
          {shownOverlay.type === "site" ? (
            <SiteOverlay key={shownOverlay.data.id} site={shownOverlay.data} />
          ) : (
            <PathOverlay
              key={shownOverlay.data.id}
              segment={shownOverlay.data}
            />
          )}
        </OverlayPanel>
      )}
    </div>
  );
}

export default MapView;
