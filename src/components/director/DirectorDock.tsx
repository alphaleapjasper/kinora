"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, Check, ChevronRight, Loader2, RotateCcw, Square, Undo2, X, AlertCircle, Eye, MessageSquareText } from "lucide-react";
import { cn, IconButton } from "../ui";
import { ApprovalCard } from "../shell/Approval";
import { sendToDirector, stopDirector, threadKey, undoAction, useAgent, type ChatItem } from "@/lib/agent/client";
import { useProjects, useUI } from "@/lib/store";
import { activeRoute, useModelSettings } from "@/lib/providers/settings";

function useScreen(): { screen: string; label: string } {
  const pathname = usePathname();
  const tab = useUI((s) => s.tab);
  if (pathname.startsWith("/explore")) return { screen: "explore", label: "Explore" };
  if (pathname.startsWith("/studio")) return { screen: `studio/${tab}`, label: tab[0].toUpperCase() + tab.slice(1) };
  return { screen: "home", label: "Home" };
}

function suggestionsFor(screen: string, hasScenes: boolean, hasKeyframes: boolean): string[] {
  if (screen === "home") return ["A 20-second ad for my bakery's pistachio croissant", "A kids' lesson about the water cycle for 6-year-olds", "Episode 1 of a vertical drama about a secret heiress"];
  if (screen === "explore") return ["Find me a kids' bedtime story template", "Show me UGC ad workflows", "Show me horror shorts"];
  if (!hasScenes) return ["A 30-second story about a robot who learns to paint", "A recipe reel for garlic butter noodles", "Explain compound interest in 60 seconds"];
  if (screen === "studio/canvas") return ["Add a lip-sync step", "Run the workflow", "Add a captions step"];
  if (screen === "studio/edit") return ['Add a title that says "Fresh daily"', "Turn on karaoke captions", "Make the music calmer"];
  if (screen === "studio/export") return ["Export for TikTok", "How do I label AI content?", "Remix this for episode 2"];
  return hasKeyframes ? ["Make the hook funnier", "Bring it to life with video", "Make it anime"] : ["Make the hook funnier", "Preview keyframes", "Make it vertical"];
}

export function DirectorDock() {
  const open = useUI((s) => s.dockOpen);
  const approvals = useUI((s) => s.approvals);
  const projectId = useUI((s) => s.currentProjectId);
  const selection = useUI((s) => s.selection);
  const project = useProjects((s) => (projectId ? s.projects[projectId] : undefined));
  const key = threadKey(projectId);
  const thread = useAgent((s) => s.threads[key]);
  const busyKey = useAgent((s) => s.busyKey);
  const mode = useAgent((s) => s.mode);
  const { screen, label } = useScreen();
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const items = useMemo(() => thread?.items ?? [], [thread]);
  const busy = busyKey !== null;
  const directorApprovals = approvals.filter((a) => a.source === "director");
  // Re-read when the person changes their Director choice or connections.
  useModelSettings((s) => s.routes.director);
  useModelSettings((s) => s.account.length + s.local.length);
  const ownDirector = activeRoute("director");

  useEffect(() => {
    if (useAgent.getState().mode !== "unknown") return;
    fetch("/api/agent")
      .then((r) => r.json())
      .then((j: { mode: "live" | "demo"; model: string }) => useAgent.setState({ mode: j.mode, model: j.model }))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [items, directorApprovals.length]);

  useEffect(() => {
    if (directorApprovals.length && !open) useUI.getState().set({ dockOpen: true });
  }, [directorApprovals.length, open]);

  const send = (msg: string) => {
    const m = msg.trim();
    if (!m || busy) return;
    setText("");
    void sendToDirector(m, { screen, projectId });
  };

  const selectedLabel = selection.sceneId
    ? `Scene “${project?.scenes.find((s) => s.id === selection.sceneId)?.title ?? ""}”`
    : selection.nodeId
      ? `Node · ${project?.graph.nodes.find((n) => n.id === selection.nodeId)?.data.label ?? ""}`
      : selection.overlayId
        ? "Text overlay"
        : null;

  if (!open) {
    return (
      <button
        onClick={() => useUI.getState().set({ dockOpen: true })}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-ink-750 py-2 pl-2 pr-4 text-sm font-medium shadow-2xl shadow-black/50 ring-1 ring-white/10 transition-transform hover:scale-[1.03]"
      >
        <Orb size={28} active={busy} />
        Ask the Director
      </button>
    );
  }

  const suggestions = suggestionsFor(screen, (project?.scenes.length ?? 0) > 0, project?.scenes.some((s) => s.keyframe) ?? false);

  return (
    <aside className="relative z-20 flex w-[372px] shrink-0 flex-col border-l border-white/[0.05] bg-ink-900" aria-label="Director assistant">
      <header className="flex items-center gap-3 border-b border-white/[0.05] px-4 py-3">
        <Orb size={32} active={busy} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            Director
            <Link
              href="/settings"
              className={cn("max-w-[150px] truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium", ownDirector || mode === "live" ? "bg-mint/15 text-mint" : "bg-amber/15 text-amber")}
              title={
                ownDirector
                  ? `${ownDirector.model} on your ${ownDirector.providerName} account. Change in Settings → Models.`
                  : mode === "live"
                    ? "Claude via Kinora. Use your own model account in Settings → Models."
                    : "Demo mode: the demo Director uses rules, not a model. Connect your own model in Settings → Models."
              }
            >
              {ownDirector ? ownDirector.model : mode === "live" ? "Claude Opus 5.5" : mode === "demo" ? "Demo" : "…"}
            </Link>
          </div>
          <div className="truncate text-[11.5px] text-fog-500">Your creative partner on every screen</div>
        </div>
        <IconButton label="New conversation" onClick={() => useAgent.getState().reset(key)} disabled={busy}>
          <RotateCcw className="h-4 w-4" />
        </IconButton>
        <IconButton label="Hide Director" onClick={() => useUI.getState().set({ dockOpen: false })}>
          <X className="h-4 w-4" />
        </IconButton>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 scroll-thin">
        {items.length === 0 && <Welcome screen={screen} title={project?.title} />}
        {items.map((it) => (
          <Item key={it.id} item={it} threadKey={key} />
        ))}
        {directorApprovals.map((a) => (
          <ApprovalCard key={a.id} req={a} compact />
        ))}
      </div>

      <div className="border-t border-white/[0.05] p-3">
        {!busy && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 scroll-thin">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[12px] text-fog-300 transition-colors hover:border-white/20 hover:text-fog-50">
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl border border-white/[0.08] bg-ink-850 transition-colors focus-within:border-violet/50">
          <div className="flex items-center gap-1.5 px-3 pt-2 text-[11px] text-fog-500">
            <Eye className="h-3 w-3" />
            <span className="truncate">
              Seeing: {label}
              {project ? ` · ${project.title}` : ""}
              {selectedLabel ? ` · ${selectedLabel}` : ""}
            </span>
          </div>
          <textarea
            id="director-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            rows={2}
            placeholder={project?.scenes.length ? "Ask for any change, e.g. “make scene 2 scarier”" : "Describe what you want to make…"}
            className="block max-h-40 min-h-[52px] w-full resize-none bg-transparent px-3 py-2 text-sm text-fog-50 outline-none placeholder:text-fog-600"
          />
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="pl-1 text-[10.5px] text-fog-600">Enter to send · ⌘K to focus</span>
            {busy ? (
              <button onClick={stopDirector} className="grid h-8 w-8 place-items-center rounded-full bg-ink-600 text-fog-100 hover:bg-ink-500" aria-label="Stop">
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button onClick={() => send(text)} disabled={!text.trim()} className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white transition-opacity disabled:opacity-30" aria-label="Send">
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}

function Welcome({ screen, title }: { screen: string; title?: string }) {
  const lines: Record<string, string> = {
    home: "Tell me what you want to make. A sentence is enough. I'll plan the scenes, lock your characters and look, and only spend credits when you say so.",
    explore: "Looking for a starting point? Tell me the vibe and I'll pick a workflow, or adapt any template to your idea.",
  };
  return (
    <div className="animate-rise rounded-2xl border border-white/[0.06] bg-gradient-to-b from-white/[0.04] to-transparent p-4">
      <div className="flex items-center gap-2 text-[13px] font-semibold">
        <MessageSquareText className="h-4 w-4 text-ember" />
        {title ? `Let's work on “${title}”` : "Hi, I'm your Director"}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-fog-400">
        {lines[screen] ?? "I can see this screen. Ask me to rewrite a scene, change the look, add captions or music, build workflow steps, preview keyframes, or export."}
      </p>
    </div>
  );
}

function Item({ item, threadKey: key }: { item: ChatItem; threadKey: string }) {
  if (item.kind === "user")
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-ink-700 px-3.5 py-2 text-[13.5px] leading-relaxed text-fog-50">{item.text}</div>
      </div>
    );
  if (item.kind === "assistant")
    return (
      <div className="flex gap-2.5">
        <div className="mt-1 shrink-0">
          <Orb size={20} active={item.streaming} />
        </div>
        <div className="min-w-0 whitespace-pre-wrap text-[13.5px] leading-relaxed text-fog-200">
          {renderInline(item.text)}
          {item.streaming && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-fog-400 align-middle" />}
        </div>
      </div>
    );
  if (item.kind === "working")
    return (
      <div className="ml-7 flex items-center gap-2 text-[12.5px] text-fog-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-violet" />
        {item.label}
      </div>
    );
  if (item.kind === "notice")
    return (
      <div className={cn("ml-7 flex items-start gap-2 rounded-xl px-3 py-2 text-[12.5px]", item.tone === "error" ? "bg-danger/10 text-danger" : "bg-violet/10 text-violet")}>
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {item.text}
      </div>
    );
  return (
    <div className="ml-7 animate-rise">
      <div className={cn("inline-flex max-w-full items-center gap-2 rounded-lg border py-1 pl-2 pr-1 text-[12px]", item.ok ? "border-white/[0.07] bg-white/[0.03] text-fog-200" : "border-danger/30 bg-danger/10 text-danger", item.undone && "opacity-50 line-through")}>
        {item.ok ? <Check className="h-3.5 w-3.5 shrink-0 text-mint" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
        <span className="truncate">{item.label}</span>
        {item.undo && !item.undone && (
          <button onClick={() => undoAction(key, item.id)} className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-fog-400 hover:bg-white/[0.06] hover:text-fog-50" title={(item.undo.changes ?? 1) > 1 ? `Undo all ${item.undo.changes} changes from this step` : "Undo this change"}>
            <Undo2 className="h-3 w-3" /> {(item.undo.changes ?? 1) > 1 ? `Undo ${item.undo.changes}` : "Undo"}
          </button>
        )}
        {!item.undo && item.ok && <ChevronRight className="h-3 w-3 text-fog-600" />}
      </div>
      {item.detail && <div className="mt-1 text-[11.5px] text-fog-500">{item.detail}</div>}
    </div>
  );
}

function renderInline(text: string) {
  // Minimal markdown: **bold** only, so the Director's emphasis renders without a markdown dependency.
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i} className="font-semibold text-fog-50">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>));
}

export function Orb({ size = 28, active }: { size?: number; active?: boolean }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full" style={{ width: size, height: size }}>
      <span className={cn("absolute inset-[-30%] rounded-full", active ? "animate-orb" : "")} style={{ background: "conic-gradient(from 0deg, #8b7cff, #ec6bc9, #ff9e5e, #8b7cff)" }} />
      <span className="absolute inset-[18%] rounded-full bg-ink-900/40 backdrop-blur-[1px]" />
      <span className="absolute inset-[34%] rounded-full bg-white/90" />
    </span>
  );
}
