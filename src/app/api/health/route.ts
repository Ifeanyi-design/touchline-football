import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { checkDatabaseHealth, db, getDatabaseMode } from "@/db";
import { competitions, matches, teams, users } from "@/db/schema";
import { isSportSrcEnabled } from "@/lib/football-api/sportsrc";
import { ageMs, readAllSyncStates, readUpstreamCalls } from "@/lib/football-api/sync-state";

export async function GET() {
  const dbHealth = await checkDatabaseHealth();
  const mode = getDatabaseMode();

  let matchCount = 0;
  let liveCount = 0;
  let competitionCount = 0;
  let teamCount = 0;
  let userCount = 0;

  if (dbHealth.ok) {
    const [mRes, lRes, cRes, tRes, uRes] = await Promise.all([
      db.select({ value: count() }).from(matches),
      db.select({ value: count() }).from(matches).where(eq(matches.status, "live")),
      db.select({ value: count() }).from(competitions),
      db.select({ value: count() }).from(teams),
      db.select({ value: count() }).from(users),
    ]);
    matchCount = Number(mRes[0]?.value ?? 0);
    liveCount = Number(lRes[0]?.value ?? 0);
    competitionCount = Number(cRes[0]?.value ?? 0);
    teamCount = Number(tRes[0]?.value ?? 0);
    userCount = Number(uRes[0]?.value ?? 0);
  }

  const [states, calls] = dbHealth.ok
    ? await Promise.all([readAllSyncStates(), readUpstreamCalls()])
    : [[], { date: "", count: 0 }];

  const scores = states.find((state) => state.job === "scores");
  const scoresAgeMs = scores ? ageMs(scores) : Number.POSITIVE_INFINITY;

  // A healthy deployment answers "how stale is the data?", not just "is the
  // database reachable".
  const dataFresh = Number.isFinite(scoresAgeMs) && scoresAgeMs < 15 * 60_000;
  const status = !dbHealth.ok ? "down" : dataFresh ? "ok" : "degraded";

  return NextResponse.json(
    {
      status,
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
        users: userCount,
        scoresSyncedAt: scores?.lastFinishedAt ?? null,
        scoresAgeSeconds: Number.isFinite(scoresAgeMs) ? Math.round(scoresAgeMs / 1000) : null,
        fresh: dataFresh,
      },
      sync: states.map((state) => ({
        job: state.job,
        status: state.lastStatus,
        lastFinishedAt: state.lastFinishedAt,
        durationMs: state.lastDurationMs,
        error: state.lastError,
      })),
      quota: {
        upstreamCallsToday: calls.count,
      },
      apis: {
        sportscore: { enabled: true, tier: "Free (~10,000 req/day)" },
        sportsrc: { enabled: isSportSrcEnabled() },
      },
      timestamp: new Date().toISOString(),
    },
    {
      status: dbHealth.ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
