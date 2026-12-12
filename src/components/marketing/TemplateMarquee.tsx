import Link from "next/link";
import { TEMPLATES } from "@/lib/templates";

/** One endless row of real, remixable templates, each linking to its static page. */
export function TemplateMarquee() {
  const loop = [...TEMPLATES, ...TEMPLATES];
  return (
    <div className="overflow-hidden py-3">
      <ul className="marquee-track marquee-pause gap-5 pr-5" style={{ ["--marquee-duration" as string]: "140s" }}>
        {loop.map((t, i) => {
          const dup = i >= TEMPLATES.length;
          return (
            <li key={`${t.id}-${i}`} aria-hidden={dup}>
              <Link
                href={`/templates/${t.id}`}
                prefetch={false}
                tabIndex={dup ? -1 : undefined}
                className="group block w-[200px] border-[3px] border-[#111111] bg-white text-[#111111] outline-none transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#111111] sm:w-[230px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/templates/${t.id}/poster.svg`} alt="" width={230} height={409} loading="lazy" decoding="async" className="aspect-[9/16] w-full border-b-[3px] border-[#111111] object-cover" />
                <span className="block p-3">
                  <span className="block text-[13px] font-bold">{t.genre}</span>
                  <span className="mt-0.5 block text-[16px] font-bold leading-snug">{t.title}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
