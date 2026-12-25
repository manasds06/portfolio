"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/content/site";
import { PixelReveal } from "./Decode";

/**
 * The picture on a project's tile, and the larger one inside its card. Where
 * there is something real to look at it is shown; the rest are drawn from
 * the project's own figures.
 */

interface ArtProps {
  p: Project;
  /** the large version inside the project's card */
  big?: boolean;
  /** the tile is pointed at */
  lit?: boolean;
  /** how long the blocks wait before they clear */
  delay: number;
}

const TILE = "(max-width: 760px) 92vw, 620px";
const CARD = "(max-width: 760px) 92vw, 960px";

export default function ProjectArt({ p, big = false, lit = false, delay }: ArtProps) {
  const [ground, accent] = p.art;
  const sizes = big ? CARD : TILE;
  const reveal = big ? <PixelReveal color={ground} delay={delay} cell={14} duration={700} /> : <PixelReveal color={ground} delay={delay} />;
  if (p.id === "blunder" && big) return <Shots ground={ground} reveal={reveal} />;
  return (
    <div className="tile-art" data-big={big} data-drawn={p.id !== "blunder" && p.id !== "genestate"} style={{ background: ground, "--accent": accent } as React.CSSProperties}>
      {p.id === "blunder" && <Game playing={lit} loop sizes={sizes} />}
      {p.id === "genestate" && <Room big={big} sizes={sizes} />}
      {p.id === "clarity" && <Triage />}
      {p.id === "a2l" && <Answer />}
      {p.id === "outreach" && <Flow />}
      {reveal}
    </div>
  );
}

/* ───────────── Blunder Guard ───────────── */

const FRAMES = [1, 2, 3, 4, 5, 6];
const PACE = 950;

/** A game in play. The app's sun sinks as the position gets riskier. */
function Game({ playing, loop = false, sizes }: { playing: boolean; loop?: boolean; sizes: string }) {
  const [at, setAt] = useState(0);
  const [wanted, setWanted] = useState(false);

  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let k = 0;
    // fetch the rest only once someone wants to see them
    const fetch = window.setTimeout(() => setWanted(true), 0);
    const timer = window.setInterval(() => {
      k++;
      if (k >= FRAMES.length) {
        if (!loop) return window.clearInterval(timer);
        k = 0;
      }
      setAt(k);
    }, PACE);
    return () => {
      window.clearTimeout(fetch);
      window.clearInterval(timer);
      setAt(0);
    };
  }, [playing, loop]);

  return (
    <>
      {FRAMES.map(
        (f, i) =>
          (i === 0 || wanted) && (
            <Image
              key={f}
              src={`/projects/blunder-${f}.webp`}
              alt={i === 0 ? "A game in Blunder Guard, on a 3D board" : ""}
              fill
              sizes={sizes}
              loading="eager"
              className="game-frame"
              // each move fades in over the last, which stays put underneath
              style={{ opacity: i <= at ? 1 : 0 }}
              data-covered={i !== at}
            />
          ),
      )}
    </>
  );
}

const SHOTS = [
  { src: "/projects/blunder-1.webp", label: "Watch a game", alt: "" },
  { src: "/projects/blunder-home.webp", label: "Home page", alt: "Blunder Guard's home page: Watch the light before you move" },
  { src: "/projects/blunder-puzzles.webp", label: "Puzzles", alt: "A Blunder Guard puzzle, with black to move" },
];

function Shots({ ground, reveal }: { ground: string; reveal: React.ReactNode }) {
  const [shown, setShown] = useState(0);
  return (
    <div>
      <div className="tile-art" data-big="true" style={{ background: ground }}>
        {shown === 0 ? (
          <Game playing sizes={CARD} />
        ) : (
          <Image key={shown} src={SHOTS[shown].src} alt={SHOTS[shown].alt} fill sizes={CARD} loading="eager" className="object-top" />
        )}
        {reveal}
      </div>
      <div className="shots">
        {SHOTS.map((s, i) => (
          <button key={s.src} type="button" aria-label={s.label} aria-pressed={i === shown} onClick={() => setShown(i)}>
            <Image src={s.src} alt="" fill sizes="120px" loading="eager" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────── GenEstate ───────────── */

/** An empty room and the same room staged; the pointer moves the line between them. */
function Room({ big, sizes }: { big: boolean; sizes: string }) {
  const box = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const cut = (percent: number) => box.current?.style.setProperty("--cut", `${Math.max(0, Math.min(100, percent))}%`);
  const follow = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - r.left) / r.width) * 100;
    cut(at);
    // the arrow keys carry on from wherever the pointer left it
    if (range.current) range.current.value = String(at);
  };
  return (
    <div ref={box} className="room" onPointerMove={follow} onPointerDown={follow}>
      <Image src="/projects/genestate-empty.webp" alt="An empty bedroom" fill sizes={sizes} loading="eager" />
      <Image src="/projects/genestate-staged.webp" alt="The same bedroom, furnished by GenEstate" fill sizes={sizes} loading="eager" className="room-staged" />
      <span className="room-line" aria-hidden="true" />
      {big && (
        <input
          ref={range}
          type="range"
          defaultValue={50}
          aria-label="Slide between the empty room and the staged one"
          onChange={(e) => cut(Number(e.currentTarget.value))}
        />
      )}
    </div>
  );
}

/* ───────────── drawn from the figures ───────────── */

/** Two bars, to scale. */
function Triage() {
  return (
    <div className="triage">
      <p>Time to triage a case</p>
      <p>15 min</p>
      <p>&lt;5 min</p>
    </div>
  );
}

function Answer() {
  return (
    <div className="answer">
      <small>Example</small>
      <p>What&apos;s the late penalty in my systems course?</p>
      <p>
        10% a day, up to three days.
        <b>outline.pdf, page 4</b>
      </p>
    </div>
  );
}

function Flow() {
  return (
    <div className="flow">
      <p>
        up to <b>2,000</b> leads
      </p>
      <i />
      <p>
        written by <b>GPT</b> in n8n
      </p>
      <i />
      <p>
        up to <b>200</b> emails
      </p>
    </div>
  );
}
