// Each kind of shot in the film, drawn on the 1920 x 1080 stage from its own
// time alone (`t`, seconds into the shot) and how long it runs (`length`),
// in the app's own dress: its paper, its ink, its route colours and pins.
import { rise, shown, smooth } from "../../film/motion";
import { CornerCard, Pin } from "./parts";

const W = 1920;
const H = 1080;
// the route's artwork, in its own pixels; pins and traces are fractions of it
const ART = [977, 648];

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (x) => smooth(x);

// ---------------------------------------------------------------- the map

const world = ([fx, fy]) => [fx * ART[0], fy * ART[1]];

/** A camera that frames these world points, with room round them. */
function fit(points, room = 0.62, most = 3.4) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(most, (W * room) / Math.max(1, x1 - x0), (H * room) / Math.max(1, y1 - y0));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, scale: Math.max(1.6, scale) };
}

const between = (a, b, k) => ({ cx: lerp(a.cx, b.cx, k), cy: lerp(a.cy, b.cy, k), scale: lerp(a.scale, b.scale, k) });
const onScreen = (cam, [x, y]) => [(x - cam.cx) * cam.scale + W / 2, (y - cam.cy) * cam.scale + H / 2];

const lengthOf = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/** The first `k` (0 to 1) of a line, by length. */
function partOf(pts, k) {
  if (k >= 1) return pts;
  const want = lengthOf(pts) * Math.max(0, k);
  const out = [pts[0]];
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const step = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (run + step >= want) {
      const f = step ? (want - run) / step : 0;
      out.push([lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]);
      return out;
    }
    run += step;
    out.push(pts[i]);
  }
  return out;
}

const pathOf = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");

export function MapShot({ t, length, props, route, traces, still }) {
  const sites = route.sites;
  const pins = sites.map((s) => world(s.pin));
  const legs = sites.slice(1).map((s, i) => (traces[`${sites[i].id}--${s.id}`] ?? [sites[i].pin, s.pin]).map(world));
  const whole = fit(pins, 0.66, 2.6);
  const k = still ? 1 : t / length;
  const { mode, index, from } = props;

  let cam = whole;
  // how much of each leg is drawn, and when each pin lands
  let drawn = legs.map(() => 0);
  let pinAt = pins.map(() => Infinity);
  let leg = null;

  if (mode === "intro") {
    cam = between({ ...whole, scale: whole.scale * 0.86 }, whole, ease(k));
    const total = legs.reduce((sum, l) => sum + lengthOf(l), 0);
    const [d0, d1] = [1.2, Math.min(length * 0.75, 1.2 + 2.4 * legs.length)];
    const along = ease((t - d0) / (d1 - d0)) * total;
    let run = 0;
    pinAt[0] = 0.9;
    drawn = legs.map((l, i) => {
      const len = lengthOf(l);
      const part = Math.min(1, Math.max(0, (along - run) / len));
      // a pin lands as its leg's line reaches it
      pinAt[i + 1] = d0 + ((run + len) / total) * (d1 - d0);
      run += len;
      return part;
    });
  } else if (mode === "arrive") {
    cam = between(whole, fit([pins[0]], 0.5, 3), ease(k / 0.8));
    pinAt = pins.map((_, i) => (i === 0 ? 1.0 : Infinity));
  } else if (mode === "leg") {
    const near = fit([pins[from]], 0.5, 3);
    const both = fit(legs[from], 0.6, 3);
    cam = between(near, both, ease(k / 0.7));
    drawn = legs.map((_, i) => (i < from ? 1 : i === from ? ease((t - 0.5) / 3) : 0));
    pinAt = pins.map((_, i) => (i <= from ? -10 : i === index ? 3.3 : Infinity));
    leg = props.leg;
  } else {
    cam = between(whole, { ...whole, scale: whole.scale * 0.9 }, ease(k));
    drawn = legs.map(() => 1);
    pinAt = pins.map(() => -10);
  }

  const art = onScreen(cam, [0, 0]);
  const screenLegs = legs.map((l) => l.map((p) => onScreen(cam, p)));
  const mid = leg && t > 2.4 && screenLegs[from][Math.floor(screenLegs[from].length / 2)];

  return (
    <div className="film-map">
      <img
        className="film-map-art"
        src={`${route.art}/idle.png`}
        alt=""
        style={{
          width: ART[0] * cam.scale,
          height: ART[1] * cam.scale,
          transform: `translate(${art[0]}px, ${art[1]}px) ${route.turn === "none" ? "" : route.turn}`,
        }}
      />
      {/* the road travelled, in the route's colour on a band of paper */}
      <svg className="film-map-roads" viewBox={`0 0 ${W} ${H}`}>
        {["is-under", "is-over"].map((layer) => (
          <g key={layer} className={layer}>
            {screenLegs.map((l, i) =>
              drawn[i] > 0 ? <path key={i} d={pathOf(partOf(l, drawn[i]))} /> : null,
            )}
          </g>
        ))}
      </svg>
      {pins.map((p, i) => {
        const [x, y] = onScreen(cam, p);
        if (x < -200 || x > W + 200 || y < -100 || y > H + 100) return null;
        const big = (mode === "leg" && i === index) || (mode === "arrive" && i === 0);
        return (
          <Pin
            key={sites[i].id}
            x={x}
            y={y}
            t={t}
            at={pinAt[i]}
            number={i + 1}
            name={sites[i].name}
            side={x > W * 0.62 ? "left" : "right"}
            big={big}
          />
        );
      })}
      {leg && mid && (
        <div className="film-leg" style={{ transform: `translate(${mid[0]}px, ${mid[1]}px)`, ...rise(shown(t, 2.4)) }}>
          <span className="film-leg-km">{leg.km} km</span>
          <span className="film-leg-via">by road{leg.via ? ` · ${leg.via}` : ""}</span>
        </div>
      )}
      <CornerCard tag={props.tag} t={t} />
    </div>
  );
}

// ---------------------------------------------------------- the 3D shots

/** What goes over a model: the corner card, or the film's title. */
export function ModelShot({ t, props }) {
  if (props.title) return <TitleCard t={t} title={props.title} />;
  return <CornerCard tag={props.tag} t={t} />;
}

/** The route's name on a card of paper over its first model, as its panel heads it. */
function TitleCard({ t, title }) {
  return (
    <div className="film-title">
      <div className="film-sheet film-title-card" style={rise(shown(t, 0.3, 0.6), 20)}>
        <p className="film-kicker" style={rise(shown(t, 0.6))}>
          <span className="film-swatch" />
          {title.eyebrow}
        </p>
        <h1 style={rise(shown(t, 0.8))}>{title.name}</h1>
        <hr className="film-rule" style={{ transform: `scaleX(${shown(t, 1.2, 0.6)})` }} />
        <p className="film-title-sub" style={rise(shown(t, 1.6))}>
          {title.subtitle}
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- the photos

export function PhotoShot({ t, length, props, still }) {
  const k = still ? 0 : t / length;
  return (
    <div className="film-photo">
      {props.src ? (
        <img src={props.src} alt={props.name} style={{ transform: `scale(${1 + 0.06 * k})` }} />
      ) : (
        <div className="film-missing">A photograph of {props.name} is still to come</div>
      )}
      <CornerCard tag={props.tag} t={t} at={0} />
    </div>
  );
}

// -------------------------------------------------------------- the cards

const minutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim() : `${m} min`);
const MODES = { car: "By car", bike: "By bike", walk: "On foot" };

/** A site's facts, on a card like the app's own: its age, its road, its travel times. */
export function CardShot({ t, props }) {
  const { leg } = props;
  return (
    <div className="film-paper">
      <div className="film-sheet film-card" style={rise(shown(t, 0.1, 0.5), 20)}>
        <p className="film-kicker">
          <span className="film-swatch" />
          Site {props.number} of {props.of}
        </p>
        <h2>{props.name}</h2>
        {props.age && <p className="film-card-age">{props.age}</p>}
        <hr className="film-rule" style={{ transform: `scaleX(${shown(t, 0.6, 0.5)})` }} />
        <div className="film-card-road" style={rise(shown(t, 1.1))}>
          <p className="film-card-label">The road here</p>
          {leg ? (
            <p className="film-card-text">
              <strong>{leg.km} km</strong> from Site {leg.fromNumber}, {leg.from}
              {leg.via && <span className="film-card-via"> · {leg.via}</span>}
            </p>
          ) : (
            <p className="film-card-text">The route starts here</p>
          )}
        </div>
        {leg?.travel?.length > 0 && (
          <div className="film-card-times" style={rise(shown(t, 1.7))}>
            {leg.travel.map((m) => (
              <div key={m.mode} className="film-card-time">
                <span className="film-card-figure">{minutes(m.minutes)}</span>
                <span className="film-card-label">{MODES[m.mode] ?? m.mode}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------- the credits and end

const CREDITS = (title, number) => [
  ["The Gandhara Trail", [`Route ${Number(number)} · ${title}`]],
  ["Photographs", ["Courtesy of the Directorate of Archaeology & Museums, Khyber Pakhtunkhwa"]],
  ["3D models", ["Built after the Gandhara Trail's own drawings of each site", "Forms simplified; some details conjectural"]],
  ["Maps", ["The Gandhara Trail route map · roads, distances and travel times approximate"]],
];

export function CreditsShot({ t, props }) {
  // up the screen at a steady pace, from just below it, gone by the end
  const travel = Math.max(0, t) * 78;
  return (
    <div className="film-paper film-credits">
      <div className="film-credits-roll" style={{ transform: `translateY(${H + 40 - travel}px)` }}>
        {CREDITS(props.title, props.number).map(([head, lines]) => (
          <section key={head}>
            <h3>{head}</h3>
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

export function EndShot({ t, length }) {
  const show = (at) => smooth((t - at) / 0.6) * (1 - smooth((t - (length - 1.2)) / 1));
  return (
    <div className="film-paper film-end">
      <h2 style={rise(show(0.6))}>The Gandhara Trail</h2>
    </div>
  );
}
