import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buildFilm, captionAt, chapterAt, framesAt } from "../../film/timeline";
import { makeFilmScene } from "../../road/site3d/filmScene";
import { prefersStill } from "../../hooks/useTravel";
import STORIES from "../../data/cinematic.json";
import EXTRA from "../../data/film.json";
import SITES from "../../data/sites.json";
import SEGMENTS from "../../data/segments.json";
import LEGS from "../../data/legs.json";
import { CardShot, CreditsShot, EndShot, MapShot, ModelShot, PhotoShot } from "./shots";
import "./Documentary.css";

const SPEEDS = [1, 1.5, 2];
// the controls tuck away once the pointer has been still this long
const IDLE_MS = 2500;
const SKIP_S = 5;

const clock = (s) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/**
 * A route told as a short documentary, over everything: its map, each site's
 * model, photos and card in turn, with captions for the words. One clock
 * drives it all, so it can be paused, scrubbed and skipped at will.
 */
function Documentary({ route, isExiting, onExit }) {
  const film = useMemo(
    () =>
      buildFilm({
        route,
        story: STORIES[route.label],
        extra: EXTRA[route.label],
        sites: SITES,
        segments: SEGMENTS,
        legs: LEGS,
      }),
    [route],
  );
  const still = useMemo(() => prefersStill(), []);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [awake, setAwake] = useState(true);
  const [scale, setScale] = useState(1);
  const timeRef = useRef(0);
  const viewRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const idle = useRef(0);

  const seek = useCallback(
    (t) => {
      const to = Math.min(film.duration, Math.max(0, t));
      timeRef.current = to;
      setTime(to);
    },
    [film.duration],
  );

  // the clock: on while playing, and the film is over at its end
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = timeRef.current + dt * speed;
      if (next >= film.duration) {
        seek(film.duration);
        setPlaying(false);
        onExit();
        return;
      }
      timeRef.current = next;
      setTime(next);
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing, speed, film.duration, seek, onExit]);

  // the stage keeps its 16:9 and is scaled to fit, letterboxed
  useLayoutEffect(() => {
    const view = viewRef.current;
    const fit = () => setScale(Math.min(view.clientWidth / 1920, view.clientHeight / 1080));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(view);
    return () => watch.disconnect();
  }, []);

  // one 3D scene for the whole film, its model changing shot to shot
  useEffect(() => {
    const scene = makeFilmScene(canvasRef.current);
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, []);

  const frames = framesAt(film, time);
  const modelFrame = frames.find((f) => f.shot.type === "model");
  useLayoutEffect(() => {
    if (modelFrame) sceneRef.current?.draw(modelFrame.shot.props.id, modelFrame.local, {
        still,
        aside: Boolean(modelFrame.shot.props.title),
      });
  });

  const wake = useCallback(() => {
    setAwake(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setAwake(false), IDLE_MS);
  }, []);
  useEffect(() => {
    wake();
    return () => clearTimeout(idle.current);
  }, [wake]);

  const chapter = chapterAt(film, time);
  const toChapter = (i) => {
    const c = film.chapters[Math.min(film.chapters.length - 1, Math.max(0, i))];
    seek(i < 0 ? 0 : c.t);
  };

  // its own keys, caught before the map's: Escape leaves the film only
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const handled = {
        escape: () => onExit(),
        " ": () => setPlaying((p) => !p),
        arrowright: () => seek(timeRef.current + SKIP_S),
        arrowleft: () => seek(timeRef.current - SKIP_S),
        c: () => setCaptions((c) => !c),
        x: () => onExit(),
      }[key];
      if (!handled) return;
      e.preventDefault();
      e.stopPropagation();
      handled();
      wake();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onExit, seek, wake]);

  const seekFrom = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * film.duration);
  };

  const caption = captions ? captionAt(film, time) : null;

  const shotFor = ({ shot, local, alpha }) => {
    const common = { t: local, length: shot.end - shot.start, props: shot.props, still };
    const body = {
      map: <MapShot {...common} route={route} traces={LEGS} />,
      model: <ModelShot {...common} />,
      photo: <PhotoShot {...common} />,
      card: <CardShot {...common} />,
      credits: <CreditsShot {...common} />,
      end: <EndShot {...common} />,
    }[shot.type];
    return (
      <div key={shot.id} className={`film-shot is-${shot.type}`} style={{ opacity: alpha }}>
        {body}
      </div>
    );
  };

  return createPortal(
    <div
      ref={viewRef}
      className={`film${isExiting ? " is-exiting" : ""}${awake || !playing ? " is-awake" : ""}`}
      style={{ "--fit": scale, "--route": route.color, "--ink": route.ink }}
      role="dialog"
      aria-modal="true"
      aria-label={`${STORIES[route.label].title}: the film`}
      onPointerMove={wake}
      onPointerDown={wake}
    >
      <div className="film-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <canvas
          ref={canvasRef}
          className="film-3d"
          aria-hidden="true"
          style={{ opacity: modelFrame ? modelFrame.alpha : 0 }}
        />
        {frames.map(shotFor)}
        {caption && (
          <p className="film-caption" key={caption.s}>
            <span>{caption.t}</span>
          </p>
        )}
      </div>

      <p className="film-turn">Turn your phone sideways for the full picture</p>

      <div className="film-controls" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="film-button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlaying((p) => !p)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {playing ? <path d="M9 5.5v13M15 5.5v13" /> : <path className="is-filled" d="M8.5 5.5v13l10-6.5z" />}
          </svg>
        </button>
        <button type="button" className="film-button" aria-label="Previous site" onClick={() => toChapter(time - film.chapters[chapter].t > 2 ? chapter : chapter - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15.5 5 8.5 12l7 7" />
          </svg>
        </button>
        <button type="button" className="film-button" aria-label="Next site" onClick={() => toChapter(chapter + 1)} disabled={chapter >= film.chapters.length - 1}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m8.5 5 7 7-7 7" />
          </svg>
        </button>
        <span className="film-time">
          {clock(time)} / {clock(film.duration)}
        </span>
        <div
          className="film-seek"
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(film.duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${clock(time)}, ${film.chapters[chapter].label}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seekFrom(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) seekFrom(e);
          }}
        >
          <div className="film-seek-fill" style={{ width: `${(time / film.duration) * 100}%` }} />
          {film.chapters.map((c) => (
            <i key={c.label} style={{ left: `${(c.t / film.duration) * 100}%` }} title={c.label} />
          ))}
        </div>
        <span className="film-chapter">{film.chapters[chapter].label}</span>
        <button
          type="button"
          className="film-button is-text"
          aria-label={`Speed ${speed}x`}
          onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])}
        >
          {speed}×
        </button>
        <button
          type="button"
          className={`film-button is-text${captions ? " is-on" : ""}`}
          aria-label="Captions"
          aria-pressed={captions}
          onClick={() => setCaptions((c) => !c)}
        >
          CC
        </button>
        <button type="button" className="film-button" aria-label="Close the film" onClick={onExit}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5.6C9 9.4 14.6 14.4 19 19M18.8 4.8C14.4 9.6 9.8 14 5.2 19.2" />
          </svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}

export default Documentary;
