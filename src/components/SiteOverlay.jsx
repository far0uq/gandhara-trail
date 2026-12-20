import { useRef, useState } from "react";

/**
 * Detail panel for a single site. Everything it shows comes from `site`, so it
 * renders any entry from src/data/sites.json unchanged.
 */
function SiteOverlay({ site }) {
  const [broken, setBroken] = useState(() => new Set());
  const [current, setCurrent] = useState(0);
  const trackRef = useRef(null);

  const images = (site.images ?? []).filter((_, i) => !broken.has(i));
  const markBroken = (index) =>
    setBroken((prev) => new Set(prev).add(index));

  // which slide is under the viewport, so the dots can follow a manual scroll
  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    setCurrent((now) => (now === index ? now : index));
  };

  const goTo = (index) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="site-overlay">
      <div className="site-overlay-media">
        {images.length ? (
          <div
            ref={trackRef}
            className="site-overlay-track"
            onScroll={handleScroll}
          >
            {(site.images ?? []).map((src, i) =>
              broken.has(i) ? null : (
                <img
                  key={src}
                  src={src}
                  alt={site.name}
                  draggable="false"
                  onError={() => markBroken(i)}
                />
              ),
            )}
          </div>
        ) : (
          // no photos yet: the site's own drawing stands in
          <img
            className="site-overlay-drawing"
            src={site.icon}
            alt={site.name}
            draggable="false"
          />
        )}

        {images.length > 1 && (
          <div className="site-overlay-dots">
            {images.map((src, i) => (
              <button
                type="button"
                key={src}
                className={`site-overlay-dot${
                  i === current ? " is-current" : ""
                }`}
                aria-label={`Image ${i + 1} of ${images.length}`}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="site-overlay-head">
        <h2 className="site-overlay-name">{site.name}</h2>
        <span className="site-overlay-number">{site.number}</span>
      </div>

      {site.approximateAge && (
        <p className="site-overlay-age">
          {site.approximateAge}
        </p>
      )}

      <hr className="overlay-rule" />

      <div className="site-overlay-description">
        {site.description.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}

export default SiteOverlay;
