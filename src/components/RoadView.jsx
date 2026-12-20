import { useEffect, useImperativeHandle, useMemo, useRef } from "react";
import useTravel, { prefersStill } from "../hooks/useTravel";
import { cameraAt, panelShift, project, toView } from "../road/camera";
import { drawRoad } from "../road/drawRoad";
import { LOOK, buildRoad } from "../road/path";
import { buildScenery } from "../road/scenery";
import { loadArt } from "../road/siteArt";
import { ease } from "../road/travel";
import { ROUTES } from "../data/routes";
import LEGS from "../data/legs.json";
import SEGMENTS from "../data/segments.json";
import SITES from "../data/sites.json";
import "./RoadView.css";

const PHONE_W = 768;
// how often the lines are redrawn slightly differently
const BOIL_MS = 210;
// dropping onto the road starts from this high above it
const HIGH_UP = 40;

/** Lays a button over where something was drawn, or hides it. */
function placeButton(button, box) {
  if (!button) return;
  if (!box) {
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

/**
 * One route as a road seen from the ground. The canvas is redrawn every
 * frame from refs; the stops and milestones on it are real buttons laid over
 * the drawing.
 *
 * `panel` is the open details panel, as { left, stop }: its left edge on
 * screen, and the stop it belongs to (null for a leg).
 */
function RoadView({
  ref,
  route,
  panel = null,
  locked = false,
  leaving = false,
  drop = 0,
  onSelectStop,
  onSelectLeg,
  onTravel,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const stopButtons = useRef([]);
  const stoneButtons = useRef([]);
  // which drawing is being pointed at, by mouse or keyboard
  const lit = useRef({ stop: -1, stone: -1 });

  const routeIndex = ROUTES.indexOf(route);
  const road = useMemo(() => buildRoad(route.sites, LEGS, SEGMENTS), [route]);
  const scenery = useMemo(() => buildScenery(road, routeIndex), [road, routeIndex]);

  const travel = useTravel({ road, stageRef, locked: locked || !!panel || leaving });

  useImperativeHandle(
    ref,
    () => ({
      travelTo: travel.goToStop,
      travelToStart: () => travel.travelTo(road.min),
      nudge: travel.nudge,
    }),
    [travel, road],
  );

  // set off towards the first stop on arrival
  useEffect(() => travel.goToStop(0), [travel]);

  // what the frame loop reads, without restarting it on every change
  const live = useRef({});
  useEffect(() => {
    live.current = { panel, leaving, drop, onTravel };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const stops = road.stops.map((stop, i) => ({
      ...stop,
      name: route.sites[i].name,
      age: SITES[stop.id]?.approximateAge,
      art: null,
      glow: 0,
    }));
    let alive = true;
    route.sites.forEach((site, i) =>
      loadArt(site.icon).then((art) => {
        if (alive) stops[i].art = art;
      }),
    );

    let w = 0;
    let h = 0;
    const resize = () => {
      const density = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, canvas.clientWidth);
      h = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(w * density);
      canvas.height = Math.round(h * density);
      ctx.setTransform(density, 0, 0, density, 0, 0);
    };
    resize();
    const watcher = new ResizeObserver(resize);
    watcher.observe(canvas);

    let last = performance.now();
    let altitude = prefersStill() ? 0 : HIGH_UP;
    let shift = 0;
    let dropped = live.current.drop ?? 0;
    let room = 1;
    let request;

    const frame = (now) => {
      request = requestAnimationFrame(frame);
      const dt = Math.max(0, (now - last) / 1000);
      last = now;
      const { panel: open, leaving: rising, drop: lower, onTravel: report } = live.current;
      const still = prefersStill();
      const glide = (from, to) => (still ? to : ease(from, to, dt));

      const pos = travel.step(dt);
      altitude = glide(altitude, rising ? HIGH_UP : 0);
      dropped = glide(dropped, lower);

      // beside an open panel, slide the view so its stop stays in sight
      let wantShift = 0;
      let wantRoom = w;
      if (open && w >= PHONE_W) {
        wantRoom = open.left;
        let x = w / 2;
        if (open.stop != null) {
          const stop = stops[open.stop];
          const halted = cameraAt(road, stop.s - LOOK, { w, h, bob: false });
          const [X, Z] = toView(halted, stop.x, stop.z);
          x = project(halted, X, 0, Z)[0];
        }
        wantShift = panelShift(x, w, open.left);
      }
      shift = glide(shift, wantShift);
      room = glide(room, wantRoom / w);

      stops.forEach((stop, i) => {
        const on = lit.current.stop === i || open?.stop === i;
        stop.glow = glide(stop.glow, on ? 1 : 0);
      });

      const cam = cameraAt(road, pos, {
        w,
        h,
        altitude,
        shift,
        drop: dropped * h,
        bob: !still,
      });
      const placed = drawRoad(ctx, {
        cam,
        road,
        scenery,
        stops,
        litStone: lit.current.stone,
        colour: route.color,
        ink: route.ink,
        boil: still ? 0 : Math.floor(now / BOIL_MS) % 3,
        seed: routeIndex,
        room: room * w,
        w,
        h,
      });
      stops.forEach((_, i) => {
        const box = placed.stops[i];
        placeButton(stopButtons.current[i], box);
        if (box && stopButtons.current[i])
          stopButtons.current[i].dataset.inked = String(box.inked);
      });
      road.milestones.forEach((_, i) =>
        placeButton(stoneButtons.current[i], placed.milestones[i]),
      );
      report?.(pos);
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

  const handleStop = (e, index) => {
    if (travel.dragged.current) return;
    travel.goToStop(index);
    // one still in pencil is somewhere to go; an inked one is there to open
    if (e.currentTarget.dataset.inked === "true") onSelectStop(index);
  };

  return (
    <div ref={stageRef} className={`road${leaving ? " is-leaving" : ""}`}>
      <canvas ref={canvasRef} className="road-canvas" aria-hidden="true" />
      <div className="road-buttons" inert={locked || leaving}>
        {road.stops.map((stop, i) => (
          <button
            key={stop.id}
            type="button"
            hidden
            className="road-button"
            data-stop={i}
            aria-label={route.sites[i].name}
            ref={(el) => {
              stopButtons.current[i] = el;
            }}
            onClick={(e) => handleStop(e, i)}
            {...light("stop", i)}
          />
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
              onClick={() => {
                if (!travel.dragged.current) onSelectLeg(stone.leg);
              }}
              {...light("stone", i)}
            />
          );
        })}
      </div>
    </div>
  );
}

export default RoadView;
