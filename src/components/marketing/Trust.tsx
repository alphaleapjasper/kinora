import { Baby, BadgeCheck, Eye, FileLock2, ShieldCheck, UserCheck } from "lucide-react";
import { TRUST } from "@/lib/site";
import { Reveal } from "./motion";

const ICONS = [Baby, Eye, BadgeCheck, UserCheck, FileLock2, ShieldCheck];

export function Trust() {
  return (
    <ul className="mx-auto mt-14 grid max-w-6xl gap-4 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
      {TRUST.map((t, i) => {
        const Icon = ICONS[i % ICONS.length];
        return (
          <Reveal as="li" key={t.title} delay={(i % 3) * 0.08} className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-7">
            <div className="flex items-center justify-between">
              <Icon className="h-6 w-6 text-violet" aria-hidden />
              {t.soon && <span className="rounded-full border border-amber/30 bg-amber/10 px-2.5 py-0.5 text-[11px] font-medium text-amber">Coming soon</span>}
            </div>
            <h3 className="mt-5 text-[18px] font-medium text-fog-50">{t.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-fog-400">{t.body}</p>
          </Reveal>
        );
      })}
    </ul>
  );
}
