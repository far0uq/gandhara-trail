import { useMemo } from "react";
import LEGS from "../data/legs.json";
import { framing } from "../road/chart";
import { LINE, linkRoutes } from "../road/links";

/** The road between the painted routes, in the same paint. It lies under them,
 *  so their own ends cover its joins. */
function RouteLinks({ routes, breakpoint, w, h }) {
  const links = useMemo(
    () => linkRoutes(routes, LEGS, breakpoint, w, h),
    [routes, breakpoint, w, h],
  );
  const { scale } = framing(routes[0], breakpoint, w, h);
  return (
    <svg className="map-links" fill="none" aria-hidden="true">
      {links.map(({ points, from, to }, i) => {
        const [a, b, c, d] = points.map((p) => p.join(" "));
        const line = `M${a}C${b} ${c} ${d}`;
        const [[x1, y1], , , [x2, y2]] = points;
        return (
          <g key={to}>
            <linearGradient id={`link-${i}`} gradientUnits="userSpaceOnUse" {...{ x1, y1, x2, y2 }}>
              <stop offset="0.25" stopColor={from} />
              <stop offset="0.75" stopColor={to} />
            </linearGradient>
            <path d={line} stroke={`url(#link-${i})`} strokeWidth={LINE * scale} />
            <path
              d={line}
              stroke="#000"
              strokeOpacity="0.3"
              strokeWidth={5 * scale}
              strokeDasharray={`${19 * scale} ${19 * scale}`}
            />
          </g>
        );
      })}
    </svg>
  );
}

export default RouteLinks;
