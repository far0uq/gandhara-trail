import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { makeStage } from "../road/site3d/stage";
import useMediaQuery from "../hooks/useMediaQuery";

// fingers for touch screens and phones, a mouse's wheel for the rest, as in
// the "Scroll to move" hint
const TOUCH = "(pointer: coarse), (max-width: 767px)";

// as long as the fade it opens with, played backwards on the way out
const FADE_MS = 350;

/**
 * SPIKE: a site's 3D model, large, over everything: dragged it turns and
 * tilts, scrolled or pinched it comes closer. Escape, the cross or a click on
 * the paper anywhere round it puts it away, and only it.
 */
function ModelView({ id, name, host, onClose: done }) {
  const [closing, setClosing] = useState(false);
  const touch = useMediaQuery(TOUCH);
  const leaving = useRef(false);
  const onClose = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    setClosing(true);
    setTimeout(done, FADE_MS);
  }, [done]);
  const canvasRef = useRef(null);
  const closeRef = useRef(null);
  // a press on the model, or one that moved, isn't a click on the paper
  const pressed = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = makeStage(canvasRef.current, id);
    stageRef.current = stage;
    return () => stage.dispose();
  }, [id]);

  // scrolling here only zooms the model: stopped before it reaches the road
  // it sits over, which would travel unseen behind it
  const rootRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    const stop = (e) => e.stopPropagation();
    root.addEventListener("wheel", stop);
    return () => root.removeEventListener("wheel", stop);
  }, []);

  useEffect(() => {
    const back = document.activeElement;
    closeRef.current?.focus();
    // caught on the way down, so no key reaches the page under it: Escape
    // puts only this away, and the arrows never move the road behind it
    const onKey = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      back?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={rootRef}
      className={`model-view${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} in 3D`}
      onPointerDown={(e) => {
        pressed.current = { x: e.clientX, y: e.clientY, on: stageRef.current?.hits(e.clientX, e.clientY) };
      }}
      // the paper round the model, wherever the model isn't, puts it away
      onClick={(e) => {
        const p = pressed.current;
        if (e.target.closest("button") || !p || p.on) return;
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
        onClose();
      }}
      // nothing under it hears its taps, drags or scrolls
      onPointerUp={(e) => e.stopPropagation()}
    >
      <button
        ref={closeRef}
        type="button"
        className="overlay-close model-view-close"
        aria-label="Close the 3D view"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5.6C9 9.4 14.6 14.4 19 19M18.8 4.8C14.4 9.6 9.8 14 5.2 19.2" />
        </svg>
      </button>
      <canvas ref={canvasRef} className="model-view-canvas" />
      <p className="model-view-caption">
        <strong>{name}</strong>
        <span>Drag to turn it</span>
        <span className="model-view-zoom">
          {touch ? (
            // two fingertips, drawn apart along the arrows
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10" cy="14" r="1.9" className="model-view-tip" />
              <circle cx="14" cy="10" r="1.9" className="model-view-tip" />
              <path d="M7.6 16.4 3.5 20.5M16.4 7.6l4.1-4.1M3.5 16v4.5H8M20.5 8V3.5H16" />
            </svg>
          ) : (
            // a mouse, its wheel picked out
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="6" />
              <path d="M12 6.5v4" className="model-view-wheel" />
            </svg>
          )}
          Zoom
        </span>
      </p>
    </div>,
    host,
  );
}

/** The pill that opens it: a little cube and its words. */
export function ModelButton({ className = "", ref, ...props }) {
  return (
    <button ref={ref} type="button" className={`model-open ${className}`} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6Zm0 0v0M4.2 7.7 12 12l7.8-4.3M12 12v8.6" />
      </svg>
      View in 3D
    </button>
  );
}

export default ModelView;
