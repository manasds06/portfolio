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

/**
 * Real pictures of an app. The frames play in order while the tile is pointed
 * at, and once inside the card, where the rest can be flipped to.
 */
interface Pictures {
  frames: string[];
  alt: string;
  /** how long each frame stays */
  pace: number;
  /** what the frames show, on the button that plays them */
  label: string;
  /** keep the middle in view when the frame is wider than the picture, not the top */
  centred?: boolean;
  more: { file: string; label: string; alt: string }[];
}

const PICTURES: Record<string, Pictures> = {
  blunder: {
    frames: ["blunder-1", "blunder-2", "blunder-3", "blunder-4", "blunder-5", "blunder-6"],
    alt: "A game in Blunder Guard, on a 3D board",
    pace: 950,
    label: "Watch a game",
    more: [
      { file: "blunder-home", label: "Home page", alt: "Blunder Guard's home page: Watch the light before you move" },
      { file: "blunder-puzzles", label: "Puzzles", alt: "A Blunder Guard puzzle, with black to move" },
    ],
  },
  clarity: {
    frames: ["palladium"],
    alt: "Palladium's logo",
    pace: 0,
    label: "Palladium",
    centred: true,
    more: [],
  },
  ledger: {
    frames: ["ledger-1", "ledger-2", "ledger-3"],
    alt: "Two brokerages' books that disagree in two places, then the proposed fix, then the books matching",
    pace: 1700,
    label: "Watch a fix",
    more: [{ file: "ledger-queue", label: "Work queue", alt: "The work queue: 8 transfers need a person" }],
  },
  council: {
    frames: ["council-evening"],
    alt: "An evening in the demo, on made-up data: the rules allowed 1 of 5 trades and the council made it smaller",
    pace: 0,
    label: "The evening",
    more: [{ file: "council-trade", label: "One trade", alt: "One made-up trade, with a score from each of the three reviewers" }],
  },
  rentbook: {
    frames: ["rentbook-home"],
    alt: "The landlord's dashboard, with made-up properties and rent",
    pace: 0,
    label: "Dashboard",
    more: [
      { file: "rentbook-rent", label: "Rent", alt: "Rent collection, with one payment waiting to be confirmed" },
      { file: "rentbook-tenant", label: "Tenant's side", alt: "What a tenant sees: their unit, rent and lease dates" },
    ],
  },
  outreach: {
    // rests on the finished run, then plays it from the start
    frames: ["outreach-3", "outreach-1", "outreach-2", "outreach-3"],
    alt: "The workflow, redrawn: contacts come out of Airtable, an AI agent writes an email for each, and the results go to Google Sheets",
    pace: 1300,
    label: "Watch a run",
    centred: true,
    more: [{ file: "outreach-n8n", label: "In n8n", alt: "The same workflow in the n8n editor, after a finished run" }],
  },
};

export default function ProjectArt({ p, big = false, lit = false, delay }: ArtProps) {
  const [ground, accent] = p.art;
  const sizes = big ? CARD : TILE;
  const reveal = big ? <PixelReveal color={ground} delay={delay} cell={14} duration={700} /> : <PixelReveal color={ground} delay={delay} />;
  const pictures = PICTURES[p.id];
  if (pictures && big) return <Shots pictures={pictures} ground={ground} reveal={reveal} />;
  return (
    <div className="tile-art" data-big={big} data-drawn={!pictures && p.id !== "genestate"} style={{ background: ground, "--accent": accent } as React.CSSProperties}>
      {pictures && <Frames pictures={pictures} playing={lit} loop sizes={sizes} />}
      {p.id === "genestate" && <Room big={big} sizes={sizes} />}
      {p.id === "a2l" && <Session />}
      {reveal}
    </div>
  );
}

/* ───────────── real pictures ───────────── */

const src = (file: string) => `/projects/${file}.webp`;

function Frames({ pictures, playing, loop = false, sizes }: { pictures: Pictures; playing: boolean; loop?: boolean; sizes: string }) {
  const { frames, alt, pace, centred } = pictures;
  const [at, setAt] = useState(0);
  const [wanted, setWanted] = useState(false);

  useEffect(() => {
    if (!playing || frames.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let k = 0;
    // fetch the rest only once someone wants to see them
    const fetch = window.setTimeout(() => setWanted(true), 0);
    const timer = window.setInterval(() => {
      k++;
      if (k >= frames.length) {
        if (!loop) return window.clearInterval(timer);
        k = 0;
      }
      setAt(k);
    }, pace);
    return () => {
      window.clearTimeout(fetch);
      window.clearInterval(timer);
      setAt(0);
    };
  }, [playing, loop, frames, pace]);

  return (
    <>
      {frames.map(
        (f, i) =>
          (i === 0 || wanted) && (
            <Image
              key={i}
              src={src(f)}
              alt={i === 0 ? alt : ""}
              fill
              sizes={sizes}
              loading="eager"
              className="game-frame"
              // each frame fades in over the last, which stays put underneath
              style={{ opacity: i <= at ? 1 : 0, objectPosition: centred ? "50% 50%" : undefined }}
              data-covered={i !== at}
            />
          ),
      )}
    </>
  );
}

function Shots({ pictures, ground, reveal }: { pictures: Pictures; ground: string; reveal: React.ReactNode }) {
  const [shown, setShown] = useState(0);
  const other = pictures.more[shown - 1];
  const buttons = [{ file: pictures.frames[0], label: pictures.label }, ...pictures.more];
  return (
    <div>
      <div className="tile-art" data-big="true" data-drawn={!pictures.more.length} style={{ background: ground }}>
        {other ? (
          <Image key={other.file} src={src(other.file)} alt={other.alt} fill sizes={CARD} loading="eager" className={pictures.centred ? undefined : "object-top"} />
        ) : (
          <Frames pictures={pictures} playing sizes={CARD} />
        )}
        {reveal}
      </div>
      {buttons.length > 1 && (
        <div className="shots">
          {buttons.map((s, i) => (
            <button key={s.file} type="button" aria-label={s.label} aria-pressed={i === shown} onClick={() => setShown(i)}>
              <Image src={src(s.file)} alt="" fill sizes="120px" loading="eager" />
            </button>
          ))}
        </div>
      )}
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

/* ───────────── a terminal session ───────────── */

/** A question put to the server from Claude Code, in McMaster's maroon and gold. */
function Session() {
  return (
    <div className="session">
      <p className="session-top">
        <b>✻ Claude Code</b> example session
      </p>
      <p className="session-ask">What&apos;s the late penalty in my systems course?</p>
      <p className="session-step">
        <b>brightspace</b> search_course_materials
        <span>outline.pdf, page 4</span>
      </p>
      <p className="session-step">10% a day, up to three days.</p>
      <p className="session-input" aria-hidden="true" />
    </div>
  );
}
