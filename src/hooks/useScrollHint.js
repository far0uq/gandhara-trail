import { useEffect, useRef, useState } from "react";
import { OPENING_MS } from "../road/travel";

// how soon after the road opens the hint comes up: once the way in is over
// (the road's pause before it sets off, OPENING_DELAY in RoadView.jsx, then
// the walk to the first stop) and a beat after, so the two never play at
// once. Then how long it stays whatever is done (so a quick first scroll
// doesn't hide it unseen), and how long with nothing touched before it
// comes back
const FIRST_MS = 550 + OPENING_MS + 350;
const FIRST_HOLD_MS = 2200;
const IDLE_MS = 15000;

/**
 * Whether to show "scroll to move" on the road: just after it opens, for a
 * moment at least, then whenever it's been left alone for a while. `open` is
 * whether the road is up at all; `quiet` is true while something else has
 * the screen (a card, the tour). The first showing comes once a visit: coming
 * back from a card or the tour only starts the idle wait again. A scroll, click, tap or
 * key puts it away; so does the page going to the background, as when the
 * tickets open in a tab of their own. A pointer moving only counts as not
 * being away.
 */
export default function useScrollHint(open, quiet) {
  const [shown, setShown] = useState(false);
  const on = open && !quiet;
  // whether this visit to the road has had its first showing yet
  const greeted = useRef(false);
  useEffect(() => {
    if (!open) greeted.current = false;
  }, [open]);

  useEffect(() => {
    if (!on) return undefined;
    let timer = null;
    let away = document.visibilityState !== "visible";
    // until when the first showing holds, whatever is done
    let holdUntil = 0;
    let first = !greeted.current;
    const arm = (ms) => {
      clearTimeout(timer);
      if (away) return;
      timer = setTimeout(() => {
        if (first) holdUntil = performance.now() + FIRST_HOLD_MS;
        first = false;
        greeted.current = true;
        setShown(true);
      }, ms);
    };
    const poke = () => {
      // the first showing comes whatever: a scroll straight away doesn't
      // cancel it before it's been seen
      if (first) return;
      const left = holdUntil - performance.now();
      if (left > 0) {
        // the first showing finishes its moment, then goes
        clearTimeout(timer);
        timer = setTimeout(poke, left);
        return;
      }
      setShown(false);
      arm(IDLE_MS);
    };
    // a pointer moving is someone there: it puts off the idle showing, but
    // never the first one
    const stir = () => {
      if (!away && !first) arm(IDLE_MS);
    };
    const leave = () => {
      away = true;
      clearTimeout(timer);
      setShown(false);
    };
    const back = () => {
      if (document.visibilityState !== "visible") return leave();
      away = false;
      arm(first ? FIRST_MS : IDLE_MS);
    };
    const onVisibility = () => (document.visibilityState === "visible" ? back() : leave());

    arm(first ? FIRST_MS : IDLE_MS);
    const pokes = ["wheel", "pointerdown", "keydown", "touchstart"];
    const opts = { passive: true, capture: true };
    pokes.forEach((name) => window.addEventListener(name, poke, opts));
    window.addEventListener("pointermove", stir, opts);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      setShown(false);
      pokes.forEach((name) => window.removeEventListener(name, poke, opts));
      window.removeEventListener("pointermove", stir, opts);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [on]);

  return on && shown;
}
