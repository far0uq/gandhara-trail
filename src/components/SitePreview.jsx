import SEGMENTS from "../data/segments.json";
import "./RouteStops.css";
import "./SitePreview.css";
import { siteNote } from "../road/notes";

/**
 * On the full map, the sites of the route being pointed at. Every route's list
 * is always there, unseen, so that one can leave while the next arrives.
 */
function SitePreview({ routes, shown }) {
  return routes.map((route) => {
    const rows = Math.ceil(route.sites.length / 2);
    return (
      <div
        key={route.label}
        className={`site-preview${shown === route.label ? " is-shown" : ""}`}
        style={{ "--route": route.color, "--rows": rows, "--row-h": rows > 3 ? "40px" : "54px" }}
        aria-hidden="true"
      >
        <ol className="stops-list">
          {route.sites.map((site, i) => {
            const ends = i === route.sites.length - 1 || (i + 1) % rows === 0;
            return (
              <li key={site.id} className={ends ? "is-end" : undefined} style={{ "--order": i }}>
                <span className="stops-item">
                  <span className="stops-dot">{i + 1}</span>
                  <span className="stops-text">
                    <span className={`stops-name${site.name.length > 19 ? " is-long" : ""}`}>
                      {site.name}
                    </span>
                    <span className="stops-note">{siteNote(route.sites, i, SEGMENTS)}</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  });
}

export default SitePreview;
