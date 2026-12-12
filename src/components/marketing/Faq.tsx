import { Plus } from "lucide-react";
import { FAQ } from "@/lib/site";

/** Native <details>: works without JavaScript, keyboard-accessible, and fully in the server HTML. */
export function Faq() {
  return (
    <div className="border-t-[3px] border-current">
      {FAQ.map((f) => (
        <details key={f.q} className="group border-b-[3px] border-current">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 outline-none focus-visible:underline [&::-webkit-details-marker]:hidden">
            <h3 className="text-[21px] font-bold leading-snug sm:text-[24px]">{f.q}</h3>
            <Plus className="h-7 w-7 shrink-0 transition-transform duration-300 group-open:rotate-45" strokeWidth={3} aria-hidden />
          </summary>
          <p className="max-w-[60ch] pb-7 pr-10 text-[18px] font-medium leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
