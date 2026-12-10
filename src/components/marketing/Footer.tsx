import Link from "next/link";
import { APP_PATH, GITHUB_URL } from "@/lib/site";
import { GithubIcon, Wordmark } from "./Logo";

const COLS = [
  {
    title: "Product",
    links: [
      { href: APP_PATH, label: "Open the studio" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#director", label: "The Director" },
      { href: "/#pricing", label: "Pricing" },
    ],
  },
  {
    title: "Templates",
    links: [
      { href: "/templates", label: "All templates" },
      { href: "/templates/product-hero", label: "Product hero ad" },
      { href: "/templates/heiress", label: "Micro-drama episode" },
      { href: "/templates/science-kids", label: "Kids science lesson" },
    ],
  },
  {
    title: "Open source",
    links: [
      { href: GITHUB_URL, label: "GitHub" },
      { href: `${GITHUB_URL}/blob/master/CONTRIBUTING.md`, label: "Contributing" },
      { href: `${GITHUB_URL}/blob/master/docs/PRD.md`, label: "Product spec" },
      { href: `${GITHUB_URL}/blob/master/docs/requirements/RTM.md`, label: "What's built" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-ink-950">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-fog-500">The open-source AI film studio with a Director you can talk to.</p>
          <a href={GITHUB_URL} className="mt-5 inline-flex items-center gap-2 text-[14px] text-fog-300 hover:text-fog-50">
            <GithubIcon className="h-4 w-4" /> alphaleapjasper/kinora
          </a>
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-[13px] font-semibold text-fog-100">{c.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.label}>
                  {l.href.startsWith("http") ? (
                    <a href={l.href} className="text-[14px] text-fog-500 transition-colors hover:text-fog-100">
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} prefetch={false} className="text-[14px] text-fog-500 transition-colors hover:text-fog-100">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/[0.05]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-[12.5px] text-fog-500 sm:px-8">
          <span>© {"2026"} Kinora contributors · GNU AGPL-3.0</span>
          <span>AI-generated media is labelled. Model names are trademarks of their owners.</span>
        </div>
      </div>
    </footer>
  );
}
