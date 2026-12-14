import { notFound } from "next/navigation";
import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, pollVotes, standingsCache } from "@/db/schema";
import type { SportScoreStandingRow } from "@/lib/football-api/sportscore";
import { MatchPreviewClient } from "@/components/MatchPreviewClient";

export const dynamic = "force-dynamic";

export default async function MatchPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [match] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);

  if (!match) notFound();

  const [pollRows, [standings], h2h] = await Promise.all([
    db
      .select({
        home: sql<number>`count(*) filter (where ${pollVotes.choice} = 'home')`,
        draw: sql<number>`count(*) filter (where ${pollVotes.choice} = 'draw')`,
        away: sql<number>`count(*) filter (where ${pollVotes.choice} = 'away')`,
      })
      .from(pollVotes)
      .where(eq(pollVotes.matchId, id)),
    db
      .select()
      .from(standingsCache)
      .where(eq(standingsCache.competitionSlug, match.competitionSlug))
      .limit(1),
    // Previous meetings between these two clubs, taken from stored results
    // rather than invented.
    db
      .select({
        homeSlug: matches.homeSlug,
        awaySlug: matches.awaySlug,
        homeScore: matches.homeScore,
        awayScore: matches.awayScore,
      })
      .from(matches)
      .where(
        and(
          eq(matches.status, "finished"),
          or(
            and(eq(matches.homeSlug, match.homeSlug), eq(matches.awaySlug, match.awaySlug)),
            and(eq(matches.homeSlug, match.awaySlug), eq(matches.awaySlug, match.homeSlug))
          )
        )
      )
      .limit(60),
  ]);

  const tally = {
    home: Number(pollRows[0]?.home ?? 0),
    draw: Number(pollRows[0]?.draw ?? 0),
    away: Number(pollRows[0]?.away ?? 0),
  };
  const total = tally.home + tally.draw + tally.away;

  const tables = (standings?.tablesJson ?? []) as Array<{ rows: SportScoreStandingRow[] }>;
  const rows = tables[0]?.rows ?? [];
  const homeRow = rows.find((row) => row.team_slug === match.homeSlug);
  const awayRow = rows.find((row) => row.team_slug === match.awaySlug);

  // `form` comes from the provider's standings payload; when it is missing we
  // send an empty list instead of a made-up "WWDLW".
  const homeForm = (homeRow?.form ?? "").slice(-5).split("").filter(Boolean);
  const awayForm = (awayRow?.form ?? "").slice(-5).split("").filter(Boolean);

  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  for (const game of h2h) {
    if (game.homeScore === null || game.awayScore === null) continue;
    const homeIsHome = game.homeSlug === match.homeSlug;
    const homeGoals = homeIsHome ? game.homeScore : game.awayScore;
    const awayGoals = homeIsHome ? game.awayScore : game.homeScore;
    if (homeGoals > awayGoals) homeWins++;
    else if (homeGoals < awayGoals) awayWins++;
    else draws++;
  }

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
        hasStream: Boolean(match.streamEmbedUrl),
      }}
      homeForm={homeForm}
      awayForm={awayForm}
      headToHead={{ homeWins, draws, awayWins, meetings: h2h.length }}
      initialPoll={{
        ...tally,
        total,
        homePct: total ? Math.round((tally.home / total) * 100) : 0,
        drawPct: total ? Math.round((tally.draw / total) * 100) : 0,
        awayPct: total ? Math.round((tally.away / total) * 100) : 0,
      }}
    />
  );
}
