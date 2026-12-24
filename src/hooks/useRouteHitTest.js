import { useCallback, useEffect, useRef } from "react";
import { ROUTES } from "../data/routes";
import { reach } from "../road/reach";

// how close to a route the pointer has to come, in screen pixels
const REACH_PX = 14;

/**
 * Finds which painted line is under a point. The routes' boxes overlap on
 * screen, so this looks at the artwork's own pixels. `images` is a ref of
 * the on-screen <img>s by route label.
 */
export default function useRouteHitTest(images) {
  const alphaMaps = useRef({});

  useEffect(() => {
    let cancelled = false;
    ROUTES.forEach((route) => {
      const img = new Image();
      const read = () => {
        if (cancelled) return;
        const { naturalWidth: w, naturalHeight: h } = img;
        // laid out as it is on the page, turned, in the box that just holds it
        const turn = new DOMMatrix(route.turn);
        const width = Math.ceil(Math.abs(turn.a) * w + Math.abs(turn.c) * h);
        const height = Math.ceil(Math.abs(turn.b) * w + Math.abs(turn.d) * h);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.translate(width / 2, height / 2);
        ctx.transform(turn.a, turn.b, turn.c, turn.d, 0, 0);
        ctx.drawImage(img, -w / 2, -h / 2);
        const { data } = ctx.getImageData(0, 0, width, height);
        alphaMaps.current[route.label] = { width, height, data };
      };
      img.src = `${route.art}/idle.png`;
      // decoded, not just loaded: Safari draws a blank while the same file is
      // still being decoded elsewhere on the page
      img.decode().then(read, () => {});
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // right on a route, the one on top; only near, the nearest. With `only`,
  // that route or nothing
  return useCallback(
    (clientX, clientY, only = null) => {
      let best = null;
      let bestAt = Infinity;
      for (const { label } of ROUTES) {
        if (only && label !== only) continue;
        const alpha = alphaMaps.current[label];
        const rect = images.current[label]?.getBoundingClientRect();
        if (!alpha || !rect?.width) continue;
        const scale = alpha.width / rect.width;
        const x = (clientX - rect.left) * scale;
        const y = (clientY - rect.top) * scale;
        const r = REACH_PX * scale;
        if (x < -r || y < -r || x >= alpha.width + r || y >= alpha.height + r) continue;
        // in screen pixels, so routes drawn at different scales compare fairly
        const at = reach(alpha, x, y, r) / scale;
        // a later route lies on top, so it wins a tie
        if (at <= bestAt && at !== Infinity) {
          best = label;
          bestAt = at;
        }
      }
      return best;
    },
    [images],
  );
}
