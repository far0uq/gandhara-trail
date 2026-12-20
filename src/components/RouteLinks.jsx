import { useEffect, useMemo, useRef } from "react";
import LEGS from "../data/legs.json";
import { prefersStill } from "../hooks/useTravel";
import { spread } from "../road/chart";
import { drawJoins, joinRoutes } from "../road/links";

// once the three routes have drawn themselves in (route-draw in RouteMap.css),
// the strands grow out of them until they meet, and then the grey roads set off
const LINKS_AT = 2050;
const LINKS_MS = 900;
const ROADS_AT = LINKS_AT + LINKS_MS - 100;
const ROADS_MS = 1500;

const part = (now, from, ms) => Math.max(0, Math.min(1, (now - from) / ms));
const easeInOut = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * The roads between the painted routes and on from them, on a canvas with the
 * artwork's own pixels, so they're as rough as it is. It lies under the
 * routes, whose ends cover the joins. `phase` is "hold" before the map is
 * shown, "draw" while it draws itself in, and then "done".
 */
function RouteLinks({ routes, breakpoint, w, h, phase, onDrawn }) {
  const canvasRef = useRef(null);
  const startedAt = useRef(null);
  const joins = useMemo(
    () => joinRoutes(routes, LEGS, breakpoint, w, h),
    [routes, breakpoint, w, h],
  );
  const view = spread(breakpoint, w, h);
  const { left, top, scale } = view;
  const width = Math.ceil(view.right - left);
  const height = Math.ceil(view.bottom - top);

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");
    const draw = (links, roads) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(-left, -top);
      drawJoins(ctx, joins, links, roads);
    };
    if (phase === "hold") return undefined;
    if (phase === "done") {
      draw(1, 1);
      return undefined;
    }
    let request = null;
    const frame = (time) => {
      startedAt.current ??= time;
      const now = prefersStill() ? Infinity : time - startedAt.current;
      const links = part(now, LINKS_AT, LINKS_MS);
      const roads = part(now, ROADS_AT, ROADS_MS);
      if (links > 0) draw(easeInOut(links), easeOut(roads));
      if (roads < 1) request = requestAnimationFrame(frame);
      else onDrawn();
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [joins, left, top, width, height, phase, onDrawn]);

  return (
    <canvas
      ref={canvasRef}
      className="map-links"
      width={width}
      height={height}
      style={{ width: width * scale, height: height * scale }}
      aria-hidden="true"
    />
  );
}

export default RouteLinks;
