import { useEffect, useRef } from "react";
import { BEND, bendPlace, bendSource } from "../road/bend";

// The map as seen on a curved screen. The real map stays on the page, laid
// out and animated as ever but drawn invisibly; every frame this copies what
// it shows (the meadow's drawings, the grey roads, each route's art and its
// clips) onto a canvas of its own, flat, then draws that through the curve.
// The dots and pins stay on the page and are moved to where their spot shows.

const SHEET = "/map-drawings.png";
// how long the curve takes to flatten as a route goes to the corner, and back
const EASE_MS = 700;

const QUAD_VS = `#version 300 es
in vec2 corner;
uniform mat3 toLens;
uniform mat3 toGroup;
uniform vec4 rect;
uniform vec2 lens;
out vec2 uv;
out vec2 local;
void main() {
  vec2 p = rect.xy + corner * rect.zw;
  vec3 s = toLens * vec3(p, 1.0);
  local = (toGroup * vec3(p, 1.0)).xy;
  uv = corner;
  vec2 c = s.xy / lens * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;

// the intro's sweep: linear-gradient(100deg, #000 reveal-14%, transparent reveal)
const QUAD_FS = `#version 300 es
precision mediump float;
in vec2 uv;
in vec2 local;
uniform sampler2D tex;
uniform float alpha;
uniform vec4 mask;
out vec4 o;
void main() {
  float m = 1.0;
  if (mask.w > 0.0) {
    vec2 dir = vec2(0.98481, 0.17365);
    float len = mask.y * dir.x + mask.z * dir.y;
    float t = 0.5 + dot(local - mask.yz * 0.5, dir) / len;
    m = clamp((mask.x - t) / 0.14, 0.0, 1.0);
  }
  o = texture(tex, uv) * alpha * m;
}`;

const BEND_VS = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0); }`;

const BEND_FS = `#version 300 es
precision highp float;
uniform sampler2D map;
uniform vec2 size;
uniform vec3 curve;
uniform float k;
uniform float haze;
out vec4 o;
// a CSS radial-gradient's stops, colours premultiplied
vec4 stop(float t, float a, float b, vec4 from, vec4 to) {
  return mix(from, to, clamp((t - a) / (b - a), 0.0, 1.0));
}
vec4 pre(vec3 rgb, float a) { return vec4(rgb / 255.0 * a, a); }
// the haze toward the horizon (as .map-lens::after drew it, flat): a pale
// veil, and over it the paper darkening a little toward the edge
vec4 hazeAt(vec2 p) {
  float tv = length((p - vec2(0.5, 0.46)) / vec2(0.72, 0.78));
  vec4 v1 = pre(vec3(255.0, 254.0, 248.0), 0.3);
  vec4 veil = tv < 0.78 ? stop(tv, 0.58, 0.78, vec4(0.0), v1)
    : stop(tv, 0.78, 1.0, v1, pre(vec3(255.0, 253.0, 246.0), 0.45));
  float tr = length((p - vec2(0.5, 0.46)) / vec2(0.78, 0.84));
  vec4 r1 = pre(vec3(130.0, 90.0, 54.0), 0.06);
  vec4 r2 = pre(vec3(115.0, 78.0, 44.0), 0.16);
  vec4 rim = tr < 0.8 ? stop(tr, 0.66, 0.8, vec4(0.0), r1)
    : tr < 0.92 ? stop(tr, 0.8, 0.92, r1, r2)
    : stop(tr, 0.92, 1.0, r2, pre(vec3(100.0, 66.0, 36.0), 0.26));
  return rim + veil * (1.0 - rim.a);
}
void main() {
  vec2 d = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size * 2.0 - 1.0;
  float a = curve.x, b = curve.y, e = curve.z;
  vec2 s = vec2(
    d.x * (1.0 + e * d.x * d.x + a * d.y * d.y),
    d.y * (1.0 + e * d.y * d.y + b * d.x * d.x)
  ) / (1.0 + e);
  // how far inside the map's edge, in device pixels
  vec2 gap = (1.0 - abs(s)) * size * 0.5;
  float inside = min(gap.x, gap.y);
  vec4 m = texture(map, vec2(s.x * 0.5 + 0.5, 0.5 - s.y * 0.5));
  vec4 h = hazeAt(gl_FragCoord.xy * vec2(1.0, -1.0) / size + vec2(0.0, 1.0)) * haze;
  vec4 lit = h + m * (1.0 - h.a);
  // past the map's curved edge, just the paper
  float keep = k > 0.001 ? smoothstep(-0.75, 0.75, inside) : 1.0;
  o = lit * keep;
}`;

function compile(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  const at = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    at[name] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

/** An element's own box carried onto `root`'s, through every transform between. */
function chain(el, root) {
  let m = new DOMMatrix();
  let alpha = 1;
  for (let n = el; n && n !== root; n = n.offsetParent) {
    const cs = getComputedStyle(n);
    alpha *= parseFloat(cs.opacity);
    const local = new DOMMatrix().translateSelf(n.offsetLeft, n.offsetTop);
    if (cs.transform !== "none") {
      const [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat);
      local.translateSelf(ox, oy).multiplySelf(new DOMMatrix(cs.transform)).translateSelf(-ox, -oy);
    }
    m = local.multiply(m);
  }
  return { m, alpha };
}

const mat3 = (m) => new Float32Array([m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1]);
const px = (v) => parseFloat(v) || 0;

/** The meadow's drawings, painted once onto a canvas of their own. */
function paintMeadow(meadow, sheet, res) {
  const spans = [...meadow.querySelectorAll(".map-drawing")];
  if (!spans.length) return null;
  const boxes = spans.map((s) => {
    const [bx, by] = s.style.backgroundPosition.split(" ").map(px);
    const [bw, bh] = s.style.backgroundSize.split(" ").map(px);
    return { x: px(s.style.left), y: px(s.style.top), w: px(s.style.width), h: px(s.style.height), bx, by, bw, bh };
  });
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  const scale = Math.min(res, 4096 / Math.max(x1 - x0, y1 - y0));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((x1 - x0) * scale);
  canvas.height = Math.ceil((y1 - y0) * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.translate(-x0, -y0);
  for (const b of boxes) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    ctx.drawImage(sheet, b.x + b.bx, b.y + b.by, b.bw, b.bh);
    ctx.restore();
  }
  return { canvas, rect: [x0, y0, x1 - x0, y1 - y0] };
}

/**
 * The curved map. `pathsRef` is the map's own layer; `bendRef` gets an
 * `unbend(clientX, clientY)` that finds the flat spot under a point of the
 * screen; `flat` straightens the curve (while a route is in the corner).
 * `onBent` says whether the curve could be drawn at all.
 */
function BentMap({ pathsRef, bendRef, flat, onBent }) {
  const canvasRef = useRef(null);
  const flatRef = useRef(flat);
  flatRef.current = flat;

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) return undefined;
    let quad;
    let bend;
    try {
      quad = compile(gl, QUAD_VS, QUAD_FS);
      bend = compile(gl, BEND_VS, BEND_FS);
    } catch (error) {
      console.warn(error);
      return undefined;
    }
    const lens = canvas.parentElement;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const texture = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    // one texture for each thing drawn, and what it last held
    const textures = new Map();
    const textureFor = (el) => {
      let t = textures.get(el);
      if (!t) textures.set(el, (t = { tex: texture(), key: null }));
      return t;
    };
    const upload = (t, source, key) => {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      if (key !== undefined && key === t.key) return true;
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } catch {
        return false;
      }
      t.key = key;
      return true;
    };

    const target = texture();
    const fb = gl.createFramebuffer();
    let [fw, fh] = [0, 0];

    const sheet = new Image();
    sheet.src = SHEET;
    let meadowArt = null;
    let meadowKey = "";

    let k = flatRef.current ? 0 : 1;
    // eased, as drawn
    let eased = k;
    let last = performance.now();
    const placed = new WeakMap();
    let size = { w: 1, h: 1 };

    if (bendRef)
      bendRef.current = {
        unbend(cx, cy) {
          const r = lens.getBoundingClientRect();
          if (!r.width || eased < 0.001) return [cx, cy];
          const d = [((cx - r.left) / r.width) * 2 - 1, ((cy - r.top) / r.height) * 2 - 1];
          const [sx, sy] = bendSource(d, eased);
          return [r.left + ((sx + 1) / 2) * r.width, r.top + ((sy + 1) / 2) * r.height];
        },
      };

    const drawQuad = (source, el, rect, toLens, alpha, toGroup, mask, key) => {
      if (alpha <= 0.001) return;
      const t = textureFor(el);
      if (!upload(t, source, key)) return;
      gl.uniformMatrix3fv(quad.at.toLens, false, mat3(toLens));
      gl.uniformMatrix3fv(quad.at.toGroup, false, mat3(toGroup ?? toLens));
      gl.uniform4fv(quad.at.rect, rect);
      gl.uniform1f(quad.at.alpha, alpha);
      gl.uniform4fv(quad.at.mask, mask ?? [0, 0, 0, 0]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // the dots and pins, each moved to where its spot of the map now shows
    const placeMarks = (paths, toLens) => {
      const inv = toLens.inverse();
      for (const el of paths.querySelectorAll("[data-bx]")) {
        const x = +el.dataset.bx;
        const y = +el.dataset.by;
        const s = toLens.transformPoint(new DOMPoint(x, y));
        const [dx, dy] = bendPlace([(s.x / size.w) * 2 - 1, (s.y / size.h) * 2 - 1], eased);
        const sx = ((dx + 1) / 2) * size.w - s.x;
        const sy = ((dy + 1) / 2) * size.h - s.y;
        const lx = inv.a * sx + inv.c * sy;
        const ly = inv.b * sx + inv.d * sy;
        const value = Math.abs(lx) + Math.abs(ly) < 0.05 ? "" : `${lx.toFixed(2)}px ${ly.toFixed(2)}px`;
        if (placed.get(el) !== value) {
          el.style.translate = value;
          placed.set(el, value);
        }
      }
    };

    let request = 0;
    let lastPaths = null;
    const frame = (now) => {
      request = requestAnimationFrame(frame);
      const paths = pathsRef.current;
      if (!paths || document.hidden) return;
      lastPaths = paths;
      const step = (now - last) / EASE_MS;
      last = now;
      k = flatRef.current ? Math.max(0, k - step) : Math.min(1, k + step);
      eased = k * k * (3 - 2 * k);

      const w = lens.clientWidth;
      const h = lens.clientHeight;
      if (!w || !h) return;
      size = { w, h };
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      if (fw !== cw || fh !== ch) {
        [fw, fh] = [cw, ch];
        gl.bindTexture(gl.TEXTURE_2D, target);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      }

      // the flat map
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, cw, ch);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(quad.program);
      gl.uniform2f(quad.at.lens, w, h);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(quad.at.tex, 0);

      const meadow = paths.querySelector(".map-meadow");
      if (meadow && sheet.complete && sheet.naturalWidth) {
        const { m, alpha } = chain(meadow, lens);
        const spans = meadow.children;
        const key = `${spans.length}|${spans[0]?.style.cssText}|${spans[spans.length - 1]?.style.cssText}|${dpr}`;
        if (key !== meadowKey) {
          meadowKey = key;
          meadowArt = paintMeadow(meadow, sheet, Math.hypot(m.a, m.b) * dpr * 2);
        }
        if (meadowArt) drawQuad(meadowArt.canvas, meadow, meadowArt.rect, m, alpha, null, null, meadowArt);
      }

      const links = paths.querySelector(".map-links");
      if (links) {
        const { m, alpha } = chain(links, lens);
        drawQuad(links, links, [0, 0, links.offsetWidth, links.offsetHeight], m, alpha, null, null, links.drawn ?? 0);
      }

      const box = paths.parentElement.parentElement.parentElement;
      const sweeping = box.classList.contains("is-hold") || box.classList.contains("is-draw");
      for (const group of paths.querySelectorAll(".map-path-group")) {
        const g = chain(group, lens);
        const reveal = parseFloat(getComputedStyle(group).getPropertyValue("--route-reveal")) / 100;
        const mask = sweeping ? [Number.isNaN(reveal) ? -0.15 : reveal, group.offsetWidth, group.offsetHeight, 1] : null;
        for (const el of group.querySelectorAll(".map-path")) {
          const own = chain(el, group);
          const alpha = own.alpha * g.alpha;
          const rect = [0, 0, el.offsetWidth, el.offsetHeight];
          if (el.tagName === "VIDEO") {
            if (el.readyState < 2 || alpha <= 0.001) continue;
            drawQuad(el, el, rect, g.m.multiply(own.m), alpha, own.m, mask);
          } else if (el.complete && el.naturalWidth) {
            drawQuad(el, el, rect, g.m.multiply(own.m), alpha, own.m, mask, el.currentSrc);
          }
        }
      }

      placeMarks(paths, chain(paths, lens).m);

      // and through the curve
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cw, ch);
      gl.disable(gl.BLEND);
      gl.useProgram(bend.program);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.uniform1i(bend.at.map, 0);
      gl.uniform2f(bend.at.size, cw, ch);
      gl.uniform3f(bend.at.curve, BEND.across * eased, BEND.down * eased, BEND.crowd * eased);
      gl.uniform1f(bend.at.k, eased);
      gl.uniform1f(bend.at.haze, parseFloat(getComputedStyle(lens, "::after").opacity) || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const lost = (e) => {
      e.preventDefault();
      onBent(false);
    };
    canvas.addEventListener("webglcontextlost", lost);
    onBent(true);
    request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      canvas.removeEventListener("webglcontextlost", lost);
      if (bendRef) bendRef.current = null;
      lastPaths?.querySelectorAll("[data-bx]").forEach((el) => {
        el.style.translate = "";
      });
      onBent(false);
    };
  }, [pathsRef, bendRef, onBent]);

  return <canvas ref={canvasRef} className="map-bend" aria-hidden="true" />;
}

export default BentMap;
