// A site's 3D model, painted into the road where its drawing would be, in
// its turn with everything else, so nearer trees stand in front of it. At
// rest it turns very slowly to the left; dragged, it turns and tilts with the
// finger; let go, it rolls on a moment, then settles back into its slow turn.
//
// Every model is drawn by one shared renderer and copied onto its own small
// canvas, as a page may only have so many 3D canvases at once.
import * as THREE from "three";
import { brushOnto } from "../siteArt.js";
import { buildSite } from "./look.js";
import { viewOf } from "./views.js";

// the camera: a little round to one side; each site's own drawing says how
// the model is turned and how high up it's seen from (views.js)
const AZIMUTH = -0.55;
// far off, a model is only its lines, in the drawings' grainy pencil
const GRAPHITE = new THREE.Color("rgb(96,80,70)");
const PITCH = [0.25, 1.2];
// the slow turn at rest: once round in this many seconds, to the left
const TURN_S = 1600;
const REST_SPIN = (-Math.PI * 2) / TURN_S;
// how long after letting go it starts back to rest
const HOME_AFTER = 1.6;
// how much of the drawing's box the model fills (as the drawing did)
const FIT = 0.64;
const FOV = 26;
// the sizes, in px, a model's picture is drawn at
const SIZES = [96, 160, 256, 384, 512, 768, 1024];

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

let shared = null;
/** The one renderer every model is drawn with, grown to the largest asked of it. */
function stage() {
  if (!shared) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
    shared = { renderer, w: 0, h: 0, users: 0 };
  }
  return shared;
}

const canvasOf = () => {
  const c = document.createElement("canvas");
  // the road's painter uploads it again whenever this changes
  c.version = 0;
  return c;
};

// a pencil's grain: every pixel of the line a little more or less pressed,
// one pattern for each size a picture is drawn at
const grains = new Map();
function grainFor(px) {
  if (!grains.has(px)) {
    const c = document.createElement("canvas");
    c.width = c.height = px;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(px, px);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 110 + Math.random() * 120;
    ctx.putImageData(img, 0, 0);
    grains.set(px, c);
  }
  return grains.get(px);
}

/**
 * Site `id`'s model, for the road. Its picture comes as the drawings' do:
 * pencil lines from afar, then brushed in with its colour as it nears.
 */
export function makeViewer(id) {
  const gl = stage();
  gl.users += 1;
  const canvas = canvasOf();
  const pencil = canvasOf();
  const wet = canvasOf();
  const view = viewOf(id);
  const HOME_PITCH = view.pitch;

  const scene = new THREE.Scene();
  const model = buildSite(id);
  // turned about its own middle, so it spins in place
  const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  model.position.x -= sphere.center.x;
  model.position.z -= sphere.center.z;
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  // what changes between the colour and the pencil: fills only hide what's
  // behind them, and every line goes grey
  const fills = new Set();
  const lines = new Map();
  model.traverse((o) => {
    const m = o.material;
    if (!m) return;
    if (m.userData?.role != null) fills.add(m);
    else if (m.uniforms?.ink) lines.set(m, m.uniforms.ink.value.clone());
    else if (m.color) lines.set(m, m.color.clone());
  });
  const inPencil = (on) => {
    for (const m of fills) m.colorWrite = !on;
    for (const [m, own] of lines) (m.uniforms?.ink.value ?? m.color).copy(on ? GRAPHITE : own);
  };

  const look = new THREE.Vector3(0, sphere.center.y, 0);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  const half = (FOV * Math.PI) / 360;
  const distance = (sphere.radius / Math.sin(half)) * FIT;
  // how big the model can get on screen, as a share of the drawing's box
  // height, whichever way it's turned: the canvas leaves room for all of it
  const reach = (sphere.radius / (distance * Math.tan(half))) * 1.08;

  let yaw = view.yaw;
  let pitch = HOME_PITCH;
  let spin = REST_SPIN;
  let idle = HOME_AFTER;
  let drag = null;
  let size = [0, 0];
  const drawnAs = { colour: "", pencil: "" };
  let brushed = -1;

  const draw = (target, [pw, ph]) => {
    if (gl.w < pw || gl.h < ph) {
      gl.w = Math.max(gl.w, pw);
      gl.h = Math.max(gl.h, ph);
      gl.renderer.setSize(gl.w, gl.h, false);
    }
    // drawn into the top left corner of the shared canvas, then copied
    const { renderer } = gl;
    renderer.setViewport(0, gl.h - ph, pw, ph);
    renderer.setScissor(0, gl.h - ph, pw, ph);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(scene, camera);
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(renderer.domElement, 0, 0, pw, ph, 0, 0, pw, ph);
    target.version += 1;
  };

  return {
    canvas,
    /** Moves its turn and tilt on by dt seconds. */
    step(dt) {
      if (drag) return;
      idle += dt;
      // its own roll fades into the slow turn; the tilt goes home
      const resting = idle > HOME_AFTER;
      const settle = 1 - Math.exp(-dt * (resting ? 1.4 : 3));
      spin += ((resting ? REST_SPIN : 0) - spin) * settle;
      if (resting) pitch += (HOME_PITCH - pitch) * (1 - Math.exp(-dt * 2));
      yaw += spin * dt;
    },
    /** Changes whenever it would look different, so the road knows to redraw. */
    key() {
      return `${yaw.toFixed(3)}/${pitch.toFixed(3)}`;
    },
    /**
     * Draws it for its drawing's box (in canvas px, density times the page's)
     * and says where to put the pictures: a square round the box, big enough
     * for the model turned and tilted any way, so nothing of it is cut off.
     * `inked` (0-1) is how far its colour is brushed in: `pencil` is its
     * lines alone, for under it, and `ink` its colour so far.
     */
    paint(box, density = 1, inked = 1) {
      const side = Math.max(box.w, box.h * reach);
      // the picture only changes with its turn, never with the box, which
      // only scales it: drawn at a few set sizes, and again only once it
      // has turned enough to see
      const want = side * Math.min(2, density);
      const px = SIZES.find((n) => n >= want) ?? SIZES[SIZES.length - 1];
      const fill = side / box.h;
      const place = {
        x: box.x + box.w / 2 - side / 2,
        y: box.y + box.h / 2 - side / 2,
        size: side,
        pencil: inked < 1 ? pencil : null,
        ink: null,
      };
      const seen = `${px}/${fill.toFixed(3)}/${yaw.toFixed(3)}/${pitch.toFixed(3)}`;
      const aim = () => {
        // the model the same size on screen as the drawing, in a bigger frame
        if (size[0] !== px || Math.abs(size[1] - fill) > 1e-3) {
          size = [px, fill];
          for (const c of [canvas, pencil, wet]) c.width = c.height = px;
          drawnAs.colour = drawnAs.pencil = "";
          brushed = -1;
          camera.fov = (Math.atan(Math.tan(half) * fill) * 360) / Math.PI;
          camera.aspect = 1;
          camera.updateProjectionMatrix();
        }
        pivot.rotation.y = yaw;
        camera.position.set(
          distance * Math.cos(pitch) * Math.sin(AZIMUTH),
          look.y + distance * Math.sin(pitch),
          distance * Math.cos(pitch) * Math.cos(AZIMUTH),
        );
        camera.lookAt(look);
      };
      if (inked < 1 && drawnAs.pencil !== seen) {
        aim();
        drawnAs.pencil = seen;
        inPencil(true);
        draw(pencil, [px, px]);
        inPencil(false);
        const pctx = pencil.getContext("2d");
        pctx.globalCompositeOperation = "destination-in";
        pctx.drawImage(grainFor(px), 0, 0);
        pctx.globalCompositeOperation = "source-over";
      }
      if (inked > 0) {
        if (drawnAs.colour !== seen) {
          aim();
          drawnAs.colour = seen;
          draw(canvas, [px, px]);
          brushed = -1;
        }
        if (inked >= 1) place.ink = canvas;
        else {
          if (Math.abs(inked - brushed) >= 0.004) {
            brushed = inked;
            brushOnto(wet, canvas, inked);
          }
          place.ink = wet;
        }
      }
      return place;
    },
    /** A press on the site: turning starts. */
    grab(e) {
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, v: 0 };
      spin = 0;
    },
    /** Follows the finger; true once it has really moved. */
    turn(e) {
      if (!drag) return false;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      const dt = Math.max(1, e.timeStamp - drag.t) / 1000;
      // dragged right, the near side goes right with it
      yaw += dx * 0.012;
      pitch = clamp(pitch + dy * 0.008, PITCH);
      drag.v = (dx * 0.012) / dt;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = e.timeStamp;
      return drag.moved;
    },
    letGo(e) {
      if (!drag) return false;
      const moved = drag.moved;
      // held still before letting go, it doesn't fling
      const fresh = !e || e.timeStamp - drag.t < 80;
      spin = fresh ? clamp(drag.v, [-8, 8]) : 0;
      drag = null;
      idle = 0;
      return moved;
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      gl.users -= 1;
      if (gl.users <= 0) {
        gl.renderer.dispose();
        shared = null;
      }
    },
  };
}
