"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, Home, Clapperboard, Library, MessageSquareText, Coins, Plug } from "lucide-react";
import { cn, Credits, useHydrated, timeAgo } from "../ui";
import { LogoMark } from "./Logo";
import { Toasts } from "./Toasts";
import { ApprovalModal } from "./Approval";
import { DirectorDock } from "../director/DirectorDock";
import { registerNavigator } from "@/lib/nav";
import { seedIfEmpty } from "@/lib/seed";
import { redo, undo, useAccount, useProjects, useUI, useWallet } from "@/lib/store";
import { startAccount } from "@/lib/account";
import { AccountButton, AgeGate } from "../account/AccountUI";

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => registerNavigator((p) => router.push(p)), [router]);
  useEffect(() => {
    if (hydrated) {
      seedIfEmpty();
      void startAccount();
    }
  }, [hydrated]);
  useEffect(() => {
    if (!pathname.startsWith("/studio/")) useUI.getState().set({ currentProjectId: null, selection: {} });
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z" && !isTyping(e)) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y" && !isTyping(e)) {
        e.preventDefault();
        redo();
      } else if ((mod && e.key.toLowerCase() === "k") || (e.key === "/" && !isTyping(e))) {
        e.preventDefault();
        useUI.getState().set({ dockOpen: true });
        setTimeout(() => document.getElementById("director-input")?.focus(), 30);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-ink-950">
      <Sidebar hydrated={hydrated} />
      <main className="relative min-w-0 flex-1 overflow-hidden">{hydrated ? children : <Splash />}</main>
      {hydrated && <DirectorDock />}
      <Toasts />
      <ApprovalModal />
      {hydrated && <AgeGate />}
    </div>
  );
}

function Splash() {
  return (
    <div className="grid h-full place-items-center">
      <div className="animate-pulse opacity-70">
        <LogoMark size={44} />
      </div>
    </div>
  );
}

function Sidebar({ hydrated }: { hydrated: boolean }) {
  const pathname = usePathname();
  const order = useProjects((s) => s.order);
  const dockOpen = useUI((s) => s.dockOpen);
  const walletAvailable = useWallet((s) => s.balance - s.held);
  const serverAvailable = useAccount((s) => (s.status === "signed-in" ? s.credits.available : null));
  const creditsShown = serverAvailable ?? walletAvailable;
  const [walletOpen, setWalletOpen] = useState(false);
  const lastProject = hydrated ? order[0] : undefined;

  const items = [
    { href: "/app", label: "Home", icon: Home, active: pathname === "/app" },
    { href: "/explore", label: "Explore", icon: Compass, active: pathname.startsWith("/explore") },
    { href: lastProject ? `/studio/${lastProject}` : "/app", label: "Studio", icon: Clapperboard, active: pathname.startsWith("/studio") },
    { href: "/settings", label: "Models", icon: Plug, active: pathname.startsWith("/settings") },
  ];

  return (
    <nav className="relative z-30 flex w-[72px] shrink-0 flex-col items-center border-r border-white/[0.05] bg-ink-900 py-4" aria-label="Main">
      <Link href="/app" className="mb-6 transition-transform hover:scale-105" aria-label="Kinora studio home">
        <LogoMark size={36} />
      </Link>
      <div className="flex flex-col gap-1.5">
        {items.map((it) => (
          <Link
            key={it.label}
            href={it.href}
            className={cn(
              "group flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium transition-colors",
              it.active ? "bg-white/[0.07] text-fog-50" : "text-fog-500 hover:bg-white/[0.04] hover:text-fog-200",
            )}
          >
            <it.icon className={cn("h-[18px] w-[18px]", it.active && "text-ember")} strokeWidth={1.8} />
            {it.label}
          </Link>
        ))}
        <span className="flex w-14 cursor-not-allowed flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium text-fog-600" title="Library: characters, voices and brand kits (coming soon)">
          <Library className="h-[18px] w-[18px]" strokeWidth={1.8} />
          Library
        </span>
      </div>
      <div className="mt-auto flex flex-col items-center gap-2">
        {hydrated && <AccountButton />}
        <button
          onClick={() => useUI.getState().set({ dockOpen: !dockOpen })}
          className={cn("flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium transition-colors", dockOpen ? "text-fog-50" : "text-fog-500 hover:text-fog-200")}
          aria-pressed={dockOpen}
        >
          <MessageSquareText className="h-[18px] w-[18px]" strokeWidth={1.8} />
          Director
        </button>
        <div className="relative">
          <button onClick={() => setWalletOpen((v) => !v)} className="flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] text-fog-300 hover:bg-white/[0.04]" aria-label="Credits">
            <Coins className="h-[18px] w-[18px] text-amber" strokeWidth={1.8} />
            {hydrated ? <Credits value={creditsShown} className="text-[10.5px]" /> : "…"}
          </button>
          {walletOpen && hydrated && <WalletPopover onClose={() => setWalletOpen(false)} />}
        </div>
      </div>
    </nav>
  );
}

function WalletPopover({ onClose }: { onClose: () => void }) {
  const signedIn = useAccount((s) => s.status === "signed-in");
  return signedIn ? <ServerWalletPopover onClose={onClose} /> : <LocalWalletPopover onClose={onClose} />;
}

const LEDGER_LABEL: Record<string, string> = { grant: "Credits added", purchase: "Top-up", reserve: "On hold", consume: "Used", release: "Returned", refund: "Refund", expire: "Expired", adjust: "Adjustment" };

function ServerWalletPopover({ onClose }: { onClose: () => void }) {
  const credits = useAccount((s) => s.credits);
  const ledger = useAccount((s) => s.ledger);
  useEffect(() => {
    void import("@/lib/account").then((m) => m.refreshCredits());
  }, []);
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="animate-rise absolute bottom-0 left-16 z-50 w-80 rounded-2xl border border-white/[0.08] bg-ink-800 p-4 shadow-2xl shadow-black/60">
        <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">Account credits</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-4xl">{credits.available.toLocaleString()}</span>
          <span className="text-xs text-fog-500">available{credits.reserved ? ` · ${credits.reserved} on hold` : ""}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-fog-400">You only pay for successful generations, never more than the price you approved. Top-ups arrive with billing.</p>
        <div className="mt-3 max-h-56 space-y-1 overflow-y-auto scroll-thin">
          {ledger.filter((e) => e.kind !== "reserve" && e.kind !== "release").slice(0, 30).map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white/[0.03]">
              <span className="min-w-0 truncate text-fog-300">{e.label ?? LEDGER_LABEL[e.kind] ?? e.kind}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-fog-600">{timeAgo(new Date(e.createdAt).getTime())}</span>
                <span className={cn("w-12 text-right font-mono tabular-nums", e.amount > 0 ? "text-mint" : "text-fog-100")}>{e.amount > 0 ? `+${e.amount}` : e.amount}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function LocalWalletPopover({ onClose }: { onClose: () => void }) {
  const { balance, held, ledger } = useWallet();
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="animate-rise absolute bottom-0 left-16 z-50 w-80 rounded-2xl border border-white/[0.08] bg-ink-800 p-4 shadow-2xl shadow-black/60">
        <div className="text-[11px] font-medium uppercase tracking-wider text-fog-500">Credits</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-4xl">{(balance - held).toLocaleString()}</span>
          <span className="text-xs text-fog-500">available{held ? ` · ${held} on hold` : ""}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-fog-400">You only pay for successful generations. Failures are retried or refunded automatically.</p>
        <div className="mt-3 max-h-56 space-y-1 overflow-y-auto scroll-thin">
          {ledger.slice(0, 30).map((e) => (
            <div key={e.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white/[0.03]">
              <span className="min-w-0 truncate text-fog-300">{e.label}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-fog-600">{timeAgo(e.at)}</span>
                <span className={cn("w-12 text-right font-mono tabular-nums", e.amount > 0 ? "text-mint" : e.kind === "refund" ? "text-violet" : e.kind === "hold" ? "text-amber" : "text-fog-100")}>
                  {e.kind === "refund" ? "refund" : e.kind === "hold" ? `${e.amount}…` : e.amount > 0 ? `+${e.amount}` : e.amount}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
