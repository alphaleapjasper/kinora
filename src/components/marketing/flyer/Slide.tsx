import { ArrowDown } from "lucide-react";
import { Mark } from "../Logo";

/**
 * Landing-page "slides": every section is one flat, solid ground with one idea on it, like a
 * carousel flyer. Colours are picked so every text pairing passes WCAG AA (ratios below,
 * checked with the WCAG relative-luminance formula; ink is #111111).
 */
export const GROUND = {
  orange: { bg: "#FF5B1F", fg: "#111111" }, // ink 6.09:1
  yellow: { bg: "#FFD60A", fg: "#111111" }, // ink 13.38:1
  blue: { bg: "#2546F0", fg: "#FFFFFF" }, // white 6.54:1
  green: { bg: "#00B86B", fg: "#111111" }, // ink 7.26:1
  pink: { bg: "#FF4FA3", fg: "#111111" }, // ink 6.20:1
  purple: { bg: "#6A2BE8", fg: "#FFFFFF" }, // white 6.72:1
  cyan: { bg: "#14B8E6", fg: "#111111" }, // ink 8.12:1
  red: { bg: "#D9143A", fg: "#FFFFFF" }, // white 5.11:1
  lime: { bg: "#B8F23A", fg: "#111111" }, // ink 14.21:1
  tangerine: { bg: "#FF9F1C", fg: "#111111" }, // ink 9.20:1
  ink: { bg: "#111111", fg: "#FFFFFF" }, // white 18.88:1
} as const;
export type Ground = keyof typeof GROUND;

export const TOTAL_SLIDES = 12;

const focus = "outline-none focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-current";
/** Solid button in the opposite colour of the slide. */
export const btnSolid = `inline-flex items-center justify-center gap-2 border-[3px] border-[var(--slide-fg)] bg-[var(--slide-fg)] text-[var(--slide-bg)] px-7 py-4 text-[17px] font-bold transition-transform hover:-translate-y-0.5 ${focus}`;
export const btnLine = `inline-flex items-center justify-center gap-2 border-[3px] border-current px-7 py-4 text-[17px] font-bold transition-transform hover:-translate-y-0.5 ${focus}`;

export function Slide({
  id,
  n,
  ground,
  next,
  labelledBy,
  children,
  wide = false,
}: {
  id: string;
  n: number;
  ground: Ground;
  next?: { href: string; label: string };
  labelledBy: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { bg, fg } = GROUND[ground];
  return (
    <section id={id} aria-labelledby={labelledBy} className="relative scroll-mt-16 overflow-hidden" style={{ background: bg, color: fg, ["--slide-bg" as string]: bg, ["--slide-fg" as string]: fg }}>
      <div className={`mx-auto flex flex-col pt-24 sm:pt-28 ${wide ? "" : "max-w-[1320px] px-6 sm:px-[60px]"}`}>
        {children}
        <div className={wide ? "px-6 sm:px-[60px]" : ""}>
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 border-t-[3px] border-current py-5 text-[15px] font-bold">
            <span className="inline-flex items-center gap-2">
              <Mark className="h-6 w-6" />
              Kinora
            </span>
            <span aria-hidden className="tabular-nums">
              {String(n).padStart(2, "0")} / {TOTAL_SLIDES}
            </span>
            {next ? (
              <a href={next.href} className={`inline-flex items-center gap-1.5 ${focus}`}>
                <span className="sr-only">Next: </span>
                <span className="max-sm:sr-only">{next.label}</span>
                <ArrowDown className="h-4 w-4" aria-hidden />
              </a>
            ) : (
              <span aria-hidden className="w-6" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** One huge word or figure across the top of a slide. */
export function BigWord({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`font-poster text-[clamp(4.5rem,15vw,12rem)] leading-[0.8] ${className}`}>{children}</p>;
}

export function Heading({ id, children, className = "" }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <h2 id={id} className={`font-poster text-[clamp(2.4rem,5.4vw,4.6rem)] leading-[0.95] ${className}`}>
      {children}
    </h2>
  );
}

export function Body({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`max-w-[36ch] text-[19px] font-medium leading-[1.45] sm:text-[21px] ${className}`}>{children}</p>;
}
