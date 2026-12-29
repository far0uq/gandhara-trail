// SPIKE: a site's 3D model shown large, on a canvas of its own: dragged it
// spins in place, scrolled or pinched it comes closer or goes back, and
// left alone it turns slowly to the left, as on the road. It only draws
// when something has moved.
import * as THREE from "three";
import { buildSite } from "./look.js";
import { viewOf } from "./views.js";

const AZIMUTH = -0.55;
const REST_SPIN = (-Math.PI * 2) / 1600;
const HOME_AFTER = 1.6;
const FOV = 30;
// how near and far it can be brought, as a share of the distance it opens at
const ZOOM = [0.45, 1.6];

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function makeStage(canvas, id) {
  const view = viewOf(id);
  const HOME_PITCH = view.pitch;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  const scene = new THREE.Scene();
  const model = buildSite(id);
  const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  model.position.x -= sphere.center.x;
  model.position.z -= sphere.center.z;
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  const look = new THREE.Vector3(0, sphere.center.y, 0);
  // a drum round the turning axis that holds the whole model, the same
  // however it's turned: centred on it, the picture stays put and only the
  // model spins, where its box's corners would shift the view as it turns
  const box = new THREE.Box3().setFromObject(model);
  let reach = 0;
  for (const x of [box.min.x, box.max.x])
    for (const z of [box.min.z, box.max.z]) reach = Math.max(reach, Math.hypot(x, z));
  const corners = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    for (const y of [box.min.y, box.max.y])
      corners.push(new THREE.Vector3(Math.cos(a) * reach, y, Math.sin(a) * reach));
  }
  const corner = new THREE.Vector3();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 500);
  const half = (FOV * Math.PI) / 360;
  const home = sphere.radius / Math.sin(half);

  let yaw = view.yaw;
  // the camera never moves but to come nearer: only the model turns
  const pitch = HOME_PITCH;
  let zoom = 1;
  let spin = REST_SPIN;
  let idle = HOME_AFTER;
  let drawn = "";
  let size = [0, 0];
  // the fingers down, by pointer id, and the gap between two at the start
  const down = new Map();
  let pinch = null;
  let last = null;

  const fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === size[0] && h === size[1]) return;
    size = [w, h];
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    // narrower than tall, it backs off so the sides still fit
    camera.updateProjectionMatrix();
    drawn = "";
  };

  let request = 0;
  let then = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    fit();
    if (!down.size) {
      idle += dt;
      const resting = idle > HOME_AFTER;
      spin += ((resting ? REST_SPIN : 0) - spin) * (1 - Math.exp(-dt * (resting ? 1.4 : 3)));
      yaw += spin * dt;
    }
    const seen = `${yaw.toFixed(4)}/${zoom.toFixed(4)}/${size}`;
    if (seen !== drawn) {
      drawn = seen;
      pivot.rotation.y = yaw;
      const wide = Math.min(1, camera.aspect);
      const d = (home * zoom) / wide;
      camera.position.set(
        d * Math.cos(pitch) * Math.sin(AZIMUTH),
        look.y + d * Math.sin(pitch),
        d * Math.cos(pitch) * Math.cos(AZIMUTH),
      );
      camera.lookAt(look);
      // shifted so the model, as it's turned now, sits in the middle of the
      // screen both ways
      camera.clearViewOffset();
      camera.updateMatrixWorld();
      pivot.updateMatrixWorld();
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const c of corners) {
        corner.copy(c).project(camera);
        x0 = Math.min(x0, corner.x);
        x1 = Math.max(x1, corner.x);
        y0 = Math.min(y0, corner.y);
        y1 = Math.max(y1, corner.y);
      }
      const [w, h] = size;
      camera.setViewOffset(w, h, (((x0 + x1) / 2) * w) / 2, (-((y0 + y1) / 2) * h) / 2, w, h);
      renderer.render(scene, camera);
    }
    request = requestAnimationFrame(frame);
  };
  request = requestAnimationFrame(frame);

  const gap = () => {
    const [a, b] = [...down.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onDown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    spin = 0;
    if (down.size === 2) pinch = { gap: gap(), zoom };
    last = { t: e.timeStamp, v: 0 };
  };
  const onMove = (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    p.x = e.clientX;
    p.y = e.clientY;
    if (down.size === 2 && pinch) {
      zoom = clamp((pinch.zoom * pinch.gap) / Math.max(1, gap()), ZOOM);
      return;
    }
    yaw += dx * 0.008;
    const dt = Math.max(1, e.timeStamp - last.t) / 1000;
    last = { t: e.timeStamp, v: (dx * 0.008) / dt };
  };
  const onUp = (e) => {
    if (!down.delete(e.pointerId)) return;
    if (down.size < 2) pinch = null;
    if (down.size) return;
    idle = 0;
    spin = last && e.timeStamp - last.t < 80 ? clamp(last.v, [-6, 6]) : 0;
  };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(e.deltaY * 0.0015), ZOOM);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  const ray = new THREE.Raycaster();
  return {
    /** Whether a point on the page, in client px, lands on the model. */
    hits(x, y) {
      const r = canvas.getBoundingClientRect();
      const at = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(at, camera);
      return ray.intersectObject(pivot, true).some((hit) => hit.object.isMesh);
    },
    dispose() {
      cancelAnimationFrame(request);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      // (its context stays with the canvas, for it to be shown again)
      renderer.dispose();
    },
  };
}
