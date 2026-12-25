import { MAX_PIECES, type CutEvent, type Sim } from "./sim";

/**
 * Draws the pieces as one soft solid, ray-marched in a fragment shader with
 * an orthographic camera. The cursor is the light. Everything the shader
 * receives is in CSS pixels, y down, matching the simulation.
 *
 * The pieces travel in one uniform buffer. Every pixel first picks out the
 * few pieces that can reach it and marches only those.
 */

/** buffer rows of MAX_PIECES vec4s: ball, stretch, face, face, lean, then the bonds four to a vec4 */
const BOND_ROW = 5;
const ROWS = BOND_ROW + MAX_PIECES / 4;

/** side of the block of random values; the grain repeats beyond it, too far apart to notice */
const GRAIN = 128;

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
#define MAX ${MAX_PIECES}
#define NEAR 10
#define MAXSEG 40
#define GRAIN ${GRAIN}.0
uniform sampler3D u_grain;  // random values the concrete is made from
uniform vec2 u_res;
uniform float u_dpr;
uniform float u_spin;       // radians turned so far
uniform int u_count;
layout(std140) uniform Pieces {
  vec4 u_ball[MAX];   // centre x, y, radius, softness of the first face's edge
  vec4 u_shape[MAX];  // the 2x2 that undoes the stretch (xx, xy, yy), softness of the second
  vec4 u_faceA[MAX];  // outward normal and distance of each flat face
  vec4 u_faceB[MAX];
  vec4 u_lean[MAX];   // unit direction toward the cursor, bulge
  vec4 u_bond[MAX * MAX / 4]; // how freely each pair may flow together
};
uniform float u_k;         // how far apart two surfaces start to flow together
uniform float u_zmax;
uniform vec3 u_light;      // direction to the lamp
uniform float u_open;      // 1 once a piece has swollen to fill the screen
uniform vec3 u_mouse;      // cursor x, y, and how present it is (0..1)
uniform vec4 u_flareA;     // the last cut line: ax, ay, bx, by
uniform float u_flareS;    // and how bright it still flares (0..1)
uniform vec4 u_seg[MAXSEG]; // the initials: rounded strokes from (x, y) to (z, w)
uniform int u_segCount;
uniform float u_segR;       // their half-thickness
uniform float u_form;       // 0 = pieces, 1 = the crisp letters
uniform vec4 u_read;        // the sentence lying over the blob: centre, half size
uniform float u_readOn;
out vec4 outColor;

// the dot field behind the blob: faint pips that wake near the cursor and flare along a cut
vec3 field(vec2 px) {
  const float sp = 22.0;
  vec2 f = fract(px / sp) - 0.5;
  float pip = smoothstep(1.35, 0.35, length(f) * sp);
  float halo = u_mouse.z * exp(-pow(length(px - u_mouse.xy) / 150.0, 2.0)) * 0.5;
  vec2 pa = px - u_flareA.xy;
  vec2 ba = u_flareA.zw - u_flareA.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1.0), 0.0, 1.0);
  float flare = u_flareS * exp(-pow(length(pa - ba * h) / 70.0, 2.0)) * 0.6;
  // grey at rest; the cursor's halo and a cut's flare light them violet
  const vec3 violet = vec3(0.58, 0.2, 1.0);
  return pip * (vec3(0.05) + violet * (halo + flare) * 1.25) * (1.0 - u_open);
}

// a rounded stroke: distance to the segment, minus its half-thickness
float stroke(vec3 p, vec4 s) {
  vec2 pa = p.xy - s.xy;
  vec2 ba = s.zw - s.xy;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-3), 0.0, 1.0);
  return length(vec3(pa - ba * h, p.z)) - u_segR;
}

float letters(vec3 p) {
  // a smooth union: joins swell together like poured clay instead of meeting at a seam
  float k = u_segR * 0.7;
  float d = 1e6;
  for (int i = 0; i < MAXSEG; i++) {
    if (i >= u_segCount) break;
    float e = stroke(p, u_seg[i]);
    float h = clamp(0.5 + 0.5 * (e - d) / k, 0.0, 1.0);
    d = mix(e, d, h) - k * h * (1.0 - h);
  }
  return d;
}

float pieces(vec3 p);

float map(vec3 p) {
  float b = pieces(p);
  // mixing distances melts the pieces into the letters
  return u_form > 0.001 ? mix(b, letters(p), u_form) : b;
}

// the pieces within reach of this pixel
int gN = 0;
int gId[NEAR];
float gTop = 0.0;    // no surface at this pixel stands higher than this
bool gApart = false; // true when any pair here was cut too recently to flow together

float bond(int i, int j) {
  return u_bond[(j / 4) * MAX + i][j % 4];
}

float smax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}

vec3 unstretch(int i, vec3 q) {
  vec4 m = u_shape[i];
  return vec3(m.x * q.x + m.y * q.y, m.y * q.x + m.z * q.y, q.z);
}

float piece(int i, vec3 p) {
  vec3 q = p - vec3(u_ball[i].xy, 0.0);
  vec3 u = unstretch(i, q);
  float k0 = max(length(u), 1e-3);
  // distance to a stretched ball, exact where it matters: at the surface
  float d = (k0 - u_ball[i].z) * k0 / max(length(unstretch(i, u)), 1e-3);
  if (u_lean[i].w > 0.01) {
    // the side facing the cursor swells a little, as if the blob were looking at you
    float c = max(0.0, dot(u, u_lean[i].xyz) / k0);
    d -= u_lean[i].w * c * c * c;
  }
  if (u_ball[i].w > 0.0) d = smax(d, dot(q, u_faceA[i].xyz) - u_faceA[i].w, u_ball[i].w);
  if (u_shape[i].w > 0.0) d = smax(d, dot(q, u_faceB[i].xyz) - u_faceB[i].w, u_shape[i].w);
  return d;
}

float pieces(vec3 p) {
  if (gN == 0) return 1e5;
  if (gN == 1) return piece(gId[0], p);
  float d[NEAR];
  float m = 1e6;
  for (int i = 0; i < gN; i++) {
    d[i] = piece(gId[i], p);
    m = min(m, d[i]);
  }
  float k = u_k;
  float s = 0.0;
  if (gApart) {
    // how freely the surfaces meeting right here may flow together
    float num = 0.0, den = 1e-9;
    for (int i = 0; i < gN; i++)
      for (int j = i + 1; j < gN; j++) {
        float w = exp(-(d[i] + d[j] - 2.0 * m) / u_k);
        num += w * bond(gId[i], gId[j]);
        den += w;
      }
    k *= clamp(num / den, 0.03, 1.0);
  }
  for (int i = 0; i < gN; i++) s += exp(-(d[i] - m) / k);
  return m - k * log(s);
}

// Pick out the pieces that can touch this pixel. Returns how close the nearest comes.
float gather(vec2 px) {
  float near = 1e6;
  for (int i = 0; i < MAX; i++) {
    if (i >= u_count || gN >= NEAR) break;
    vec4 shape = u_shape[i];
    // furthest the stretch can throw the surface: the inverse of its tightest axis
    float mid = (shape.x + shape.z) * 0.5;
    float grow = 1.0 / max(mid - length(vec2((shape.x - shape.z) * 0.5, shape.y)), 0.2);
    float wide = max(u_ball[i].z, 0.0) * grow + u_lean[i].w;
    vec2 off = px - u_ball[i].xy;
    float reach = length(off) - wide;
    near = min(near, reach);
    if (reach > u_k * 5.0) continue;
    for (int j = 0; j < gN; j++) if (bond(gId[j], i) < 1.0) gApart = true;
    // room for the swell where surfaces flow together
    wide += u_k * 1.5;
    gTop = max(gTop, sqrt(max(wide * wide - dot(off, off), 0.0)));
    gId[gN++] = i;
  }
  return near;
}

vec3 normalAt(vec3 p) {
  const vec2 e = vec2(0.8, -0.8);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

// smooth value noise in 3D, looked up in a block of random values
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return textureLod(u_grain, (i + f + 0.5) / GRAIN, 0.0).r;
}

// A point in one piece's own frame, turned over time, so the texture is
// painted on the ball and travels with it as it spins.
vec3 frame(int i, vec3 p) {
  vec3 v = unstretch(i, p - vec3(u_ball[i].xy, 0.0));
  // turn about the upright axis so the near face travels left to right
  float c = cos(u_spin), s = sin(u_spin);
  return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}

// turns the grain off the noise's own grid, which would show as tiny squares
const mat3 ASKEW = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);

// Cast concrete: sand-sized speckle, coarser aggregate, a few dark pits, and
// a faint cloudiness from the pour. Grains are never finer than the screen can
// hold steady; "fine" fades the smallest where the surface turns away.
float concrete(vec3 q, float fine) {
  vec3 g = ASKEW * q;
  float cell = max(1.15, 2.1 / u_dpr);
  // steepened, so each grain has an edge instead of a blur
  float sand = smoothstep(0.22, 0.78, noise(g / cell)) - 0.5;
  float stone = smoothstep(0.15, 0.85, noise(g / 2.7 + 11.0)) - 0.5;
  float cloud = noise(q / 26.0) - 0.5;
  float pit = smoothstep(0.74, 0.9, noise(g / 2.3 + 19.0));
  return sand * 0.4 * fine + stone * 0.24 + cloud * 0.16 - pit * 0.22 * fine;
}

// The concrete where pieces run together: each is painted in its own frame and
// the two nearest are cross-faded, so nothing smears through a neck.
float paint(vec3 p, float fine) {
  int i0 = -1, i1 = -1;
  float d0 = 1e6, d1 = 1e6;
  for (int n = 0; n < gN; n++) {
    float d = gN == 1 ? 0.0 : piece(gId[n], p);
    if (d < d0) { d1 = d0; i1 = i0; d0 = d; i0 = gId[n]; }
    else if (d < d1) { d1 = d; i1 = gId[n]; }
  }
  // the letters have no piece of their own to be painted on
  if (i0 < 0) return concrete(p, fine);
  float c = concrete(frame(i0, p), fine);
  float w = i1 < 0 ? 0.0 : 1.0 / (1.0 + exp((d1 - d0) / (u_k * 0.35)));
  if (w > 0.01) c = mix(c, concrete(frame(i1, p), fine), w);
  if (u_form > 0.01) c = mix(c, concrete(p, fine), u_form);
  return c;
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;

  // cheap reject: nothing to march far outside every piece
  float near = gather(px) - u_k * 1.5;
  if (u_form > 0.001) near = min(near, letters(vec3(px, 0.0)) - 2.0);
  vec3 bg = field(px);
  if (near > 2.0) { outColor = vec4(bg, 1.0); return; }

  vec3 ro = vec3(px, u_zmax);
  // skip the empty space above the highest the surface could be
  float t = u_form > 0.001 ? 0.0 : max(u_zmax - gTop - 1.0, 0.0);
  float minD = 1e6;
  vec3 closest = ro;
  bool hit = false;
  for (int i = 0; i < 44; i++) {
    vec3 p = ro - vec3(0.0, 0.0, t);
    float d = map(p);
    if (d < minD) { minD = d; closest = p; }
    if (d < 0.25) { hit = true; closest = p; break; }
    t += d * 0.9;
    // every piece sits level with the page, so past it a ray only gets further away
    if (t > u_zmax * 1.2) break;
  }

  float cover = hit ? 1.0 : smoothstep(1.3, 0.0, minD);
  if (cover <= 0.0) { outColor = vec4(bg, 1.0); return; }

  vec3 n = normalAt(closest);
  // settle exactly onto the surface, or the grain would show the march's steps
  closest -= n * map(closest);
  // the surface turns away toward the rim, squeezing the texture below a pixel
  float fine = smoothstep(0.1, 0.5, n.z);
  float tex = paint(closest, fine);
  float diff = dot(n, u_light);
  // long soft terminator, no highlight: a matte ball under one lamp
  float lit = pow(smoothstep(-0.2, 1.0, diff), 1.25);
  float shade = 0.01 + lit * 0.66 * (1.0 + tex);
  // the sentence casts a soft shade, so its letters read even on the lit side
  float rd = max(abs(px.y - u_read.y) - u_read.w, 0.0) / (u_read.w + 110.0);
  shade *= 1.0 - u_readOn / (1.0 + rd * rd * 2.0);
  // under one step of brightness: hides banding in the long falloff
  shade += (hash(gl_FragCoord.xy) - 0.5) / 255.0;

  // a purple bounce light on the shadow side, as if a neon wall stood just
  // out of frame: strongest where the lamp doesn't reach, and along the rim
  vec3 surf = vec3(shade);
  float away = smoothstep(0.15, -0.7, diff);
  float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
  surf += vec3(0.42, 0.12, 0.85) * (away * 0.07 + rim * away * 0.22) * (1.0 + tex * 0.6);
  // filling the screen, the surface dims so the cards on top can lead
  vec3 col = surf * mix(1.0, 0.5, u_open) * cover + bg * (1.0 - cover);
  outColor = vec4(max(col, 0.0), 1.0);
}`;

export class Renderer {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private data = new Float32Array(MAX_PIECES * ROWS * 4);
  private buf: WebGLBuffer;
  private grain: WebGLTexture | null = null;
  /** where the sentence lies over the blob, and how much to shade it (0..1) */
  read = { x: 0, y: 0, w: 0, h: 0, on: 0 };
  private readOn = 0;
  /** resolution, lowered step by step if this machine can't keep up */
  private scale = 1;
  private pace = { sum: 0, n: 0, before: 0, settled: false };
  private size: [number, number] = [1, 1];
  private seg = new Float32Array(40 * 4);
  /** a lazier copy of the cursor that the blob "watches" */
  private mx = 0;
  private my = 0;
  private mOn = 0;
  private flareA: [number, number, number, number] = [-1e4, -1e4, -1e4, -1e4];
  private flareS = 0;
  dpr = 1;
  /** smoothed light position */
  private lx = 0;
  private ly = 0;
  private open = 0;
  /** seconds since the last frame that was drawn */
  private waited = 0;
  /** radians turned so far */
  private spin = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader error");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link error");
    this.prog = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    for (const name of ["u_res", "u_dpr", "u_spin", "u_count", "u_read", "u_readOn", "u_k", "u_zmax", "u_light", "u_open", "u_mouse", "u_flareA", "u_flareS", "u_seg", "u_segCount", "u_segR", "u_form"]) {
      this.u[name] = gl.getUniformLocation(prog, name);
    }

    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buf);
    gl.bufferData(gl.UNIFORM_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.buf);
    gl.uniformBlockBinding(prog, gl.getUniformBlockIndex(prog, "Pieces"), 0);
    this.makeGrain();
  }

  private makeGrain() {
    const gl = this.gl;
    const data = new Uint8Array(GRAIN ** 3);
    // a fixed seed, so the stone is the same one on every visit
    let x = 0x6d6473;
    for (let i = 0; i < data.length; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      data[i] = x >>> 24;
    }
    this.grain = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, this.grain);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, GRAIN, GRAIN, GRAIN, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(this.prog, "u_grain"), 0);
  }

  /**
   * Watch the frame times. When a run of frames averages slower than 50 a
   * second, render fewer pixels; if that didn't help, the pixels weren't the
   * problem, so put them back and stop.
   */
  private keepUp(dt: number) {
    const p = this.pace;
    // a hidden or stalled tab says nothing about the machine
    if (p.settled || dt > 0.12 || dt <= 0) return;
    p.sum += dt;
    if (++p.n < 50) return;
    const avg = p.sum / p.n;
    p.sum = p.n = 0;
    if (p.before && avg > p.before * 0.93) {
      this.scale = Math.min(1, this.scale / 0.8);
      p.settled = true;
    } else if (avg > 1 / 50 && this.scale > 0.55) {
      p.before = avg;
      this.scale *= 0.8;
    } else {
      p.before = 0;
      return;
    }
    this.resize(...this.size);
  }

  resize(w: number, h: number) {
    // the grain is only crisp when one canvas pixel is one screen pixel
    this.size = [w, h];
    // resizing wipes the canvas, so the next frame must be drawn
    this.waited = 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.lx === 0 && this.ly === 0) {
      this.lx = w * 0.72;
      this.ly = h * 0.18;
    }
  }

  draw(sim: Sim, elapsed: number) {
    const gl = this.gl;
    this.keepUp(elapsed);
    // behind a card the stone barely moves, so 40 frames a second are enough
    this.waited += elapsed;
    if (this.open > 0.995 && sim.opened !== null && this.waited < 1 / 40) return;
    const dt = Math.min(this.waited, 0.05);
    this.waited = 0;
    const c = sim.cursor;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);

    // the lamp trails the cursor a little; with no cursor it hangs upper right
    // on a phone with no cursor, tilting the phone swings the lamp around instead
    const tilt = !c.active && sim.tilt;
    const tx = c.active ? c.x : tilt ? sim.w / 2 + sim.tilt!.x * sim.w * 0.55 : sim.w * 0.72;
    const ty = c.active ? c.y : tilt ? sim.h / 2 + sim.tilt!.y * sim.h * 0.55 : sim.h * 0.18;
    this.lx += (tx - this.lx) * ease(9);
    this.ly += (ty - this.ly) * ease(9);

    this.open += ((sim.opened !== null ? 1 : 0) - this.open) * ease(sim.opened !== null ? 3.2 : 7);

    // the watched cursor follows the real one lazily, and fades in and out
    const present = c.active && sim.opened === null ? 1 : 0;
    if (this.mOn < 0.01 && present) {
      this.mx = c.x;
      this.my = c.y;
    }
    this.mx += (c.x - this.mx) * ease(6);
    this.my += (c.y - this.my) * ease(6);
    this.mOn += (present - this.mOn) * ease(present ? 5 : 2.5);
    this.flareS *= Math.exp(-2.4 * dt);

    this.readOn += (this.read.on - this.readOn) * ease(6);

    let zmax = 10;
    const D = this.data;
    const at = (row: number, i: number) => (row * MAX_PIECES + i) * 4;
    const shown = sim.pieces.slice(0, MAX_PIECES);
    const count = shown.length;
    shown.forEach((p, i) => {
      const x = p.x + p.ox;
      const y = p.y + p.oy;
      const r = p.r - p.sunk;
      const reach = Math.max(r, 1);

      // lean toward the cursor: strongest when it is near, nothing far away
      const vx = this.mx - x;
      const vy = this.my - y;
      const dist = Math.hypot(vx, vy);
      const near = 1 - Math.min(1, Math.max(0, (dist - reach * 0.9) / (reach * 2.6)));
      const centred = Math.min(1, dist / (reach * 0.35 + 1));
      const amount = sim.calm || p.vol <= 0 ? 0 : reach * 0.11 * near * near * centred * this.mOn;
      const dn = Math.hypot(vx, vy, reach * 0.5) || 1;
      // eased on the piece itself, so the halves of a cut inherit the bulge they had
      const k = ease(9);
      p.lean[0] += ((vx / dn) * amount - p.lean[0]) * k;
      p.lean[1] += ((vy / dn) * amount - p.lean[1]) * k;
      p.lean[2] += (((reach * 0.5) / dn) * amount - p.lean[2]) * k;
      const bulge = Math.hypot(...p.lean);
      const bn = bulge || 1;

      // the matrix that undoes the stretch: exp(-[[a, b], [b, -a]])
      const m = Math.hypot(p.a, p.b);
      const ch = Math.cosh(m);
      const sh = m > 1e-6 ? -Math.sinh(m) / m : -1;
      // a fresh face has a crisp edge; it softens as it swells, then flattens away
      const edge = p.faces.map((f) => p.r * (0.02 + 1.1 * Math.max(0, f.t - f.t0) * Math.max(0, 1 - f.t)));
      D.set([x, y, r, edge[0] ?? 0], at(0, i));
      D.set([ch + sh * p.a, sh * p.b, ch - sh * p.a, edge[1] ?? 0], at(1, i));
      for (let f = 0; f < 2; f++) {
        const c = p.faces[f];
        D.set(c ? [c.nx, c.ny, c.nz, c.t * p.r] : [0, 0, 0, 0], at(2 + f, i));
      }
      D.set([p.lean[0] / bn, p.lean[1] / bn, p.lean[2] / bn, bulge], at(4, i));
      shown.forEach((q, j) => {
        D[at(BOND_ROW + (j >> 2), i) + (j & 3)] = i === j ? 1 : sim.bond(p, q);
      });
      zmax = Math.max(zmax, reach * 1.2 + sim.k * 3);
    });
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, D);

    gl.uniform2f(this.u.u_res, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.u_dpr, this.dpr);
    // one clockwise turn every 40 seconds; still when motion is reduced. A
    // swollen piece turns slower, or its face would race past behind the cards
    const widest = shown.reduce((m, p) => Math.max(m, p.r), sim.R0);
    if (!sim.calm) this.spin += dt * ((Math.PI * 2) / 40) * (sim.R0 / widest) ** 1.5;
    gl.uniform1f(this.u.u_spin, this.spin);
    gl.uniform1i(this.u.u_count, count);
    gl.uniform1f(this.u.u_k, sim.k);
    gl.uniform1f(this.u.u_zmax, zmax);
    // the lamp is far away, in whatever direction the cursor is from the middle
    const span = Math.min(sim.w, sim.h) * 0.5;
    let ldx = (this.lx - sim.w / 2) / span;
    let ldy = (this.ly - sim.h / 2) / span;
    const lm = Math.hypot(ldx, ldy);
    if (lm > 1.6) {
      ldx *= 1.6 / lm;
      ldy *= 1.6 / lm;
    }
    const ln = Math.hypot(ldx, ldy, 0.8);
    gl.uniform3f(this.u.u_light, ldx / ln, ldy / ln, 0.8 / ln);
    gl.uniform1f(this.u.u_open, this.open);
    gl.uniform3f(this.u.u_mouse, this.mx, this.my, this.mOn);
    gl.uniform4f(this.u.u_flareA, ...this.flareA);
    gl.uniform1f(this.u.u_flareS, this.flareS);
    const segs = sim.formSegs;
    const n = Math.min(40, segs.length);
    for (let i = 0; i < n; i++) this.seg.set(segs[i], i * 4);
    gl.uniform4fv(this.u.u_seg, this.seg);
    gl.uniform1i(this.u.u_segCount, n);
    gl.uniform1f(this.u.u_segR, sim.formStroke);
    gl.uniform1f(this.u.u_form, n ? sim.formMix : 0);
    gl.uniform4f(this.u.u_read, this.read.x, this.read.y, this.read.w, this.read.h);
    gl.uniform1f(this.u.u_readOn, this.readOn);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Light up the dot field along a cut. */
  flare(e: CutEvent) {
    this.flareA = [e.ax, e.ay, e.bx, e.by];
    this.flareS = e.split ? 1 : 0.5;
  }

  dispose() {
    this.gl.deleteBuffer(this.buf);
    this.gl.deleteTexture(this.grain);
    this.gl.deleteProgram(this.prog);
  }
}
