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
      img.onload = () => {
        if (cancelled) return;
        const { naturalWidth: width, naturalHeight: height } = img;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, width, height);
        alphaMaps.current[route.label] = { width, height, data };
      };
      img.src = `${route.art}/idle.png`;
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
