import { ArrowUpRight, Star } from "lucide-react";
import { GITHUB_URL, STAR_DISPLAY_MIN } from "@/lib/site";
import { getGithubStars, getRequirementStats } from "@/server/marketing-data";
import { GithubIcon } from "./Logo";
import { Body, BigWord, Heading, btnLine, btnSolid } from "./flyer/Slide";

/** Open-source slide: one giant stat from the requirements file, and the three commands to run it. */
export async function OpenSource() {
  const [stars, req] = await Promise.all([getGithubStars(), getRequirementStats()]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 pb-16 lg:grid-cols-[1.1fr_1fr] lg:items-end">
      <div>
        <BigWord className="tabular-nums">{req.total.toLocaleString("en-US")}</BigWord>
        <p className="mt-3 max-w-[40ch] text-[20px] font-bold">numbered requirements in the public spec. {req.built.toLocaleString("en-US")} built so far, each checked against the code in CI.</p>
        <Heading id="oss-title" className="mt-10">
          Built in the open, down to the spec.
        </Heading>
        <Body className="mt-5">The whole studio is open source. So is the spec. Want to know exactly what&apos;s built? Go and look.</Body>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={GITHUB_URL} className={btnSolid}>
            <GithubIcon className="h-5 w-5" /> Star on GitHub
            {stars !== null && stars >= STAR_DISPLAY_MIN && (
              <span className="inline-flex items-center gap-1 border-l-2 border-current pl-2">
                <Star className="h-4 w-4" aria-hidden /> {stars.toLocaleString("en-US")}
              </span>
            )}
          </a>
          <a href={`${GITHUB_URL}/blob/master/docs/requirements/RTM.md`} className={btnLine}>
            Read the spec <ArrowUpRight className="h-5 w-5" aria-hidden />
          </a>
        </div>
      </div>
      <div>
        <div className="border-[3px] border-[#111111] bg-[#111111] text-white">
          <div className="flex items-center justify-between border-b-[3px] border-white/25 px-5 py-3 text-[14px] font-bold">
            <span>Terminal</span>
            <span className="text-[#B8F23A]">No keys needed</span>
          </div>
          <pre className="overflow-x-auto p-6 font-mono text-[15px] leading-8">
            <code>
              <span className="text-[#BDBDBD]">$ </span>git clone {GITHUB_URL}.git{"\n"}
              <span className="text-[#BDBDBD]">$ </span>cd kinora && npm install{"\n"}
              <span className="text-[#BDBDBD]">$ </span>npm run dev{"\n"}
              <span className="text-[#B8F23A]">✓ Ready on http://localhost:3000</span>
            </code>
          </pre>
        </div>
        <p className="mt-4 text-[16px] font-bold">GNU AGPL-3.0. Self-host it, study it, improve it.</p>
      </div>
    </div>
  );
}
