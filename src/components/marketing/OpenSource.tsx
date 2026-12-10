import { ArrowUpRight, Star } from "lucide-react";
import { GITHUB_URL, STAR_DISPLAY_MIN } from "@/lib/site";
import { getGithubStars, getRequirementStats } from "@/server/marketing-data";
import { Counter, Reveal } from "./motion";
import { GithubIcon } from "./Logo";

export async function OpenSource() {
  const [stars, req] = await Promise.all([getGithubStars(), getRequirementStats()]);
  const stats = [
    { value: req.total, label: "requirements in the public spec" },
    { value: req.built, label: "built and verified with code evidence" },
    { value: 24, label: "remixable workflow templates" },
  ];
  return (
    <div className="mx-auto mt-14 grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:items-center">
      <Reveal>
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0 rounded-3xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
              <Counter to={s.value} className="font-display text-[clamp(1.7rem,4vw,3rem)] leading-none text-fog-50" />
              <p className="mt-3 text-[12px] leading-snug text-fog-400 sm:text-[13px]">{s.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-[16px] leading-relaxed text-fog-400">
          Every feature has a numbered requirement, and a checker in CI makes sure the spec and the code never drift apart. Want to know exactly what&apos;s built? It&apos;s all public.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={GITHUB_URL} className="inline-flex items-center gap-2 rounded-2xl bg-fog-50 px-5 py-3 text-[14px] font-medium text-ink-950 transition-transform hover:scale-[1.03]">
            <GithubIcon className="h-4 w-4" /> Star on GitHub
            {stars !== null && stars >= STAR_DISPLAY_MIN && (
              <span className="inline-flex items-center gap-1 border-l border-ink-950/15 pl-2">
                <Star className="h-3.5 w-3.5" aria-hidden /> {stars.toLocaleString("en-US")}
              </span>
            )}
          </a>
          <a href={`${GITHUB_URL}/blob/master/docs/requirements/RTM.md`} className="inline-flex items-center gap-1.5 rounded-2xl border border-white/12 px-5 py-3 text-[14px] text-fog-100 transition-colors hover:border-white/25">
            Read the requirements matrix <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </Reveal>
      <Reveal delay={0.1}>
        <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-900">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3 text-[12px] text-fog-500">
            <span>Terminal</span>
            <span>No keys needed</span>
          </div>
          <pre className="overflow-x-auto p-6 font-mono text-[13.5px] leading-7 text-fog-200">
            <code>
              <span className="text-fog-500">$ </span>git clone {GITHUB_URL}.git{"\n"}
              <span className="text-fog-500">$ </span>cd kinora && npm install{"\n"}
              <span className="text-fog-500">$ </span>npm run dev{"\n"}
              <span className="text-mint">✓ Ready on http://localhost:3000</span>
            </code>
          </pre>
        </div>
        <p className="mt-4 text-[13px] text-fog-500">Licensed under the GNU AGPL-3.0. Self-host it, study it, improve it.</p>
      </Reveal>
    </div>
  );
}
