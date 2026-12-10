import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { APP_PATH, GITHUB_URL } from "@/lib/site";
import { GithubIcon } from "./Logo";
import { Reveal } from "./motion";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden px-5 py-32 sm:px-8 sm:py-44" aria-labelledby="cta-title">
      <div className="absolute left-1/2 top-1/2 -z-10 h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45 blur-[110px]" style={{ background: "conic-gradient(from 0deg, #8b7cff, #ec6bc9, #ff9e5e, #8b7cff)", animation: "spin-slow 24s linear infinite" }} aria-hidden />
      <Reveal className="mx-auto max-w-3xl text-center">
        <h2 id="cta-title" className="font-display text-[clamp(2.8rem,7vw,5.6rem)] leading-[0.98] tracking-[-0.02em] text-fog-50">
          Your next video is <span className="brand-text italic">one sentence</span> away.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-[18px] text-fog-300">Free to try, no account needed. Open source forever.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href={APP_PATH} className="inline-flex items-center gap-2 rounded-2xl bg-fog-50 px-7 py-4 text-[16px] font-medium text-ink-950 transition-transform hover:scale-[1.04]">
            Start directing free <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <a href={GITHUB_URL} className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-ink-950/40 px-7 py-4 text-[16px] text-fog-100 backdrop-blur transition-colors hover:border-white/30">
            <GithubIcon className="h-4 w-4" /> Star on GitHub
          </a>
        </div>
      </Reveal>
    </section>
  );
}
