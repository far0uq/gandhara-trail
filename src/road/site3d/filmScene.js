// The documentary's 3D shots: one renderer on the film's own canvas, each
// site's model on a patch of sandy ground fading into haze, and a camera
// that circles it as a pure function of the shot's own time, so a paused or
// scrubbed film always shows the same frame for the same moment.
import * as THREE from "three";
import { MODELS } from "./models.js";
import { buildSite } from "./look.js";
import { viewOf } from "./views.js";
import { CREAM } from "../../theme.js";

const FOV = 30;
const AZIMUTH = -0.55;
// the slow arc each shot makes round its model, radians per second
const ARC = 0.045;
// the app's own cream, so the shot runs on into the paper round the stage
const HAZE = CREAM;

export function makeFilmScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.setClearColor(HAZE, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 40, 120);
  // the ground the model stands on, running off into the haze
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(160, 64),
    new THREE.MeshBasicMaterial({ color: "#f6efe3" }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 400);
  const half = (FOV * Math.PI) / 360;
  const built = new Map();
  let shown = null;
  let size = [0, 0];

  const modelFor = (id) => {
    if (!built.has(id)) {
      const model = buildSite(id);
      const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
      model.position.x -= sphere.center.x;
      model.position.z -= sphere.center.z;
      const pivot = new THREE.Group();
      pivot.add(model);
      pivot.rotation.y = viewOf(id).yaw;
      built.set(id, { pivot, sphere, view: viewOf(id) });
    }
    return built.get(id);
  };

  return {
    /**
     * Draws model `id` at time `t` (s) into its shot; `still` holds the
     * camera where the shot starts.
     */
    draw(id, t, { still = false, aside = false } = {}) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w !== size[0] || h !== size[1]) {
        size = [w, h];
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      }
      if (!MODELS[id]) return;
      const { pivot, sphere, view } = modelFor(id);
      if (shown !== pivot) {
        if (shown) scene.remove(shown);
        scene.add(pivot);
        shown = pivot;
      }
      const s = still ? 0 : t;
      // round to the right, and in a little, as the drawings' angle
      const yaw = AZIMUTH + s * ARC;
      const pitch = view.pitch - Math.min(s, 12) * 0.008;
      const fit = (sphere.radius / Math.sin(half)) * 0.92;
      const d = fit * (1.08 - Math.min(s, 14) * 0.008);
      const y = sphere.center.y;
      camera.position.set(d * Math.cos(pitch) * Math.sin(yaw), y + d * Math.sin(pitch), d * Math.cos(pitch) * Math.cos(yaw));
      camera.lookAt(0, y, 0);
      // beside the title card, the model stands to the right of the middle
      if (aside) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
      else camera.clearViewOffset();
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      for (const { pivot } of built.values())
        pivot.traverse((o) => {
          o.geometry?.dispose();
          o.material?.dispose?.();
        });
      renderer.dispose();
    },
  };
}
