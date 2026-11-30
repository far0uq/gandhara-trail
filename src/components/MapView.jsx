import { useCallback, useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import GandharaLogo from "./GandharaLogo";
import RoutePins from "./RoutePins";
import RouteDistances from "./RouteDistances";
import CinematicMode from "./CinematicMode";
import OverlayPanel from "./OverlayPanel";
import SiteOverlay from "./SiteOverlay";
import PathOverlay from "./PathOverlay";
import useExitTransition from "../hooks/useExitTransition";
import { PIN_ASPECT, pinWidthRatio } from "./pinGeometry";
import SITES from "../data/sites.json";
import SEGMENTS from "../data/segments.json";
import LEGS from "../data/legs.json";
import STORIES from "../data/cinematic.json";
import "./MapView.css";
import "./Cinematic.css";

const ROUTES = [
  {
    label: "Route#01",
    ink: "#352600",
    color: "#FFCF21",
    offset: "translate(18%,15%) scale(0.60)",
    offsetTablet: "translate(12%, 20%) scale(0.70)",
    offsetMobile: "translate(6%, 45%) scale(1)",
    // pin is the site's dot on the idle artwork, as a fraction of its width
    // and height - detected from the dark markers drawn into the PNG
    sites: [
      {
        id: "taxila-museum",
        icon: "/paths/location_icons/Taxila_Museum_Icon.png",
        name: "Taxila Museum",
        pin: [0.1902, 0.4704],
      },
      {
        id: "dharmarajika",
        icon: "/paths/location_icons/Dharmarajika_Icon.png",
        name: "Dharmarajika Stupa & Monastery",
        pin: [0.4831, 0.5381],
      },
      {
        id: "julian",
        iconSide: "above",
        icon: "/paths/location_icons/Jaulian_Icon.png",
        name: "Julian",
        pin: [0.5387, 0.5534],
      },
      {
        id: "bhamala-stupa",
        icon: "/paths/location_icons/Bhamala_Icon.png",
        name: "Bhamala Stupa",
        pin: [0.6759, 0.4652],
      },
      {
        id: "gurudwara-sri-panja-sahib",
        icon: "/paths/location_icons/Gurudwara_Icon.png",
        name: "Gurudwara Sri Panja Sahib",
        pin: [0.809, 0.4427],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 236, 181, 0.10) 76.44%, rgba(255, 236, 181, 0.20) 87.02%, rgba(255, 214, 115, 0.30) 100%)",
    idle: "/paths/route-01/idle.png",
    dashless: "/paths/route-01/dashless.png",
    hover: "/paths/route-01/hover.webm",
    leave: "/paths/route-01/leave.webm",
    press: "/paths/route-01/press.webm",
    release: "/paths/route-01/release.webm",
  },
  {
    label: "Route#02",
    ink: "#350C00",
    color: "#FF7D37",
    offset: "translate(-20%, 0%) scale(0.60)",
    offsetTablet: "translate(-14%, 6%) scale(0.70)",
    offsetMobile: "translate(-8%, 30%) scale(1)",
    sites: [
      {
        id: "hund-museum",
        icon: "/paths/location_icons/Hund_Museum_Icon.png",
        name: "Hund Museum",
        pin: [0.1911, 0.4854],
      },
      {
        id: "aziz-dheri",
        icon: "/paths/location_icons/Aziz_Dheri_Icon.png",
        name: "Aziz Dheri",
        pin: [0.2823, 0.5277],
      },
      {
        id: "peshawar-museum",
        iconSide: "above",
        icon: "/paths/location_icons/Peshawar_Museum_Icon.png",
        name: "Peshawar Museum",
        pin: [0.5242, 0.5534],
      },
      {
        id: "gor-ghatri",
        iconSide: "above",
        icon: "/paths/location_icons/Sethi_House_Icon.png",
        name: "Gor Ghatri, Heritage Trail, Sethi House",
        pin: [0.6016, 0.483],
      },
      {
        id: "khyber-pass",
        icon: "/paths/location_icons/KhyberPass_Icon.png",
        name: "Khyber Pass, Jamrud Fort",
        pin: [0.6948, 0.4351],
      },
      {
        id: "shapola-stupa",
        icon: "/paths/location_icons/Shapola_Stupa_Icon.png",
        name: "Shapola Stupa",
        pin: [0.8081, 0.5425],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 210, 181, 0.10) 76.44%, rgba(255, 210, 181, 0.20) 87.02%, rgba(255, 170, 115, 0.30) 100%)",
    idle: "/paths/route-02/idle.png",
    dashless: "/paths/route-02/dashless.png",
    hover: "/paths/route-02/hover.webm",
    leave: "/paths/route-02/leave.webm",
    press: "/paths/route-02/press.webm",
    release: "/paths/route-02/release.webm",
  },
  {
    label: "Route#03",
    ink: "#350000",
    color: "#FF3E37",
    offset: "translate(18%, -20%) scale(0.60)",
    offsetTablet: "translate(12%,-13%) scale(0.70)",
    offsetMobile: "translate(6%, 12%) scale(1)",
    // this route's artwork is two and a half times taller than the other two,
    // so fitting it into the same clear band leaves it noticeably smaller.
    // It is allowed to spill into the top and bottom insets, which are empty
    // in the middle of the frame where this route sits, to match their size.
    zoomBoost: 1.32,
    sites: [
      {
        id: "takht-i-bahi",
        icon: "/paths/location_icons/Takht_I_Bahi_Icon.png",
        name: "Takht I bahi",
        pin: [0.2037, 0.5372],
      },
      {
        id: "ashoka-rock-edicts",
        iconSide: "above",
        icon: "/paths/location_icons/Ashoka_Rock_Edicts_Icon.png",
        name: "Askoa rock edicts",
        pin: [0.3535, 0.6118],
      },
      {
        id: "jamal-ghari",
        iconSide: "right",
        icon: "/paths/location_icons/Jamal_Ghari__Icon.png",
        name: "Jamal Ghari",
        pin: [0.3977, 0.38],
      },
      {
        id: "baziri-barikot",
        iconSide: "right",
        icon: "/paths/location_icons/Bazira_Barkikot_Icon.png",
        name: "Barikot Swat",
        pin: [0.4221, 0.3086],
      },
      {
        id: "ghaznavi-mosque",
        icon: "/paths/location_icons/Sultan_Mahmud_Ghaznavi_Icon.png",
        name: "Swat Udegram mosque",
        pin: [0.5409, 0.6894],
      },
      {
        id: "saidu-stupa",
        iconSide: "above",
        icon: "/paths/location_icons/Saidu_Stupa_Icon.png",
        name: "Saidu Stupa",
        pin: [0.7014, 0.6698],
      },
      {
        id: "swat-museum",
        iconSide: "left",
        icon: "/paths/location_icons/Swat_Museum_Icon.png",
        name: "Swat Museum",
        pin: [0.7878, 0.5926],
      },
      {
        id: "amluk-dara-stupa",
        iconSide: "left",
        icon: "/paths/location_icons/Amlukdara_Stupa_Icon.png",
        name: "Amluk dara Stupa Swat",
        pin: [0.7895, 0.4526],
      },
    ],
    glow:
      "radial-gradient(50% 50% at 50% 50%, rgba(57, 23, 1, 0.00) 0%, rgba(255, 190, 181, 0.10) 76.44%, rgba(255, 190, 181, 0.20) 87.02%, rgba(255, 128, 115, 0.30) 100%)",
    idle: "/paths/route-03/idle.png",
    dashless: "/paths/route-03/dashless.png",
    hover: "/paths/route-03/hover.webm",
    leave: "/paths/route-03/leave.webm",
    press: "/paths/route-03/press.webm",
    release: "/paths/route-03/release.webm",
  },
];

function RoutePath({ route, hovered, pressed, imgRef, videoSrcs }) {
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
      <img ref={imgRef} className="map-path" src={route.idle} alt="" />
      {videoSrcs.hover && (
        <video
          ref={hoverVideoRef}
          className="map-path"
          src={videoSrcs.hover}
          preload="auto"
          muted
          playsInline
          style={{ opacity: visualState === "hover" ? 1 : 0 }}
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
          style={{ opacity: visualState === "leaving" ? 1 : 0 }}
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
          style={{ opacity: visualState === "pressed" ? 1 : 0 }}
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
          style={{ opacity: visualState === "released" ? 1 : 0 }}
        />
      )}
    </>
  );
}
function ArrowIcon({ ref }) {
  return (
    <svg
      ref={ref}
      className="map-cta-arrow"
      xmlns="http://www.w3.org/2000/svg"
      width="17"
      height="18"
      viewBox="0 0 17 18"
      fill="none"
    >
      <path
        d="M16.7186 0.983609C16.7096 0.431399 16.2546 -0.00891798 15.7024 0.000134397L6.70357 0.147656C6.15136 0.156709 5.71104 0.611703 5.72009 1.16391C5.72915 1.71612 6.18414 2.15644 6.73635 2.14739L14.7353 2.01626L14.8664 10.0152C14.8755 10.5674 15.3305 11.0077 15.8827 10.9987C16.4349 10.9896 16.8752 10.5346 16.8661 9.9824L16.7186 0.983609ZM0.71875 16.5L1.43735 17.1954L16.4374 1.69542L15.7187 1L15.0001 0.304579L0.000147879 15.8046L0.71875 16.5Z"
        fill="#FCFAE9"
      />
    </svg>
  );
}

const CTA_LABEL = "Book your tickets";
const CTA_HREF = "https://kparchaeology.gkp.pk/";

// three tiers so each route's map position/scale can be tuned per device
// class: desktop (default), tablet (768-1024px, matches the app's existing
// mobile CSS breakpoint), and phone (<768px)
function getBreakpoint() {
  if (typeof window === "undefined") return "desktop";
  if (window.matchMedia("(max-width: 767px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 1024px)").matches) return "tablet";
  return "desktop";
}

function useBreakpoint() {
  const [breakpoint, setBreakpoint] = useState(getBreakpoint);

  useEffect(() => {
    const mqlPhone = window.matchMedia("(max-width: 767px)");
    const mqlTablet = window.matchMedia("(max-width: 1024px)");
    const onChange = () => setBreakpoint(getBreakpoint());
    mqlPhone.addEventListener("change", onChange);
    mqlTablet.addEventListener("change", onChange);
    return () => {
      mqlPhone.removeEventListener("change", onChange);
      mqlTablet.removeEventListener("change", onChange);
    };
  }, []);

  return breakpoint;
}

function routeOffset(route, breakpoint) {
  if (breakpoint === "mobile") return route.offsetMobile;
  if (breakpoint === "tablet") return route.offsetTablet;
  return route.offset;
}

// written out rather than "none" so the browser can interpolate the zoom
// smoothly in both directions
const IDENTITY_TRANSFORM = "translate(0px, 0px) scale(1)";

// each clip ships twice: a VP9 WebM, and an MP4 beside it for Safari, which
// decodes WebM but throws its alpha away. Same stem, so one rule finds both.
const CLIP_KEYS = ["hover", "leave", "press", "release"];
const clipSrc = (route, key, format) =>
  format === "mp4" ? route[key].replace(/\.webm$/, "_safari.mp4") : route[key];

// how much of the frame the focus view keeps clear for the header, legend,
// site list and CTA, as a fraction of the container
const FOCUS_INSET = {
  desktop: { x: 0.18, top: 0.2, bottom: 0.3 },
  tablet: { x: 0.13, top: 0.16, bottom: 0.32 },
  mobile: { x: 0.08, top: 0.14, bottom: 0.44 },
};

// breathing room between the open overlay's left edge and the route, on top
// of whatever the overlay itself measures out at
const OVERLAY_GAP_PX = 28;

// a little breathing room above the pins' heads when fitting a route
const ICON_GAP_PX = 2;

// must match the route-focus-out animation in MapView.css
const FOCUS_UI_EXIT_MS = 350;

// must match the .map-paths transform transition in MapView.css
const ZOOM_MS = 850;

// must match the overlay-slide-out animation in Overlay.css
const OVERLAY_EXIT_MS = 320;

// must match the map-distance-out animation in MapView.css
const DISTANCE_EXIT_MS = 260;

// must match the glow / border transitions in Cinematic.css
const CINEMATIC_EXIT_MS = 1300;

// how much closer than the whole-route view the tour's camera goes when it
// settles on a site, and the most it will ever magnify the artwork
const CINEMATIC_SITE_ZOOM = 1.7;
const CINEMATIC_MAX_SCALE = 4.5;

// where on screen (as fractions of the frame) the site being told about is
// held - centred, and low enough to leave the upper part to the narration
const CINEMATIC_FOCAL = {
  desktop: [0.5, 0.7],
  tablet: [0.5, 0.72],
  mobile: [0.5, 0.68],
};

// X stays inert until the chrome has finished getting out of the way, and
// again until it has finished coming back
// kept just under the visible transitions, so X is live again as soon as the
// chrome looks settled rather than a beat later
const CINEMATIC_ENTER_LOCK_MS = 550;
const CINEMATIC_EXIT_LOCK_MS = 800;

function MapView({ intro = "done" }) {
  const ctaRef = useRef(null);
  const arrowRef = useRef(null);
  const hoverTl = useRef(null);
  const breakpoint = useBreakpoint();

  const [activeRoute, setActiveRoute] = useState(null);
  const [pressedRoute, setPressedRoute] = useState(null);
  const [focusedRoute, setFocusedRoute] = useState(null);
  const [showDistances, setShowDistances] = useState(false);
  const [focusTransform, setFocusTransform] = useState(IDENTITY_TRANSFORM);
  const pathsRef = useRef(null);

  // the focus panels outlive focusedRoute by one animation so they can play
  // their entrance in reverse on the way out instead of vanishing
  const [uiRoute, setUiRoute] = useState(null);
  const [uiExiting, setUiExiting] = useState(false);
  const uiExitTimer = useRef(null);

  // which marker is being pointed at, shared by the pin and distance layers
  // so focusing a leg can keep its two endpoint pins lit and vice versa
  const [focusItem, setFocusItem] = useState(null);

  // mouseleave never fires if the layer is torn out from under the cursor, so
  // drop the focus whenever the route or the toggle changes
  useEffect(() => setFocusItem(null), [uiRoute, showDistances]);

  // the route currently playing its story, or null
  const [cinematic, setCinematic] = useState(null);

  // the panel unmounts a beat later than the class comes off, so the glow and
  // the border have something to transition back from
  const [shownCinematic, cinematicExiting] = useExitTransition(
    cinematic,
    CINEMATIC_EXIT_MS,
  );

  // bumped on every start so the tour remounts and replays from the top
  const [cinematicRun, setCinematicRun] = useState(0);
  const cinematicLock = useRef(null);
  const isCinematicLocked = () => cinematicLock.current != null;

  const lockCinematic = (ms) => {
    clearTimeout(cinematicLock.current);
    cinematicLock.current = setTimeout(() => {
      cinematicLock.current = null;
    }, ms);
  };

  useEffect(() => () => clearTimeout(cinematicLock.current), []);

  // the tour's camera: null holds the whole route, otherwise a transform that
  // brings one site up close
  const [cinematicCamera, setCinematicCamera] = useState(null);

  const exitCinematic = useCallback(() => {
    setCinematic(null);
    setCinematicCamera(null);
    setFocusItem(null);
  }, []);

  /**
   * A transform that centres one site's dot at the tour's focal point, a
   * step closer than the whole-route view. The dot is measured off its pin
   * on screen and the current scale divided back out (as in measureRoute),
   * so this is right even while the camera is still gliding from the last
   * site.
   */
  const siteCameraTransform = (siteIndex) => {
    const container = pathsRef.current;
    const pin = container?.querySelector(
      `.map-pin[data-site-index="${siteIndex}"]`,
    );
    if (!container || !pin) return null;

    const matrix = new DOMMatrix(getComputedStyle(container).transform);
    const s = matrix.a || 1;
    const box = container.getBoundingClientRect();
    const tip = pin.getBoundingClientRect();
    // the stem's tip, which sits on the dot
    const px = (tip.left + tip.width / 2 - box.left) / s;
    const py = (tip.bottom - box.top) / s;
    const W = box.width / s;
    const H = box.height / s;

    const routeScale =
      parseFloat(/scale\(([^)]+)\)/.exec(focusTransform)?.[1]) || 1;
    const scale = Math.min(
      routeScale * CINEMATIC_SITE_ZOOM,
      CINEMATIC_MAX_SCALE,
    );
    const [fx, fy] = CINEMATIC_FOCAL[breakpoint] ?? CINEMATIC_FOCAL.desktop;
    const tx = W * fx - scale * px;
    const ty = H * fy - scale * py;
    return `translate(${tx}px, ${ty}px) scale(${scale})`;
  };

  // each beat focuses the pin it is describing, reusing the hover mechanism,
  // and moves the camera onto it (or back out to the whole route)
  const handleCinematicBeat = (siteIndex) => {
    setFocusItem(siteIndex == null ? null : { type: "site", index: siteIndex });
    setCinematicCamera(siteIndex == null ? null : siteCameraTransform(siteIndex));
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() !== "x") return;
      if (isCinematicLocked()) return;

      if (cinematic) {
        exitCinematic();
        lockCinematic(CINEMATIC_EXIT_LOCK_MS);
      } else if (focusedRoute && STORIES[focusedRoute]) {
        setShowDistances(false);
        setOverlay(null);
        setCinematicRun((run) => run + 1);
        setCinematic(focusedRoute);
        lockCinematic(CINEMATIC_ENTER_LOCK_MS);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cinematic, focusedRoute, exitCinematic]);

  useEffect(() => {
    if (!cinematic) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") exitCinematic();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cinematic, exitCinematic]);

  // keeps the distance layer mounted long enough to fade back out when the
  // toggle is switched off, rather than blinking away
  const [shownDistances, distancesExiting] = useExitTransition(
    showDistances ? focusedRoute : null,
    DISTANCE_EXIT_MS,
  );

  // route queued up behind a zoom-out when switching between routes
  const [pendingRoute, setPendingRoute] = useState(null);
  const pendingFocusTimer = useRef(null);

  // { type: "site" | "path", data } - the trigger points on the map don't
  // exist yet, so for now L and P step through the sample data
  const [overlay, setOverlay] = useState(null);
  const [shownOverlay, overlayExiting] = useExitTransition(
    overlay,
    OVERLAY_EXIT_MS,
  );
  const overlayRef = useRef(null);

  // the preview shape is derived from where the two pins sit, so each leg's
  // thumbnail leans the way the real one does
  const buildSegmentPreview = (from, to, colour) => {
    const W = 620;
    const H = 360;
    const pad = 66;
    const dx = to.pin[0] - from.pin[0];
    const dy = to.pin[1] - from.pin[1];
    const lean = Math.max(-1, Math.min(1, dy / (Math.abs(dx) || 1)));
    const x1 = pad;
    const x2 = W - pad;
    const y1 = H / 2 - lean * 85;
    const y2 = H / 2 + lean * 85;
    return {
      color: colour,
      d: `M${x1} ${y1}C${x1 + (x2 - x1) * 0.35} ${y1} ${x1 + (x2 - x1) * 0.65} ${y2} ${x2} ${y2}`,
      from: [x1, y1],
      to: [x2, y2],
    };
  };

  const handleSegmentSelect = (route, index) => {
    const from = route.sites[index];
    const to = route.sites[index + 1];
    const id = `${from.id}--${to.id}`;
    const record = SEGMENTS[id];
    if (!record) return;

    setOverlay((current) =>
      current?.type === "path" && current.data.id === id
        ? null
        : {
            type: "path",
            data: {
              ...record,
              id,
              from: { number: index + 1, name: from.name },
              to: { number: index + 2, name: to.name },
              preview: buildSegmentPreview(from, to, route.color),
            },
          },
    );
  };

  // clicking the pin whose overlay is already open closes it again
  const handlePinSelect = (site, number) => {
    setOverlay((current) =>
      current?.type === "site" && current.data.id === site.id
        ? null
        : {
            type: "site",
            data: { ...SITES[site.id], id: site.id, name: site.name, number },
          },
    );
  };

  useEffect(() => {
    if (!overlay) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOverlay(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overlay]);

  useEffect(
    () => () => {
      if (uiExitTimer.current) clearTimeout(uiExitTimer.current);
      if (pendingFocusTimer.current) clearTimeout(pendingFocusTimer.current);
    },
    [],
  );

  const handleRouteEnter = (label) => setActiveRoute(label);
  const handleRouteLeave = (label) =>
    setActiveRoute((current) => (current === label ? null : current));
  const handleRoutePress = (label) => setPressedRoute(label);

  // release fires globally so a route never gets stuck "pressed" if the
  // mouse is released after moving off it
  useEffect(() => {
    const onUp = () => setPressedRoute(null);
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, []);

  // browsers don't reliably honor preload="auto" for off-screen/invisible
  // <video> elements, so the hover/press/release clips can still be
  // mid-decode the first time they're revealed. Fetching them into memory
  // ourselves and handing the video elements a blob: URL sidesteps that
  // network/decode negotiation entirely.
  const [videoBlobUrls, setVideoBlobUrls] = useState({});

  // Safari decodes VP8/VP9 WebM but ignores its alpha channel, painting every
  // transparent pixel black, so it needs the MP4s instead - and those only
  // carry alpha if they were written as HEVC. Rather than sniff the browser or
  // trust the container, draw a frame of each format to a canvas and look at a
  // corner that is transparent in the source. First one that comes back
  // transparent wins; if neither does we stay on the idle artwork, which is
  // still the right picture, just not animated.
  const [clipFormat, setClipFormat] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    const probe = document.createElement("video");
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = "auto";

    const hasAlpha = (src) =>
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
            ctx.clearRect(0, 0, 16, 16);
            ctx.drawImage(probe, 0, 0, 16, 16);
            done(ctx.getImageData(1, 1, 1, 1).data[3] < 250);
          } catch {
            // a frame we can't read tells us nothing, so don't rule it out
            done(true);
          }
        };
        const onError = () => done(false);
        probe.addEventListener("loadeddata", onLoad, { once: true });
        probe.addEventListener("error", onError, { once: true });
        probe.src = src;
      });

    (async () => {
      const first = ROUTES[0];
      for (const format of ["webm", "mp4"]) {
        const ok = await hasAlpha(clipSrc(first, "hover", format));
        if (cancelled) return;
        if (ok) {
          probe.removeAttribute("src");
          setClipFormat(format);
          return;
        }
      }
      probe.removeAttribute("src");
      setClipFormat(null);
    })();

    return () => {
      cancelled = true;
      probe.removeAttribute("src");
    };
  }, []);

  // only the format that survived the probe is worth pulling down, so a
  // browser never fetches both sets
  useEffect(() => {
    if (!clipFormat) return undefined;
    let cancelled = false;
    const urls = [];
    ROUTES.forEach((route) => {
      CLIP_KEYS.forEach((key) => {
        const path = clipSrc(route, key, clipFormat);
        fetch(path)
          .then((res) => res.blob())
          .then((blob) => {
            if (cancelled) return;
            const url = URL.createObjectURL(blob);
            urls.push(url);
            setVideoBlobUrls((prev) => ({ ...prev, [path]: url }));
          })
          .catch(() => {});
      });
    });
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [clipFormat]);

  // the routes' bounding boxes now overlap on screen, so hovering/clicking
  // the drawn artwork itself has to hit-test against the actual opaque
  // pixels of each route's idle image, not a rectangle
  const imgRefs = useRef({});
  const alphaMaps = useRef({});

  useEffect(() => {
    let cancelled = false;
    ROUTES.forEach((route) => {
      const img = new Image();
      img.src = route.idle;
      img.onload = () => {
        if (cancelled) return;
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

        // the drawn stroke only occupies part of the frame, so track its
        // bounds too - that's what the route focus view zooms to
        let minX = canvas.width;
        let minY = canvas.height;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] <= 10) continue;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }

        alphaMaps.current[route.label] = {
          width: canvas.width,
          height: canvas.height,
          data,
          bbox: { minX, minY, maxX, maxY },
        };
      };
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isPointOnRoute = (label, clientX, clientY) => {
    const img = imgRefs.current[label];
    const alpha = alphaMaps.current[label];
    if (!img || !alpha) return false;

    const rect = img.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    )
      return false;

    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;
    const px = Math.min(
      alpha.width - 1,
      Math.max(0, Math.floor(u * alpha.width)),
    );
    const py = Math.min(
      alpha.height - 1,
      Math.max(0, Math.floor(v * alpha.height)),
    );
    return alpha.data[(py * alpha.width + px) * 4 + 3] > 10;
  };

  const hitTestRoute = (clientX, clientY) => {
    for (let i = ROUTES.length - 1; i >= 0; i--) {
      if (isPointOnRoute(ROUTES[i].label, clientX, clientY))
        return ROUTES[i].label;
    }
    return null;
  };

  const handleMapMouseMove = (e) => {
    if (focusedRoute) return;
    const label = hitTestRoute(e.clientX, e.clientY);
    setActiveRoute((current) => (current === label ? current : label));
  };

  const handleMapMouseLeave = () => setActiveRoute(null);

  const handleMapMouseDown = (e) => {
    if (focusedRoute) return;
    const label = hitTestRoute(e.clientX, e.clientY);
    if (label) handleRoutePress(label);
  };

  // Where the route's artwork actually sits, measured against the un-zoomed
  // layout. This is the only part that has to touch the DOM, and it does not
  // depend on the overlay, so it is cached and only redone when the frame
  // itself changes - never while a zoom transition is in flight.
  const focusMetrics = useRef({});

  const measureRoute = (label) => {
    const container = pathsRef.current;
    const img = imgRefs.current[label];
    const alpha = alphaMaps.current[label];
    if (!container || !img || !alpha) return null;

    // Read-only measurement. Resetting the transform to measure un-zoomed
    // would mean writing to the DOM, and any write lands mid-transition and
    // commits it instantly - which either skips the zoom or makes it restart
    // from nothing. Instead, divide the current scale back out: with
    // transform-origin at 0 0 and no rotation, every length is just scaled,
    // and positions are scaled relative to the container's own rect. That is
    // correct at any point during an animation.
    const matrix = new DOMMatrix(getComputedStyle(container).transform);
    const sx = matrix.a || 1;
    const sy = matrix.d || 1;

    const containerRect = container.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();

    const imgLeft = (imgRect.left - containerRect.left) / sx;
    const imgTop = (imgRect.top - containerRect.top) / sy;
    const imgWidth = imgRect.width / sx;
    const imgHeight = imgRect.height / sy;

    const { bbox, width: aw, height: ah } = alpha;
    const metrics = {
      W: containerRect.width / sx,
      H: containerRect.height / sy,
      contentX: imgLeft + (bbox.minX / aw) * imgWidth,
      contentY: imgTop + (bbox.minY / ah) * imgHeight,
      contentW: ((bbox.maxX - bbox.minX) / aw) * imgWidth,
      contentH: ((bbox.maxY - bbox.minY) / ah) * imgHeight,
      imgWidth,
    };
    focusMetrics.current[label] = metrics;
    return metrics;
  };

  // scales/pans the whole path layer so the clicked route's drawn artwork
  // fills the clear area of the frame. Pure arithmetic over the cached
  // measurement, so opening or closing an overlay never disturbs the DOM and
  // the running transition just retargets smoothly.
  const computeFocusTransform = (label, { remeasure = false } = {}) => {
    const m = remeasure
      ? measureRoute(label)
      : (focusMetrics.current[label] ?? measureRoute(label));
    if (!m || !m.contentW || !m.contentH) return IDENTITY_TRANSFORM;

    const { W, H, contentX, contentY, contentW, contentH, imgWidth } = m;

    // the pins rise above the dots, so fit the path plus that headroom. The
    // location icons rise further still, but only one is ever up at a time
    // and only while hovered, so they are left to use the inset above rather
    // than pushing every route smaller to reserve room they rarely need.
    const pinHeight =
      pinWidthRatio(breakpoint) * imgWidth * PIN_ASPECT + ICON_GAP_PX;
    const fitY = contentY - pinHeight;
    const fitH = contentH + pinHeight;

    const inset = FOCUS_INSET[breakpoint] ?? FOCUS_INSET.desktop;
    const availLeft = W * inset.x;
    let availRight = W * inset.x;

    // a site or path overlay covers the right side of the frame - reserve
    // its width instead of the usual symmetric margin, so the route shifts
    // left and shrinks just enough to stay clear of it. On mobile the overlay
    // already spans edge to edge, so there is nowhere to shift to.
    if (overlay && overlayRef.current && breakpoint !== "mobile") {
      const panel = overlayRef.current;
      // width and the `right` offset are unaffected by the panel's own
      // slide-in transform, so this is correct at any point in that slide -
      // reading its left edge instead would catch it still off-screen.
      const style = getComputedStyle(panel);
      const panelRight = parseFloat(style.right) || 0;
      const panelWidth = parseFloat(style.width) || 0;
      const reserve = panelRight + panelWidth + OVERLAY_GAP_PX;
      availRight = Math.max(availRight, Math.min(reserve, W * 0.7));
    }

    const availTop = H * inset.top;
    const availW = W - availLeft - availRight;
    const availH = H - availTop - H * inset.bottom;

    const zoomBoost = ROUTES.find((r) => r.label === label)?.zoomBoost ?? 1;
    const scale =
      Math.max(1, Math.min(availW / contentW, availH / fitH, 3)) * zoomBoost;
    const tx = availLeft + availW / 2 - scale * (contentX + contentW / 2);
    const ty = availTop + availH / 2 - scale * (fitY + fitH / 2);

    return `translate(${tx}px, ${ty}px) scale(${scale})`;
  };

  const clearPendingFocus = () => {
    if (pendingFocusTimer.current) {
      clearTimeout(pendingFocusTimer.current);
      pendingFocusTimer.current = null;
    }
    setPendingRoute(null);
  };

  const focusNow = (label) => {
    if (uiExitTimer.current) {
      clearTimeout(uiExitTimer.current);
      uiExitTimer.current = null;
    }
    setActiveRoute(null);
    setPressedRoute(null);
    setShowDistances(false);
    setFocusedRoute(label);
    setUiRoute(label);
    setUiExiting(false);
    setFocusTransform(computeFocusTransform(label, { remeasure: true }));
  };

  const enterFocus = (label) => {
    // already zoomed into this one - don't replay the zoom
    if (label === focusedRoute) return;
    clearPendingFocus();

    // coming straight from another route: unwind to the whole map first, so
    // the switch reads as zoom out then zoom in rather than one slide across
    if (focusedRoute) {
      exitFocus();
      setPendingRoute(label);
      pendingFocusTimer.current = setTimeout(() => {
        pendingFocusTimer.current = null;
        setPendingRoute(null);
        focusNow(label);
      }, ZOOM_MS);
      return;
    }

    focusNow(label);
  };

  const exitFocus = () => {
    clearPendingFocus();
    if (!focusedRoute) return;
    // the zoom starts unwinding straight away, the panels animate out alongside
    setFocusedRoute(null);
    setFocusTransform(IDENTITY_TRANSFORM);
    setUiExiting(true);
    if (uiExitTimer.current) clearTimeout(uiExitTimer.current);
    uiExitTimer.current = setTimeout(() => {
      setUiRoute(null);
      setUiExiting(false);
      uiExitTimer.current = null;
    }, FOCUS_UI_EXIT_MS);
  };

  const handleMapClick = (e) => {
    // an open overlay takes the click - dismiss it and stay zoomed in
    if (overlay) {
      setOverlay(null);
      return;
    }
    // while zoomed in, only the focused path counts as "on the route" - the
    // others are still in the DOM but invisible. Clicking off it zooms back out.
    if (focusedRoute) {
      if (!isPointOnRoute(focusedRoute, e.clientX, e.clientY)) exitFocus();
      return;
    }
    const label = hitTestRoute(e.clientX, e.clientY);
    if (label) {
      enterFocus(label);
      return;
    }
    // clicking away mid-switch cancels the queued route
    if (pendingRoute) clearPendingFocus();
  };

  const focusedRouteData = ROUTES.find((r) => r.label === uiRoute);
  const cinematicRoute = ROUTES.find((r) => r.label === shownCinematic);

  // an open overlay holds its own marker in focus, so the rest of the route
  // stays pushed back while you read it. Hovering anything else takes over for
  // as long as the pointer is there.
  let restingFocus = null;
  if (focusedRouteData && shownOverlay?.type === "site") {
    const index = focusedRouteData.sites.findIndex(
      (site) => site.id === shownOverlay.data.id,
    );
    if (index >= 0) restingFocus = { type: "site", index };
  } else if (focusedRouteData && shownOverlay?.type === "path") {
    const [fromId] = shownOverlay.data.id.split("--");
    const index = focusedRouteData.sites.findIndex(
      (site) => site.id === fromId,
    );
    if (index >= 0) restingFocus = { type: "segment", index };
  }
  // both at once: the open overlay's marker and whatever the pointer is on
  const focusItems = [restingFocus, focusItem].filter(Boolean);

  // same shape, but built from the overlay's raw intent rather than its
  // exit-delayed render. The badge deliberately stays lit for the overlay's
  // whole slide-out above, but the location icon should start fading the
  // instant the overlay starts closing, not ~320ms into it.
  let restingFocusNow = null;
  if (focusedRouteData && overlay?.type === "site") {
    const index = focusedRouteData.sites.findIndex(
      (site) => site.id === overlay.data.id,
    );
    if (index >= 0) restingFocusNow = { type: "site", index };
  } else if (focusedRouteData && overlay?.type === "path") {
    const [fromId] = overlay.data.id.split("--");
    const index = focusedRouteData.sites.findIndex(
      (site) => site.id === fromId,
    );
    if (index >= 0) restingFocusNow = { type: "segment", index };
  }
  const iconFocusItems = [restingFocusNow, focusItem].filter(Boolean);

  useEffect(() => {
    if (!focusedRoute && !pendingRoute) return undefined;
    const onKeyDown = (e) => {
      // an open overlay takes Escape first
      if (e.key === "Escape" && !overlay) exitFocus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusedRoute, pendingRoute, overlay]);

  // the zoom is measured in pixels, so the measurement has to be redone
  // whenever the frame or the routes' own per-breakpoint offsets change
  useEffect(() => {
    if (!focusedRoute) return undefined;
    const onResize = () =>
      setFocusTransform(computeFocusTransform(focusedRoute, { remeasure: true }));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [focusedRoute, breakpoint]);

  // opening or closing an overlay only changes how much room is left, not
  // where the artwork is, so this re-runs the arithmetic against the cached
  // measurement and lets the in-flight transition retarget. `overlay` alone
  // makes closing revert immediately, in step with the overlay's own slide
  // out - but on opening, the overlay panel (and its ref) hasn't mounted yet
  // in the same render `overlay` flips true, so `shownOverlay` is here too,
  // to catch the correction one render later once the ref is actually there.
  useEffect(() => {
    if (!focusedRoute) return;
    setFocusTransform(computeFocusTransform(focusedRoute));
  }, [focusedRoute, overlay, shownOverlay]);

  const { contextSafe } = useGSAP({ scope: ctaRef });

  const handleEnter = contextSafe(() => {
    hoverTl.current?.kill();
    const letters = ctaRef.current.querySelectorAll(".map-cta-letter");

    hoverTl.current = gsap
      .timeline()
      // text bolds left to right
      .to(letters, {
        fontWeight: 700,
        duration: 0.12,
        stagger: 0.025,
        ease: "none",
      })
      // arrow goes bold
      .to(arrowRef.current, {
        scale: 1.25,
        duration: 0.15,
        ease: "power2.out",
      });
  });

  const handleLeave = contextSafe(() => {
    hoverTl.current?.kill();
    const letters = ctaRef.current.querySelectorAll(".map-cta-letter");

    hoverTl.current = gsap
      .timeline()
      .to(
        letters,
        { fontWeight: 500, duration: 0.15, stagger: 0.015, ease: "none" },
        0,
      )
      .to(arrowRef.current, { rotate: 0, scale: 1, duration: 0.2 }, 0);
  });

  return (
    <div
      className={`map-view${uiRoute ? " is-route-focused" : ""}${
        uiExiting ? " is-focus-exiting" : ""
      }${cinematic ? " is-cinematic" : ""}${
        cinematicExiting ? " is-cinematic-exiting" : ""
      }${intro !== "done" ? ` is-intro-${intro}` : ""}`}
      style={{
        // the focused route tints every piece of chrome; back on the full map
        // the token falls back to its default and eases home
        ...(focusedRouteData ? { "--ink": focusedRouteData.ink } : {}),
        ...(cinematicRoute
          ? {
              "--cinematic-glow": cinematicRoute.glow,
              "--route-accent": cinematicRoute.color,
            }
          : {}),
      }}
    >
      <div
        ref={pathsRef}
        className={`map-paths${activeRoute ? " is-hovering" : ""}`}
        style={{
          // the story crawls through the upper half, so the route drops down
          // out of its way while the tour is running
          transform: cinematic
            ? (cinematicCamera ?? `translateY(17%) ${focusTransform}`)
            : focusTransform,
        }}
        onMouseMove={handleMapMouseMove}
        onMouseLeave={handleMapMouseLeave}
        onMouseDown={handleMapMouseDown}
        onClick={handleMapClick}
      >
        {ROUTES.map((route, routeIndex) => (
          <div
            key={route.label}
            className="map-path-group"
            style={{
              // staggers the intro's draw-in, one route after another
              "--intro-order": routeIndex,
              transform: routeOffset(route, breakpoint),
              opacity:
                focusedRoute && focusedRoute !== route.label ? 0 : 1,
            }}
          >
            <RoutePath
              route={route}
              hovered={!focusedRoute && activeRoute === route.label}
              pressed={!focusedRoute && pressedRoute === route.label}
              imgRef={(el) => {
                imgRefs.current[route.label] = el;
              }}
              videoSrcs={
                clipFormat
                  ? Object.fromEntries(
                      CLIP_KEYS.map((key) => [
                        key,
                        videoBlobUrls[clipSrc(route, key, clipFormat)],
                      ]),
                    )
                  : {}
              }
            />
            {/* covers the dashed centre line while the legs are drawn over
                it, so the two sets of markings don't fight each other */}
            {shownDistances === route.label && (
              <img
                className={`map-path map-path-dashless${
                  distancesExiting || uiExiting ? " is-exiting" : ""
                }`}
                src={route.dashless}
                alt=""
              />
            )}
            {shownDistances === route.label && (
              <RouteDistances
                pinWidthRatio={pinWidthRatio(breakpoint)}
                route={route}
                segments={SEGMENTS}
                legs={LEGS}
                isExiting={distancesExiting || uiExiting}
                focusItems={focusItems}
                hoverItem={focusItem}
                onFocus={setFocusItem}
                onSelect={(index) => handleSegmentSelect(route, index)}
              />
            )}
            {uiRoute === route.label && (
              <RoutePins
                route={route}
                isExiting={uiExiting}
                focusItems={focusItems}
                iconFocusItems={iconFocusItems}
                onFocus={setFocusItem}
                onSelect={handlePinSelect}
              />
            )}
          </div>
        ))}
      </div>

      <header className="map-header">
        <GandharaLogo />
        <h1 className="map-title">The Gandhara Trail</h1>
      </header>

      <div className="map-legend">
        {ROUTES.map((route) => (
          <div
            className={`route-row${
              focusedRoute === route.label ? " is-focused" : ""
            }${focusedRoute && focusedRoute !== route.label ? " is-dimmed" : ""}`}
            key={route.label}
            style={{ borderColor: route.color }}
            onMouseEnter={() => !focusedRoute && handleRouteEnter(route.label)}
            onMouseLeave={() => !focusedRoute && handleRouteLeave(route.label)}
            onMouseDown={() => !focusedRoute && handleRoutePress(route.label)}
            onClick={() => enterFocus(route.label)}
          >
            <div className="route-top">
              <span
                className="route-swatch"
                style={{ background: route.color }}
              />
              <span className="route-label">{route.label}</span>
            </div>
            <span className="route-line" />
          </div>
        ))}
      </div>

      <a
        className="map-cta"
        ref={ctaRef}
        href={CTA_HREF}
        target="_blank"
        rel="noopener noreferrer"
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
      >
        <span className="map-cta-text">
          {[...CTA_LABEL].map((char, i) => (
            <span key={i} className="map-cta-letter">
              {char}
            </span>
          ))}
        </span>
        <ArrowIcon ref={arrowRef} />
      </a>

      {focusedRouteData && (
        <>
          <div className="route-hints">
            <span className="route-hint">
              <span className="route-hint-key">[esc]</span> - Exit Route View
            </span>
            <span className="route-hint">
              <span className="route-hint-key">[X]</span> - Route Cinematic Tour
            </span>
          </div>

          <div className="route-panel">
            <button
              type="button"
              className={`route-toggle${showDistances ? " is-on" : ""}`}
              onClick={() => setShowDistances((v) => !v)}
              aria-pressed={showDistances}
            >
              <span className="route-toggle-track">
                <span className="route-toggle-thumb" />
              </span>
              <span className="route-toggle-label">Toggle Distances</span>
            </button>

            <ol
              className="route-sites"
              style={{
                gridTemplateRows: `repeat(${Math.ceil(
                  focusedRouteData.sites.length / 2,
                )}, auto)`,
              }}
            >
              {focusedRouteData.sites.map((site, i) => {
                const focused = focusItems.some((focus) =>
                  focus.type === "segment"
                    ? i === focus.index || i === focus.index + 1
                    : focus.index === i,
                );
                return (
                  <li
                    className={`route-site${focused ? " is-focused" : ""}`}
                    key={site.id}
                    onMouseEnter={() =>
                      setFocusItem({ type: "site", index: i })
                    }
                    onMouseLeave={() => setFocusItem(null)}
                    onClick={() => handlePinSelect(site, i + 1)}
                  >
                    <span className="route-site-num">
                      <span className="route-site-label">{i + 1}.</span>
                      <span className="route-site-sizer" aria-hidden="true">
                        {i + 1}.
                      </span>
                    </span>
                    {/* the name twice in one grid cell: an invisible bold copy
                        holds the space, so bolding the visible one can't
                        widen (or re-wrap) the list and jolt the panel */}
                    <span className="route-site-name">
                      <span className="route-site-label">{site.name}</span>
                      <span className="route-site-sizer" aria-hidden="true">
                        {site.name}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

        </>
      )}

      {cinematicRoute && (
        <CinematicMode
          key={cinematicRun}
          story={STORIES[shownCinematic]}
          route={cinematicRoute}
          isExiting={cinematicExiting}
          onBeat={handleCinematicBeat}
          onExit={exitCinematic}
        />
      )}

      {shownOverlay && (
        <OverlayPanel
          panelRef={overlayRef}
          isExiting={overlayExiting}
          label={
            shownOverlay.type === "site" ? "Site details" : "Path details"
          }
        >
          {shownOverlay.type === "site" ? (
            <SiteOverlay site={shownOverlay.data} />
          ) : (
            <PathOverlay
              key={shownOverlay.data.id}
              segment={shownOverlay.data}
            />
          )}
        </OverlayPanel>
      )}
    </div>
  );
}

export default MapView;
