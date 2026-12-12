import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSession, type SessionContext } from "@/lib/auth";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(
    message: string,
    status = 400,
    code = "BAD_REQUEST",
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type ApiEnvelope<T> = {
  data: T;
};

export type ApiErrorEnvelope = {
  error: {
    message: string;
    code: string;
    details?: unknown;
  };
};

export function ok<T>(data: T, status = 200) {
  return NextResponse.json<ApiEnvelope<T>>({ data }, { status });
}

export function fail(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  details?: unknown,
) {
  return NextResponse.json<ApiErrorEnvelope>(
    { error: { message, code, details } },
    { status },
  );
}

/**
 * Wraps a route body, converting thrown errors into a consistent JSON
 * error envelope. Zod errors become 422 with field-level details.
 */
export async function apiHandler<T>(
  fn: () => Promise<T>,
  options?: { status?: number },
): Promise<Response> {
  try {
    const data = await fn();
    return ok(data, options?.status ?? 200);
  } catch (error) {
    if (error instanceof ApiError) {
      return fail(error.message, error.status, error.code, error.details);
    }
    if (error instanceof ZodError) {
      return fail(
        "Please check the highlighted fields and try again.",
        422,
        "VALIDATION_ERROR",
        error.flatten(),
      );
    }
    console.error("[api] unhandled error:", error);
    return fail(
      "Something went wrong on our side. Please try again.",
      500,
      "INTERNAL_ERROR",
    );
  }
}

/** Authenticated route guard — throws a 401 ApiError instead of redirecting. */
export async function requireApiSession(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) {
    throw new ApiError("Your session has expired. Please sign in again.", 401, "UNAUTHORIZED");
  }
  return session;
}

/** Parses a JSON body and raises a clean 400 for malformed payloads. */
export async function readJson<T = unknown>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400, "INVALID_JSON");
  }
}

// ─────────────────────────────────────────────────────────────
// Tiny in-memory rate limiter (per process). Good enough to protect
// expensive AI generation from accidental double submits.
// ─────────────────────────────────────────────────────────────

const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(
  key: string,
  limit = 12,
  windowMs = 60_000,
): void {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (existing.count >= limit) {
    const seconds = Math.ceil((existing.resetAt - now) / 1000);
    throw new ApiError(
      `You're generating a lot! Please try again in ${seconds}s.`,
      429,
      "RATE_LIMITED",
    );
  }
  existing.count += 1;
}

/** Serialises Prisma Dates/Decimals into JSON-safe values for client props. */
export function jsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
