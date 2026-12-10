import { createHash, randomBytes } from "node:crypto";

/** Server-side random IDs: `${prefix}_${12 url-safe chars}` (72 bits). */
export const newId = (prefix: string) => `${prefix}_${randomBytes(9).toString("base64url")}`;

/** A secret for one-time use (approval tokens); only its hash is stored. */
export const newSecret = () => randomBytes(32).toString("base64url");

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
