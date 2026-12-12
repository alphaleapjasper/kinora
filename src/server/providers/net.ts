/**
 * Guards for person-supplied base URLs (the "OpenAI-compatible server" provider).
 * Without them a request could make our server call internal services (SSRF).
 * Every other provider uses a fixed, hard-coded host.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "../errors";

/** Local model servers (Ollama, LM Studio) are allowed only when the operator opts in. */
export const localProvidersAllowed = () => process.env.KINORA_ALLOW_LOCAL_PROVIDERS === "1";

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return /^(fc|fd|fe8|fe9|fea|feb)/.test(v);
  }
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true;
  const [a, b] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/** Validate and normalize a base URL; throws an AppError a person can act on. */
export async function checkBaseUrl(raw: string, resolve: (host: string) => Promise<string[]> = defaultResolve): Promise<string> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new AppError("invalid_base_url", "The server address isn't a valid URL.");
  }
  if (url.username || url.password) throw new AppError("invalid_base_url", "Put the key in the key field, not in the URL.");
  const local = localProvidersAllowed();
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new AppError("invalid_base_url", "The server address must start with https://.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [host] : await resolve(host).catch(() => {
    throw new AppError("invalid_base_url", `Couldn't find the server ${host}.`);
  });
  if (!local && addresses.some(isPrivateAddress)) throw new AppError("invalid_base_url", "That address points to a private network, which this server doesn't allow.");
  return url.toString().replace(/\/+$/, "");
}

async function defaultResolve(host: string): Promise<string[]> {
  const res = await lookup(host, { all: true });
  return res.map((r) => r.address);
}
