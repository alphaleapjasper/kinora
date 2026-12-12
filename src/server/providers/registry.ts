/** Which adapter serves which provider, and the connection test for each. */
import { getProvider, type ByokKind } from "@/lib/providers/catalog";
import { AppError } from "../errors";
import { fal, openrouter, replicate, testFal, testOpenRouter, testReplicate } from "./adapters/aggregators";
import { byteplus, google, luma, runway, testBytePlus, testGoogle, testLuma, testRunway } from "./adapters/makers";
import { elevenlabs, openai, testElevenLabs, testOpenAI } from "./adapters/audio-and-openai";
import { checkBaseUrl } from "./net";
import { listOpenAIModels } from "./openai-chat";
import { call, type Credential, type MediaAdapter, type TestResult } from "./http";

const MEDIA: Record<string, MediaAdapter> = { fal, replicate, openrouter, google, runway, luma, byteplus, openai, elevenlabs };

export function mediaAdapter(providerId: string, kind: ByokKind): MediaAdapter {
  const def = getProvider(providerId);
  const adapter = MEDIA[providerId];
  if (!def || def.status !== "available" || !adapter || !def.capabilities.includes(kind)) {
    throw new AppError("unsupported", `${def?.name ?? providerId} can't make ${kind} in Kinora.`);
  }
  return adapter;
}

/** Base URL for OpenAI-compatible chat. The custom provider's address is checked against SSRF on every use. */
export async function chatBaseUrl(cred: Credential): Promise<string> {
  const def = getProvider(cred.providerId);
  if (!def || def.chatProtocol !== "openai") throw new AppError("unsupported", `${def?.name ?? cred.providerId} can't run the Director.`);
  if (def.baseUrlEditable) {
    if (!cred.baseUrl) throw new AppError("invalid_base_url", "Add the server address.");
    return checkBaseUrl(cred.baseUrl);
  }
  return def.baseUrl!;
}

async function testAnthropic(cred: Credential): Promise<TestResult> {
  const out = await call<{ data?: { id: string }[] }>("anthropic", "https://api.anthropic.com/v1/models?limit=100", {
    headers: { "x-api-key": cred.key, "anthropic-version": "2023-06-01" },
  });
  return { ok: true, message: "Key accepted. The Director bills your Anthropic organization.", models: { director: out.data?.map((m) => m.id) } };
}

const TESTS: Record<string, (c: Credential) => Promise<TestResult>> = {
  fal: testFal,
  replicate: testReplicate,
  openrouter: testOpenRouter,
  google: testGoogle,
  runway: testRunway,
  luma: testLuma,
  byteplus: testBytePlus,
  openai: testOpenAI,
  elevenlabs: testElevenLabs,
  anthropic: testAnthropic,
};

/** Check a key with the cheapest call the provider offers. Never spends generation credits. */
export async function testConnection(cred: Credential): Promise<TestResult> {
  const def = getProvider(cred.providerId);
  if (!def || def.status !== "available") return { ok: false, message: "That provider isn't supported yet." };
  try {
    const own = TESTS[cred.providerId];
    if (own) return await own(cred);
    const base = await chatBaseUrl(cred);
    const models = await listOpenAIModels(cred.providerId, base, cred.key);
    return { ok: true, message: `Connected. ${models.length} model${models.length === 1 ? "" : "s"} available.`, models: { director: models } };
  } catch (e) {
    return { ok: false, message: e instanceof AppError ? e.message : `Couldn't reach ${def.name}.` };
  }
}
