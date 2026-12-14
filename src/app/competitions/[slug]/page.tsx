import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches, standingsCache, videos } from "@/db/schema";
import {
  getStandings,
  getTopScorers,
  getTournamentBracket,
  type SportScoreBracketResponse,
  type SportScoreStandingRow,
  type SportScoreTopScorer,
} from "@/lib/football-api/sportscore";
import { CompetitionClient } from "@/components/CompetitionClient";

export const dynamic = "force-dynamic";

export default async function CompetitionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [[comp], [cached], compMatches, compVideos] = await Promise.all([
    db.select().from(competitions).where(eq(competitions.slug, slug)).limit(1),
    db
      .select()
      .from(standingsCache)
      .where(eq(standingsCache.competitionSlug, slug))
      .limit(1),
    db
      .select()
      .from(matches)
      .where(eq(matches.competitionSlug, slug))
      .orderBy(asc(matches.kickoffAt))
      .limit(24),
    db.select().from(videos).limit(6),
  ]);

  let tables = (cached?.tablesJson ?? []) as Array<{
    group: string;
    rows: SportScoreStandingRow[];
  }>;
  let topScorers = (cached?.topScorersJson ?? []) as SportScoreTopScorer[];
  let bracket = (cached?.bracketJson ?? null) as SportScoreBracketResponse | null;

  if (tables.length === 0) {
    const [liveStandings, liveScorers, liveBracket] = await Promise.all([
      getStandings(slug),
      getTopScorers(slug, "goals", 20),
      comp?.hasBracket ? getTournamentBracket(slug) : Promise.resolve(null),
    ]);
    if (liveStandings?.tables?.length) {
      tables = liveStandings.tables;
      topScorers = liveScorers;
      bracket = liveBracket;
    }
  }

  if (!comp && tables.length === 0 && compMatches.length === 0) {
    notFound();
  }

  return (
    <CompetitionClient
      competition={
        comp ?? {
          slug,
          name: cached?.competitionName ?? slug,
          shortCode: slug.slice(0, 3).toUpperCase(),
          country: "International",
          logo: cached?.competitionLogo ?? "",
          accentColor: "#C8F23C",
          metaText: "2026/2027 Season",
        }
      }
      tables={tables}
      topScorers={topScorers}
      bracket={bracket}
      matches={compMatches.map((m) => ({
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
      videos={compVideos}
    />
  );
}
