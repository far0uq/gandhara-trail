import { useEffect, useRef } from "react";
import { roadFor } from "../road/roads";
import "./RouteStops.css";

// a name past this many letters needs two lines
const LONG = 19;

/**
 * Every site on a route, listed along a length of its painted line. Picking
 * one goes there; picking the one you're at opens its details.
 */
function RouteStops({ route, strip, current, pointed, onPoint, onPick, onOpen }) {
  const listRef = useRef(null);
  const { legs } = roadFor(route);
  const rows = Math.ceil(route.sites.length / 2);

  // on a phone the list runs off the side, so it follows the traveller
  useEffect(() => {
    const list = listRef.current;
    const item = list.children[current];
    if (!strip || !item) return;
    list.scrollTo({
      left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [strip, current]);

  return (
    <nav
      className={`stops${strip ? " is-strip" : ""}`}
      style={{
        "--route": route.color, "--rows": rows,
        // shorter routes have the height to give long names more room
        "--row-h": rows > 3 ? "40px" : "54px",
      }}
      aria-label={`Sites on ${route.label}`}
    >
      <ol ref={listRef} className="stops-list">
        {route.sites.map((site, i) => {
          const here = i === current;
          const km = i > 0 ? Math.round(legs[i - 1].km) : null;
          // the line stops at the foot of each column, and at the last site
          const ends =
            i === route.sites.length - 1 || (!strip && (i + 1) % rows === 0);
          return (
            <li key={site.id} className={ends ? "is-end" : undefined}>
              <button
                type="button"
                className={`stops-item${here ? " is-here" : ""}${
                  pointed === i ? " is-pointed" : ""
                }`}
                aria-current={here ? "location" : undefined}
                aria-label={
                  here ? `${site.name}, details` : `Go to ${site.name}`
                }
                onClick={() => (here ? onOpen(i) : onPick(i))}
                onMouseEnter={() => onPoint?.(i)}
                onMouseLeave={() => onPoint?.(null)}
                onFocus={() => onPoint?.(i)}
                onBlur={() => onPoint?.(null)}
              >
                <span className="stops-dot">{i + 1}</span>
                <span className="stops-text">
                  <span className={`stops-name${site.name.length > LONG ? " is-long" : ""}`}>{site.name}</span>
                  <span className="stops-note">
                    {here ? "you are here" : km == null ? "the start" : `${km || "<1"} km on`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default RouteStops;
