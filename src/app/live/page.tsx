import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { LivePageClient } from "@/components/LivePageClient";
import { ensureFreshData } from "@/lib/football-api/freshness";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Live now — Touchline",
  description: "Every football match in play right now, with live scores and match centres.",
};

function toRow(row: typeof matches.$inferSelect) {
  return {
    id: row.id,
    homeSlug: row.homeSlug,
    homeName: row.homeName,
    homeShort: row.homeShort,
    homeLogo: row.homeLogo,
    homeColor: row.homeColor,
    awaySlug: row.awaySlug,
    awayName: row.awayName,
    awayShort: row.awayShort,
    awayLogo: row.awayLogo,
    awayColor: row.awayColor,
    homeScore: row.homeScore,
    awayScore: row.awayScore,
    status: row.status,
    statusText: row.statusText,
    liveMinute: row.liveMinute,
    competitionSlug: row.competitionSlug,
    competitionName: row.competitionName,
    accessTier: row.accessTier,
    hasStream: Boolean(row.streamEmbedUrl),
    heroImage: row.heroImage,
  };
}

export default async function LivePage() {
  ensureFreshData();

  const [liveRows, recentRows] = await Promise.all([
    db
      .select()
      .from(matches)
      .where(eq(matches.status, "live"))
      .orderBy(asc(matches.featuredRank), asc(matches.kickoffAt))
      .limit(24),
    db
      .select()
      .from(matches)
      .where(eq(matches.status, "finished"))
      .orderBy(desc(matches.kickoffAt))
      .limit(10),
  ]);

  return <LivePageClient liveMatches={liveRows.map(toRow)} scoresOnly={recentRows.map(toRow)} />;
}
