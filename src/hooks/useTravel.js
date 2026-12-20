import { useEffect, useMemo, useRef } from "react";
import { LOOK } from "../road/path";
import {
  clampPos,
  ease,
  neighbourStop,
  nudged,
  planTrip,
  wheelToUnits,
} from "../road/travel";

const KEY_STEP = 12;
const DRAG_PX_PER_UNIT = 4;
// a drag further than this is travel, not a tap on whatever is underneath
const TAP_SLOP_PX = 8;

export const prefersStill = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isTyping = (el) => el?.closest?.("input, textarea, select, [role=dialog]");

/**
 * The traveller's position along a road, kept in refs because it changes
 * every frame. Wheel, drag and keys move it unless `locked`; `travelTo`
 * always works, so the app can drive while the visitor can't.
 */
export default function useTravel({ road, stageRef, locked }) {
  const pos = useRef(road.min);
  const target = useRef(road.min);
  const trip = useRef(null);
  // how far the paper has closed over the view, while cutting a journey short
  const veil = useRef(0);
  const clearMs = useRef(1);
  const dragged = useRef(false);

  const controls = useMemo(() => {
    /** Sets off; returns how long until arrival, in ms. */
    const travelTo = (to, options) => {
      const end = clampPos(road, to);
      target.current = end;
      if (prefersStill()) {
        trip.current = null;
        pos.current = end;
        return 0;
      }
      trip.current = {
        ...planTrip(road, pos.current, end, options),
        elapsed: 0,
      };
      clearMs.current = trip.current.clearMs;
      return trip.current.ms;
    };
    const nudge = (effort) => {
      trip.current = null;
      target.current = nudged(road, target.current, effort);
    };
    /** Moves one frame on; called by the view's own loop. */
    const step = (dt) => {
      const t = trip.current;
      if (t?.cut) {
        veil.current = Math.min(1, veil.current + (dt * 1000) / t.closeMs);
        if (veil.current === 1) {
          pos.current = t.from;
          t.cut = false;
        }
        return pos.current;
      }
      veil.current = Math.max(0, veil.current - (dt * 1000) / clearMs.current);
      if (t) {
        t.elapsed += dt * 1000;
        const k = Math.min(1, t.elapsed / t.walkMs);
        const [a, b] = [road.effort(t.from), road.effort(t.to)];
        pos.current = road.atEffort(a + (b - a) * (k * k * (3 - 2 * k)));
        if (k >= 1) {
          pos.current = t.to;
          trip.current = null;
        }
      } else if (prefersStill()) {
        pos.current = target.current;
      } else {
        pos.current = road.atEffort(
          ease(road.effort(pos.current), road.effort(target.current), dt),
        );
      }
      return pos.current;
    };
    const goToStop = (index, options) =>
      travelTo(road.stops[index].s - LOOK, options);
    /** To the next stop in a direction, counting from where it's headed. */
    const stepTo = (dir, options) =>
      goToStop(neighbourStop(road, target.current, dir), options);
    const stopTrip = () => {
      if (!trip.current) return;
      trip.current = null;
      target.current = pos.current;
    };
    return { pos, veil, dragged, travelTo, goToStop, stepTo, nudge, step, stopTrip };
  }, [road]);

  useEffect(() => {
    const stage = stageRef.current;
    if (locked || !stage) return undefined;
    // scrolling works over the corner map and the tickets link too
    const page = stage.parentElement;

    const onWheel = (e) => {
      if (e.ctrlKey) return; // pinch zoom
      e.preventDefault();
      controls.stopTrip();
      controls.nudge(wheelToUnits(e, window.innerHeight));
    };

    let drag = null;
    const onDown = (e) => {
      dragged.current = false;
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      controls.stopTrip();
      drag = { id: e.pointerId, y: e.clientY, startY: e.clientY, time: e.timeStamp, speed: 0 };
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = drag.y - e.clientY;
      drag.speed = dy / Math.max(1, e.timeStamp - drag.time);
      drag.y = e.clientY;
      drag.time = e.timeStamp;
      if (Math.abs(e.clientY - drag.startY) > TAP_SLOP_PX) dragged.current = true;
      controls.nudge(dy / DRAG_PX_PER_UNIT);
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      // a flick keeps rolling a little
      if (dragged.current && e.timeStamp - drag.time < 60)
        controls.nudge((drag.speed * 260) / DRAG_PX_PER_UNIT);
      drag = null;
    };

    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const actions = {
        ArrowUp: () => controls.nudge(KEY_STEP),
        ArrowDown: () => controls.nudge(-KEY_STEP),
        PageDown: () => controls.nudge(KEY_STEP * 5),
        PageUp: () => controls.nudge(-KEY_STEP * 5),
        ArrowRight: () => controls.stepTo(1),
        ArrowLeft: () => controls.stepTo(-1),
        Home: () => controls.travelTo(road.min),
        End: () => controls.travelTo(road.max),
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };

    page.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      page.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, [road, stageRef, locked, controls]);

  return controls;
}
