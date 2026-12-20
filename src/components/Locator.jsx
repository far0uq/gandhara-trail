import { KP, PUNJAB } from "../data/land";
import { ROUTES } from "../data/routes";
import SITES from "../data/sites.json";
import "./Locator.css";

// the locator's frame, in degrees, squashed sideways as the ground is this far
// north. It takes in KP and the edge of Punjab, where some of Route 1 is
const [WEST, EAST, SOUTH, NORTH] = [69, 74.3, 30.9, 37];
const SQUASH = 0.83;
const SIZE = 30;
const place = ([lat, lon]) => [(lon - WEST) * SQUASH * SIZE, (NORTH - lat) * SIZE];
const path = (line) =>
  `M${line.map((p) => place(p).map((n) => n.toFixed(1)).join(" ")).join("L")}`;
const WIDE = (EAST - WEST) * SQUASH * SIZE;
const HIGH = (NORTH - SOUTH) * SIZE;

/** A small map of where in the country the routes are. */
function Locator() {
  return (
    <figure className="locator">
      <svg
        viewBox={`0 0 ${WIDE} ${HIGH}`}
        role="img"
        aria-label="Where the three routes are in Khyber Pakhtunkhwa and northern Punjab"
      >
        <path
          d={path(PUNJAB)}
          clipPath="url(#locator-frame)"
          fill="none"
          stroke="currentColor"
          strokeDasharray="3 4"
          strokeLinecap="round"
          opacity="0.55"
        />
        <clipPath id="locator-frame">
          <rect width={WIDE} height={HIGH} />
        </clipPath>
        {/* outlined first, then filled, so no line shows where they meet */}
        {KP.map((part, i) => (
          <path key={i} d={`${path(part)}Z`} fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="3.4" />
        ))}
        {KP.map((part, i) => (
          <path key={i} d={`${path(part)}Z`} fill="#f6e8bf" stroke="#f6e8bf" strokeWidth="0.6" />
        ))}
        {ROUTES.map((route) => (
          <path
            key={route.label}
            d={path(route.sites.map(({ id }) => SITES[id].coords))}
            fill="none"
            stroke={route.color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
          />
        ))}
      </svg>
      <figcaption>Khyber Pakhtunkhwa</figcaption>
    </figure>
  );
}

export default Locator;
