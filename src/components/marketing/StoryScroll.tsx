"use client";

import Image from "next/image";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { STEPS } from "@/lib/site";
import { BrowserFrame } from "./Section";

/** Pinned scroll story: the steps scroll past while the product frame stays put and crossfades. */
export function StoryScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 60%", "end 60%"] });
  const rail = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.step))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    stepRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="relative mx-auto mt-16 grid max-w-7xl gap-10 px-5 sm:px-8 lg:mt-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
      <div className="relative">
        <div className="absolute bottom-0 left-[7px] top-0 hidden w-px bg-white/[0.07] lg:block" aria-hidden>
          <motion.div className="h-full w-px origin-top" style={{ scaleY: rail, background: "var(--brand)" }} />
        </div>
        <ol className="space-y-16 lg:space-y-0">
          {STEPS.map((s, i) => (
            <li key={s.id} ref={(el) => void (stepRefs.current[i] = el)} data-step={i} className="relative lg:flex lg:min-h-[78vh] lg:items-center lg:pl-12">
              <div className={`transition-transform duration-500 ${active === i ? "lg:translate-x-2" : ""}`}>
                <span className={`absolute left-0 top-1/2 hidden h-[15px] w-[15px] -translate-y-1/2 rounded-full border-2 transition-colors lg:block ${active >= i ? "border-rose bg-rose" : "border-white/20 bg-ink-950"}`} aria-hidden />
                <p className={`text-[13px] font-semibold uppercase tracking-[0.2em] transition-colors ${active === i ? "text-rose" : "text-fog-500"}`}>{s.kicker}</p>
                <h3 className="mt-3 font-display text-[clamp(2rem,3.4vw,3rem)] leading-[1.05] text-fog-50">{s.title}</h3>
                <p className="mt-4 max-w-md text-[17px] leading-relaxed text-fog-400">{s.body}</p>
                <BrowserFrame className="mt-8 lg:hidden">
                  <Image src={s.image} alt={s.alt} width={1440} height={900} sizes="(max-width: 1024px) 100vw, 0px" className="h-auto w-full" />
                </BrowserFrame>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-min(22vw,300px))]">
          <BrowserFrame className="relative">
            <div className="relative aspect-[16/10]">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div key={STEPS[active].id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}>
                  <Image src={STEPS[active].image} alt={STEPS[active].alt} fill sizes="(min-width: 1024px) 58vw, 0px" className="object-cover object-top" />
                </motion.div>
              </AnimatePresence>
            </div>
          </BrowserFrame>
          <div className="pointer-events-none absolute -inset-10 -z-10 rounded-[40px] opacity-40 blur-3xl" style={{ background: "var(--brand)" }} aria-hidden />
        </div>
      </div>
    </div>
  );
}
