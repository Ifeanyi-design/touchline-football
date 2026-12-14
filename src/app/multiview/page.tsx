import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { MultiviewClient } from "@/components/MultiviewClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Multiview — Touchline",
  description: "Follow several matches at once with live scores in a single grid.",
};

export default async function MultiviewPage() {
  const liveRows = await db
    .select()
    .from(matches)
    .where(eq(matches.status, "live"))
    .orderBy(asc(matches.featuredRank), asc(matches.kickoffAt))
    .limit(8);

  return (
    <MultiviewClient
      matches={liveRows.map((row) => ({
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
      }))}
    />
  );
}
