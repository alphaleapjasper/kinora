"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { Counter, Reveal } from "./motion";

const LINES = [
  { label: "5 keyframes", model: "Seedream", credits: 20 },
  { label: "5 video shots", model: "Kling", credits: 290 },
  { label: "Voiceover", model: "Eleven v3", credits: 12 },
  { label: "Music bed", model: "Lyria", credits: 6 },
];

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`relative overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-7 ${className ?? ""}`}>{children}</div>;
}

export function MoneyBento() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const reduce = useReducedMotion();
  const on = inView || reduce;
  return (
    <div ref={ref} className="mx-auto mt-14 grid max-w-6xl gap-4 px-5 sm:px-8 md:grid-cols-6">
      <Reveal className="md:col-span-3 md:row-span-2">
        <Card className="h-full">
          <h3 className="text-[20px] font-medium text-fog-50">See the price first</h3>
          <p className="mt-2 text-[15px] text-fog-400">An itemised quote before anything runs. Nothing is charged until you approve.</p>
          <div className="mt-6 space-y-2">
            {LINES.map((l, i) => (
              <motion.div key={l.label} className="flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 text-[14px]" initial={false} animate={on ? { opacity: 1, x: 0 } : { opacity: 0, x: -16 }} transition={{ delay: 0.15 + i * 0.12, duration: 0.5 }}>
                <span className="text-fog-200">
                  {l.label} <span className="text-fog-500">· {l.model}</span>
                </span>
                <span className="font-mono text-fog-50">{l.credits}</span>
              </motion.div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
            <span className="text-[15px] text-fog-300">Total</span>
            <Counter to={328} className="font-display text-[40px] leading-none text-fog-50" suffix=" credits" />
          </div>
          <div className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-medium text-white" style={{ background: "var(--brand)" }} aria-hidden>
            Approve · 328 credits
          </div>
        </Card>
      </Reveal>
      <Reveal className="md:col-span-3" delay={0.1}>
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-[20px] font-medium text-fog-50">Failures are free</h3>
              <p className="mt-2 text-[15px] text-fog-400">A failed shot is retried on a backup model. If it still fails, every credit comes back.</p>
            </div>
            <RotateCcw className="h-6 w-6 shrink-0 text-violet" aria-hidden />
          </div>
          <div className="mt-5 rounded-xl bg-black/30 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-fog-400">
            <div>
              <span className="text-danger">✕</span> Video model timed out on &ldquo;Hero shot&rdquo;
            </div>
            <div>
              <span className="text-amber">↻</span> Retried on a backup model
            </div>
            <div>
              <span className="text-mint">✓</span> Charged for the failure: <span className="text-fog-50">0 credits</span>
            </div>
          </div>
        </Card>
      </Reveal>
      <Reveal className="md:col-span-3" delay={0.2}>
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-[20px] font-medium text-fog-50">A cap on every project</h3>
              <p className="mt-2 text-[15px] text-fog-400">Set a budget per project. The Director can&apos;t raise it, buy credits or change your plan.</p>
            </div>
            <ShieldCheck className="h-6 w-6 shrink-0 text-mint" aria-hidden />
          </div>
          <div className="mt-5">
            <div className="flex justify-between text-[13px] text-fog-400">
              <span>Budget used</span>
              <span className="font-mono text-fog-200">1,440 / 2,000</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div className="h-full rounded-full" style={{ background: "var(--brand)" }} initial={false} animate={{ width: on ? "72%" : "0%" }} transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1], delay: 0.3 }} />
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
