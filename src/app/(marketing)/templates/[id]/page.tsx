import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, Clock, Film, Wand2 } from "lucide-react";
import { JsonLd } from "@/components/marketing/JsonLd";
import { Reveal } from "@/components/marketing/motion";
import { NODE_SPECS } from "@/lib/nodes";
import { FORMAT_META, pipelineFor } from "@/lib/project";
import { APP_PATH, SITE_URL } from "@/lib/site";
import { getStyle } from "@/lib/styles";
import { templateSeo } from "@/lib/template-seo";
import { pageMeta } from "@/lib/seo";
import { TEMPLATES, getTemplate, templateDuration } from "@/lib/templates";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getTemplate((await params).id);
  if (!t) return {};
  const { title, description } = templateSeo(t);
  return pageMeta({ title, description, path: `/templates/${t.id}`, image: null, type: "article" });
}

export default async function TemplatePage({ params }: Props) {
  const t = getTemplate((await params).id);
  if (!t) notFound();
  const { description } = templateSeo(t);
  const fmt = FORMAT_META[t.format];
  const secs = templateDuration(t);
  const steps = pipelineFor(t.format);
  const related = TEMPLATES.filter((x) => x.id !== t.id && (x.genre === t.genre || x.format === t.format)).slice(0, 4);
  const more = related.length < 4 ? TEMPLATES.filter((x) => x.id !== t.id && !related.includes(x)).slice(0, 4 - related.length) : [];
  const url = `${SITE_URL}/templates/${t.id}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: t.title,
      description,
      url,
      genre: t.genre,
      image: `${SITE_URL}/templates/${t.id}/poster.svg`,
      isAccessibleForFree: true,
      timeRequired: `PT${secs}S`,
      creator: { "@type": "Organization", name: "Kinora" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Kinora", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Templates", item: `${SITE_URL}/templates` },
        { "@type": "ListItem", position: 3, name: t.title, item: url },
      ],
    },
  ];

  return (
    <article className="pb-32 pt-32">
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-[13px] text-fog-500">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-fog-100">
                Kinora
              </Link>
            </li>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <li>
              <Link href="/templates" className="hover:text-fog-100">
                Templates
              </Link>
            </li>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <li aria-current="page" className="text-fog-300">
              {t.title}
            </li>
          </ol>
        </nav>

        <div className="mt-10 grid gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Reveal>
            <div className="relative mx-auto max-w-sm">
              <div className="absolute -inset-6 -z-10 rounded-[40px] opacity-35 blur-3xl" style={{ background: "var(--brand)" }} aria-hidden />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/templates/${t.id}/poster.svg`} alt={`Poster art for the ${t.title} template: ${t.tagline}`} width={540} height={960} className="aspect-[9/16] w-full rounded-3xl border border-white/[0.08] object-cover" />
            </div>
          </Reveal>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-rose">
              {t.genre} · {fmt.label}
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.6rem,5vw,4.4rem)] leading-[1] tracking-[-0.02em] text-fog-50">{t.title}</h1>
            <p className="mt-5 text-[19px] leading-relaxed text-fog-300">{t.tagline}</p>
            <ul className="mt-6 flex flex-wrap gap-2 text-[13px]">
              {[
                [Clock, `${secs} seconds`],
                [Film, `${t.scenes.length} scenes · ${fmt.aspect}`],
                [Wand2, `${getStyle(t.style).name} look · ${t.difficulty}`],
              ].map(([Icon, label]) => {
                const I = Icon as typeof Clock;
                return (
                  <li key={label as string} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-3 py-1.5 text-fog-300">
                    <I className="h-3.5 w-3.5" aria-hidden /> {label as string}
                  </li>
                );
              })}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/explore?t=${t.id}`} className="inline-flex items-center gap-2 rounded-2xl bg-fog-50 px-6 py-3.5 text-[15px] font-medium text-ink-950 transition-transform hover:scale-[1.03]">
                Use this template free <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href={`${APP_PATH}?idea=${encodeURIComponent(`Like the "${t.title}" template, but for my own idea`)}`} className="inline-flex items-center gap-2 rounded-2xl border border-white/12 px-6 py-3.5 text-[15px] text-fog-100 transition-colors hover:border-white/25">
                Remix with your idea
              </Link>
            </div>

            {t.slots.length > 0 && (
              <section className="mt-12" aria-labelledby="slots-title">
                <h2 id="slots-title" className="text-[20px] font-medium text-fog-50">
                  What you can change
                </h2>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  {t.slots.map((s) => (
                    <div key={s.key} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                      <dt className="text-[13px] text-fog-500">{s.label}</dt>
                      <dd className="mt-1 text-[15px] text-fog-100">{s.default || s.placeholder}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section className="mt-12" aria-labelledby="story-title">
              <h2 id="story-title" className="text-[20px] font-medium text-fog-50">
                The storyboard
              </h2>
              <ol className="mt-4 space-y-3">
                {t.scenes.map(([title, narration, visual, shot, camera, dur], i) => (
                  <li key={i} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-[16px] font-medium text-fog-50">
                        <span className="mr-2 font-mono text-[13px] text-fog-500">{String(i + 1).padStart(2, "0")}</span>
                        {title}
                      </h3>
                      <span className="shrink-0 text-[12.5px] text-fog-500">
                        {shot} · {camera} · {dur}s
                      </span>
                    </div>
                    {narration && <p className="mt-2 text-[15px] text-fog-200">&ldquo;{narration}&rdquo;</p>}
                    <p className="mt-1.5 text-[14px] text-fog-500">{visual}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="mt-12" aria-labelledby="flow-title">
              <h2 id="flow-title" className="text-[20px] font-medium text-fog-50">
                The workflow behind it
              </h2>
              <ol className="mt-4 flex flex-wrap items-center gap-2">
                {steps.map((k, i) => (
                  <li key={k} className="flex items-center gap-2">
                    <span className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[13.5px] text-fog-200">{NODE_SPECS[k].label}</span>
                    {i < steps.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-fog-600" aria-hidden />}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>

        <section className="mt-24" aria-labelledby="related-title">
          <h2 id="related-title" className="font-display text-[34px] text-fog-50">
            More templates like this
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[...related, ...more].map((r) => (
              <li key={r.id}>
                <Link href={`/templates/${r.id}`} prefetch={false} className="group block overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/templates/${r.id}/poster.svg`} alt={`Poster for the ${r.title} template`} width={270} height={480} loading="lazy" className="aspect-[9/16] w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="block p-4 text-[15px] font-medium text-fog-50">{r.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
