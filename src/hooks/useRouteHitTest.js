import { useCallback, useEffect, useRef } from "react";
import { ROUTES } from "../data/routes";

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
      // still being decoded elsewhere on the page (see Landscape)
      img.decode().then(read, () => {});
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return useCallback(
    (clientX, clientY) =>
      ROUTES.findLast(({ label }) => {
        const alpha = alphaMaps.current[label];
        const rect = images.current[label]?.getBoundingClientRect();
        if (!alpha || !rect) return false;
        const u = (clientX - rect.left) / rect.width;
        const v = (clientY - rect.top) / rect.height;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
        const x = Math.floor(u * alpha.width);
        const y = Math.floor(v * alpha.height);
        return alpha.data[(y * alpha.width + x) * 4 + 3] > 10;
      })?.label ?? null,
    [images],
  );
}
