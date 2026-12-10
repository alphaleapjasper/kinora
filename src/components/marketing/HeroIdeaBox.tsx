"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { APP_PATH, HERO_IDEAS } from "@/lib/site";

/** A typewriter cycling example ideas; clicking hands the idea to the app (/app?idea=…). */
export function HeroIdeaBox() {
  const [i, setI] = useState(0);
  const [n, setN] = useState<number>(HERO_IDEAS[0].length);
  const [phase, setPhase] = useState<"type" | "hold" | "erase">("hold");
  const idea = HERO_IDEAS[i];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === "hold") t = setTimeout(() => setPhase("erase"), 2600);
    else if (phase === "erase") t = n > 0 ? setTimeout(() => setN((x) => x - 1), 14) : setTimeout(() => (setI((x) => (x + 1) % HERO_IDEAS.length), setPhase("type")), 200);
    else t = n < idea.length ? setTimeout(() => setN((x) => x + 1), 32) : setTimeout(() => setPhase("hold"), 0);
    return () => clearTimeout(t);
  }, [phase, n, idea.length]);

  return (
    <Link
      href={`${APP_PATH}?idea=${encodeURIComponent(idea)}`}
      className="brand-border group mt-9 flex w-full max-w-xl items-center gap-3 rounded-2xl p-2 pl-4 shadow-[0_20px_80px_-20px_rgba(139,124,255,0.45)] transition-transform hover:scale-[1.01]"
    >
      <span className="sr-only">Try it: {HERO_IDEAS[i]}</span>
      <Sparkles className="h-4 w-4 shrink-0 text-rose" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-left text-[15px] text-fog-100" aria-hidden>
        {idea.slice(0, n)}
        <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-[3px] bg-fog-200 [animation:caret_1s_steps(1)_infinite]" />
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-[14px] font-medium text-white" style={{ background: "var(--brand)" }} aria-hidden>
        Try it <ArrowUp className="h-4 w-4 rotate-45 transition-transform group-hover:rotate-90" aria-hidden />
      </span>
    </Link>
  );
}
