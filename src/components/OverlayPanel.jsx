import { useEffect, useRef, useState } from "react";
import ScrollThumb from "./ScrollThumb";
import useMediaQuery from "../hooks/useMediaQuery";
import { closes, dragAxis, held } from "../hooks/sheetDrag";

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

/**
 * On a phone, the card follows a finger that pulls it down by its handle or
 * swipes it right, and lets go past a point, closing the way it was flung.
 */
function useSheetDrag(panelRef, onClose, on) {
  const drag = useRef(null);
  const [flung, setFlung] = useState(null);
  if (!on) return { flung: null, handlers: {} };

  const place = (x, y, still) => {
    const el = panelRef.current;
    if (!el) return;
    el.style.transition = still ? "none" : "translate 0.28s cubic-bezier(0.2, 0.9, 0.3, 1)";
    el.style.translate = x || y ? `${x}px ${y}px` : "";
  };
  const onPointerDown = (e) => {
    if (e.pointerType !== "touch" || drag.current) return;
    // the pictures swipe themselves, and buttons are for tapping
    if (e.target.closest(".site-overlay-media, button, a, .scroll-rail")) return;
    const down = !!e.target.closest(".overlay-grab");
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, down, axis: null };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.axis) {
      d.axis = dragAxis(dx, dy, d);
      if (d.axis === "x" || d.axis === "y") {
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // already gone: the drag goes on without it
        }
      }
    }
    if (d.axis === "none") {
      drag.current = null;
      return;
    }
    if (d.axis) place(...held(d.axis, dx, dy), true);
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.axis || d.axis === "none") return;
    const [x, y] = held(d.axis, e.clientX - d.x, e.clientY - d.y);
    const far = x + y;
    if (e.type === "pointerup" && closes(far, far / Math.max(1, e.timeStamp - d.t))) {
      // it leaves from where the finger left it, on the way it was going
      setFlung(d.axis);
      onClose();
    } else place(0, 0, false);
  };
  return {
    flung,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

function OverlayPanel({ panelRef, isExiting, label, onClose, children }) {
  const closeRef = useRef(null);
  const [scroller, setScroller] = useState(null);
  const sheet = useMediaQuery(SHEET);
  const { flung, handlers } = useSheetDrag(panelRef, onClose, sheet);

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
      {...handlers}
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
      {/* focusable, so the arrow keys can scroll it */}
      <div ref={setScroller} className="overlay-inner" tabIndex={0}>
        {children}
      </div>
      <ScrollThumb scroller={scroller} />
    </aside>
  );
}

export default OverlayPanel;
