import { useEffect, useRef } from "react";
import LEGS from "../data/legs.json";
import SITES from "../data/sites.json";
import { BLEED, drawEdges, drawGround, drawMountains } from "../map/drawLand";
import { layLand } from "../map/layout";
import { ART_H, ART_W, framing } from "../road/chart";
import "./Landscape.css";

/** The transform that puts a route's picture where the page has it. */
function placeArt(route, breakpoint, w, h) {
  const { scale, tx, ty } = framing(route, breakpoint, w, h);
  return new DOMMatrix()
    .translate(tx, ty)
    .scale(scale)
    .translate(ART_W / 2, ART_H / 2)
    .multiply(new DOMMatrix(route.turn))
    .translate(-ART_W / 2, -ART_H / 2);
}

/** One sheet of the landscape, redrawn only when the page changes size. */
function Sheet({ routes, breakpoint, w, h, draw }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    let alive = true;
    const paint = () => {
      if (!alive) return;
      const canvas = canvasRef.current;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round((w + BLEED * 2) * density);
      canvas.height = Math.round((h + BLEED * 2) * density);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(density, 0, 0, density, BLEED * density, BLEED * density);
      const arts = pictures.map((image, i) => ({
        image,
        place: placeArt(routes[i], breakpoint, w, h),
      }));
      draw(ctx, { ...layLand(routes, LEGS, SITES, breakpoint, w, h), arts, w, h });
    };
    // the place names need the handwriting, and the edges the painted lines
    const pictures = routes.map(({ art }) =>
      Object.assign(new Image(), { src: `${art}/idle.png` }),
    );
    Promise.allSettled([
      document.fonts.load('20px "Reenie Beanie"'),
      ...pictures.map((image) => image.decode()),
    ]).then(paint);
    return () => {
      alive = false;
    };
  }, [routes, breakpoint, w, h, draw]);
  return (
    <canvas
      ref={canvasRef}
      className="land"
      style={{ inset: -BLEED, width: w + BLEED * 2, height: h + BLEED * 2 }}
      aria-hidden="true"
    />
  );
}

const mountains = (ctx, land) => {
  const { w, h, unit } = land;
  // they give way to the title, and to the locator, given as
  // [x, y, half width, half height]
  const words =
    w < 768
      ? [[w / 2, 34, w * 0.42, 22], [w - 64, 112, 60, 60]]
      : w < 1025
        ? [[260, 50, 235, 28], [w - 100, 88, 85, 75]]
        : [[290, 74, 235, 30], [w - 125, 120, 90, 100]];
  const clear = (x, y, size) =>
    words.reduce((open, [cx, cy, a, b]) => {
      const gap = Math.hypot(
        Math.max(0, Math.abs(x - cx) - a),
        Math.max(0, Math.abs(y - cy) - b),
      );
      return open * Math.min(1, Math.max(0, (gap - size * 0.35) / 50));
    }, land.clear(x, y, size));
  drawMountains(ctx, { w, unit, reach: h * 0.36, clear });
};

const ground = (ctx, land) => {
  drawGround(ctx, land);
  if (land.w < 1025) return;
  // the land mists over behind the list of routes
  const [x, y, r] = [165, land.h - 150, 250];
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.translate(x, y);
  ctx.scale(1, 0.6);
  const mist = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  mist.addColorStop(0, "rgba(0,0,0,.92)");
  mist.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mist;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
};

/** Over the painted lines rather than under them. */
export const Edges = (props) => <Sheet {...props} draw={drawEdges} />;
export const Mountains = (props) => <Sheet {...props} draw={mountains} />;
export const Ground = (props) => <Sheet {...props} draw={ground} />;
