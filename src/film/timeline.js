// A route's documentary, as a timeline: the shots one after another, the
// captions that tell it, and a chapter for each site. Everything on screen at
// any moment follows from this and the time alone, so the film can be
// paused, scrubbed or skipped and always shows the right frame.

// every cut is a dissolve this long, centred on the change
export const FADE = 0.4;
// a caption gets this long per word to be read, and never less than MIN
const PER_WORD = 1 / 2.7;
const MIN_READ = 1.8;
// the breath between one caption and the next
const GAP = 0.35;
// a sentence longer than this is shown in two captions
const LONG = 95;

const TITLE_S = 7;
const MAP_LEG_S = 5;
const MAP_ARRIVE_S = 4;
const CARD_S = 6.5;
const PHOTO_MIN_S = 5;
const OUTRO_S = 6;
const CREDITS_S = 17;
const END_S = 7;

/** A passage cut into captions: a sentence each, a long one in two halves. */
export function splitCaptions(text) {
  return text
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z"“‘0-9])/)
    .flatMap((sentence) => (sentence.length > LONG ? halves(sentence) : [sentence]));
}

/** Cut at the pause (a comma, a dash) nearest the middle, or else a space. */
function halves(sentence) {
  const mid = sentence.length / 2;
  const at = (pattern) => {
    let best = -1;
    for (const m of sentence.matchAll(pattern)) {
      const cut = m.index + m[0].length - 1;
      if (cut < 25 || sentence.length - cut < 25) continue;
      if (best < 0 || Math.abs(cut - mid) < Math.abs(best - mid)) best = cut;
    }
    return best;
  };
  let cut = at(/[,;:—] /g);
  if (cut < 0) cut = at(/ /g);
  if (cut < 0) return [sentence];
  return [sentence.slice(0, cut).trimEnd(), sentence.slice(cut).trimStart()];
}

const readFor = (line) => Math.max(MIN_READ, line.split(/\s+/).length * PER_WORD);

/** How long these lines take to tell, one after another. */
const tellFor = (lines) => lines.reduce((sum, line) => sum + readFor(line) + GAP, 0);

/**
 * The film of one route: its story (cinematic.json), the extra lines for it
 * (film.json), and the sites', roads' and legs' data.
 */
export function buildFilm({ route, story, extra = {}, sites, segments, legs }) {
  const shots = [];
  const captions = [];
  const chapters = [];
  let now = 0;
  const shot = (type, length, props = {}) => {
    const s = { id: `${type}-${shots.length}`, type, start: now, end: now + length, props };
    shots.push(s);
    now = s.end;
    return s;
  };
  // captions told one after another from a time; returns when they end
  const tell = (lines, from) => {
    let t = from;
    for (const line of lines) {
      const e = t + readFor(line);
      captions.push({ s: t, e, t: line });
      t = e + GAP;
    }
    return t;
  };

  const number = route.label.replace(/\D/g, "").padStart(2, "0");
  const intro = story.beats.find((b) => b.siteId == null);
  const told = (id) => story.beats.find((b) => b.siteId === id)?.text ?? "";
  const more = extra.sites ?? {};

  // the title, over the first site's model
  shot("model", TITLE_S, {
    index: null,
    id: route.sites[0].id,
    title: { eyebrow: `${route.label} · ${route.sites.length} sites`, name: story.title, subtitle: story.subtitle },
  });

  // the whole route on the map, while the prologue and the route's own
  // opening are told
  chapters.push({ t: now, label: "Introduction" });
  const opening = [...(extra.prologue ?? []), ...(intro ? splitCaptions(intro.text) : [])];
  const mapStart = now;
  const introLength = Math.max(9, tellFor(opening) + 1.2);
  shot("map", introLength, {
    mode: "intro",
    index: null,
    tag: { kicker: `${route.label} · ${route.sites.length} sites`, name: story.title },
  });
  tell(opening, mapStart + 0.6);

  route.sites.forEach((site, i) => {
    const data = sites[site.id] ?? {};
    const prev = route.sites[i - 1];
    const key = prev ? `${prev.id}--${site.id}` : null;
    const segment = key ? segments[key] : null;
    const name = site.name;
    // what the corner card says while this site is on screen
    const tag = { kicker: `Site ${i + 1} of ${route.sites.length}`, name };
    chapters.push({ t: now, label: name, index: i });

    // the map moves on from the last site to this one
    shot("map", prev ? MAP_LEG_S : MAP_ARRIVE_S, {
      mode: prev ? "leg" : "arrive",
      index: i,
      from: prev ? i - 1 : null,
      trace: key ? legs[key] : null,
      leg: segment ? { km: segment.distanceKm, via: segment.distanceVia } : null,
      tag,
    });

    // its words: the extra lines and the tour's, the first part over its
    // model and the rest over its photos
    const lines = [
      ...(more[site.id]?.before ?? []),
      ...splitCaptions(told(site.id)),
      ...(more[site.id]?.after ?? []),
    ];
    const photos = (data.images ?? []).filter(Boolean);
    const onModel = photos.length ? Math.ceil(lines.length * 0.55) : lines.length;
    const first = lines.slice(0, onModel);
    const rest = lines.slice(onModel);

    const model = shot("model", Math.max(9, tellFor(first) + 1.4), { index: i, id: site.id, tag });
    tell(first, model.start + 0.7);

    const restLength = Math.max(PHOTO_MIN_S, tellFor(rest) + 0.8);
    const count = Math.max(1, Math.min(3, photos.length, Math.ceil(restLength / 6)));
    const each = Math.max(PHOTO_MIN_S, restLength / count);
    const photoStart = now;
    for (let p = 0; p < count; p++) {
      shot("photo", each, { index: i, src: photos[p] ?? null, name, tag });
    }
    tell(rest, photoStart + 0.4);

    shot("card", CARD_S, {
      index: i,
      number: i + 1,
      of: route.sites.length,
      name,
      age: data.approximateAge ?? null,
      leg: segment
        ? {
            km: segment.distanceKm,
            via: segment.distanceVia,
            from: prev.name,
            fromNumber: i,
            travel: segment.travel ?? [],
          }
        : null,
    });
  });

  shot("map", OUTRO_S, { mode: "outro", index: null });
  shot("credits", CREDITS_S, { index: null, title: story.title, number });
  shot("end", END_S, { index: null });

  return { duration: now, shots, captions, chapters };
}

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * What shows at time t: each shot on screen, its own time, and how far it
 * has faded in. Across a cut both shots show, the next one dissolving in.
 */
export function framesAt(film, t) {
  const half = FADE / 2;
  const out = [];
  film.shots.forEach((shot, i) => {
    const last = i === film.shots.length - 1;
    const fadeIn = i === 0 ? 1 : smooth((t - (shot.start - half)) / FADE);
    const fadeOut = last ? 1 : 1 - smooth((t - (shot.end - half)) / FADE);
    if (t < shot.start - half || (!last && t > shot.end + half)) return;
    if (i === 0 && t < 0) return;
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0) return;
    out.push({ shot, local: t - shot.start, alpha });
  });
  // the incoming shot dissolves over the outgoing one, which stays whole
  // beneath it, so the frame never thins in the middle of a cut
  if (out.length === 2) out[0].alpha = 1 - out[1].alpha;
  return out;
}

/** The caption up at time t, if any. */
export function captionAt(film, t) {
  return film.captions.find((c) => t >= c.s && t < c.e) ?? null;
}

/** The chapter playing at time t. */
export function chapterAt(film, t) {
  let at = 0;
  film.chapters.forEach((c, i) => {
    if (t >= c.t) at = i;
  });
  return at;
}
