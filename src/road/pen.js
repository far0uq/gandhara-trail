// The hand that draws everything: wobbly ink lines and loose washes.
import { hash } from "./noise.js";

// the paper the road is drawn on: the page's own cream (theme.js)
export { CREAM as PAPER } from "../theme.js";

/** "#ff3e37" -> "255,62,55", optionally darkened, for building rgba()s. */
export const rgb = (hex, shade = 1) =>
  [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * shade)).join(",");

/** Runs a smooth line through points, curving between their midpoints. */
function trace(ctx, p) {
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++)
    ctx.quadraticCurveTo(
      p[i][0],
      p[i][1],
      (p[i][0] + p[i + 1][0]) / 2,
      (p[i][1] + p[i + 1][1]) / 2,
    );
  ctx.lineTo(p.at(-1)[0], p.at(-1)[1]);
}

/**
 * A pen loaded with one ink. `boil` is the current redraw: changing it nudges
 * every line very slightly, which is what makes the drawing feel alive.
 */
export function makePen(ctx, ink, boil) {
  const stroke = (pts, width, alpha, seed = 0, wobble = 1.1, passes = 2) => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = `rgba(${ink},${alpha})`;
    for (let k = 0; k < passes; k++) {
      ctx.lineWidth = width * (k ? 0.55 : 1);
      ctx.beginPath();
      trace(
        ctx,
        pts.map(([x, y], i) => {
          const n = seed + i * 3.1 + k * 91 + boil * 17;
          return [
            x + (hash(n) - 0.5) * wobble * 2,
            y + (hash(n + 5) - 0.5) * wobble * 2,
          ];
        }),
      );
      ctx.stroke();
    }
  };

  const fill = (pts, style, curvy = false) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    if (curvy) trace(ctx, pts);
    else pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };

  return { ctx, ink, stroke, fill };
}
