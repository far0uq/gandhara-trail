import { useEffect, useRef, useState } from "react";

/** One route's painted line, with the clips that play as it is hovered and
 *  pressed laid over the still artwork. `rate` is how fast they play. */
function RoutePath({ route, hovered, pressed, imgRef, videoSrcs, rate = 1 }) {
  const hoverVideoRef = useRef(null);
  const leaveVideoRef = useRef(null);
  const pressVideoRef = useRef(null);
  const releaseVideoRef = useRef(null);
  const wasPressed = useRef(false);
  // whether the path is currently showing something other than idle, so the
  // leave clip only runs when there is actually a hover to come out of
  const isRaised = useRef(false);
  const [visualState, setVisualState] = useState("idle");

  // outgoing clips only get hidden via opacity, not stopped - left playing,
  // one can keep advancing in the background and fire a stale "ended" event
  // that yanks the visual state away from whatever's happening by then, which
  // shows up as glitching under rapid presses. Pausing whichever clip isn't
  // the active one on every transition keeps only one ever running.
  const pauseExcept = (keepRef) => {
    [hoverVideoRef, leaveVideoRef, pressVideoRef, releaseVideoRef].forEach(
      (ref) => {
        if (ref !== keepRef && ref.current && !ref.current.paused) {
          ref.current.pause();
        }
      },
    );
  };

  // set before the hover effect below, so a clip it starts is already at speed
  useEffect(() => {
    [hoverVideoRef, leaveVideoRef, pressVideoRef, releaseVideoRef].forEach((ref) => {
      if (ref.current) ref.current.playbackRate = rate;
    });
  }, [rate, videoSrcs]);

  const playLeave = () => {
    const video = leaveVideoRef.current;
    if (!isRaised.current || !video) {
      pauseExcept(null);
      isRaised.current = false;
      setVisualState("idle");
      return;
    }
    isRaised.current = false;
    pauseExcept(leaveVideoRef);
    setVisualState("leaving");
    video.currentTime = 0;
    video.play().catch(() => {});
  };

  useEffect(() => {
    if (pressed) {
      isRaised.current = true;
      wasPressed.current = true;
      setVisualState("pressed");
      const video = pressVideoRef.current;
      if (video) {
        pauseExcept(pressVideoRef);
        video.currentTime = 0;
        video.play().catch(() => {});
      }
      return;
    }

    if (wasPressed.current) {
      // mouse was just released: play the release clip once, then settle
      // into hover/leave once it finishes (handled by the "ended" effect below)
      wasPressed.current = false;
      setVisualState("released");
      const video = releaseVideoRef.current;
      if (video) {
        pauseExcept(releaseVideoRef);
        video.currentTime = 0;
        video.play().catch(() => {});
      }
      return;
    }

    if (hovered) {
      isRaised.current = true;
      setVisualState("hover");
      const video = hoverVideoRef.current;
      if (video) {
        pauseExcept(hoverVideoRef);
        video.play().catch(() => {});
      }
      return;
    }

    playLeave();
  }, [hovered, pressed]);

  // the leave clip runs once and hands back to the idle image
  useEffect(() => {
    const video = leaveVideoRef.current;
    if (!video) return undefined;
    const onEnded = () => setVisualState("idle");
    video.addEventListener("ended", onEnded);
    return () => video.removeEventListener("ended", onEnded);
  }, [videoSrcs.leave]);

  useEffect(() => {
    const video = releaseVideoRef.current;
    if (!video) return undefined;
    const onEnded = () => {
      if (hovered) {
        setVisualState("hover");
        const hoverVideo = hoverVideoRef.current;
        if (hoverVideo) {
          pauseExcept(hoverVideoRef);
          hoverVideo.currentTime = hoverVideo.duration || 0;
        }
      } else {
        playLeave();
      }
    };
    video.addEventListener("ended", onEnded);
    return () => video.removeEventListener("ended", onEnded);
  }, [hovered]);

  return (
    <>
      {/* the idle art stays put underneath and the clips play over it - fading
          it out in step with them left both layers part-transparent mid-swap,
          which showed as a flash of the map through the path */}
      <img
        ref={imgRef}
        className="map-path"
        src={`${route.art}/idle.png`}
        style={{ transform: route.turn }}
        alt=""
      />
      {videoSrcs.hover && (
        <video
          ref={hoverVideoRef}
          className="map-path"
          src={videoSrcs.hover}
          preload="auto"
          muted
          playsInline
          style={{ transform: route.turn, opacity: visualState === "hover" ? 1 : 0 }}
        />
      )}
      {videoSrcs.leave && (
        <video
          ref={leaveVideoRef}
          className="map-path"
          src={videoSrcs.leave}
          preload="auto"
          muted
          playsInline
          style={{ transform: route.turn, opacity: visualState === "leaving" ? 1 : 0 }}
        />
      )}
      {videoSrcs.press && (
        <video
          ref={pressVideoRef}
          className="map-path"
          src={videoSrcs.press}
          preload="auto"
          muted
          playsInline
          style={{ transform: route.turn, opacity: visualState === "pressed" ? 1 : 0 }}
        />
      )}
      {videoSrcs.release && (
        <video
          ref={releaseVideoRef}
          className="map-path"
          src={videoSrcs.release}
          preload="auto"
          muted
          playsInline
          style={{ transform: route.turn, opacity: visualState === "released" ? 1 : 0 }}
        />
      )}
    </>
  );
}

export default RoutePath;
