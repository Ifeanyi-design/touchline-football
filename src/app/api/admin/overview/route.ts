import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, reports, users } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { ageMs, readAllSyncStates } from "@/lib/football-api/sync-state";

/**
 * Every number here is a real query result. The previous version padded the
 * viewer count with `Math.max(total, 28100)` and hardcoded "312k" for the week,
 * which made the console look healthy regardless of reality.
 */
export async function GET(req: Request) {
  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const range = new URL(req.url).searchParams.get("range") === "7d" ? "7d" : "today";
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [liveStreams, allReports, counts, syncStates] = await Promise.all([
    db.select().from(matches).where(eq(matches.status, "live")).orderBy(asc(matches.featuredRank)),
    db.select().from(reports).orderBy(desc(reports.createdAt)),
    db
      .select({
        members: sql<number>`count(*) filter (where ${users.role} = 'member')`,
        staff: sql<number>`count(*) filter (where ${users.role} = 'admin')`,
        premium: sql<number>`count(*) filter (where ${users.plan} = 'premium')`,
        suspended: sql<number>`count(*) filter (where ${users.status} = 'suspended')`,
        joined7d: sql<number>`count(*) filter (where ${users.createdAt} >= ${since})`,
      })
      .from(users),
    readAllSyncStates(),
  ]);

  const [upcomingToday] = await db
    .select({ count: sql<number>`count(*)` })
    .from(matches)
    .where(and(eq(matches.status, "upcoming"), gte(matches.kickoffAt, new Date(Date.now() - 6 * 3600_000))));

  const tally = counts[0] ?? { members: 0, staff: 0, premium: 0, suspended: 0, joined7d: 0 };
  const openReports = allReports.filter((r) => r.status === "New" || r.status === "Seen").length;
  const takedowns = allReports.filter((r) => r.kind === "takedown" && r.status !== "Closed").length;
  const withStream = liveStreams.filter((m) => m.streamEmbedUrl).length;

  const scores = syncStates.find((s) => s.job === "scores");
  const scoresAge = scores ? ageMs(scores) : Number.POSITIVE_INFINITY;
  const freshnessLabel = !Number.isFinite(scoresAge)
    ? "Never synced"
    : scoresAge < 90_000
      ? "Fresh"
      : scoresAge < 5_400_000
        ? `${Math.max(1, Math.round(scoresAge / 60_000))}m ago`
        : `${Math.round(scoresAge / 3_600_000)}h ago`;

  const kpis =
    range === "today"
      ? [
          { value: String(liveStreams.length), label: "Live matches", tone: "lime" },
          { value: String(Number(upcomingToday?.count ?? 0)), label: "Fixtures ahead", tone: "lime" },
          { value: String(openReports), label: "Open reports", tone: "lime" },
          { value: freshnessLabel, label: "Scores synced", tone: scoresAge < 600_000 ? "lime" : "gold" },
        ]
      : [
          { value: String(Number(tally.joined7d)), label: "New members (7d)", tone: "lime" },
          { value: String(Number(tally.premium)), label: "Premium members", tone: "lime" },
          { value: String(allReports.filter((r) => r.createdAt >= since).length), label: "Reports (7d)", tone: "lime" },
          { value: String(takedowns), label: "Open takedowns", tone: "gold" },
        ];

  return NextResponse.json(
    {
      range,
      kpis,
      streams: liveStreams,
      attention: allReports.slice(0, 6),
      sync: syncStates.map((state) => ({
        job: state.job,
        status: state.lastStatus,
        lastFinishedAt: state.lastFinishedAt,
        durationMs: state.lastDurationMs,
        error: state.lastError,
      })),
      integrity: {
        liveWithEmbed: withStream,
        liveWithoutEmbed: liveStreams.length - withStream,
        members: Number(tally.members),
        staff: Number(tally.staff),
        suspended: Number(tally.suspended),
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
