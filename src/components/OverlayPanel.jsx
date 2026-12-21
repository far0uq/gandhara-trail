import { useEffect, useRef, useState } from "react";

// how long the scrollbar stays after the last scroll
const SCROLLBAR_MS = 900;
import "./Overlay.css";

/**
 * Slide-in panel chrome shared by the site and path overlays. Owns only the
 * frame, the enter/exit motion and where the keyboard goes - the contents
 * come from `children`.
 */
function OverlayPanel({ panelRef, isExiting, label, onClose, children }) {
  const closeRef = useRef(null);
  // the scrollbar only shows while it's in use, not over the reading
  const [scrolling, setScrolling] = useState(false);
  const quiet = useRef(null);
  const onScroll = () => {
    setScrolling(true);
    clearTimeout(quiet.current);
    quiet.current = setTimeout(() => setScrolling(false), SCROLLBAR_MS);
  };
  useEffect(() => () => clearTimeout(quiet.current), []);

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
      {/* the frame is drawn, not ruled */}
      <svg
        className="overlay-frame"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M.6 .7C30 .2 62 .9 99.3 .4 99.7 32 99.1 66 99.5 99.5 70 99.8 34 99.2 .5 99.6 .9 68 .2 36 .6 .7Z" />
        <path d="M.2 .5C40 1 70 .3 99.6 .8 99.2 40 99.8 70 99.2 99.2 60 99.5 28 99.9 .8 99.3 .4 60 .8 30 .2 .5Z" />
      </svg>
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
      <div
        className={`overlay-inner${scrolling ? " is-scrolling" : ""}`}
        tabIndex={0}
        onScroll={onScroll}
      >
        {children}
      </div>
    </aside>
  );
}

export default OverlayPanel;
