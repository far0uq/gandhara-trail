import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import GandharaLogo from "./GandharaLogo";
import { ROUTES } from "../data/routes";
import SITES from "../data/sites.json";
import "./LoadingScreen.css";

// the map's paper and painted routes, and every site's drawing, so a route can
// open at full strength the moment it's picked
const CRITICAL_IMAGES = [
  "/paper-grain.png",
  "/map-drawings.png",
  ...ROUTES.map((route) => `${route.art}/idle.png`),
  ...ROUTES.flatMap((route) => route.sites.map((site) => site.icon)),
];

// every site's photos, so a panel opens on pictures already here: each site's
// first photo before anyone's second, the one a panel opens on
const SITE_PHOTOS = (() => {
  const lists = Object.values(SITES).map((site) => site.images ?? []);
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => lists.map((list) => list[i]))
    .flat()
    .filter(Boolean);
})();
// photos fetched at once, so they never crowd out the map's own art
const PHOTOS_AT_ONCE = 6;

/** Settles every one of `srcs`, a few at a time, in order. */
const settleInTurn = (srcs, onEach) => {
  let next = 0;
  const worker = async () => {
    while (next < srcs.length) {
      await settle(srcs[next++]);
      onEach();
    }
  };
  return Promise.all(Array.from({ length: PHOTOS_AT_ONCE }, worker));
};

const TITLE = "The Gandhara Trail";
const SEEN_KEY = "gandhara-intro-seen";

// the "continue" prompt never shows before the logo and title have finished
// coming in - on a first visit that includes the tagline. A repeat visit only
// waits for the logo's sweep.
const MIN_HOLD_FIRST_MS = 1900;
const MIN_HOLD_REPEAT_MS = 1000;
// an image that never settles doesn't leave anyone stuck: past this the
// prompt shows anyway and the map fills in late
const MAX_HOLD_MS = 6000;

const readSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const markSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // storage blocked - the next visit simply gets the full intro again
  }
};

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Resolves once an image has loaded or failed - either way it is settled. */
const settle = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = src;
    if (img.complete) resolve();
  });

/**
 * The intro plays out on the map's own paper. The logo is revealed with a
 * sweep, the title rises in letter by letter, and a thin line tracks how much
 * of the map's artwork has really loaded. Once that's done (and the minimum
 * hold has passed), it waits for the visitor: a "click / tap anywhere to
 * continue" prompt comes up, and only a click, tap or key press after that
 * moves on. The logo and title then travel up into the header while the map
 * draws its routes in underneath (see `is-intro-*` in MapView.css). Input
 * before the prompt is ignored, so nobody skips the loading itself.
 *
 * `onReveal` fires when the handover starts, `onComplete` when the loader can
 * be taken away.
 */
function LoadingScreen({ onReveal, onComplete }) {
  const screenRef = useRef(null);
  const logoRef = useRef(null);
  const titleRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [fontReady, setFontReady] = useState(false);
  const [repeat] = useState(readSeen);

  // the latest callbacks, so the timeline set up once on mount never calls a
  // stale one
  const callbacks = useRef({ onReveal, onComplete });
  useEffect(() => {
    callbacks.current = { onReveal, onComplete };
  });

  useEffect(() => {
    let cancelled = false;
    let revealed = false;
    let isReady = false;
    let tl = null;
    const reduced = prefersReducedMotion();
    const startedAt = performance.now();

    const reveal = () => {
      if (!isReady || revealed || cancelled) return;
      revealed = true;
      markSeen();
      callbacks.current.onReveal?.();

      const screen = screenRef.current;
      const logo = logoRef.current;
      const title = titleRef.current;
      const finish = () => !cancelled && callbacks.current.onComplete?.();

      if (reduced) {
        tl = gsap.to(screen, { opacity: 0, duration: 0.4, onComplete: finish });
        return;
      }

      // fly each piece onto its twin in the header. Measured now, not on
      // mount, so a resize while loading still lands in the right place.
      const flyTo = (el, target) => {
        const from = el.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        return {
          x: to.left - from.left,
          y: to.top - from.top,
          scale: to.width / from.width,
        };
      };
      const headerLogo = document.querySelector(".map-header .map-logo");
      const headerTitle = document.querySelector(".map-header .map-title");

      gsap.set([logo, title], { transformOrigin: "0 0" });
      tl = gsap.timeline({ onComplete: finish });
      // the wrappers, not the items: each item's CSS entrance animation
      // holds its end state, which would win over an inline opacity
      tl.to(screen.querySelector(".loading-meta"), {
        opacity: 0,
        y: 8,
        duration: 0.3,
        ease: "power2.in",
      });
      if (headerLogo && headerTitle) {
        tl.to(
          logo,
          { ...flyTo(logo, headerLogo), duration: 0.9, ease: "power3.inOut" },
          0.1,
        ).to(
          title,
          { ...flyTo(title, headerTitle), duration: 0.9, ease: "power3.inOut" },
          0.14,
        );
      }
      // once landed, the copy sits exactly on the header's own logo and
      // title - App swaps the header in as this unmounts, with no gap
    };

    // the title's letters wait for its own font, so they never rise in a
    // fallback face and then jump when Panchang swaps in. A font that never
    // arrives only holds them back briefly.
    const showTitle = () => !cancelled && setFontReady(true);
    (document.fonts?.load("500 1em Panchang") ?? Promise.resolve()).then(
      showTitle,
      showTitle,
    );
    const fontCap = setTimeout(showTitle, 1500);

    const markReady = () => {
      if (isReady || cancelled) return;
      isReady = true;
      setReady(true);
    };

    // count each image in as it lands, then wait out the hold: the map's own
    // art first, then the sites' photos. Past MAX_HOLD_MS the prompt shows
    // anyway and the photos still to come carry on loading behind the map.
    let loaded = 0;
    const total = CRITICAL_IMAGES.length + 1 + SITE_PHOTOS.length;
    const count = () => {
      loaded += 1;
      if (!cancelled) setProgress(loaded / total);
    };
    const critical = Promise.all(
      [...CRITICAL_IMAGES.map(settle), document.fonts?.ready ?? Promise.resolve()].map((p) =>
        p.then(count),
      ),
    );
    const assets = [critical.then(() => settleInTurn(SITE_PHOTOS, count))];

    const minHold = reduced
      ? 600
      : repeat
        ? MIN_HOLD_REPEAT_MS
        : MIN_HOLD_FIRST_MS;

    Promise.all(assets).then(() => {
      const wait = Math.max(0, minHold - (performance.now() - startedAt));
      setTimeout(markReady, wait);
    });
    const cap = setTimeout(markReady, MAX_HOLD_MS);

    // once ready, any click, tap or key press continues. Modifier keys alone
    // (e.g. reaching for cmd+R) don't count.
    const onKey = (e) => {
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      reveal();
    };
    window.addEventListener("keydown", onKey);
    const screen = screenRef.current;
    screen.addEventListener("pointerdown", reveal);

    return () => {
      cancelled = true;
      clearTimeout(cap);
      clearTimeout(fontCap);
      tl?.kill();
      window.removeEventListener("keydown", onKey);
      screen.removeEventListener("pointerdown", reveal);
    };
  }, [repeat]);

  return (
    <div
      className={`loading-screen${ready ? " is-ready" : ""}${
        fontReady ? " is-font-ready" : ""
      }`}
      ref={screenRef}
      role="status"
      aria-label={
        ready ? "The Gandhara Trail is ready" : "Loading The Gandhara Trail"
      }
    >
      <div className="loading-content">
        <div className="loading-logo-wrap" ref={logoRef}>
          <GandharaLogo className="loading-logo" />
        </div>
        <h1 className="loading-title" ref={titleRef} aria-label={TITLE}>
          {[...TITLE].map((char, i) => (
            <span
              key={i}
              className="loading-title-char"
              style={{ "--char-index": i }}
              aria-hidden="true"
            >
              {char === " " ? " " : char}
            </span>
          ))}
        </h1>
        <div className="loading-meta">
          <p className="loading-tagline">
            Archaeological gems from ancient history
          </p>
          <div className="loading-progress" aria-hidden="true">
            <span
              className="loading-progress-fill"
              style={{ transform: `scaleX(${progress})` }}
            />
          </div>
          {/* both wordings are rendered; CSS shows "tap" on touch screens */}
          <p className="loading-continue" aria-live="polite">
            {ready && (
              <>
                <span className="loading-continue-click">
                  Click anywhere to continue
                </span>
                <span className="loading-continue-tap">
                  Tap anywhere to continue
                </span>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoadingScreen;
