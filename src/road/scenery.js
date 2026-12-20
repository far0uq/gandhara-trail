// What stands along the road: trees, grass and stones throughout, and on the
// longer legs a river to cross or a village to pass.
import { hash } from "./noise.js";
import { LOOK } from "./path.js";

const PER_UNIT = 2;
const TUFT_SHARE = 0.7;
const ROAD_CLEARANCE = 7;
const GRASS_CLEARANCE = 3;
const LONG_LEG_KM = 28;

// share of the non-grass items, the rest being stones. Orchards around
// Taxila, drier ground towards the Khyber, poplars up the Swat valley.
const MIX = [
  { tree: 0.7, poplar: 0.1 },
  { tree: 0.2, poplar: 0.2 },
  { tree: 0.3, poplar: 0.5 },
];

export function buildScenery(road, routeIndex) {
  const { tree, poplar } = MIX[routeIndex] ?? MIX[0];
  const base = (routeIndex + 1) * 5000;
  const from = road.min - 10;
  const to = road.length + 190;

  const samples = [];
  for (let s = from; s < to; s += 2) samples.push(road.at(s));
  // checks the whole road, as it can loop back near itself
  const onRoad = (x, z, clear = ROAD_CLEARANCE) =>
    samples.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < clear);
  // a widening lane from the traveller's eye to each stop, kept clear from
  // a little before they halt
  const lanes = road.stops.flatMap((stop) =>
    [0, 10, 20, 30].map((back) => {
      const [x, z] = road.at(stop.s - LOOK - back);
      const far = Math.hypot(stop.x - x, stop.z - z);
      return { x, z, far, dx: (stop.x - x) / far, dz: (stop.z - z) / far };
    }),
  );
  const hidesStop = (x, z) =>
    lanes.some((lane) => {
      const [tx, tz] = [x - lane.x, z - lane.z];
      const along = tx * lane.dx + tz * lane.dz;
      const across = Math.abs(tx * lane.dz - tz * lane.dx);
      return along > -2 && along < lane.far + 8 && across < 4 + 10 * (along / lane.far);
    });
  const rivers = [];
  const nearRiver = (s) => rivers.some((r) => Math.abs(r - s) < 7);

  const things = [];
  const add = (type, s, off, seed, size) => {
    const [x, z] = road.beside(s, off);
    const low = type === "tuft" || type === "stone";
    if (low && onRoad(x, z, GRASS_CLEARANCE)) return;
    if (!low && type !== "river" && (onRoad(x, z) || hidesStop(x, z))) return;
    things.push({ type, s, x, z, seed, size });
  };

  road.legs
    .filter((leg) => leg.km >= LONG_LEG_KM)
    .forEach((leg, n) => {
      const middle = (leg.from + leg.to) / 2;
      if ((n + routeIndex) % 2 === 0) {
        rivers.push(middle);
        add("river", middle, 0, base + n, 1);
        return;
      }
      // the village settles wherever along the leg has most open ground
      const village = (centre, side) =>
        Array.from({ length: 8 }, (_, i) => {
          const seed = base + 100 + n * 20 + i;
          return [
            centre - 14 + i * 4 + hash(seed) * 2,
            side * (10 + hash(seed + 7) * 20),
            seed,
            0.85 + hash(seed + 3) * 0.4,
          ];
        }).filter(([s, off]) => {
          const [x, z] = road.beside(s, off);
          return !onRoad(x, z) && !hidesStop(x, z);
        });
      const side = n % 4 < 2 ? 1 : -1;
      const best = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]
        .flatMap((t) => [side, -side].map((k) => village(leg.from + t * (leg.to - leg.from), k)))
        .reduce((a, b) => (b.length > a.length ? b : a));
      best.forEach((house) => add("house", ...house));
    });

  const count = Math.round((to - from) * PER_UNIT);
  for (let i = 0; i < count; i++) {
    const seed = base + 400 + i;
    const s = from + hash(seed) * (to - from);
    if (nearRiver(s)) continue;
    const reach = hash(seed + 0.31);
    const off = (hash(seed + 0.57) > 0.5 ? 1 : -1) * (4 + reach * reach * 62);
    const kind = hash(seed + 0.83);
    const rest = (kind - TUFT_SHARE) / (1 - TUFT_SHARE);
    const type =
      kind < TUFT_SHARE
        ? "tuft"
        : rest < tree
          ? "tree"
          : rest < tree + poplar
            ? "poplar"
            : "stone";
    add(type, s, off, seed, 0.75 + hash(seed + 0.11) * 0.6);
  }

  return things.sort((a, b) => a.s - b.s);
}
