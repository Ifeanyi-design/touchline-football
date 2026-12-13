import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { checkDatabaseHealth, db, getDatabaseMode } from "@/db";
import { competitions, matches, teams } from "@/db/schema";
import { isSportSrcEnabled } from "@/lib/football-api/sportsrc";

export async function GET() {
  const dbHealth = await checkDatabaseHealth();
  const mode = getDatabaseMode();

  let matchCount = 0;
  let liveCount = 0;
  let competitionCount = 0;
  let teamCount = 0;

  if (dbHealth.ok) {
    const [mRes, lRes, cRes, tRes] = await Promise.all([
      db.select({ value: count() }).from(matches),
      db.select({ value: count() }).from(matches).where(eq(matches.status, "live")),
      db.select({ value: count() }).from(competitions),
      db.select({ value: count() }).from(teams),
    ]);
    matchCount = mRes[0]?.value ?? 0;
    liveCount = lRes[0]?.value ?? 0;
    competitionCount = cRes[0]?.value ?? 0;
    teamCount = tRes[0]?.value ?? 0;
  }

  return NextResponse.json(
    {
      status: dbHealth.ok ? "ok" : "degraded",
      database: {
        ok: dbHealth.ok,
        driver: mode.driver,
        label: mode.label,
        host: mode.host,
        latencyMs: dbHealth.latencyMs,
        error: dbHealth.error ?? null,
      },
      data: {
        matches: matchCount,
        liveMatches: liveCount,
        competitions: competitionCount,
        teams: teamCount,
      },
      apis: {
        sportscore: {
          enabled: true,
          tier: "Free (~10,000 req/day)",
        },
        sportsrc: {
          enabled: isSportSrcEnabled(),
        },
      },
      timestamp: new Date().toISOString(),
    },
    { status: dbHealth.ok ? 200 : 503 }
  );
}
