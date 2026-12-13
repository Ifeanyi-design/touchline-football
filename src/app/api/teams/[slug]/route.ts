import { NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { matches, teams, videos, articles } from "@/db/schema";
import { getTeamProfile, makeShortCode } from "@/lib/football-api/sportscore";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const [[dbTeam], dbMatches, teamVideos, teamArticles] = await Promise.all([
      db.select().from(teams).where(eq(teams.slug, slug)).limit(1),
      db
        .select()
        .from(matches)
        .where(or(eq(matches.homeSlug, slug), eq(matches.awaySlug, slug)))
        .orderBy(desc(matches.kickoffAt))
        .limit(20),
      db.select().from(videos).limit(6),
      db
        .select()
        .from(articles)
        .where(eq(articles.teamSlug, slug))
        .limit(6),
    ]);

    const liveProfile = await getTeamProfile(slug, 12);

    const team = dbTeam ?? (liveProfile
      ? {
          slug: liveProfile.team.slug,
          name: liveProfile.team.name,
          shortCode: makeShortCode(liveProfile.team.name),
          logo: liveProfile.team.logo ?? "",
          country: liveProfile.team.country ?? "",
          primaryColor: "#6FB7FF",
          competitionSlug:
            liveProfile.matches[0]?.competition_slug ?? "english-premier-league",
          squadJson: liveProfile.squad ?? [],
        }
      : null);

    if (!team) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const squad =
      liveProfile?.squad && liveProfile.squad.length > 0
        ? liveProfile.squad
        : (dbTeam?.squadJson ?? []);

    if (liveProfile?.squad?.length && dbTeam) {
      await db
        .update(teams)
        .set({ squadJson: liveProfile.squad, updatedAt: new Date() })
        .where(eq(teams.slug, slug));
    }

    return NextResponse.json({
      team,
      squad,
      matches: dbMatches,
      liveMatches: liveProfile?.matches ?? [],
      videos: teamVideos,
      articles: teamArticles,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load team" },
      { status: 500 }
    );
  }
}
