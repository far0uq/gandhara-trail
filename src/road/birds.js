// Now and then a few birds cross the full map, high over the ground.

const between = (rand, a, b) => a + (b - a) * rand();

/** How long until the next flock, in ms: now and then, never on a beat. */
export function nextFlightIn(rand) {
  return between(rand, 18000, 40000);
}

/**
 * One flock's crossing of a `w`×`h` map: one to three birds, all one way, in a
 * loose line, each { x0, y0, x1, y1, ms, delay, flap, size, facing }. They
 * start and end off the page, keep to its upper three quarters and drift a
 * little up or down on the way.
 */
export function planFlight(rand, w, h) {
  const count = 1 + Math.floor(rand() * 3);
  const facing = rand() < 0.5 ? 1 : -1;
  const y = between(rand, h * 0.18, h * 0.6);
  const drift = between(rand, -h * 0.12, h * 0.12);
  const ms = between(rand, 16000, 22000);
  const [from, to] = facing === 1 ? [-60, w + 60] : [w + 60, -60];
  return Array.from({ length: count }, (_, i) => {
    const y0 = y + (i % 2 ? 1 : -1) * i * between(rand, 8, 16);
    return {
      x0: from - facing * i * between(rand, 18, 34),
      y0,
      x1: to - facing * i * between(rand, 0, 20),
      y1: y0 + drift,
      ms: ms + between(rand, -1500, 1500),
      delay: i * between(rand, 150, 500),
      flap: between(rand, 420, 620),
      size: between(rand, 0.8, 1.1),
      facing,
    };
  });
}

/** Where the wings meet, in the bird's 68×34 drawing. */
export const SHOULDER = [34, 20];

/**
 * One beat of the left wing, pose by pose, each from the tip by way of the
 * elbow to the shoulder: up in a V, out into soft arches, down with the elbow
 * high and the tip hanging, back up through tall arches, and up again. It
 * never lies flat.
 */
export const WINGBEAT = [
  // up
  [[9, 1], [13, 4], [20, 5], [24, 9], [28, 13], [32, 17], SHOULDER],
  // opening out into arches
  [[3, 19], [8, 13], [13, 8], [19, 8], [26, 8], [30, 14], SHOULDER],
  // down: the elbow high, the tip hanging
  [[7, 31], [9, 23], [11, 12], [17, 11], [24, 10], [30, 15], SHOULDER],
  // lifting back: tall arches
  [[6, 22], [8, 14], [12, 6], [18, 5], [25, 5], [30, 13], SHOULDER],
  // up
  [[9, 1], [13, 4], [20, 5], [24, 9], [28, 13], [32, 17], SHOULDER],
];

/** A pose as an SVG path, `mirrored` for the right wing. */
export function wingPath(pose, mirrored = false) {
  const [tip, c1, c2, elbow, c3, c4, shoulder] = pose.map(([x, y]) =>
    `${mirrored ? 2 * SHOULDER[0] - x : x} ${y}`,
  );
  return `M${tip}C${c1} ${c2} ${elbow}C${c3} ${c4} ${shoulder}`;
}

/** How long a flock is up: until its slowest bird is across, in ms. */
export const flightTime = (birds) => Math.max(...birds.map((b) => b.delay + b.ms));

/**
 * The flocks still crossing at `now` (each carries the time it `ends`). The
 * same list when none has landed, so nothing redraws for it.
 */
export function stillFlying(flocks, now) {
  const left = flocks.filter((f) => f.ends > now);
  return left.length === flocks.length ? flocks : left;
}
