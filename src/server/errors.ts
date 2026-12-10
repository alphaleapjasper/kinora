/** Errors with a stable code, a plain-language message and an HTTP status (TR-API-004). */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly retryable = false,
  ) {
    super(message);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return Response.json({ error: { code: err.code, message: err.message, retryable: err.retryable } }, { status: err.status });
  console.error(err);
  return Response.json({ error: { code: "internal", message: "Something went wrong on our side. Please try again.", retryable: true } }, { status: 500 });
}
