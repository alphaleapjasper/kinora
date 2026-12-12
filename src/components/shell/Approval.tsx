"use client";

import { useState } from "react";
import { ShieldCheck, Sparkles, X } from "lucide-react";
import { Button, Credits, cn } from "../ui";
import { available, useProjects, useUI, type ApprovalRequest } from "@/lib/store";

export function ApprovalCard({ req, compact }: { req: ApprovalRequest; compact?: boolean }) {
  const resolve = useUI((s) => s.resolveApproval);
  const projectId = useUI((s) => s.currentProjectId);
  const [auto, setAuto] = useState(false);
  const after = available() - req.total;
  const own = req.lines.some((l) => l.billedTo);
  const approve = () => {
    if (auto && projectId) {
      useProjects.getState().update(projectId, (p) => ({ ...p, settings: { ...p.settings, autoApproveBelow: 60 } }));
    }
    resolve(req.id, true);
  };
  return (
    <div className={cn("ring-brand animate-rise rounded-2xl bg-ink-800/95 p-4 shadow-2xl shadow-black/40", compact && "p-3.5")}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand">
          <Sparkles className="h-4 w-4 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">
            {req.source === "director" ? (own && req.total === 0 ? "The Director wants to use your accounts" : "The Director wants to spend credits") : "Confirm"}
          </div>
          <div className="mt-0.5 text-[15px] font-semibold text-fog-50">{req.title}</div>
          {req.detail && <div className="mt-0.5 text-xs text-fog-500">{req.detail}</div>}
        </div>
      </div>
      <ul className="mt-3 space-y-1.5 rounded-xl bg-ink-900/70 p-3 text-[13px]">
        {req.lines.map((l, i) => (
          <li key={i} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-fog-300">
              {l.label} <span className="text-fog-600">· {l.model}</span>
            </span>
            {l.billedTo ? (
              <span className="shrink-0 text-[12px] text-mint">Your {l.billedTo}</span>
            ) : (
              <span className="font-mono tabular-nums text-fog-100">{l.credits}</span>
            )}
          </li>
        ))}
        <li className="flex items-center justify-between border-t border-white/[0.06] pt-2 font-medium">
          <span>{own ? "Kinora credits" : "Total"}</span>
          <Credits value={req.total} />
        </li>
      </ul>
      <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-fog-500">
        <ShieldCheck className="h-3.5 w-3.5 text-mint" />
        {own
          ? "Your provider bills its own lines at its own prices. Failed jobs there are not retried on Kinora models."
          : "Failed generations are retried on a backup model or refunded automatically."}{" "}
        {req.total > 0 && after >= 0 ? `${after.toLocaleString()} credits left after this.` : ""}
      </div>
      {req.source === "director" && !own && (
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12px] text-fog-400">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-violet" />
          Auto-approve anything under 60 credits in this project
        </label>
      )}
      <div className="mt-3 flex gap-2">
        <Button variant="primary" className="flex-1" onClick={approve} autoFocus>
          {req.total > 0 ? `Approve · ${req.total} credits` : "Approve"}
        </Button>
        <Button variant="ghost" onClick={() => resolve(req.id, false)}>
          Not now
        </Button>
      </div>
    </div>
  );
}

/** Modal for approvals the user triggered from the UI (Director approvals render in the dock). */
export function ApprovalModal() {
  const approvals = useUI((s) => s.approvals);
  const dockOpen = useUI((s) => s.dockOpen);
  const resolve = useUI((s) => s.resolveApproval);
  const req = approvals.find((a) => a.source === "user" || !dockOpen);
  if (!req) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm" onClick={() => resolve(req.id, false)}>
      <div className="relative w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <button className="absolute -top-10 right-0 text-fog-400 hover:text-fog-50" onClick={() => resolve(req.id, false)} aria-label="Close">
          <X className="h-5 w-5" />
        </button>
        <ApprovalCard req={req} />
      </div>
    </div>
  );
}
