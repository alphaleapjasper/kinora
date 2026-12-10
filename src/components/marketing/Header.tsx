"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, Star, X } from "lucide-react";
import { APP_PATH, GITHUB_URL, NAV, STAR_DISPLAY_MIN } from "@/lib/site";
import { GithubIcon, Wordmark } from "./Logo";

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export function Header({ stars: rawStars }: { stars: number | null }) {
  const stars = rawStars !== null && rawStars >= STAR_DISPLAY_MIN ? rawStars : null;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-[background,border-color,backdrop-filter] duration-300 ${scrolled || open ? "border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8" aria-label="Main">
        <Link href="/" aria-label="Kinora home" className="shrink-0">
          <Wordmark />
        </Link>
        <ul className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="rounded-lg px-3 py-2 text-[14px] text-fog-300 transition-colors hover:text-fog-50">
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <a href={GITHUB_URL} className="hidden items-center gap-2 rounded-xl border border-white/[0.08] px-3 py-2 text-[13.5px] text-fog-200 transition-colors hover:border-white/20 hover:text-fog-50 sm:inline-flex" aria-label={stars ? `Kinora on GitHub, ${stars} stars` : "Kinora on GitHub"}>
            <GithubIcon className="h-4 w-4" />
            <span>GitHub</span>
            {stars !== null && (
              <span className="inline-flex items-center gap-1 border-l border-white/10 pl-2 text-fog-400">
                <Star className="h-3.5 w-3.5" aria-hidden /> {fmt(stars)}
              </span>
            )}
          </a>
          <Link href={APP_PATH} className="hidden rounded-xl bg-fog-50 px-4 py-2 text-[14px] font-medium text-ink-950 transition-transform hover:scale-[1.03] sm:inline-flex">
            Start directing free
          </Link>
          <button className="grid h-10 w-10 place-items-center rounded-xl text-fog-100 lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] border-t border-white/[0.06] bg-ink-950 px-5 pb-10 pt-4 lg:hidden">
          <ul className="space-y-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-[18px] text-fog-100">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            <Link href={APP_PATH} className="rounded-2xl bg-fog-50 px-5 py-3.5 text-center text-[16px] font-medium text-ink-950">
              Start directing free
            </Link>
            <a href={GITHUB_URL} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 px-5 py-3.5 text-[16px] text-fog-100">
              <GithubIcon className="h-4 w-4" /> Star on GitHub
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
