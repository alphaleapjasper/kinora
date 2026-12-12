/** Shared plumbing for provider adapters: typed jobs, error mapping and polling. */
import { getProvider, type ByokKind, type Capability } from "@/lib/providers/catalog";
import { AppError } from "../errors";
import type { InputImage } from "../media";

export type Aspect = "16:9" | "9:16" | "1:1";

export interface Credential {
  providerId: string;
  key: string;
  baseUrl?: string;
}

export interface MediaJob {
  kind: ByokKind;
  model: string;
  prompt: string;
  aspect: Aspect;
  durationSec: number;
  image?: InputImage;
  signal: AbortSignal;
}

export interface MediaResult {
  /** Where the browser loads the output: our media store or a provider URL. */
  url: string;
  /** The model the provider says it served, when it says. */
  model: string;
}

export interface TestResult {
  ok: boolean;
  message: string;
  /** Remaining balance on the person's account, when the provider reports it. */
  balance?: string;
  /** Live model ids per capability, when the provider lists them. */
  models?: Partial<Record<Capability, string[]>>;
}

export interface MediaAdapter {
  generate(cred: Credential, job: MediaJob): Promise<MediaResult>;
}

const providerName = (id: string) => getProvider(id)?.name ?? id;

/** Map a provider HTTP failure to an error a person can act on. Never echoes the key. */
export async function providerError(providerId: string, res: Response): Promise<AppError> {
  const name = providerName(providerId);
  let detail = "";
  try {
    const text = await res.text();
    const j = JSON.parse(text) as Record<string, unknown>;
    const e = j.error ?? j.detail ?? j.message ?? j.msg;
    detail = typeof e === "string" ? e : typeof (e as { message?: unknown })?.message === "string" ? (e as { message: string }).message : "";
  } catch {
    /* body not JSON */
  }
  detail = detail.slice(0, 300);
  if (res.status === 401 || res.status === 403) return new AppError("provider_auth", `${name} rejected your key. Check it in Settings → Models.${detail ? ` (${detail})` : ""}`, 502);
  if (res.status === 402) return new AppError("provider_funds", `Your ${name} account is out of credits. Top it up on ${name}, then try again.`, 502);
  if (res.status === 429) return new AppError("provider_rate_limited", `${name} is rate limiting your account. Try again in a minute.`, 502, true);
  if (res.status === 404) return new AppError("provider_model", `${name} couldn't find that model, or your account can't use it.${detail ? ` (${detail})` : ""}`, 502);
  if (res.status >= 500) return new AppError("provider_down", `${name} had a problem (${res.status}). Try again shortly.`, 502, true);
  return new AppError("provider_rejected", `${name} rejected the request (${res.status})${detail ? `: ${detail}` : "."}`, 502);
}

export async function call<T>(providerId: string, url: string, init: RequestInit & { signal?: AbortSignal }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, redirect: "error" });
  } catch (e) {
    if (init.signal?.aborted) throw new AppError("cancelled", "Generation was cancelled.", 499);
    throw new AppError("provider_unreachable", `Couldn't reach ${providerName(providerId)}: ${e instanceof Error ? e.message : "network error"}`, 502, true);
  }
  if (!res.ok) throw await providerError(providerId, res);
  return (await res.json()) as T;
}

export function failed(providerId: string, reason?: string): AppError {
  return new AppError("provider_failed", `${providerName(providerId)} couldn't make this${reason ? `: ${String(reason).slice(0, 300)}` : "."}`, 502);
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new AppError("cancelled", "Generation was cancelled.", 499))), { once: true });
  });

/** Poll until `check` returns a value. Stops at the deadline (the route's time budget). */
export async function poll<T>(check: () => Promise<T | undefined>, opts: { intervalMs: number; signal: AbortSignal; timeoutMs?: number; providerId: string }): Promise<T> {
  const deadline = Date.now() + (opts.timeoutMs ?? 280_000);
  while (Date.now() < deadline) {
    await sleep(opts.intervalMs, opts.signal);
    const v = await check();
    if (v !== undefined) return v;
  }
  throw new AppError("provider_timeout", `${providerName(opts.providerId)} is still working after ${Math.round((opts.timeoutMs ?? 280_000) / 1000)}s. Try a shorter shot or a faster model.`, 504, true);
}

/** Durations most video APIs accept: snap to the nearest allowed value. */
export const snapDuration = (sec: number, allowed: number[]) => allowed.reduce((best, d) => (Math.abs(d - sec) < Math.abs(best - sec) ? d : best), allowed[0]);

export const bearer = (key: string) => ({ Authorization: `Bearer ${key}`, "Content-Type": "application/json" });
