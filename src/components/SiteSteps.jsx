import { useEffect } from "react";
import { ARROW_BACK, ARROW_ON } from "./arrows";
import warmPhoto from "./warmPhoto";
import { siteCard } from "../data/siteCard";

function Arrow({ on }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={on ? ARROW_ON : ARROW_BACK} />
    </svg>
  );
}

/**
 * A site card's foot: the sites either side of `site` on `route`, each a way
 * on to its card (`onSite`). The first and last have only the one.
 */
function SiteSteps({ route, site, onSite }) {
  const count = route.sites.length;
  // the sites either side open on their first photo: have it ready to paint
  useEffect(() => {
    for (const next of [site + 1, site - 1]) {
      if (next >= 0 && next < count) warmPhoto(siteCard(route, next).images?.[0]);
    }
  }, [route, site, count]);
  return (
    <nav className="route-panel-steps" aria-label="Sites either side">
      {[-1, 1].map((dir) => {
        const next = site + dir;
        if (next < 0 || next >= count) return <span key={dir} />;
        return (
          <button
            type="button"
            key={dir}
            className={`route-panel-step${dir > 0 ? " is-next" : ""}`}
            onClick={() => onSite(next)}
          >
            {dir < 0 && <Arrow />}
            <span className="route-panel-step-text">
              <span className="route-panel-step-label">
                {dir > 0 ? "Next" : "Previous"} · {next + 1}
              </span>
              {route.sites[next].name}
            </span>
            {dir > 0 && <Arrow on />}
          </button>
        );
      })}
    </nav>
  );
}

export default SiteSteps;
