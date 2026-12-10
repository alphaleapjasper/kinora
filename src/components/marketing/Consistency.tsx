import { Lock } from "lucide-react";
import { PIP_SHOTS as SHOTS } from "@/lib/landing-art";
import { Reveal } from "./motion";

/** The same locked character across four shots (generated art, rendered on the server). */
export function Consistency() {
  return (
    <div className="mx-auto mt-14 grid max-w-6xl grid-cols-2 gap-4 px-5 sm:px-8 md:grid-cols-4">
      {SHOTS.map((s, i) => (
        <Reveal key={s.title} delay={i * 0.08}>
          <figure className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/art/pip/${i}.svg`} width={270} height={480} alt={`Pip the robot in shot ${i + 1}: ${s.title}`} className="aspect-[9/16] w-full object-cover transition-transform duration-700 group-hover:scale-105" loading="lazy" />
            <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-10 text-[12px] text-fog-200">
              <span>{s.title}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-fog-50 backdrop-blur">
                <Lock className="h-3 w-3" aria-hidden /> Pip
              </span>
            </figcaption>
          </figure>
        </Reveal>
      ))}
    </div>
  );
}
