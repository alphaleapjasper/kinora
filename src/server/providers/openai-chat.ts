/**
 * Runs the Director on any OpenAI-compatible chat API (OpenAI, Gemini, OpenRouter,
 * xAI, DeepSeek, Mistral, Groq, Ollama…).
 *
 * The browser keeps conversations in Anthropic's message format, so this module
 * translates requests to /chat/completions and turns the streamed reply back
 * into Anthropic-style content blocks. Thinking and other Anthropic-only blocks
 * are dropped on the way out; switching providers mid-conversation keeps working.
 */
import { AppError } from "../errors";
import { providerError } from "./http";

/* ───────────── Types (the subset of each format we use) ───────────── */

export interface AnthropicTool {
  name: string;
  description?: string;
  input_schema: Record<string, unknown>;
}

type Block = { type: string; [k: string]: unknown };
export interface AnthropicMessage {
  role: "user" | "assistant";
  content: string | Block[];
}

export type OpenAIMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ContentBlockOut {
  type: "text" | "tool_use";
  text?: string;
  id?: string;
  name?: string;
  input?: unknown;
}

/* ───────────── Request translation ───────────── */

export function toOpenAITools(tools: AnthropicTool[]) {
  return tools.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description ?? "", parameters: t.input_schema } }));
}

const textOf = (c: unknown): string =>
  typeof c === "string"
    ? c
    : Array.isArray(c)
      ? c.map((b: Block) => (b.type === "text" ? String(b.text ?? "") : "")).filter(Boolean).join("\n")
      : "";

export function toOpenAIMessages(system: string, messages: AnthropicMessage[]): OpenAIMessage[] {
  const out: OpenAIMessage[] = [{ role: "system", content: system }];
  for (const m of messages) {
    if (typeof m.content === "string") {
      out.push(m.role === "user" ? { role: "user", content: m.content } : { role: "assistant", content: m.content });
      continue;
    }
    if (m.role === "assistant") {
      const text = m.content.filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("");
      const calls = m.content
        .filter((b) => b.type === "tool_use")
        .map((b) => ({ id: String(b.id), type: "function" as const, function: { name: String(b.name), arguments: JSON.stringify(b.input ?? {}) } }));
      if (!text && !calls.length) continue;
      out.push({ role: "assistant", content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    // User turn: tool results become `tool` messages (they must directly follow the assistant call), text stays user text.
    for (const b of m.content) {
      if (b.type === "tool_result") {
        const body = textOf(b.content) || (typeof b.content === "string" ? b.content : "");
        out.push({ role: "tool", tool_call_id: String(b.tool_use_id), content: b.is_error ? `ERROR: ${body}` : body });
      }
    }
    const text = m.content.filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("\n\n");
    if (text) out.push({ role: "user", content: text });
  }
  return out;
}

/* ───────────── Streaming reply ───────────── */

/** Anthropic tool_use ids allow only [A-Za-z0-9_-]; some providers send other characters or none. */
export const toolId = (raw: string | undefined, index: number) => {
  const clean = (raw ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  return clean ? (clean.startsWith("toolu_") ? clean : `toolu_${clean}`) : `toolu_${Date.now().toString(36)}_${index}`;
};

interface Delta {
  content?: string | null;
  tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
}

export interface StreamHandlers {
  onText: (d: string) => void;
  onTool: (id: string, name: string) => void;
}

export interface FinalTurn {
  content: ContentBlockOut[];
  stop_reason: "end_turn" | "tool_use" | "max_tokens";
  usage?: { input_tokens?: number; output_tokens?: number };
}

/** Accumulates SSE chunks from /chat/completions into one Anthropic-style turn. */
export class TurnAssembler {
  private text = "";
  private calls = new Map<number, { id: string; name: string; args: string; announced: boolean }>();
  private finish: string | null = null;
  private usage: FinalTurn["usage"];

  constructor(private readonly h: StreamHandlers) {}

  push(chunk: { choices?: { delta?: Delta; finish_reason?: string | null }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } }) {
    if (chunk.usage) this.usage = { input_tokens: chunk.usage.prompt_tokens, output_tokens: chunk.usage.completion_tokens };
    const choice = chunk.choices?.[0];
    if (!choice) return;
    const d = choice.delta ?? {};
    if (d.content) {
      this.text += d.content;
      this.h.onText(d.content);
    }
    for (const tc of d.tool_calls ?? []) {
      const cur = this.calls.get(tc.index) ?? { id: "", name: "", args: "", announced: false };
      if (tc.id) cur.id = tc.id;
      if (tc.function?.name) cur.name += tc.function.name;
      if (tc.function?.arguments) cur.args += tc.function.arguments;
      this.calls.set(tc.index, cur);
      if (!cur.announced && cur.name) {
        cur.announced = true;
        cur.id = toolId(cur.id, tc.index);
        this.h.onTool(cur.id, cur.name);
      }
    }
    if (choice.finish_reason) this.finish = choice.finish_reason;
  }

  final(): FinalTurn {
    const content: ContentBlockOut[] = [];
    if (this.text) content.push({ type: "text", text: this.text });
    for (const [i, c] of [...this.calls.entries()].sort((a, b) => a[0] - b[0])) {
      let input: unknown = {};
      try {
        input = c.args.trim() ? JSON.parse(c.args) : {};
      } catch {
        if (this.finish === "length") throw new AppError("director_truncated", "The Director's reply was cut off. Try again, or ask for fewer scenes.", 502, true);
        throw new AppError("director_bad_tool", `The model sent malformed tool input for ${c.name}. Try again or pick a stronger model.`, 502, true);
      }
      content.push({ type: "tool_use", id: c.announced ? c.id : toolId(c.id, i), name: c.name, input });
    }
    const stop_reason = content.some((b) => b.type === "tool_use") ? "tool_use" : this.finish === "length" ? "max_tokens" : "end_turn";
    return { content, stop_reason, usage: this.usage };
  }
}

/** Parse a server-sent-events body into JSON chunks. */
export async function* sseChunks(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        yield JSON.parse(data);
      } catch {
        /* keep-alive or partial line from a non-conforming server */
      }
    }
  }
}

export interface ChatRun {
  providerId: string;
  baseUrl: string;
  key: string;
  model: string;
  system: string;
  tools: AnthropicTool[];
  messages: AnthropicMessage[];
  signal: AbortSignal;
}

export async function runOpenAIChat(run: ChatRun, h: StreamHandlers): Promise<FinalTurn> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (run.key) headers.Authorization = `Bearer ${run.key}`;
  if (run.providerId === "openrouter") Object.assign(headers, { "X-Title": "Kinora" });
  const res = await fetch(`${run.baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    redirect: "error",
    signal: run.signal,
    body: JSON.stringify({
      model: run.model,
      stream: true,
      stream_options: { include_usage: true },
      messages: toOpenAIMessages(run.system, run.messages),
      tools: toOpenAITools(run.tools),
      tool_choice: "auto",
    }),
  });
  if (!res.ok || !res.body) throw await providerError(run.providerId, res);
  const turn = new TurnAssembler(h);
  for await (const chunk of sseChunks(res.body)) turn.push(chunk as Parameters<TurnAssembler["push"]>[0]);
  return turn.final();
}

/** For the connection test: list models on an OpenAI-compatible server. */
export async function listOpenAIModels(providerId: string, baseUrl: string, key: string): Promise<string[]> {
  const res = await fetch(`${baseUrl}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {}, redirect: "error" });
  if (!res.ok) throw await providerError(providerId, res);
  const j = (await res.json()) as { data?: { id: string }[] };
  return (j.data ?? []).map((m) => m.id.replace(/^models\//, "")).sort();
}
