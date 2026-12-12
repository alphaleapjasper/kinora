"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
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
      className="group mt-9 flex w-full max-w-xl items-stretch border-[3px] border-[#111111] bg-white text-[#111111] outline-none transition-transform hover:-translate-y-0.5 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
    >
      <span className="sr-only">Try it: {HERO_IDEAS[i]}</span>
      <span className="min-w-0 flex-1 truncate px-4 py-4 text-left text-[17px] font-medium" aria-hidden>
        {idea.slice(0, n)}
        <span className="ml-0.5 inline-block h-[18px] w-[3px] translate-y-[3px] bg-[#111111] [animation:caret_1s_steps(1)_infinite]" />
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 bg-[#111111] px-5 text-[16px] font-bold text-white" aria-hidden>
        Try it <ArrowUpRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
      </span>
    </Link>
  );
}
