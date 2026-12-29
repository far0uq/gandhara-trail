import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import LEGS from "../data/legs.json";
import { artPoint, artTransform, chartPoints, dotsOnPage, fitChart, framing, pickOnChart } from "../road/chart";
import { LOOK } from "../road/path";
import { roadFor } from "../road/roads";
import useRouteClips from "../hooks/useRouteClips";
import useRouteHitTest from "../hooks/useRouteHitTest";
import { nearestStop } from "../road/travel";
import { prefersStill } from "../hooks/useTravel";
import useMapZoom, { BACKED_FROM, NAMES_FROM, PINS_FROM } from "../hooks/useMapZoom";
import SEGMENTS from "../data/segments.json";
import { siteNote } from "../road/notes";
import { clamp } from "../road/camera";
import { paneFor } from "../road/pane";
import Meadow from "./Meadow";
import Birds from "./Birds";
import RouteLinks from "./RouteLinks";
import RoutePath from "./RoutePath";
import RouteStops from "./RouteStops";
import { ARROW_BACK, ARROW_ON } from "./arrows";
import "./RouteStops.css";
import "./RouteMap.css";
import { SEEN_BEFORE } from "../introSeen";

/**
 * The corner's box: top right on the road, bottom left on a tour, or a strip
 * across the top of small screens. There a tour moves it bottom right,
 * beside its controls.
 */
// the intro. Each route sweeps in (DRAW_S long, GAP_S after the one before:
// route-draw in RouteMap.css), then all three rise together for as long as
// the hover clip runs (1.03s), and the grey roads grow (LINKS_MS long) as
// they settle back
// the pace of a first visit, unhurried; on every visit after, quicker
const DRAW_S = SEEN_BEFORE ? 0.7 : 0.85;
const GAP_S = SEEN_BEFORE ? 0.28 : 0.34;
const RISE_AT = Math.round((0.05 + 2 * GAP_S + DRAW_S) * 1000) + 20;
const RISE_MS = 1050;
const LINKS_AT = RISE_AT + RISE_MS + (SEEN_BEFORE ? -150 : 200);
const LINKS_MS = SEEN_BEFORE ? 760 : 900;
// a phone's is shorter: no rise, and the grey roads grow with the routes
const STRIP_LINKS_AT = 150;
const STRIP_LINKS_MS = 1150;

function cornerBox(strip, touring, w, h) {
  if (strip && touring) {
    // bottom right, just above the row of buttons, wide enough to read
    const width = Math.min(w - 40, 130);
    return { x: w - width - 18, y: h - 160, w: width, h: 62, pad: 8 };
  }
  if (strip) {
    // top right, small, with its arrows either side; the way back to the
    // map sits level with it on the left
    const width = Math.min(w - 250, 140);
    return { x: w - width - 50, y: 10, w: width, h: 54, pad: 8 };
  }
  const size = { w: 240, h: 150, pad: 16 };
  // the bottom left is the ticket button's, as on every screen; on a tour
  // there's no ticket button and the top right is the way out
  if (touring) return { x: 26, y: h - size.h - 22, ...size };
  return { x: w - size.w - 30, y: 40, ...size };
}

// on a route's screen the route is fitted, whole, short of the pane's top, so
// the numbered pins standing up off its dots (and the booking button over the
// top on a laptop) have room; then drawn at ROUTE_SIZE of that, so the trees
// and birds around it show
const ROUTE_SIZE = 0.8;
const fitRoom = (pane, strip) => {
  const top = strip ? 34 : 70;
  const [w, h] = [pane.w, Math.max(120, pane.h - top)];
  const [sw, sh] = [w * ROUTE_SIZE, h * ROUTE_SIZE];
  return { ...pane, x: pane.x + (w - sw) / 2, y: pane.y + top + (h - sh) / 2, w: sw, h: sh };
};

// how near a dot the pointer must be to name it, in px, and the zooms the
// switch goes straight to
const DOT_REACH = 16;
const ZOOMS = [1, 1.5, 2];
// how long the pins take to fold away: each a beat after the next, and the
// last one's own fold (the .map-pins.is-leaving timings in RouteMap.css)
const PIN_OUT_MS = (count) => Math.max(0, count - 1) * 30 + 340;
// the ruler's ticks from 1× to 2×: long ones at each step, short between
const TICKS = 16;

/** The CSS for where a route's artwork goes. */
const placed = (frame, w, h) => {
  const { scale, tx, ty } = artTransform(frame, w, h);
  return `translate(${tx}px, ${ty}px) scale(${scale})`;
};

/**
 * The painted map. With no `activeRoute` it fills the screen with all three
 * routes; with one, that same artwork slides and shrinks into the corner and
 * marks where the traveller is. Clicking anywhere on the corner map calls
 * `onPickPoint` with that place on the road; only its "map view" link calls
 * `onExpand`. While `touring` it's only there to follow along on: no names, no
 * links. With `screen` the route goes not to the corner but to the right of a
 * route's screen, every one of its sites pinned with its name: `openSite` is
 * the one open in the panel, `pointedSite` the one pointed at; a click
 * anywhere but the route and its pins calls `onAway`.
 */
function RouteMap({
  ref,
  routes,
  breakpoint,
  strip,
  activeRoute,
  screen = false,
  openSite = null,
  pointedSite = null,
  onPointSite,
  touring,
  hoveredRoute,
  pressedRoute,
  intro,
  inert,
  onHoverRoute,
  onPressRoute,
  onPickRoute,
  onPickStop,
  onOpenStop,
  onPickPoint,
  onStep,
  onExpand,
  onAway,
  onZoomed,
  seen,
}) {
  const boxRef = useRef(null);
  const markerRef = useRef(null);
  const images = useRef({});
  const travelled = useRef(0);
  // the site the traveller is nearest, and the one being pointed at
  const [current, setCurrent] = useState(0);
  const [pointed, setPointed] = useState(null);
  const [size, setSize] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));

  useEffect(() => {
    const box = boxRef.current;
    const watcher = new ResizeObserver(() =>
      setSize({ w: box.clientWidth, h: box.clientHeight }),
    );
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  // the routes draw themselves in one by one, then the roads joining them.
  // Opening a route before that's finished brings it all in at once
  // (on a phone, quicker: see STRIP_LINKS_AT)
  const [drawn, setDrawn] = useState(false);
  const onDrawn = useCallback(() => setDrawn(true), []);
  if (activeRoute && !drawn) setDrawn(true);
  const phase = drawn ? "done" : intro === "hold" ? "hold" : "draw";

  // as soon as the routes have drawn themselves in, they all rise together
  // as if pointed at and settle back, and only then do the grey roads grow
  const [showing, setShowing] = useState(false);
  // the haze toward the horizon comes in with the grey roads
  const [hazed, setHazed] = useState(false);
  const still = prefersStill();
  const hazy = hazed || phase === "done" || (still && phase === "draw");
  useEffect(() => {
    if (phase !== "draw" || still) return undefined;
    const timers = strip
      ? [setTimeout(() => setHazed(true), STRIP_LINKS_AT)]
      : [
          setTimeout(() => setShowing(true), RISE_AT),
          setTimeout(() => setShowing(false), RISE_AT + RISE_MS),
          setTimeout(() => setHazed(true), LINKS_AT),
        ];
    return () => {
      timers.forEach(clearTimeout);
      setShowing(false);
    };
  }, [phase, still, strip]);

  const zoomRef = useRef(null);
  const edgesRef = useRef([]);
  const [named, setNamed] = useState(null);
  const clips = useRouteClips();
  const routeAt = useRouteHitTest(images);

  const { w, h } = size;
  const dots = useMemo(
    () =>
      routes.flatMap((route) =>
        dotsOnPage(route, breakpoint, w, h).map((dot, i) => ({
          ...dot, route, index: i, name: route.sites[i].name,
        })),
      ),
    [routes, breakpoint, w, h],
  );

  const active = routes.find((route) => route.label === activeRoute) ?? null;
  const onScreen = !!active && screen;
  const pane = paneFor(w, h, strip).map;
  const box = onScreen ? fitRoom(pane, strip) : cornerBox(strip, touring, w, h);
  const chart = useMemo(
    () => active && fitChart(chartPoints(active, LEGS), box.w, box.h, box.pad),
    [active, box.w, box.h, box.pad],
  );

  // the slide and scale that carry the route's artwork from its place on the
  // full map exactly onto the corner's
  let transform = "translate(0px, 0px) scale(1)";
  let k = 1;
  const slide = { x: 0, y: 0 };
  if (active) {
    const full = framing(active, breakpoint, w, h);
    k = chart.scale / full.scale;
    slide.x = box.x + chart.tx - k * full.tx;
    slide.y = box.y + chart.ty - k * full.ty;
    transform = `translate(${slide.x}px, ${slide.y}px) scale(${k})`;
  }

  useImperativeHandle(
    ref,
    () => ({
      /** Moves the marker; called every frame, so it skips React. */
      setPosition(pos) {
        travelled.current = pos;
        if (!active || !markerRef.current) return;
        const road = roadFor(active);
        setCurrent(nearestStop(road, pos)); // only re-renders when it changes
        const [x, y] = artPoint(road.chartAt(pos + LOOK));
        markerRef.current.style.transform = `translate(${x * chart.scale + chart.tx}px, ${y * chart.scale + chart.ty}px)`;
      },
    }),
    [active, chart],
  );

  const pickPoint = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const click = [e.clientX - rect.left, e.clientY - rect.top];
    onPickPoint(
      pickOnChart(roadFor(active), chart, click, travelled.current + LOOK),
    );
  };

  const zoom = useMapZoom({ boxRef, zoomRef, edgesRef, size, enabled: !active });
  // how far in, as the page needs to know it: 0 whole, 1 chrome on paper,
  // 2 every site pinned where it is
  const stage = zoom.level >= PINS_FROM - 0.01 ? 2 : zoom.level >= BACKED_FROM - 0.01 ? 1 : 0;
  useEffect(() => onZoomed?.(stage), [stage, onZoomed]);
  // zoomed back out from 2x, every pin folds away again, its arrival played
  // backwards, before it goes
  const [leaving, setLeaving] = useState(false);
  const pinned = !active && stage === 2;
  const wasPinned = useRef(pinned);
  useEffect(() => {
    const was = wasPinned.current;
    wasPinned.current = pinned;
    if (pinned || active || !was || prefersStill()) {
      setLeaving(false);
      return undefined;
    }
    setLeaving(true);
    const timer = setTimeout(() => setLeaving(false), PIN_OUT_MS(dots.length));
    return () => clearTimeout(timer);
  }, [pinned, active, dots.length]);
  // back from a route's screen to the whole map, its pins fold away the same
  // way, played backwards, while the map pulls out
  const [leftScreen, setLeftScreen] = useState(null);
  const wasScreen = useRef(onScreen ? active : null);
  useEffect(() => {
    const was = wasScreen.current;
    wasScreen.current = onScreen ? active : null;
    if (onScreen || active || !was || prefersStill()) {
      setLeftScreen(null);
      return undefined;
    }
    setLeftScreen(was);
    const timer = setTimeout(() => setLeftScreen(null), PIN_OUT_MS(was.sites.length));
    return () => clearTimeout(timer);
  }, [onScreen, active]);
  // from 2x in every site is pinned where it is; short of that, only the one
  // being pointed at
  const pins = onScreen
    ? dots.filter((dot) => dot.route === active)
    : leftScreen
      ? dots.filter((dot) => dot.route === leftScreen)
      : pinned || leaving ? dots : named ? [named] : [];
  // nothing's named while the view is on the move
  if (named && (zoom.moving || active)) setNamed(null);

  // from close enough in, pointing at a dot names the site
  const dotAt = (e) => {
    const { z, x: px, y: py } = zoom.view();
    if (z < NAMES_FROM - 0.01) return null;
    const rect = boxRef.current.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const near = (d) => Math.hypot(px + d.x * z - x, py + d.y * z - y);
    const dot = dots.reduce((a, b) => (near(b) < near(a) ? b : a));
    return near(dot) < DOT_REACH * Math.min(1, z / 2) + 6
      ? { ...dot, left: px + dot.x * z, top: py + dot.y * z }
      : null;
  };

  // on a route's screen a pin is a way into its site, lit with its list row
  const pinState = (dot) =>
    !onScreen
      ? ""
      : `${dot.index === openSite ? " is-open" : ""}${dot.index === pointedSite ? " is-pointed" : ""}`;
  const pinHandlers = (dot) =>
    onScreen
      ? {
          onClick: (e) => {
            e.stopPropagation();
            onOpenStop(dot.index);
          },
          onMouseEnter: () => onPointSite?.(dot.index),
          onMouseLeave: () => onPointSite?.(null),
        }
      : {};

  return (
    <div
      ref={boxRef}
      className={`route-map${onScreen ? " is-screen" : active ? " is-corner" : ""}${strip ? " is-strip" : ""}${
        drawn ? "" : ` is-${phase}`
      }${hazy ? " is-hazy" : ""}`}
      inert={inert}
      style={{ "--draw-s": `${DRAW_S}s`, "--draw-gap": `${GAP_S}s` }}
    >
      {active && !onScreen && (
        <div
          className="corner-patch"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        />
      )}

      {/* on a route's screen, the paper the shrunken map doesn't reach also
          goes back to the full map */}
      {onScreen && <div className="screen-away" aria-hidden="true" onClick={onAway} />}

      {/* the legend's buttons open the same routes from the keyboard */}
      {/* the haze toward the page's edge: it stays put while
          the map moves under it */}
      <div className="map-lens">
      <div
        ref={zoomRef}
        className={`map-zoom${zoom.level > 1 ? " is-zoomed" : ""}`}
      >
      <div
        className={`map-paths${!active && (hoveredRoute || named) ? " is-hovering" : ""}`}
        style={{ transform, "--k": k }}
        onPointerDown={zoom.handlers.onPointerDown}
        onPointerMove={(e) => {
          if (zoom.handlers.onPointerMove(e)) {
            setNamed(null);
            onPressRoute(null);
          }
        }}
        onPointerUp={zoom.handlers.onPointerUp}
        onPointerCancel={zoom.handlers.onPointerCancel}
        onLostPointerCapture={zoom.handlers.onPointerCancel}
        onMouseMove={(e) => {
          if (zoom.dragged()) return;
          onHoverRoute(routeAt(e.clientX, e.clientY));
          if (!active) setNamed(dotAt(e));
        }}
        onMouseLeave={() => {
          onHoverRoute(null);
          setNamed(null);
        }}
        onMouseDown={(e) => onPressRoute(routeAt(e.clientX, e.clientY))}
        onClick={(e) => {
          if (zoom.dragged()) return;
          // a named dot opens its route at that site
          const dot = dotAt(e);
          if (dot) return onPickRoute(dot.route.label, dot.index);
          // on a route's screen the route stands alone: its pins open its
          // sites, and a click off it goes back to the full map
          const label = routeAt(e.clientX, e.clientY, onScreen ? active.label : null);
          if (onScreen) {
            if (!label) onAway?.();
          } else if (label) onPickRoute(label);
        }}
      >
        <Meadow routes={routes} breakpoint={breakpoint} w={w} h={h} ready={phase === "done"} />
        {/* each site's dot calls out until its panel has been opened */}
        <div className="map-sonar" aria-hidden="true">
          {/* on a route's screen, only that route's sites call out */}
          {(onScreen ? dots.filter((dot) => dot.route === active) : dots).map((dot) => (
            <span
              key={dot.id}
              className={`sonar${seen.has(dot.id) ? " is-quiet" : ""}`}
              style={{
                left: dot.x - dot.w / 2,
                top: dot.y - dot.h / 2,
                width: dot.w,
                height: dot.h,
                "--tint": dot.route.color,
                "--ping": `${dot.index * 0.22}s`,
              }}
            />
          ))}
        </div>
        <RouteLinks
          routes={routes}
          breakpoint={breakpoint}
          w={w}
          h={h}
          phase={phase}
          growAt={still ? 0 : strip ? STRIP_LINKS_AT : LINKS_AT}
          growMs={strip ? STRIP_LINKS_MS : LINKS_MS}
          onDrawn={onDrawn}
        />
        {routes.map((route, i) => (
          <div
            key={route.label}
            className="map-path-group"
            style={{
              // staggers the intro's draw-in, one route after another
              "--intro-order": i,
              transform: placed(framing(route, breakpoint, w, h), w, h),
              // a route open stands alone
              opacity: active && active !== route ? 0 : 1,
            }}
          >
            <RoutePath
              route={route}
              hovered={!active && (hoveredRoute === route.label || showing)}
              pressed={!active && pressedRoute === route.label}
              imgRef={(el) => {
                images.current[route.label] = el;
              }}
              videoSrcs={clips[route.label] ?? {}}
            />
          </div>
        ))}
        <Birds w={w} h={h} flying={phase === "done" && (!active || onScreen) && !touring} />
        {/* close in, a site's own block from the list, pinned above its dot: all
            the paper goes down first, then the names, then every disc, so where sites
            crowd one's paper never fogs another's name or number */}
        <div
          className={`map-pins${leaving || leftScreen ? " is-leaving" : ""}`}
          style={{ "--count": pins.length }}
          aria-hidden="true"
        >
          {/* a route's screen pins numbers only: its panel lists the names */}
          {(onScreen || leftScreen ? [] : ["is-patch", "is-words"]).flatMap((layer) =>
            pins.map((dot, i) => (
              <div
                key={`${layer}-${dot.id}`}
                className={`map-pin ${layer}${pinState(dot)}`}
                style={{ left: dot.x, top: dot.y, "--order": i }}
                {...pinHandlers(dot)}
              >
                <span className="map-pin-text stops-text">
                  <span className="stops-name">{dot.name}</span>
                  <span className="stops-note">
                    {siteNote(dot.route.sites, dot.index, SEGMENTS)}
                  </span>
                </span>
              </div>
            )),
          )}
          {pins.map((dot, i) => (
            <div
              key={dot.id}
              className={`map-pin${pinState(dot)}`}
              style={{ left: dot.x, top: dot.y, "--route": dot.route.color, "--order": i }}
              {...pinHandlers(dot)}
            >
              <span className="map-pin-stem" />
              <span className="stops-dot">{dot.index + 1}</span>
            </div>
          ))}
        </div>
      </div>
      </div>
      </div>

      {/* pushed past an edge, that side of the frame warms and gives */}
      {["left", "right", "top", "bottom"].map((side, i) => (
        <div
          key={side}
          ref={(el) => {
            edgesRef.current[i] = el;
          }}
          className={`map-edge is-${side}`}
          aria-hidden="true"
        />
      ))}

      {/* closer in on the full map: a ruler in a tab of the frame, up the
          right side, 2× at the top and 1× at the foot */}
      <div className="zoom-toggle" role="group" aria-label="Zoom">
        {/* a ruler: a long tick at each step, short ones between, and a
            needle riding to the level it's headed for */}
        <span className="zoom-ruler" aria-hidden="true">
          {Array.from({ length: TICKS + 1 }, (_, i) => (
            <span
              key={i}
              className={i % (TICKS / 2) ? "zoom-tick" : "zoom-tick is-long"}
              style={{ "--at": 1 - i / TICKS }}
            />
          ))}
          <span
            className="zoom-needle"
            style={{ "--at": clamp(zoom.level - 1, 0, 1) }}
          />
        </span>
        {ZOOMS.map((z) => {
          const on = Math.abs(zoom.level - z) < 0.01;
          return (
            <button
              key={z}
              type="button"
              aria-pressed={on}
              className={on ? "is-on" : undefined}
              style={{ "--at": z - 1 }}
              onClick={() => zoom.zoomTo(z)}
            >
              {z}×
            </button>
          );
        })}
      </div>

      {/* the way back to the route's screen: top left, beside the logo, or on
          a phone just under the strip map along the top */}
      {active && !onScreen && (
        <button
          type="button"
          className="corner-expand"
          style={
            strip
              ? { left: 16, top: box.y + box.h / 2, translate: "0 -50%" }
              : undefined
          }
          onClick={onExpand}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={ARROW_BACK} />
          </svg>
          Map View
        </button>
      )}

      {active && !onScreen && (
        <div
          // a tour moves the strip, so it fades in there afresh
          key={strip && touring ? "tour" : "corner"}
          className="corner"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          {/* a shortcut for the pointer: the dots and arrow keys do the same */}
          <div className="corner-chart" onClick={pickPoint} />
          {active.sites.map((site, i) => {
            const [x, y] = artPoint(site.pin);
            const left = x * chart.scale + chart.tx;
            return (
              <button
                key={site.id}
                type="button"
                className={`corner-stop${pointed === i ? " is-pointed" : ""}`}
                style={{ left, top: y * chart.scale + chart.ty }}
                aria-label={`Go to ${site.name}`}
                onClick={() => onPickStop(i)}
                onMouseEnter={() => setPointed(i)}
                onMouseLeave={() => setPointed(null)}
              >
                <span aria-hidden="true">{site.name}</span>
              </button>
            );
          })}
          {/* a phone's dots sit too close together to tap one, so it steps */}
          {[-1, 1].map((dir) => (
            <button
              key={dir}
              type="button"
              className={`corner-step${dir > 0 ? " is-next" : ""}`}
              aria-label={dir > 0 ? "Next stop" : "Previous stop"}
              // nowhere further that way: shown faint, and does nothing
              disabled={dir > 0 ? current >= active.sites.length - 1 : current <= 0}
              onClick={() => onStep(dir)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={dir > 0 ? ARROW_ON : ARROW_BACK} />
              </svg>
            </button>
          ))}
          <div ref={markerRef} className="corner-marker" />
        </div>
      )}

      {active && !onScreen && (
        <RouteStops
          route={active}
          strip={strip}
          current={current}
          pointed={pointed}
          // a strip has no room on the map for the name being pointed at
          onPoint={strip ? undefined : setPointed}
          onPick={onPickStop}
          onOpen={onOpenStop}
        />
      )}
    </div>
  );
}

export default RouteMap;
