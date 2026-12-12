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
    <header className={`fixed inset-x-0 top-0 z-50 bg-[#111111] text-white transition-[border-color] duration-300 ${scrolled || open ? "border-b-[3px] border-[#FFD60A]" : "border-b-[3px] border-[#111111]"}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8" aria-label="Main">
        <Link href="/" aria-label="Kinora home" className="shrink-0 [--slide-bg:#111111]">
          <Wordmark />
        </Link>
        <ul className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="px-3 py-2 text-[15px] font-semibold text-[#D6D6D6] transition-colors hover:text-white">
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <a href={GITHUB_URL} className="hidden items-center gap-2 border-2 border-white/80 px-3 py-[7px] text-[14px] font-semibold text-white transition-colors hover:border-white sm:inline-flex" aria-label={stars ? `Kinora on GitHub, ${stars} stars` : "Kinora on GitHub"}>
            <GithubIcon className="h-4 w-4" />
            <span>GitHub</span>
            {stars !== null && (
              <span className="inline-flex items-center gap-1 border-l-2 border-white/40 pl-2 text-[#D6D6D6]">
                <Star className="h-3.5 w-3.5" aria-hidden /> {fmt(stars)}
              </span>
            )}
          </a>
          <Link href={APP_PATH} className="hidden bg-[#FFD60A] px-4 py-[9px] text-[14px] font-bold text-[#111111] transition-transform hover:-translate-y-0.5 sm:inline-flex">
            Start directing free
          </Link>
          <button className="grid h-10 w-10 place-items-center text-white lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] border-t-[3px] border-[#FFD60A] bg-[#111111] px-5 pb-10 pt-4 lg:hidden">
          <ul className="space-y-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={() => setOpen(false)} className="block px-3 py-3 font-poster text-[28px] text-white">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            <Link href={APP_PATH} className="bg-[#FFD60A] px-5 py-3.5 text-center text-[16px] font-bold text-[#111111]">
              Start directing free
            </Link>
            <a href={GITHUB_URL} className="inline-flex items-center justify-center gap-2 border-[3px] border-white px-5 py-3.5 text-[16px] font-bold text-white">
              <GithubIcon className="h-4 w-4" /> Star on GitHub
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
