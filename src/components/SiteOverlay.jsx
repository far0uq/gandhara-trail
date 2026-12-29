import { useCallback, useEffect, useRef, useState } from "react";
import { prefersStill } from "../hooks/useTravel";
import { isPanorama } from "../road/panorama";
import { ARROW_BACK, ARROW_ON } from "./arrows";
import { hasModel } from "../road/site3d/models";
import ModelView, { ModelButton } from "./ModelView";
import PanoramaView from "./PanoramaView";
import warmPhoto from "./warmPhoto";

/**
 * Detail panel for a single site. Everything it shows comes from `site`, so it
 * renders any entry from src/data/sites.json unchanged.
 */
function SiteOverlay({ site }) {
  const [broken, setBroken] = useState(() => new Set());
  const [current, setCurrent] = useState(0);
  // the photos found, once loaded, to be panoramas, and the one shown whole
  const [wide, setWide] = useState(() => new Set());
  const [whole, setWhole] = useState(null);
  const trackRef = useRef(null);
  const closeWhole = useCallback(() => setWhole(null), []);
  // SPIKE: the site's 3D model, shown large
  const [model, setModel] = useState(false);
  const closeModel = useCallback(() => setModel(false), []);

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

  // the pictures either side of this one, ready before an arrow asks
  const [after, before] = [images[current + 1], images[current - 1]];
  useEffect(() => {
    warmPhoto(after);
    warmPhoto(before);
  }, [after, before]);

  const goTo = (index) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({
      left: index * track.clientWidth,
      behavior: prefersStill() ? "auto" : "smooth",
    });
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
                  // decoded off to the side, so the panel's slide never waits
                  // on it; the next ones along are decoded ahead (below), so
                  // an arrow never shows a blank before its picture
                  decoding="async"
                  onError={() => markBroken(i)}
                  onLoad={(e) => {
                    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                    if (isPanorama(w, h)) setWide((prev) => new Set(prev).add(src));
                  }}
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

        {wide.has(images[current]) && (
          <button
            type="button"
            className="site-overlay-whole"
            onClick={() => setWhole(images[current])}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5V4.2h5.3M14.7 4.1H20v5.3M20 14.6v5.2h-5.3M9.3 19.9H4v-5.3" />
            </svg>
            Panorama · see it whole
          </button>
        )}

        {hasModel(site.id) && (
          <ModelButton className="site-overlay-model" onClick={() => setModel(true)} />
        )}

        {images.length > 1 &&
          [-1, 1].map((dir) => {
            const next = current + dir;
            const atEnd = next < 0 || next >= images.length;
            return (
              <button
                type="button"
                key={dir}
                className={`site-overlay-arrow${dir > 0 ? " is-next" : ""}`}
                aria-label={dir > 0 ? "Next picture" : "Previous picture"}
                aria-disabled={atEnd}
                onClick={() => !atEnd && goTo(next)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={dir > 0 ? ARROW_ON : ARROW_BACK} />
                </svg>
              </button>
            );
          })}

        {/* where you are among the photos, bottom right, clear of the
            panorama's label */}
        {images.length > 1 && (
          <p className="site-overlay-count" aria-live="polite">
            {current + 1} / {images.length}
          </p>
        )}
      </div>

      {whole && (
        <PanoramaView
          src={whole}
          name={site.name}
          host={trackRef.current?.closest(".map-view") ?? document.body}
          onClose={closeWhole}
        />
      )}

      {model && (
        <ModelView
          id={site.id}
          name={site.name}
          host={trackRef.current?.closest(".map-view") ?? document.body}
          onClose={closeModel}
        />
      )}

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
