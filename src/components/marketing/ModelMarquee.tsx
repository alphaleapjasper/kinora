import { MODEL_FAMILIES } from "@/lib/site";

/** Text-only marquee of model families Kinora routes between (names only, no logos). */
export function ModelMarquee() {
  const items = [...MODEL_FAMILIES, ...MODEL_FAMILIES];
  return (
    <section aria-labelledby="models-title" className="border-y border-white/[0.05] bg-ink-950 py-10">
      <h2 id="models-title" className="text-center text-[13px] text-fog-500">
        Every shot routed to the model that suits it, with automatic fallback
      </h2>
      <div className="marquee mt-6 overflow-hidden">
        <ul className="marquee-track gap-14 pr-14" style={{ ["--marquee-duration" as string]: "45s" }}>
          {items.map((m, i) => (
            <li key={i} className="whitespace-nowrap font-display text-[28px] text-fog-500 transition-colors hover:text-fog-100" aria-hidden={i >= MODEL_FAMILIES.length}>
              {m}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
