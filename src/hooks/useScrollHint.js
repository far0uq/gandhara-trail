import { useEffect, useState } from "react";

// how soon after the road first opens the hint comes up, and how long with
// nothing touched before it comes back
const FIRST_MS = 1400;
const IDLE_MS = 15000;
// once seen, it waits for idleness rather than coming up on every visit
let seenOnce = false;

/**
 * Whether to show "scroll to move" on the road: soon after it first opens,
 * then whenever it's been left alone for a while. `on` is false while
 * something else has the screen (a card, the tour). A scroll, click, tap or
 * key puts it away; so does the page going to the background, as when the
 * tickets open in a tab of their own. A pointer moving only counts as not
 * being away.
 */
export default function useScrollHint(on) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!on) return undefined;
    let timer = null;
    let away = document.visibilityState !== "visible";
    const arm = (ms) => {
      clearTimeout(timer);
      if (away) return;
      timer = setTimeout(() => {
        seenOnce = true;
        setShown(true);
      }, ms);
    };
    const poke = () => {
      setShown(false);
      arm(IDLE_MS);
    };
    const stir = () => {
      if (!away) arm(IDLE_MS);
    };
    const leave = () => {
      away = true;
      clearTimeout(timer);
      setShown(false);
    };
    const back = () => {
      if (document.visibilityState !== "visible") return leave();
      away = false;
      arm(IDLE_MS);
    };
    const onVisibility = () => (document.visibilityState === "visible" ? back() : leave());

    arm(seenOnce ? IDLE_MS : FIRST_MS);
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
