import { test } from "node:test";
import assert from "node:assert/strict";
import { LANDING, step } from "./view.js";

const route = (site = null) => ({ mode: "route", route: "Route#02", site });
const deep = (site, tour = false) => ({ mode: "immersive", route: "Route#02", site, tour });

test("a route opens on its route card", () => {
  assert.deepEqual(step(LANDING, { type: "route", route: "Route#02" }), route());
});
test("a pin or list item opens its site card", () => {
  assert.deepEqual(step(route(), { type: "site", index: 3 }), route(3));
});
test("another route, picked with a site card open, opens on its own card", () => {
  assert.deepEqual(step(route(3), { type: "route", route: "Route#01" }), { mode: "route", route: "Route#01", site: null });
});
test("Esc steps back one layer at a time", () => {
  assert.deepEqual(step(route(3), { type: "back" }), route());
  assert.deepEqual(step(route(), { type: "back" }), LANDING);
  assert.equal(step(LANDING, { type: "back" }), LANDING);
});
test("Immersive view opens at the open site, or the first", () => {
  assert.deepEqual(step(route(4), { type: "immersive" }), deep(4));
  assert.deepEqual(step(route(), { type: "immersive" }), deep(0));
});
test("travelling in Immersive view keeps track of the site reached", () => {
  assert.deepEqual(step(deep(0), { type: "reached", index: 2 }), deep(2));
});
test("leaving Immersive view returns to the route's own card, with no site open", () => {
  assert.deepEqual(step(deep(2), { type: "map" }), route());
  assert.deepEqual(step(deep(2), { type: "back" }), route());
});
test("the tour starts from the beginning, and Esc ends it first", () => {
  assert.deepEqual(step(route(5), { type: "tour" }), deep(0, true));
  assert.deepEqual(step(deep(3), { type: "tour" }), deep(0, true));
  assert.deepEqual(step(deep(4, true), { type: "back" }), deep(4));
});
test("the logo goes home from anywhere", () => {
  assert.deepEqual(step(route(3), { type: "home" }), LANDING);
  assert.deepEqual(step(deep(2, true), { type: "home" }), LANDING);
  assert.equal(step(LANDING, { type: "home" }), LANDING);
});

test("the tour ends once: a second endTour, after Esc already ended it, stays in Immersive view", () => {
  const touring = step(step(LANDING, { type: "route", route: "Route#01" }), { type: "tour" });
  const ended = step(touring, { type: "endTour" });
  assert.deepEqual(ended, { mode: "immersive", route: "Route#01", site: 0, tour: false });
  assert.equal(step(ended, { type: "endTour" }), ended);
});
