// Where everything sits on the pen-drawn map, at full size and in the corner.

// the route artwork's own pixel size, which pins and traces are fractions of
const ART_W = 977;
const ART_H = 648;

/** The full map is laid out in one of these and scaled to the screen. */
export const FRAMES = {
  desktop: [1440, 900],
  tablet: [820, 1180],
  mobile: [390, 844],
};

const OFFSET_KEY = {
  desktop: "offset",
  tablet: "offsetTablet",
  mobile: "offsetMobile",
};

export const artPoint = ([u, v]) => [u * ART_W, v * ART_H];

/** A route's place on the full map, as a scale and slide of its artwork. */
export function framing(route, breakpoint) {
  const [w, h] = FRAMES[breakpoint];
  const [, dx, dy, zoom] = route[OFFSET_KEY[breakpoint]]
    .match(/translate\((-?[\d.]+)%,\s*(-?[\d.]+)%\)\s*scale\(([\d.]+)\)/)
    .map(Number);
  return {
    scale: (w / ART_W) * zoom,
    tx: (w / 2) * (1 - zoom) + (dx / 100) * w,
    ty: (h / 2) * (1 - zoom) + (dy / 100) * h,
  };
}

export function mapPoint(route, pin, breakpoint) {
  const { scale, tx, ty } = framing(route, breakpoint);
  const [x, y] = artPoint(pin);
  return [x * scale + tx, y * scale + ty];
}

/** A route's whole line, in artwork pixels. */
export const chartPoints = (route, legs) =>
  route.sites.slice(0, -1).flatMap((site, i) => {
    const next = route.sites[i + 1];
    return (legs[`${site.id}--${next.id}`] ?? [site.pin, next.pin]).map(artPoint);
  });

/** The scale and slide that centre a line in a box. */
export function fitChart(points, w, h, pad) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(
    (w - pad * 2) / (x1 - x0 || 1),
    (h - pad * 2) / (y1 - y0 || 1),
  );
  return {
    scale,
    tx: w / 2 - ((x0 + x1) / 2) * scale,
    ty: h / 2 - ((y0 + y1) / 2) * scale,
  };
}

/** A smooth SVG path through points. */
export function sketchPath(points) {
  const at = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let d = `M${at(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    d += `Q${at(a)} ${at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])}`;
  }
  return `${d}L${at(points.at(-1))}`;
}

// clear space between a name and the line it belongs to
const LINE_MARGIN = 8;

/**
 * Finds room for each stop's name around its dot, clear of the other names,
 * the dots and the route's own `line`. Returns each name's centre, as near
 * its dot as it can be.
 */
export function placeNames(stops, [w, h], line = []) {
  const settled = stops.map((s) => ({ x: s.x, y: s.y, w: 22, h: 16 }));
  const trail = line.slice(1).flatMap((b, i) => {
    const a = line[i];
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1;
    return Array.from({ length: steps + 1 }, (_, n) => [
      a[0] + ((b[0] - a[0]) * n) / steps,
      a[1] + ((b[1] - a[1]) * n) / steps,
    ]);
  });
  const clash = (a, b) =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
  const onLine = (b) =>
    trail.some(
      ([x, y]) =>
        Math.abs(x - b.x) < b.w / 2 + LINE_MARGIN &&
        Math.abs(y - b.y) < b.h / 2 + LINE_MARGIN,
    );

  return stops.map((stop) => {
    const spots = [];
    const reach = stop.w / 2 + 22;
    for (let dy = -110; dy <= 110; dy += 5)
      for (const t of [0, -0.5, 0.5, -1, 1]) {
        const dx = t * reach;
        // the gap from the dot to the name's nearest edge; below reads best
        const gap = Math.hypot(
          Math.max(0, Math.abs(dx) - stop.w / 2),
          Math.max(0, Math.abs(dy) - stop.h / 2),
        );
        spots.push({ dx, dy, cost: gap + Math.abs(t) * 6 + (dy < 0 ? 3 : 0) });
      }
    const boxes = spots
      .sort((a, b) => a.cost - b.cost)
      .map(({ dx, dy }) => ({ x: stop.x + dx, y: stop.y + dy, w: stop.w, h: stop.h }))
      .filter(
        (b) =>
          b.x - b.w / 2 >= 4 && b.x + b.w / 2 <= w - 4 && b.y >= b.h && b.y <= h - b.h,
      );
    const free = boxes.filter((b) => !settled.some((s) => clash(b, s)));
    const box = free.find((b) => !onLine(b)) ?? free[0] ?? boxes[0] ?? stop;
    settled.push(box);
    return { x: box.x, y: box.y };
  });
}
