import { test } from "node:test";
import assert from "node:assert/strict";
import { isPanorama } from "./panorama.js";

test("a photo twice as wide as it is tall or more is a panorama", () => {
  assert.equal(isPanorama(1280, 319), true); // Dharmarajika
  assert.equal(isPanorama(1600, 753), true); // Peshawar Museum
  assert.equal(isPanorama(2600, 1158), true); // Udegram
  assert.equal(isPanorama(2000, 1000), true);
});

test("ordinary and tall photos are not", () => {
  assert.equal(isPanorama(1600, 1067), false);
  assert.equal(isPanorama(1080, 1350), false);
  assert.equal(isPanorama(0, 0), false);
});
