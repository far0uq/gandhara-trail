import { useEffect, useLayoutEffect, useRef, useState } from "react";
import useExitTransition from "../hooks/useExitTransition";
import { PIN_HEAD_CENTRE, PIN_VIEW_H, PIN_VIEW_W } from "./pinGeometry";

// must match map-pin-card-out's duration in MapView.css, so the card stays
// mounted for exactly as long as its exit needs to finish
const ICON_EXIT_MS = 250;

// the card's width, its gap from the badge and its height, all as multiples
// of the badge's width - must match --card-w and --card-gap in MapView.css.
// The height is an allowance (square art plus up to two lines of name), so
// the placement search errs on the side of keeping clear.
const CARD_SCALE = 5;
const CARD_GAP = 0.3;
const CARD_ASPECT = 1.34;

// tried in order - directly above reads best, so it only gives way when it
// would bury a neighbouring pin or run off the frame
const PLACEMENTS = ["above", "right", "left", "below"];

const DUOTONE_ID = "map-pin-icon-duotone";

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The box the card would occupy for a given placement. */
function cardBoxFor(placement, rect) {
  const w = rect.width * CARD_SCALE;
  const h = w * CARD_ASPECT;
  const gap = rect.width * CARD_GAP;
  const cx = rect.left + rect.width / 2;
  const headY = rect.top + rect.height * PIN_HEAD_CENTRE;
  switch (placement) {
    case "below":
      return { left: cx - w / 2, right: cx + w / 2,
               top: rect.bottom + gap, bottom: rect.bottom + gap + h };
    case "right":
      return { left: rect.right + gap, right: rect.right + gap + w,
               top: headY - h / 2, bottom: headY + h / 2 };
    case "left":
      return { left: rect.left - gap - w, right: rect.left - gap,
               top: headY - h / 2, bottom: headY + h / 2 };
    default:
      return { left: cx - w / 2, right: cx + w / 2,
               top: rect.top - gap - h, bottom: rect.top - gap };
  }
}

// ---------- icon trimming ----------
//
// the artwork files carry uneven transparent margins (some have a fifth of
// their height empty), which left each drawing floating at a different
// distance inside its card. Each icon is cropped to its visible pixels once,
// in the browser, and the cropped copy is what the card shows.

const trimmed = new Map(); // src -> cropped object URL, or the src on failure
const pending = new Map(); // src -> Promise

function trimIcon(src) {
  if (trimmed.has(src)) return Promise.resolve(trimmed.get(src));
  if (pending.has(src)) return pending.get(src);

  const job = new Promise((resolve) => {
    const done = (url) => {
      trimmed.set(src, url);
      pending.delete(src);
      resolve(url);
    };
    const img = new Image();
    img.onerror = () => done(src);
    img.onload = () => {
      try {
        const { naturalWidth: w, naturalHeight: h } = img;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, w, h);

        let top = h, left = w, right = -1, bottom = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 12) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
        if (right < left) return done(src);

        const cw = right - left + 1;
        const ch = bottom - top + 1;
        const out = document.createElement("canvas");
        out.width = cw;
        out.height = ch;
        out.getContext("2d").drawImage(img, left, top, cw, ch, 0, 0, cw, ch);
        out.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : src));
      } catch {
        done(src);
      }
    };
    img.src = src;
  });
  pending.set(src, job);
  return job;
}

/**
 * The location card's artwork is recoloured into the map's own two inks -
 * dark lines in the chrome's brown, light fills in its paper - so drawings
 * made in different palettes read as one set. Defined once per pin layer.
 */
function DuotoneFilter() {
  return (
    <svg className="map-pin-defs" aria-hidden="true" focusable="false">
      <filter id={DUOTONE_ID} colorInterpolationFilters="sRGB">
        {/* to luminance, keeping alpha */}
        <feColorMatrix
          type="matrix"
          values="0.2126 0.7152 0.0722 0 0
                  0.2126 0.7152 0.0722 0 0
                  0.2126 0.7152 0.0722 0 0
                  0      0      0      1 0"
        />
        {/* dark -> #391701, light -> #FCFAE9 */}
        <feComponentTransfer>
          <feFuncR type="table" tableValues="0.2235 0.9882" />
          <feFuncG type="table" tableValues="0.0902 0.9804" />
          <feFuncB type="table" tableValues="0.0039 0.9137" />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

/**
 * One numbered pin. Its location card is its own independent thing: hidden
 * until this pin is in focus - hovered directly, hovered via its name in the
 * site list, or its overlay is the one currently open - then it springs out
 * of the badge, and tucks back in once none of that is true any more.
 */
function LocationPin({
  site,
  index,
  dimmed,
  hidden,
  focused,
  onFocus,
  onSelect,
}) {
  const [icon, iconLeaving] = useExitTransition(
    focused && site.icon ? site.icon : null,
    ICON_EXIT_MS,
  );
  const buttonRef = useRef(null);
  // a card is far bigger than the badge it hangs off, so left where it falls
  // it can sit right on top of a neighbouring pin - which is then both dimmed
  // and hidden, so you end up aiming at a pin you cannot see. This picks a
  // side that keeps it clear. Sites that name their own side skip the search.
  const [auto, setAuto] = useState("above");

  // layout effect, so the side is settled before the card is ever painted
  useLayoutEffect(() => {
    if (!focused || !site.icon || site.iconSide || !buttonRef.current) return;

    const place = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();

      // every other pin's balloon head - the part that has to stay visible
      const others = [...document.querySelectorAll(".map-pin")]
        .filter((el) => el !== btn)
        .map((el) => {
          const svg = el.querySelector("svg").getBoundingClientRect();
          return { left: svg.left, right: svg.right,
                   top: svg.top, bottom: svg.top + svg.width };
        });

      const frame = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const inFrame = (box) =>
        box.left >= frame.left && box.top >= frame.top &&
        box.right <= frame.right && box.bottom <= frame.bottom;

      let fallback = null;
      for (const placement of PLACEMENTS) {
        const box = cardBoxFor(placement, rect);
        if (!inFrame(box)) continue;
        const hits = others.filter((o) => overlaps(box, o)).length;
        if (hits === 0) {
          setAuto(placement);
          return;
        }
        // keep the least-bad on-screen option in case nothing is fully clear
        if (!fallback || hits < fallback.hits) fallback = { placement, hits };
      }
      setAuto(fallback ? fallback.placement : "above");
    };

    place();

    // a pin can come into focus while the route is still zooming in (the
    // pointer just happens to be where it lands), and a side picked from
    // that mid-zoom position can leave the card off-screen once it settles.
    // So pick again whenever the path layer finishes moving.
    const onSettled = (e) => {
      if (e.target.classList?.contains("map-paths")) place();
    };
    document.addEventListener("transitionend", onSettled);
    return () => document.removeEventListener("transitionend", onSettled);
  }, [focused, site.icon, site.iconSide]);

  // a site can pin its card to a side rather than leaving it to the search
  const side = site.iconSide ?? auto;

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`map-pin${hidden ? " is-hidden" : dimmed ? " is-dimmed" : ""}${
        focused ? " is-focused" : ""
      }`}
      style={{
        left: `${site.pin[0] * 100}%`,
        top: `${site.pin[1] * 100}%`,
      }}
      aria-label={site.name}
      onMouseEnter={() => onFocus({ type: "site", index })}
      onMouseLeave={() => onFocus(null)}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(site, index + 1);
      }}
    >
      {icon && (
        <span
          className={`map-pin-card is-${side}${
            iconLeaving ? " is-leaving" : ""
          }`}
          aria-hidden="true"
        >
          <span className="map-pin-card-art">
            <img
              src={trimmed.get(icon) ?? icon}
              alt=""
              draggable="false"
              style={{ filter: `url(#${DUOTONE_ID})` }}
            />
          </span>
          <span className="map-pin-card-name">{site.name}</span>
        </span>
      )}
      {/* the drop animation lives in here so the button is free to fade on
          its own when another pin is focused */}
      <span
        className="map-pin-drop"
        style={{
          // a custom property rather than animation-delay, so the exit
          // rule's shorthand can reset the stagger back to zero
          "--pin-delay": `${0.05 * index}s`,
        }}
      >
        <svg viewBox={`0 0 ${PIN_VIEW_W} ${PIN_VIEW_H}`} aria-hidden="true">
          <rect
            className="map-pin-stem"
            x="38.75"
            y="96"
            width="2.5"
            height={PIN_VIEW_H - 96}
          />
          <path
            className="map-pin-balloon"
            d="M40 0C17.9 0 0 17.9 0 40c0 24.1 27.1 51.8 36.4 60.5a5.3 5.3 0 0 0 7.2 0C52.9 91.8 80 64.1 80 40 80 17.9 62.1 0 40 0z"
          />
          <text
            className="map-pin-number"
            x="40"
            y="40"
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontSize="36"
            fontWeight="800"
          >
            {index + 1}
          </text>
        </svg>
      </span>
    </button>
  );
}

/**
 * Numbered pins dropped onto a route's location dots. Positions come from each
 * site's `pin` fraction, so the markers stay locked to the artwork at any zoom.
 */
function RoutePins({
  route,
  isExiting,
  focusItems,
  iconFocusItems,
  onFocus,
  onSelect,
}) {
  // crop this route's icons as soon as its pins are up, well before the
  // first hover; re-render once they're in so a card never shows the
  // untrimmed copy for longer than it has to
  const [, setTrimmedCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    route.sites.forEach((site) => {
      if (!site.icon || trimmed.has(site.icon)) return;
      trimIcon(site.icon).then(() => {
        if (!cancelled) setTrimmedCount((n) => n + 1);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [route]);

  // no cards while the route is still zooming in: pins sweep under a resting
  // pointer on the way, which flashed cards on and off before anyone had
  // aimed at anything. Cards are allowed once the path layer stops moving.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const paths = document.querySelector(".map-paths");
    const settle = () => setSettled(true);
    const onEnd = (e) => {
      if (e.target === paths && e.propertyName === "transform") settle();
    };
    paths?.addEventListener("transitionend", onEnd);
    // in case no transition runs at all (already in place, reduced motion)
    const fallback = setTimeout(settle, 1000);
    return () => {
      paths?.removeEventListener("transitionend", onEnd);
      clearTimeout(fallback);
    };
  }, []);

  // focus can come from more than one place at once - an open overlay holds
  // its marker lit while the pointer lights another - so a pin only counts as
  // in focus when something in the given list actually covers it. The badge
  // uses `focusItems`, which stays lit for an overlay's whole slide-out; the
  // location card uses `iconFocusItems` instead, built from the overlay's raw
  // intent so it starts tucking away the moment the overlay starts closing.
  const matches = (list, index) =>
    list.some((focus) =>
      focus.type === "segment"
        ? index === focus.index || index === focus.index + 1
        : focus.index === index,
    );

  const legFocused = focusItems.some((focus) => focus.type === "segment");

  return (
    <div className={`map-pins${isExiting ? " is-exiting" : ""}`}>
      <DuotoneFilter />
      {route.sites.map((site, i) =>
        site.pin ? (
          <LocationPin
            key={site.id}
            site={site}
            index={i}
            dimmed={focusItems.length > 0 && !matches(focusItems, i)}
            // a leg in focus keeps only its two end pins on the map
            hidden={legFocused && !matches(focusItems, i)}
            focused={settled && matches(iconFocusItems, i)}
            onFocus={onFocus}
            onSelect={onSelect}
          />
        ) : null,
      )}
    </div>
  );
}

export default RoutePins;
