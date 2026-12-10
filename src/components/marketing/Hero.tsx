import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { APP_PATH, GITHUB_URL } from "@/lib/site";
import { HeroIdeaBox } from "./HeroIdeaBox";
import { HeroSceneLoader } from "./HeroSceneLoader";
import { GithubIcon } from "./Logo";

/** Server-rendered hero: the headline is the largest paint; the 3D scene loads behind it later. */
export function Hero() {
  return (
    <section className="grain relative isolate flex min-h-[100svh] items-center overflow-hidden" aria-labelledby="hero-title">
      {/* Static backdrop (also the fallback when 3D is off) */}
      <div className="absolute inset-0 -z-20 bg-ink-950" aria-hidden>
        <div className="absolute right-[-10%] top-1/2 h-[70vmin] w-[70vmin] -translate-y-1/2 rounded-full opacity-70 blur-[90px] lg:right-[8%]" style={{ background: "conic-gradient(from 90deg, #8b7cff, #ec6bc9, #ff9e5e, #8b7cff)" }} />
        <div className="absolute right-[2%] top-1/2 hidden h-[30vmin] w-[30vmin] -translate-y-1/2 rounded-full lg:right-[20%] lg:block" style={{ background: "radial-gradient(circle at 35% 30%, #fff 0%, #ec6bc9 30%, #8b7cff 60%, transparent 72%)", animation: "float-orb 7s ease-in-out infinite" }} />
      </div>
      <div className="absolute inset-0 -z-10">
        <HeroSceneLoader />
      </div>
      {/* Legibility gradients over the scene */}
      <div className="pointer-events-none absolute inset-0 -z-[5] bg-[radial-gradient(ellipse_at_20%_50%,rgba(8,8,11,0.85)_0%,rgba(8,8,11,0.55)_40%,transparent_70%)] max-lg:bg-[radial-gradient(ellipse_at_50%_45%,rgba(8,8,11,0.82)_0%,rgba(8,8,11,0.5)_55%,transparent_85%)]" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-[5] h-48 bg-gradient-to-t from-ink-950 to-transparent" aria-hidden />

      <div className="mx-auto w-full max-w-7xl px-5 pb-24 pt-32 sm:px-8 lg:pt-36">
        <div className="flex max-w-2xl flex-col items-center text-center lg:items-start lg:text-left">
          <a href={GITHUB_URL} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[13px] text-fog-300 backdrop-blur transition-colors hover:border-white/20 hover:text-fog-50">
            <span className="h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_10px_#4fd1a5]" aria-hidden />
            Open source · AGPL-3.0
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </a>
          <h1 id="hero-title" className="mt-7 font-display text-[clamp(3rem,8vw,6.4rem)] leading-[0.95] tracking-[-0.02em] text-fog-50">
            Direct <span className="brand-text italic">anything.</span>
            <br />
            No experience needed.
          </h1>
          <p className="mt-7 max-w-xl text-[clamp(1.05rem,1.6vw,1.25rem)] leading-relaxed text-fog-300">
            Kinora is the AI film studio with a Director you can talk to. Describe a short, an ad, a micro-drama or a kids&apos; lesson in one sentence. It plans every scene, keeps your characters consistent, and edits with you.
          </p>
          <HeroIdeaBox />
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link href={APP_PATH} className="inline-flex items-center gap-2 rounded-2xl bg-fog-50 px-6 py-3.5 text-[15px] font-medium text-ink-950 transition-transform hover:scale-[1.03]">
              Start directing free <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a href={GITHUB_URL} className="inline-flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.03] px-6 py-3.5 text-[15px] text-fog-100 backdrop-blur transition-colors hover:border-white/25">
              <GithubIcon className="h-4 w-4" /> Star on GitHub
            </a>
          </div>
          <p className="mt-6 text-[13px] text-fog-500">No account needed · No card · Runs free in demo mode</p>
        </div>
      </div>

      <a href="#how-it-works" className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-fog-500 transition-colors hover:text-fog-200 md:flex">
        Scroll to see it work
        <span className="block h-10 w-px overflow-hidden bg-white/10" aria-hidden>
          <span className="block h-4 w-px bg-fog-200 [animation:scroll-hint_1.8s_ease-in-out_infinite]" />
        </span>
      </a>
    </section>
  );
}
