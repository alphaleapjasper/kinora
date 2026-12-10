"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useState } from "react";
import { Check } from "lucide-react";
import { ANNUAL_DISCOUNT, PLANS } from "@/lib/site";

export function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <div className="mx-auto mt-12 max-w-7xl px-5 sm:px-8">
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="flex gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-1">
          {[
            { v: false, l: "Monthly" },
            { v: true, l: `Annual · save ${Math.round(ANNUAL_DISCOUNT * 100)}%` },
          ].map((o) => (
            <button key={o.l} role="radio" aria-checked={annual === o.v} onClick={() => setAnnual(o.v)} className="relative rounded-xl px-4 py-2 text-[14px] font-medium text-fog-300 transition-colors aria-checked:text-ink-950">
              {annual === o.v && <motion.span layoutId="billing-pill" className="absolute inset-0 rounded-xl bg-fog-50" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span className="relative">{o.l}</span>
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {PLANS.map((p) => {
          const price = p.monthly === null ? null : annual ? Math.round(p.monthly * (1 - ANNUAL_DISCOUNT)) : p.monthly;
          return (
            <li key={p.id} className={`relative flex flex-col rounded-3xl p-6 ${p.highlight ? "brand-border shadow-[0_30px_90px_-30px_rgba(236,107,201,0.5)]" : "border border-white/[0.07] bg-white/[0.02]"}`}>
              {p.highlight && <span className="absolute -top-3 left-6 rounded-full px-3 py-1 text-[11px] font-semibold text-white" style={{ background: "var(--brand)" }}>Most popular</span>}
              <h3 className="text-[17px] font-medium text-fog-50">{p.name}</h3>
              <p className="mt-1 min-h-[42px] text-[13.5px] leading-snug text-fog-400">{p.blurb}</p>
              <div className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-[44px] leading-none text-fog-50">{price === 0 ? "Free" : `$${price}`}</span>
                {price !== 0 && <span className="text-[13px] text-fog-500">/ month{annual ? ", billed yearly" : ""}</span>}
              </div>
              <p className="mt-2 text-[13px] text-violet">{p.credits}</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-[14px] text-fog-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
              {p.cta.href.startsWith("http") ? (
                <a href={p.cta.href} className="mt-6 rounded-xl border border-white/12 px-4 py-2.5 text-center text-[14px] font-medium text-fog-100 transition-colors hover:border-white/25">
                  {p.cta.label}
                </a>
              ) : (
                <Link href={p.cta.href} className={`mt-6 rounded-xl px-4 py-2.5 text-center text-[14px] font-medium transition-transform hover:scale-[1.02] ${p.highlight ? "text-white" : "bg-fog-50 text-ink-950"}`} style={p.highlight ? { background: "var(--brand)" } : undefined}>
                  {p.cta.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mx-auto mt-8 max-w-2xl text-center text-[13px] leading-relaxed text-fog-500">
        Early-access pricing; it may change before launch. One credit is roughly one cent of AI cost. You always approve the exact price first, failed jobs are never charged, and top-ups never expire.
      </p>
    </div>
  );
}
