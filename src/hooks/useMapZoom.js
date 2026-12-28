import { useCallback, useEffect, useRef, useState } from "react";
import { prefersStill } from "./useTravel";
import { MAX_ZOOM, anchorPan, clampPan, spring, stretch, wheelZoom } from "../road/zoom";

// how quickly the view catches up with the wheel and the pointer: enough to
// feel smooth, not so much that it lags behind the hand
const ZOOM_TAU = 110;
const DRAG_TAU = 45;
// further than this, with the button down, is a drag rather than a click
const DRAG_PX = 5;
// how far up the zoom the sites are named
export const NAMES_FROM = 1.5;
/** From this zoom on, the page's chrome sits on a patch of paper so it reads over the map. */
export const BACKED_FROM = 1.3;
/** From this zoom on, every site is pinned in place. */
export const PINS_FROM = 2;

/**
 * Zooming in on the full map and dragging it about, run frame by frame
 * straight onto `zoomRef`'s element. Pushed past an edge it gives a little,
 * and `edgesRef` (left, right, top, bottom) warm once as it's touched; let go, it springs
 * back. `level` is what the page needs to know: how far in it's headed.
 */
export default function useMapZoom({ boxRef, zoomRef, edgesRef, size, enabled }) {
  const now = useRef({ z: 1, x: 0, y: 0 });
  const goal = useRef({ z: 1, x: 0, y: 0 });
  const anchor = useRef(null);
  const give = useRef({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 } });
  const drag = useRef(null);
  const frame = useRef(null);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [level, setLevel] = useState(1);
  // which edges (left, right, top, bottom) have warmed for this push
  const hit = useRef([false, false, false, false]);
  const [moving, setMoving] = useState(false);
  // fingers on the map, and a pinch while two are down: how far apart they
  // started and the zoom then. `pinched` holds until the next touch, so the
  // finger lifted last doesn't count as a tap.
  const fingers = useRef(new Map());
  const pinch = useRef(null);
  const pinched = useRef(false);

  const paint = useCallback(() => {
    const { z, x, y } = now.current;
    const [gx, gy] = [give.current.x.x, give.current.y.x];
    if (zoomRef.current) {
      zoomRef.current.style.transform = `translate(${x + gx}px, ${y + gy}px) scale(${z})`;
      // for whatever inside should keep its size on screen
      zoomRef.current.style.setProperty("--z", z);
    }
    const edges = edgesRef.current ?? [];
    const pushed = [Math.max(0, gx), Math.max(0, -gx), Math.max(0, gy), Math.max(0, -gy)];
    edges.forEach((edge, i) => {
      if (!edge) return;
      // touching an edge warms it once, slowly; it can't again until that
      // side has sprung all the way back
      if (pushed[i] > 1 && !hit.current[i]) {
        hit.current[i] = true;
        edge.classList.remove("is-hit");
        void edge.offsetWidth;
        edge.classList.add("is-hit");
      } else if (pushed[i] < 0.5) hit.current[i] = false;
    });
  }, [zoomRef, edgesRef]);

  const run = useCallback(() => {
    if (frame.current) return;
    let last = performance.now();
    setMoving(true);
    const step = (t) => {
      const dt = Math.min(64, t - last);
      last = t;
      const still = prefersStill();
      const ease = (tau) => (still ? 1 : 1 - Math.exp(-dt / tau));
      const n = now.current;
      const g = goal.current;
      const k = ease(drag.current ? DRAG_TAU : ZOOM_TAU);
      n.z += (g.z - n.z) * k;
      if (anchor.current) {
        // the place under the pointer stays under it the whole way
        const { at, q } = anchor.current;
        Object.assign(n, clampPan({ x: at.x - q.x * n.z, y: at.y - q.y * n.z }, n.z, sizeRef.current));
      } else {
        n.x += (g.x - n.x) * k;
        n.y += (g.y - n.y) * k;
      }
      if (!drag.current || drag.current.ending) {
        give.current.x = still ? { x: 0, v: 0 } : spring(give.current.x, dt);
        give.current.y = still ? { x: 0, v: 0 } : spring(give.current.y, dt);
      }
      paint();
      const settled =
        Math.abs(g.z - n.z) < 0.001 &&
        Math.abs(g.x - n.x) < 0.2 &&
        Math.abs(g.y - n.y) < 0.2 &&
        Math.abs(give.current.x.x) + Math.abs(give.current.y.x) < 0.2 &&
        Math.abs(give.current.x.v) + Math.abs(give.current.y.v) < 2;
      if (settled && !drag.current) {
        Object.assign(n, { ...g });
        if (anchor.current) Object.assign(n, clampPan(n, n.z, sizeRef.current));
        anchor.current = null;
        give.current = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } };
        paint();
        frame.current = null;
        setMoving(false);
        return;
      }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [paint]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Heads for zoom `z`, keeping still whatever's under `at` (the middle,
   *  if not given). */
  const zoomTo = useCallback(
    (z, at) => {
      const { w, h } = sizeRef.current;
      const point = at ?? { x: w / 2, y: h / 2 };
      const n = now.current;
      anchor.current = { at: point, q: { x: (point.x - n.x) / n.z, y: (point.y - n.y) / n.z } };
      const pan = anchorPan(point, n, n.z, z, sizeRef.current);
      goal.current = { z, ...pan };
      setLevel(z);
      run();
    },
    [run],
  );

  // a route opened from here goes back to the whole map as it shrinks away
  useEffect(() => {
    if (!enabled && goal.current.z !== 1) zoomTo(1);
  }, [enabled, zoomTo]);

  // the wheel zooms, towards wherever it's pointed
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !enabled) return undefined;
    const onWheel = (e) => {
      if (!e.deltaY) return;
      e.preventDefault();
      const rect = box.getBoundingClientRect();
      // a pinch on a trackpad comes as small steps with ctrl held
      const turn = e.ctrlKey ? e.deltaY * 4 : e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
      zoomTo(wheelZoom(goal.current.z, turn), { x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [boxRef, enabled, zoomTo]);

  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  const onPointerDown = (e) => {
    if (enabled && e.pointerType === "touch") {
      if (!fingers.current.size) pinched.current = false;
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size === 2) {
        // a second finger: what was a drag is now a pinch
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // a finger the browser no longer tracks: the pinch still works
        }
        drag.current = null;
        pinched.current = true;
        pinch.current = { d: Math.max(1, spread().d), z: goal.current.z };
        return;
      }
    }
    if (!enabled || goal.current.z <= 1.001 || !e.isPrimary) return;
    anchor.current = null;
    drag.current = { x: e.clientX, y: e.clientY, from: { ...goal.current }, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (fingers.current.has(e.pointerId)) {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch.current && fingers.current.size >= 2) {
        // the fingers' spread sets the zoom, about the point between them
        const now = spread();
        const rect = boxRef.current.getBoundingClientRect();
        const z = Math.min(MAX_ZOOM, Math.max(1, pinch.current.z * (now.d / pinch.current.d)));
        zoomTo(z, { x: now.x - rect.left, y: now.y - rect.top });
        return true;
      }
    }
    const d = drag.current;
    if (!d) return false;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(dx, dy) < DRAG_PX) return false;
    d.moved = true;
    const raw = { x: d.from.x + dx, y: d.from.y + dy };
    const kept = clampPan(raw, goal.current.z, sizeRef.current);
    goal.current = { ...goal.current, ...kept };
    // past the edge: it gives, a little
    const { w, h } = sizeRef.current;
    give.current = {
      x: { x: stretch(raw.x - kept.x, w), v: 0 },
      y: { x: stretch(raw.y - kept.y, h), v: 0 },
    };
    run();
    return true;
  };
  const onPointerUp = (e) => {
    if (e && fingers.current.delete(e.pointerId) && fingers.current.size < 2) pinch.current = null;
    const d = drag.current;
    if (!d || d.ending) return;
    // the click that ends a drag is let through, and ignored once; then
    // anything pushed past an edge springs back
    d.ending = true;
    setTimeout(() => {
      if (drag.current === d) drag.current = null;
      run();
    });
  };

  return {
    level,
    moving,
    dragged: () => !!drag.current?.moved || pinched.current,
    dragging: () => !!drag.current && !drag.current.ending && drag.current.moved,
    view: () => now.current,
    zoomTo,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
    MAX_ZOOM,
  };
}
