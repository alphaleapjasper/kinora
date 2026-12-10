"use client";

import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "../ui";
import { useUI } from "@/lib/store";

const ICONS = { info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle };
const TONES = { info: "text-violet", success: "text-mint", warning: "text-amber", error: "text-danger" };

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <button
            key={t.id}
            onClick={() => dismiss(t.id)}
            className="pointer-events-auto animate-rise flex items-start gap-3 rounded-xl border border-white/[0.08] bg-ink-750/95 px-3.5 py-3 text-left shadow-2xl shadow-black/50 backdrop-blur"
          >
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", TONES[t.tone])} />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-fog-50">{t.title}</span>
              {t.body && <span className="mt-0.5 block text-xs text-fog-400">{t.body}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
