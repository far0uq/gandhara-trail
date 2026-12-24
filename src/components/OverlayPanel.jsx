import { useEffect, useRef, useState } from "react";
import ScrollThumb from "./ScrollThumb";

import "./Overlay.css";

/**
 * Slide-in panel chrome shared by the site and path overlays. Owns only the
 * frame, the enter/exit motion and where the keyboard goes - the contents
 * come from `children`.
 */
/** A panel's frame: drawn, not ruled. A route screen's panel wears it too. */
export function DrawnFrame() {
  return (
    <svg
      className="overlay-frame"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M.6 .7C30 .2 62 .9 99.3 .4 99.7 32 99.1 66 99.5 99.5 70 99.8 34 99.2 .5 99.6 .9 68 .2 36 .6 .7Z" />
      <path d="M.2 .5C40 1 70 .3 99.6 .8 99.2 40 99.8 70 99.2 99.2 60 99.5 28 99.9 .8 99.3 .4 60 .8 30 .2 .5Z" />
    </svg>
  );
}

function OverlayPanel({ panelRef, isExiting, label, onClose, children }) {
  const closeRef = useRef(null);
  const [scroller, setScroller] = useState(null);

  // take the keyboard on opening, and hand it back where it came from
  useEffect(() => {
    const before = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <aside
      ref={panelRef}
      className={`overlay${isExiting ? " is-exiting" : ""}`}
      role="dialog"
      aria-label={label}
    >
      <DrawnFrame />
      <button
        ref={closeRef}
        type="button"
        className="overlay-close"
        aria-label="Close"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5.6C9 9.4 14.6 14.4 19 19M18.8 4.8C14.4 9.6 9.8 14 5.2 19.2" />
        </svg>
      </button>
      {/* focusable, so the arrow keys can scroll it */}
      <div ref={setScroller} className="overlay-inner" tabIndex={0}>
        {children}
      </div>
      <ScrollThumb scroller={scroller} />
    </aside>
  );
}

export default OverlayPanel;
