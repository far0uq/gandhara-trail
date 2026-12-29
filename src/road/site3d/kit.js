// SPIKE: the shared look of the 3D site models - cream stone, a warm wash in
// the shade, the route's ink for every line - and the few parts they're
// built from.
import * as THREE from "three";

// cream lit, a warm wash half-lit, a brown shadow: three flat tones, like the
// drawings' paper, wash and shading
const ramp = (() => {
  const data = new Uint8Array([196, 188, 178, 255, 228, 224, 218, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

export const COLOURS = {
  stone: "#efe3c9",
  stoneDark: "#dcc8a2",
  earth: "#f8f0dc",
  path: "#efdfb8",
  ruin: "#8a5a34",
  leaf: "#f1e2b4",
  trunk: "#8a6440",
};

const paint = (colour) => new THREE.MeshToonMaterial({ color: colour, gradientMap: ramp });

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
    fragmentShader: `uniform vec3 ink; void main() { gl_FragColor = vec4(ink, 1.0); }`,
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
    tree(group, [x, z], size = 1, seed = 0) {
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
      t.position.set(x, 0, z);
      group.add(t);
      return t;
    },
  };
}
