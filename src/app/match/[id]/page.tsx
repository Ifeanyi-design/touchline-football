import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { matches, pollVotes, standingsCache } from "@/db/schema";
import type { SportScoreStandingRow } from "@/lib/football-api/sportscore";
import { MatchPreviewClient } from "@/components/MatchPreviewClient";

export const dynamic = "force-dynamic";

export default async function MatchPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [match] = await db
    .select()
    .from(matches)
    .where(eq(matches.id, id))
    .limit(1);

  if (!match) notFound();

  const [votes, [standings]] = await Promise.all([
    db.select().from(pollVotes).where(eq(pollVotes.matchId, id)),
    db
      .select()
      .from(standingsCache)
      .where(eq(standingsCache.competitionSlug, match.competitionSlug))
      .limit(1),
  ]);

  const tally = { home: 0, draw: 0, away: 0 };
  for (const v of votes) {
    if (v.choice === "home" || v.choice === "draw" || v.choice === "away") {
      tally[v.choice]++;
    }
  }
  const total = tally.home + tally.draw + tally.away;

  const tables = (standings?.tablesJson ?? []) as Array<{ rows: SportScoreStandingRow[] }>;
  const rows = tables[0]?.rows ?? [];
  const homeRow = rows.find((r) => r.team_slug === match.homeSlug);
  const awayRow = rows.find((r) => r.team_slug === match.awaySlug);

  const homeForm = (homeRow?.form || "WWDLW").slice(-5).split("");
  const awayForm = (awayRow?.form || "DLWWD").slice(-5).split("");

  return (
    <MatchPreviewClient
      match={{
        id: match.id,
        homeSlug: match.homeSlug,
        homeName: match.homeName,
        homeShort: match.homeShort,
        homeLogo: match.homeLogo,
        homeColor: match.homeColor,
        awaySlug: match.awaySlug,
        awayName: match.awayName,
        awayShort: match.awayShort,
        awayLogo: match.awayLogo,
        awayColor: match.awayColor,
        kickoffIso: match.kickoffAt.toISOString(),
        competitionSlug: match.competitionSlug,
        competitionName: match.competitionName,
        venue: match.venue,
        round: match.round,
        heroImage: match.heroImage,
      }}
      homeForm={homeForm}
      awayForm={awayForm}
      initialPoll={{
        ...tally,
        total,
        homePct: total ? Math.round((tally.home / total) * 100) : 54,
        drawPct: total ? Math.round((tally.draw / total) * 100) : 23,
        awayPct: total ? Math.round((tally.away / total) * 100) : 23,
      }}
    />
  );
}
