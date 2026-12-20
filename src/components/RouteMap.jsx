import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import LEGS from "../data/legs.json";
import { artPoint, chartPoints, fitChart, framing, pickOnChart } from "../road/chart";
import { LOOK } from "../road/path";
import { roadFor } from "../road/roads";
import useRouteClips from "../hooks/useRouteClips";
import useRouteHitTest from "../hooks/useRouteHitTest";
import { nearestStop } from "../road/travel";
import useDrift from "../hooks/useDrift";
import { Edges, Ground, Mountains } from "./Landscape";
import RoutePath from "./RoutePath";
import RouteStops from "./RouteStops";
import { ARROW_BACK, ARROW_ON } from "./arrows";
import "./RouteMap.css";

const OFFSET = { desktop: "offset", tablet: "offsetTablet", mobile: "offsetMobile" };

/**
 * The corner's box: bottom right, or a strip across the top of small screens.
 * The tour's words are up there, so then it goes beside the tour's controls.
 */
function cornerBox(strip, touring, w, h) {
  if (strip && touring) {
    // what's left of the bottom row, beyond the buttons in its middle
    const width = Math.min(w / 2 - 88, 100);
    return { x: w - width - 8, y: h - 85, w: width, h: 66, pad: 10 };
  }
  if (strip) {
    const width = Math.min(w - 192, 260);
    return { x: (w - width) / 2 - 44, y: 4, w: width, h: 72, pad: 11 };
  }
  const size = { w: 240, h: 150, pad: 16 };
  return { x: w - size.w - 26, y: h - size.h - 22, ...size };
}

/**
 * The painted map. With no `activeRoute` it fills the screen with all three
 * routes; with one, that same artwork slides and shrinks into the corner and
 * marks where the traveller is. Clicking anywhere on the corner map calls
 * `onPickPoint` with that place on the road; only its "full map" link calls
 * `onExpand`. While `touring` it's only there to follow along on: no names, no
 * links.
 */
function RouteMap({
  ref,
  routes,
  breakpoint,
  strip,
  activeRoute,
  touring,
  hoveredRoute,
  pressedRoute,
  inert,
  onHoverRoute,
  onPressRoute,
  onPickRoute,
  onPickStop,
  onOpenStop,
  onPickPoint,
  onStep,
  onExpand,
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

  // the land leans with the pointer, the mountains least as they're furthest
  const farRef = useRef(null);
  const nearRef = useRef(null);
  useDrift([[farRef, 5], [nearRef, 14]], !activeRoute && !inert);

  const clips = useRouteClips();
  const routeAt = useRouteHitTest(images);

  const { w, h } = size;
  const active = routes.find((route) => route.label === activeRoute) ?? null;
  const box = cornerBox(strip, touring, w, h);
  const chart = useMemo(
    () => active && fitChart(chartPoints(active, LEGS), box.w, box.h, box.pad),
    [active, box.w, box.h, box.pad],
  );

  // the slide and scale that carry the route's artwork from its place on the
  // full map exactly onto the corner's
  let transform = "translate(0px, 0px) scale(1)";
  if (active) {
    const full = framing(active, breakpoint, w, h);
    const k = chart.scale / full.scale;
    transform = `translate(${box.x + chart.tx - k * full.tx}px, ${box.y + chart.ty - k * full.ty}px) scale(${k})`;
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

  return (
    <div
      ref={boxRef}
      className={`route-map${active ? " is-corner" : ""}${strip ? " is-strip" : ""}`}
      inert={inert}
    >
      <div ref={farRef} className="map-layer">
        <Mountains routes={routes} breakpoint={breakpoint} w={w} h={h} />
      </div>
      {active && (
        <div
          className="corner-patch"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        />
      )}

      <div ref={nearRef} className="map-layer">
      <Ground routes={routes} breakpoint={breakpoint} w={w} h={h} />
      {/* the legend's buttons open the same routes from the keyboard */}
      <div
        className={`map-paths${!active && hoveredRoute ? " is-hovering" : ""}`}
        style={{ transform }}
        onMouseMove={(e) => onHoverRoute(routeAt(e.clientX, e.clientY))}
        onMouseLeave={() => onHoverRoute(null)}
        onMouseDown={(e) => onPressRoute(routeAt(e.clientX, e.clientY))}
        onClick={(e) => {
          const label = routeAt(e.clientX, e.clientY);
          if (label) onPickRoute(label);
        }}
      >
        {routes.map((route, i) => (
          <div
            key={route.label}
            className="map-path-group"
            style={{
              // staggers the intro's draw-in, one route after another
              "--intro-order": i,
              transform: route[OFFSET[breakpoint]],
              opacity: active && active !== route ? 0 : 1,
            }}
          >
            <RoutePath
              route={route}
              hovered={!active && hoveredRoute === route.label}
              pressed={!active && pressedRoute === route.label}
              imgRef={(el) => {
                images.current[route.label] = el;
              }}
              videoSrcs={clips[route.label] ?? {}}
            />
          </div>
        ))}
      </div>
      <Edges routes={routes} breakpoint={breakpoint} w={w} h={h} />
      </div>

      {active && (
        <div
          className="corner"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          {/* a shortcut for the pointer: the dots and arrow keys do the same */}
          <div className="corner-chart" onClick={pickPoint} />
          <button type="button" className="corner-expand" onClick={onExpand}>
            full map
          </button>
          {active.sites.map((site, i) => {
            const [x, y] = artPoint(site.pin);
            const left = x * chart.scale + chart.tx;
            // names open away from the edge of the screen
            const side = left > box.w / 2 - 10 ? " is-end" : "";
            return (
              <button
                key={site.id}
                type="button"
                className={`corner-stop${side}${pointed === i ? " is-pointed" : ""}`}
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

      {active && (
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
