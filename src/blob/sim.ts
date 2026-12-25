/**
 * Blob physics, in CSS pixels and seconds.
 *
 * Every piece is a soft body made of three things that all move on springs:
 *
 *   - a ball, whose radius always follows from the piece's volume;
 *   - up to two flat faces, left by cuts, that swell back out until the
 *     piece is round again;
 *   - a stretch (a, b): a volume-preserving squash along any direction in
 *     the page, driven by speed, walls, neighbours and merging.
 *
 * Nothing is ever swapped for something else between two frames. A cut
 * gives both halves the parent's own ball with one plane through it, so the
 * outline on the frame of the cut is the outline before it. A merge has no
 * moment at all: once two pieces touch, the smaller drains into the bigger
 * until nothing of it is left. Volume and momentum are conserved throughout.
 */

/** The sections of the site, in the order the page numbers them. */
export const TOKENS = ["projects", "experience", "about"] as const;
export type Token = 0 | 1 | 2;

export const MAX_PIECES = 32;
/** ordinary slicing stops adding pieces here; only the initials use the rest */
const SLICE_PIECES = 16;

/** A face left by a cut: the piece keeps the side where dot(q, n) < t * r. */
export interface Face {
  nx: number;
  ny: number;
  /** cuts lean a little toward the viewer, so one half shows its raw face */
  nz: number;
  /** distance of the plane from the ball's centre, in radii: 1 is fully healed */
  t: number;
  tv: number;
  /** where t started, for softening the edge as it heals */
  t0: number;
}

export interface Piece {
  id: number;
  /** centre of mass */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** volume, in px^3 / (4/3 pi): a whole ball of it has radius cbrt(vol) */
  vol: number;
  /** drawn radius of the ball; bigger than cbrt(vol) while a face is healing */
  r: number;
  /** the ball's centre, from the centre of mass */
  ox: number;
  oy: number;
  faces: Face[];
  /** stretch along x (a) and along the diagonal (b), and their speeds */
  a: number;
  b: number;
  av: number;
  bv: number;
  /** where the surface bulges toward the cursor: a direction times a height */
  lean: [number, number, number];
  /** seconds since this piece was last cut */
  age: number;
  /** leftovers a second cut can't express exactly, easing to 1, 0 and 0 */
  fix: number;
  fx: number;
  fy: number;
  /** extra radius on top of what the volume asks for: opening, spelling */
  swell: number;
  /** a piece that has given all its volume away sinks out of the surface, then goes */
  sunk: number;
  /** id of the piece a sunk one is carried by */
  into: number;
  /** true while it is well inside a bigger piece, so the merge sounds once */
  joined: boolean;
}

/** A cut, or a graze too thin to cut, for the dust to spray from. */
export interface CutEvent {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** unit normal pointing at the larger part */
  nx: number;
  ny: number;
  speed: number;
  /** false when the line only grazed off a sliver too thin to become a piece */
  split: boolean;
}

export interface Cursor {
  x: number;
  y: number;
  active: boolean;
}

/** longest physics step; each frame is divided into equal steps no longer than this */
const SUB = 1 / 240;
/** swipes slower than this through a piece just pass over it (px/s) */
const CUT_SPEED = 1000;
/** thinnest sliver a cut may shave off, as a share of the piece */
const MIN_SHARE = 0.03;
const MIN_RADIUS = 12;
/** fluid drag: velocity decays as exp(-DRAG * t) */
const DRAG = 1.35;
/**
 * A piece fresh from a cut flies free for a moment, then feels the pull at
 * full strength. The clock is the piece's own, so slicing one piece never
 * pauses the pull on the others.
 */
const FREE = 0.38;
const RAMP = 1.05;
/** two halves of a cut start as strangers; they can flow together again after BOND_WAIT */
const BOND_WAIT = 0.4;
const BOND_RAMP = 0.7;
/** the initials form when a burst of slicing reaches this many pieces within FORM_WINDOW seconds */
const FORM_COUNT = 10;
const FORM_WINDOW = 6;
const FORM_HOLD = 3;
const FORM_K = 60;
const FORM_C = 9;
/** spring toward the host piece: the bigger piece nearest and heaviest */
const HOST_K = 2.3;
/** weaker pull toward every other piece, weighted by its share of the volume */
const MUTUAL_K = 0.75;
/** the biggest piece's pull back to the middle of the page */
const HOME_K = 0.6;
/** how fast a piece empties into the bigger one it is sitting in (per second) */
const DRAIN = 4.2;
/** touching pieces drag on each other, so they settle instead of sloshing through */
const THICK = 3.2;
/** the page edges push back like a taut skin: stiffness, and how much bounce they eat */
const WALL_K = 240;
const WALL_C = 2.6;
/** contact starts this far short of the edge, in whole-blob radii, so the give happens on screen */
const WALL_PAD = 0.09;
/** wobble: frequency for a whole blob (smaller pieces ring faster) and how quickly it dies */
const WOBBLE = 11;
const WOBBLE_DAMP = 0.3;
/** how fast a flat face swells back out, for a whole blob */
const HEAL = 4.6;
const HEAL_DAMP = 0.85;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};
/** share of a ball that lies on the kept side of a plane t radii from its centre */
const kept = (t: number) => {
  const c = clamp(t, -0.98, 1);
  return ((1 + c) * (1 + c) * (2 - c)) / 4;
};
/** and how far, in radii, that part's centre of mass sits behind the ball's centre */
const setback = (t: number) => {
  const c = clamp(t, -0.98, 1);
  return (3 * (1 - c) * (1 - c)) / (4 * (2 - c));
};

export class Sim {
  pieces: Piece[] = [];
  w = 1;
  h = 1;
  /** radius of the whole, uncut blob */
  R0 = 100;
  /** how far apart two surfaces start to flow together; the renderer uses the same number */
  k = 12;
  cursor: Cursor = { x: -9999, y: -9999, active: false };
  /** cuts since the renderer last took them */
  events: CutEvent[] = [];
  /** merges since the page last took them, as the merged piece's share of the whole */
  fuses: number[] = [];
  /** phone tilt, -1..1 on each axis, or null with no gyroscope; the renderer aims the lamp with it */
  tilt: { x: number; y: number } | null = null;
  /** a hidden reward: slice fast enough and the pieces spell the initials for a moment */
  formUntil = 0;
  /** set once when the initials form, for the page to react to */
  formed = false;
  /** the blob ripples while an answer is on its way */
  thinking = false;
  private ripple = 0;
  private formTargets = new Map<number, { x: number; y: number }>();
  /** while spelling, every piece draws as the same small bead so the strokes read */
  private formBead = 0;
  /** the letters as rounded strokes, [ax, ay, bx, by] each, and their half-thickness */
  formSegs: [number, number, number, number][] = [];
  formStroke = 0;
  /** 0 = pieces, 1 = the crisp letters; eased so one melts into the other */
  formMix = 0;
  private formStart = 0;
  /** true while formInitials breaks pieces up, so the cap lets it reach MAX_PIECES */
  private spelling = false;
  private formCooldown = 0;
  private burstStart = 0;
  opened: Token | null = null;
  time = 0;
  calm = false;
  private nextId = 1;
  private last: { x: number; y: number; t: number } | null = null;
  private entries = new Map<number, { x: number; y: number; t: number }>();
  /** seconds since two pieces were cut apart; a pair not listed has long made up */
  private rifts = new Map<number, number>();

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.measure();
    this.pieces = [this.make(w / 2, h / 2, this.R0 ** 3)];
    this.pieces[0].age = 1;
  }

  private measure() {
    this.R0 = Math.min(this.w, this.h) * 0.27;
    this.k = this.R0 * 0.1;
  }

  private make(x: number, y: number, vol: number): Piece {
    return {
      id: this.nextId++,
      x,
      y,
      vx: 0,
      vy: 0,
      vol,
      r: Math.cbrt(vol),
      ox: 0,
      oy: 0,
      faces: [],
      a: 0,
      b: 0,
      av: 0,
      bv: 0,
      lean: [0, 0, 0],
      age: 0,
      fix: 1,
      fx: 0,
      fy: 0,
      swell: 0,
      sunk: 0,
      into: -1,
      joined: false,
    };
  }

  /** The pieces that still hold volume. */
  live() {
    return this.pieces.filter((p) => p.vol > 0);
  }

  whole() {
    return this.live().length === 1;
  }

  resize(w: number, h: number) {
    const old = this.R0;
    const sx = w / this.w;
    const sy = h / this.h;
    this.w = w;
    this.h = h;
    this.measure();
    const s = this.R0 / old;
    for (const p of this.pieces) {
      p.x *= sx;
      p.y *= sy;
      p.vol *= s ** 3;
      p.r *= s;
      p.ox *= s;
      p.oy *= s;
      p.fx *= s;
      p.fy *= s;
    }
  }

  /* ───────────── bonds ───────────── */

  private pair(i: number, j: number) {
    return i < j ? i * 1e6 + j : j * 1e6 + i;
  }

  /** 0 for two halves just cut apart, 1 once they are free to flow together. */
  bond(p: Piece, q: Piece) {
    const t = this.rifts.get(this.pair(p.id, q.id));
    return t === undefined ? 1 : smooth((t - BOND_WAIT) / BOND_RAMP);
  }

  /* ───────────── cutting ───────────── */

  /**
   * Feed every pointer position, button or no button. A segment that
   * passes through a piece fast enough cuts it. Returns the cuts made.
   */
  pointer(x: number, y: number, t: number): number {
    const prev = this.last;
    this.last = { x, y, t };
    if (!prev || this.opened !== null || t - prev.t > 0.12 || this.time < this.formUntil) {
      this.entries.clear();
      return 0;
    }
    let cuts = 0;
    for (const p of [...this.pieces]) {
      // this very stroke may have set off the initials: leave them whole
      if (this.time < this.formUntil) break;
      // one swipe, one cut: a piece that was just made can't be cut again by the same stroke
      if (p.age < 0.3 || p.vol <= 0 || !this.pieces.includes(p)) continue;
      const cx = p.x + p.ox;
      const cy = p.y + p.oy;
      const was = Math.hypot(prev.x - cx, prev.y - cy) < p.r;
      const now = Math.hypot(x - cx, y - cy) < p.r;
      const hit = this.crossings(cx, cy, p.r, prev.x, prev.y, x, y);

      if (!was && now && hit) {
        this.entries.set(p.id, { x: hit.ax, y: hit.ay, t: prev.t + (t - prev.t) * hit.ta });
      } else if (was && !now) {
        const entry = this.entries.get(p.id);
        this.entries.delete(p.id);
        if (entry && hit) {
          const speed = Math.hypot(hit.bx - entry.x, hit.by - entry.y) / Math.max(1 / 500, prev.t + (t - prev.t) * hit.tb - entry.t);
          if (this.cut(p, entry.x, entry.y, hit.bx, hit.by, speed)) cuts++;
        }
      } else if (!was && !now && hit && hit.ta >= 0 && hit.tb <= 1) {
        // went clean through between two samples
        const speed = Math.hypot(x - prev.x, y - prev.y) / Math.max(1 / 500, t - prev.t);
        if (this.cut(p, hit.ax, hit.ay, hit.bx, hit.by, speed)) cuts++;
      }
    }
    return cuts;
  }

  pointerGone() {
    this.last = null;
    this.entries.clear();
  }

  /** Where the line through two points meets a circle, as segment parameters. */
  private crossings(cx: number, cy: number, r: number, x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const a = dx * dx + dy * dy;
    if (a < 1e-6) return null;
    const fx = x0 - cx;
    const fy = y0 - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return null;
    const s = Math.sqrt(disc);
    const ta = (-b - s) / (2 * a);
    const tb = (-b + s) / (2 * a);
    return { ta, tb, ax: x0 + dx * ta, ay: y0 + dy * ta, bx: x0 + dx * tb, by: y0 + dy * tb };
  }

  private cut(p: Piece, ax: number, ay: number, bx: number, by: number, speed: number): boolean {
    if (speed < CUT_SPEED) return false;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 2) return false;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const part = this.divide(p, nx, ny, (ax - p.x - p.ox) * nx + (ay - p.y - p.oy) * ny);
    // the line only crossed the empty side of a face that is still healing
    if (!part || part.share < 0.002) return false;
    const done = this.split(p, part, 170 + Math.min(speed, 6000) * 0.022);
    if (this.events.length < 32) this.events.push({ ax, ay, bx, by, nx: part.nx, ny: part.ny, speed, split: done });
    return done;
  }

  /**
   * Measure what a line would leave on each side, faces included: the volumes
   * and centres of mass, summed over columns through the ball. `h` is the
   * line's distance from the ball's centre along n; the normal that comes
   * back points at the larger part.
   */
  private divide(p: Piece, nx: number, ny: number, h: number) {
    const N = 28;
    const r = p.r;
    const cell = (2 * r) / N;
    const near = [0, 0, 0];
    const far = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = -r + (i + 0.5) * cell;
        const y = -r + (j + 0.5) * cell;
        const z2 = r * r - x * x - y * y;
        if (z2 <= 0) continue;
        let inside = 1;
        for (const f of p.faces) inside *= clamp((f.t * r - (x * f.nx + y * f.ny)) / cell + 0.5, 0, 1);
        const col = Math.sqrt(z2) * inside;
        // share the column out softly across the line, so the grid never shows
        const s = clamp((x * nx + y * ny - h) / cell + 0.5, 0, 1);
        far[0] += col * s;
        far[1] += col * s * x;
        far[2] += col * s * y;
        near[0] += col * (1 - s);
        near[1] += col * (1 - s) * x;
        near[2] += col * (1 - s) * y;
      }
    }
    const total = near[0] + far[0];
    if (total <= 0) return null;
    const flip = far[0] < near[0];
    const small = flip ? far : near;
    const large = flip ? near : far;
    if (small[0] <= 0) return null;
    return {
      share: small[0] / total,
      nx: flip ? -nx : nx,
      ny: flip ? -ny : ny,
      h: flip ? -h : h,
      sx: small[1] / small[0],
      sy: small[2] / small[0],
      lx: large[1] / large[0],
      ly: large[2] / large[0],
    };
  }

  /**
   * Cut a piece in two. Both parts keep the parent's ball, centre and stretch
   * and gain one face each, facing one another across the cut.
   */
  private split(p: Piece, part: NonNullable<ReturnType<Sim["divide"]>>, kick: number): boolean {
    const { share, nx, ny, h } = part;
    if (share < MIN_SHARE || Math.cbrt(p.vol * share) < MIN_RADIUS) return false;

    // anything already dissolving inside this piece is part of it now
    for (const q of this.spelling ? [] : this.live()) {
      if (q !== p && q.vol < p.vol && this.bond(p, q) > 0.5 && Math.hypot(q.x - p.x, q.y - p.y) + Math.cbrt(q.vol) * 0.8 < Math.cbrt(p.vol)) this.swallow(q, p);
    }
    // never refuse a cut for being full: the smallest other piece gives itself up
    if (!this.spelling && this.live().length >= SLICE_PIECES) {
      const rest = this.live().filter((q) => q !== p).sort((a, b) => a.vol - b.vol);
      if (rest.length < 2) return false;
      const near = rest.slice(1).reduce((m, q) => (Math.hypot(q.x - rest[0].x, q.y - rest[0].y) < Math.hypot(m.x - rest[0].x, m.y - rest[0].y) ? q : m));
      this.swallow(rest[0], near);
    }
    if (this.pieces.length >= MAX_PIECES) {
      // the slot of whichever emptied piece has sunk furthest out of sight
      const spent = this.pieces.filter((q) => q.vol <= 0).sort((a, b) => a.r - a.sunk - (b.r - b.sunk));
      if (!spent.length) return false;
      this.pieces.splice(this.pieces.indexOf(spent[0]), 1);
    }

    const cx = p.x + p.ox;
    const cy = p.y + p.oy;
    const volS = p.vol * share;
    const volL = p.vol - volS;
    const tilt = (Math.random() < 0.5 ? -1 : 1) * 0.3;
    const cos = Math.cos(tilt);
    const child = (vol: number, mx: number, my: number, side: 1 | -1): Piece => {
      const c = this.make(cx + mx, cy + my, vol);
      c.r = p.r;
      c.ox = -mx;
      c.oy = -my;
      const t = clamp((side * h) / p.r, -0.97, 0.97);
      const face: Face = { nx: side * nx * cos, ny: side * ny * cos, nz: side * Math.sin(tilt), t, tv: 0, t0: t };
      // two faces at most: of the old ones, the one closest to healed gives way.
      // Newest last, so its crisp edge isn't rounded by the older, softer one
      c.faces = [...p.faces.map((f) => ({ ...f })).sort((f, g) => f.t - g.t).slice(0, 1), face];
      // what the faces alone don't explain is kept as a correction that eases off
      c.fix = (c.r ** 3 * c.faces.reduce((m, f) => m * kept(f.t), 1)) / vol;
      c.fx = c.ox;
      c.fy = c.oy;
      for (const f of c.faces) {
        c.fx -= f.nx * setback(f.t) * c.r;
        c.fy -= f.ny * setback(f.t) * c.r;
      }
      c.a = p.a;
      c.b = p.b;
      c.av = p.av;
      c.bv = p.bv;
      c.lean = [...p.lean];
      return c;
    };
    const a = child(volS, part.sx, part.sy, 1);
    const b = child(volL, part.lx, part.ly, -1);
    // equal and opposite momentum
    a.vx = p.vx - nx * kick * (1 - share) * 2;
    a.vy = p.vy - ny * kick * (1 - share) * 2;
    b.vx = p.vx + nx * kick * share * 2;
    b.vy = p.vy + ny * kick * share * 2;

    for (const q of this.pieces) {
      const t = this.rifts.get(this.pair(p.id, q.id));
      if (q === p || t === undefined) continue;
      this.rifts.set(this.pair(a.id, q.id), t);
      this.rifts.set(this.pair(b.id, q.id), t);
    }
    this.rifts.set(this.pair(a.id, b.id), 0);
    for (const q of this.pieces) if (q.into === p.id) q.into = b.id;

    if (this.live().length === 1) this.burstStart = this.time;
    this.pieces.splice(this.pieces.indexOf(p), 1, a, b);
    if (this.live().length >= FORM_COUNT && this.time - this.burstStart < FORM_WINDOW && this.time > this.formCooldown) this.formInitials();
    this.entries.delete(p.id);
    return true;
  }

  /** Take a piece in whole, at once, without the taker's outline moving on that frame. */
  private swallow(from: Piece, to: Piece) {
    const { x, y, vol, a, b } = to;
    this.pour(from, to, from.vol);
    to.fix *= vol / to.vol;
    to.ox += x - to.x;
    to.oy += y - to.y;
    to.fx += x - to.x;
    to.fy += y - to.y;
    to.a = a;
    to.b = b;
  }

  /** Move volume from one piece into another, with its momentum and its place. */
  private pour(from: Piece, to: Piece, vol: number) {
    const sum = to.vol + vol;
    const w = vol / sum;
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    const d2 = dx * dx + dy * dy || 1;
    // the new volume arrives on one side, which draws the piece out that way
    to.a += ((dx * dx - dy * dy) / d2) * w * 0.55;
    to.b += ((2 * dx * dy) / d2) * w * 0.55;
    to.x += dx * w;
    to.y += dy * w;
    to.vx += (from.vx - to.vx) * w;
    to.vy += (from.vy - to.vy) * w;
    to.vol = sum;
    from.vol -= vol;
    if (from.vol <= 0) {
      from.vol = 0;
      from.into = to.id;
    }
  }

  /* ───────────── intents ───────────── */

  open(t: Token | null) {
    if (t === null && this.opened !== null) {
      // coming back: one whole blob, settling down from the full screen
      const big = this.biggest();
      const whole = this.make(this.w / 2, this.h / 2, this.R0 ** 3);
      whole.r = big.r;
      whole.swell = big.r - this.R0;
      whole.lean = [...big.lean];
      whole.age = 5;
      this.pieces = [whole];
      this.rifts.clear();
    }
    this.opened = t;
    this.entries.clear();
  }

  /** Pull everything back into one blob right away. */
  gather() {
    for (const p of this.pieces) p.age = Math.max(p.age, 5);
    this.rifts.clear();
  }

  private biggest() {
    return this.pieces.reduce((m, p) => (p.vol > m.vol ? p : m));
  }

  /* ───────────── stepping ───────────── */

  /** Advance by exactly dt, however uneven the frames are, so motion never beats against the display. */
  step(dt: number) {
    const span = Math.min(dt, 0.05);
    const n = Math.max(1, Math.ceil(span / SUB - 1e-6));
    for (let i = 0; i < n; i++) this.substep(span / n);
  }

  private substep(dt: number) {
    this.time += dt;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    const cx = this.w / 2;
    const cy = this.h / 2;
    const forming = this.time < this.formUntil && this.opened === null;

    // short of 1, so the pieces still bulge through the strokes: soft, but the letters read
    const wantMix = forming && this.time - this.formStart > 0.35 ? 0.8 : 0;
    this.formMix += (wantMix - this.formMix) * ease(wantMix ? 9 : 6);
    if (!forming && this.formMix < 0.002) {
      this.formMix = 0;
      this.formSegs = [];
    }
    this.ripple += ((this.thinking && !this.calm ? 1 : 0) - this.ripple) * ease(4);

    for (const [key, t] of this.rifts) {
      if (t > BOND_WAIT + BOND_RAMP) this.rifts.delete(key);
      else this.rifts.set(key, t + dt);
    }

    if (this.opened !== null) {
      const full = Math.hypot(this.w, this.h) * 0.66;
      const big = this.biggest();
      for (const p of this.pieces) {
        const mine = p === big;
        p.swell += ((mine ? full - Math.cbrt(p.vol) : -Math.cbrt(p.vol) - this.k * 5) - p.swell) * ease(mine ? 3.4 : 5);
        if (mine) {
          p.x += (cx - p.x) * ease(5);
          p.y += (cy - p.y) * ease(5);
        }
        p.vx = p.vy = 0;
        this.shape(p, dt, 0, 0);
      }
      return;
    }

    const ps = this.live();
    const drag = Math.exp(-DRAG * dt);
    let total = 0;
    let biggest = ps[0];
    for (const p of ps) {
      total += p.vol;
      if (p.vol > biggest.vol) biggest = p;
    }

    for (const p of ps) {
      p.age += dt;
      const size = Math.cbrt(p.vol);
      // a slow float, so nothing ever hangs perfectly still
      let ax = this.calm ? 0 : Math.sin(this.time * 0.45 + p.id * 1.9) * 5 * Math.min(1, p.age);
      let ay = this.calm ? 0 : Math.cos(this.time * 0.38 + p.id * 2.7) * 5 * Math.min(1, p.age);

      const target = forming ? this.formTargets.get(p.id) : undefined;
      if (target) {
        // spelling the initials: a stiff spring to its place in the letters
        ax += FORM_K * (target.x - p.x) - FORM_C * p.vx;
        ay += FORM_K * (target.y - p.y) - FORM_C * p.vy;
      }
      const ramp = clamp((p.age - FREE) / RAMP, 0, 1);
      const pull = ramp * ramp;
      if (pull > 0 && !forming) {
        if (p === biggest) {
          ax -= HOME_K * pull * (p.x - cx);
          ay -= HOME_K * pull * (p.y - cy);
        } else {
          // the hosts are the pieces bigger than this one. Each is weighted by its
          // own pull, mass over distance squared, sharpened so near and big wins,
          // and shared so the direction turns smoothly when the winner changes
          let hx = 0;
          let hy = 0;
          let sum = 0;
          for (const q of ps) {
            if (q === p || q.vol < p.vol || (q.vol === p.vol && q !== biggest)) continue;
            const g = (q.vol / ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + size * size * 0.1)) ** 3;
            hx += g * (q.x - p.x);
            hy += g * (q.y - p.y);
            sum += g;
          }
          if (sum > 0) {
            ax += (HOST_K * pull * hx) / sum;
            ay += (HOST_K * pull * hy) / sum;
          }
        }
        // and every piece tugs gently on every other, the heavier the harder
        for (const q of ps) {
          if (q === p) continue;
          const share = q.vol / total;
          ax += MUTUAL_K * pull * share * (q.x - p.x);
          ay += MUTUAL_K * pull * share * (q.y - p.y);
        }
      }

      // stretch along the way it is going
      const speed = Math.hypot(p.vx, p.vy);
      const s = speed > 1 ? 0.16 * (1 - Math.exp(-speed / 420)) : 0;
      let ta = speed > 1 ? (s * (p.vx * p.vx - p.vy * p.vy)) / (speed * speed) : 0;
      let tb = speed > 1 ? (s * 2 * p.vx * p.vy) / (speed * speed) : 0;

      if (!forming) {
        // reach for a neighbour that is almost touching
        for (const q of ps) {
          if (q === p) continue;
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d2 = dx * dx + dy * dy || 1;
          const other = Math.cbrt(q.vol);
          const gap = (Math.sqrt(d2) - size - other) / Math.min(size, other);
          const reach = smooth(1 - Math.abs(gap) / 0.7) * this.bond(p, q) * Math.min(1, other / size) * 0.13;
          ta += (reach * (dx * dx - dy * dy)) / d2;
          tb += (reach * 2 * dx * dy) / d2;
        }
      }
      // the page edges give a little, flatten the piece, and throw it back
      const pad = this.R0 * WALL_PAD;
      const ex = Math.min(size * Math.exp(p.a) + pad, this.w / 2);
      const ey = Math.min(size * Math.exp(-p.a) + pad, this.h / 2);
      const px = Math.max(0, ex - p.x) - Math.max(0, p.x + ex - this.w);
      const py = Math.max(0, ey - p.y) - Math.max(0, p.y + ey - this.h);
      // and nothing stays past the edge itself, whatever put it there
      const over = pad * 0.9;
      if (Math.abs(px) > over) p.x += (px - Math.sign(px) * over) * ease(30);
      if (Math.abs(py) > over) p.y += (py - Math.sign(py) * over) * ease(30);
      if (px) {
        // stiffer the deeper it goes, so even a hard throw turns around in the padding
        ax += WALL_K * px * (1 + Math.min(6, (px / pad) ** 2) * 3) - WALL_C * p.vx;
        ta -= Math.min(0.34, (1.6 * Math.abs(px)) / size);
      }
      if (py) {
        ay += WALL_K * py * (1 + Math.min(6, (py / pad) ** 2) * 3) - WALL_C * p.vy;
        ta += Math.min(0.34, (1.6 * Math.abs(py)) / size);
      }

      p.vx = (p.vx + ax * dt) * drag;
      p.vy = (p.vy + ay * dt) * drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const want = forming && this.formBead ? this.formBead - size : 0;
      // settling back from the full screen is unhurried; everything else is brisk
      p.swell += (want - p.swell) * ease(forming ? 9 : 3.5);
      this.shape(p, dt, ta, tb);
    }

    if (!forming && this.formTargets.size) {
      // the letters let go: pieces count as settled so they pull home at once
      this.formTargets.clear();
      for (const p of ps) p.age = Math.max(p.age, FREE + RAMP * 0.5);
    }
    if (!forming) this.mingle(ps, dt);

    // what has emptied rides along inside its host and sinks out of sight
    let gone = false;
    for (const p of this.pieces) {
      if (p.vol > 0) continue;
      const host = this.pieces.find((q) => q.id === p.into);
      if (host) {
        p.x += host.vx * dt;
        p.y += host.vy * dt;
      }
      p.sunk += (180 + this.k * 6) * dt;
      if (p.sunk > p.r + this.k * 5) gone = true;
    }
    if (gone) this.pieces = this.pieces.filter((p) => p.vol > 0 || p.sunk <= p.r + this.k * 5);
  }

  /** Touching pieces: drag on one another, and the smaller drains into the bigger. */
  private mingle(ps: Piece[], dt: number) {
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        if (ps[i].vol <= 0 || ps[j].vol <= 0) continue;
        const big = ps[i].vol >= ps[j].vol ? ps[i] : ps[j];
        const small = big === ps[i] ? ps[j] : ps[i];
        const R = Math.cbrt(big.vol);
        const r = Math.cbrt(small.vol);
        const depth = (R + r - Math.hypot(big.x - small.x, big.y - small.y)) / (2 * r);
        if (depth <= 0) continue;
        const bond = this.bond(big, small);
        const sum = big.vol + small.vol;
        const rub = 1 - Math.exp(-THICK * bond * Math.min(1, depth) * dt);
        const dx = (small.vx - big.vx) * rub;
        const dy = (small.vy - big.vy) * rub;
        small.vx -= (dx * big.vol) / sum;
        small.vy -= (dy * big.vol) / sum;
        big.vx += (dx * small.vol) / sum;
        big.vy += (dy * small.vol) / sum;

        const rate = DRAIN * bond * smooth((depth - 0.2) / 0.7);
        if (rate > 0) {
          if (!small.joined && depth > 0.5 && bond > 0.5) {
            small.joined = true;
            this.fuses.push(sum / this.R0 ** 3);
          }
          // a steady trickle on top of the proportional flow, so it finishes
          const dv = (small.vol + this.R0 ** 3 * 0.03) * rate * dt;
          this.pour(small, big, small.vol - dv < 5 ** 3 ? small.vol : dv);
        }
      }
    }
  }

  /** Heal the faces, ring the wobble, and work out the ball that holds this volume. */
  private shape(p: Piece, dt: number, ta: number, tb: number) {
    const size = Math.max(6, Math.cbrt(p.vol));
    const scale = this.R0 / size;

    const w = HEAL * Math.min(2.4, Math.sqrt(scale));
    for (const f of p.faces) {
      f.tv += (w * w * (1.08 - f.t) - 2 * HEAL_DAMP * w * f.tv) * dt;
      f.t += f.tv * dt;
    }
    if (p.faces.some((f) => f.t >= 1)) p.faces = p.faces.filter((f) => f.t < 1);

    const o = WOBBLE * Math.min(2.6, scale ** 0.7);
    if (this.calm) ta = tb = 0;
    p.av += (o * o * (ta - p.a) - 2 * WOBBLE_DAMP * o * p.av) * dt;
    p.bv += (o * o * (tb - p.b) - 2 * WOBBLE_DAMP * o * p.bv) * dt;
    p.a += p.av * dt;
    p.b += p.bv * dt;
    const m = Math.hypot(p.a, p.b);
    if (m > 0.5) {
      p.a *= 0.5 / m;
      p.b *= 0.5 / m;
    }

    const e = Math.exp(-3.5 * dt);
    p.fix = 1 + (p.fix - 1) * e;
    p.fx *= e;
    p.fy *= e;
    if (p.vol > 0) {
      const share = p.faces.reduce((acc, f) => acc * kept(f.t), 1);
      const ball = Math.cbrt((p.vol * p.fix) / share);
      p.ox = p.fx;
      p.oy = p.fy;
      for (const f of p.faces) {
        p.ox += f.nx * setback(f.t) * ball;
        p.oy += f.ny * setback(f.t) * ball;
      }
      p.r = ball + p.swell + ball * 0.05 * this.ripple * Math.sin(this.time * 7 + p.id * 1.7);
    }
  }

  /** Lay the pieces out along the strokes of "MDS" and hold them there for a moment. */
  private formInitials() {
    this.formCooldown = this.time + FORM_HOLD + 8;
    // letters need beads: break the biggest pieces in half until the set is full
    this.spelling = true;
    this.pieces = this.live();
    for (let tries = 0; this.pieces.length < MAX_PIECES && tries < 80; tries++) {
      const big = this.biggest();
      const a = Math.random() * Math.PI * 2;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      // through the centre of mass: a fresh offcut's ball is centred outside it
      const part = this.divide(big, nx, ny, -(big.ox * nx + big.oy * ny));
      if (part) this.split(big, part, 0);
    }
    this.spelling = false;
    // M, D and S as stroke paths in a unit box (y down), then laid out across the middle
    const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number): [number, number][] =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
        return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as [number, number];
      });
    const letters: { w: number; pts: [number, number][] }[] = [
      { w: 0.84, pts: [[0, 1], [0, 0], [0.42, 0.6], [0.84, 0], [0.84, 1]] },
      { w: 0.74, pts: [[0, 1], [0, 0], [0.3, 0], ...arc(0.3, 0.5, 0.44, 0.5, -90, 90, 10).slice(1), [0, 1]] },
      { w: 0.66, pts: [...arc(0.33, 0.255, 0.31, 0.255, -25, -270, 9), ...arc(0.33, 0.745, 0.31, 0.255, -90, 155, 9).slice(1)] },
    ];
    // optical spacing, not equal boxes: two straight stems facing each other (M|D) need
    // more room than two curves (D)(S), whose open sides already read as space
    const gaps = [0.4, 0.31];
    const unitW = letters.reduce((acc, l) => acc + l.w, 0) + gaps.reduce((acc, g) => acc + g, 0);
    const h = Math.min(this.h * 0.36, (this.w * 0.84) / unitW);
    let x = this.w / 2 - (unitW * h) / 2;
    const y0 = this.h / 2 - h / 2;
    const strokes = letters.map((l, i) => {
      const pts = l.pts.map(([px, py]) => [x + px * h, y0 + py * h]);
      x += (l.w + (gaps[i] ?? 0)) * h;
      return pts;
    });
    // the crisp letters themselves: one rounded stroke per straight piece of each path
    this.formSegs = strokes.flatMap((pts) => pts.slice(1).map((q, i) => [pts[i][0], pts[i][1], q[0], q[1]] as [number, number, number, number]));
    this.formStroke = h * 0.11;
    this.formStart = this.time;
    const lengths = strokes.map((pts) => pts.slice(1).reduce((acc, q, i) => acc + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0));
    const total = lengths.reduce((acc, l) => acc + l, 0);
    const n = this.pieces.length;
    // beads ride along the strokes on the way in; the letters take over once they arrive
    this.formBead = (total / Math.max(1, n - lengths.length)) * 0.56;
    const counts = lengths.map((l) => Math.max(2, Math.round((n * l) / total)));
    counts[counts.length - 1] += n - counts.reduce((acc, c) => acc + c, 0);
    const targets: { x: number; y: number }[] = [];
    strokes.forEach((pts, si) => {
      const k = counts[si];
      for (let i = 0; i < k; i++) {
        let d = (lengths[si] * i) / Math.max(1, k - 1);
        for (let j = 1; j < pts.length; j++) {
          const seg = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
          if (d <= seg || j === pts.length - 1) {
            const u = seg ? Math.min(1, d / seg) : 0;
            targets.push({ x: pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, y: pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u });
            break;
          }
          d -= seg;
        }
      }
    });
    // each place takes the nearest piece still free, so nobody crosses the screen
    const free = [...this.pieces];
    this.formTargets.clear();
    for (const t of targets) {
      let bi = 0;
      for (let i = 1; i < free.length; i++) {
        if (Math.hypot(free[i].x - t.x, free[i].y - t.y) < Math.hypot(free[bi].x - t.x, free[bi].y - t.y)) bi = i;
      }
      const [p] = free.splice(bi, 1);
      if (p) this.formTargets.set(p.id, t);
    }
    this.formUntil = this.time + FORM_HOLD;
    this.formCooldown = this.time + FORM_HOLD + 8;
    this.formed = true;
  }
}
