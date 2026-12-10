"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Check, Sparkles, Undo2 } from "lucide-react";

type Msg =
  | { kind: "user"; text: string }
  | { kind: "director"; text: string }
  | { kind: "chip"; text: string; undo?: boolean }
  | { kind: "approval" }
  | { kind: "typing" };

/** A scripted Director conversation that plays when scrolled into view, then loops. */
const SCRIPT: { msg: Msg; wait: number }[] = [
  { msg: { kind: "user", text: "A 20-second ad for my bakery's pistachio croissant" }, wait: 900 },
  { msg: { kind: "typing" }, wait: 1100 },
  { msg: { kind: "director", text: "Here's a 5-scene plan: a hook in the first two seconds, a hero shot of the croissant, and a clear offer at the end." }, wait: 700 },
  { msg: { kind: "chip", text: "Created storyboard · 5 scenes", undo: true }, wait: 1300 },
  { msg: { kind: "user", text: "Make the hook punchier" }, wait: 800 },
  { msg: { kind: "chip", text: "Edited “Hook”", undo: true }, wait: 1300 },
  { msg: { kind: "user", text: "Preview the keyframes" }, wait: 900 },
  { msg: { kind: "approval" }, wait: 2600 },
  { msg: { kind: "chip", text: "Generated 5 keyframes · 20 credits" }, wait: 4200 },
];

export function DirectorDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? SCRIPT.length : 0);

  useEffect(() => {
    if (reduce || !inView) return;
    const t = setTimeout(() => setStep((s) => (s >= SCRIPT.length ? 0 : s + 1)), step === 0 ? 500 : SCRIPT[step - 1].wait);
    return () => clearTimeout(t);
  }, [step, inView, reduce]);

  const shown = SCRIPT.slice(0, step)
    .map((s) => s.msg)
    .filter((m, i, arr) => !(m.kind === "typing" && i < arr.length - 1))
    .filter((m, i, arr) => !(m.kind === "approval" && i < arr.length - 1));
  const approved = step >= SCRIPT.length;

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-md">
      <div className="pointer-events-none absolute -inset-8 -z-10 rounded-[48px] opacity-30 blur-3xl" style={{ background: "var(--brand)" }} aria-hidden />
      <div className="flex h-[520px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-ink-900/95 shadow-2xl shadow-black/60 backdrop-blur" role="img" aria-label="Animated example: the Director writes a storyboard, edits the hook on request, and asks for approval before generating keyframes for 20 credits">
        <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4" aria-hidden>
          <span className="relative h-8 w-8 overflow-hidden rounded-full">
            <span className="absolute inset-[-30%] rounded-full [animation:spin-slow_6s_linear_infinite]" style={{ background: "conic-gradient(from 0deg, #8b7cff, #ec6bc9, #ff9e5e, #8b7cff)" }} />
            <span className="absolute inset-[30%] rounded-full bg-white/90" />
          </span>
          <div>
            <div className="text-[14px] font-medium text-fog-50">Director</div>
            <div className="text-[12px] text-fog-500">Your creative partner on every screen</div>
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-end gap-3 overflow-hidden px-5 py-5" aria-hidden>
          <AnimatePresence initial={false}>
            {shown.map((m, i) => (
              <motion.div key={`${step >= SCRIPT.length ? "end" : "run"}-${i}`} layout initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
                {m.kind === "user" && <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/[0.08] px-4 py-2.5 text-[14px] text-fog-50">{m.text}</div>}
                {m.kind === "director" && <div className="max-w-[92%] text-[14px] leading-relaxed text-fog-200">{m.text}</div>}
                {m.kind === "typing" && (
                  <div className="flex gap-1">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className="h-1.5 w-1.5 animate-pulse rounded-full bg-fog-400" style={{ animationDelay: `${d * 150}ms` }} />
                    ))}
                  </div>
                )}
                {m.kind === "chip" && (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] py-1 pl-2 pr-1 text-[12.5px] text-fog-200">
                    <Check className="h-3.5 w-3.5 text-mint" /> {m.text}
                    {m.undo && (
                      <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-fog-500">
                        <Undo2 className="h-3 w-3" /> Undo
                      </span>
                    )}
                  </div>
                )}
                {m.kind === "approval" && (
                  <div className="rounded-2xl border border-rose/30 bg-ink-800 p-4">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-fog-500">
                      <Sparkles className="h-3.5 w-3.5 text-rose" /> The Director wants to spend credits
                    </div>
                    <div className="mt-2 text-[15px] font-medium text-fog-50">Generate keyframes</div>
                    <div className="mt-3 flex justify-between rounded-xl bg-black/30 px-3 py-2 text-[13px] text-fog-300">
                      <span>5 keyframes · Balanced</span>
                      <span className="font-mono text-fog-50">20</span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span className={`rounded-xl px-4 py-2 text-[13px] font-medium text-white ${approved ? "" : "[animation:pulse-ring_1.4s_ease-out_infinite]"}`} style={{ background: "var(--brand)" }}>
                        {approved ? "Approved" : "Approve · 20 credits"}
                      </span>
                      <span className="text-[13px] text-fog-500">Not now</span>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="border-t border-white/[0.06] p-4" aria-hidden>
          <div className="rounded-xl border border-white/[0.07] bg-black/20 px-4 py-3 text-[13px] text-fog-500">Ask for any change, e.g. &ldquo;make scene 2 scarier&rdquo;</div>
        </div>
      </div>
    </div>
  );
}
