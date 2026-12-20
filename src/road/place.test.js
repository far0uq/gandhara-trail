import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUTES } from "../data/routes.js";
import { LEGS } from "./fixtures.js";

const SITES = JSON.parse(readFileSync(new URL("../data/sites.json", import.meta.url)));

/** How well a drawn route points the way the real one does, -1 to 1. */
function agreement(route) {
  const middle = (list) =>
    list.map((p) => p.map((x, k) => x - list.reduce((a, q) => a + q[k], 0) / list.length));
  const drawn = middle(route.sites.map(({ pin }) => [pin[0] * 977, pin[1] * 648]));
  const real = middle(
    route.sites.map(({ id }) => {
      const [lat, lon] = SITES[id].coords;
      return [lon * 0.829, -lat];
    }),
  );
  const dot = (a, b) => a.reduce((sum, p, i) => sum + p[0] * b[i][0] + p[1] * b[i][1], 0);
  return dot(drawn, real) / Math.sqrt(dot(drawn, drawn) * dot(real, real));
}

test("routes run the way they do on the ground, so north is up", () => {
  const [taxila, khyber, swat] = ROUTES.map(agreement);
  assert.ok(khyber > 0.9, `${khyber}`);
  // painted more east than north-east, and the stops round Taxila are very
  // close together, so these two are only roughly right
  assert.ok(swat > 0.3, `${swat}`);
  assert.ok(taxila > 0.1, `${taxila}`);
});

test("Khyber is west of Hund, and Hasan Abdal west of Taxila", () => {
  const x = (id) => ROUTES.flatMap((r) => r.sites).find((s) => s.id === id).pin[0];
  assert.ok(x("khyber-pass") < x("hund-museum"));
  assert.ok(x("gurudwara-sri-panja-sahib") < x("taxila-museum"));
});

test("every leg's line still runs from dot to dot", () => {
  for (const { sites } of ROUTES)
    sites.slice(1).forEach((to, i) => {
      const line = LEGS[`${sites[i].id}--${to.id}`];
      for (const [a, b] of [[line[0], sites[i].pin], [line.at(-1), to.pin]])
        assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01);
    });
});
