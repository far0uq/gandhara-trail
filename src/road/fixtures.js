// loads the real data for the node tests
import { readFileSync } from "node:fs";
import { ROUTES } from "../data/routes.js";
import { buildRoad } from "./path.js";

const read = (name) =>
  JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));

export const LEGS = read("legs");
export const SEGMENTS = read("segments");
export const ROADS = ROUTES.map((route) => ({
  route,
  road: buildRoad(route.sites, LEGS, SEGMENTS),
}));
