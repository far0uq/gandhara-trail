import { useEffect, useMemo, useRef } from "react";
import LEGS from "../data/legs.json";
import { prefersStill } from "../hooks/useTravel";
import { spread } from "../road/chart";
import { drawJoins, joinRoutes, paintJoins } from "../road/links";
import { globe } from "../road/globe";

// every road grows out of the routes' ends at once, `growAt` ms into the
// map's drawing itself in: in to where they meet, and off the page
const LINKS_MS = 900;

// off at once, then a long, soft landing
const settle = (t) => 1 - (1 - t ** 1.35) ** 4;

/**
 * The roads between the painted routes and on from them, on a canvas with the
 * artwork's own pixels, so they're as rough as it is. It lies under the
 * routes, whose ends cover the joins. `phase` is "hold" before the map is
 * shown, "draw" while it draws itself in, and then "done".
 */
function RouteLinks({ routes, breakpoint, w, h, phase, growAt = 1200, onDrawn }) {
  const canvasRef = useRef(null);
  const startedAt = useRef(null);
  const joins = useMemo(
    () => joinRoutes(routes, LEGS, breakpoint, w, h),
    [routes, breakpoint, w, h],
  );
  const painted = useRef({ joins: null, junction: null });
  const view = spread(breakpoint, w, h);
  const { left, top, scale } = view;
  const width = Math.ceil(view.right - left);
  const height = Math.ceil(view.bottom - top);
  // the roads off the page bend over the curve of the ground as they go
  const curve = useMemo(
    () => globe(view),
    // the view is made afresh each time, so go by what it's made from
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [left, top, width, height],
  );

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");
    if (painted.current.joins !== joins)
      painted.current = { joins, junction: paintJoins(joins) };
    const draw = (grown) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(-left, -top);
      drawJoins(ctx, joins, painted.current.junction, grown, curve);
    };
    if (phase === "hold") return undefined;
    if (phase === "done") {
      draw(1);
      return undefined;
    }
    let request = null;
    const frame = (time) => {
      startedAt.current ??= time;
      const now = prefersStill() ? Infinity : time - startedAt.current;
      const t = Math.max(0, Math.min(1, (now - growAt) / LINKS_MS));
      if (t > 0) draw(settle(t));
      if (t < 1) request = requestAnimationFrame(frame);
      else onDrawn();
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [joins, curve, left, top, width, height, phase, growAt, onDrawn]);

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
