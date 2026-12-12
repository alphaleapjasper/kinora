/**
 * Fixed-window rate limiter, in memory (one process). Enough to stop the key-test
 * and generation routes being used as a free proxy; production moves this to
 * Redis so limits hold across instances (TECHNICAL_DESIGN.md §18).
 */
import { AppError } from "./errors";

const windows = new Map<string, { start: number; count: number }>();

export function clientKey(req: Request, scope: string): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): void {
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    if (windows.size > 50_000) for (const [k, v] of windows) if (now - v.start >= windowMs) windows.delete(k);
    return;
  }
  w.count += 1;
  if (w.count > limit) throw new AppError("rate_limited", "Too many requests. Wait a minute and try again.", 429, true);
}
