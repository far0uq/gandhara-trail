import { useEffect, useState } from "react";
import { ROUTES } from "../data/routes";

// each clip ships twice: a VP9 WebM, and an MP4 beside it for Safari, which
// decodes WebM but throws its alpha away
const CLIPS = ["hover", "leave", "press", "release"];
const clipSrc = (route, clip, format) =>
  `${route.art}/${clip}${format === "mp4" ? "_safari.mp4" : ".webm"}`;

/** Whether a clip's transparent corner really comes out transparent here. */
const hasAlpha = (probe, src) =>
  new Promise((resolve) => {
    const done = (result) => {
      probe.removeEventListener("loadeddata", onLoad);
      probe.removeEventListener("error", onError);
      resolve(result);
    };
    const onLoad = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(probe, 0, 0, 16, 16);
        done(ctx.getImageData(1, 1, 1, 1).data[3] < 250);
      } catch {
        // a frame we can't read tells us nothing, so don't rule it out
        done(true);
      }
    };
    const onError = () => done(false);
    probe.addEventListener("loadeddata", onLoad);
    probe.addEventListener("error", onError);
    probe.src = src;
  });

/**
 * The routes' hover and press clips, as { [route label]: { hover, ... } }.
 * Rather than sniff the browser, it draws a frame of each format and keeps
 * the first that comes back transparent; if neither does, the still artwork
 * stands on its own. Clips are fetched into memory, as browsers don't
 * reliably preload a video nobody can see yet.
 */
export default function useRouteClips() {
  const [clips, setClips] = useState({});

  useEffect(() => {
    let cancelled = false;
    const urls = [];
    const probe = document.createElement("video");
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = "auto";

    const fetchClip = async (route, clip, format) => {
      try {
        const res = await fetch(clipSrc(route, clip, format));
        const blob = await res.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        setClips((all) => ({
          ...all,
          [route.label]: { ...all[route.label], [clip]: url },
        }));
      } catch {
        // that clip just doesn't play
      }
    };

    (async () => {
      for (const format of ["webm", "mp4"]) {
        const ok = await hasAlpha(probe, clipSrc(ROUTES[0], "hover", format));
        if (cancelled) return;
        if (!ok) continue;
        ROUTES.forEach((route) =>
          CLIPS.forEach((clip) => fetchClip(route, clip, format)),
        );
        break;
      }
      probe.removeAttribute("src");
    })();

    return () => {
      cancelled = true;
      probe.removeAttribute("src");
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  return clips;
}
