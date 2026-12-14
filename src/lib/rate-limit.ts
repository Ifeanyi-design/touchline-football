import { sql } from "drizzle-orm";
import { db } from "@/db";

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets. */
  retryAfter: number;
}

export interface RateLimitOptions {
  /** Stable identifier, e.g. `login:1.2.3.4`. */
  key: string;
  /** Requests allowed inside the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

let missingTableWarned = false;

/**
 * Fixed-window counter backed by Postgres.
 *
 * A database counter is used rather than an in-process Map because Vercel runs
 * many isolated function instances: an in-memory limiter would reset on every
 * cold start and never be shared, which makes it close to useless against a
 * distributed brute-force attempt.
 *
 * The increment is a single atomic upsert, so concurrent requests cannot both
 * read the same count.
 */
export async function rateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitOptions): Promise<RateLimitResult> {
  try {
    const rows = await db.execute<{ count: number; expires_at: string }>(sql`
      INSERT INTO rate_limits (key, count, expires_at)
      VALUES (${key}, 1, now() + (${windowSeconds} * interval '1 second'))
      ON CONFLICT (key) DO UPDATE SET
        count = CASE
          WHEN rate_limits.expires_at <= now() THEN 1
          ELSE rate_limits.count + 1
        END,
        expires_at = CASE
          WHEN rate_limits.expires_at <= now() THEN now() + (${windowSeconds} * interval '1 second')
          ELSE rate_limits.expires_at
        END
      RETURNING count, expires_at
    `);

    const row = rows.rows[0];
    const count = Number(row?.count ?? 1);
    const expiresAt = row?.expires_at ? new Date(row.expires_at) : new Date(Date.now() + windowSeconds * 1000);
    const retryAfter = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));

    // Opportunistic cleanup: 1 in 50 calls sweeps stale windows so the table
    // does not grow without bound.
    if (Math.random() < 0.02) {
      void db
        .execute(sql`DELETE FROM rate_limits WHERE expires_at < now() - interval '1 hour'`)
        .catch(() => undefined);
    }

    return {
      ok: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfter,
    };
  } catch (error) {
    // Fail open: if the limiter itself is unavailable we would rather serve
    // traffic than take the whole site down. The error is logged so it shows up
    // in platform logs rather than disappearing.
    if (!missingTableWarned) {
      missingTableWarned = true;
      console.error("[rate-limit] disabled, counters unavailable:", error instanceof Error ? error.message : error);
    }
    return { ok: true, limit, remaining: limit, retryAfter: windowSeconds };
  }
}

/** Best-effort client IP, trusting the platform-provided forwarding headers. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

/** Standard headers so clients can back off politely. */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(result.retryAfter),
    ...(result.ok ? {} : { "Retry-After": String(result.retryAfter) }),
  };
}

/**
 * Common policies. Grouped here so the numbers can be reviewed in one place
 * instead of being scattered through route handlers.
 */
export const limits = {
  login: { limit: 10, windowSeconds: 15 * 60 },
  register: { limit: 5, windowSeconds: 60 * 60 },
  passwordReset: { limit: 5, windowSeconds: 60 * 60 },
  passwordChange: { limit: 5, windowSeconds: 15 * 60 },
  chat: { limit: 12, windowSeconds: 60 },
  comment: { limit: 8, windowSeconds: 5 * 60 },
  poll: { limit: 20, windowSeconds: 60 },
  report: { limit: 5, windowSeconds: 30 * 60 },
  library: { limit: 60, windowSeconds: 60 },
  follows: { limit: 40, windowSeconds: 60 },
  settings: { limit: 30, windowSeconds: 60 },
  sync: { limit: 6, windowSeconds: 10 * 60 },
} as const;
