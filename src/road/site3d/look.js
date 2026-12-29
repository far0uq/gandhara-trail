// SPIKE: how each site's model looks: coloured in its own drawing's browns,
// lined in its drawing's ink, and first seen from its drawing's angle.
import * as THREE from "three";
import { COLOURS } from "./kit.js";
import { MODELS } from "./models.js";

// each drawing's browns, light to dark, sampled from it: the paper, the
// lit stone, the wash, the shade and the deep shade
export const PALETTES = {
  "taxila-museum": { ramp: ["#fcf7eb", "#e0ceba", "#b79784", "#885d4e", "#643a29"], line: "#482810" },
  "dharmarajika": { ramp: ["#fcf7eb", "#d7c2af", "#b79a84", "#8f6656", "#68422e"], line: "#47260e" },
  "julian": { ramp: ["#fcf7eb", "#d7c2ae", "#b28c78", "#86684e", "#634631"], line: "#391701" },
  "bhamala-stupa": { ramp: ["#fcf7eb", "#d7c2ae", "#ba9a87", "#885e4e", "#663d2b"], line: "#47260e" },
  "gurudwara-sri-panja-sahib": { ramp: ["#fcf7eb", "#dfcdba", "#b89c85", "#916757", "#6c3f30"], line: "#391701" },
  "hund-museum": { ramp: ["#fcf7eb", "#d5bfab", "#b69482", "#906656", "#673b2c"], line: "#48230f" },
  "aziz-dheri": { ramp: ["#fcf7eb", "#dac6b2", "#b59481", "#8e6454", "#683c2d"], line: "#48230f" },
  "peshawar-museum": { ramp: ["#fcf7eb", "#d7c3af", "#b4917f", "#865b4b", "#683c2c"], line: "#48230f" },
  "gor-ghatri": { ramp: ["#fcf7eb", "#d7c2ae", "#b3917f", "#8d6353", "#683c2c"], line: "#48230f" },
  "khyber-pass": { ramp: ["#fcf7eb", "#dbc8b4", "#b79583", "#906656", "#693c2d"], line: "#48230f" },
  "shapola-stupa": { ramp: ["#fcf7eb", "#d9c5b1", "#b59381", "#8e6454", "#683c2d"], line: "#48230f" },
  "takht-i-bahi": { ramp: ["#fcf7eb", "#d7c2ae", "#b3907e", "#8e6753", "#663a2a"], line: "#45200c" },
  "ashoka-rock-edicts": { ramp: ["#f9f2e3", "#d2bba7", "#b59878", "#87694c", "#6e4032"], line: "#45200c" },
  "jamal-ghari": { ramp: ["#fcf7eb", "#d9c4b0", "#b4927f", "#8c6252", "#663a2b"], line: "#45200c" },
  "baziri-barikot": { ramp: ["#fcf7eb", "#d6c1ad", "#ba9a87", "#8c6151", "#603625"], line: "#45200c" },
  "ghaznavi-mosque": { ramp: ["#fcf7eb", "#d3bda9", "#bb9c89", "#895e4f", "#683d2c"], line: "#45200c" },
  "saidu-stupa": { ramp: ["#fcf7eb", "#d3bda9", "#b08c7a", "#895f4f", "#643929"], line: "#45200c" },
  "swat-museum": { ramp: ["#fcf7eb", "#d2bba7", "#b59778", "#906757", "#693c2e"], line: "#45200c" },
  "amluk-dara-stupa": { ramp: ["#fcf7eb", "#d4c1a1", "#bc9d8a", "#89654f", "#6a3f2f"], line: "#45200c" },
};

// the trees are the road's: its cream with a yellow wash
const TREE = ["#f8f0da", "#ecdaaf", "#d8c08a", "#b89a62", "#8c7044"];
// the flag on the Khyber gate is its own green and white
const FLAG = ["#6f9670", "#3d6b3f", "#2f5532", "#24422a", "#1a301f"];

// where on its ramp each part sits, by the kit colour it was built in
const LEVEL = {
  [COLOURS.earth]: 0,
  [COLOURS.white]: 0,
  [COLOURS.path]: 0.35,
  [COLOURS.pale]: 0.15,
  [COLOURS.water]: 0.5,
  [COLOURS.hill]: 0.6,
  [COLOURS.stone]: 1,
  [COLOURS.brick]: 1.2,
  [COLOURS.stoneDark]: 1.45,
  [COLOURS.gold]: 1.8,
  [COLOURS.roof]: 1.9,
  [COLOURS.mountain]: 2.2,
  [COLOURS.trunk]: 3,
  [COLOURS.ruin]: 3.1,
  [COLOURS.glass]: 3.2,
  [COLOURS.opening]: 3.9,
};

const rampOf = (hexes) => hexes.map((c) => new THREE.Color(c));

/** Paints a built model in site `id`'s browns. */
function colour(model, id) {
  const site = rampOf((PALETTES[id] ?? PALETTES.dharmarajika).ramp);
  const tree = rampOf(TREE);
  const flag = rampOf(FLAG);
  model.traverse((o) => {
    const role = o.material?.userData?.role;
    // lines and outlines after the solid parts, so the parts always hide
    // what's behind them, even drawn in pencil, when they're unseen
    if (o.material && role == null) o.renderOrder = 1;
    if (role == null) return;
    const u = o.material.uniforms;
    let ramp = site;
    let level = LEVEL[role];
    if (role === COLOURS.leaf) [ramp, level] = [tree, 1];
    else if (role === COLOURS.flag) [ramp, level] = [flag, 1];
    else if (level == null) {
      // a colour of its own: as far down the ramp as it is dark
      const c = new THREE.Color(role);
      level = (1 - (c.r * 0.3 + c.g * 0.59 + c.b * 0.11)) * 4.6;
    }
    u.ramp.value = ramp;
    u.level.value = level;
    // the ground has a grain to it
    u.grain.value = role === COLOURS.earth ? 1 : 0;
  });
  return model;
}

/** Site `id`'s model, built and painted as its drawing is. */
export function buildSite(id) {
  const build = MODELS[id];
  if (!build) return null;
  return colour(keepOn(build((PALETTES[id] ?? PALETTES.dharmarajika).line)), id);
}

// how far in from the ground's edge a tree's crown keeps
const MARGIN = 0.15;

/**
 * Draws back any tree whose crown leans out past the edge of the ground the
 * model stands on, round or square, so nothing hangs off into the air.
 */
export function keepOn(model) {
  model.updateMatrixWorld(true);
  let ground = null;
  model.traverse((o) => {
    if (o.userData.ground && !ground) ground = o;
  });
  if (!ground) return model;
  const edge = new THREE.Box3().setFromObject(ground);
  const middle = edge.getCenter(new THREE.Vector3());
  const round = ground.geometry.type === "CylinderGeometry";
  const radius = round ? ground.geometry.parameters.radiusTop * ground.getWorldScale(new THREE.Vector3()).x : 0;
  const trees = [];
  model.traverse((o) => {
    if (o.userData.tree) trees.push(o);
  });
  const box = new THREE.Box3();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  for (const tree of trees) {
    box.setFromObject(tree);
    box.getCenter(at);
    box.getSize(size);
    let dx = 0;
    let dz = 0;
    if (round) {
      const reach = Math.max(size.x, size.z) / 2;
      const off = Math.hypot(at.x - middle.x, at.z - middle.z);
      const over = off + reach - (radius - MARGIN);
      if (over > 0 && off > 0) {
        dx = (-(at.x - middle.x) / off) * over;
        dz = (-(at.z - middle.z) / off) * over;
      }
    } else {
      const inside = (lo, hi, a, b) => (a < lo ? lo - a : b > hi ? hi - b : 0);
      dx = inside(edge.min.x + MARGIN, edge.max.x - MARGIN, box.min.x, box.max.x);
      dz = inside(edge.min.z + MARGIN, edge.max.z - MARGIN, box.min.z, box.max.z);
    }
    if (!dx && !dz) continue;
    // moved in the world's terms, through whatever it hangs from
    const from = tree.parent.worldToLocal(tree.getWorldPosition(new THREE.Vector3()));
    const to = tree.parent.worldToLocal(tree.getWorldPosition(new THREE.Vector3()).add(at.set(dx, 0, dz)));
    tree.position.add(to.sub(from));
    tree.updateMatrixWorld(true);
  }
  return model;
}
