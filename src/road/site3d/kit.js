// SPIKE: the shared look of the 3D site models - each part flat-toned in its
// site's browns, its creases inked - and the few parts they're built from.
import * as THREE from "three";

export const COLOURS = {
  stone: "#efe3c9",
  // stone that stands pale even in the shade, as the Khyber gate's towers
  pale: "#f4ead6",
  stoneDark: "#dcc8a2",
  earth: "#f8f0dc",
  path: "#efdfb8",
  ruin: "#8a5a34",
  leaf: "#f1e2b4",
  trunk: "#8a6440",
  roof: "#d6b48e",
  gold: "#e3b24a",
  opening: "#6b4428",
  water: "#dfe6dc",
  hill: "#f1e4c4",
  mountain: "#d9bf98",
  brick: "#e6cfa8",
  glass: "#a98563",
  flag: "#3d6b3f",
  white: "#fffdf6",
};

// how far down its site's ramp of browns a face sits beyond its own tone:
// tops as they are, faces turned to the light a step darker, faces turned
// away darker still, as the drawings are shaded
export const SHADE = { lit: 0, half: 1.25, away: 2.25 };

/**
 * A part's paint: flat tones from its site's ramp of browns, picked by which
 * way each face looks, as the drawings are coloured. The ramp and its place
 * on it are given later (see look.js); `role` is the kit colour it was
 * built in, which says what it is.
 */
const paint = (role) =>
  new THREE.ShaderMaterial({
    uniforms: {
      ramp: { value: Array.from({ length: 5 }, () => new THREE.Color(role)) },
      level: { value: 0 },
      sun: { value: new THREE.Vector2(-1, 0.4).normalize() },
      shade: { value: new THREE.Vector3(SHADE.lit, SHADE.half, SHADE.away) },
      // how much of the ground's grain it has (see look.js): 0 for all else
      grain: { value: 0 },
    },
    vertexShader: `varying vec3 vN;
      varying vec3 vP;
      void main() {
        vN = normalize(inverse(transpose(mat3(modelMatrix))) * normal);
        // where on the part itself, so its grain turns with it
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 ramp[5];
      uniform float level;
      uniform vec2 sun;
      uniform vec3 shade;
      uniform float grain;
      varying vec3 vN;
      varying vec3 vP;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
      }
      // the ground's grain: soft patches a shade darker or lighter, and a
      // scatter of tiny stippled dots, as pencil on rough paper
      float grainAt(vec2 q) {
        float patches = noise(q * 0.32) * 0.6 + noise(q * 1.05) * 0.4 - 0.5;
        vec2 cell = floor(q * 4.0);
        vec2 at = fract(q * 4.0) - 0.5 - (vec2(hash(cell + 1.3), hash(cell + 7.1)) - 0.5) * 0.6;
        float speck = step(0.7, hash(cell)) * smoothstep(0.13, 0.07, length(at));
        return patches * 0.4 + speck * 0.75;
      }
      vec3 at(float t) {
        t = clamp(t, 0.0, 4.0);
        int a = int(floor(t));
        int b = min(a + 1, 4);
        return mix(ramp[a], ramp[b], t - float(a));
      }
      void main() {
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float up = smoothstep(0.5, 0.62, n.y);
        vec2 h = n.xz / max(1e-4, length(n.xz));
        float toward = smoothstep(-0.12, 0.12, dot(h, sun));
        float side = mix(shade.z, shade.y, toward);
        float t = level + mix(side, shade.x, up);
        if (grain > 0.0) t += grain * grainAt(vP.xz);
        gl_FragColor = vec4(at(t), 1.0);
        #include <colorspace_fragment>
      }`,
    userData: { role },
  });

/** An outline drawn round a curved shape: its back faces pushed out along their normals. */
function hullMaterial(ink, thick) {
  return new THREE.ShaderMaterial({
    uniforms: { ink: { value: new THREE.Color(ink) }, thick: { value: thick } },
    vertexShader: `uniform float thick;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        p.xyz += n * thick;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 ink;
      void main() {
        gl_FragColor = vec4(ink, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
}

/**
 * A kit for one model in one ink: each part comes painted, with its creases
 * inked, and curved parts with an inked silhouette too.
 */
export function makeKit(ink) {
  const line = new THREE.LineBasicMaterial({ color: ink });
  const hull = hullMaterial(ink, 0.05);
  const add = (group, geometry, colour, { curved = false, crease = 28 } = {}) => {
    const mesh = new THREE.Mesh(geometry, paint(colour));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, crease), line);
    mesh.add(edges);
    if (curved) mesh.add(new THREE.Mesh(geometry, hull));
    group.add(mesh);
    return mesh;
  };
  return {
    add,
    box(group, [w, h, d], [x, y, z], colour = COLOURS.stone) {
      const m = add(group, new THREE.BoxGeometry(w, h, d), colour);
      m.position.set(x, y + h / 2, z);
      return m;
    },
    /** A low open-topped room: four thin walls, as ruins are seen from above. */
    cell(group, [w, h, d], [x, z], turn = 0, t = 0.16) {
      const room = new THREE.Group();
      const wall = (ww, dd, px, pz) => {
        const m = add(room, new THREE.BoxGeometry(ww, h, dd), COLOURS.stone);
        m.position.set(px, h / 2, pz);
      };
      wall(w, t, 0, -d / 2 + t / 2);
      wall(w, t, 0, d / 2 - t / 2);
      wall(t, d - 2 * t, -w / 2 + t / 2, 0);
      wall(t, d - 2 * t, w / 2 - t / 2, 0);
      room.position.set(x, 0, z);
      room.rotation.y = turn;
      group.add(room);
      return room;
    },
    /** A round dome on its own drum, `cut` taking its top off if ruined. */
    dome(group, r, [x, y, z], { squash = 1, cut = 0, colour = COLOURS.stone, ribs = 0 } = {}) {
      const g = new THREE.SphereGeometry(r, 40, 16, 0, Math.PI * 2, cut, Math.PI / 2 - cut);
      const m = add(group, g, colour, { curved: true, crease: 80 });
      m.scale.y = squash;
      m.position.set(x, y, z);
      // ribs: lines down it from top to bottom, as on a gurdwara's dome
      if (ribs) {
        const line = new THREE.LineBasicMaterial({ color: ink });
        for (let i = 0; i < ribs; i++) {
          const a = (i / ribs) * Math.PI * 2;
          const pts = Array.from({ length: 12 }, (_, k) => {
            const t = cut + ((Math.PI / 2 - cut) * k) / 11;
            const rr = r * 1.004;
            return new THREE.Vector3(Math.sin(t) * Math.cos(a) * rr, Math.cos(t) * rr, Math.sin(t) * Math.sin(a) * rr);
          });
          m.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line));
        }
      }
      return m;
    },
    /** A finial: a slim spike with a ball, on top of a dome. */
    finial(group, [x, y, z], h = 1, colour = COLOURS.gold) {
      const s = add(group, new THREE.CylinderGeometry(0.02 * h, 0.07 * h, h, 8), colour, { crease: 80 });
      s.position.set(x, y + h / 2, z);
      const b = add(group, new THREE.SphereGeometry(0.1 * h, 10, 8), colour, { curved: true, crease: 80 });
      b.position.set(x, y + h * 0.35, z);
      return s;
    },
    /** A little open kiosk: four posts, a slab and a dome on top. */
    chhatri(group, [x, y, z], s = 1) {
      const k = new THREE.Group();
      for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const post = add(k, new THREE.BoxGeometry(0.08 * s, 0.5 * s, 0.08 * s), COLOURS.stone);
        post.position.set(px * 0.22 * s, 0.25 * s, pz * 0.22 * s);
      }
      const slab = add(k, new THREE.BoxGeometry(0.6 * s, 0.07 * s, 0.6 * s), COLOURS.stone);
      slab.position.y = 0.53 * s;
      const d = add(k, new THREE.SphereGeometry(0.26 * s, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), COLOURS.stone, { curved: true, crease: 80 });
      d.scale.y = 1.25;
      d.position.y = 0.56 * s;
      k.position.set(x, y, z);
      group.add(k);
      return k;
    },
    /** A square plinth in tiers, each a step in from the one below. */
    steps(group, [x, y, z], { size = 4, tiers = 3, rise = 0.5, inset = 0.4, colour = COLOURS.stone } = {}) {
      let top = y;
      for (let i = 0; i < tiers; i++) {
        const w = size - i * inset * 2;
        const m = add(group, new THREE.BoxGeometry(w, rise, w), i % 2 ? COLOURS.stoneDark : colour);
        m.position.set(x, top + rise / 2, z);
        top += rise;
      }
      return top;
    },
    /** A small votive stupa: a square base and a little dome. */
    votive(group, [x, z], s = 1, y = 0) {
      const base = add(group, new THREE.BoxGeometry(0.7 * s, 0.35 * s, 0.7 * s), COLOURS.stoneDark);
      base.position.set(x, y + 0.175 * s, z);
      const drum = add(group, new THREE.CylinderGeometry(0.24 * s, 0.26 * s, 0.18 * s, 16), COLOURS.stone, { curved: true, crease: 80 });
      drum.position.set(x, y + 0.44 * s, z);
      const d = add(group, new THREE.SphereGeometry(0.24 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), COLOURS.stone, { curved: true, crease: 80 });
      d.position.set(x, y + 0.53 * s, z);
    },
    /** A dark opening set into a wall: a window or a door, arched at the top. */
    opening(group, [w, h], [x, y, z], turn = 0) {
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0);
      shape.lineTo(-w / 2, h - w / 2);
      shape.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
      shape.lineTo(w / 2, 0);
      shape.lineTo(-w / 2, 0);
      const m = add(group, new THREE.ShapeGeometry(shape, 8), COLOURS.opening, { crease: 80 });
      m.position.set(x, y, z);
      m.rotation.y = turn;
      return m;
    },
    /** Still water, a flat pale sheet. */
    water(group, [w, d], [x, y, z]) {
      const m = add(group, new THREE.PlaneGeometry(w, d), COLOURS.water, { crease: 80 });
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      return m;
    },
    /** A flat patch of ground the model stands on. */
    ground(group, [w, d], [x, z] = [0, 0], colour = COLOURS.earth) {
      const m = this.box(group, [w, 0.3, d], [x, -0.3, z], colour);
      // what everything else is kept on (look.js)
      m.userData.ground = true;
      return m;
    },
    /** A run of low ruined wall through the points [x, z], as dug-up foundations. */
    wall(group, pts, h = 0.5, t = 0.3, colour = COLOURS.stone) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1];
        const [bx, bz] = pts[i];
        const len = Math.hypot(bx - ax, bz - az) + t;
        const m = add(group, new THREE.BoxGeometry(len, h, t), colour);
        m.position.set((ax + bx) / 2, h / 2, (az + bz) / 2);
        m.rotation.y = -Math.atan2(bz - az, bx - ax);
      }
    },
    /** A flight of stairs climbing `rise` to the far end, `turn` round from facing +z. */
    stairs(group, [x, y, z], { w = 1.2, rise = 1, run = 1.4, n = 5, turn = 0 } = {}) {
      const g = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const h = (rise * (i + 1)) / n;
        const m = add(g, new THREE.BoxGeometry(w, h, run / n), COLOURS.stoneDark);
        m.position.set(0, h / 2, run / 2 - (run * (i + 0.5)) / n);
      }
      g.position.set(x, y, z);
      g.rotation.y = turn;
      group.add(g);
      return g;
    },
    /** A steep four-sided mountain. */
    mountain(group, [x, z], r, h, turn = 0.3) {
      const m = add(group, new THREE.ConeGeometry(r, h, 4), COLOURS.mountain, { crease: 20 });
      m.position.set(x, h / 2, z);
      m.rotation.y = turn;
      return m;
    },
    /** A weathered boulder, lumpy all round. */
    rock(group, [x, y, z], [w, h, d], seed = 0) {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
        const k = 1 + 0.12 * Math.sin(px * 3.1 + seed) * Math.cos(pz * 2.7 + seed) + 0.06 * Math.sin(py * 4 + seed * 3);
        p.setXYZ(i, px * k, Math.max(py, -0.35) * k, pz * k);
      }
      g.computeVertexNormals();
      const m = add(group, g, COLOURS.mountain, { crease: 32 });
      m.scale.set(w, h, d);
      m.position.set(x, y + 0.35 * h, z);
      return m;
    },
    /** Battlements round the top of a round tower. */
    battlements(group, [x, y, z], r, n = 14, s = 0.35) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const m = add(group, new THREE.BoxGeometry(s, s, s * 0.7), COLOURS.stone);
        m.position.set(x + Math.sin(a) * r, y + s / 2, z + Math.cos(a) * r);
        m.rotation.y = a;
      }
    },
    /** A closed room: a solid block with a flat roof. */
    room(group, [w, h, d], [x, z], turn = 0, colour = COLOURS.stone) {
      const m = add(group, new THREE.BoxGeometry(w, h, d), colour);
      m.position.set(x, h / 2, z);
      m.rotation.y = turn;
      return m;
    },
    /** A round tree, or a tall cypress (`tall`), like the roadside ones. */
    tree(group, [x, z], size = 1, seed = 0, tall = false) {
      const t = new THREE.Group();
      const trunk = add(t, new THREE.CylinderGeometry(0.08 * size, 0.12 * size, 1.1 * size, 6), COLOURS.trunk);
      trunk.position.y = 0.55 * size;
      const crown = new THREE.IcosahedronGeometry(0.85 * size, 3);
      // a little lumpy, so no two crowns are the same
      const p = crown.attributes.position;
      // (by where each point is, so the faces meeting there move together)
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const k = 1 + 0.1 * Math.sin(x * 4.1 + seed) * Math.cos(z * 3.7 + seed * 2) + 0.05 * Math.sin(y * 5 + seed);
        p.setXYZ(i, x * k, y * k * 0.9, z * k);
      }
      crown.computeVertexNormals();
      // its outline only: no lines across its face
      const c = add(t, crown, COLOURS.leaf, { curved: true, crease: 90 });
      c.position.y = 1.5 * size;
      if (tall) {
        c.scale.set(0.5, 2, 0.5);
        c.position.y = 2.1 * size;
      }
      t.position.set(x, 0, z);
      // so one leaning over the ground's edge can be drawn back (look.js)
      t.userData.tree = true;
      group.add(t);
      return t;
    },
  };
}
