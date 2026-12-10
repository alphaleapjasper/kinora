import { Footer } from "@/components/marketing/Footer";
import { Header } from "@/components/marketing/Header";
import { SmoothScroll } from "@/components/marketing/SmoothScroll";
import { getGithubStars } from "@/server/marketing-data";

export default async function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const stars = await getGithubStars();
  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-xl bg-fog-50 px-4 py-2 text-ink-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <SmoothScroll />
      <Header stars={stars} />
      <main id="main" className="overflow-x-clip">
        {children}
      </main>
      <Footer />
    </>
  );
}
