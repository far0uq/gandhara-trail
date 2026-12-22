import { useLayoutEffect, useMemo, useState } from "react";
import DRAWINGS from "../data/drawings.json";
import LEGS from "../data/legs.json";
import { spread } from "../road/chart";
import { allRoads, placeDrawings } from "../road/meadow";
import { globe } from "../road/globe";

// the page's words and marks, which no drawing goes under
const WORDS = ".map-header, .map-legend, .map-cta, .compass, .zoom-toggle";

/**
 * Trees, grass, flowers and the odd monument, scattered between the roads of
 * the full map and lying flat on the ground as its dots do. Laid out in the
 * artwork's own pixels, so they keep their places on any page. `ready` is
 * once the page's words are where they'll stay, so the drawings can keep off
 * them.
 */
function Meadow({ routes, breakpoint, w, h, ready }) {
  const view = spread(breakpoint, w, h);
  const { left, top, scale } = view;
  const roads = useMemo(() => allRoads(routes, LEGS, breakpoint, w, h), [routes, breakpoint, w, h]);
  const [keepOut, setKeepOut] = useState(null);

  useLayoutEffect(() => {
    if (!ready) return;
    const page = document.querySelector(".route-map")?.getBoundingClientRect();
    if (!page) return;
    const toArt = (px, from, start) => start + (px - from) / scale;
    setKeepOut(
      [...document.querySelectorAll(WORDS)].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x0: toArt(r.left - 12, page.left, left),
          x1: toArt(r.right + 12, page.left, left),
          y0: toArt(r.top - 12, page.top, top),
          y1: toArt(r.bottom + 12, page.top, top),
        };
      }),
    );
  }, [ready, left, top, scale, w, h]);

  const drawings = useMemo(
    () => keepOut && placeDrawings(DRAWINGS.pieces, { view, roads, keepOut }),
    // the view is made afresh each time, so go by what it's made from
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roads, keepOut, left, top, scale],
  );
  if (!drawings) return null;
  // out toward the edges they sit on the curve of the ground, and shrink
  const curve = globe(view);

  const [sheetW, sheetH] = DRAWINGS.sheet;
  return (
    <div
      className="map-meadow"
      style={{ transform: `scale(${scale}) translate(${-left}px, ${-top}px)` }}
      aria-hidden="true"
    >
      {drawings.map((drawing) => {
        const { piece, x, y } = drawing;
        const [gx, gy] = curve.place([x, y]);
        const size = curve.size([x, y]);
        const [dw, dh] = [drawing.w * size, drawing.h * size];
        const p = DRAWINGS.pieces[piece];
        const [kx, ky] = [dw / p.w, dh / p.h];
        return (
          <span
            key={`${piece}@${x},${y}`}
            className="map-drawing"
            style={{
              left: gx - dw / 2,
              top: gy - dh / 2,
              width: dw,
              height: dh,
              backgroundPosition: `${-p.x * kx}px ${-p.y * ky}px`,
              backgroundSize: `${sheetW * kx}px ${sheetH * ky}px`,
            }}
          />
        );
      })}
    </div>
  );
}

export default Meadow;
