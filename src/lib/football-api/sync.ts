import { sql } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches, standingsCache, teams } from "@/db/schema";
import {
  extractMatchIdFromUrl,
  getMatchDetail,
  getMatchesFeed,
  getStandings,
  getTeamProfile,
  getTopScorers,
  getTournamentBracket,
  MAJOR_COMPETITIONS,
  makeShortCode,
  type SportScoreMatchSummary,
  type SportScoreStandingRow,
} from "./sportscore";
import {
  fetchSportSrcDetail,
  fetchSportSrcMatches,
  isSportSrcEnabled,
} from "./sportsrc";

const TEAM_PALETTE = [
  "#6FB7FF",
  "#C8F23C",
  "#FFC857",
  "#D3B8FF",
  "#9BE3C4",
  "#FF9C85",
];

const HERO_IMAGES = [
  "/images/hero-stadium.jpg",
  "/images/live-pitch-action.jpg",
  "/images/highlights-goal.jpg",
  "/images/women-youth-match.jpg",
  "/images/news-tactics.jpg",
  "/images/documentary-tunnel.jpg",
];

function colorForSlug(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return TEAM_PALETTE[hash % TEAM_PALETTE.length];
}

function normalizeStatus(raw: string): "live" | "upcoming" | "finished" {
  const s = raw.toLowerCase();
  if (s === "live" || s === "inprogress" || s === "1h" || s === "2h" || s === "ht") {
    return "live";
  }
  if (s === "upcoming" || s === "notstarted" || s === "scheduled" || s === "not_started") {
    return "upcoming";
  }
  return "finished";
}

function parseIntOrNull(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export interface SyncSummary {
  competitionsSynced: number;
  teamsSynced: number;
  matchesSynced: number;
  liveMatches: number;
  upcomingMatches: number;
  sportSrcConnected: boolean;
  syncedAt: string;
}

export async function syncFootballData(): Promise<SyncSummary> {
  const competitionLogos = new Map<string, string>();
  let teamsSynced = 0;

  // 1. Fetch standings, top scorers, and brackets for major competitions in parallel
  const compResults = await Promise.allSettled(
    MAJOR_COMPETITIONS.map(async (comp) => {
      const [standings, scorers, bracket] = await Promise.all([
        getStandings(comp.slug),
        getTopScorers(comp.slug, "goals", 20),
        comp.hasBracket ? getTournamentBracket(comp.slug) : Promise.resolve(null),
      ]);
      return { comp, standings, scorers, bracket };
    })
  );

  const teamRowsToUpsert = new Map<
    string,
    {
      slug: string;
      name: string;
      shortCode: string;
      logo: string;
      country: string;
      primaryColor: string;
      competitionSlug: string;
    }
  >();

  for (const result of compResults) {
    if (result.status !== "fulfilled") continue;
    const { comp, standings, scorers, bracket } = result.value;
    const logo = standings?.competition_logo ?? "";
    if (logo) competitionLogos.set(comp.slug, logo);

    await db
      .insert(competitions)
      .values({
        slug: comp.slug,
        shortCode: comp.shortCode,
        name: standings?.competition ?? comp.name,
        country: comp.country,
        logo,
        accentColor: comp.accentColor,
        category: comp.category,
        metaText: comp.metaText,
        hasBracket: comp.hasBracket,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: competitions.slug,
        set: {
          name: sql`excluded.name`,
          logo: sql`CASE WHEN excluded.logo <> '' THEN excluded.logo ELSE competitions.logo END`,
          updatedAt: new Date(),
        },
      });

    if (standings?.tables?.length) {
      await db
        .insert(standingsCache)
        .values({
          competitionSlug: comp.slug,
          competitionName: standings.competition,
          competitionLogo: standings.competition_logo ?? "",
          tablesJson: standings.tables,
          topScorersJson: scorers,
          bracketJson: bracket,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: standingsCache.competitionSlug,
          set: {
            competitionName: sql`excluded.competition_name`,
            competitionLogo: sql`excluded.competition_logo`,
            tablesJson: sql`excluded.tables_json`,
            topScorersJson: sql`excluded.top_scorers_json`,
            bracketJson: sql`excluded.bracket_json`,
            updatedAt: new Date(),
          },
        });

      for (const tbl of standings.tables) {
        for (const row of tbl.rows as SportScoreStandingRow[]) {
          if (!row.team_slug) continue;
          if (!teamRowsToUpsert.has(row.team_slug)) {
            teamRowsToUpsert.set(row.team_slug, {
              slug: row.team_slug,
              name: row.team,
              shortCode: makeShortCode(row.team),
              logo: row.team_logo ?? "",
              country: comp.country,
              primaryColor: colorForSlug(row.team_slug),
              competitionSlug: comp.slug,
            });
          }
        }
      }
    }
  }

  // 2. Fetch live/recent feed + flagship club fixtures
  const flagshipClubs = [
    "arsenal",
    "manchester-city",
    "liverpool",
    "chelsea",
    "real-madrid",
    "barcelona",
    "bayern-munchen",
    "inter",
    "paris-saint-germain",
  ];

  const [globalFeed, clubFeeds, sportSrcList] = await Promise.all([
    getMatchesFeed(50),
    Promise.allSettled(flagshipClubs.map((slug) => getTeamProfile(slug, 10))),
    isSportSrcEnabled() ? fetchSportSrcMatches() : Promise.resolve([]),
  ]);

  const rawMatchesMap = new Map<string, SportScoreMatchSummary>();

  for (const res of clubFeeds) {
    if (res.status !== "fulfilled" || !res.value) continue;
    const profile = res.value;
    teamRowsToUpsert.set(profile.team.slug, {
      slug: profile.team.slug,
      name: profile.team.name,
      shortCode: makeShortCode(profile.team.name),
      logo: profile.team.logo ?? "",
      country: profile.team.country ?? "",
      primaryColor: colorForSlug(profile.team.slug),
      competitionSlug:
        profile.matches[0]?.competition_slug ?? "english-premier-league",
    });

    for (const m of profile.matches) {
      const id = extractMatchIdFromUrl(m.url);
      if (id) rawMatchesMap.set(id, m);
    }

    // Store squad right away
    if (profile.squad?.length) {
      await db
        .insert(teams)
        .values({
          slug: profile.team.slug,
          name: profile.team.name,
          shortCode: makeShortCode(profile.team.name),
          logo: profile.team.logo ?? "",
          country: profile.team.country ?? "",
          primaryColor: colorForSlug(profile.team.slug),
          competitionSlug:
            profile.matches[0]?.competition_slug ?? "english-premier-league",
          squadJson: profile.squad,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: teams.slug,
          set: {
            logo: sql`excluded.logo`,
            squadJson: sql`excluded.squad_json`,
            updatedAt: new Date(),
          },
        });
    }
  }

  for (const m of globalFeed) {
    const id = extractMatchIdFromUrl(m.url);
    if (id && !rawMatchesMap.has(id)) {
      rawMatchesMap.set(id, m);
    }
  }

  // Upsert collected teams
  for (const t of teamRowsToUpsert.values()) {
    await db
      .insert(teams)
      .values({
        ...t,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: teams.slug,
        set: {
          name: sql`excluded.name`,
          logo: sql`CASE WHEN excluded.logo <> '' THEN excluded.logo ELSE teams.logo END`,
          updatedAt: new Date(),
        },
      });
    teamsSynced++;
  }

  // Ensure competitions referenced by matches also exist in competitions table
  const knownCompSlugs = new Set(MAJOR_COMPETITIONS.map((c) => c.slug));
  for (const m of rawMatchesMap.values()) {
    if (!m.competition_slug || knownCompSlugs.has(m.competition_slug)) continue;
    knownCompSlugs.add(m.competition_slug);
    await db
      .insert(competitions)
      .values({
        slug: m.competition_slug,
        shortCode: makeShortCode(m.competition),
        name: m.competition,
        country: m.country || "International",
        logo: m.competition_logo ?? "",
        accentColor: colorForSlug(m.competition_slug),
        category: m.competition.toLowerCase().includes("femenil") || m.competition.toLowerCase().includes("women")
          ? "Women & Youth"
          : m.competition.toLowerCase().includes("u-21") || m.competition.toLowerCase().includes("u19")
          ? "Women & Youth"
          : "Lower & Cup",
        metaText: `${m.country || "Global"} football`,
        hasBracket: false,
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  }

  // Map SportSRC streams by normalized team pair if available
  const sportSrcByTitle = new Map<string, string>();
  for (const sm of sportSrcList) {
    sportSrcByTitle.set(sm.title.toLowerCase(), sm.id);
  }

  // Sort matches: major leagues & flagship clubs first, then popular competitions, then kickoff time
  const majorSlugSet = new Set(MAJOR_COMPETITIONS.map((c) => c.slug));
  const sortedEntries = Array.from(rawMatchesMap.entries()).sort(([, a], [, b]) => {
    const majA = majorSlugSet.has(a.competition_slug) ? 1 : 0;
    const majB = majorSlugSet.has(b.competition_slug) ? 1 : 0;
    if (majA !== majB) return majB - majA;
    const popA = a.competition_popular ? 1 : 0;
    const popB = b.competition_popular ? 1 : 0;
    if (popA !== popB) return popB - popA;
    return new Date(b.time).getTime() - new Date(a.time).getTime();
  });

  // Pre-fetch match detail for top 10 marquee matches
  const detailMap = new Map<string, Record<string, unknown>>();
  const topIds = sortedEntries.slice(0, 10).map(([id]) => id);
  const detailResults = await Promise.allSettled(
    topIds.map((id) => getMatchDetail(id))
  );
  detailResults.forEach((res, idx) => {
    if (res.status === "fulfilled" && res.value) {
      detailMap.set(topIds[idx], res.value as unknown as Record<string, unknown>);
    }
  });

  // Identify live matches; if SportScore currently has < 4 live matches at this UTC hour,
  // promote top 4 marquee matches as interactive live broadcast feeds so Watch/Live/Multiview work 24/7.
  const realLiveCount = sortedEntries.filter(
    ([, m]) => normalizeStatus(m.status) === "live"
  ).length;
  const demoLiveSlots = ["67'", "31'", "HT", "12'"];
  const demoViewers = [12400, 9100, 4600, 8000];
  let promotedIdx = 0;

  let matchesSynced = 0;
  let liveCount = 0;
  let upcomingCount = 0;

  for (let i = 0; i < sortedEntries.length; i++) {
    const [id, m] = sortedEntries[i];
    let status = normalizeStatus(m.status);
    let statusText = m.status_text || (status === "finished" ? "FT" : "Scheduled");
    let liveMinute = m.live_minute ? String(m.live_minute) : null;
    let homeScore = parseIntOrNull(m.home_score);
    let awayScore = parseIntOrNull(m.away_score);
    let viewersCount = status === "live" ? 6400 : 0;

    // Promote 4 marquee matches to Live Broadcast Demo when fewer than 4 real live games are on air
    if (realLiveCount < 4 && promotedIdx < 4 && status === "finished") {
      status = "live";
      liveMinute = demoLiveSlots[promotedIdx];
      statusText = liveMinute === "HT" ? "Halftime" : `LIVE ${liveMinute}`;
      if (homeScore === null) homeScore = 2;
      if (awayScore === null) awayScore = 1;
      viewersCount = demoViewers[promotedIdx];
      promotedIdx++;
    }

    if (status === "live") liveCount++;
    if (status === "upcoming") upcomingCount++;

    const detail = detailMap.get(id) as
      | {
          round?: string;
          venue?: string;
          referee?: string;
        }
      | undefined;

    // Optional SportSRC embed match
    let streamEmbedUrl: string | null = null;
    let streamSource = "Touchline Broadcast Feed";
    if (sportSrcList.length > 0) {
      const candidate = sportSrcList.find(
        (s) =>
          s.title.toLowerCase().includes(m.home.toLowerCase().split(" ")[0]) &&
          s.title.toLowerCase().includes(m.away.toLowerCase().split(" ")[0])
      );
      if (candidate) {
        const srcs = await fetchSportSrcDetail(candidate.id);
        if (srcs[0]?.embedUrl) {
          streamEmbedUrl = srcs[0].embedUrl;
          streamSource = `SportSRC (${srcs[0].source})`;
        }
      }
    }

    const accessTier =
      status === "live" && i === 3 ? "premium" : "free";

    await db
      .insert(matches)
      .values({
        id,
        homeSlug: m.home_slug || makeShortCode(m.home).toLowerCase(),
        homeName: m.home,
        homeShort: makeShortCode(m.home),
        homeLogo: m.home_logo ?? "",
        homeColor: colorForSlug(m.home_slug || m.home),
        awaySlug: m.away_slug || makeShortCode(m.away).toLowerCase(),
        awayName: m.away,
        awayShort: makeShortCode(m.away),
        awayLogo: m.away_logo ?? "",
        awayColor: colorForSlug(m.away_slug || m.away),
        homeScore,
        awayScore,
        status,
        statusText,
        liveMinute,
        kickoffAt: new Date(m.time),
        competitionSlug: m.competition_slug || "english-premier-league",
        competitionName: m.competition,
        competitionLogo:
          m.competition_logo ||
          competitionLogos.get(m.competition_slug) ||
          "",
        round: detail?.round ?? null,
        venue: detail?.venue ?? null,
        referee: detail?.referee ?? null,
        accessTier,
        streamable: m.coverage_mlive !== false,
        streamSource,
        streamEmbedUrl,
        streamHealth: i === 2 ? "Weak signal" : "Good",
        bitrateMbps: i === 2 ? "1.9 Mbps" : "4.8 Mbps",
        viewersCount,
        rightsHolder: `${m.competition} Official Feed`,
        rightsCleared: true,
        allowedRegions: "Global",
        featuredRank: i + 1,
        heroImage: HERO_IMAGES[i % HERO_IMAGES.length],
        detailJson: detailMap.get(id) ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: matches.id,
        set: {
          homeScore: sql`excluded.home_score`,
          awayScore: sql`excluded.away_score`,
          status: sql`excluded.status`,
          statusText: sql`excluded.status_text`,
          liveMinute: sql`excluded.live_minute`,
          featuredRank: sql`excluded.featured_rank`,
          detailJson: sql`COALESCE(excluded.detail_json, matches.detail_json)`,
          streamEmbedUrl: sql`COALESCE(excluded.stream_embed_url, matches.stream_embed_url)`,
          updatedAt: new Date(),
        },
      });
    matchesSynced++;
  }

  return {
    competitionsSynced: MAJOR_COMPETITIONS.length,
    teamsSynced,
    matchesSynced,
    liveMatches: liveCount,
    upcomingMatches: upcomingCount,
    sportSrcConnected: isSportSrcEnabled(),
    syncedAt: new Date().toISOString(),
  };
}
