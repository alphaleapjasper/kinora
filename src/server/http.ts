import type { z } from "zod";
import { AppError, errorResponse } from "./errors";

/** Wrap a route handler so thrown AppErrors become JSON error responses (TR-API-004). */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Parse and validate a JSON body with a Zod schema (TR-API-001). */
export async function body<T extends z.ZodType>(req: Request, schema: T, maxBytes = 5 * 1024 * 1024): Promise<z.infer<T>> {
  const raw = await req.text();
  if (raw.length > maxBytes) throw new AppError("too_large", "Request is too large.", 413);
  let json: unknown;
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    throw new AppError("invalid_json", "Request body is not valid JSON.", 400);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new AppError("invalid_request", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 400);
  return parsed.data;
}
