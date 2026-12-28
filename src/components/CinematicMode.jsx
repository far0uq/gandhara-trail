import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { crawlAt, crawlMs } from "./crawl";

// how long a passage stays up: a fixed beat to settle, then time to read it
// at a comfortable pace
const HOLD_BASE_MS = 2800;
const HOLD_PER_WORD_MS = 340;
// how fast the words can be told: the button steps through these
const SPEEDS = [1, 1.5, 2];
// the old passage fades out before the next one comes in - must match
// cinematic-caption-out in Cinematic.css
const SWAP_MS = 250;
// the words start coming in just before the road gets there
const EARLY_MS = 500;
// a breath after the last passage before the tour hands back
const OUTRO_MS = 500;

// clicks on the map do nothing during the tour, so after a few of them the
// exit hint calls attention to itself
const NUDGE_AFTER_CLICKS = 4;
const CLICK_WINDOW_MS = 1400;
const NUDGE_MS = 2000;

// the exit hint keeps out of the way: it shows for a moment when the tour
// starts and whenever the mouse moves, then fades once the mouse is still
const HINT_INTRO_MS = 2600;
const HINT_IDLE_MS = 1800;

// the top-left timer ring: radius in its 48-unit viewBox, and circumference
const RING_R = 21;
const RING_C = 2 * Math.PI * RING_R;

const holdFor = (text) =>
  HOLD_BASE_MS + text.split(/\s+/).length * HOLD_PER_WORD_MS;

function PrevIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15.5 5 8.5 12l7 7" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m8.5 5 7 7-7 7" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5.5v13M15 5.5v13" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.5 5.5v13l10-6.5z" className="is-filled" />
    </svg>
  );
}

/**
 * The storytelling pass over a route, told one passage at a time. Each
 * passage fades in, holds for as long as it takes to read, and fades out;
 * then the view travels along the road to the stop the next one describes,
 * and only there do its words come in. The visitor can pause, step either
 * way, or jump straight to any passage from the progress bar.
 */
function CinematicMode({
  story,
  route,
  isExiting,
  onBeat,
  onTell,
  onExit,
}) {
  const beats = story.beats;
  // always told from the top: the route's introduction, then the first site
  const start = 0;
  const [index, setIndex] = useState(start);
  // "out" as the words leave, "travel" on the way to the next stop, "in" once
  // there
  const [phase, setPhase] = useState("travel");
  const [paused, setPaused] = useState(false);
  // how fast the passages run, as the visitor likes them
  const [speed, setSpeed] = useState(1);
  const [nudged, setNudged] = useState(false);
  const [hintShown, setHintShown] = useState(true);

  useEffect(() => {
    let timer = setTimeout(() => setHintShown(false), HINT_INTRO_MS);
    const onMove = (e) => {
      // touch screens never show the hint, so taps shouldn't wake it
      if (e.pointerType && e.pointerType !== "mouse") return;
      setHintShown(true);
      clearTimeout(timer);
      timer = setTimeout(() => setHintShown(false), HINT_IDLE_MS);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  const fillRefs = useRef([]);
  const ringRef = useRef(null);
  const clicks = useRef({ count: 0, reset: null, clear: null });
  const swapTimer = useRef(null);

  // the latest callbacks, so the timers below never call a stale one
  const callbacks = useRef({ onBeat, onTell, onExit });
  useEffect(() => {
    callbacks.current = { onBeat, onTell, onExit };
  });

  const beat = beats[index];
  const siteIndex = beat?.siteId
    ? route.sites.findIndex((site) => site.id === beat.siteId)
    : -1;
  const site = siteIndex >= 0 ? route.sites[siteIndex] : null;

  // the passage rolls up its window as its time runs: placed from the same
  // clock as the ring, so it pauses with the tour
  const crawlRef = useRef(null);
  const textRef = useRef(null);
  const crawl = useCallback((ratio) => {
    const [win, text] = [crawlRef.current, textRef.current];
    if (!win || !text) return;
    // with motion turned down, the words simply stand in the clear part
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [H, T] = [win.clientHeight, text.offsetHeight];
    const y = still ? Math.max(0, (H - T) / 2) : crawlAt(ratio, H, T);
    text.style.transform = `translateY(${y}px)`;
  }, []);
  // each passage starts at the foot of its window
  useLayoutEffect(() => {
    crawl(0);
  }, [index, crawl]);

  // the drawing being told about is held in its spot over these words, so the
  // road has to know where that is
  const captionRef = useRef(null);
  const spotRef = useRef(null);
  useLayoutEffect(() => {
    const caption = captionRef.current;
    const tell = () => {
      const spot = spotRef.current?.getBoundingClientRect();
      // in the tour's own frame, which the road's canvas fills
      const stage = caption.closest(".cinematic")?.getBoundingClientRect() ?? { top: 0 };
      callbacks.current.onTell({
        stop: siteIndex >= 0 ? siteIndex : null,
        top: spot ? spot.top - stage.top : 0,
        bottom: spot ? spot.bottom - stage.top : 0,
        paused,
      });
    };
    tell();
    const watcher = new ResizeObserver(tell);
    watcher.observe(caption);
    return () => watcher.disconnect();
  }, [index, siteIndex, paused]);

  /** Travel to what a passage is about, and bring its words in on arrival. */
  const arriveAt = useCallback(
    (next) => {
      const at = route.sites.findIndex((s) => s.id === beats[next]?.siteId);
      const ms = callbacks.current.onBeat(at >= 0 ? at : null);
      setPhase("travel");
      clearTimeout(swapTimer.current);
      swapTimer.current = setTimeout(
        () => setPhase("in"),
        Math.max(0, ms - EARLY_MS),
      );
    },
    [beats, route],
  );

  useEffect(() => {
    arriveAt(start);
    return () => clearTimeout(swapTimer.current);
  }, [arriveAt, start]);

  /** Fade the current passage out, then go to `next`. */
  const goTo = useCallback(
    (next) => {
      clearTimeout(swapTimer.current);
      if (next >= beats.length) {
        // past the end: hand back where the tour finished, at the last stop
        setPhase("out");
        swapTimer.current = setTimeout(() => callbacks.current.onExit(), OUTRO_MS);
        return;
      }
      const target = Math.max(0, next);
      setPhase("out");
      swapTimer.current = setTimeout(() => {
        setIndex(target);
        arriveAt(target);
      }, SWAP_MS);
    },
    [beats.length, arriveAt],
  );

  // the hold clock: fills the current segment, and moves on once it's full.
  // It only counts while playing, so pausing freezes the bar where it is.
  useEffect(() => {
    if (phase !== "in" || paused || !beat) return undefined;
    // as long as the words take to rise through their window and out of its
    // top, at the crawl's steady pace
    const [win, text] = [crawlRef.current, textRef.current];
    const hold =
      win && text
        ? crawlMs(win.clientHeight, text.offsetHeight, parseFloat(getComputedStyle(text).lineHeight))
        : holdFor(beat.text);
    const fill = fillRefs.current[index];
    let elapsed = Number(fill?.dataset.elapsed) || 0;
    let last = performance.now();
    let frame;

    const tick = (now) => {
      elapsed += (now - last) * speed;
      last = now;
      const ratio = Math.min(1, elapsed / hold);
      if (fill) {
        fill.style.transform = `scaleX(${ratio})`;
        fill.dataset.elapsed = String(elapsed);
      }
      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = String(RING_C * (1 - ratio));
      }
      crawl(ratio);
      if (ratio >= 1) {
        goTo(index + 1);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, phase, paused, beat, goTo, crawl, speed]);

  // segments behind the current one read as done, ahead of it as not yet -
  // so stepping back or jumping ahead leaves the bar telling the truth
  useEffect(() => {
    fillRefs.current.forEach((fill, i) => {
      if (!fill || i === index) return;
      fill.style.transform = `scaleX(${i < index ? 1 : 0})`;
      fill.dataset.elapsed = "0";
    });
    // a new passage starts its ring empty
    if (ringRef.current) {
      ringRef.current.style.strokeDashoffset = String(RING_C);
    }
  }, [index]);

  const step = useCallback(
    (delta) => {
      const fill = fillRefs.current[index];
      if (fill) fill.dataset.elapsed = "0";
      goTo(index + delta);
    },
    [index, goTo],
  );

  const jump = (i) => {
    if (i === index) return;
    const fill = fillRefs.current[index];
    if (fill) fill.dataset.elapsed = "0";
    goTo(i);
  };

  // arrows step, space pauses. X and Escape (exit) are handled by the map.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isExiting) return;
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === " ") setPaused((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, isExiting]);

  useEffect(() => {
    const timers = clicks.current;
    return () => {
      clearTimeout(timers.reset);
      clearTimeout(timers.clear);
    };
  }, []);

  const handleStageClick = () => {
    const state = clicks.current;
    clearTimeout(state.reset);
    state.count += 1;

    if (state.count >= NUDGE_AFTER_CLICKS) {
      state.count = 0;
      setNudged(false);
      // let the class drop before re-adding it, so repeated prodding replays
      requestAnimationFrame(() => setNudged(true));
      clearTimeout(state.clear);
      state.clear = setTimeout(() => setNudged(false), NUDGE_MS);
      return;
    }

    state.reset = setTimeout(() => {
      state.count = 0;
    }, CLICK_WINDOW_MS);
  };

  const number = siteIndex >= 0 ? String(siteIndex + 1).padStart(2, "0") : null;

  return (
    // sits over the whole map so clicks land here and do nothing
    <div
      className={`cinematic${isExiting ? " is-exiting" : ""}${
        paused ? " is-paused" : ""
      }${phase === "in" ? " is-telling" : ""}`}
      onClick={handleStageClick}
    >
      {/* the edges of the page breathe */}
      <div className="cinematic-vignette" aria-hidden="true" />

      <span className="cinematic-paused-label" aria-live="polite">
        {paused ? "Paused" : ""}
      </span>

      {/* the current passage's clock: the ring fills as it's read, with
          where you are in the tour inside it */}
      <div className="cinematic-timer" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <circle className="cinematic-timer-track" cx="24" cy="24" r={RING_R} />
          <circle
            ref={ringRef}
            className="cinematic-timer-fill"
            cx="24"
            cy="24"
            r={RING_R}
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C}
          />
        </svg>
        <span className="cinematic-timer-count">
          {index + 1}
          <span className="cinematic-timer-total">/{beats.length}</span>
        </span>
      </div>

      <div
        className={`cinematic-hint${nudged ? " is-nudged" : ""}${
          hintShown || nudged ? " is-shown" : ""
        }`}
      >
        <span className="route-hint">
          <span className="route-hint-key">[X]</span> - Exit Cinematic Tour
        </span>
      </div>

      {/* a site's number in the top left corner, its name in the top right */}
      {site && (
        <div
          key={`corners-${index}`}
          className={`cinematic-corners${
            phase === "out" ? " is-out" : phase === "travel" ? " is-waiting" : ""
          }`}
        >
          <span className="cinematic-corner-num">{number}</span>
          <span className="cinematic-corner-name">{site.name}</span>
        </div>
      )}

      <div className="cinematic-stage" aria-live="polite">
        <div
          key={index}
          ref={captionRef}
          className={`cinematic-caption${
            phase === "out" ? " is-out" : phase === "travel" ? " is-waiting" : ""
          }`}
        >
          {site ? (
            // the road draws the site's sketch here, over its words
            <div ref={spotRef} className="cinematic-spot" aria-hidden="true" />
          ) : (
            <div className="cinematic-kicker">
              <span className="cinematic-site">
                <span className="cinematic-site-name">{story.title}</span>
                {story.subtitle && (
                  <span className="cinematic-subtitle">{story.subtitle}</span>
                )}
              </span>
            </div>
          )}
          {/* faint at the foot, clear at the top: the words rise into it */}
          <div ref={crawlRef} className="cinematic-crawl">
            <p ref={textRef} className="cinematic-text">
              {beat?.text}
            </p>
          </div>
        </div>
      </div>

      <div
        className="cinematic-controls"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="cinematic-button"
          onClick={() => step(-1)}
          disabled={index === 0}
          aria-label="Previous passage"
        >
          <PrevIcon />
        </button>
        <button
          type="button"
          className="cinematic-button is-primary"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play" : "Pause"}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
        <button
          type="button"
          className="cinematic-button"
          onClick={() => step(1)}
          aria-label={
            index === beats.length - 1 ? "Finish the tour" : "Next passage"
          }
        >
          <NextIcon />
        </button>
        <button
          type="button"
          className="cinematic-button is-speed"
          onClick={() => setSpeed((v) => SPEEDS[(SPEEDS.indexOf(v) + 1) % SPEEDS.length])}
          aria-label={`Telling speed ${speed}×, change it`}
        >
          {speed}×
        </button>
        <span className="cinematic-keys" aria-hidden="true">
          ← → to skip · space to pause
        </span>
      </div>

      <div className="cinematic-progress" onClick={(e) => e.stopPropagation()}>
        {beats.map((b, i) => (
          <button
            type="button"
            key={b.siteId ?? `intro-${i}`}
            className={`cinematic-segment${i === index ? " is-current" : ""}`}
            onClick={() => jump(i)}
            aria-label={`Go to passage ${i + 1}`}
          >
            <span
              ref={(el) => {
                fillRefs.current[i] = el;
              }}
              className="cinematic-segment-fill"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export default CinematicMode;
