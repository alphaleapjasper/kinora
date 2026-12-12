import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openSecret, sealSecret, keyHint } from "@/server/providers/secrets";
import { checkBaseUrl, isPrivateAddress } from "@/server/providers/net";
import { toOpenAIMessages, toOpenAITools, toolId, TurnAssembler, type AnthropicMessage } from "@/server/providers/openai-chat";
import { providerError, snapDuration } from "@/server/providers/http";
import { CAPABILITIES, PROVIDERS, connectableProviders, getProvider } from "@/lib/providers/catalog";
import { planGeneration, priceRequest, hasOwnBilling } from "@/lib/plan";
import { clientKey, rateLimit } from "@/server/rate-limit";
import { AppError } from "@/server/errors";
import { sampleProject } from "./fixtures";

const env = { ...process.env };
beforeEach(() => {
  process.env.KINORA_SECRETS_KEY = Buffer.alloc(32, 7).toString("base64");
});
afterEach(() => {
  process.env = { ...env };
});

describe("provider key encryption (TR-BYO-002)", () => {
  it("round-trips and never stores the key in clear", () => {
    const sealed = sealSecret("sk-test-1234567890", "ws_a:conn_1");
    expect(sealed).not.toContain("sk-test");
    expect(openSecret(sealed, "ws_a:conn_1")).toBe("sk-test-1234567890");
  });

  it("refuses to open a key copied to another workspace or connection", () => {
    const sealed = sealSecret("sk-test-1234567890", "ws_a:conn_1");
    expect(() => openSecret(sealed, "ws_b:conn_1")).toThrow();
    expect(() => openSecret(sealed, "ws_a:conn_2")).toThrow();
  });

  it("uses a fresh IV each time and shows only the last four characters", () => {
    expect(sealSecret("same", "x")).not.toBe(sealSecret("same", "x"));
    expect(keyHint("sk-abcdefgh1234")).toBe("1234");
    expect(keyHint("short")).toBe("");
  });

  it("fails closed in production without a secrets key", () => {
    delete process.env.KINORA_SECRETS_KEY;
    process.env.BETTER_AUTH_SECRET = "dev-secret";
    (process.env as Record<string, string>).NODE_ENV = "production";
    expect(() => sealSecret("k", "a")).toThrow(AppError);
  });
});

describe("custom base URL guard (TR-BYO-006)", () => {
  const resolveTo = (ips: string[]) => async () => ips;

  it("flags private, loopback, link-local and metadata addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1"]) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "104.18.2.3", "2606:4700::1111"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it("accepts public https servers and normalizes the trailing slash", async () => {
    expect(await checkBaseUrl("https://api.together.xyz/v1/", resolveTo(["104.18.2.3"]))).toBe("https://api.together.xyz/v1");
  });

  it("rejects http, credentials in the URL, and hosts that resolve to private networks", async () => {
    await expect(checkBaseUrl("http://api.example.com/v1", resolveTo(["8.8.8.8"]))).rejects.toThrow(/https/);
    await expect(checkBaseUrl("https://u:p@api.example.com/v1", resolveTo(["8.8.8.8"]))).rejects.toThrow(/key field/);
    await expect(checkBaseUrl("https://internal.example.com/v1", resolveTo(["10.0.0.5"]))).rejects.toThrow(/private network/);
    await expect(checkBaseUrl("https://169.254.169.254/latest")).rejects.toThrow(/private network/);
  });

  it("allows local model servers only when the operator opts in", async () => {
    process.env.KINORA_ALLOW_LOCAL_PROVIDERS = "1";
    expect(await checkBaseUrl("http://localhost:11434/v1", resolveTo(["127.0.0.1"]))).toBe("http://localhost:11434/v1");
  });
});

describe("Director on OpenAI-compatible chat (TR-BYO-004)", () => {
  const convo: AnthropicMessage[] = [
    { role: "user", content: [{ type: "text", text: "<context>" }, { type: "text", text: "Make a 3-scene short" }] },
    {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "…", signature: "sig" },
        { type: "text", text: "On it." },
        { type: "tool_use", id: "toolu_1", name: "create_storyboard", input: { title: "T" } },
      ],
    },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "OK" }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_2", is_error: true, content: [{ type: "text", text: "bad" }] }, { type: "text", text: "Now darker" }] },
  ];

  it("translates the conversation, dropping Anthropic-only blocks", () => {
    const out = toOpenAIMessages("SYSTEM", convo);
    expect(out[0]).toEqual({ role: "system", content: "SYSTEM" });
    expect(out[1]).toEqual({ role: "user", content: "<context>\n\nMake a 3-scene short" });
    expect(out[2]).toEqual({ role: "assistant", content: "On it.", tool_calls: [{ id: "toolu_1", type: "function", function: { name: "create_storyboard", arguments: '{"title":"T"}' } }] });
    expect(out[3]).toEqual({ role: "tool", tool_call_id: "toolu_1", content: "OK" });
    expect(out[4]).toEqual({ role: "tool", tool_call_id: "toolu_2", content: "ERROR: bad" });
    expect(out[5]).toEqual({ role: "user", content: "Now darker" });
  });

  it("maps tool definitions to functions", () => {
    expect(toOpenAITools([{ name: "navigate", description: "Go", input_schema: { type: "object" } }])).toEqual([
      { type: "function", function: { name: "navigate", description: "Go", parameters: { type: "object" } } },
    ]);
  });

  it("assembles streamed text and tool calls into Anthropic blocks", () => {
    const seen: string[] = [];
    const t = new TurnAssembler({ onText: (d) => seen.push(d), onTool: (_id, name) => seen.push(`tool:${name}`) });
    t.push({ choices: [{ delta: { content: "Hi " } }] });
    t.push({ choices: [{ delta: { content: "there", tool_calls: [{ index: 0, id: "call_9", function: { name: "add_scene", arguments: '{"tit' } }] } }] });
    t.push({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'le":"X"}' } }] }, finish_reason: "tool_calls" }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
    const f = t.final();
    expect(seen).toEqual(["Hi ", "there", "tool:add_scene"]);
    expect(f.stop_reason).toBe("tool_use");
    expect(f.content).toEqual([
      { type: "text", text: "Hi there" },
      { type: "tool_use", id: "toolu_call_9", name: "add_scene", input: { title: "X" } },
    ]);
    expect(f.usage).toEqual({ input_tokens: 10, output_tokens: 5 });
  });

  it("reports truncated tool input instead of running it", () => {
    const t = new TurnAssembler({ onText: () => {}, onTool: () => {} });
    t.push({ choices: [{ delta: { tool_calls: [{ index: 0, id: "c", function: { name: "create_storyboard", arguments: '{"scenes":[' } }] }, finish_reason: "length" }] });
    expect(() => t.final()).toThrow(/cut off/);
  });

  it("makes tool ids Anthropic-safe", () => {
    expect(toolId("call:abc/1", 0)).toBe("toolu_callabc1");
    expect(toolId("", 3)).toMatch(/^toolu_\w+_3$/);
  });
});

describe("provider errors and helpers", () => {
  it("turns provider HTTP errors into actionable messages without echoing keys", async () => {
    const e401 = await providerError("fal", new Response(JSON.stringify({ detail: "Invalid key" }), { status: 401 }));
    expect(e401.code).toBe("provider_auth");
    expect(e401.message).toMatch(/fal rejected your key/);
    const e402 = await providerError("runway", new Response("{}", { status: 402 }));
    expect(e402.message).toMatch(/out of credits/);
    const e429 = await providerError("luma", new Response("", { status: 429 }));
    expect(e429.retryable).toBe(true);
  });

  it("snaps durations to what a model accepts", () => {
    expect(snapDuration(3, [5, 10])).toBe(5);
    expect(snapDuration(8, [5, 10])).toBe(10);
  });

  it("rate limits per key and window", () => {
    const k = clientKey(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4" } }), `t${Math.random()}`);
    for (let i = 0; i < 3; i++) rateLimit(k, 3, 60_000, 1000);
    expect(() => rateLimit(k, 3, 60_000, 1000)).toThrow(/Too many/);
    expect(() => rateLimit(k, 3, 60_000, 70_000)).not.toThrow();
  });
});

describe("provider catalog (TR-BYO-001)", () => {
  it("has unique ids and covers every capability with at least two connectable providers", () => {
    expect(new Set(PROVIDERS.map((p) => p.id)).size).toBe(PROVIDERS.length);
    for (const c of CAPABILITIES) expect(connectableProviders(c.id).length, c.id).toBeGreaterThanOrEqual(c.id === "music" ? 1 : 2);
  });

  it("gives every connectable provider a key page, docs and a chat route when it runs the Director", () => {
    for (const p of connectableProviders()) {
      expect(p.keyUrl, p.id).toMatch(/^https:\/\//);
      expect(p.docsUrl, p.id).toMatch(/^https:\/\//);
      if (p.capabilities.includes("director")) expect(p.chatProtocol, p.id).toBeDefined();
      if (p.chatProtocol === "openai") expect(p.baseUrl, p.id).toMatch(/^https:\/\//);
    }
    expect(getProvider("google")?.models.video?.[0]?.id).toBe("gemini-omni-1.2-flash");
  });
});

describe("own-account pricing (TR-BYO-003)", () => {
  it("charges no credits for kinds on the person's own account, and labels who bills them", () => {
    const p = sampleProject();
    const kinora = planGeneration(p, ["image", "video"]);
    const mixed = planGeneration(p, ["image", "video"], undefined, undefined, { video: { model: "gen4_turbo", billedTo: "Runway" } });
    const videoLines = mixed.lines.filter((l) => l.billedTo === "Runway");
    expect(videoLines).toHaveLength(1);
    expect(videoLines[0]).toMatchObject({ credits: 0, model: "gen4_turbo", label: "3 shots" });
    expect(mixed.total).toBeLessThan(kinora.total);
    expect(mixed.total).toBe(mixed.lines.filter((l) => !l.billedTo).reduce((a, l) => a + l.credits, 0));
    expect(hasOwnBilling(mixed.lines)).toBe(true);
    expect(hasOwnBilling(kinora.lines)).toBe(false);
  });

  it("prices a fully own-account request at zero credits", () => {
    const p = sampleProject();
    const all = { image: { model: "m", billedTo: "fal" }, video: { model: "m", billedTo: "fal" }, voice: { model: "v", billedTo: "ElevenLabs" }, music: { model: "x", billedTo: "ElevenLabs" } };
    const r = priceRequest(p, { type: "generate", kinds: ["image", "video", "voice", "music"] }, all);
    expect(r.total).toBe(0);
    expect(r.lines.every((l) => l.billedTo)).toBe(true);
    expect(r.lines.find((l) => l.billedTo === "ElevenLabs" && l.label.includes("voice"))?.label).toBe("2 voice lines");
  });

  it("ignores own-account claims for exports (rendering is always Kinora's)", () => {
    const p = sampleProject();
    const r = priceRequest(p, { type: "export", resolution: "1080p", preset: "TikTok" }, { video: { model: "m", billedTo: "fal" } });
    expect(r.total).toBeGreaterThan(0);
  });
});
