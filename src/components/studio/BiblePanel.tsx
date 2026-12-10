"use client";

import { useState } from "react";
import { Lock, Plus, Repeat2, Trash2, UserRound, Wand2 } from "lucide-react";
import { Button, IconButton, Select, Toggle, cn, inputCls, useCommit } from "../ui";
import { mutate } from "./Studio";
import { STYLE_PRESETS } from "@/lib/styles";
import { addCharacter, removeCharacter, setCaptions, setMusic, setProject, updateCharacter, updateStyle } from "@/lib/commands";
import { getTemplate } from "@/lib/templates";
import { startFromTemplate } from "@/lib/actions";
import { sendToDirector } from "@/lib/agent/client";
import { usageFrom, useWallet } from "@/lib/store";
import { CAPTION_STYLES, type CaptionStyle, type Character, type Project } from "@/lib/types";

export function BiblePanel({ project }: { project: Project }) {
  const notes = useCommit(project.bible.style.notes, (v) => mutate(project.id, (p) => updateStyle(p, { notes: v.slice(0, 240) })), { allowEmpty: true, multiline: true });
  const mood = useCommit(project.audio.music?.mood ?? "", (v) => mutate(project.id, (p) => setMusic(p, { enabled: true, mood: v.slice(0, 60) })));
  const template = project.templateId ? getTemplate(project.templateId) : undefined;

  return (
    <aside className="h-full w-[340px] shrink-0 overflow-y-auto border-l border-white/[0.05] bg-ink-900/50 scroll-thin" aria-label="Story Bible">
      <div className="px-5 pb-3 pt-6">
        <div className="font-display text-[24px] leading-none text-fog-50">Story Bible</div>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-fog-500">Locked into every shot, so your characters and look stay consistent from scene to scene.</p>
      </div>

      <Section title="Look">
        <div className="grid grid-cols-2 gap-2">
          {STYLE_PRESETS.map((s) => {
            const on = project.bible.style.preset === s.id;
            return (
              <button
                key={s.id}
                onClick={() => mutate(project.id, (p) => updateStyle(p, { preset: s.id as never }))}
                aria-pressed={on}
                className={cn("group relative h-14 overflow-hidden rounded-xl text-left transition-all", on ? "ring-2 ring-violet" : "ring-1 ring-white/[0.06] hover:ring-white/20")}
                style={{ background: `linear-gradient(135deg, ${s.palette[0]} 0%, ${s.palette[1]} 45%, ${s.palette[2]} 85%, ${s.palette[3]} 120%)` }}
              >
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-1.5 left-2 text-[12px] font-semibold text-white drop-shadow">{s.name}</span>
              </button>
            );
          })}
        </div>
        <textarea {...notes} rows={2} placeholder="Style notes, e.g. “golden hour, lots of fog, muted greens”" className={cn(inputCls, "mt-2.5 resize-none text-[13px] [field-sizing:content]")} />
      </Section>

      <Section
        title="Cast"
        action={
          <Button size="xs" variant="ghost" onClick={() => mutate(project.id, (p) => addCharacter(p, { name: `Character ${p.bible.cast.length + 1}`, description: "Age, hair, outfit, one distinctive detail" }))}>
            <Plus className="h-3 w-3" /> Add
          </Button>
        }
      >
        {project.bible.cast.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] p-4 text-center text-[12.5px] text-fog-500">
            <UserRound className="mx-auto mb-1.5 h-5 w-5 text-fog-600" />
            No characters yet. Add one to keep them looking the same in every shot.
          </div>
        ) : (
          <div className="space-y-2">
            {project.bible.cast.map((c) => (
              <CharacterCard key={c.id} project={project} c={c} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Sound">
        <Row label="Voiceover" hint="Narration and dialogue">
          <Toggle checked={project.audio.voiceover} onChange={(v) => mutate(project.id, (p) => setProject(p, { voiceover: v }))} label="Voiceover" />
        </Row>
        <Row label="Music" hint={project.audio.music ? "Original score" : "Off"}>
          <Toggle checked={!!project.audio.music} onChange={(v) => mutate(project.id, (p) => setMusic(p, { enabled: v }))} label="Music" />
        </Row>
        {project.audio.music && <input {...mood} placeholder="Mood, e.g. warm piano" className={cn(inputCls, "mb-2 h-8 text-[13px]")} />}
        <Row label="Captions">
          <Select<CaptionStyle | "off">
            value={project.audio.captions ?? "off"}
            options={[{ value: "off", label: "Off" }, ...CAPTION_STYLES.map((c) => ({ value: c, label: c.replace("-", " ") }))]}
            onChange={(v) => mutate(project.id, (p) => setCaptions(p, { style: v }))}
            className="w-[120px]"
          />
        </Row>
      </Section>

      <Section title="Safety & spending">
        <Row label="Kids-safe mode" hint="Gentle prompts, strict filters, COPPA-ready export">
          <Toggle checked={project.settings.kidsSafe} onChange={(v) => mutate(project.id, (p) => setProject(p, { kidsSafe: v }))} label="Kids-safe mode" />
        </Row>
        <Row label="Ask before spending" hint={project.settings.autoApproveBelow ? `Auto-approve jobs under ${project.settings.autoApproveBelow} credits` : "Always show the cost first"}>
          <Select
            value={String(project.settings.autoApproveBelow)}
            options={[
              { value: "0", label: "Always" },
              { value: "30", label: "Over 30" },
              { value: "60", label: "Over 60" },
              { value: "150", label: "Over 150" },
            ]}
            onChange={(v) => mutate(project.id, (p) => ({ ...p, settings: { ...p.settings, autoApproveBelow: Number(v) } }))}
            className="w-[100px]"
          />
        </Row>
        <BudgetRow project={project} />
      </Section>

      <RecipeSection project={project} templateTitle={template?.title} />
    </aside>
  );
}

const BUDGET_STEPS = [500, 1000, 2000, 5000, 10000, 25000];

function BudgetRow({ project }: { project: Project }) {
  const used = useWallet((w) => usageFrom(w, project.id));
  const cap = project.settings.budgetCredits;
  const steps = BUDGET_STEPS.includes(cap) ? BUDGET_STEPS : [...BUDGET_STEPS, cap].sort((a, b) => a - b);
  const pct = cap > 0 ? Math.min(1, used / cap) : 0;
  return (
    <div>
      <Row label="Budget cap" hint={`${used.toLocaleString()} of ${cap.toLocaleString()} credits used on this project`}>
        <Select
          value={String(cap)}
          options={steps.map((n) => ({ value: String(n), label: n.toLocaleString() }))}
          onChange={(v) => mutate(project.id, (p) => ({ ...p, settings: { ...p.settings, budgetCredits: Number(v) } }))}
          className="w-[100px]"
          aria-label="Budget cap"
        />
      </Row>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]" role="meter" aria-label="Budget used" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used}>
        <div className={cn("h-full rounded-full", pct > 0.9 ? "bg-danger" : pct > 0.75 ? "bg-ember" : "bg-mint")} style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

function CharacterCard({ project, c }: { project: Project; c: Character }) {
  const name = useCommit(c.name, (v) => mutate(project.id, (p) => updateCharacter(p, c.id, { name: v.slice(0, 40) })));
  const desc = useCommit(c.description, (v) => mutate(project.id, (p) => updateCharacter(p, c.id, { description: v.slice(0, 240) })), { multiline: true });
  const voice = useCommit(c.voice, (v) => mutate(project.id, (p) => updateCharacter(p, c.id, { voice: v.slice(0, 60) })), { allowEmpty: true });
  const scenes = project.scenes.filter((s) => s.characterIds.includes(c.id)).length;
  return (
    <div className="group rounded-xl border border-white/[0.06] bg-ink-850 p-2.5">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold text-ink-950" style={{ background: c.color }}>
          {c.name.slice(0, 1).toUpperCase()}
        </span>
        <input {...name} className="min-w-0 flex-1 rounded bg-transparent px-1 text-[13.5px] font-semibold text-fog-50 outline-none focus:bg-white/[0.05]" aria-label="Character name" />
        <span className="inline-flex items-center gap-1 text-[10.5px] text-fog-500" title="Description is injected into every shot this character appears in">
          <Lock className="h-3 w-3" /> {scenes}
        </span>
        <IconButton label={`Remove ${c.name}`} className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => mutate(project.id, (p) => removeCharacter(p, c.id))}>
          <Trash2 className="h-3 w-3" />
        </IconButton>
      </div>
      <textarea {...desc} rows={2} className="mt-1.5 w-full resize-none rounded bg-transparent px-1 text-[12.5px] leading-snug text-fog-400 outline-none [field-sizing:content] focus:bg-white/[0.05]" aria-label="Character description" />
      <input {...voice} placeholder="Voice, e.g. warm, older, Scottish" className="mt-1 w-full rounded bg-transparent px-1 text-[12px] text-fog-500 outline-none placeholder:text-fog-600 focus:bg-white/[0.05]" aria-label="Voice" />
    </div>
  );
}

function RecipeSection({ project, templateTitle }: { project: Project; templateTitle?: string }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(project.slots.map((s) => [s.key, s.value])));
  const [idea, setIdea] = useState("");
  const template = project.templateId ? getTemplate(project.templateId) : undefined;
  return (
    <Section title="Remix this workflow">
      <p className="mb-2.5 text-[12.5px] leading-relaxed text-fog-500">Make the next episode, a new product, or a new language from the same recipe. The original stays untouched.</p>
      {template && project.slots.length > 0 && (
        <div className="mb-3 space-y-2 rounded-xl border border-white/[0.06] bg-ink-850 p-2.5">
          <div className="text-[11px] text-fog-500">Recipe slots from “{templateTitle}”</div>
          {project.slots.map((s) => (
            <label key={s.key} className="block">
              <span className="text-[11.5px] text-fog-400">{s.label}</span>
              <input value={values[s.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))} placeholder={s.placeholder} className={cn(inputCls, "mt-0.5 h-8 text-[13px]")} />
            </label>
          ))}
          <Button size="sm" className="w-full" onClick={() => startFromTemplate(template, values)}>
            <Repeat2 className="h-3.5 w-3.5" /> New version with these values
          </Button>
        </div>
      )}
      <div className="flex gap-1.5">
        <input value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => e.key === "Enter" && idea.trim() && (sendToDirector(`Remix this for a new idea: ${idea.trim()}`, { screen: "studio/story", projectId: project.id }), setIdea(""))} placeholder="New idea, e.g. episode 2: the storm" className={cn(inputCls, "h-8 text-[13px]")} />
        <IconButton
          label="Remix with the Director"
          className="h-8 w-8 shrink-0 bg-white/[0.05]"
          disabled={!idea.trim()}
          onClick={() => {
            void sendToDirector(`Remix this for a new idea: ${idea.trim()}`, { screen: "studio/story", projectId: project.id });
            setIdea("");
          }}
        >
          <Wand2 className="h-3.5 w-3.5" />
        </IconButton>
      </div>
    </Section>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-white/[0.05] px-5 py-4">
      <div className="mb-2.5 flex items-center justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">{title}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <div className="text-[13px] text-fog-100">{label}</div>
        {hint && <div className="truncate text-[11.5px] text-fog-500">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
