"use client";

import { useEffect, useState } from "react";

// The search box's grey text, stepping through food that is really on the menu. Its own
// component, so the timer redraws these few letters and not the page.
export function SearchHint({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (words.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => { if (!document.hidden) setIndex((current) => current + 1); }, 2600);
    return () => window.clearInterval(timer);
  }, [words]);
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-11 flex items-center gap-[0.3em] overflow-hidden text-base font-medium text-ink-2">
      Search <span key={index} className="hint inline-block">{words.length ? `“${words[index % words.length]}”` : "dishes or kitchens"}</span>
    </span>
  );
}
