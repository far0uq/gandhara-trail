import { useEffect, useRef, useState } from "react";
import { WINGBEAT, nextFlightIn, planFlight, wingPath } from "../road/birds";

// the wings melt from pose to pose through the beat (road/birds.js); the
// downstroke is the quick part, the lift back up the slow one
const BEAT = {
  left: WINGBEAT.map((pose) => wingPath(pose)).join(";"),
  right: WINGBEAT.map((pose) => wingPath(pose, true)).join(";"),
  times: "0;0.2;0.45;0.72;1",
  ease: Array(WINGBEAT.length - 1).fill("0.45 0 0.55 1").join(";"),
};

function Wing({ side, ms, offset }) {
  return (
    <path d={wingPath(WINGBEAT[0], side === "right")}>
      <animate
        attributeName="d"
        values={BEAT[side]}
        keyTimes={BEAT.times}
        calcMode="spline"
        keySplines={BEAT.ease}
        dur={`${ms}ms`}
        begin={`${-offset}ms`}
        repeatCount="indefinite"
      />
    </path>
  );
}

/**
 * Now and then a few birds cross the full map. They're in the map, so they
 * zoom and curve with it; `flying` stops new flocks (one already up finishes
 * its crossing).
 */
function Birds({ w, h, flying }) {
  const [flocks, setFlocks] = useState([]);
  const next = useRef(0);

  useEffect(() => {
    if (!flying || !w || !h) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer;
    const launch = (wait) => {
      timer = setTimeout(() => {
        const id = ++next.current;
        setFlocks((now) => [...now, { id, birds: planFlight(Math.random, w, h) }]);
        launch(nextFlightIn(Math.random));
      }, wait);
    };
    // the first flock comes along soon after the map is up
    launch(between(5000, 9000));
    return () => clearTimeout(timer);
  }, [flying, w, h]);

  const land = (id) => setFlocks((now) => now.filter((f) => f.id !== id));

  return (
    <div className="map-birds" aria-hidden="true">
      {flocks.map(({ id, birds }) => {
        // the flock's gone once its slowest bird is
        const ends = (b) => b.delay + b.ms;
        const last = birds.indexOf(birds.reduce((a, b) => (ends(b) > ends(a) ? b : a)));
        return birds.map((b, i) => (
          <span
            key={`${id}-${i}`}
            className="map-bird"
            style={{
              "--x0": `${b.x0}px`,
              "--y0": `${b.y0}px`,
              "--x1": `${b.x1}px`,
              "--y1": `${b.y1}px`,
              "--ms": `${b.ms}ms`,
              "--delay": `${b.delay}ms`,
              "--flap": `${b.flap}ms`,
              "--size": b.size,
              "--facing": b.facing,
            }}
            onAnimationEnd={(e) => {
              if (e.animationName === "bird-cross" && i === last) land(id);
            }}
          >
            <span className="map-bird-bob">
              <svg viewBox="0 0 68 34" className="map-bird-wings">
                <Wing side="left" ms={b.flap * 2} offset={(i * 0.37 + id * 0.21) % 1 * b.flap * 2} />
                <Wing side="right" ms={b.flap * 2} offset={(i * 0.37 + id * 0.21) % 1 * b.flap * 2} />
              </svg>
            </span>
          </span>
        ));
      })}
    </div>
  );
}

const between = (a, b) => a + (b - a) * Math.random();

export default Birds;
