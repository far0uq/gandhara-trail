// Where the traveller is standing and how the ground looks from there.
import { LOOK } from "./path.js";

const PHONE_W = 768;
const EYE = 3;
// the drawings were made from above, so each stop is seen from a lookout
const CLIMB = 8.5;
const CLIMB_BEFORE = 40;
const CLIMB_AFTER = 34;
// the least space kept between a drawing and the side of the screen, in px
const EDGE = 14;
/** How wide a stop's drawing stands, in road units. */
export const STOP_W = 12;

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const rise = (halt, pos) =>
  pos <= halt
    ? smoothstep(halt - CLIMB_BEFORE, halt, pos)
    : smoothstep(halt + CLIMB_AFTER, halt, pos);

/** 1 when halted at a stop, easing to 0 out on the road. */
export const lookout = (road, pos) =>
  Math.max(...road.stops.map((stop) => rise(stop.s - LOOK, pos)));

export const toView = (cam, x, z) => {
  const dx = x - cam.x;
  const dz = z - cam.z;
  return [dx * cam.fz - dz * cam.fx, dx * cam.fx + dz * cam.fz];
};

export const project = (cam, X, Y, Z) => [
  cam.cx + (cam.focal * X) / Z,
  cam.horizon + (cam.focal * (cam.h - Y)) / Z,
];

/**
 * The view from `pos`. `bob` is how much of the walking bob shows, and `aside`
 * how far the view turns to take in the drawings by the road, both 0 to 1.
 */
export function cameraAt(
  road,
  pos,
  { w, h, altitude = 0, shift = 0, zoom = 1, drop = 0, bob = 1, aside = 1 },
) {
  const [x, z] = road.at(pos);
  const yaw = road.gaze(pos);
  const fx = Math.cos(yaw);
  const fz = Math.sin(yaw);
  const up = lookout(road, pos);
  const phone = w < PHONE_W;

  const cam = {
    pos,
    x,
    z,
    fx,
    fz,
    yaw,
    h: EYE + up * CLIMB + altitude + bob * Math.sin(pos * 1.1) * 0.05,
    horizon: h * (0.45 - up * 0.17) + drop,
    focal: Math.min(h * 0.95, w * (phone ? 1.35 : 0.85)) * zoom,
    cx: w / 2 + shift,
  };

  // turn just enough to take in the whole drawing at each stop. A phone has
  // no width to spare, so it faces each one squarely
  for (const stop of road.stops) {
    const near = aside * rise(stop.s - LOOK, pos);
    if (!near) continue;
    const [X, Z] = toView(cam, stop.x, stop.z);
    const size = cam.focal / Math.max(Z, 20);
    const x = w / 2 + X * size;
    const half = (STOP_W * stop.scale * size) / 2 + EDGE;
    const wanted = phone ? w / 2 : clamp(x, half, Math.max(half, w - half));
    cam.cx += near * (wanted - x);
  }
  return cam;
}

/** How far to slide the view so a stop sits centred beside an open panel. */
export const panelShift = (stopX, w, panelLeft) =>
  Math.min(panelLeft, w) / 2 - stopX;

/** The slide and zoom that fit a stop's whole drawing beside an open panel. */
export function besidePanel(road, index, { w, h, left }) {
  const stop = road.stops[index];
  const halted = (zoom) => {
    const cam = cameraAt(road, stop.s - LOOK, { w, h, zoom, bob: 0 });
    const [X, Z] = toView(cam, stop.x, stop.z);
    return { x: project(cam, X, 0, Z)[0], width: (STOP_W * stop.scale * cam.focal) / Z };
  };
  const zoom = Math.min(1, (left * 0.92) / halted(1).width);
  return { zoom, shift: panelShift(halted(zoom).x, w, left) };
}

/**
 * Where the tour holds a stop's drawing: the middle of the screen, moved and
 * shrunk only as far as the narration above it and the controls below need.
 */
export function spotlight({ w, h, top, bottom, aspect }) {
  const high = Math.min(h * 0.26, w * 0.5 * aspect, bottom - top);
  const y = clamp((h - high) / 2, top, bottom - high);
  const wide = high / aspect;
  return { x: (w - wide) / 2, y, w: wide, h: high };
}

/**
 * How a drawing held mid-screen looks from `d` units past the place it's seen
 * from. It comes up out of the distance, pencil first, and is full size at 0;
 * one that has been `left` fades from how it looked then, as { at, alpha, ink },
 * and is gone within a few steps either way.
 */
export const midScreen = (d, left = null) => ({
  grow: 1 / (1 - clamp(d / LOOK, -2, 0.7)),
  alpha: left
    ? left.alpha * (1 - smoothstep(3, 24, Math.abs(d - left.at)))
    : d > 0
      ? 1 - smoothstep(3, 24, d)
      : smoothstep(-50, -16, d),
  ink: left ? left.ink : smoothstep(-36, -6, d),
});
