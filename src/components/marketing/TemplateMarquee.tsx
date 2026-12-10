import Link from "next/link";
import { TEMPLATES } from "@/lib/templates";

function Row({ items, reverse, duration }: { items: typeof TEMPLATES; reverse?: boolean; duration: string }) {
  const loop = [...items, ...items];
  return (
    <div className="marquee overflow-hidden py-2">
      <ul className="marquee-track gap-4 pr-4" data-reverse={reverse ? "" : undefined} style={{ ["--marquee-duration" as string]: duration }}>
        {loop.map((t, i) => {
          const dup = i >= items.length;
          return (
            <li key={`${t.id}-${i}`} aria-hidden={dup}>
              <Link href={`/templates/${t.id}`} prefetch={false} tabIndex={dup ? -1 : undefined} className="group relative block w-[200px] overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900 transition-transform duration-300 hover:-translate-y-1 sm:w-[230px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/templates/${t.id}/poster.svg`} alt="" width={230} height={409} loading="lazy" decoding="async" className="aspect-[9/16] w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-4 pt-16">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-rose">{t.genre}</span>
                  <span className="mt-1 block text-[15px] font-medium leading-snug text-fog-50">{t.title}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Two endless rows of real, remixable templates, each linking to its static page. */
export function TemplateMarquee() {
  const half = Math.ceil(TEMPLATES.length / 2);
  return (
    <div className="mt-14 space-y-4">
      <Row items={TEMPLATES.slice(0, half)} duration="80s" />
      <Row items={TEMPLATES.slice(half)} reverse duration="90s" />
    </div>
  );
}
