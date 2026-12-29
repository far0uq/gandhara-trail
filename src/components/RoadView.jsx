import { Fragment, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import useTravel, { prefersStill } from "../hooks/useTravel";
import { besidePanel, cameraAt, clamp, midScreen, smoothstep, spotlight } from "../road/camera";
import { LOOK } from "../road/path";
import { drawRoad } from "../road/drawRoad";
import { createGLContext } from "../road/glCanvas";
import { roadFor } from "../road/roads";
import { buildScenery } from "../road/scenery";
import { loadArt } from "../road/siteArt";
import { makeViewer } from "../road/site3d/viewer";
import { MODELS } from "../road/site3d/models";
import { ease, nearestStop } from "../road/travel";
import { glide as glideTo } from "../road/zoom";
import { ROUTES } from "../data/routes";
import SITES from "../data/sites.json";
import ModelView, { ModelButton } from "./ModelView";
import "./RoadView.css";

const PHONE_W = 768;
// how long the road fades in before the walk to the first stop sets off
const OPENING_DELAY = 550;
// how long a panel takes to slide in (overlay-slide-in in Overlay.css)
const PANEL_MS = 500;
// how often the lines are redrawn slightly differently
const BOIL_MS = 210;
// dropping onto the road starts from this high above it
const HIGH_UP = 40;
// on the tour a drawing fades in mid-screen over this long, when the tour
// starts where one already stands, and hovers very slightly
const CENTRE_MS = 600;
const HOVER_PX = 5;
const HOVER_MS = 14000;
// what the tour's controls take up along the bottom
const CONTROLS_H = 104;
// the most pixels worth redrawing every frame
const MAX_PIXELS = 4.5e6;

/** Lays a button over where something was drawn, or hides it. */
function placeButton(button, box, viewW, viewH) {
  if (!button) return;
  const seen =
    box && box.x < viewW && box.x + box.w > 0 && box.y < viewH && box.y + box.h > 0;
  if (!seen) {
    button.hidden = true;
    return;
  }
  const w = Math.max(box.w, 32);
  const h = Math.max(box.h, 32);
  button.hidden = false;
  button.style.transform = `translate(${box.x + (box.w - w) / 2}px, ${box.y + (box.h - h) / 2}px)`;
  button.style.width = `${w}px`;
  button.style.height = `${h}px`;
  button.style.zIndex = String(Math.round(1000 - box.z * 4));
}

/** SPIKE: a model's pill, centred just under its site's name. */
function placePill(pill, box, viewW, viewH) {
  if (!pill) return;
  if (!box || !box.inked || box.y + box.h > viewH - 40 || box.x > viewW || box.x + box.w < 0) {
    pill.hidden = true;
    return;
  }
  pill.hidden = false;
  pill.style.transform = `translate(${box.x + box.w / 2}px, ${box.y + box.h + 10}px) translateX(-50%)`;
  pill.style.zIndex = String(Math.round(1001 - box.z * 4));
}

/**
 * One route as a road seen from the ground. The canvas is redrawn every
 * frame from refs; the stops and milestones on it are real buttons laid over
 * the drawing.
 *
 * `panel` is the open details panel, as { left, stop }: its left edge on
 * screen, and the stop it belongs to (null for a leg). `tour` is what the
 * cinematic tour is telling, as { stop, top, paused }: the stop's index or
 * null, and where its words end on screen.
 */
function RoadView({
  ref,
  route,
  startStop = 0,
  panel = null,
  locked = false,
  leaving = false,
  tour = null,
  drop = 0,
  onSelectStop,
  onSelectLeg,
  onTravel,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const stopButtons = useRef([]);
  // SPIKE: the pills under the sites' names that open their models large
  const modelButtons = useRef([]);
  const [viewing, setViewing] = useState(null);
  const stoneButtons = useRef([]);
  // which drawing is being pointed at, by mouse or keyboard
  const lit = useRef({ stop: -1, stone: -1 });
  // how far each milestone has lifted off the road: it rises when pointed at
  // and settles back, rather than jumping
  const stoneLift = useRef([]);

  const routeIndex = ROUTES.indexOf(route);
  const road = roadFor(route);
  const scenery = useMemo(() => buildScenery(road, routeIndex), [road, routeIndex]);

  const travel = useTravel({ road, stageRef, locked: locked || !!panel || leaving });

  useImperativeHandle(
    ref,
    () => ({
      travelTo: travel.goToStop,
      travelToStart: () => travel.travelTo(road.min),
      travelToPoint: travel.travelTo,
      step: travel.stepTo,
      currentStop: () => nearestStop(road, travel.pos.current),
    }),
    [travel, road],
  );

  // on arrival, wait while the road fades in, then walk in from where it
  // appears to the first stop - unless the visitor has already set off. A
  // stop further on, picked on the map, is travelled to as any other is
  const startAt = useRef(startStop);
  useEffect(() => {
    const start = setTimeout(
      () => {
        if (travel.pos.current !== road.min) return;
        if (startAt.current > 0) travel.goToStop(startAt.current);
        else travel.goToStop(0, { opening: true });
      },
      prefersStill() ? 0 : OPENING_DELAY,
    );
    return () => clearTimeout(start);
  }, [travel, road]);

  // what the frame loop reads, without restarting it on every change
  const live = useRef({});
  useEffect(() => {
    live.current = { panel, leaving, drop, tour, onTravel };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    // drawn on the graphics card where it can be, else as a plain 2D canvas
    const ctx = createGLContext(canvas) ?? canvas.getContext("2d");
    const stops = road.stops.map((stop, i) => ({
      ...stop,
      name: route.sites[i].name,
      age: SITES[stop.id]?.approximateAge,
      art: null,
      glow: 0,
      centred: 0,
      // how it looked when the tour moved on from it
      left: null,
      middle: null,
      // where the words above it end
      top: 0,
      hover: 0,
    }));
    let alive = true;
    // SPIKE: each site with a model has it painted into the road, and its
    // button turns it when dragged
    const viewers = stops.map((stop, i) => {
      if (!MODELS[stop.id]) return null;
      const viewer = makeViewer(stop.id);
      stop.model = viewer;
      const button = stopButtons.current[i];
      if (button) {
        button.classList.add("is-model");
        const down = (e) => {
          if (!e.isPrimary) return;
          e.stopPropagation();
          button.setPointerCapture(e.pointerId);
          viewer.grab(e);
        };
        const move = (e) => {
          if (viewer.turn(e)) button.dataset.turned = "true";
        };
        const up = (e) => viewer.letGo(e);
        button.addEventListener("pointerdown", down);
        button.addEventListener("pointermove", move);
        button.addEventListener("pointerup", up);
        button.addEventListener("pointercancel", up);
        viewer.unhook = () => {
          button.classList.remove("is-model");
          button.removeEventListener("pointerdown", down);
          button.removeEventListener("pointermove", move);
          button.removeEventListener("pointerup", up);
          button.removeEventListener("pointercancel", up);
        };
      }
      return viewer;
    });
    route.sites.forEach((site, i) =>
      loadArt(site.icon).then((art) => {
        if (alive) stops[i].art = art;
      }),
    );

    let w = 0;
    let h = 0;
    let density = 1;
    let resized = true;
    // what the last drawing showed, so an unchanged view isn't drawn again
    let drawn = "";
    // resizing clears the canvas, so it waits for the frame that redraws it
    const resize = () => {
      resized = false;
      w = Math.max(1, canvas.clientWidth);
      h = Math.max(1, canvas.clientHeight);
      density = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.max(1, Math.sqrt(MAX_PIXELS / (w * h))),
      );
      drawn = "";
      canvas.width = Math.round(w * density);
      canvas.height = Math.round(h * density);
      ctx.setTransform(density, 0, 0, density, 0, 0);
    };
    const watcher = new ResizeObserver(() => {
      resized = true;
    });
    watcher.observe(canvas);

    let last = performance.now();
    // runs the shimmer and the hovering, and stops while the tour is paused
    let clock = 0;
    let altitude = prefersStill() ? 0 : HIGH_UP;
    let shift = 0;
    let zoom = 1;
    let sliding = { shift: null, zoom: null, room: null };
    let dropped = live.current.drop ?? 0;
    let room = 1;
    let request;
    let bob = 1;
    let aside = 1;
    let lastPos = travel.pos.current;
    // each drawing keeps to its own words' place, even as the next ones load
    for (const stop of stops)
      stop.spotAt = (aspect) =>
        spotlight({ w, h, top: stop.top, bottom: stop.bottom ?? h - CONTROLS_H, aspect });

    const frame = (now) => {
      request = requestAnimationFrame(frame);
      const dt = Math.max(0, (now - last) / 1000);
      last = now;
      if (resized) resize();
      const { panel: open, leaving: rising, drop: lower, tour: told, onTravel: report } = live.current;
      const still = prefersStill();
      if (!told?.paused) clock += dt * 1000;
      const glide = (from, to) => (still ? to : ease(from, to, dt));

      const pos = travel.step(dt);
      altitude = glide(altitude, rising ? HIGH_UP : 0);
      dropped = glide(dropped, lower);
      // the bob is in the steps, so at any speed it would only judder
      const speed = dt > 0 ? Math.abs(pos - lastPos) / dt : 0;
      lastPos = pos;
      bob = still ? 0 : glide(bob, told ? 0 : 1 - smoothstep(4, 16, speed));
      // the tour holds its drawings mid-screen, so it needn't turn to them
      aside = glide(aside, told ? 0 : 1);

      // beside an open panel, slide the view so its stop stays in sight
      let want = { shift: 0, zoom: 1 };
      let wantRoom = w;
      if (open && w >= PHONE_W) {
        wantRoom = open.left;
        want =
          open.stop == null
            ? { shift: (open.left - w) / 2, zoom: 1 }
            : besidePanel(road, open.stop, { w, h, left: open.left });
      }
      // in time with the panel's own slide, so the two move as one
      const slide = still ? 0 : PANEL_MS;
      sliding = {
        shift: glideTo(sliding.shift, want.shift, now, slide),
        zoom: glideTo(sliding.zoom, want.zoom, now, slide),
        room: glideTo(sliding.room, wantRoom / w, now, slide),
      };
      shift = sliding.shift.value;
      zoom = sliding.zoom.value;
      room = sliding.room.value;

      stops.forEach((stop, i) => {
        const on = lit.current.stop === i || open?.stop === i;
        stop.glow = glide(stop.glow, on ? 1 : 0);

        // on the tour a drawing is only ever mid-screen: it comes up there as
        // its stop gets near, and is walked through on the way to the next
        const beyond = pos - (stop.s - LOOK);
        const telling = told?.stop === i;
        if (telling) [stop.top, stop.bottom] = [told.top, told.bottom];
        if (!told || telling) stop.left = null;
        else if (stop.middle && !stop.left)
          stop.left = { at: beyond, ...stop.middle };
        const leaving = stop.left && Math.abs(beyond - stop.left.at) < 26;
        const change = still ? 1 : (dt * 1000) / CENTRE_MS;
        if (telling) stop.centred = Math.min(1, stop.centred + change);
        else if (!told) stop.centred = Math.max(0, stop.centred - change);
        else if (!leaving) stop.centred = 0;
        stop.middle = null;
        if (stop.centred > 0) {
          const look = midScreen(beyond, stop.left);
          // one that's been left already has this in its alpha
          const alpha = look.alpha * (stop.left ? 1 : stop.centred);
          stop.middle = { ...look, alpha };
        }
        stop.hover = still
          ? 0
          : Math.sin((clock / HOVER_MS) * Math.PI * 2) * HOVER_PX;
      });

      const lifts = stoneLift.current;
      road.milestones.forEach((_, i) => {
        const to = lit.current.stone === i ? 1 : 0;
        const from = lifts[i] ?? 0;
        const next = still ? to : from + (to - from) * (1 - Math.exp(-dt * 14));
        lifts[i] = Math.abs(next - to) < 0.004 ? to : next;
      });

      report?.(travel.onMap.current);
      const boil = still ? 0 : Math.floor(clock / BOIL_MS) % 3;
      viewers.forEach((viewer) => viewer?.step(dt));
      const view = [
        pos, altitude, dropped, shift, zoom, room, boil, bob, aside,
        travel.veil.current, ...stoneLift.current, document.fonts.status,
        ...stops.flatMap((s) => [s.glow, !!s.art, s.middle?.alpha, s.top, s.bottom]),
        ...stops.map((s) => s.hover.toFixed(1)),
        // the models turning, slowly, even when the road holds still
        ...viewers.map((viewer) => viewer?.key()),
      ]
        .map((v) => (typeof v === "number" ? v.toFixed(3) : v))
        .join();
      if (view === drawn) return;
      drawn = view;

      const cam = cameraAt(road, pos, {
        w,
        h,
        altitude,
        shift,
        zoom,
        drop: dropped * h,
        bob,
        aside,
      });
      const placed = drawRoad(ctx, {
        cam,
        road,
        scenery,
        stops,
        litStone: lit.current.stone,
        stoneLift: stoneLift.current,
        colour: route.color,
        ink: route.ink,
        boil,
        seed: routeIndex,
        room: room * w,
        density,
        veil: travel.veil.current,
        // the tour shows and names each stop itself
        roadside: 1 - clamp(dropped / 0.1),
        w,
        h,
      });
      ctx.flush?.();
      stops.forEach((_, i) => {
        const box = placed.stops[i];
        placeButton(stopButtons.current[i], box, w, h);
        if (box && stopButtons.current[i])
          stopButtons.current[i].dataset.inked = String(box.inked);
        placePill(modelButtons.current[i], box, w, h);
      });
      road.milestones.forEach((_, i) =>
        placeButton(stoneButtons.current[i], placed.milestones[i], w, h),
      );
    };

    const start = () => {
      cancelAnimationFrame(request);
      if (document.hidden) return;
      last = performance.now();
      request = requestAnimationFrame(frame);
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      alive = false;
      cancelAnimationFrame(request);
      watcher.disconnect();
      viewers.forEach((viewer) => {
        viewer?.unhook?.();
        viewer?.dispose();
      });
      document.removeEventListener("visibilitychange", start);
    };
  }, [road, route, routeIndex, scenery, travel]);

  const light = (kind, i) => ({
    onPointerEnter: (e) => {
      if (e.pointerType === "mouse") lit.current[kind] = i;
    },
    onPointerLeave: () => {
      lit.current[kind] = -1;
    },
    onFocus: () => {
      lit.current[kind] = i;
    },
    onBlur: () => {
      lit.current[kind] = -1;
    },
  });

  // the end of a drag isn't a tap; a key press (detail 0) never is a drag
  const wasDrag = (e) => e.detail > 0 && travel.dragged.current;

  const handleStop = (e, index) => {
    // SPIKE: the end of turning a model isn't a click
    if (e.currentTarget.dataset.turned === "true") {
      delete e.currentTarget.dataset.turned;
      return;
    }
    if (wasDrag(e)) return;
    travel.goToStop(index);
    // one still in pencil is somewhere to go; an inked one is there to open
    if (e.currentTarget.dataset.inked === "true") onSelectStop(index);
  };

  return (
    <div ref={stageRef} className={`road${leaving ? " is-leaving" : ""}`}>
      <canvas ref={canvasRef} className="road-canvas" aria-hidden="true" />
      <div className="road-buttons" inert={locked || leaving}>
        {road.stops.map((stop, i) => (
          <Fragment key={stop.id}>
            <button
              type="button"
              hidden
              className="road-button"
              aria-label={route.sites[i].name}
              ref={(el) => {
                stopButtons.current[i] = el;
              }}
              onClick={(e) => handleStop(e, i)}
              {...light("stop", i)}
            />
            {/* SPIKE: right after its site's button, so pointing at the
                site shows it */}
            {MODELS[stop.id] && (
              <ModelButton
                hidden
                className="road-model-open"
                aria-label={`View ${route.sites[i].name} in 3D`}
                ref={(el) => {
                  modelButtons.current[i] = el;
                  // kept from the road, so pressing it never starts a drag
                  if (el && !el.dataset.held) {
                    el.dataset.held = "true";
                    el.addEventListener("pointerdown", (e) => e.stopPropagation());
                  }
                }}
                onClick={() => setViewing(i)}
              />
            )}
          </Fragment>
        ))}
        {road.milestones.map((stone, i) => {
          const leg = road.legs[stone.leg];
          return (
            <button
              key={`${leg.key}-${stone.km}`}
              type="button"
              hidden
              className="road-button"
              aria-label={`${stone.km} km from ${route.sites[leg.index].name}. Travel times to ${route.sites[leg.index + 1].name}`}
              ref={(el) => {
                stoneButtons.current[i] = el;
              }}
              onClick={(e) => {
                if (!wasDrag(e)) onSelectLeg(stone.leg);
              }}
              {...light("stone", i)}
            />
          );
        })}
      </div>
      {viewing != null && (
        <ModelView
          id={route.sites[viewing].id}
          name={route.sites[viewing].name}
          host={stageRef.current?.closest(".map-view") ?? document.body}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

export default RoadView;
