import { asc, desc, eq, gte, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { FixturesClient } from "@/components/FixturesClient";
import { ensureFreshData } from "@/lib/football-api/freshness";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Fixtures and results — Touchline",
  description: "Every football fixture and result, grouped by date and ordered by kick-off time.",
};

export default async function FixturesPage() {
  ensureFreshData();

  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const windowStart = new Date(start.getTime() - 3 * 86_400_000);
  const windowEnd = new Date(start.getTime() + 8 * 86_400_000);

  // One ordered read instead of every row in the table. Ordered by kick-off, not
  // by a "featured" rank, because this page is a schedule and a schedule that
  // jumps between competitions is unreadable.
  const rows = await db
    .select()
    .from(matches)
    .where(
      or(
        eq(matches.status, "live"),
        gte(matches.kickoffAt, windowStart),
        lt(matches.kickoffAt, windowEnd)
      )
    )
    .orderBy(asc(matches.kickoffAt))
    .limit(600);

  // Anything outside the window but still relevant (e.g. a stale live row) is
  // appended by the recent-results read.
  const recent = await db
    .select()
    .from(matches)
    .where(eq(matches.status, "finished"))
    .orderBy(desc(matches.kickoffAt))
    .limit(40);

  const seen = new Set(rows.map((row) => row.id));
  const combined = [...rows, ...recent.filter((row) => !seen.has(row.id))].sort(
    (a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime()
  );

  return (
    <FixturesClient
      initialMatches={combined.map((m) => ({
        id: m.id,
        homeSlug: m.homeSlug,
        homeName: m.homeName,
        homeShort: m.homeShort,
        homeLogo: m.homeLogo,
        homeColor: m.homeColor,
        awaySlug: m.awaySlug,
        awayName: m.awayName,
        awayShort: m.awayShort,
        awayLogo: m.awayLogo,
        awayColor: m.awayColor,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        status: m.status,
        liveMinute: m.liveMinute,
        kickoffIso: m.kickoffAt.toISOString(),
        competitionSlug: m.competitionSlug,
        competitionName: m.competitionName,
        hasStream: Boolean(m.streamEmbedUrl),
        hasCoverage: m.streamable,
      }))}
    />
  );
}
