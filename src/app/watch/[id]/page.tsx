import { notFound } from "next/navigation";
import { after } from "next/server";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, matches, standingsCache } from "@/db/schema";
import {
  getMatchDetail,
  type SportScoreIncident,
  type SportScoreMatchDetail,
  type SportScoreStandingRow,
} from "@/lib/football-api/sportscore";
import { dedupeIncidents } from "@/lib/format";
import { WatchClient } from "@/components/WatchClient";

export const dynamic = "force-dynamic";

const DETAIL_TTL_MS = 5 * 60 * 1000;

function isStale(syncedAt: Date | null): boolean {
  if (!syncedAt) return true;
  return Date.now() - syncedAt.getTime() > DETAIL_TTL_MS;
}

export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  const [[match], initialChat, liveRows, upcomingRows] = await Promise.all([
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
      .where(and(eq(matches.status, "live"), ne(matches.id, id)))
      .orderBy(asc(matches.featuredRank))
      .limit(3),
    db
      .select()
      .from(matches)
      .where(and(eq(matches.status, "upcoming"), ne(matches.id, id)))
      .orderBy(asc(matches.kickoffAt))
      .limit(3),
  ]);

  if (!match) notFound();

  let detail = match.detailJson as SportScoreMatchDetail | null;
  const isCustom = match.id.startsWith("custom-");
  const detailIsStale = isStale(match.detailSyncedAt);

  // The page used to call the provider on every render whenever the cache was
  // empty, which burned a request per visit. Now it fetches at most once and
  // writes the result back in the background so the next visitor reads from the
  // database.
  if (!detail && !isCustom) {
    const fetched = await getMatchDetail(id);
    if (fetched) {
      detail = fetched;
      after(async () => {
        await db
          .update(matches)
          .set({
            detailJson: fetched as unknown as Record<string, unknown>,
            detailSyncedAt: new Date(),
            round: fetched.round ?? undefined,
            venue: fetched.venue ?? undefined,
            referee: fetched.referee ?? undefined,
          })
          .where(eq(matches.id, id));
      });
    }
  } else if (detail && detailIsStale && !isCustom) {
    after(async () => {
      const refreshed = await getMatchDetail(id);
      if (!refreshed) return;
      await db
        .update(matches)
        .set({
          detailJson: refreshed as unknown as Record<string, unknown>,
          detailSyncedAt: new Date(),
          round: refreshed.round ?? undefined,
          venue: refreshed.venue ?? undefined,
          referee: refreshed.referee ?? undefined,
        })
        .where(eq(matches.id, id));
    });
  }

  const [standingRow] = await db
    .select()
    .from(standingsCache)
    .where(eq(standingsCache.competitionSlug, match.competitionSlug))
    .limit(1);

  const tables = (standingRow?.tablesJson ?? []) as Array<{ rows: SportScoreStandingRow[] }>;

  const incidents = dedupeIncidents((detail?.incidents ?? []) as SportScoreIncident[]).sort(
    (a, b) => a.time - b.time
  );

  // Only real provider stats are shown. When the provider has none we send an
  // empty list and the UI says so, instead of inventing possession and xG.
  const stats = Array.isArray(detail?.stats)
    ? detail.stats.map((stat) => {
        const home = Number(String(stat.home ?? "0").replace("%", "")) || 0;
        const away = Number(String(stat.away ?? "0").replace("%", "")) || 0;
        const total = home + away;
        return {
          name: stat.name ?? stat.label ?? "Stat",
          home: stat.home ?? 0,
          away: stat.away ?? 0,
          pct: total > 0 ? Math.round((home / total) * 100) : 50,
        };
      })
    : [];

  const otherMatches = (liveRows.length > 0 ? liveRows : upcomingRows).slice(0, 3);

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
        kickoffAt: match.kickoffAt.toISOString(),
        competitionSlug: match.competitionSlug,
        competitionName: match.competitionName,
        venue: detail?.venue ?? match.venue,
        referee: detail?.referee ?? match.referee,
        rightsHolder: match.rightsHolder,
        heroImage: match.heroImage,
        streamEmbedUrl: match.streamEmbedUrl,
        streamSource: match.streamSource,
        dataUpdatedAt: match.updatedAt.toISOString(),
      }}
      incidents={incidents}
      stats={stats}
      lineups={detail?.lineups ?? null}
      standingsRows={tables[0]?.rows ?? []}
      initialChat={initialChat.reverse()}
      otherLive={otherMatches.map((row) => ({
        id: row.id,
        homeName: row.homeName,
        awayName: row.awayName,
        homeScore: row.homeScore,
        awayScore: row.awayScore,
        liveMinute: row.liveMinute,
        kickoffAt: row.kickoffAt.toISOString(),
        status: row.status,
      }))}
      initialTab={tab}
    />
  );
}
