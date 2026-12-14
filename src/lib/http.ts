import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "payload_too_large"
  | "server_error";

const statusFor: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  payload_too_large: 413,
  server_error: 500,
};

export function apiError(
  code: ApiErrorCode,
  message: string,
  extra?: { headers?: Record<string, string> }
): NextResponse {
  return NextResponse.json(
    { error: message, code },
    { status: statusFor[code], headers: extra?.headers }
  );
}

const MAX_JSON_BYTES = 32 * 1024;

/**
 * Parses a JSON body with a hard size cap. Without the cap a caller can stream
 * an arbitrarily large body into the function and burn memory before zod ever
 * sees it.
 */
export async function readJson(
  req: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_JSON_BYTES) {
    return {
      ok: false,
      response: apiError("payload_too_large", "Request body is too large."),
    };
  }

  try {
    const text = await req.text();
    if (text.length > MAX_JSON_BYTES) {
      return {
        ok: false,
        response: apiError("payload_too_large", "Request body is too large."),
      };
    }
    if (text.trim() === "") return { ok: true, data: {} };
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, response: apiError("bad_request", "Request body must be valid JSON.") };
  }
}

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Cross-site request forgery guard for cookie-authenticated mutations.
 *
 * Browsers always attach `Origin` to cross-origin POST/PATCH/DELETE requests, so
 * a mismatch is conclusive evidence of a forged request. `Sec-Fetch-Site` adds a
 * second signal that cannot be spoofed from a page. Requests with neither header
 * come from non-browser clients, which cannot ride on a victim's cookies; those
 * are additionally required to send a JSON content type so a simple HTML form
 * (which cannot set one) is never enough.
 */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none") {
    return false;
  }

  const requestHost =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase() ||
    hostOf(req.url) ||
    "";

  const originHost = hostOf(req.headers.get("origin"));
  if (originHost) return originHost === requestHost;

  const refererHost = hostOf(req.headers.get("referer"));
  if (refererHost) return refererHost === requestHost;

  const contentType = req.headers.get("content-type") ?? "";
  return contentType.includes("application/json");
}

/** Wraps a handler so unexpected failures return JSON instead of an HTML error page. */
export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected server error";
      console.error("[api] unhandled error:", message);
      return apiError("server_error", "Something went wrong on our side. Please try again.");
    }
  };
}

/** Trims and collapses whitespace in user supplied text. */
export function cleanText(value: string, maxLength: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}
