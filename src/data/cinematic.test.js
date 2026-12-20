import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUTES } from "./routes.js";

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const STORIES = read("./cinematic.json");

// how each site is named in the words themselves
const SPOKEN = {
  "taxila-museum": "Taxila Museum",
  dharmarajika: "Dharmarajika",
  julian: "Jaulian",
  "bhamala-stupa": "Bhamala",
  "gurudwara-sri-panja-sahib": "Panja Sahib",
  "hund-museum": "Hund",
  "aziz-dheri": "Aziz Dheri",
  "peshawar-museum": "Peshawar Museum",
  "gor-ghatri": "Gor Khatri",
  "khyber-pass": "Khyber",
  "shapola-stupa": "Sphola",
  "takht-i-bahi": "Takht-i-Bahi",
  "ashoka-rock-edicts": "Ashoka",
  "jamal-ghari": "Jamal Garhi",
  "baziri-barikot": "Barikot",
  "ghaznavi-mosque": "Udegram",
  "saidu-stupa": "Saidu",
  "swat-museum": "Swat Museum",
  "amluk-dara-stupa": "Amluk Dara",
};

for (const route of ROUTES) {
  const { beats } = STORIES[route.label];

  test(`${route.label}: the tour tells every site, in order`, () => {
    assert.deepEqual(
      beats.map((beat) => beat.siteId),
      [null, ...route.sites.map((site) => site.id)],
    );
  });

  test(`${route.label}: each passage opens on its own site`, () => {
    for (const { siteId, text } of beats.slice(1))
      assert.ok(text.split(/[.!?] /)[0].includes(SPOKEN[siteId]), siteId);
  });
}
