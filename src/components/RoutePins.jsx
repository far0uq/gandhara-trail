import { useLayoutEffect, useRef, useState } from "react";
import useExitTransition from "../hooks/useExitTransition";

// must match map-pin-icon-out's duration in MapView.css, so the icon stays
// mounted for exactly as long as its fade-out needs to finish
const ICON_EXIT_MS = 250;

// must match .map-pin-icon's width and offsets in MapView.css. Nearly every
// icon is square; the one that isn't names its own side, so a square box is
// what the placement search reasons about.
const ICON_SCALE = 3.8;
const STACK_GAP = 2;
const SIDE_GAP = 8;
// where the balloon's head sits down the pin, matching .map-pin-icon's `top`
const HEAD_CENTRE = 0.225;

// tried in order - directly above reads best, so it only gives way when it
// would bury a neighbouring pin or run off the frame
const PLACEMENTS = ["above", "right", "left", "below"];

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The box the icon would occupy for a given placement. */
function iconBoxFor(placement, rect, size) {
  const cx = rect.left + rect.width / 2;
  const headY = rect.top + rect.height * HEAD_CENTRE;
  switch (placement) {
    case "below":
      return { left: cx - size / 2, right: cx + size / 2,
               top: rect.bottom + STACK_GAP, bottom: rect.bottom + STACK_GAP + size };
    case "right":
      return { left: rect.right + SIDE_GAP, right: rect.right + SIDE_GAP + size,
               top: headY - size / 2, bottom: headY + size / 2 };
    case "left":
      return { left: rect.left - SIDE_GAP - size, right: rect.left - SIDE_GAP,
               top: headY - size / 2, bottom: headY + size / 2 };
    default:
      return { left: cx - size / 2, right: cx + size / 2,
               top: rect.top - STACK_GAP - size, bottom: rect.top - STACK_GAP };
  }
}

/**
 * One numbered pin. Its badge behaves as it always has, but the location
 * icon above it is its own independent thing: hidden until this pin is in
 * focus - hovered directly, hovered via its name in the site list, or its
 * overlay is the one currently open - then it fades in, and fades back out
 * once none of that is true any more.
 */
function LocationPin({ site, index, dimmed, focused, onFocus, onSelect }) {
  const [icon, iconLeaving] = useExitTransition(
    focused && site.icon ? site.icon : null,
    ICON_EXIT_MS,
  );
  const buttonRef = useRef(null);
  // an icon is far bigger than the badge it hangs off, so left where it falls
  // it can sit right on top of a neighbouring pin - which is then both dimmed
  // and hidden, so you end up aiming at a pin you cannot see. This picks a
  // side that keeps it clear. Sites that name their own side skip the search.
  const [auto, setAuto] = useState("above");

  // layout effect, so the side is settled before the icon is ever painted
  useLayoutEffect(() => {
    if (!focused || !site.icon || site.iconSide || !buttonRef.current) return;

    const btn = buttonRef.current;
    const rect = btn.getBoundingClientRect();
    const size = rect.width * ICON_SCALE;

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
      const box = iconBoxFor(placement, rect, size);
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
  }, [focused, site.icon, site.iconSide]);

  // a site can pin its icon to a side rather than leaving it to the search
  const side = site.iconSide ?? auto;
  const placement = side === "above" ? "" : ` is-${side}`;

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`map-pin${dimmed ? " is-dimmed" : ""}`}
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
        <img
          className={`map-pin-icon${iconLeaving ? " is-leaving" : ""}${placement}`}
          src={icon}
          alt=""
          aria-hidden="true"
          draggable="false"
        />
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
        <svg viewBox="0 0 80 178" aria-hidden="true">
          <rect x="38.6" y="96" width="2.8" height="82" fill="currentColor" />
          <path
            d="M40 0C17.9 0 0 17.9 0 40c0 24.1 27.1 51.8 36.4 60.5a5.3 5.3 0 0 0 7.2 0C52.9 91.8 80 64.1 80 40 80 17.9 62.1 0 40 0z"
            fill="currentColor"
          />
          <circle cx="40" cy="39" r="26" fill="#FCFAE9" />
          <text
            x="40"
            y="39"
            textAnchor="middle"
            dominantBaseline="central"
            fill="currentColor"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontSize="34"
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
  // focus can come from more than one place at once - an open overlay holds
  // its marker lit while the pointer lights another - so a pin only counts as
  // in focus when something in the given list actually covers it. The badge
  // uses `focusItems`, which stays lit for an overlay's whole slide-out; the
  // location icon uses `iconFocusItems` instead, built from the overlay's raw
  // intent so it starts fading the moment the overlay starts closing.
  const matches = (list, index) =>
    list.some((focus) =>
      focus.type === "segment"
        ? index === focus.index || index === focus.index + 1
        : focus.index === index,
    );

  return (
    <div className={`map-pins${isExiting ? " is-exiting" : ""}`}>
      {route.sites.map((site, i) =>
        site.pin ? (
          <LocationPin
            key={site.id}
            site={site}
            index={i}
            dimmed={focusItems.length > 0 && !matches(focusItems, i)}
            focused={matches(iconFocusItems, i)}
            onFocus={onFocus}
            onSelect={onSelect}
          />
        ) : null,
      )}
    </div>
  );
}

export default RoutePins;
