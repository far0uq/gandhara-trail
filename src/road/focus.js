import { smoothstep } from "./camera.js";

// a milestone's words come into view from this far down the road, and are
// sharp and whole by this near
const FAR = 100;
const NEAR = 55;
// how soft they are at their first, as a share of the stone's own size
const SOFTEST = 0.16;

/**
 * How a milestone's words read at depth `Z`: `clear` from 0 (not yet there)
 * to 1, and `blur`, as a share of the stone's size, from soft to none.
 */
export function inFocus(Z) {
  const clear = smoothstep(FAR, NEAR, Z);
  return { clear, blur: (1 - clear) * SOFTEST };
}

// the copies of a blur: one in the middle and a ring around it
const RING = 8;

/**
 * The canvas has no blur, so words are softened by drawing them a few times,
 * offset `radius` px around where they are. Each copy's alpha is set so that
 * together they're as strong as `alpha` drawn once.
 */
export function blurCopies(alpha, radius) {
  if (radius < 0.3) return [{ dx: 0, dy: 0, alpha }];
  const n = RING + 1;
  const each = 1 - (1 - alpha) ** (1 / n);
  const ring = Array.from({ length: RING }, (_, i) => {
    const a = (i / RING) * Math.PI * 2;
    return { dx: Math.cos(a) * radius, dy: Math.sin(a) * radius, alpha: each };
  });
  return [{ dx: 0, dy: 0, alpha: each }, ...ring];
}
