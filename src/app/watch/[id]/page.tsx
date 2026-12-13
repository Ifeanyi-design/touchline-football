import { notFound } from "next/navigation";
import { asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, matches, standingsCache } from "@/db/schema";
import {
  getMatchDetail,
  type SportScoreIncident,
  type SportScoreMatchDetail,
  type SportScoreStandingRow,
} from "@/lib/football-api/sportscore";
import { WatchClient } from "@/components/WatchClient";

export const dynamic = "force-dynamic";

export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  const [[match], initialChat, otherLive] = await Promise.all([
    db.select().from(matches).where(eq(matches.id, id)).limit(1),
    db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.matchId, id))
      .orderBy(desc(chatMessages.createdAt))
      .limit(30),
    db
      .select()
      .from(matches)
      .where(ne(matches.id, id))
      .orderBy(asc(matches.featuredRank))
      .limit(4),
  ]);

  if (!match) {
    notFound();
  }

  let detail = match.detailJson as SportScoreMatchDetail | null;
  if (!detail && !match.id.startsWith("custom-")) {
    detail = await getMatchDetail(id);
  }

  const [standingRow] = await db
    .select()
    .from(standingsCache)
    .where(eq(standingsCache.competitionSlug, match.competitionSlug))
    .limit(1);

  const tables = (standingRow?.tablesJson ?? []) as Array<{
    rows: SportScoreStandingRow[];
  }>;

  const rawIncidents = (detail?.incidents ?? []) as SportScoreIncident[];
  const rawStats = Array.isArray(detail?.stats) && detail.stats.length > 0
    ? detail.stats.map((s) => {
        const h = Number(String(s.home ?? 50).replace("%", "")) || 0;
        const a = Number(String(s.away ?? 50).replace("%", "")) || 0;
        const tot = h + a;
        return {
          name: s.name ?? s.label ?? "Stat",
          home: s.home ?? 0,
          away: s.away ?? 0,
          pct: tot > 0 ? Math.round((h / tot) * 100) : 50,
        };
      })
    : [
        { name: "Possession", home: "56%", away: "44%", pct: 56 },
        { name: "Shots", home: 13, away: 8, pct: 62 },
        { name: "On target", home: 6, away: 4, pct: 60 },
        { name: "Expected goals (xG)", home: "1.82", away: "1.14", pct: 61 },
        { name: "Corners", home: 7, away: 3, pct: 70 },
        { name: "Fouls", home: 9, away: 12, pct: 43 },
      ];

  return (
    <WatchClient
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
        homeScore: match.homeScore,
        awayScore: match.awayScore,
        status: match.status,
        liveMinute: match.liveMinute,
        competitionSlug: match.competitionSlug,
        competitionName: match.competitionName,
        venue: detail?.venue ?? match.venue,
        referee: detail?.referee ?? match.referee,
        rightsHolder: match.rightsHolder,
        heroImage: match.heroImage,
        streamEmbedUrl: match.streamEmbedUrl,
      }}
      incidents={rawIncidents}
      stats={rawStats}
      lineups={detail?.lineups ?? null}
      standingsRows={tables[0]?.rows ?? []}
      initialChat={initialChat.reverse()}
      otherLive={otherLive.slice(0, 3)}
      initialTab={tab}
    />
  );
}
