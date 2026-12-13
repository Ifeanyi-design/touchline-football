import { NextResponse } from "next/server";
import { ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { articles, competitions, matches, teams, videos } from "@/db/schema";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim();

    if (!q) {
      const [topTeams, topMatches, topComps, topVideos] = await Promise.all([
        db.select().from(teams).limit(6),
        db.select().from(matches).limit(6),
        db.select().from(competitions).limit(6),
        db.select().from(videos).limit(4),
      ]);
      return NextResponse.json({
        query: "",
        teams: topTeams,
        matches: topMatches,
        competitions: topComps,
        videos: topVideos,
        articles: [],
      });
    }

    const pattern = `%${q}%`;
    const [foundTeams, foundMatches, foundComps, foundVideos, foundArticles] =
      await Promise.all([
        db
          .select()
          .from(teams)
          .where(or(ilike(teams.name, pattern), ilike(teams.country, pattern)))
          .limit(10),
        db
          .select()
          .from(matches)
          .where(
            or(
              ilike(matches.homeName, pattern),
              ilike(matches.awayName, pattern),
              ilike(matches.competitionName, pattern)
            )
          )
          .limit(12),
        db
          .select()
          .from(competitions)
          .where(
            or(
              ilike(competitions.name, pattern),
              ilike(competitions.country, pattern)
            )
          )
          .limit(8),
        db
          .select()
          .from(videos)
          .where(
            or(ilike(videos.title, pattern), ilike(videos.metaText, pattern))
          )
          .limit(8),
        db
          .select()
          .from(articles)
          .where(
            or(ilike(articles.title, pattern), ilike(articles.tag, pattern))
          )
          .limit(8),
      ]);

    return NextResponse.json({
      query: q,
      teams: foundTeams,
      matches: foundMatches,
      competitions: foundComps,
      videos: foundVideos,
      articles: foundArticles,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
