// The road's drawing surface on the graphics card. It takes the same drawing
// commands as a 2D canvas (the part of that the road uses), breaks every line
// and shape into triangles, and draws a whole frame in a few calls: Firefox
// draws a 2D canvas of thousands of pen lines on the main processor, which is
// what made the road stutter there.
import { Sink, bandInto, fillInto, flattenQuad, parseColor, strokeInto } from "./tess.js";

const VS = `#version 300 es
in vec2 pos;
in vec2 uv;
in vec4 col;
uniform vec2 size;
out vec2 vUv;
out vec4 vCol;
void main() {
  vUv = uv;
  vCol = col;
  vec2 c = pos / size * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 vUv;
in vec4 vCol;
uniform sampler2D tex;
uniform bool textured;
out vec4 o;
void main() {
  o = textured ? texture(tex, vUv) * vCol : vCol;
}`;

// words kept on the card, drawn once at about the size they're shown at
const TEXT_KEEP = 300;
const measure = document.createElement("canvas").getContext("2d");

class Gradient {
  constructor(x0, y0, x1, y1) {
    Object.assign(this, { x0, y0, x1, y1, stops: [] });
  }

  addColorStop(t, colour) {
    this.stops.push([t, parseColor(colour)]);
    this.stops.sort((a, b) => a[0] - b[0]);
  }

  /** The colour at a point of the canvas's own space. */
  at(x, y) {
    const dx = this.x1 - this.x0;
    const dy = this.y1 - this.y0;
    const t = ((x - this.x0) * dx + (y - this.y0) * dy) / (dx * dx + dy * dy || 1);
    const { stops } = this;
    if (!stops.length) return [0, 0, 0, 0];
    if (t <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      const [t1, c1] = stops[i];
      if (t <= t1) {
        const [t0, c0] = stops[i - 1];
        const k = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
        return c0.map((v, j) => v + (c1[j] - v) * k);
      }
    }
    return stops.at(-1)[1];
  }
}

/** A drawing surface on the graphics card, or null where there isn't one. */
export function createGLContext(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    premultipliedAlpha: true,
    alpha: true,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "pos");
  gl.bindAttribLocation(program, 1, "uv");
  gl.bindAttribLocation(program, 2, "col");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const at = {
    size: gl.getUniformLocation(program, "size"),
    tex: gl.getUniformLocation(program, "tex"),
    textured: gl.getUniformLocation(program, "textured"),
  };
  const posBuffer = gl.createBuffer();
  const colBuffer = gl.createBuffer();
  const uvBuffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  // the frame being built: each corner's place (in the sink), its colour and,
  // for pictures, where in the picture it is
  const geo = new Sink(1 << 18);
  let cap = 1 << 17;
  let col = new Uint8Array(cap * 4);
  let uv = new Float32Array(cap * 2);
  let batches = [];
  const corners = () => geo.n / 2;
  // keeps the colours (and picture places) as long as the corners
  const grow = () => {
    const need = corners();
    if (need <= cap) return;
    while (need > cap) cap *= 2;
    const c = new Uint8Array(cap * 4);
    c.set(col);
    col = c;
    const u = new Float32Array(cap * 2);
    u.set(uv);
    uv = u;
  };
  const batchFor = (blend, tex) => {
    const last = batches.at(-1);
    if (last && last.blend === blend && last.tex === tex) return;
    batches.push({ start: corners(), blend, tex });
  };

  const textures = new Map();
  const textureOf = (source) => {
    let t = textures.get(source);
    const version = source.version;
    if (t && t.version === version) return t;
    if (!t) {
      t = { tex: gl.createTexture() };
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textures.set(source, t);
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    t.version = version;
    t.w = source.width || source.naturalWidth;
    t.h = source.height || source.naturalHeight;
    return t;
  };

  const words = new Map();
  const forgetWords = () => {
    for (const { canvas: c } of words.values()) {
      const t = textures.get(c);
      if (t) gl.deleteTexture(t.tex);
      textures.delete(c);
    }
    words.clear();
  };
  // a face that arrives late is drawn again in it
  document.fonts?.addEventListener?.("loadingdone", forgetWords);

  const ctx = {
    canvas,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    imageSmoothingQuality: "low",
    filter: "none",
    // set while filling a band (see bandInto)
    band: false,
  };
  let m = [1, 0, 0, 1, 0, 0];
  let scale = 1;
  const stack = [];
  // the path: each piece a list of points on the canvas, and whether it's closed
  let path = [];
  let piece = null;
  const X = (x, y) => m[0] * x + m[2] * y + m[4];
  const Y = (x, y) => m[1] * x + m[3] * y + m[5];
  const blend = () => (ctx.globalCompositeOperation === "multiply" ? "multiply" : "normal");

  /** Colours the corners added since `from`, in one colour or by a gradient. */
  const paint = (from, style, alpha) => {
    const to = corners();
    if (to <= from) return;
    grow();
    const gradient = style instanceof Gradient ? style : null;
    let [r, g, b, a] = gradient ? [0, 0, 0, 0] : parseColor(style);
    for (let v = from; v < to; v++) {
      if (gradient) [r, g, b, a] = gradient.at(geo.a[v * 2], geo.a[v * 2 + 1]);
      const k = a * alpha;
      col[v * 4] = r * k;
      col[v * 4 + 1] = g * k;
      col[v * 4 + 2] = b * k;
      col[v * 4 + 3] = k * 255;
    }
  };

  /** Adds a textured box, corners on the canvas and in the texture (0 to 1). */
  const quad = (tex, [x0, y0, x1, y1], [u0, v0, u1, v1], alpha) => {
    batchFor(blend(), tex);
    const from = corners();
    geo.tri(X(x0, y0), Y(x0, y0), X(x1, y0), Y(x1, y0), X(x0, y1), Y(x0, y1));
    geo.tri(X(x1, y0), Y(x1, y0), X(x1, y1), Y(x1, y1), X(x0, y1), Y(x0, y1));
    grow();
    uv.set([u0, v0, u1, v0, u0, v1, u1, v0, u1, v1, u0, v1], from * 2);
    const k = Math.max(0, Math.min(1, alpha)) * 255;
    for (let v = from; v < from + 6; v++) col.set([k, k, k, k], v * 4);
  };

  const fontSize = () => parseFloat(/([\d.]+)px/.exec(ctx.font)?.[1] ?? "10");
  const fontFace = () => ctx.font.replace(/^.*?[\d.]+px\s*/, "");

  /** Words, drawn once onto a canvas of their own and kept on the card. */
  const text = (mode, str, x, y) => {
    const size = fontSize() * scale;
    if (!str || size <= 0) return;
    // drawn at a few sizes only, each about an eighth apart, and scaled to fit
    const R = Math.max(8, 2 ** (Math.ceil(Math.log2(size) * 6) / 6));
    const style = mode === "fill" ? ctx.fillStyle : ctx.strokeStyle;
    const [r, g, b, a] = parseColor(style);
    const line = mode === "stroke" ? (ctx.lineWidth * R) / fontSize() : 0;
    const key = `${mode}|${R}|${fontFace()}|${ctx.textAlign}|${ctx.textBaseline}|${r},${g},${b}|${line}|${str}`;
    let word = words.get(key);
    if (word) {
      words.delete(key);
      words.set(key, word);
    } else {
      const c = document.createElement("canvas");
      const tctx = c.getContext("2d");
      const font = `${R}px ${fontFace()}`;
      tctx.font = font;
      const W = tctx.measureText(str).width;
      const pad = Math.ceil(R * 0.3 + line);
      const ax = pad + (ctx.textAlign === "center" ? W / 2 : ctx.textAlign === "right" || ctx.textAlign === "end" ? W : 0);
      const ay = pad + R * 1.1;
      c.width = Math.ceil(W + pad * 2);
      c.height = Math.ceil(ay + R * 0.9 + pad);
      tctx.font = font;
      tctx.textAlign = ctx.textAlign;
      tctx.textBaseline = ctx.textBaseline;
      if (mode === "fill") {
        tctx.fillStyle = `rgb(${r},${g},${b})`;
        tctx.fillText(str, ax, ay);
      } else {
        tctx.lineWidth = line;
        tctx.lineJoin = ctx.lineJoin;
        tctx.strokeStyle = `rgb(${r},${g},${b})`;
        tctx.strokeText(str, ax, ay);
      }
      word = { canvas: c, ax, ay };
      words.set(key, word);
      if (words.size > TEXT_KEEP) {
        const [oldest, gone] = words.entries().next().value;
        words.delete(oldest);
        const t = textures.get(gone.canvas);
        if (t) gl.deleteTexture(t.tex);
        textures.delete(gone.canvas);
      }
    }
    const t = textureOf(word.canvas);
    // back into the canvas's own units, where the box is placed
    const k = size / R / scale;
    const x0 = x - word.ax * k;
    const y0 = y - word.ay * k;
    quad(t.tex, [x0, y0, x0 + t.w * k, y0 + t.h * k], [0, 0, 1, 1], a * ctx.globalAlpha);
  };

  Object.assign(ctx, {
    setTransform(a, b, c, d, e, f) {
      m = [a, b, c, d, e, f];
      scale = Math.sqrt(Math.abs(a * d - b * c)) || 1;
    },
    save() {
      stack.push({ m, scale, alpha: ctx.globalAlpha, op: ctx.globalCompositeOperation });
    },
    restore() {
      const s = stack.pop();
      if (!s) return;
      ({ m, scale } = s);
      ctx.globalAlpha = s.alpha;
      ctx.globalCompositeOperation = s.op;
    },
    beginPath() {
      path = [];
      piece = null;
    },
    moveTo(x, y) {
      piece = { pts: [X(x, y), Y(x, y)], closed: false };
      path.push(piece);
    },
    lineTo(x, y) {
      if (!piece) return ctx.moveTo(x, y);
      piece.pts.push(X(x, y), Y(x, y));
    },
    quadraticCurveTo(cx, cy, x, y) {
      if (!piece) ctx.moveTo(cx, cy);
      const p = piece.pts;
      flattenQuad(p, p.at(-2), p.at(-1), X(cx, cy), Y(cx, cy), X(x, y), Y(x, y));
    },
    closePath() {
      if (piece) piece.closed = true;
    },
    rect(x, y, w, h) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    },
    stroke() {
      let width = ctx.lineWidth * scale;
      let alpha = ctx.globalAlpha;
      // under a pixel wide, a line is drawn a pixel wide and fainter, as a
      // 2D canvas does
      if (width < 1) {
        alpha *= width;
        width = 1;
      }
      batchFor(blend(), null);
      const from = corners();
      for (const p of path) strokeInto(geo, p.pts, width, p.closed);
      paint(from, ctx.strokeStyle, alpha);
    },
    fill() {
      batchFor(blend(), null);
      const from = corners();
      for (const p of path) (ctx.band ? bandInto : fillInto)(geo, p.pts);
      paint(from, ctx.fillStyle, ctx.globalAlpha);
    },
    fillRect(x, y, w, h) {
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.fill();
    },
    clearRect(x, y, w, h) {
      // only ever the whole canvas, at the start of a frame
      if (x <= 0 && y <= 0 && X(x + w, y + h) >= canvas.width - 1 && Y(x + w, y + h) >= canvas.height - 1) {
        geo.n = 0;
        batches = [];
      }
    },
    createLinearGradient(x0, y0, x1, y1) {
      return new Gradient(X(x0, y0), Y(x0, y0), X(x1, y1), Y(x1, y1));
    },
    measureText(str) {
      measure.font = ctx.font;
      return measure.measureText(str);
    },
    fillText(str, x, y) {
      text("fill", str, x, y);
    },
    strokeText(str, x, y) {
      text("stroke", str, x, y);
    },
    drawImage(source, ...args) {
      const t = textureOf(source);
      let [sx, sy, sw, sh] = [0, 0, t.w, t.h];
      let dx;
      let dy;
      let dw;
      let dh;
      if (args.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args;
      else if (args.length === 4) [dx, dy, dw, dh] = args;
      else [dx, dy, dw, dh] = [args[0], args[1], t.w, t.h];
      quad(
        t.tex,
        [dx, dy, dx + dw, dy + dh],
        [sx / t.w, sy / t.h, (sx + sw) / t.w, (sy + sh) / t.h],
        ctx.globalAlpha,
      );
    },
    /** Draws everything since the canvas was last cleared. */
    flush() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const count = corners();
      if (!count) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform1i(at.tex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, geo.a.subarray(0, count * 2), gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, uv.subarray(0, count * 2), gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, col.subarray(0, count * 4), gl.STREAM_DRAW);
      gl.enable(gl.BLEND);
      batches.forEach((batch, i) => {
        const end = batches[i + 1]?.start ?? count;
        if (end <= batch.start) return;
        if (batch.blend === "multiply")
          gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1i(at.textured, batch.tex ? 1 : 0);
        if (batch.tex) gl.bindTexture(gl.TEXTURE_2D, batch.tex);
        gl.drawArrays(gl.TRIANGLES, batch.start, end - batch.start);
      });
    },
    isGL: true,
  });
  return ctx;
}
