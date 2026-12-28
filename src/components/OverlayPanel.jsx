import { useEffect, useRef, useState } from "react";
import ScrollThumb from "./ScrollThumb";
import useMediaQuery from "../hooks/useMediaQuery";
import useSheetDrag from "../hooks/useSheetDrag";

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

// a phone's card is a sheet up from the bottom (Overlay.css)
const SHEET = "(max-width: 767px)";

function OverlayPanel({ panelRef, isExiting, label, onClose, footer, children }) {
  const closeRef = useRef(null);
  const [scroller, setScroller] = useState(null);
  const sheet = useMediaQuery(SHEET);
  const flung = useSheetDrag(panelRef, scroller, onClose, sheet);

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
      className={`overlay${isExiting ? " is-exiting" : ""}${flung === "x" ? " is-flung-x" : ""}`}
      role="dialog"
      aria-label={label}
    >
      <DrawnFrame />
      {/* a phone's sheet: the handle to pull it down by */}
      {sheet && (
        <div className="overlay-grab" aria-hidden="true">
          <span />
        </div>
      )}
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
      <div className="overlay-body">
        {/* focusable, so the arrow keys can scroll it */}
        <div ref={setScroller} className="overlay-inner" tabIndex={0}>
          {children}
        </div>
        <ScrollThumb scroller={scroller} />
      </div>
      {footer}
    </aside>
  );
}

export default OverlayPanel;
