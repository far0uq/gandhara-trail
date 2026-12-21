// Zooming in on the full map, and gliding the road view in time with a panel.

/** A pan that keeps the map covering the screen, at zoom `z`. */
export function clampPan({ x, y }, z, { w, h }) {
  const keep = (v, size) => Math.min(0, Math.max(size * (1 - z), v)) || 0;
  return { x: keep(x, w), y: keep(y, h) };
}

/** The pan that zooms from `z0` to `z1` about the middle of the screen. */
export function zoomAbout(pan, z0, z1, size) {
  const [cx, cy] = [size.w / 2, size.h / 2];
  return clampPan(
    { x: cx - ((cx - pan.x) / z0) * z1, y: cy - ((cy - pan.y) / z0) * z1 },
    z1,
    size,
  );
}

// off quickly and a long, gentle stop, as the panels slide
const settle = (k) => 1 - (1 - k) ** 3;

/**
 * A value that moves to each new `target` over `ms`, as of `now`. Pass back
 * what it returns; a target changed partway carries on from where it is.
 */
export function glide(state, target, now, ms) {
  const at = (s) => {
    const k = Math.min(1, Math.max(0, (now - s.start) / ms));
    return s.from + (s.to - s.from) * settle(k);
  };
  if (!state) return { from: target, to: target, start: now, value: target };
  const next =
    target === state.to ? state : { from: at(state), to: target, start: now };
  return { ...next, value: at(next) };
}

/** As close in as the map goes. */
export const MAX_ZOOM = 3;

/** Where a turn of the wheel takes the zoom: in for up, out for down. */
export const wheelZoom = (z, deltaY) =>
  Math.min(MAX_ZOOM, Math.max(1, z * Math.exp(-deltaY * 0.0022)));

/** The pan that zooms from `z0` to `z1` keeping the place under `at` still. */
export function anchorPan(at, pan, z0, z1, size) {
  return clampPan(
    { x: at.x - ((at.x - pan.x) / z0) * z1, y: at.y - ((at.y - pan.y) / z0) * z1 },
    z1,
    size,
  );
}

/** How far the map gives when pushed `over` px past its edge: a little at
 *  first, then less and less, as against something soft. */
export function stretch(over, dim) {
  const most = Math.min(90, dim * 0.1);
  return Math.sign(over) * most * (Math.abs(over) / (Math.abs(over) + most));
}

/** One step of a soft spring pulling `x` back to 0, with a little wobble. */
export function spring({ x, v }, ms) {
  const steps = Math.max(1, Math.ceil(ms / 8));
  const dt = ms / 1000 / steps;
  for (let i = 0; i < steps; i++) {
    v += (-280 * x - 14 * v) * dt;
    x += v * dt;
  }
  return { x, v };
}
