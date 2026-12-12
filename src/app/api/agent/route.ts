import { connection } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { DIRECTOR_SYSTEM } from "@/lib/agent/system";
import { toolDefinitions } from "@/lib/agent/tools";
import { demoTurn } from "@/lib/agent/demo";
import { getProvider } from "@/lib/providers/catalog";
import { AppError } from "@/server/errors";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { credentialRef, resolveCredential } from "@/server/providers/connections";
import { chatBaseUrl } from "@/server/providers/registry";
import { runOpenAIChat, type AnthropicMessage, type AnthropicTool } from "@/server/providers/openai-chat";
import type { Credential } from "@/server/providers/http";
import { z } from "zod";

export const maxDuration = 300;

const MODEL = process.env.KINORA_DIRECTOR_MODEL ?? "claude-opus-5-5";
const TOOLS = toolDefinitions(); // deterministic order → stable prompt-cache prefix
const MAX_BODY_BYTES = 3_000_000;

type Send = (event: Record<string, unknown>) => void;

function liveEnabled(): boolean {
  if (process.env.KINORA_DIRECTOR === "demo") return false;
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.KINORA_DIRECTOR === "live");
}

class TruncatedToolInput extends Error {}

interface LiveOpts {
  /** The person's own Anthropic key; absent means the platform key. */
  apiKey?: string;
  model: string;
}

async function runLive(messages: Anthropic.Beta.Messages.BetaMessageParam[], send: Send, signal: AbortSignal, opts: LiveOpts = { model: MODEL }) {
  const client = opts.apiKey ? new Anthropic({ apiKey: opts.apiKey, authToken: null }) : new Anthropic();
  const own = Boolean(opts.apiKey);
  // The platform model gets the tuned settings; a model the person picked gets only portable ones.
  const tuned = opts.model === MODEL;
  send({ t: "mode", mode: "live", model: opts.model, billedTo: own ? "Anthropic" : undefined });
  for (let attempt = 0; ; attempt++) {
    try {
      const stream = client.beta.messages.stream(
        {
          model: opts.model,
          max_tokens: 32000,
          ...(tuned
            ? {
                betas: ["server-side-fallback-2026-07-01"],
                fallbacks: "default" as const, // re-serve safety declines on a fallback model inside the same call
                output_config: { effort: "medium" as const },
              }
            : {}),
          cache_control: { type: "ephemeral" },
          system: [{ type: "text", text: DIRECTOR_SYSTEM }],
          tools: TOOLS,
          messages,
        },
        { signal },
      );
      for await (const ev of stream) {
        if (ev.type === "content_block_start" && ev.content_block.type === "tool_use") {
          send({ t: "tool", id: ev.content_block.id, name: ev.content_block.name });
        } else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
          send({ t: "text", d: ev.delta.text });
        }
      }
      const final = await stream.finalMessage();
      const hasToolUse = final.content.some((b) => b.type === "tool_use");
      if (final.stop_reason === "max_tokens" && hasToolUse) throw new TruncatedToolInput("Tool input was cut off at max_tokens");
      send({ t: "final", content: final.content, stop_reason: final.stop_reason, usage: final.usage, model: final.model });
      return;
    } catch (err) {
      // Typed API errors (auth, rate limit, overload...) are surfaced, not retried here; the SDK already retried.
      if (err instanceof Anthropic.APIError || err instanceof TruncatedToolInput || attempt >= 2 || signal.aborted) throw err;
      // Unparseable eager-streamed tool JSON or a dropped connection: re-issue the turn.
      send({ t: "reset" });
    }
  }
}

async function runDemo(messages: unknown[], send: Send, notice?: string) {
  send({ t: "mode", mode: "demo", model: "demo-director" });
  if (notice) send({ t: "notice", text: notice });
  const turn = demoTurn(messages as Parameters<typeof demoTurn>[0]);
  const words = turn.text.split(/(\s+)/);
  for (let i = 0; i < words.length; i += 4) {
    send({ t: "text", d: words.slice(i, i + 4).join("") });
    await new Promise((r) => setTimeout(r, 22));
  }
  const toolBlocks = turn.tools.map((tool, i) => ({ type: "tool_use", id: `toolu_demo_${Date.now().toString(36)}${i}`, name: tool.name, input: tool.input }));
  for (const b of toolBlocks) send({ t: "tool", id: b.id, name: b.name });
  send({
    t: "final",
    content: [...(turn.text ? [{ type: "text", text: turn.text }] : []), ...toolBlocks],
    stop_reason: toolBlocks.length ? "tool_use" : "end_turn",
  });
}

const directorSchema = z.object({ credential: credentialRef, model: z.string().min(1).max(200) });

/** The Director on the person's own account: Anthropic natively, everyone else over OpenAI-compatible chat. */
async function runOwn(messages: unknown[], send: Send, signal: AbortSignal, cred: Credential, model: string) {
  const def = getProvider(cred.providerId);
  if (def?.chatProtocol === "anthropic") return runLive(messages as Anthropic.Beta.Messages.BetaMessageParam[], send, signal, { apiKey: cred.key, model });
  const baseUrl = await chatBaseUrl(cred);
  send({ t: "mode", mode: "live", model, billedTo: def?.name });
  const final = await runOpenAIChat(
    { providerId: cred.providerId, baseUrl, key: cred.key, model, system: DIRECTOR_SYSTEM, tools: TOOLS as unknown as AnthropicTool[], messages: messages as AnthropicMessage[], signal },
    { onText: (d) => send({ t: "text", d }), onTool: (id, name) => send({ t: "tool", id, name }) },
  );
  send({ t: "final", content: final.content, stop_reason: final.stop_reason, usage: final.usage, model });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return Response.json({ error: "Conversation too large" }, { status: 413 });
  let body: { messages?: unknown; director?: unknown };
  try {
    body = JSON.parse(raw) as { messages?: unknown; director?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages?.length) return Response.json({ error: "messages required" }, { status: 400 });

  // Resolve the person's own credential before streaming, so a bad reference is a plain HTTP error.
  let own: { cred: Credential; model: string } | null = null;
  if (body.director !== undefined && body.director !== null) {
    const parsed = directorSchema.safeParse(body.director);
    if (!parsed.success) return Response.json({ error: "Invalid Director settings" }, { status: 400 });
    try {
      rateLimit(clientKey(req, "agent-own"), 120, 60_000);
      own = { cred: await resolveCredential(req, parsed.data.credential), model: parsed.data.model };
    } catch (e) {
      const status = e instanceof AppError ? e.status : 500;
      return Response.json({ error: e instanceof AppError ? e.message : "Couldn't load your Director connection." }, { status });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send: Send = (event) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        if (own) await runOwn(messages, send, req.signal, own.cred, own.model);
        else if (liveEnabled()) await runLive(messages as Anthropic.Beta.Messages.BetaMessageParam[], send, req.signal);
        else await runDemo(messages, send);
      } catch (err) {
        const name = own ? (getProvider(own.cred.providerId)?.name ?? "your provider") : "";
        if (own && (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError)) {
          // Never fall back to the platform model on the person's behalf: tell them their key failed.
          send({ t: "error", message: `${name} rejected your key. Check it in Settings → Models.` });
        } else if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
          await runDemo(messages, send, "Live Director credentials were rejected, so the demo Director answered instead.");
        } else if (err instanceof Anthropic.RateLimitError) {
          send({ t: "error", message: own ? `${name} is rate limiting your account. Try again in a moment.` : "The Director is busy (rate limited). Try again in a moment." });
        } else if (err instanceof Anthropic.APIError) {
          send({ t: "error", message: `Director error ${err.status ?? ""}: ${err.message}`.trim() });
        } else if (err instanceof AppError) {
          send({ t: "error", message: err.message });
        } else if (!req.signal.aborted) {
          send({ t: "error", message: err instanceof Error ? err.message : "Unknown error" });
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}

export async function GET() {
  await connection(); // read env at request time, never prerender
  return Response.json({ mode: liveEnabled() ? "live" : "demo", model: liveEnabled() ? MODEL : "demo-director" });
}
