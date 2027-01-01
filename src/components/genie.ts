/**
 * The macOS "genie" minimise, for any element.
 *
 * The element is copied into thin horizontal strips. Each frame, every
 * strip is placed inside a funnel that narrows toward a point below the
 * bottom of the screen, and the strips slide down through it. A strip is
 * bent into a trapezoid whose corners meet its neighbours' exactly, so
 * together they read as one smooth sheet pouring into a tube.
 */

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export function genie(el: HTMLElement, opts: { duration?: number; targetX?: number } = {}): Promise<void> {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();

  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return Promise.resolve();

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const L = rect.left;
  const T = rect.top;
  const W = rect.width;
  const H = rect.height;
  const R = L + W;
  // the mouth of the funnel: just below the bottom edge, under the card
  const tx = opts.targetX ?? Math.max(40, Math.min(vw - 40, L + W / 2));
  const tw = Math.min(36, W * 0.12);
  const ty = vh + 6;
  const fall = ty - T;
  const duration = opts.duration ?? 620;

  // copies live outside the card's parent, so carry over what they inherited
  const inherited = getComputedStyle(el);
  const scroller = el.querySelector<HTMLElement>(".wcard-scroll");
  const scrollTop = scroller?.scrollTop ?? 0;

  // One flat copy to cut the strips from. Anything the browser would give a
  // layer of its own inside a strip (a scroller, a canvas, an animation) shows
  // up as seams, and all together they take too long to draw.
  const flat = el.cloneNode(true) as HTMLElement;
  for (const a of ["id", "role", "tabindex"]) flat.removeAttribute(a);
  // (pictures hidden behind another are dropped too: every strip would carry them)
  flat.querySelectorAll("canvas, [data-covered='true']").forEach((c) => c.remove());
  for (const c of [flat, ...flat.querySelectorAll<HTMLElement>("*")]) {
    if (!c.style) continue;
    c.style.animation = c.style.transition = "none";
    c.style.willChange = "auto";
  }
  const flatScroller = flat.querySelector<HTMLElement>(".wcard-scroll");
  if (flatScroller) flatScroller.style.overflow = "hidden";

  const layer = document.createElement("div");
  layer.className = "genie";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:45;pointer-events:none;overflow:hidden;contain:strict;";

  // whole-pixel strips, each a window onto its own slice of a copy of the card
  const band = Math.max(8, Math.ceil(H / 72));
  const n = Math.ceil(H / band);
  const strips: HTMLElement[] = [];
  for (let i = 0; i < n; i++) {
    const strip = document.createElement("div");
    // a little longer than its slice, tucked under the next strip to hide the seam
    const tall = Math.min(band + 3, H - i * band);
    strip.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${tall}px;overflow:hidden;transform-origin:0 0;will-change:transform;`;
    const c = flat.cloneNode(true) as HTMLElement;
    const s = c.style;
    s.position = "absolute";
    s.left = "0";
    s.top = `${-i * band}px`;
    s.width = `${W}px`;
    s.height = `${H}px`;
    s.margin = "0";
    s.maxHeight = "none";
    s.transform = "none";
    s.filter = "none";
    s.visibility = "visible";
    s.color = inherited.color;
    s.font = inherited.font;
    strip.appendChild(c);
    layer.appendChild(strip);
    strips.push(strip);
  }
  document.body.appendChild(layer);
  if (scrollTop) {
    for (const c of strips) {
      const sc = c.querySelector<HTMLElement>(".wcard-scroll");
      if (sc) sc.scrollTop = scrollTop;
    }
  }
  el.style.visibility = "hidden";

  // edges of the funnel at screen height y, once it is `form` of the way formed.
  // The top stays wide and the pinch gathers low down, so the sides curve
  // like a bottle's neck rather than running straight.
  const edges = (y: number, form: number): [number, number] => {
    const u = smooth(smooth(clamp01((y - T) / (ty - T) / 0.92)));
    const k = u * form;
    return [L + (tx - tw / 2 - L) * k, R + (tx + tw / 2 - R) * k];
  };

  return new Promise((resolve) => {
    const start = performance.now();
    const frame = (now: number) => {
      const t = clamp01((now - start) / duration);
      // the funnel forms first, then the sheet pours down through it
      const form = ease(clamp01(t / 0.45));
      const pour = ease(clamp01((t - 0.18) / 0.82));
      for (let i = 0; i < n; i++) {
        const y = T + i * band + pour * fall;
        const [l0, r0] = edges(y, form);
        const [l1, r1] = edges(y + band, form);
        // the projection that fits the strip's top edge to l0..r0 and its
        // bottom edge to l1..r1; g is how fast it narrows on the way down
        const q = (r0 - l0) / (r1 - l1);
        const g = (q - 1) / band;
        const m = [
          (r0 - l0) / W, 0, 0, 0,
          (l1 * q - l0) / band, y * g + q, 0, g,
          0, 0, 1, 0,
          l0, y, 0, 1,
        ];
        strips[i].style.transform = `matrix3d(${m.map((v) => +v.toFixed(7)).join(",")})`;
      }
      if (t < 1) requestAnimationFrame(frame);
      else {
        layer.remove();
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

// exposed in development so the animation can be slowed down and inspected
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __genie: typeof genie }).__genie = genie;
}
