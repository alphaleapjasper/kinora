/**
 * Encryption at rest for provider API keys (AES-256-GCM).
 *
 * The key comes from KINORA_SECRETS_KEY (32 bytes, base64). Outside production a key
 * is derived from BETTER_AUTH_SECRET so local setups work without extra config.
 * Each ciphertext is bound to its connection and workspace through the AAD, so a
 * row copied to another workspace cannot be decrypted there.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { AppError } from "../errors";

const VERSION = "v1";

function masterKey(): Buffer {
  const raw = process.env.KINORA_SECRETS_KEY;
  if (raw) {
    const key = Buffer.from(raw, "base64");
    if (key.length !== 32) throw new Error("KINORA_SECRETS_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)");
    return key;
  }
  const fallback = process.env.BETTER_AUTH_SECRET;
  if (process.env.NODE_ENV !== "production" && fallback) {
    return Buffer.from(hkdfSync("sha256", fallback, "kinora", "provider-secrets", 32));
  }
  throw new AppError("secrets_unconfigured", "This server can't store provider keys yet (KINORA_SECRETS_KEY is not set).", 503);
}

export function canStoreSecrets(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

export function sealSecret(plaintext: string, aad: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function openSecret(sealed: string, aad: string): string {
  const [version, iv, tag, ct] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || ct === undefined) throw new Error("Unrecognized secret format");
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
}

/** What the UI may show of a key: its last four characters. */
export const keyHint = (key: string) => (key.length >= 8 ? key.slice(-4) : "");
