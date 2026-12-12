"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { ANNUAL_DISCOUNT, PLANS } from "@/lib/site";

/** Plans on the ink slide: flat white-outlined cards, the popular one in yellow. */
export function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <div>
      <div role="radiogroup" aria-label="Billing period" className="inline-flex border-[3px] border-white">
        {[
          { v: false, l: "Monthly" },
          { v: true, l: `Annual, save ${Math.round(ANNUAL_DISCOUNT * 100)}%` },
        ].map((o) => (
          <button
            key={o.l}
            role="radio"
            aria-checked={annual === o.v}
            onClick={() => setAnnual(o.v)}
            className="px-5 py-3 text-[16px] font-bold text-white outline-none transition-colors focus-visible:underline aria-checked:bg-white aria-checked:text-[#111111]"
          >
            {o.l}
          </button>
        ))}
      </div>
      <ul className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-5">
        {PLANS.map((p) => {
          const price = p.monthly === null ? null : annual ? Math.round(p.monthly * (1 - ANNUAL_DISCOUNT)) : p.monthly;
          const hi = !!p.highlight;
          const card = hi ? "bg-[#FFD60A] text-[#111111] border-[#FFD60A]" : "border-white text-white";
          const btn = hi ? "bg-[#111111] text-white border-[#111111]" : "bg-white text-[#111111] border-white";
          return (
            <li key={p.id} className={`relative flex flex-col border-[3px] p-6 ${card}`}>
              {hi && <span className="absolute -top-[17px] left-5 bg-[#111111] px-3 py-1 text-[13px] font-bold text-[#FFD60A]">Most popular</span>}
              <h3 className="font-poster text-[28px] leading-none">{p.name}</h3>
              <p className="mt-2 min-h-[48px] text-[15px] font-medium leading-snug">{p.blurb}</p>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="font-poster text-[52px] leading-none">{price === 0 ? "Free" : `$${price}`}</span>
                {price !== 0 && <span className="text-[14px] font-medium">/ month{annual ? ", billed yearly" : ""}</span>}
              </div>
              <p className="mt-2 text-[15px] font-bold">{p.credits}</p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-[15px] font-medium">
                    <Check className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={3} aria-hidden /> {f}
                  </li>
                ))}
              </ul>
              {p.cta.href.startsWith("http") ? (
                <a href={p.cta.href} className={`mt-6 border-[3px] px-4 py-3 text-center text-[16px] font-bold transition-transform hover:-translate-y-0.5 ${btn}`}>
                  {p.cta.label}
                </a>
              ) : (
                <Link href={p.cta.href} className={`mt-6 border-[3px] px-4 py-3 text-center text-[16px] font-bold transition-transform hover:-translate-y-0.5 ${btn}`}>
                  {p.cta.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-8 max-w-3xl text-[15px] font-medium leading-relaxed text-[#D6D6D6]">
        Early-access pricing; it may change before launch. One credit is roughly one cent of AI cost. You always approve the exact price first, failed jobs are never charged, and top-ups never expire.
      </p>
    </div>
  );
}
