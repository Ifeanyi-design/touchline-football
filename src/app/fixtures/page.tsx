import { asc } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { FixturesClient } from "@/components/FixturesClient";

export const dynamic = "force-dynamic";

export default async function FixturesPage() {
  const rows = await db
    .select()
    .from(matches)
    .orderBy(asc(matches.featuredRank), asc(matches.kickoffAt))
    .limit(120);

  return (
    <FixturesClient
      initialMatches={rows.map((m) => ({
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
        streamable: m.streamable,
      }))}
    />
  );
}
