import { test } from "node:test";
import assert from "node:assert/strict";
import { siteNote } from "./notes.js";

const sites = [{ id: "a" }, { id: "b" }, { id: "c" }];
const segments = { "a--b": { distanceKm: 33.6 }, "b--c": { distanceKm: 0.3 } };

test("the first site is the start", () => {
  assert.equal(siteNote(sites, 0, segments), "the start");
});

test("later sites say how far on, rounded, never zero", () => {
  assert.equal(siteNote(sites, 1, segments), "34 km from Site 1");
  assert.equal(siteNote(sites, 2, segments), "<1 km from Site 2");
});
