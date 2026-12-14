import { NextResponse } from "next/server";
import { cronSecret } from "@/lib/config";
import { runScheduledSync } from "@/lib/football-api/sync";

/**
 * Vercel Cron entry point.
 *
 * Vercel calls this with `Authorization: Bearer $CRON_SECRET`. If the secret is
 * not configured the route refuses to run rather than exposing an open trigger.
 *
 * Note: on the Hobby plan Vercel only schedules daily runs, so live scores are
 * also refreshed from request handlers via `after()` — see `ensureFreshData`.
 */
export async function GET(req: Request) {
  const authorized = cronSecret !== "" && req.headers.get("authorization") === `Bearer ${cronSecret}`;

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runScheduledSync("cron");
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[cron/sync] failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "Sync failed" }, { status: 500 });
  }
}
