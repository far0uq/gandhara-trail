import { useEffect } from "react";
import { prefersStill } from "./useTravel";

/**
 * Leans layers a little away from the pointer, nearer ones further, so a flat
 * page has some depth. `layers` is a list of [ref, pixels]; they settle back
 * to rest when not `on`.
 */
export default function useDrift(layers, on) {
  useEffect(() => {
    const aim = [0, 0];
    const now = layers.map(([ref]) => {
      const [x = 0, y = 0] = (ref.current?.style.translate || "").split(" ").map(parseFloat);
      return [x || 0, y || 0];
    });
    let request = null;
    let last = 0;

    const frame = (time) => {
      const pull = 1 - Math.exp(-Math.min(50, time - last) / (on ? 260 : 90));
      last = time;
      let moving = false;
      layers.forEach(([ref, far], i) => {
        for (const k of [0, 1]) {
          const gap = -aim[k] * far - now[i][k];
          now[i][k] += Math.abs(gap) < 0.04 ? gap : gap * pull;
          if (Math.abs(gap) >= 0.04) moving = true;
        }
        if (ref.current)
          ref.current.style.translate = `${now[i][0].toFixed(2)}px ${now[i][1].toFixed(2)}px`;
      });
      request = moving ? requestAnimationFrame(frame) : null;
    };
    const wake = () => {
      if (request) return;
      last = performance.now();
      request = requestAnimationFrame(frame);
    };

    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      aim[0] = (e.clientX / window.innerWidth) * 2 - 1;
      aim[1] = (e.clientY / window.innerHeight) * 2 - 1;
      wake();
    };
    if (on && !prefersStill()) window.addEventListener("pointermove", onMove);
    else wake(); // back to rest
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(request);
    };
    // the layers are refs, the same ones every time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
}
