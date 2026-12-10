import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/marketing/JsonLd";
import { Reveal } from "@/components/marketing/motion";
import { FORMAT_META } from "@/lib/project";
import { SITE_URL } from "@/lib/site";
import { pageMeta } from "@/lib/seo";
import { GENRES, TEMPLATES, templateDuration } from "@/lib/templates";

const TITLE = "AI video templates: ads, dramas, kids' lessons";
const DESCRIPTION = "24 free, remixable AI video templates for product ads, UGC, micro-dramas, kids' lessons, explainers and music videos. Swap in your idea and go.";

export const metadata: Metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/templates" });

export default function TemplatesPage() {
  const genres = GENRES.filter((g) => TEMPLATES.some((t) => t.genre === g));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/templates`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: TEMPLATES.length,
      itemListElement: TEMPLATES.map((t, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/templates/${t.id}`, name: t.title })),
    },
  };
  return (
    <div className="pb-32 pt-36">
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal className="max-w-3xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-rose">Templates</p>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,6vw,5rem)] leading-[1] tracking-[-0.02em] text-fog-50">
            AI video templates you can <span className="brand-text italic">remix</span>
          </h1>
          <p className="mt-6 text-[18px] leading-relaxed text-fog-400">{DESCRIPTION}</p>
        </Reveal>
        <nav aria-label="Genres" className="mt-10 flex flex-wrap gap-2">
          {genres.map((g) => (
            <a key={g} href={`#${g.toLowerCase().replace(/\s+/g, "-")}`} className="rounded-full border border-white/[0.08] px-4 py-1.5 text-[13.5px] text-fog-300 transition-colors hover:border-white/20 hover:text-fog-50">
              {g} <span className="text-fog-500">{TEMPLATES.filter((t) => t.genre === g).length}</span>
            </a>
          ))}
        </nav>
        {genres.map((g) => (
          <section key={g} id={g.toLowerCase().replace(/\s+/g, "-")} className="mt-16 scroll-mt-24" aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className="font-display text-[34px] text-fog-50">
              {g}
            </h2>
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {TEMPLATES.filter((t) => t.genre === g).map((t) => (
                <li key={t.id}>
                  <Link href={`/templates/${t.id}`} prefetch={false} className="group block overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900 transition-transform duration-300 hover:-translate-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/templates/${t.id}/poster.svg`} alt={`Poster for the ${t.title} template`} width={270} height={480} loading="lazy" decoding="async" className="aspect-[9/16] w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <span className="block p-4">
                      <span className="block text-[15px] font-medium leading-snug text-fog-50">{t.title}</span>
                      <span className="mt-1 block text-[12.5px] text-fog-500">
                        {templateDuration(t)}s · {FORMAT_META[t.format].label} · {t.difficulty}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
