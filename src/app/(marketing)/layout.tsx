import "@fontsource/bricolage-grotesque/800.css";
import { Footer } from "@/components/marketing/Footer";
import { Header } from "@/components/marketing/Header";
import { SmoothScroll } from "@/components/marketing/SmoothScroll";
import { getGithubStars } from "@/server/marketing-data";

export default async function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const stars = await getGithubStars();
  return (
    <>
      <a href="#main" className="sr-only z-[100] bg-[#FFD60A] px-4 py-2 font-bold text-[#111111] focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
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
