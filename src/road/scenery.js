// What stands along the road: trees, grass and stones throughout, and on the
// longer legs a river to cross or a village to pass.
import { hash } from "./noise.js";

const PER_UNIT = 2;
const TUFT_SHARE = 0.7;
const ROAD_CLEARANCE = 6;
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
  const onRoad = (x, z) =>
    samples.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < ROAD_CLEARANCE + 1);
  const hidesStop = (s, off) =>
    road.stops.some(
      (stop) =>
        s > stop.s - 44 &&
        s < stop.s + 14 &&
        Math.sign(off) === stop.side &&
        Math.abs(off) < 35,
    );
  const rivers = [];
  const nearRiver = (s) => rivers.some((r) => Math.abs(r - s) < 7);

  const things = [];
  const add = (type, s, off, seed, size) => {
    const [x, z] = road.beside(s, off);
    const tall = type !== "tuft" && type !== "stone" && type !== "river";
    if (tall && (onRoad(x, z) || hidesStop(s, off))) return;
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
      const side = n % 4 < 2 ? 1 : -1;
      for (let i = 0; i < 8; i++) {
        const seed = base + 100 + n * 20 + i;
        add(
          "house",
          middle - 14 + i * 4 + hash(seed) * 2,
          side * (10 + hash(seed + 7) * 20),
          seed,
          0.85 + hash(seed + 3) * 0.4,
        );
      }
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
