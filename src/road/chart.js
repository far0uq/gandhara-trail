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

/**
 * Finds room for each stop's name around its dot. Returns each name's
 * centre; below reads best, and it only moves further out when it must.
 */
export function placeNames(stops, [w, h]) {
  const settled = stops.map((s) => ({ x: s.x, y: s.y, w: 22, h: 16 }));
  const clash = (a, b) =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

  return stops.map((stop) => {
    const spots = [];
    for (let out = 0; out < 6; out++) {
      const dy = 34 + out * 14;
      const dx = stop.w / 2 + 22;
      spots.push([0, dy], [0, -dy], [dx, out * 14], [-dx, out * 14], [dx, -out * 14], [-dx, -out * 14]);
    }
    const boxes = spots.map(([dx, dy]) => ({
      x: Math.max(stop.w / 2 + 6, Math.min(w - stop.w / 2 - 6, stop.x + dx)),
      y: Math.max(stop.h, Math.min(h - stop.h, stop.y + dy)),
      w: stop.w,
      h: stop.h,
    }));
    const box = boxes.find((b) => !settled.some((s) => clash(b, s))) ?? boxes[0];
    settled.push(box);
    return { x: box.x, y: box.y };
  });
}
