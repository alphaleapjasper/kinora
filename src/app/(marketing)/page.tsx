import type { Metadata } from "next";
import { Consistency } from "@/components/marketing/Consistency";
import { DirectorDemo } from "@/components/marketing/DirectorDemo";
import { Faq } from "@/components/marketing/Faq";
import { FinalCta } from "@/components/marketing/FinalCta";
import { Hero } from "@/components/marketing/Hero";
import { JsonLd } from "@/components/marketing/JsonLd";
import { ModelMarquee } from "@/components/marketing/ModelMarquee";
import { MoneyBento } from "@/components/marketing/MoneyBento";
import { Reveal } from "@/components/marketing/motion";
import { OpenSource } from "@/components/marketing/OpenSource";
import { Pricing } from "@/components/marketing/Pricing";
import { SectionHeading } from "@/components/marketing/Section";
import { StoryScroll } from "@/components/marketing/StoryScroll";
import { TemplateMarquee } from "@/components/marketing/TemplateMarquee";
import { Trust } from "@/components/marketing/Trust";
import { ViewsShowcase } from "@/components/marketing/ViewsShowcase";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { ArrowRight, Check } from "lucide-react";
import { APP_PATH, FAQ, GITHUB_URL, PLANS, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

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

export default function LandingPage() {
  return (
    <>
      <JsonLd data={structuredData()} />
      <Hero />
      <ModelMarquee />

      <section id="how-it-works" className="scroll-mt-20 py-28 sm:py-36" aria-labelledby="how-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="how-title" eyebrow="How it works" title={<>From one sentence to a <span className="brand-text italic">finished film</span></>}>
            No timeline to learn, no prompts to engineer. Describe it, approve it, polish it.
          </SectionHeading>
        </div>
        <StoryScroll />
      </section>

      <section id="director" className="scroll-mt-20 overflow-x-clip border-t border-white/[0.05] py-28 sm:py-36" aria-labelledby="director-title">
        <div className="mx-auto grid max-w-6xl items-center gap-16 px-5 sm:px-8 lg:grid-cols-2">
          <div>
            <SectionHeading id="director-title" eyebrow="Meet the Director" center={false} title={<>A creative partner on <span className="brand-text italic">every screen</span></>}>
              Ask for anything in plain words. The Director writes, casts, edits and wires up the workflow using the same tools you click, so you can always see and undo what it did.
            </SectionHeading>
            <ul className="mt-8 space-y-4">
              {[
                ["Acts, doesn't just chat", "It changes your project directly through typed tools, the same ones the buttons use."],
                ["Every step can be undone", "Each change shows up as a chip with Undo, or just say “undo that”."],
                ["Never spends without you", "Anything that costs credits stops at an approval card. It has no way to buy credits or lift limits."],
              ].map(([t, b]) => (
                <Reveal as="li" key={t} className="flex gap-3">
                  <Check className="mt-1 h-5 w-5 shrink-0 text-mint" aria-hidden />
                  <span>
                    <span className="block text-[16px] font-medium text-fog-50">{t}</span>
                    <span className="block text-[15px] leading-relaxed text-fog-400">{b}</span>
                  </span>
                </Reveal>
              ))}
            </ul>
          </div>
          <DirectorDemo />
        </div>
      </section>

      <section id="views" className="scroll-mt-20 py-28 sm:py-36" aria-labelledby="views-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="views-title" eyebrow="Three views, one project" title={<>Write it. Wire it. <span className="brand-text italic">Cut it.</span></>}>
            Story cards for writers, a node canvas for builders, a multi-track timeline for editors. Change anything anywhere; everything stays in sync.
          </SectionHeading>
        </div>
        <ViewsShowcase />
      </section>

      <section id="money" className="scroll-mt-20 border-t border-white/[0.05] py-28 sm:py-36" aria-labelledby="money-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="money-title" eyebrow="Honest about money" title={<>You approve <span className="brand-text italic">every credit</span></>}>
            Other tools burn credits on failed takes and surprise you at the end of the month. Kinora quotes first, charges only for what worked, and never above the price you approved.
          </SectionHeading>
        </div>
        <MoneyBento />
      </section>

      <section id="consistency" className="scroll-mt-20 py-28 sm:py-36" aria-labelledby="consistency-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="consistency-title" eyebrow="Story Bible" title={<>Characters that <span className="brand-text italic">stay themselves</span></>}>
            Lock a character and a look once. Kinora carries them into every shot, so your cast doesn&apos;t change faces between scenes.
          </SectionHeading>
        </div>
        <Consistency />
      </section>

      <section id="templates" className="scroll-mt-20 overflow-hidden border-t border-white/[0.05] py-28 sm:py-36" aria-labelledby="templates-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="templates-title" eyebrow="Templates" title={<>Every video is a <span className="brand-text italic">recipe</span> you can remix</>}>
            Start from 24 proven workflows for ads, dramas, kids&apos; lessons, explainers and more. Swap in your product, your idea or your cast, and keep the structure that works.
          </SectionHeading>
        </div>
        <TemplateMarquee />
        <div className="mt-12 text-center">
          <Link href="/templates" className="inline-flex items-center gap-2 rounded-2xl border border-white/12 px-6 py-3 text-[15px] text-fog-100 transition-colors hover:border-white/25">
            Browse all templates <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      <section id="trust" className="scroll-mt-20 py-28 sm:py-36" aria-labelledby="trust-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="trust-title" eyebrow="Built for trust" title={<>Safe by <span className="brand-text italic">design</span>, not by policy</>}>
            Guardrails live in the product itself, so they hold no matter who, or what, is driving.
          </SectionHeading>
        </div>
        <Trust />
      </section>

      <section id="open-source" className="scroll-mt-20 border-t border-white/[0.05] py-28 sm:py-36" aria-labelledby="oss-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="oss-title" eyebrow="Open source" title={<>Built in the <span className="brand-text italic">open</span>, down to the spec</>}>
            The whole studio is open source. So is the product spec, with every requirement numbered and tracked against the code.
          </SectionHeading>
        </div>
        <OpenSource />
      </section>

      <section id="pricing" className="scroll-mt-20 py-28 sm:py-36" aria-labelledby="pricing-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="pricing-title" eyebrow="Pricing" title={<>Start free. <span className="brand-text italic">Pay for what works.</span></>}>
            Self-host it for free, or use the hosted studio. Every plan includes the Director, all templates and remixing.
          </SectionHeading>
        </div>
        <Pricing />
      </section>

      <section id="faq" className="scroll-mt-20 border-t border-white/[0.05] py-28 sm:py-36" aria-labelledby="faq-title">
        <div className="px-5 sm:px-8">
          <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered" />
        </div>
        <Faq />
        <p className="mt-10 text-center text-[15px] text-fog-400">
          Still curious?{" "}
          <Link href={APP_PATH} className="text-fog-50 underline decoration-white/30 underline-offset-4 hover:decoration-white">
            Ask the Director yourself
          </Link>
          .
        </p>
      </section>

      <FinalCta />
    </>
  );
}
