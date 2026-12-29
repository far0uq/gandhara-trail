// SPIKE: one site's 3D model on its own small canvas, laid over the road
// where its drawing would be. At rest it sways a few degrees; dragged, it
// turns and tilts; let go, it rolls on a moment, then eases home.
import * as THREE from "three";

// the default view: from above at the drawings' angle, a quarter turn round
const HOME_YAW = -0.55;
const HOME_PITCH = 0.62;
const PITCH = [0.25, 1.2];
// the sway at rest: how far and how slow
const SWAY = 0.12;
const SWAY_S = 7;
// how long after letting go it starts back home
const HOME_AFTER = 2.2;

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function makeViewer(build, ink) {
  const canvas = document.createElement("canvas");
  canvas.className = "road-3d";
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const model = build(ink);
  scene.add(model);
  scene.add(new THREE.AmbientLight("#ffe9c8", 1.1));
  const sun = new THREE.DirectionalLight("#ffffff", 2.0);
  sun.position.set(-6, 12, 8);
  scene.add(sun);

  const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 400);
  const distance = (sphere.radius / Math.sin((26 * Math.PI) / 360)) * 0.6;

  let yaw = HOME_YAW;
  let pitch = HOME_PITCH;
  let spin = 0;
  let idle = 0;
  let clock = 0;
  let drag = null;
  let size = [0, 0, 0];

  const place = () => {
    camera.position.set(
      sphere.center.x + distance * Math.cos(pitch) * Math.sin(yaw),
      sphere.center.y + distance * Math.sin(pitch),
      sphere.center.z + distance * Math.cos(pitch) * Math.cos(yaw),
    );
    camera.lookAt(sphere.center);
  };

  return {
    canvas,
    /** Where it sits this frame, in page px; null hides it. */
    show(box, alpha, dt) {
      if (!box || alpha <= 0.01) {
        canvas.style.visibility = "hidden";
        return;
      }
      canvas.style.visibility = "visible";
      canvas.style.opacity = String(alpha);
      canvas.style.transform = `translate(${box.x}px, ${box.y}px)`;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(box.w));
      const h = Math.max(1, Math.round(box.h));
      if (size[0] !== w || size[1] !== h || size[2] !== dpr) {
        size = [w, h, dpr];
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      clock += dt;
      if (!drag) {
        // rolls on, slowing, then after a while drifts back home
        yaw += spin * dt;
        spin *= Math.exp(-dt * 3);
        idle += dt;
        if (idle > HOME_AFTER) {
          const k = 1 - Math.exp(-dt * 2.2);
          const home = HOME_YAW + Math.sin((clock / SWAY_S) * Math.PI * 2) * SWAY;
          // the long way round is never taken
          const off = Math.atan2(Math.sin(home - yaw), Math.cos(home - yaw));
          yaw += off * k;
          pitch += (HOME_PITCH - pitch) * k;
        }
      }
      place();
      renderer.render(scene, camera);
    },
    /** A press on the site: turning it starts. Returns true once it has moved. */
    grab(e) {
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, vx: 0 };
      spin = 0;
    },
    turn(e) {
      if (!drag) return false;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      const dt = Math.max(1, e.timeStamp - drag.t) / 1000;
      yaw -= dx * 0.012;
      pitch = clamp(pitch + dy * 0.008, PITCH);
      drag.vx = (-dx * 0.012) / dt;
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
      spin = fresh ? clamp(drag.vx, [-8, 8]) : 0;
      drag = null;
      idle = 0;
      return moved;
    },
    dispose() {
      renderer.dispose();
      canvas.remove();
    },
  };
}
