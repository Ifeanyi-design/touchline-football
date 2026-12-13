import { NextResponse } from "next/server";
import { getPlayerProfile } from "@/lib/football-api/sportscore";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const [profile, recentMatches] = await Promise.all([
      getPlayerProfile(slug),
      db.select().from(matches).orderBy(desc(matches.kickoffAt)).limit(6),
    ]);

    const readableName =
      profile?.player?.name ??
      slug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

    return NextResponse.json({
      player: {
        slug,
        name: readableName,
        logo: profile?.player?.logo ?? "",
        country: profile?.player?.country ?? "International",
        position: profile?.player?.position ?? "Forward",
        age: profile?.player?.age ?? 24,
        heightCm: profile?.player?.height_cm ?? 180,
        foot: profile?.player?.foot ?? "Right foot",
        shirtNumber: profile?.player?.shirt_number ?? 7,
        team: profile?.player?.team ?? "Featured Club",
        teamSlug: profile?.player?.team_slug ?? "arsenal",
      },
      stats: profile?.stats ?? null,
      seasonStats: profile?.season_stats ?? null,
      recentMatches,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load player" },
      { status: 500 }
    );
  }
}
