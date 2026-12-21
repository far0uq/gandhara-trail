import "./Compass.css";

// the four ways, each arm drawn a touch freehand, and where its letter goes
const ARMS = [
  { letter: "N", arm: "M45 39Q44.4 28 45 15", at: [45, 9] },
  { letter: "E", arm: "M51 45Q62 45.6 75 45", at: [83, 45] },
  { letter: "S", arm: "M45 51Q45.6 62 45 75", at: [45, 82] },
  { letter: "W", arm: "M39 45Q28 44.4 15 45", at: [7, 45] },
];

/** Which way is which on the full map: north is up. */
function Compass() {
  return (
    <svg className="compass" viewBox="0 0 90 90" role="img" aria-label="North is up">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6">
        {ARMS.map(({ letter, arm }) => (
          <path key={letter} d={arm} />
        ))}
        {/* north's arm ends in a point */}
        <path strokeLinejoin="round" d="M41.2 20.5 45 14.6l3.6 6" />
      </g>
      <circle cx="45" cy="45" r="2.2" fill="currentColor" />
      {ARMS.map(({ letter, at: [x, y] }) => (
        <text key={letter} x={x} y={y} dy="0.36em" textAnchor="middle" fill="currentColor">
          {letter}
        </text>
      ))}
    </svg>
  );
}

export default Compass;
