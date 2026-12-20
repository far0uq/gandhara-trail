import { KP, PUNJAB } from "../data/land";
import { ROUTES } from "../data/routes";
import SITES from "../data/sites.json";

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

/** A compass, and a small map of where in the country the routes are. */
function Bearings() {
  return (
    <div className="bearings">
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

      <figure className="compass">
        <svg viewBox="0 0 100 106" role="img" aria-label="North is up">
          <g fill="none" stroke="currentColor" strokeLinecap="round">
            <path strokeWidth="1.6" d="M50 18c21-1 37 15 37 36S71 91 50 91 13 75 13 54 28 18 51 18" />
            <path strokeWidth="0.8" opacity="0.6" d="M49 23c18-1 33 13 33 31S68 86 50 86 18 72 18 54 31 23 50 22" />
            <path strokeWidth="1.2" d="M87 54h7M6 54h7M50 91v7M76 28l3-3M76 80l3 3M24 80l-3 3M24 28l-3-3" />
          </g>
          <g className="compass-needle" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.3">
            <path fill="#fdf9e3" d="M50 54 37 41l9 13-9 13 13-9 13 9-9-13 9-13-13 9z" />
            <path fill="#ff3e37" d="m50 24 7 30H43z" />
            <path fill="#fdf9e3" d="m50 84 7-30H43z" />
            <path fill="none" strokeWidth="0.8" d="M50 25v58" />
          </g>
          <text x="50" y="12" textAnchor="middle" fill="currentColor" fontFamily='"Panchang", serif' fontSize="13" fontWeight="700">
            N
          </text>
        </svg>
        <figcaption>not to scale</figcaption>
      </figure>
    </div>
  );
}

export default Bearings;
