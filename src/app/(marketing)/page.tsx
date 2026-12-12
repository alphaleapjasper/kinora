import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, X } from "lucide-react";
import { DriftedBots, Croissant, Director, PipBot } from "@/components/marketing/flyer/Art";
import { BigWord, Body, Heading, Slide, btnLine, btnSolid } from "@/components/marketing/flyer/Slide";
import { Faq } from "@/components/marketing/Faq";
import { HeroIdeaBox } from "@/components/marketing/HeroIdeaBox";
import { JsonLd } from "@/components/marketing/JsonLd";
import { GithubIcon, Wordmark } from "@/components/marketing/Logo";
import { OpenSource } from "@/components/marketing/OpenSource";
import { Pricing } from "@/components/marketing/Pricing";
import { TemplateMarquee } from "@/components/marketing/TemplateMarquee";
import { pageMeta } from "@/lib/seo";
import { APP_PATH, FAQ, GITHUB_URL, MODEL_FAMILIES, PLANS, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, STEPS, TRUST, VIEWS } from "@/lib/site";

export const metadata: Metadata = { ...pageMeta({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }), title: { absolute: SITE_TITLE } };

function structuredData() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      sameAs: [GITHUB_URL],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      license: "https://www.gnu.org/licenses/agpl-3.0.html",
      codeRepository: GITHUB_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: PLANS.filter((p) => p.monthly !== null).map((p) => ({ "@type": "Offer", name: p.name, price: String(p.monthly), priceCurrency: "USD", category: p.monthly === 0 ? "free" : "subscription" })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
}


const NEVER = ["Buy credits or lift your limits", "Turn off kids-safe mode", "Export a video without the AI label"];

/**
 * The landing page as a run of flyer "slides": one solid ground and one idea each, big type,
 * few words, a recurring character (the Director), and a footer row that points to the next one.
 */
export default function LandingPage() {
  return (
    <>
      <JsonLd data={structuredData()} />

      {/* 1 · Hook: something nobody scrolls past */}
      <Slide id="top" n={1} ground="orange" labelledBy="hero-title" next={{ href: "#how-it-works", label: "How it works" }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
          <div className="min-w-0 pb-10 lg:pb-16">
            <a href={GITHUB_URL} className="inline-flex items-center gap-2 border-[3px] border-current px-3 py-1.5 text-[14px] font-bold">
              Open source, AGPL-3.0 <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
            <h1 id="hero-title" className="mt-7 font-poster text-[clamp(3rem,5.6vw,5.4rem)] leading-[0.92]">
              This croissant just landed a film deal.
            </h1>
            <Body className="mt-7">Its baker typed one sentence. Kinora&apos;s AI Director wrote, cast and cut the ad. Yours is next.</Body>
            <HeroIdeaBox />
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={APP_PATH} className={btnSolid}>
                Start directing free <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <a href={GITHUB_URL} className={btnLine}>
                <GithubIcon className="h-5 w-5" /> Star on GitHub
              </a>
            </div>
            <p className="mt-5 text-[15px] font-bold">No account. No card. Free demo mode.</p>
          </div>
          <div className="relative">
            <p className="absolute left-0 top-0 z-10 max-w-[15ch] border-[3px] border-[#111111] bg-white px-4 py-3 text-[18px] font-bold leading-snug text-[#111111] sm:text-[20px]">
              I&apos;d like to thank my baker.
            </p>
            <div className="flex items-end justify-end gap-0 pt-24 sm:pt-20">
              <Director pose="shout" className="mb-0 w-[26%] shrink-0" />
              <Croissant className="w-[74%] shrink-0" />
            </div>
          </div>
        </div>
      </Slide>

      {/* 2 · How it works: a short numbered list */}
      <Slide id="how-it-works" n={2} ground="yellow" labelledBy="how-title" next={{ href: "#director", label: "The Director" }}>
        <BigWord>1 line.</BigWord>
        <Heading id="how-title" className="mt-6 max-w-[16ch]">
          From one sentence to a finished film.
        </Heading>
        <Body className="mt-5">No timeline to learn, no prompts to engineer. Describe it, approve it, polish it.</Body>
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex flex-col border-[3px] border-[#111111] bg-white text-[#111111]">
              <div className="flex items-baseline gap-3 p-5 pb-3">
                <span className="font-poster text-[56px] leading-none">{i + 1}</span>
                <h3 className="text-[21px] font-bold leading-tight">{s.title}</h3>
              </div>
              <p className="flex-1 px-5 pb-5 text-[16px] font-medium leading-snug">{s.body}</p>
              <Image src={s.image} alt={s.alt} width={2880} height={1800} sizes="(min-width: 1280px) 300px, (min-width: 640px) 45vw, 90vw" className="aspect-[16/10] w-full border-t-[3px] border-[#111111] object-cover object-left-top" />
            </li>
          ))}
        </ol>
        <div className="mb-16 mt-12">
          <h3 className="text-[18px] font-bold">Every shot goes to the model that suits it, with a backup if one fails:</h3>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {MODEL_FAMILIES.map((m) => (
              <li key={m} className="bg-[#111111] px-3.5 py-2 text-[16px] font-bold text-[#FFD60A]">
                {m}
              </li>
            ))}
          </ul>
        </div>
      </Slide>

      {/* 3 · The Director: a conversation in speech bubbles, character on the left */}
      <Slide id="director" n={3} ground="blue" labelledBy="director-title" next={{ href: "#views", label: "Three views" }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div className="order-2 flex items-end justify-center lg:order-1 lg:justify-start">
            <Director pose="point" className="w-[240px] sm:w-[320px] lg:w-[min(100%,380px)]" />
          </div>
          <div className="order-1 pb-6 lg:order-2 lg:pb-16">
            <BigWord>Just ask.</BigWord>
            <Heading id="director-title" className="mt-6">
              A creative partner on every screen.
            </Heading>
            <div className="mt-8 space-y-4" aria-label="Example conversation">
              <p className="ml-auto w-fit max-w-[24ch] border-[3px] border-white bg-white px-5 py-3 text-[19px] font-bold text-[#111111]">“Make the hook punchier.”</p>
              <p className="w-fit max-w-[34ch] border-[3px] border-[#111111] bg-[#FFD60A] px-5 py-3 text-[19px] font-bold text-[#111111]">
                Done. Scene 1 now opens on the croissant, two seconds sooner. <span className="underline decoration-[3px] underline-offset-4">Undo</span>
              </p>
            </div>
            <ul className="mt-8 space-y-3">
              {["Acts, doesn't just chat: it uses the same tools as your buttons.", "Every change shows up with Undo.", "Never spends a credit without your click."].map((t) => (
                <li key={t} className="flex gap-3 text-[19px] font-medium leading-snug">
                  <Check className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={3.5} aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Slide>

      {/* 4 · Three views */}
      <Slide id="views" n={4} ground="green" labelledBy="views-title" next={{ href: "#money", label: "Money rules" }}>
        <BigWord>3 views.</BigWord>
        <Heading id="views-title" className="mt-6">
          Write it. Wire it. Cut it.
        </Heading>
        <Body className="mt-5">Story cards for writers, a node canvas for builders, a timeline for editors. One project, always in sync.</Body>
        <ul className="mb-16 mt-12 grid gap-5 md:grid-cols-3">
          {VIEWS.map((v) => (
            <li key={v.id} className="border-[3px] border-[#111111] bg-[#111111] text-white">
              <Image src={v.image} alt={v.alt} width={2880} height={1800} sizes="(min-width: 768px) 33vw, 90vw" className="aspect-[16/10] w-full object-cover object-left-top" />
              <div className="p-5">
                <h3 className="font-poster text-[32px] leading-none">{v.label}</h3>
                <p className="mt-2 text-[16px] font-medium leading-snug">{v.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Slide>

      {/* 5 · Money: a worked sum on a white card */}
      <Slide id="money" n={5} ground="pink" labelledBy="money-title" next={{ href: "#consistency", label: "Consistency" }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2 lg:items-end">
          <div className="pb-6 lg:pb-16">
            <BigWord>0</BigWord>
            <p className="mt-3 text-[22px] font-bold">credits for takes that fail.</p>
            <Heading id="money-title" className="mt-10">
              You approve every credit.
            </Heading>
            <Body className="mt-5">Kinora quotes first, charges only for what worked, and never more than the price you said yes to.</Body>
          </div>
          <div className="flex items-end gap-4">
            <div className="mb-16 flex-1 border-[3px] border-[#111111] bg-white p-6 text-[#111111] sm:p-8">
              <p className="text-[15px] font-bold">Your bakery ad, scene 1</p>
              <dl className="mt-4 space-y-3 text-[18px] font-medium">
                {[
                  ["5 keyframe previews", "20"],
                  ["Shot 3 failed, retried", "0"],
                  ["You approved", "20"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b-2 border-dashed border-[#111111] pb-2">
                    <dt>{k}</dt>
                    <dd className="tabular-nums">{v} credits</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 pt-1 text-[22px] font-bold">
                  <dt>You paid</dt>
                  <dd className="tabular-nums">20 credits</dd>
                </div>
              </dl>
              <p className="mt-4 bg-[#111111] px-3 py-2 text-[15px] font-bold text-white">Never above the quote.</p>
            </div>
            <Director pose="thumbs" className="hidden w-[150px] shrink-0 sm:block" />
          </div>
        </div>
      </Slide>

      {/* 6 · Consistency: before and after */}
      <Slide id="consistency" n={6} ground="purple" labelledBy="consistency-title" next={{ href: "#templates", label: "Templates" }}>
        <BigWord>Same face.</BigWord>
        <Heading id="consistency-title" className="mt-6">
          Characters that stay themselves.
        </Heading>
        <Body className="mt-5">Lock a character in the Story Bible once. Kinora carries it into every shot.</Body>
        <div className="mb-16 mt-12 grid gap-5 md:grid-cols-2">
          <figure className="border-[3px] border-[#111111] bg-white p-6 text-[#111111]">
            <figcaption className="flex items-center gap-2 text-[20px] font-bold">
              <X className="h-6 w-6" strokeWidth={3.5} aria-hidden /> Elsewhere: one robot, three faces
            </figcaption>
            <DriftedBots className="mt-6 w-full" />
          </figure>
          <figure className="border-[3px] border-[#111111] bg-[#FFD60A] p-6 text-[#111111]">
            <figcaption className="flex items-center gap-2 text-[20px] font-bold">
              <Check className="h-6 w-6" strokeWidth={3.5} aria-hidden /> Kinora: Pip stays Pip
            </figcaption>
            <div className="mt-6 grid grid-cols-3">
              <PipBot mood="plain" className="w-full" />
              <PipBot mood="key" className="w-full" />
              <PipBot mood="door" className="w-full" />
            </div>
          </figure>
        </div>
      </Slide>

      {/* 7 · Templates: a giant number */}
      <Slide id="templates" n={7} ground="cyan" labelledBy="templates-title" next={{ href: "#trust", label: "Trust" }} wide>
        <div className="mx-auto w-full max-w-[1320px] px-6 sm:px-[60px]">
          <BigWord>24</BigWord>
          <Heading id="templates-title" className="mt-6">
            Recipes you can remix.
          </Heading>
          <Body className="mt-5">Ads, dramas, kids&apos; lessons, explainers. Swap in your product or your cast, keep the structure that works.</Body>
        </div>
        <div className="mt-12">
          <TemplateMarquee />
        </div>
        <div className="mx-auto mb-16 mt-10 w-full max-w-[1320px] px-6 sm:px-[60px]">
          <Link href="/templates" className={btnSolid}>
            Browse all templates <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </Slide>

      {/* 8 · Trust: crosses and ticks */}
      <Slide id="trust" n={8} ground="red" labelledBy="trust-title" next={{ href: "#open-source", label: "Open source" }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 pb-16 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <BigWord>Nope.</BigWord>
            <Heading id="trust-title" className="mt-6">
              Safe by design, not by policy.
            </Heading>
            <p className="mt-8 text-[20px] font-bold">Things the Director can&apos;t do, even if it asks nicely:</p>
            <ul className="mt-4 space-y-3">
              {NEVER.map((t) => (
                <li key={t} className="flex gap-3 text-[20px] font-medium">
                  <X className="mt-0.5 h-7 w-7 shrink-0" strokeWidth={3.5} aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          <ul className="grid gap-4 self-end sm:grid-cols-2">
            {TRUST.map((t) => (
              <li key={t.title} className="border-[3px] border-white p-5">
                <h3 className="flex flex-wrap items-center gap-2 text-[19px] font-bold">
                  <Check className="h-5 w-5 shrink-0" strokeWidth={3.5} aria-hidden />
                  {t.title}
                  {t.soon && <span className="bg-white px-2 py-0.5 text-[13px] font-bold text-[#D9143A]">Coming soon</span>}
                </h3>
                <p className="mt-2 text-[16px] font-medium leading-snug">{t.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Slide>

      {/* 9 · Open source: a giant stat */}
      <Slide id="open-source" n={9} ground="lime" labelledBy="oss-title" next={{ href: "#pricing", label: "Pricing" }}>
        <OpenSource />
      </Slide>

      {/* 10 · Pricing */}
      <Slide id="pricing" n={10} ground="ink" labelledBy="pricing-title" next={{ href: "#faq", label: "FAQ" }}>
        <BigWord className="text-[#FFD60A]">Free.</BigWord>
        <Heading id="pricing-title" className="mt-6">
          Start free. Pay for what works.
        </Heading>
        <Body className="mt-5">Self-host it for nothing, or use the hosted studio. Every plan has the Director, all templates and remixing.</Body>
        <div className="mb-16 mt-12">
          <Pricing />
        </div>
      </Slide>

      {/* 11 · FAQ */}
      <Slide id="faq" n={11} ground="tangerine" labelledBy="faq-title" next={{ href: "#start", label: "Your turn" }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-16 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <BigWord>Huh?</BigWord>
            <Heading id="faq-title" className="mt-6">
              Questions, answered.
            </Heading>
            <Body className="mt-5">
              Still curious?{" "}
              <Link href={APP_PATH} className="underline decoration-[3px] underline-offset-4">
                Ask the Director yourself
              </Link>
              .
            </Body>
          </div>
          <Faq />
        </div>
      </Slide>

      {/* 12 · Close: the offer, one call to action, the full logo */}
      <Slide id="start" n={12} ground="orange" labelledBy="cta-title">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div className="pb-6 lg:pb-16">
            <h2 id="cta-title" className="font-poster text-[clamp(3rem,8vw,7rem)] leading-[0.88]">
              Your turn. Bring your own croissant.
            </h2>
            <Body className="mt-7">One sentence is all it takes. Free to try, no account needed, open source forever.</Body>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={APP_PATH} className={btnSolid}>
                Start directing free <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <a href={GITHUB_URL} className={btnLine}>
                <GithubIcon className="h-5 w-5" /> Star on GitHub <ArrowUpRight className="h-5 w-5" aria-hidden />
              </a>
            </div>
            <Wordmark className="mt-12 [&_svg]:h-14 [&_svg]:w-14 [&>span:last-child]:text-[48px]" />
          </div>
          <div className="flex justify-center lg:justify-end">
            <Director pose="wave" className="w-[220px] sm:w-[300px] lg:w-[min(100%,360px)]" />
          </div>
        </div>
      </Slide>
    </>
  );
}
