"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/*
 * The header role, cycling through the four interchangeable titles. Each step
 * swaps exactly one word, so the loop reads as a single word flipping at a time:
 *
 *   Creative Technologist → Creative Engineer → Design Engineer
 *   → Design Technologist → Creative Technologist → …
 *
 * It starts on "Creative Technologist", which is what the server renders.
 */
const TITLES: [string, string][] = [
  ["Creative", "Technologist"],
  ["Creative", "Engineer"],
  ["Design", "Engineer"],
  ["Design", "Technologist"],
];

const INTERVAL_MS = 2800;

export function RoleFlip({ className = "" }: { className?: string }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      // Don't burn through the loop in a background tab.
      if (document.hidden) return;
      setIndex((i) => (i + 1) % TITLES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  const [first, second] = TITLES[index];

  return (
    <p className={`flex whitespace-nowrap ${className}`}>
      <span className="sr-only">Creative Technologist</span>
      <span aria-hidden className="flex gap-[1ch]">
        <FlipWord word={first} />
        <FlipWord word={second} />
      </span>
    </p>
  );
}

/* One word slot: the old word's letters roll up and out while the new word's
   roll in from below, letter by letter, and the slot eases to the new width. */
function FlipWord({ word }: { word: string }) {
  const [current, setCurrent] = useState(word);
  const [previous, setPrevious] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const slotRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);

  // Adjust state while rendering when the word prop changes.
  if (word !== current) {
    setPrevious(current);
    setCurrent(word);
    setGeneration((g) => g + 1);
  }

  // Pin the slot to the current word's width; the CSS transition eases it from
  // the previous width. Reading offsetWidth first commits the old width.
  useLayoutEffect(() => {
    const slot = slotRef.current;
    const measure = measureRef.current;
    if (slot && measure) slot.style.width = `${measure.offsetWidth}px`;
  }, [current]);

  return (
    <span
      ref={slotRef}
      className="role-flip-slot relative inline-block overflow-hidden"
    >
      {previous !== null && generation > 0 && (
        <Letters
          key={`out-${generation}`}
          text={previous}
          variant="out"
          className="absolute left-0 top-0"
        />
      )}
      <Letters
        key={`in-${generation}`}
        text={current}
        variant={generation > 0 ? "in" : "static"}
        ref={measureRef}
      />
    </span>
  );
}

function Letters({
  text,
  variant,
  className = "",
  ref,
}: {
  text: string;
  variant: "in" | "out" | "static";
  className?: string;
  ref?: React.Ref<HTMLSpanElement>;
}) {
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`}>
      {text.split("").map((char, i) => (
        <span
          key={i}
          className={variant === "static" ? "inline-block" : `role-flip-${variant} inline-block`}
          style={variant === "static" ? undefined : { animationDelay: `${i * 22}ms` }}
        >
          {char}
        </span>
      ))}
    </span>
  );
}
