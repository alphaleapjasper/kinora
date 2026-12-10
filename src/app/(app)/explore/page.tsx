"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Clock, Repeat2, Search, Sparkles, Wand2, X } from "lucide-react";
import { Badge, Button, Credits, cn, inputCls } from "@/components/ui";
import { TemplatePoster } from "@/components/Poster";
import { NODE_ICONS, CATEGORY_TINT } from "@/components/canvas/icons";
import { FORMAT_META, pipelineFor } from "@/lib/project";
import { GENRES, TEMPLATES, getTemplate, projectFromTemplate, slotDefaults, templateDuration, type Template } from "@/lib/templates";
import { NODE_SPECS } from "@/lib/nodes";
import { fullProductionEstimate } from "@/lib/cost";
import { getStyle } from "@/lib/styles";
import { useUI } from "@/lib/store";
import { remixTemplateWithIdea, startFromTemplate } from "@/lib/actions";

export default function ExplorePage() {
  return (
    <Suspense fallback={null}>
      <Explore />
    </Suspense>
  );
}

function Explore() {
  const router = useRouter();
  const params = useSearchParams();
  const genre = useUI((s) => s.exploreGenre);
  const query = useUI((s) => s.exploreQuery);
  const set = useUI((s) => s.set);
  const selected = params.get("t") ? getTemplate(params.get("t")!) : undefined;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEMPLATES.filter((t) => (!genre || t.genre === genre) && (!q || `${t.title} ${t.tagline} ${t.genre} ${FORMAT_META[t.format].label} ${t.style}`.toLowerCase().includes(q)));
  }, [genre, query]);

  const counts = useMemo(() => Object.fromEntries(GENRES.map((g) => [g, TEMPLATES.filter((t) => t.genre === g).length])), []);
  const open = (t: Template | null) => router.replace(t ? `/explore?t=${t.id}` : "/explore", { scroll: false });

  return (
    <div className="relative flex h-full">
      <div className="@container h-full min-w-0 flex-1 overflow-y-auto scroll-thin">
        <div className="mx-auto max-w-[1240px] px-8 pb-24 pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-[48px] leading-none text-fog-50">Explore workflows</h1>
              <p className="mt-2 max-w-[560px] text-[14.5px] text-fog-400">Proven recipes for every kind of video. Use one as-is, fill in your own details, or ask the Director to adapt it to a brand-new idea.</p>
            </div>
            <label className="relative w-full max-w-[320px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fog-500" />
              <input value={query} onChange={(e) => set({ exploreQuery: e.target.value })} placeholder="Search bedtime, product, horror…" className={cn(inputCls, "h-10 rounded-xl pl-9")} aria-label="Search workflows" />
            </label>
          </div>

          <div className="sticky top-0 z-10 -mx-8 mt-7 bg-ink-950/85 px-8 py-3 backdrop-blur">
            <div className="flex gap-1.5 overflow-x-auto scroll-thin pb-1">
              <GenreChip active={!genre} onClick={() => set({ exploreGenre: null })}>
                All <span className="text-fog-600">{TEMPLATES.length}</span>
              </GenreChip>
              {GENRES.filter((g) => counts[g] > 0).map((g) => (
                <GenreChip key={g} active={genre === g} onClick={() => set({ exploreGenre: genre === g ? null : g })}>
                  {g} <span className="text-fog-600">{counts[g]}</span>
                </GenreChip>
              ))}
            </div>
          </div>

          {list.length === 0 ? (
            <div className="mt-16 text-center">
              <div className="font-display text-3xl text-fog-200">Nothing matches yet</div>
              <p className="mt-2 text-sm text-fog-500">Describe it to the Director instead. It can build any workflow from scratch.</p>
              <Button className="mt-5" onClick={() => set({ exploreGenre: null, exploreQuery: "" })}>
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 @min-[760px]:grid-cols-3 @min-[1000px]:grid-cols-4">
              {list.map((t) => (
                <TemplateCard key={t.id} t={t} active={selected?.id === t.id} onOpen={() => open(t)} />
              ))}
            </div>
          )}
        </div>
      </div>
      {selected && <TemplateSheet key={selected.id} t={selected} onClose={() => open(null)} />}
    </div>
  );
}

function GenreChip({ active, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
        active ? "border-transparent bg-fog-50 text-ink-950 [&>span]:text-ink-500" : "border-white/[0.07] text-fog-300 hover:border-white/15 hover:text-fog-50",
        className,
      )}
      {...props}
    />
  );
}

function TemplateCard({ t, active, onOpen }: { t: Template; active: boolean; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className={cn("group text-left", active && "[&_.poster]:ring-2 [&_.poster]:ring-violet")}>
      <div className="poster relative aspect-[4/5] overflow-hidden rounded-2xl bg-ink-800 ring-1 ring-white/[0.06] transition-all group-hover:ring-white/20">
        <TemplatePoster t={t} aspect={FORMAT_META[t.format].aspect === "16:9" ? "16:9" : "9:16"} className="transition-transform duration-700 group-hover:scale-[1.04]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          <Badge className="bg-black/55 backdrop-blur">{FORMAT_META[t.format].label}</Badge>
          {t.featured && (
            <Badge tone="ember" className="bg-black/55 backdrop-blur">
              <Sparkles className="h-3 w-3" /> Staff pick
            </Badge>
          )}
        </div>
        <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between text-[11.5px] text-fog-200">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {templateDuration(t)}s · {t.scenes.length} scenes
          </span>
          <span className="inline-flex items-center gap-1">
            <Repeat2 className="h-3 w-3" /> {t.remixes >= 1000 ? `${(t.remixes / 1000).toFixed(1)}k` : t.remixes}
          </span>
        </div>
        <div className="absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
          <span className="rounded-full bg-white/90 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-950 shadow-xl">View recipe</span>
        </div>
      </div>
      <div className="mt-3 px-0.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">{t.genre}</div>
        <div className="mt-0.5 text-[15px] font-semibold leading-snug text-fog-50">{t.title}</div>
        <div className="mt-1 line-clamp-2 text-[13px] leading-snug text-fog-400">{t.tagline}</div>
      </div>
    </button>
  );
}

function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] || `{${k}}`);
}

function TemplateSheet({ t, onClose }: { t: Template; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => slotDefaults(t));
  const [idea, setIdea] = useState("");
  const style = getStyle(t.style);
  const cost = useMemo(() => fullProductionEstimate(projectFromTemplate(t, values)), [t, values]);
  const pipeline = pipelineFor(t.format);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside className="animate-rise flex h-full w-[480px] shrink-0 flex-col border-l border-white/[0.06] bg-ink-900" aria-label={`${t.title} recipe`}>
      <div className="relative h-[220px] shrink-0 overflow-hidden">
        <TemplatePoster t={t} aspect="16:9" className="animate-kenburns" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/40 to-transparent" />
        <button onClick={onClose} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/50 text-fog-100 backdrop-blur hover:bg-black/70" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
        <div className="absolute inset-x-5 bottom-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-ember">
            {t.genre} · {FORMAT_META[t.format].label}
          </div>
          <h2 className="mt-1 font-display text-[34px] leading-[1.05] text-fog-50">{t.title}</h2>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6 pt-3 scroll-thin">
        <p className="text-[14px] leading-relaxed text-fog-300">{t.tagline}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge>{templateDuration(t)}s</Badge>
          <Badge>{t.scenes.length} scenes</Badge>
          <Badge>{FORMAT_META[t.format].aspect}</Badge>
          <Badge tone="violet">{style.name}</Badge>
          <Badge tone={t.difficulty === "Beginner" ? "mint" : t.difficulty === "Pro" ? "danger" : "amber"}>{t.difficulty}</Badge>
        </div>

        {t.slots.length > 0 && (
          <section>
            <SheetLabel>Make it yours</SheetLabel>
            <div className="mt-2 space-y-2.5">
              {t.slots.map((s) => (
                <label key={s.key} className="block">
                  <span className="text-[12px] text-fog-400">{s.label}</span>
                  <input value={values[s.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))} placeholder={s.placeholder} className={cn(inputCls, "mt-1")} />
                </label>
              ))}
            </div>
          </section>
        )}

        <section>
          <SheetLabel>Workflow</SheetLabel>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {pipeline.map((k, i) => {
              const Icon = NODE_ICONS[k];
              const spec = NODE_SPECS[k];
              return (
                <span key={k} className="inline-flex items-center gap-1">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[12px] text-fog-200" title={spec.description}>
                    <Icon className="h-3.5 w-3.5" style={{ color: CATEGORY_TINT[spec.category] }} />
                    {spec.label}
                  </span>
                  {i < pipeline.length - 1 && <ArrowRight className="h-3 w-3 text-fog-600" />}
                </span>
              );
            })}
          </div>
        </section>

        <section>
          <SheetLabel>Storyboard</SheetLabel>
          <ol className="mt-2 space-y-2">
            {t.scenes.map(([title, narration, visual, shot, , dur], i) => (
              <li key={i} className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-fog-100">
                    <span className="mr-1.5 font-mono text-fog-600">{String(i + 1).padStart(2, "0")}</span>
                    {fill(title, values)}
                  </span>
                  <span className="text-fog-500">
                    {shot} · {dur}s
                  </span>
                </div>
                {narration && <p className="mt-1.5 text-[13px] leading-snug text-fog-300">“{fill(narration, values)}”</p>}
                <p className="mt-1 text-[12px] leading-snug text-fog-500">{fill(visual, values)}</p>
              </li>
            ))}
          </ol>
        </section>

        {t.cast.length > 0 && (
          <section>
            <SheetLabel>Cast (locked for consistency)</SheetLabel>
            <div className="mt-2 space-y-1.5">
              {t.cast.map((c) => (
                <div key={c.name} className="text-[13px] text-fog-300">
                  <span className="font-medium text-fog-100">{fill(c.name, values)}</span> · {fill(c.description, values)}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="shrink-0 space-y-3 border-t border-white/[0.06] bg-ink-900 p-4">
        <div className="flex items-center justify-between text-[12px] text-fog-500">
          <span>Storyboard is free. Full production ≈</span>
          <Credits value={cost.total} className="text-fog-200" />
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={() => startFromTemplate(t, values)}>
          Use this workflow
        </Button>
        <div className="rounded-xl border border-white/[0.07] bg-ink-850 p-2">
          <div className="flex items-center gap-2">
            <Wand2 className="ml-1 h-4 w-4 shrink-0 text-violet" />
            <input
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && idea.trim() && remixTemplateWithIdea(t, idea.trim())}
              placeholder="Or remix it with a new idea: “a cat who runs a bakery”"
              className="h-9 min-w-0 flex-1 bg-transparent text-[13px] text-fog-50 outline-none placeholder:text-fog-600"
              aria-label="Remix with my idea"
            />
            <Button size="sm" variant="secondary" disabled={!idea.trim()} onClick={() => remixTemplateWithIdea(t, idea.trim())}>
              Remix
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}

function SheetLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">{children}</div>;
}
