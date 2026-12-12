"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type Anthropic from "@anthropic-ai/sdk";
import { buildContext } from "./context";
import { validateToolInput } from "./tools";
import { executeTool } from "./executor";
import { available, historyDepth, undo, useProjects, useUI } from "../store";
import { uid } from "../project";
import { activeRoute } from "../providers/settings";

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ContentBlock = Anthropic.Beta.Messages.BetaContentBlock;
type ToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam;

export type ChatItem =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "assistant"; text: string; streaming?: boolean }
  | { id: string; kind: "action"; label: string; ok: boolean; detail?: string; stepId?: string; undo?: { depthAfter: number; steps: number; changes: number }; undone?: boolean }
  | { id: string; kind: "working"; label: string }
  | { id: string; kind: "notice"; text: string; tone: "info" | "error" };

interface Thread {
  messages: MessageParam[];
  items: ChatItem[];
}

interface AgentState {
  threads: Record<string, Thread>;
  busyKey: string | null;
  mode: "live" | "demo" | "unknown";
  model: string;
  /** Provider billing the Director's tokens when it runs on the person's own account. */
  billedTo?: string;
  abort: AbortController | null;
  setThread: (key: string, fn: (t: Thread) => Thread) => void;
  reset: (key: string) => void;
}

const empty = (): Thread => ({ messages: [], items: [] });

export const useAgent = create<AgentState>()(
  persist(
    (set) => ({
      threads: {},
      busyKey: null,
      mode: "unknown",
      model: "",
      abort: null,
      setThread: (key, fn) => set((s) => ({ threads: { ...s.threads, [key]: fn(s.threads[key] ?? empty()) } })),
      reset: (key) => set((s) => ({ threads: { ...s.threads, [key]: empty() } })),
    }),
    {
      name: "kinora-director",
      version: 1,
      partialize: (s) => ({
        threads: Object.fromEntries(
          Object.entries(s.threads).map(([k, t]) => [k, { messages: t.messages, items: t.items.filter((i) => i.kind !== "working").map((i) => (i.kind === "assistant" ? { ...i, streaming: false } : i)) }]),
        ),
      }),
    },
  ),
);

export const TOOL_WORKING_LABEL: Record<string, string> = {
  create_storyboard: "Writing your storyboard…",
  update_scene: "Rewriting scene…",
  add_scene: "Adding a scene…",
  remix_project: "Writing the remix…",
  generate_assets: "Preparing generation…",
  export_video: "Preparing export…",
  run_workflow: "Running workflow…",
  navigate: "Opening…",
};

const MAX_ITERATIONS = 8;
const MAX_TOOL_CALLS = 12;

export function threadKey(projectId: string | null) {
  return projectId ?? "global";
}

interface StreamEvent {
  t: "mode" | "text" | "tool" | "final" | "error" | "notice" | "reset";
  mode?: "live" | "demo";
  model?: string;
  billedTo?: string;
  d?: string;
  name?: string;
  id?: string;
  content?: ContentBlock[];
  stop_reason?: string;
  message?: string;
  text?: string;
}

async function streamTurn(messages: MessageParam[], signal: AbortSignal, onEvent: (e: StreamEvent) => void): Promise<StreamEvent | null> {
  // The person's own model account for the Director, when they chose one in Settings → Models.
  const own = activeRoute("director");
  const director = own ? { credential: own.credential, model: own.model } : undefined;
  const res = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, director }), signal });
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(j.error ?? `Director unavailable (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let final: StreamEvent | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const ev = JSON.parse(line) as StreamEvent;
      if (ev.t === "final") final = ev;
      if (ev.t === "error") throw new Error(ev.message ?? "Director error");
      onEvent(ev);
    }
  }
  return final;
}

export function stopDirector() {
  useAgent.getState().abort?.abort();
}

/** Send a user message to the Director and drive the tool loop until the turn ends. */
export async function sendToDirector(text: string, opts: { screen: string; projectId: string | null }) {
  const agent = useAgent.getState();
  if (agent.busyKey) return;
  let projectId = opts.projectId;
  const key = threadKey(projectId);
  const ui = useUI.getState();
  const project = projectId ? useProjects.getState().projects[projectId] ?? null : null;
  const context = buildContext({ screen: opts.screen, selection: ui.selection, project, credits: available(), exploreGenre: ui.exploreGenre });
  const controller = new AbortController();
  useAgent.setState({ busyKey: key, abort: controller });

  const set = (fn: (t: Thread) => Thread) => useAgent.getState().setThread(key, fn);
  set((t) => ({
    messages: [...t.messages, { role: "user", content: [{ type: "text", text: context }, { type: "text", text }] }],
    items: [...t.items, { id: uid("it"), kind: "user", text }],
  }));

  let toolCalls = 0;
  try {
    for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
      const assistantId = uid("it");
      let streamed = "";
      const final = await streamTurn(useAgent.getState().threads[key].messages, controller.signal, (ev) => {
        if (ev.t === "mode") useAgent.setState({ mode: ev.mode ?? "unknown", model: ev.model ?? "", billedTo: ev.billedTo });
        if (ev.t === "notice") set((t) => ({ ...t, items: [...t.items, { id: uid("it"), kind: "notice", text: ev.text ?? "", tone: "info" }] }));
        if (ev.t === "reset") {
          streamed = "";
          set((t) => ({ ...t, items: t.items.filter((i) => i.id !== assistantId && i.kind !== "working") }));
        }
        if (ev.t === "text" && ev.d) {
          streamed += ev.d;
          set((t) => {
            const exists = t.items.some((i) => i.id === assistantId);
            return {
              ...t,
              items: exists
                ? t.items.map((i) => (i.id === assistantId ? { ...i, text: streamed, streaming: true } : i))
                : [...t.items.filter((i) => i.kind !== "working"), { id: assistantId, kind: "assistant", text: streamed, streaming: true }],
            };
          });
        }
        if (ev.t === "tool" && ev.name) {
          const label = TOOL_WORKING_LABEL[ev.name] ?? "Working…";
          set((t) => ({ ...t, items: [...t.items.filter((i) => i.kind !== "working"), { id: uid("it"), kind: "working", label }] }));
        }
      });
      if (!final?.content) throw new Error("The Director's reply was cut off. Please try again.");
      const content = final.content as Anthropic.Beta.Messages.BetaContentBlockParam[];
      // Keep the assistant turn verbatim (thinking, fallback and tool_use blocks included).
      set((t) => ({
        // An empty final turn (nothing left to say after tools ran) is not stored: the API rejects empty assistant content.
        messages: content.length ? [...t.messages, { role: "assistant", content }] : t.messages,
        items: t.items.map((i) => (i.id === assistantId && i.kind === "assistant" ? { ...i, streaming: false } : i)).filter((i) => i.kind !== "working"),
      }));

      if (final.stop_reason === "refusal") {
        set((t) => ({ ...t, items: [...t.items, { id: uid("it"), kind: "notice", tone: "error", text: "The Director can't help with that request. Try rephrasing, or ask for something different." }] }));
        break;
      }
      const uses = final.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === "tool_use");
      if (!uses.length) break;

      const results: ToolResult[] = [];
      // One Director step = all tool calls in this assistant turn. They undo together (FR-AGT-014).
      const stepId = uid("step");
      const stepDepthStart = historyDepth();
      let stepUndoable = true;
      let stepChanges = 0;
      for (const use of uses) {
        toolCalls++;
        if (toolCalls > MAX_TOOL_CALLS) {
          results.push({ type: "tool_result", tool_use_id: use.id, is_error: true, content: "Tool budget for this message reached. Summarize and ask the user how to continue." });
          continue;
        }
        const v = validateToolInput(use.name, use.input);
        if (!v.ok) {
          results.push({ type: "tool_result", tool_use_id: use.id, is_error: true, content: JSON.stringify({ INVALID_INPUT: v.error }) });
          continue;
        }
        if (v.name === "undo_last") {
          const r = undoLastStep(key);
          results.push({ type: "tool_result", tool_use_id: use.id, content: r.content, ...(r.ok ? {} : { is_error: true }) });
          set((t) => ({ ...t, items: [...t.items.filter((i) => i.kind !== "working"), { id: uid("it"), kind: "action", label: r.label, ok: r.ok }] }));
          stepUndoable = false;
          continue;
        }
        set((t) => ({ ...t, items: [...t.items, { id: uid("it"), kind: "working", label: TOOL_WORKING_LABEL[use.name] ?? "Working…" }] }));
        const depthBefore = historyDepth();
        const r = await executeTool(v.name, v.data, projectId);
        const depthAfter = historyDepth();
        if (depthAfter > depthBefore) {
          stepChanges++;
          if (!r.undoable) stepUndoable = false;
        }
        if (r.projectId !== projectId) projectId = r.projectId;
        results.push({ type: "tool_result", tool_use_id: use.id, content: r.content, ...(r.ok ? {} : { is_error: true }) });
        set((t) => ({
          ...t,
          items: [...t.items.filter((i) => i.kind !== "working"), { id: uid("it"), kind: "action", label: r.label, ok: r.ok, detail: r.ok ? undefined : r.content, stepId }],
        }));
      }
      // Offer one undo for the whole step, on its last action chip.
      const stepDepthEnd = historyDepth();
      if (stepUndoable && stepDepthEnd > stepDepthStart) {
        const undoInfo = { depthAfter: stepDepthEnd, steps: stepDepthEnd - stepDepthStart, changes: stepChanges };
        set((t) => {
          const lastIdx = t.items.map((i) => i.kind === "action" && i.stepId === stepId).lastIndexOf(true);
          return { ...t, items: t.items.map((i, idx) => (idx === lastIdx && i.kind === "action" ? { ...i, undo: undoInfo } : i)) };
        });
      }
      // All tool results go back together in one user message.
      set((t) => ({ ...t, messages: [...t.messages, { role: "user", content: results }] }));
    }
  } catch (err) {
    if (!controller.signal.aborted) {
      set((t) => ({ ...t, items: [...t.items.filter((i) => i.kind !== "working"), { id: uid("it"), kind: "notice", tone: "error", text: err instanceof Error ? err.message : String(err) }] }));
    }
    // Keep the transcript valid: an unanswered tool_use would make the next request fail.
    set((t) => {
      const last = t.messages[t.messages.length - 1];
      if (last?.role === "assistant" && Array.isArray(last.content)) {
        const pending = (last.content as { type: string; id?: string }[]).filter((b) => b.type === "tool_use");
        if (pending.length)
          return { ...t, messages: [...t.messages, { role: "user", content: pending.map((b) => ({ type: "tool_result" as const, tool_use_id: b.id!, is_error: true, content: "Interrupted" })) }] };
      }
      return t;
    });
  } finally {
    set((t) => ({ ...t, items: t.items.filter((i) => i.kind !== "working").map((i) => (i.kind === "assistant" ? { ...i, streaming: false } : i)) }));
    useAgent.setState({ busyKey: null, abort: null });
    // If the Director moved the work into a new project (create from Home, remix), continue the conversation there.
    if (projectId && projectId !== opts.projectId) {
      const src = useAgent.getState().threads[key];
      const dst = threadKey(projectId);
      if (!useAgent.getState().threads[dst]?.items.length) useAgent.getState().setThread(dst, () => ({ messages: src.messages, items: src.items }));
    }
  }
}

type UndoOutcome = { ok: boolean; content: string; label: string };

function undoItem(key: string, itemId: string): UndoOutcome {
  const t = useAgent.getState().threads[key];
  const item = t?.items.find((i) => i.id === itemId);
  if (!item || item.kind !== "action" || !item.undo || item.undone) return { ok: false, content: "Nothing to undo.", label: "Nothing to undo" };
  if (historyDepth() !== item.undo.depthAfter)
    return { ok: false, content: "Newer changes were made after that step; the user must undo those first with ⌘Z.", label: "Undo the newer changes first" };
  undo(item.undo.steps);
  const stepId = item.stepId;
  useAgent.getState().setThread(key, (th) => ({
    ...th,
    items: th.items.map((i) => (i.kind === "action" && (i.id === itemId || (stepId && i.stepId === stepId)) ? { ...i, undone: true } : i)),
  }));
  const n = item.undo.changes ?? 1;
  return { ok: true, content: `OK. Reverted the last step (${n} change${n === 1 ? "" : "s"}). Generated media was kept.`, label: `Undid ${n} change${n === 1 ? "" : "s"}` };
}

/** Undo button on an action chip: reverts that whole Director step. */
export function undoAction(key: string, itemId: string) {
  const r = undoItem(key, itemId);
  if (!r.ok) useUI.getState().toast({ tone: "warning", title: r.label, body: "Use ⌘Z to step back through history." });
}

/** "Undo that": revert the Director's most recent undoable step in this conversation (FR-AGT-015). */
export function undoLastStep(key: string): UndoOutcome {
  const items = useAgent.getState().threads[key]?.items ?? [];
  const last = [...items].reverse().find((i) => i.kind === "action" && i.undo && !i.undone);
  if (!last) return { ok: false, content: "There is no earlier change of yours to undo in this conversation.", label: "Nothing to undo" };
  return undoItem(key, last.id);
}
