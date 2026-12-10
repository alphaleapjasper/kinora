"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUp, Copy, Film, Layers, ShieldCheck, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Badge, Button, cn, timeAgo } from "@/components/ui";
import { TemplatePoster, projectCover } from "@/components/Poster";
import { FORMAT_META } from "@/lib/project";
import { TEMPLATES, templateDuration } from "@/lib/templates";
import { FORMATS, type Format } from "@/lib/types";
import { useAccount, useProjects } from "@/lib/store";
import { TrashSection } from "@/components/account/AccountUI";
import { deleteProject, duplicateProject, openProject, startFromIdea } from "@/lib/actions";

const EXAMPLES = [
  "A 20-second ad for my bakery's pistachio croissant",
  "A kids' lesson about why the sky is blue, for 5-year-olds",
  "Episode 1 of a vertical drama: a waitress learns she's a secret heiress",
  "A cozy lo-fi music video of a rainy Tokyo night",
  "Explain how compound interest works in 60 seconds",
  "A two-sentence horror story set in an empty elevator",
];

export default function HomePage() {
  // An idea handed over from the landing page (/app?idea=...) pre-fills the box.
  const handedIdea = useSearchParams().get("idea")?.slice(0, 400) ?? "";
  const [idea, setIdea] = useState(handedIdea);
  const [format, setFormat] = useState<Format | "auto">("auto");
  const [exampleIdx, setExampleIdx] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const projects = useProjects((s) => s.projects);
  const signedIn = useAccount((s) => s.status === "signed-in");
  const recent = useMemo(() => Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8), [projects]);
  const featured = TEMPLATES.filter((t) => t.featured).slice(0, 8);

  useEffect(() => {
    const iv = setInterval(() => setExampleIdx((i) => (i + 1) % EXAMPLES.length), 3800);
    return () => clearInterval(iv);
  }, []);

  const submit = () => {
    const text = idea.trim();
    if (!text) {
      ref.current?.focus();
      return;
    }
    startFromIdea(text, format === "auto" ? undefined : format);
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-[-260px] h-[620px] w-[1100px] -translate-x-1/2 rounded-full opacity-[0.22] blur-[110px]" style={{ background: "radial-gradient(closest-side, #8b7cff, transparent), radial-gradient(closest-side, #ec6bc9 0%, transparent 70%)" }} />
        <div className="absolute right-[12%] top-[40px] h-[300px] w-[420px] rounded-full bg-ember opacity-[0.10] blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-[1180px] px-8 pb-24 pt-16">
        {/* Hero */}
        <section className="mx-auto max-w-[820px] text-center">
          <div className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[12px] text-fog-300">
            <Sparkles className="h-3.5 w-3.5 text-ember" />
            Your AI film crew, with a Director you can talk to
          </div>
          <h1 className="animate-rise mt-6 font-display text-[64px] leading-[1.02] tracking-[-0.01em] text-fog-50 [animation-delay:60ms]">
            Direct <em className="text-brand not-italic [font-style:italic]">anything</em>.
            <br />
            No experience needed.
          </h1>
          <p className="animate-rise mx-auto mt-5 max-w-[600px] text-[16px] leading-relaxed text-fog-400 [animation-delay:120ms]">
            Describe an idea in one sentence. Kinora plans every scene, keeps your characters looking the same, previews the look cheaply, and only spends credits when you say so.
          </p>

          <div className="animate-rise ring-brand mt-9 rounded-[22px] bg-ink-850/90 p-2 text-left shadow-2xl shadow-black/50 backdrop-blur [animation-delay:180ms]">
            <textarea
              ref={ref}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={3}
              aria-label="Describe your video idea"
              placeholder={EXAMPLES[exampleIdx]}
              className="block min-h-[92px] w-full resize-none bg-transparent px-4 pt-3 text-[17px] leading-relaxed text-fog-50 outline-none placeholder:text-fog-600"
            />
            <div className="flex flex-wrap items-center gap-2 px-2 pb-1 pt-2">
              <div className="flex flex-1 flex-wrap gap-1.5" role="radiogroup" aria-label="Format">
                <FormatChip active={format === "auto"} onClick={() => setFormat("auto")}>
                  <Wand2 className="h-3 w-3" /> Auto
                </FormatChip>
                {FORMATS.map((f) => (
                  <FormatChip key={f} active={format === f} onClick={() => setFormat(f)} title={FORMAT_META[f].blurb}>
                    {FORMAT_META[f].label}
                  </FormatChip>
                ))}
              </div>
              <Button variant="primary" size="md" onClick={submit} className="rounded-full pl-5 pr-4">
                Start directing <ArrowUp className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="animate-rise mt-5 flex flex-wrap justify-center gap-2 [animation-delay:240ms]">
            {EXAMPLES.slice(0, 4).map((e) => (
              <button key={e} onClick={() => setIdea(e)} className="rounded-full border border-white/[0.06] px-3 py-1.5 text-[12.5px] text-fog-400 transition-colors hover:border-white/15 hover:text-fog-100">
                {e}
              </button>
            ))}
          </div>
        </section>

        {/* Recent */}
        {recent.length > 0 && (
          <section className="mt-20">
            <SectionHead title="Pick up where you left off" />
            <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {recent.map((p) => (
                <div key={p.id} className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-850 text-left transition-all hover:-translate-y-0.5 hover:border-white/15">
                  <button onClick={() => openProject(p.id)} className="block w-full text-left">
                    <div className="relative aspect-[16/10] overflow-hidden bg-ink-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={projectCover(p)} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 to-transparent" />
                      <Badge className="absolute left-2.5 top-2.5 bg-black/50 backdrop-blur">{FORMAT_META[p.format].label}</Badge>
                    </div>
                    <div className="p-3.5">
                      <div className="truncate text-[14px] font-medium text-fog-50">{p.title}</div>
                      <div className="mt-0.5 text-[12px] text-fog-500">
                        {p.scenes.length} scenes · {Math.round(p.scenes.reduce((a, s) => a + s.durationSec, 0))}s · {timeAgo(p.updatedAt)}
                      </div>
                    </div>
                  </button>
                  <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <button onClick={() => duplicateProject(p.id)} className="grid h-7 w-7 place-items-center rounded-lg bg-black/60 text-fog-200 backdrop-blur hover:text-white" title="Duplicate" aria-label={`Duplicate ${p.title}`}>
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(signedIn ? `Move “${p.title}” to the Trash? You can restore it for 30 days.` : `Delete “${p.title}”? Guest projects can't be recovered.`)) void deleteProject(p.id);
                      }}
                      className="grid h-7 w-7 place-items-center rounded-lg bg-black/60 text-fog-200 backdrop-blur hover:text-danger"
                      title="Delete"
                      aria-label={`Delete ${p.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <TrashSection />

        {/* Featured workflows */}
        <section className="mt-20">
          <SectionHead title="Start from a proven workflow" action={<Link href="/explore" className="inline-flex items-center gap-1 text-[13px] text-fog-400 hover:text-fog-50">Explore all {TEMPLATES.length} <ArrowRight className="h-3.5 w-3.5" /></Link>} />
          <p className="mt-1.5 text-[14px] text-fog-500">Every workflow is a recipe: swap in your own idea, product or characters and keep what works.</p>
          <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {featured.map((t) => (
              <Link key={t.id} href={`/explore?t=${t.id}`} className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-850 transition-all hover:-translate-y-0.5 hover:border-white/15">
                <div className="relative aspect-[3/4] overflow-hidden">
                  <TemplatePoster t={t} aspect="9:16" className="transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-ember">{t.genre}</div>
                    <div className="mt-1 font-display text-[22px] leading-tight text-fog-50">{t.title}</div>
                    <div className="mt-1 text-[12px] text-fog-400">
                      {FORMAT_META[t.format].label} · {templateDuration(t)}s · {(t.remixes / 1000).toFixed(1)}k remixes
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mt-20 grid gap-4 md:grid-cols-3">
          {[
            { icon: Sparkles, title: "Say it, see it planned", body: "The Director turns one sentence into a storyboard with scenes, shots, a cast and a look. Change anything by asking, or by hand." },
            { icon: Layers, title: "Preview before you pay", body: "Keyframes cost a fraction of video. Lock your cast and style once, and every shot stays consistent. Failed generations are free." },
            { icon: Film, title: "Edit, remix, publish", body: "Trim on the timeline, rewire the workflow on the canvas, remix it for episode 2, and export with Content Credentials." },
          ].map((s, i) => (
            <div key={s.title} className="rounded-2xl border border-white/[0.06] bg-gradient-to-b from-white/[0.03] to-transparent p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.05]">
                  <s.icon className="h-4.5 w-4.5 text-ember" />
                </span>
                <span className="font-mono text-[12px] text-fog-600">0{i + 1}</span>
              </div>
              <div className="mt-4 text-[15px] font-semibold text-fog-50">{s.title}</div>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog-400">{s.body}</p>
            </div>
          ))}
        </section>

        <footer className="mt-16 flex items-center justify-center gap-2 text-[12px] text-fog-600">
          <ShieldCheck className="h-3.5 w-3.5" /> Every export carries C2PA Content Credentials and an AI-generated label.
        </footer>
      </div>
    </div>
  );
}

function FormatChip({ active, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      role="radio"
      aria-checked={active}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[12px] transition-colors",
        active ? "border-violet/50 bg-violet/15 text-fog-50" : "border-white/[0.07] text-fog-400 hover:border-white/15 hover:text-fog-100",
        className,
      )}
      {...props}
    />
  );
}

function SectionHead({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between">
      <h2 className="font-display text-[30px] leading-none text-fog-50">{title}</h2>
      {action}
    </div>
  );
}
