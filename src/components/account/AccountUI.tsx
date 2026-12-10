"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, LogIn, LogOut, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { Button, cn, timeAgo } from "../ui";
import { confirmAge, listRevisions, listTrash, restoreFromTrash, restoreRevision, signOut, type RevisionItem, type TrashItem } from "@/lib/account";
import { openProject } from "@/lib/actions";
import { useAccount, useUI } from "@/lib/store";

/** Sidebar account control: "Sign in" as a guest, the account menu when signed in. */
export function AccountButton() {
  const status = useAccount((s) => s.status);
  const config = useAccount((s) => s.config);
  const user = useAccount((s) => s.user);
  const saving = useAccount((s) => s.saving);
  const syncError = useAccount((s) => s.syncError);
  const [open, setOpen] = useState(false);
  if (status === "loading" || !config?.accounts) return null;
  if (status !== "signed-in" || !user)
    return (
      <Link href="/signin" className="flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium text-fog-400 hover:bg-white/[0.04] hover:text-fog-100">
        <LogIn className="h-[18px] w-[18px]" strokeWidth={1.8} />
        Sign in
      </Link>
    );
  const initial = (user.name || user.email)[0]?.toUpperCase() ?? "?";
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] text-fog-300 hover:bg-white/[0.04]" aria-label="Account" aria-expanded={open}>
        <span className="relative grid h-[22px] w-[22px] place-items-center rounded-full bg-violet/30 text-[11px] font-semibold text-fog-50">
          {initial}
          <span className={cn("absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-ink-900", syncError ? "bg-danger" : saving ? "bg-amber" : "bg-mint")} />
        </span>
        {syncError ? "Offline" : saving ? "Saving" : "Saved"}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute bottom-0 left-16 z-50 w-72 rounded-2xl border border-white/[0.08] bg-ink-800 p-4 shadow-2xl shadow-black/60">
            <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">Signed in</div>
            <div className="mt-1 truncate text-[14px] text-fog-50">{user.email}</div>
            <p className="mt-2 text-[12px] leading-relaxed text-fog-400">
              {syncError ? `Not saved yet: ${syncError}. Your edits are kept here and will be saved when the connection is back.` : "Your projects save to your account automatically and open on any device."}
            </p>
            <Button size="sm" variant="ghost" className="mt-3 w-full justify-start" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** Blocks account features until the user confirms they are 18 or older (FR-ACC-002). */
export function AgeGate() {
  const status = useAccount((s) => s.status);
  const user = useAccount((s) => s.user);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  if (status !== "signed-in" || !user || user.ageConfirmed) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="age-title">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-ink-850 p-7">
        <ShieldCheck className="h-7 w-7 text-mint" />
        <h2 id="age-title" className="mt-3 font-display text-[28px] text-fog-50">One quick check</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-fog-400">Kinora accounts are for adults. You can still make videos for kids with kids-safe mode.</p>
        <label className="mt-5 flex items-center gap-3 text-[14px] text-fog-100">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="h-4 w-4 accent-violet" />
          I am 18 or older
        </label>
        <div className="mt-6 flex gap-2">
          <Button
            variant="primary"
            disabled={!checked || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await confirmAge();
              } finally {
                setBusy(false);
              }
            }}
          >
            Continue
          </Button>
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}

const trashDaysLeft = (deletedAt: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / 86_400_000));

/** Deleted projects, restorable for 30 days (FR-ACC-010). Shown on Home when signed in. */
export function TrashSection() {
  const status = useAccount((s) => s.status);
  const ageOk = useAccount((s) => s.user?.ageConfirmed);
  const [items, setItems] = useState<TrashItem[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (status === "signed-in" && ageOk && open) void listTrash().then(setItems).catch(() => setItems([]));
  }, [status, ageOk, open]);
  if (status !== "signed-in" || !ageOk) return null;
  return (
    <section className="mt-12">
      <button onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-2 text-[13px] text-fog-500 hover:text-fog-200" aria-expanded={open}>
        <Trash2 className="h-3.5 w-3.5" /> Trash {open ? "▾" : "▸"}
      </button>
      {open && (
        <div className="mt-3 space-y-1.5">
          {items === null && <div className="text-[13px] text-fog-500">Loading…</div>}
          {items?.length === 0 && <div className="text-[13px] text-fog-500">The Trash is empty. Deleted projects stay here for 30 days.</div>}
          {items?.map((t) => {
            const daysLeft = trashDaysLeft(t.deletedAt);
            return (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-ink-850 px-4 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-[14px] text-fog-100">{t.title}</div>
                  <div className="text-[12px] text-fog-500">
                    Deleted {timeAgo(new Date(t.deletedAt).getTime())} · {daysLeft} day{daysLeft === 1 ? "" : "s"} left
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={async () => {
                    await restoreFromTrash(t.id);
                    setItems((xs) => xs?.filter((x) => x.id !== t.id) ?? null);
                    useUI.getState().toast({ tone: "success", title: `Restored “${t.title}”` });
                    openProject(t.id);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Version history for a project (FR-ACC-011): every save is kept; restoring makes a new version. */
export function HistoryButton({ projectId }: { projectId: string }) {
  const status = useAccount((s) => s.status);
  const ageOk = useAccount((s) => s.user?.ageConfirmed);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<RevisionItem[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => {
    if (open) void listRevisions(projectId).then(setItems).catch(() => setItems([]));
  }, [open, projectId]);
  if (status !== "signed-in" || !ageOk) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-fog-400 hover:bg-white/[0.05] hover:text-fog-50" aria-expanded={open} title="Version history">
        <History className="h-3.5 w-3.5" /> History
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute right-0 top-10 z-50 w-80 rounded-2xl border border-white/[0.08] bg-ink-800 p-3 shadow-2xl shadow-black/60" role="dialog" aria-label="Version history">
            <div className="flex items-center justify-between px-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">Version history</div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-fog-500 hover:text-fog-100">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="px-1 pt-1 text-[11.5px] text-fog-500">Every save is kept. Restoring makes a new version and keeps media you&apos;ve generated since.</p>
            <div className="mt-2 max-h-80 space-y-0.5 overflow-y-auto scroll-thin">
              {items === null && <div className="px-2 py-2 text-[12.5px] text-fog-500">Loading…</div>}
              {items?.map((r, i) => (
                <div key={r.revision} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] text-fog-100">
                      {r.label ?? `Version ${r.revision}`}
                      {i === 0 && <span className="ml-1.5 text-mint">current</span>}
                    </div>
                    <div className="text-[11px] text-fog-500">
                      {timeAgo(new Date(r.createdAt).getTime())} · {r.scenes} scenes{r.actor === "director" ? " · Director" : ""}
                    </div>
                  </div>
                  {i > 0 && (
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={busy !== null}
                      onClick={async () => {
                        setBusy(r.revision);
                        try {
                          await restoreRevision(projectId, r.revision);
                          useUI.getState().toast({ tone: "success", title: `Restored version ${r.revision}`, body: "Saved as a new version. Undo with ⌘Z." });
                          setItems(await listRevisions(projectId));
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      Restore
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
