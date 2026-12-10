import { Plus } from "lucide-react";
import { FAQ } from "@/lib/site";

/** Native <details>: works without JavaScript, keyboard-accessible, and fully in the server HTML. */
export function Faq() {
  return (
    <div className="mx-auto mt-12 max-w-3xl divide-y divide-white/[0.07] border-y border-white/[0.07] px-5 sm:px-0">
      {FAQ.map((f) => (
        <details key={f.q} className="group py-2">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-[17px] font-medium text-fog-50 [&::-webkit-details-marker]:hidden">
            <h3>{f.q}</h3>
            <Plus className="h-5 w-5 shrink-0 text-fog-400 transition-transform duration-300 group-open:rotate-45" aria-hidden />
          </summary>
          <p className="pb-5 pr-10 text-[15.5px] leading-relaxed text-fog-400">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
