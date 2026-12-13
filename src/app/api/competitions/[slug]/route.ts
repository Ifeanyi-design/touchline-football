import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches, standingsCache, videos } from "@/db/schema";
import {
  getStandings,
  getTopScorers,
  getTournamentBracket,
} from "@/lib/football-api/sportscore";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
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
        .limit(30),
      db
        .select()
        .from(videos)
        .where(eq(videos.competitionSlug, slug))
        .limit(12),
    ]);

    let tables = cached?.tablesJson ?? [];
    let topScorers = cached?.topScorersJson ?? [];
    let bracket = cached?.bracketJson ?? null;

    if (!tables || (Array.isArray(tables) && tables.length === 0)) {
      const [liveStandings, liveScorers, liveBracket] = await Promise.all([
        getStandings(slug),
        getTopScorers(slug, "goals", 20),
        comp?.hasBracket ? getTournamentBracket(slug) : Promise.resolve(null),
      ]);
      if (liveStandings?.tables?.length) {
        tables = liveStandings.tables;
        topScorers = liveScorers;
        bracket = liveBracket;
        await db
          .insert(standingsCache)
          .values({
            competitionSlug: slug,
            competitionName: liveStandings.competition,
            competitionLogo: liveStandings.competition_logo ?? "",
            tablesJson: tables,
            topScorersJson: topScorers,
            bracketJson: bracket,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: standingsCache.competitionSlug,
            set: {
              tablesJson: tables,
              topScorersJson: topScorers,
              bracketJson: bracket,
              updatedAt: new Date(),
            },
          });
      }
    }

    if (!comp && (!tables || (Array.isArray(tables) && tables.length === 0))) {
      return NextResponse.json(
        { error: "Competition not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      competition: comp ?? {
        slug,
        name: cached?.competitionName ?? slug,
        logo: cached?.competitionLogo ?? "",
        country: "International",
        accentColor: "#C8F23C",
      },
      tables,
      topScorers,
      bracket,
      matches: compMatches,
      videos: compVideos,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load competition" },
      { status: 500 }
    );
  }
}
