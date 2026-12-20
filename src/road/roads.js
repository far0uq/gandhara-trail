// each route's road, built once and shared by the road view and the map
import LEGS from "../data/legs.json";
import SEGMENTS from "../data/segments.json";
import { buildRoad } from "./path";

const roads = new Map();

export function roadFor(route) {
  if (!roads.has(route.label))
    roads.set(route.label, buildRoad(route.sites, LEGS, SEGMENTS));
  return roads.get(route.label);
}
