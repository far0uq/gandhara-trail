import { useEffect, useRef, useState } from "react";
import { closes, dragAxis, held } from "./sheetDrag";

// how long a sheet takes to run off the bottom when it slides itself off
const OFF_MS = 240;

/**
 * On a phone, the card follows a finger that swipes it right, or pulls it
 * down by its handle or from the top of its story, and lets go past a point,
 * closing the way it was flung. Touch events, not pointer ones: a pull down
 * from the top has to be taken from the browser before it scrolls.
 *
 * A sheet that isn't `sideways` only pulls down. Touches that start on `skip`
 * are left alone. With `slideOff` the sheet runs off the bottom itself before
 * it closes, and if it is still there after (gone back a card, not shut), it
 * rises again.
 */
export default function useSheetDrag(
  panelRef,
  scroller,
  onClose,
  on,
  { sideways = true, skip = "button, a, .scroll-rail", slideOff = false } = {},
) {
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
    let timer = 0;
    const leave = () => {
      el.style.transition = `translate ${OFF_MS}ms cubic-bezier(0.5, 0, 0.9, 0.6)`;
      el.style.translate = `0 ${el.offsetHeight}px`;
      timer = setTimeout(() => {
        closeRef.current();
        // once the page has caught up: still here, and not on its way out,
        // it went back a card, so it comes back up with it. Not cleared with
        // the rest: the new card hands the hook a new scroller first
        setTimeout(() => {
          if (!el.isConnected || el.classList.contains("is-exiting")) return;
          el.style.transition = "none";
          el.style.translate = "";
          el.animate([{ transform: "translateY(100%)" }, { transform: "none" }], {
            duration: 380,
            easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
          });
        }, 60);
      }, OFF_MS);
    };
    const onStart = (e) => {
      if (e.touches.length !== 1) {
        drag = null;
        return;
      }
      // the pictures swipe themselves, and buttons are for tapping
      if (skip && e.target.closest(skip)) return;
      // the photos swipe sideways themselves, but a pull down on them, at the
      // top of the card, still takes the card down
      const photos = !!e.target.closest(".site-overlay-media");
      const t = e.touches[0];
      const down = !!e.target.closest(".overlay-grab") || (scroller?.scrollTop ?? 0) <= 0;
      drag = { x: t.clientX, y: t.clientY, t: e.timeStamp, down, photos, sideways, axis: null, last: [0, 0] };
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
        if (slideOff) leave();
        else {
          setFlung(d.axis);
          closeRef.current();
        }
      } else place(0, 0, false);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [panelRef, scroller, on, sideways, skip, slideOff]);

  return flung;
}
