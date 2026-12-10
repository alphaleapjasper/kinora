"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { VIEWS } from "@/lib/site";

/** Story, Canvas and Edit as a tilted 3D card stack; tabs (or a slow auto-advance) bring one forward. */
export function ViewsShowcase() {
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (touched || reduce) return;
    const t = setInterval(() => setActive((a) => (a + 1) % VIEWS.length), 4500);
    return () => clearInterval(t);
  }, [touched, reduce]);

  return (
    <div className="mx-auto mt-14 max-w-6xl px-5 sm:px-8">
      <div role="tablist" aria-label="Views" className="mx-auto flex w-fit gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-1">
        {VIEWS.map((v, i) => (
          <button
            key={v.id}
            role="tab"
            id={`view-tab-${v.id}`}
            aria-selected={active === i}
            aria-controls={`view-panel-${v.id}`}
            onClick={() => (setActive(i), setTouched(true))}
            className="relative rounded-xl px-5 py-2.5 text-[14px] font-medium text-fog-300 transition-colors aria-selected:text-ink-950"
          >
            {active === i && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-xl bg-fog-50" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
            <span className="relative">{v.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-5 text-center text-[15px] text-fog-400" aria-live="polite">
        {VIEWS[active].body}
      </p>
      <div className="relative mx-auto mt-10 aspect-[16/10] max-w-5xl [perspective:2000px]">
        {VIEWS.map((v, i) => {
          const offset = (i - active + VIEWS.length) % VIEWS.length;
          return (
            <motion.div
              key={v.id}
              id={`view-panel-${v.id}`}
              role="tabpanel"
              aria-labelledby={`view-tab-${v.id}`}
              aria-hidden={offset !== 0}
              className="absolute inset-0 overflow-hidden rounded-2xl border border-white/[0.09] bg-ink-900 shadow-[0_50px_120px_-40px_rgba(0,0,0,0.95)]"
              animate={{ rotateX: offset === 0 ? 8 : 14, y: offset * -34, z: offset * -120, scale: 1 - offset * 0.06, opacity: offset === 0 ? 1 : 0.55 - offset * 0.15 }}
              style={{ zIndex: VIEWS.length - offset, transformStyle: "preserve-3d" }}
              transition={{ duration: reduce ? 0 : 0.8, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Image src={v.image} alt={v.alt} fill sizes="(min-width: 1024px) 64rem, 100vw" className="object-cover object-top" />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
