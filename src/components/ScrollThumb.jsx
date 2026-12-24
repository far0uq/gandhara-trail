import { useEffect, useRef } from "react";
import { scrollForDrag, thumbFor } from "../hooks/scrollThumb";

// how long the thumb stays after the last scroll
const AWAKE_MS = 900;

/**
 * A card's own scrollbar, in place of the browser's: a thin, pale thumb down
 * the card's edge, there only while the card is scrolled or the thumb is
 * pointed at, so it never sits beside the reading. It can be dragged, and a
 * click on its track pages that way. `scroller` is the element that scrolls,
 * down or, with `across`, sideways; the rail is placed by its panel's CSS.
 * Scrolling down, the scroller carries `data-more` while there's more below.
 */
function ScrollThumb({ scroller, across = false }) {
  const railRef = useRef(null);
  const thumbRef = useRef(null);

  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!scroller || !rail || !thumb) return;
    let quiet = null;
    // sideways, the same sums on the other measures
    const box = () =>
      across
        ? { scrollTop: scroller.scrollLeft, scrollHeight: scroller.scrollWidth, clientHeight: scroller.clientWidth }
        : scroller;
    const track = () => (across ? rail.clientWidth : rail.clientHeight);
    const at = (e) => (across ? e.clientX : e.clientY);
    const scrollTo = (v) => {
      if (across) scroller.scrollLeft = v;
      else scroller.scrollTop = v;
    };

    const place = () => {
      // marks the scroller while there's more of it below, for its fade
      if (!across) {
        const b = box();
        scroller.toggleAttribute("data-more", b.scrollHeight - b.clientHeight - b.scrollTop > 2);
      }
      const t = thumbFor(box(), track());
      rail.classList.toggle("is-idle", !t);
      if (!t) return;
      thumb.style[across ? "width" : "height"] = `${t.size}px`;
      thumb.style.transform = across ? `translateX(${t.offset}px)` : `translateY(${t.offset}px)`;
    };
    const wake = () => {
      rail.classList.add("is-awake");
      clearTimeout(quiet);
      quiet = setTimeout(() => rail.classList.remove("is-awake"), AWAKE_MS);
    };
    const onScroll = () => {
      place();
      wake();
    };

    // the content grows as its pictures load and its parts open
    const sizes = new ResizeObserver(place);
    sizes.observe(scroller);
    sizes.observe(rail);
    [...scroller.children].forEach((child) => sizes.observe(child));
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("load", place, true);
    place();

    // dragged, the thumb carries the content with it
    let drag = null;
    const onDown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (e.target === thumb) {
        drag = { from: at(e), start: box().scrollTop };
        rail.setPointerCapture(e.pointerId);
        rail.classList.add("is-dragging");
      } else {
        // on the track: a page toward where it was clicked
        const rect = thumb.getBoundingClientRect();
        const page = (at(e) < (across ? rect.left : rect.top) ? -0.9 : 0.9) * box().clientHeight;
        scroller.scrollBy({ [across ? "left" : "top"]: page, behavior: "smooth" });
      }
    };
    const onMove = (e) => {
      if (!drag) return;
      scrollTo(drag.start + scrollForDrag(box(), track(), at(e) - drag.from));
    };
    const onUp = () => {
      drag = null;
      rail.classList.remove("is-dragging");
    };
    rail.addEventListener("pointerdown", onDown);
    rail.addEventListener("pointermove", onMove);
    rail.addEventListener("pointerup", onUp);
    rail.addEventListener("pointercancel", onUp);

    return () => {
      clearTimeout(quiet);
      sizes.disconnect();
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("load", place, true);
      rail.removeEventListener("pointerdown", onDown);
      rail.removeEventListener("pointermove", onMove);
      rail.removeEventListener("pointerup", onUp);
      rail.removeEventListener("pointercancel", onUp);
    };
  }, [scroller, across]);

  return (
    <div ref={railRef} className={`scroll-rail is-idle${across ? " is-across" : ""}`} aria-hidden="true">
      <div ref={thumbRef} className="scroll-thumb" />
    </div>
  );
}

export default ScrollThumb;
