import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// how tall the strip along the foot is that belongs to the scrollbar
const BAR_PX = 18;
// as long as the fade it opens with, played backwards on the way out
const FADE_MS = 350;

/**
 * A panorama shown whole: as tall as the screen allows, and dragged (or
 * scrolled) sideways to look along it. Escape, the cross or a click on the
 * paper around it puts it away, and only it: the panel stays open beneath.
 */
function PanoramaView({ src, name, host, onClose: done }) {
  const [closing, setClosing] = useState(false);
  const leaving = useRef(false);
  // fades out the way it faded in, and only then is put away; without motion
  // the fade has no length and it goes at once
  const onClose = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    setClosing(true);
    setTimeout(done, FADE_MS);
  }, [done]);
  const stripRef = useRef(null);
  const closeRef = useRef(null);
  const drag = useRef(null);

  // opens on the middle of the view, which is where the panel's crop was
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const centre = () => {
      strip.scrollLeft = (strip.scrollWidth - strip.clientWidth) / 2;
    };
    centre();
    const img = strip.querySelector("img");
    if (!img.complete) img.addEventListener("load", centre, { once: true });
  }, []);

  useEffect(() => {
    const back = document.activeElement;
    closeRef.current?.focus();
    // caught on the way down, so the map's own Escape never sees it
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      back?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  // on the scrollbar, or the strip along the foot where it shows: on a Mac it
  // floats over the bottom of the strip rather than taking room of its own
  const onBar = (e) => {
    const strip = stripRef.current;
    const box = strip.getBoundingClientRect();
    const foot = Math.min(box.bottom - BAR_PX, box.top + strip.clientTop + strip.clientHeight);
    return e.clientY >= foot;
  };
  const onPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    // the scrollbar works on its own: grabbing the picture moves the view the
    // other way to grabbing the bar, so a drag of the bar must not be both
    if (onBar(e)) return;
    drag.current = { x: e.clientX, left: stripRef.current.scrollLeft, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3) d.moved = true;
    stripRef.current.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    // a drag that ends on the paper isn't a click on it
    setTimeout(() => (drag.current = null));
  };
  // anywhere but the picture puts it away
  const onPaperClick = (e) => {
    if (drag.current?.moved) return;
    if (e.target.closest("button")) return;
    // by where it lands, not what it lands on: a press on the picture hands
    // the click to the strip it scrolls in
    const img = stripRef.current.querySelector("img");
    const pic = img.getBoundingClientRect();
    // the picture itself, not the paper padded either side of it
    const pad = parseFloat(getComputedStyle(img).paddingLeft) || 0;
    const strip = stripRef.current.getBoundingClientRect();
    const left = Math.max(pic.left + pad, strip.left);
    const right = Math.min(pic.right - pad, strip.right);
    if (e.clientX >= left && e.clientX <= right && e.clientY >= pic.top && e.clientY <= pic.bottom)
      return;
    // a click on the scrollbar's track isn't a click on the paper either
    if (e.target === stripRef.current && onBar(e)) return;
    onClose();
  };
  // a mouse wheel only goes up and down: send it along the view instead
  const onWheel = (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) stripRef.current.scrollLeft += e.deltaY;
  };

  return createPortal(
    <div
      className={`panorama${closing ? " is-closing" : ""}`}
      onClick={onPaperClick}
      role="dialog"
      aria-modal="true"
      aria-label={`${name}, the whole view`}
    >
      <button
        ref={closeRef}
        type="button"
        className="overlay-close panorama-close"
        aria-label="Close the whole view"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5.6C9 9.4 14.6 14.4 19 19M18.8 4.8C14.4 9.6 9.8 14 5.2 19.2" />
        </svg>
      </button>
      <div
        ref={stripRef}
        className="panorama-strip"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onWheel={onWheel}
      >
        <img src={src} alt={`${name}, panorama`} draggable="false" />
      </div>
      <p className="panorama-caption">
        <strong>{name}</strong>
        <span>Drag or scroll to look along it</span>
      </p>
    </div>,
    host,
  );
}

export default PanoramaView;
