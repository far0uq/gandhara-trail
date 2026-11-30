import { PIN_ASPECT } from "./pinGeometry";

// the artwork's own pixel size - pin fractions map straight onto it
const ART_W = 977;
const ART_H = 648;

const LEG_COLOUR = "currentColor";

// how far the pill floats above the leg, and the breathing room it keeps from
// a pin balloon
const PILL_LIFT = 34;
const LABEL_MARGIN = 3;

// search grid for dodging a pin: how finely to walk the leg, how far the pill
// may step off the tick, and how much more that costs than simply sliding
const ALONG_STEP = 3;
const SHIFT_STEP = 4;
const MAX_SHIFT = 76;
const OFF_AXIS_COST = 1.6;

/** Smooth polyline: curve through the midpoints, using each point as the
 *  control handle, so the traced centreline reads as a flowing path. */
function smoothPath(points) {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M${points[0][0]} ${points[0][1]}L${points[1][0]} ${points[1][1]}`;
  }
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    d += `Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`;
  }
  const last = points[points.length - 1];
  d += `L${last[0]} ${last[1]}`;
  return d;
}

/** Arc-length walker: measuring by length rather than by index keeps the
 *  spacing even however densely a leg happens to be traced. */
function arcLength(points) {
  const spans = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1],
    );
    spans.push(len);
    total += len;
  }
  const at = (target) => {
    let walked = 0;
    for (let i = 0; i < spans.length; i++) {
      if (walked + spans[i] >= target) {
        const t = spans[i] ? (target - walked) / spans[i] : 0;
        return [
          points[i][0] + (points[i + 1][0] - points[i][0]) * t,
          points[i][1] + (points[i + 1][1] - points[i][1]) * t,
        ];
      }
      walked += spans[i];
    }
    return points[points.length - 1];
  };
  return { total, at };
}

// a pin balloon hangs above its dot, so it occupies a known box that the
// labels have to keep out of - sized from the shared pin geometry

const overlaps = (a, b) =>
  a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

const pinBox = (pin, widthRatio) => {
  const w = widthRatio * ART_W;
  return {
    x1: pin[0] * ART_W - w / 2,
    x2: pin[0] * ART_W + w / 2,
    y1: pin[1] * ART_H - w * PIN_ASPECT,
    y2: pin[1] * ART_H,
  };
};

// the ground a label covers: the pill itself plus the tick dropping to the leg
const labelBox = (anchor, pillX, pillW) => ({
  x1: pillX - pillW / 2 - LABEL_MARGIN,
  x2: pillX + pillW / 2 + LABEL_MARGIN,
  y1: anchor[1] - PILL_LIFT - LABEL_MARGIN,
  y2: anchor[1] + LABEL_MARGIN,
});

/** Where to hang a leg's distance pill: an anchor on the leg for the tick, and
 *  the pill's own centre.
 *
 *  The visual middle is the ideal, but a leg shorter than a balloon is tall has
 *  no point along it that clears its own end pins, so the pill can also step
 *  sideways off the tick. Candidates are scored so it only moves as far as it
 *  has to, and sliding along the leg is preferred to going off-axis.
 *
 *  It dodges every pin on the route, not just the leg's own two - a label can
 *  drift under the balloon of a site it has nothing to do with. */
function labelPlacementOf(points, pinBoxes, pillW) {
  const { total, at } = arcLength(points);
  const middle = total / 2;
  const boxes = pinBoxes;
  const half = pillW / 2;

  const clears = (anchor, pillX) => {
    if (pillX - half < 2 || pillX + half > ART_W - 2) return false;
    return !boxes.some((box) => overlaps(labelBox(anchor, pillX, pillW), box));
  };

  let best = null;
  for (let along = 0; along <= middle; along += ALONG_STEP) {
    const stops = along === 0 ? [middle] : [middle - along, middle + along];
    for (const s of stops) {
      if (s < 0 || s > total) continue;
      const anchor = at(s);
      for (let shift = 0; shift <= MAX_SHIFT; shift += SHIFT_STEP) {
        const lanes =
          shift === 0 ? [anchor[0]] : [anchor[0] - shift, anchor[0] + shift];
        for (const pillX of lanes) {
          if (!clears(anchor, pillX)) continue;
          const cost = along + shift * OFF_AXIS_COST;
          if (!best || cost < best.cost) best = { anchor, pillX, cost };
        }
      }
    }
  }

  const fallback = at(middle);
  return best ?? { anchor: fallback, pillX: fallback[0] };
}

/**
 * The "Toggle Distances" layer: each leg follows the route's own centreline
 * between neighbouring pins, labelled with the distance and clickable to open
 * that segment's details.
 */
function RouteDistances({
  pinWidthRatio,
  route,
  segments,
  legs,
  isExiting,
  focusItems,
  hoverItem,
  onFocus,
  onSelect,
}) {
  // a leg's line and its label live in separate groups so the labels can all
  // paint last, which rules out :hover for this
  // a leg in focus hides every other leg and label outright, so it reads on
  // its own; a pin in focus covers no leg, so every leg just falls back
  const legFocused = focusItems.some((focus) => focus.type === "segment");
  const covered = (index) =>
    focusItems.some(
      (focus) => focus.type === "segment" && focus.index === index,
    );
  const legState = (index) => {
    if (!focusItems.length || covered(index)) return "";
    return legFocused ? " is-hidden" : " is-dimmed";
  };

  const pinBoxes = route.sites
    .filter((site) => site.pin)
    .map((site) => pinBox(site.pin, pinWidthRatio));

  const drawn = [];
  for (let i = 0; i < route.sites.length - 1; i++) {
    const from = route.sites[i];
    const to = route.sites[i + 1];
    if (!from.pin || !to.pin) continue;

    const key = `${from.id}--${to.id}`;
    // fall back to a straight run if a leg was never traced
    const norm = legs[key] ?? [from.pin, to.pin];
    const points = norm.map(([x, y]) => [x * ART_W, y * ART_H]);
    drawn.push({ index: i, key, points });
  }

  // labels are placed in one pass rather than per-render-item, so each one can
  // also keep clear of the pills already settled
  const settled = [];
  const labelled = drawn.map(({ key, points }) => {
    const record = segments[key];
    const text = record ? `${record.distanceKm}km` : "";
    const pillW = text.length * 6.4 + 15;
    const { anchor, pillX } = labelPlacementOf(
      points,
      [...pinBoxes, ...settled],
      pillW,
    );
    settled.push(labelBox(anchor, pillX, pillW));
    return { text, pillW, anchor, pillX };
  });

  return (
    <svg
      className={`map-distances${isExiting ? " is-exiting" : ""}${
        hoverItem?.type === "segment" ? " is-raised" : ""
      }`}
      viewBox={`0 0 ${ART_W} ${ART_H}`}
    >
      {/* every leg is drawn before any label, so a neighbouring leg can never
          end up painted across a distance pill */}
      {drawn.map(({ key, index, points }) => {
        const d = smoothPath(points);
        return (
          <g
            key={key}
            className={`map-distance${legState(index)}`}
            onMouseEnter={() => onFocus({ type: "segment", index })}
            onMouseLeave={() => onFocus(null)}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(index);
            }}
          >
            <path
              d={d}
              fill="none"
              stroke={LEG_COLOUR}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* invisible, but wide enough to be comfortable to click */}
            <path
              d={d}
              fill="none"
              stroke="none"
              strokeWidth="30"
              pointerEvents="stroke"
            />
          </g>
        );
      })}

      {drawn.map(({ key, index }, i) => {
        const {
          text: label,
          pillW,
          anchor: [midX, midY],
          pillX,
        } = labelled[i];
        const pillY = midY - PILL_LIFT;

        return (
          <g
            key={key}
            className={`map-distance${legState(index)}`}
            onMouseEnter={() => onFocus({ type: "segment", index })}
            onMouseLeave={() => onFocus(null)}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(index);
            }}
          >
            {/* leans over when the pill had to step aside for a balloon */}
            <line
              x1={midX}
              y1={midY}
              x2={pillX}
              y2={pillY + 19}
              stroke={LEG_COLOUR}
              strokeWidth="2.2"
            />
            <rect
              x={pillX - pillW / 2}
              y={pillY}
              width={pillW}
              height={19}
              rx="9.5"
              fill="#FCFAE9"
              stroke={LEG_COLOUR}
              strokeWidth="2"
            />
            <text
              x={pillX}
              y={pillY + 9.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill={LEG_COLOUR}
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontSize="10"
              fontWeight="800"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default RouteDistances;
