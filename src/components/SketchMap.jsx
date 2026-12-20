import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import LEGS from "../data/legs.json";
import {
  FRAMES,
  artPoint,
  chartPoints,
  fitChart,
  framing,
  mapPoint,
  placeNames,
  sketchPath,
} from "../road/chart";
import { LOOK } from "../road/path";
import { roadFor } from "../road/roads";
import "./SketchMap.css";

const LINE = { desktop: 17, tablet: 15, mobile: 10 };
const DOT = { desktop: 8.5, tablet: 8, mobile: 5 };
const CORNER_LINE = 9;
const CORNER_DOT = 4.5;
const NAME_SIZE = { desktop: 34, tablet: 32, mobile: 22 };
// Reenie Beanie's average letter, as a fraction of its size
const LETTER = 0.4;

/** The corner's box: bottom left, or a strip across the top on a phone. */
function cornerBox(breakpoint, w, h) {
  if (breakpoint === "mobile") return { x: 52, y: 4, w: w - 192, h: 72, pad: 11 };
  const size = { w: 240, h: 150, pad: 16 };
  return { x: 26, y: h - size.h - 22, ...size };
}

/**
 * The one pen-drawn map. With no `activeRoute` it fills the screen with all
 * three routes; with one, that same line slides and shrinks into the corner
 * and marks where the traveller is.
 */
function SketchMap({
  ref,
  routes,
  breakpoint,
  activeRoute,
  hoveredRoute,
  intro,
  inert,
  onHoverRoute,
  onPickRoute,
  onPickStop,
  onStep,
  onExpand,
}) {
  const boxRef = useRef(null);
  const markerRef = useRef(null);
  const [size, setSize] = useState(null);

  useEffect(() => {
    const box = boxRef.current;
    const watcher = new ResizeObserver(() =>
      setSize({ w: box.clientWidth, h: box.clientHeight }),
    );
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  const charts = useMemo(
    () =>
      routes.map((route) => {
        const frame = framing(route, breakpoint);
        const onMap = (points) =>
          points.map(([x, y]) => [x * frame.scale + frame.tx, y * frame.scale + frame.ty]);
        const line = onMap(chartPoints(route, LEGS));
        const fontSize = NAME_SIZE[breakpoint];
        const stops = route.sites.map((site) => {
          const [x, y] = mapPoint(route, site.pin, breakpoint);
          return { x, y, w: site.name.length * fontSize * LETTER, h: fontSize * 0.9 };
        });
        return {
          route,
          frame,
          fontSize,
          d: sketchPath(line),
          stops,
          names: placeNames(stops, FRAMES[breakpoint], line),
        };
      }),
    [routes, breakpoint],
  );

  const [frameW, frameH] = FRAMES[breakpoint];
  const { w, h } = size ?? { w: frameW, h: frameH };
  const fit = Math.min(w / frameW, h / frameH);
  const full = {
    scale: fit,
    x: (w - frameW * fit) / 2,
    y: (h - frameH * fit) / 2,
  };

  const active = charts.find((c) => c.route.label === activeRoute) ?? null;
  const box = cornerBox(breakpoint, w, h);
  const chart = active && fitChart(chartPoints(active.route, LEGS), box.w, box.h, box.pad);
  // the slide and scale that carry the full map's copy of the line exactly
  // onto the corner's
  const placed = active
    ? {
        scale: chart.scale / active.frame.scale,
        x: box.x + chart.tx - (chart.scale / active.frame.scale) * active.frame.tx,
        y: box.y + chart.ty - (chart.scale / active.frame.scale) * active.frame.ty,
      }
    : full;

  useImperativeHandle(
    ref,
    () => ({
      /** Moves the marker; called every frame, so it skips React. */
      setPosition(pos) {
        if (!active || !markerRef.current) return;
        const [x, y] = artPoint(roadFor(active.route).chartAt(pos + LOOK));
        markerRef.current.style.transform = `translate(${x * chart.scale + chart.tx}px, ${y * chart.scale + chart.ty}px)`;
      },
    }),
    [active, chart],
  );

  return (
    <div
      ref={boxRef}
      className={`sketch${active ? " is-corner" : " is-full"} is-intro-${intro}`}
      inert={inert}
    >
      {active && (
        <div
          className="sketch-patch"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        />
      )}

      <svg className="sketch-art" width={w} height={h} inert={!!active}>
        <g
          className="sketch-sheet"
          style={{
            transform: `translate(${placed.x}px, ${placed.y}px) scale(${placed.scale})`,
            "--line": active ? CORNER_LINE / placed.scale : LINE[breakpoint],
            "--dot": `${active ? CORNER_DOT / placed.scale : DOT[breakpoint]}px`,
          }}
        >
          {charts.map(({ route, d, stops, names, fontSize }, i) => {
            const isActive = active?.route === route;
            const lit = !active && hoveredRoute === route.label;
            return (
              <g
                key={route.label}
                className={`sketch-route${lit ? " is-lit" : ""}${
                  active && !isActive ? " is-away" : ""
                }`}
                style={{ "--order": i, "--route": route.color, "--route-ink": route.ink }}
                role="button"
                tabIndex={active ? -1 : 0}
                aria-label={`${route.label}: ${route.sites[0].name} to ${route.sites.at(-1).name}, ${route.sites.length} stops`}
                onMouseEnter={() => onHoverRoute(route.label)}
                onMouseLeave={() => onHoverRoute(null)}
                onFocus={() => onHoverRoute(route.label)}
                onBlur={() => onHoverRoute(null)}
                onClick={() => onPickRoute(route.label)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  onPickRoute(route.label);
                }}
              >
                <path className="sketch-line" d={d} pathLength="1" />
                {/* a second, looser pass, slightly off the first */}
                <path className="sketch-line is-loose" d={d} pathLength="1" transform="translate(1.5 2)" />
                <path className="sketch-ink" d={d} pathLength="1" />
                {stops.map((stop, n) => (
                  <circle key={route.sites[n].id} className="sketch-dot" cx={stop.x} cy={stop.y} />
                ))}
                {!active && <path className="sketch-hit" d={d} />}
                <g className="sketch-names" aria-hidden="true">
                  {names.map((name, n) => (
                    <text key={route.sites[n].id} x={name.x} y={name.y} fontSize={fontSize}>
                      {route.sites[n].name}
                    </text>
                  ))}
                </g>
              </g>
            );
          })}
        </g>
      </svg>

      {active && (
        <div
          className="sketch-corner"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          <button type="button" className="sketch-expand" onClick={onExpand}>
            <span>full map</span>
          </button>
          {active.route.sites.map((site, i) => {
            const [x, y] = artPoint(site.pin);
            const left = x * chart.scale + chart.tx;
            const side = left < 70 ? " is-start" : left > box.w - 70 ? " is-end" : "";
            return (
              <button
                key={site.id}
                type="button"
                className={`sketch-stop${side}`}
                style={{ left, top: y * chart.scale + chart.ty }}
                aria-label={`Go to ${site.name}`}
                onClick={() => onPickStop(i)}
              >
                <span aria-hidden="true">{site.name}</span>
              </button>
            );
          })}
          {/* a phone's dots sit too close together to tap, so it steps */}
          {[-1, 1].map((dir) => (
            <button
              key={dir}
              type="button"
              className={`sketch-step${dir > 0 ? " is-next" : ""}`}
              aria-label={dir > 0 ? "Next stop" : "Previous stop"}
              onClick={() => onStep(dir)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={dir > 0 ? "M8.4 4.6C11 7.4 13.6 9.6 16 12.2 13.4 14.4 11 17 8.6 19.4" : "M15.6 4.6C13 7.4 10.4 9.6 8 12.2 10.6 14.4 13 17 15.4 19.4"} />
              </svg>
            </button>
          ))}
          <div ref={markerRef} className="sketch-marker" />
        </div>
      )}
    </div>
  );
}

export default SketchMap;
