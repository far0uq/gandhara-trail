import { useState } from "react";
import LoadingScreen from "./components/LoadingScreen";
import MapView from "./components/MapView";

function App() {
  // hold: loader up, map shows only its paper
  // reveal: logo and title fly to the header while the routes draw in
  // done: loader gone, map fully interactive
  const [intro, setIntro] = useState("hold");

  return (
    <>
      <MapView intro={intro} />
      {intro !== "done" && (
        <LoadingScreen
          onReveal={() => setIntro("reveal")}
          onComplete={() => setIntro("done")}
        />
      )}
    </>
  );
}

export default App;
