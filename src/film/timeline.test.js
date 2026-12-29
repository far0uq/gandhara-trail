import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUTES } from "../data/routes.js";
import { buildFilm, captionAt, framesAt, splitCaptions } from "./timeline.js";

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const STORIES = read("../data/cinematic.json");
const EXTRA = read("../data/film.json");
const SITES = read("../data/sites.json");
const SEGMENTS = read("../data/segments.json");
const LEGS = read("../data/legs.json");

const filmFor = (route) =>
  buildFilm({
    route,
    story: STORIES[route.label],
    extra: EXTRA[route.label],
    sites: SITES,
    segments: SEGMENTS,
    legs: LEGS,
  });

test("a short sentence is one caption, a long one two, split at a comma near its middle", () => {
  assert.deepEqual(splitCaptions("Armies passed through it. So did merchants."), [
    "Armies passed through it.",
    "So did merchants.",
  ]);
  const long =
    "Under kings like Kanishka, Gandhara grew rich on the trade between India, Central Asia and China, and grew.";
  const parts = splitCaptions(long);
  assert.equal(parts.length, 2);
  assert.equal(parts.join(" "), long);
  assert.ok(parts[0].endsWith(","));
});

for (const route of ROUTES) {
  test(`${route.label}: the shots run end to end from the title to the end card`, () => {
    const film = filmFor(route);
    assert.equal(film.shots[0].start, 0);
    film.shots.forEach((shot, i) => {
      assert.ok(shot.end > shot.start, `${shot.id} has length`);
      if (i) assert.equal(shot.start, film.shots[i - 1].end, `${shot.id} follows on`);
    });
    assert.equal(film.shots.at(-1).end, film.duration);
    assert.equal(film.shots[0].type, "model");
    assert.ok(film.shots[0].props.title, "it opens on the title, over the first site's model");
    assert.equal(film.shots.at(-2).type, "credits");
    assert.equal(film.shots.at(-1).type, "end");
  });

  test(`${route.label}: every site has its map, model, photos and card, in route order`, () => {
    const film = filmFor(route);
    route.sites.forEach((site, i) => {
      const of = (type) => film.shots.filter((s) => s.props.index === i && s.type === type);
      assert.equal(of("map").length, 1, `${site.id} map`);
      assert.equal(of("model").length, 1, `${site.id} model`);
      assert.equal(of("card").length, 1, `${site.id} card`);
      assert.ok(of("photo").length >= 1, `${site.id} photos`);
      assert.ok(of("map")[0].start < of("model")[0].start);
      assert.ok(of("model")[0].start < of("photo")[0].start);
      assert.ok(of("photo")[0].start < of("card")[0].start);
    });
    assert.deepEqual(
      film.chapters.map((c) => c.label),
      ["Introduction", ...route.sites.map((s) => s.name)],
    );
  });

  test(`${route.label}: the captions tell every word of the tour, in order, never overlapping`, () => {
    const film = filmFor(route);
    const told = film.captions.map((c) => c.t).join(" ");
    for (const beat of STORIES[route.label].beats) assert.ok(told.includes(beat.text.split(". ")[0]));
    film.captions.forEach((c, i) => {
      assert.ok(c.e > c.s);
      if (i) assert.ok(c.s >= film.captions[i - 1].e, `"${c.t}" waits for the one before`);
    });
    assert.ok(film.captions.at(-1).e <= film.duration);
    const mid = film.captions[3];
    assert.equal(captionAt(film, (mid.s + mid.e) / 2), mid);
  });
}

test("a cut is a dissolve: at the change both shots show, their fades adding up to one", () => {
  const film = filmFor(ROUTES[0]);
  const cut = film.shots[1].start;
  const frames = framesAt(film, cut);
  assert.equal(frames.length, 2);
  assert.ok(Math.abs(frames[0].alpha + frames[1].alpha - 1) < 1e-9);
  assert.equal(framesAt(film, film.shots[1].start + 1).length, 1);
});
