import { rise, shown } from "../../film/motion";

// The film's small recurring pieces, in the app's own dress, each drawn
// from the shot's own time alone: the card in the corner saying where we
// are, and the route map's pins.

/** Top left, as the route card heads its panel: where in the route we are. */
export function CornerCard({ tag, t, at = 0.3 }) {
  if (!tag) return null;
  const k = shown(t, at, 0.5);
  if (k <= 0) return null;
  return (
    <div className="film-corner" style={rise(k, -10)}>
      <p className="film-kicker">
        <span className="film-swatch" />
        {tag.kicker}
      </p>
      <h2 className="film-corner-name">{tag.name}</h2>
    </div>
  );
}

/** A site's pin, as on the route map: a numbered disc up on its stem, its name beside it. */
export function Pin({ x, y, t, at, number, name, side = "right", big = false }) {
  if (t < at) return null;
  const k = shown(t, at, 0.25);
  const words = shown(t, at + 0.15, 0.3);
  return (
    <div
      className={`film-pin is-${side}${big ? " is-big" : ""}`}
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <span className="film-pin-stem" style={{ transform: `scaleY(${k})` }} />
      <span className="film-pin-dot" style={{ scale: `${k}` }}>
        {number}
      </span>
      {name && (
        <span className="film-pin-name" style={{ opacity: words }}>
          {name}
        </span>
      )}
    </div>
  );
}
