"use client";

import { useEffect, useRef, useState } from "react";
import { Decode } from "./Decode";

/**
 * "Ask the blob": a question field under the sentence. The blob ripples as
 * though it were thinking hard, then says something of no use at all. It is
 * a blob. Nothing typed here leaves the page.
 */

const ANSWERS = [
  "I'm a blob.",
  "No idea. I'm concrete.",
  "Good question. Anyway, slice me.",
  "I was hoping you'd know.",
  "Yes. Or no. One of those.",
  "Blob.",
  "I thought about it really hard. Nothing.",
  "Ask Manas. I only do round.",
  "Try the dots. They know things.",
  "Sorry, I was busy being a sphere.",
];

const PONDER = 1100;

export default function AskBlob({ onThinking }: { onThinking: (thinking: boolean) => void }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState<{ text: string; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef(0);
  /** answers not given yet, so none repeats until all have been heard */
  const left = useRef<string[]>([]);
  const count = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setAsked(q);
    setAnswer(null);
    onThinking(true);
    timer.current = window.setTimeout(() => {
      // it always introduces itself first
      if (!left.current.length) left.current = count.current ? [...ANSWERS] : ANSWERS.slice(1);
      const pick = Math.floor(Math.random() * left.current.length);
      const text = count.current ? left.current.splice(pick, 1)[0] : ANSWERS[0];
      setAnswer({ text, n: ++count.current });
      setQuestion("");
      setBusy(false);
      onThinking(false);
    }, PONDER);
  };

  return (
    <div className="ask pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center px-6">
      <div className="ask-answer pointer-events-auto" aria-live="polite">
        {busy && (
          <p className="text-white/60">
            <span className="sr-only">Thinking</span>
            <span aria-hidden="true">thinking…</span>
          </p>
        )}
        {answer && (
          <>
            <p className="ask-q">{asked}</p>
            <p>
              <Decode key={answer.n} text={answer.text} />
            </p>
            <button type="button" className="ask-clear" onClick={() => setAnswer(null)} aria-label="Clear the answer">
              <span aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      <form className="ask-form pointer-events-auto" onSubmit={ask}>
        <svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="7" cy="7" r="5" />
          <path d="m11 11 4 4" />
        </svg>
        <label htmlFor="ask-input" className="sr-only">
          Ask the blob a question
        </label>
        <input
          id="ask-input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={280}
          placeholder="Ask the blob anything"
          autoComplete="off"
        />
        <button type="submit" disabled={busy || !question.trim()} aria-label="Send question" className="ask-send">
          <span aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
