import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/admin";
import { cronSecret } from "@/lib/config";
import { syncFootballData, runScheduledSync, type SyncMode } from "@/lib/football-api/sync";
import { apiError, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const bodySchema = z.object({
  mode: z.enum(["full", "scores", "fixtures", "standings"]).default("full"),
});

/**
 * Manual / scheduled data refresh.
 *
 * This endpoint used to be completely open: one anonymous POST triggered roughly
 * forty upstream calls and several hundred database writes, so a single script
 * could exhaust the daily API quota or hammer the database. It now requires a
 * staff session or the cron bearer token.
 */
function isCronRequest(req: Request): boolean {
  if (!cronSecret) return false;
  const header = req.headers.get("authorization") ?? "";
  return header === `Bearer ${cronSecret}`;
}

export async function POST(req: Request) {
  const viaCron = isCronRequest(req);

  if (!viaCron) {
    if (!isSameOrigin(req)) {
      return apiError("forbidden", "This request did not come from Touchline.");
    }
    const staff = await requireStaff();
    if (!staff.ok) return staff.response;
  }

  const limited = await rateLimit({
    key: `sync:${viaCron ? "cron" : clientIp(req)}`,
    ...limits.sync,
  });
  if (!limited.ok) {
    return apiError("rate_limited", "A sync ran very recently. Try again in a few minutes.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const raw = await readJson(req);
  if (!raw.ok) return raw.response;
  const parsed = bodySchema.safeParse(raw.data);
  const mode: SyncMode = parsed.success ? parsed.data.mode : "full";

  try {
    const summary = await syncFootballData(mode);
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    console.error("[sync] failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "The data refresh failed. Check the server logs.");
  }
}

export async function GET(req: Request) {
  const viaCron = isCronRequest(req);
  if (!viaCron) {
    const staff = await requireStaff();
    if (!staff.ok) return staff.response;
  }

  try {
    const result = await runScheduledSync(viaCron ? "cron" : "manual");
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[sync] scheduled run failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "The scheduled refresh failed.");
  }
}
