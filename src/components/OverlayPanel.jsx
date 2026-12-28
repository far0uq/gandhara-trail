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
 * On a phone, the card follows a finger that swipes it right, or pulls it
 * down by its handle or from the top of its story, and lets go past a point,
 * closing the way it was flung. Touch events, not pointer ones: a pull down
 * from the top has to be taken from the browser before it scrolls.
 */
function useSheetDrag(panelRef, scroller, onClose, on) {
  const [flung, setFlung] = useState(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = panelRef.current;
    if (!on || !el) return undefined;
    let drag = null;
    const place = (x, y, still) => {
      el.style.transition = still ? "none" : "translate 0.28s cubic-bezier(0.2, 0.9, 0.3, 1)";
      el.style.translate = x || y ? `${x}px ${y}px` : "";
    };
    const onStart = (e) => {
      if (e.touches.length !== 1) {
        drag = null;
        return;
      }
      // the pictures swipe themselves, and buttons are for tapping
      if (e.target.closest("button, a, .scroll-rail")) return;
      // the photos swipe sideways themselves, but a pull down on them, at the
      // top of the card, still takes the card down
      const photos = !!e.target.closest(".site-overlay-media");
      const t = e.touches[0];
      const down = !!e.target.closest(".overlay-grab") || (scroller?.scrollTop ?? 0) <= 0;
      drag = { x: t.clientX, y: t.clientY, t: e.timeStamp, down, photos, axis: null, last: [0, 0] };
    };
    const onMove = (e) => {
      if (!drag) return;
      const t = e.touches[0];
      const [dx, dy] = [t.clientX - drag.x, t.clientY - drag.y];
      drag.last = [dx, dy];
      // at the top, a pull down is the sheet's from the first pixel, before
      // the browser can start a scroll with it
      if (!drag.axis && drag.down && dy > 0 && dy >= Math.abs(dx) && e.cancelable) e.preventDefault();
      if (!drag.axis) drag.axis = dragAxis(dx, dy, drag);
      if (drag.axis === "none") {
        drag = null;
        return;
      }
      if (!drag.axis) return;
      if (e.cancelable) e.preventDefault();
      place(...held(drag.axis, dx, dy), true);
    };
    const onEnd = (e) => {
      const d = drag;
      drag = null;
      if (!d?.axis || d.axis === "none") return;
      const [x, y] = held(d.axis, ...d.last);
      const far = x + y;
      if (e.type === "touchend" && closes(far, far / Math.max(1, e.timeStamp - d.t))) {
        // it leaves from where the finger left it, on the way it was going
        setFlung(d.axis);
        closeRef.current();
      } else place(0, 0, false);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [panelRef, scroller, on]);

  return flung;
}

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
