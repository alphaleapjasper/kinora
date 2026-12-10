import { Reveal } from "./motion";

export function SectionHeading({ id, eyebrow, title, children, center = true }: { id: string; eyebrow: string; title: React.ReactNode; children?: React.ReactNode; center?: boolean }) {
  return (
    <Reveal className={center ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-rose">{eyebrow}</p>
      <h2 id={id} className="mt-4 font-display text-[clamp(2.3rem,5vw,4rem)] leading-[1.02] tracking-[-0.015em] text-fog-50">
        {title}
      </h2>
      {children && <p className={`mt-5 text-[17px] leading-relaxed text-fog-400 ${center ? "mx-auto max-w-2xl" : ""}`}>{children}</p>}
    </Reveal>
  );
}

export function BrowserFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-white/[0.09] bg-ink-900 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.02)] ${className ?? ""}`}>
      <div className="flex h-9 items-center gap-1.5 border-b border-white/[0.06] bg-ink-850 px-4" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        <span className="ml-4 h-5 flex-1 rounded-md bg-white/[0.04]" />
      </div>
      {children}
    </div>
  );
}
