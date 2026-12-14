import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches, standingsCache, teams } from "@/db/schema";
import { upstreamDailyBudget } from "@/lib/config";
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
  takeUpstreamCallCount,
  type SportScoreMatchDetail,
  type SportScoreMatchSummary,
  type SportScoreStandingRow,
} from "./sportscore";
import {
  fetchSportSrcDetail,
  fetchSportSrcMatches,
  isSportSrcEnabled,
} from "./sportsrc";
import {
  acquireLock,
  ageMs,
  readAllSyncStates,
  readUpstreamCalls,
  recordUpstreamCalls,
  releaseLock,
  writeSyncState,
  type SyncJob,
} from "./sync-state";

const TEAM_PALETTE = ["#6FB7FF", "#C8F23C", "#FFC857", "#D3B8FF", "#9BE3C4", "#FF9C85"];

const HERO_IMAGES = [
  "/images/hero-stadium.jpg",
  "/images/live-pitch-action.jpg",
  "/images/highlights-goal.jpg",
  "/images/women-youth-match.jpg",
  "/images/news-tactics.jpg",
  "/images/documentary-tunnel.jpg",
];

const FLAGSHIP_CLUBS = [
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

const MAJOR_SLUGS = new Set(MAJOR_COMPETITIONS.map((competition) => competition.slug));

/** Priority tier used for ordering featured rails. Derived from real popularity data. */
const RANK_MAJOR = 10;
const RANK_POPULAR = 50;
const RANK_OTHER = 90;

function colorForSlug(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return TEAM_PALETTE[hash % TEAM_PALETTE.length];
}

function normalizeStatus(raw: string): "live" | "upcoming" | "finished" {
  const value = (raw ?? "").toLowerCase();
  if (value === "live" || value === "inprogress" || value === "1h" || value === "2h" || value === "ht") {
    return "live";
  }
  if (value === "upcoming" || value === "notstarted" || value === "scheduled" || value === "not_started") {
    return "upcoming";
  }
  return "finished";
}

function parseIntOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function rankFor(match: SportScoreMatchSummary): number {
  if (MAJOR_SLUGS.has(match.competition_slug)) return RANK_MAJOR;
  if (match.competition_popular) return RANK_POPULAR;
  return RANK_OTHER;
}

export interface SyncSummary {
  mode: SyncMode;
  competitionsSynced: number;
  teamsSynced: number;
  matchesSynced: number;
  liveMatches: number;
  upcomingMatches: number;
  upstreamCalls: number;
  durationMs: number;
  warnings: string[];
  sportSrcConnected: boolean;
  syncedAt: string;
}

export type SyncMode = "full" | "scores" | "fixtures" | "standings";

const CHUNK_SIZE = 100;

type MatchRow = typeof matches.$inferInsert;

/**
 * Batched upsert. The previous implementation issued one statement per match
 * (400+ round trips per sync); batching cuts that to a handful and is the
 * difference between a 4-second sync and a 40-second one.
 */
async function upsertMatches(rows: MatchRow[]): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    if (chunk.length === 0) continue;

    await db
      .insert(matches)
      .values(chunk)
      .onConflictDoUpdate({
        target: matches.id,
        set: {
          homeName: sql`excluded.home_name`,
          homeShort: sql`excluded.home_short`,
          homeLogo: sql`CASE WHEN excluded.home_logo <> '' THEN excluded.home_logo ELSE matches.home_logo END`,
          awayName: sql`excluded.away_name`,
          awayShort: sql`excluded.away_short`,
          awayLogo: sql`CASE WHEN excluded.away_logo <> '' THEN excluded.away_logo ELSE matches.away_logo END`,
          homeScore: sql`excluded.home_score`,
          awayScore: sql`excluded.away_score`,
          status: sql`excluded.status`,
          statusText: sql`excluded.status_text`,
          liveMinute: sql`excluded.live_minute`,
          kickoffAt: sql`excluded.kickoff_at`,
          competitionSlug: sql`excluded.competition_slug`,
          competitionName: sql`excluded.competition_name`,
          competitionLogo: sql`CASE WHEN excluded.competition_logo <> '' THEN excluded.competition_logo ELSE matches.competition_logo END`,
          round: sql`COALESCE(excluded.round, matches.round)`,
          venue: sql`COALESCE(excluded.venue, matches.venue)`,
          referee: sql`COALESCE(excluded.referee, matches.referee)`,
          streamable: sql`excluded.streamable`,
          featuredRank: sql`excluded.featured_rank`,
          heroImage: sql`excluded.hero_image`,
          detailJson: sql`COALESCE(excluded.detail_json, matches.detail_json)`,
          detailSyncedAt: sql`COALESCE(excluded.detail_synced_at, matches.detail_synced_at)`,
          updatedAt: new Date(),
        },
      });
  }
}

async function upsertTeams(
  rows: Array<{
    slug: string;
    name: string;
    shortCode: string;
    logo: string;
    country: string;
    primaryColor: string;
    competitionSlug: string;
    squadJson?: unknown[];
  }>
): Promise<number> {
  let count = 0;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    if (chunk.length === 0) continue;
    await db
      .insert(teams)
      .values(chunk.map((row) => ({ ...row, updatedAt: new Date() })))
      .onConflictDoUpdate({
        target: teams.slug,
        set: {
          name: sql`excluded.name`,
          logo: sql`CASE WHEN excluded.logo <> '' THEN excluded.logo ELSE teams.logo END`,
          squadJson: sql`COALESCE(excluded.squad_json, teams.squad_json)`,
          updatedAt: new Date(),
        },
      });
    count += chunk.length;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Job: standings (leagues, top scorers, knockout brackets)
// ---------------------------------------------------------------------------

async function syncStandings(): Promise<{ competitions: number; teams: number; warnings: string[] }> {
  const warnings: string[] = [];
  const competitionLogos = new Map<string, string>();
  const teamRows = new Map<string, Parameters<typeof upsertTeams>[0][number]>();

  const results = await Promise.allSettled(
    MAJOR_COMPETITIONS.map(async (competition) => {
      const [standings, scorers, bracket] = await Promise.all([
        getStandings(competition.slug),
        getTopScorers(competition.slug, "goals", 20),
        competition.hasBracket ? getTournamentBracket(competition.slug) : Promise.resolve(null),
      ]);
      return { competition, standings, scorers, bracket };
    })
  );

  for (const result of results) {
    if (result.status !== "fulfilled") {
      warnings.push("standings request failed");
      continue;
    }
    const { competition, standings, scorers, bracket } = result.value;
    const logo = standings?.competition_logo ?? "";
    if (logo) competitionLogos.set(competition.slug, logo);

    await db
      .insert(competitions)
      .values({
        slug: competition.slug,
        shortCode: competition.shortCode,
        name: standings?.competition ?? competition.name,
        country: competition.country,
        logo,
        accentColor: competition.accentColor,
        category: competition.category,
        metaText: competition.metaText,
        hasBracket: competition.hasBracket,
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

    if (!standings?.tables?.length) continue;

    await db
      .insert(standingsCache)
      .values({
        competitionSlug: competition.slug,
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

    for (const table of standings.tables) {
      for (const row of table.rows as SportScoreStandingRow[]) {
        if (!row.team_slug || teamRows.has(row.team_slug)) continue;
        teamRows.set(row.team_slug, {
          slug: row.team_slug,
          name: row.team,
          shortCode: makeShortCode(row.team),
          logo: row.team_logo ?? "",
          country: competition.country,
          primaryColor: colorForSlug(row.team_slug),
          competitionSlug: competition.slug,
        });
      }
    }
  }

  const teamsSynced = await upsertTeams(Array.from(teamRows.values()));

  // Competitions that only appear in the match feed still need a row so their
  // pages resolve; they are inserted as "other" and never overwrite known data.
  return { competitions: MAJOR_COMPETITIONS.length, teams: teamsSynced, warnings };
}

// ---------------------------------------------------------------------------
// Job: fixtures + squads (club profiles give both, so they share a job)
// ---------------------------------------------------------------------------

async function syncFixtures(): Promise<{
  matches: MatchRow[];
  teams: number;
  warnings: string[];
  competitionRows: Array<typeof competitions.$inferInsert>;
}> {
  const warnings: string[] = [];
  const matchMap = new Map<string, SportScoreMatchSummary>();
  const teamRows = new Map<string, Parameters<typeof upsertTeams>[0][number]>();

  const profiles = await Promise.allSettled(
    FLAGSHIP_CLUBS.map((slug) => getTeamProfile(slug, 15))
  );

  for (const result of profiles) {
    if (result.status !== "fulfilled" || !result.value) {
      warnings.push("club profile request failed");
      continue;
    }
    const profile = result.value;
    teamRows.set(profile.team.slug, {
      slug: profile.team.slug,
      name: profile.team.name,
      shortCode: makeShortCode(profile.team.name),
      logo: profile.team.logo ?? "",
      country: profile.team.country ?? "",
      primaryColor: colorForSlug(profile.team.slug),
      competitionSlug: profile.matches[0]?.competition_slug ?? "english-premier-league",
      squadJson: profile.squad ?? undefined,
    });

    for (const match of profile.matches) {
      const id = extractMatchIdFromUrl(match.url);
      if (id) matchMap.set(id, match);
    }
  }

  const teamsSynced = await upsertTeams(Array.from(teamRows.values()));

  const competitionRows: Array<typeof competitions.$inferInsert> = [];
  const seen = new Set<string>();
  for (const match of matchMap.values()) {
    if (!match.competition_slug || MAJOR_SLUGS.has(match.competition_slug) || seen.has(match.competition_slug)) {
      continue;
    }
    seen.add(match.competition_slug);
    const name = (match.competition ?? "").toLowerCase();
    competitionRows.push({
      slug: match.competition_slug,
      shortCode: makeShortCode(match.competition),
      name: match.competition,
      country: match.country || "International",
      logo: match.competition_logo ?? "",
      accentColor: colorForSlug(match.competition_slug),
      category: name.includes("women") || name.includes("femenil") || name.includes("u-21") || name.includes("u19")
        ? "Women & Youth"
        : "Lower & Cup",
      metaText: `${match.country || "Global"} football`,
      hasBracket: false,
      updatedAt: new Date(),
    });
  }

  if (competitionRows.length > 0) {
    await db.insert(competitions).values(competitionRows).onConflictDoNothing();
  }

  return {
    matches: Array.from(matchMap.entries()).map(([id, match]) => baseRow(id, match)),
    teams: teamsSynced,
    warnings,
    competitionRows,
  };
}

// ---------------------------------------------------------------------------
// Job: scores (the live ticker)
// ---------------------------------------------------------------------------

function baseRow(id: string, match: SportScoreMatchSummary): MatchRow {
  const status = normalizeStatus(match.status);
  const statusText =
    match.status_text || (status === "finished" ? "FT" : status === "live" ? "LIVE" : "Scheduled");

  return {
    id,
    homeSlug: match.home_slug || makeShortCode(match.home).toLowerCase(),
    homeName: match.home,
    homeShort: makeShortCode(match.home),
    homeLogo: match.home_logo ?? "",
    homeColor: colorForSlug(match.home_slug || match.home),
    awaySlug: match.away_slug || makeShortCode(match.away).toLowerCase(),
    awayName: match.away,
    awayShort: makeShortCode(match.away),
    awayLogo: match.away_logo ?? "",
    awayColor: colorForSlug(match.away_slug || match.away),
    homeScore: parseIntOrNull(match.home_score),
    awayScore: parseIntOrNull(match.away_score),
    status,
    statusText,
    liveMinute: match.live_minute ? String(match.live_minute) : null,
    kickoffAt: new Date(match.time),
    competitionSlug: match.competition_slug || "english-premier-league",
    competitionName: match.competition,
    competitionLogo: match.competition_logo ?? "",
    // Coverage flag from the data provider, not a claim that we hold the rights.
    streamable: match.coverage_mlive !== false,
    featuredRank: rankFor(match),
    heroImage: HERO_IMAGES[Math.abs(hash(id)) % HERO_IMAGES.length],
    updatedAt: new Date(),
  };
}

function hash(value: string): number {
  let result = 0;
  for (let i = 0; i < value.length; i++) {
    result = (result * 31 + value.charCodeAt(i)) >>> 0;
  }
  return result;
}

function applyDetail(row: MatchRow, detail: SportScoreMatchDetail | null): MatchRow {
  if (!detail) return row;
  return {
    ...row,
    round: detail.round ?? null,
    venue: detail.venue ?? null,
    referee: detail.referee ?? null,
    detailJson: detail as unknown as Record<string, unknown>,
    detailSyncedAt: new Date(),
  };
}

async function syncScores(): Promise<{ matches: MatchRow[]; warnings: string[] }> {
  const warnings: string[] = [];
  const feed = await getMatchesFeed(50);
  if (feed.length === 0) warnings.push("match feed returned no rows");

  const matchMap = new Map<string, SportScoreMatchSummary>();
  for (const match of feed) {
    const id = extractMatchIdFromUrl(match.url);
    if (id) matchMap.set(id, match);
  }

  // Refresh full detail only for matches that are actually in play. This is the
  // expensive call, so it is limited and cached per match for five minutes.
  const liveIds = Array.from(matchMap.entries())
    .filter(([, match]) => normalizeStatus(match.status) === "live")
    .map(([id]) => id)
    .slice(0, 12);

  const staleLive = new Set<string>();
  if (liveIds.length > 0) {
    const existing = await db
      .select({ id: matches.id, detailSyncedAt: matches.detailSyncedAt })
      .from(matches)
      .where(inArray(matches.id, liveIds));
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const id of liveIds) {
      const row = existing.find((item) => item.id === id);
      if (!row?.detailSyncedAt || row.detailSyncedAt.getTime() < cutoff) staleLive.add(id);
    }
  }

  const details = new Map<string, SportScoreMatchDetail>();
  const detailResults = await Promise.allSettled(
    Array.from(staleLive).map(async (id) => ({ id, detail: await getMatchDetail(id) }))
  );
  for (const result of detailResults) {
    if (result.status === "fulfilled" && result.value.detail) {
      details.set(result.value.id, result.value.detail);
    }
  }

  const rows = Array.from(matchMap.entries()).map(([id, match]) =>
    applyDetail(baseRow(id, match), details.get(id) ?? null)
  );

  // SportSRC embeds are attached here rather than in the standings job so a
  // stream URL can never be written for a fixture that is not in the feed.
  if (isSportSrcEnabled()) {
    const streams = await fetchSportSrcMatches();
    if (streams.length > 0) {
      const byTitle = new Map(streams.map((stream) => [stream.title.toLowerCase(), stream.id]));
      for (const row of rows) {
        if (row.status !== "live") continue;
        const home = (row.homeName ?? "").toLowerCase().split(" ")[0];
        const away = (row.awayName ?? "").toLowerCase().split(" ")[0];
        const candidateId = byTitle.get(`${home} vs ${away}`) ??
          Array.from(byTitle.entries()).find(([title]) => title.includes(home) && title.includes(away))?.[1];
        if (!candidateId) continue;
        const sources = await fetchSportSrcDetail(candidateId);
        if (sources[0]?.embedUrl) {
          row.streamEmbedUrl = sources[0].embedUrl;
          row.streamSource = `SportSRC (${sources[0].source})`;
        }
      }
    }
  }

  return { matches: rows, warnings };
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

export async function syncFootballData(mode: SyncMode = "full"): Promise<SyncSummary> {
  const started = Date.now();
  const warnings: string[] = [];
  let matchesSynced = 0;
  let competitionsSynced = 0;
  let teamsSynced = 0;

  const budget = await readUpstreamCalls();
  const overBudget = budget.count > upstreamDailyBudget;

  if (overBudget && mode !== "scores") {
    warnings.push("daily upstream budget exhausted; skipped refresh");
  }

  if ((mode === "full" || mode === "standings") && !overBudget) {
    const result = await syncStandings();
    competitionsSynced += result.competitions;
    teamsSynced += result.teams;
    warnings.push(...result.warnings);
  }

  if ((mode === "full" || mode === "fixtures") && !overBudget) {
    const result = await syncFixtures();
    await upsertMatches(result.matches);
    matchesSynced += result.matches.length;
    teamsSynced += result.teams;
    warnings.push(...result.warnings);
  }

  if (mode === "full" || mode === "scores" || mode === "fixtures") {
    const result = await syncScores();
    await upsertMatches(result.matches);
    matchesSynced += result.matches.length;
    warnings.push(...result.warnings);
  }

  const upstreamCalls = takeUpstreamCallCount();
  await recordUpstreamCalls(upstreamCalls);

  const [liveRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(matches)
    .where(eq(matches.status, "live"));
  const [upcomingRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(matches)
    .where(eq(matches.status, "upcoming"));

  const summary: SyncSummary = {
    mode,
    competitionsSynced,
    teamsSynced,
    matchesSynced,
    liveMatches: Number(liveRow?.count ?? 0),
    upcomingMatches: Number(upcomingRow?.count ?? 0),
    upstreamCalls,
    durationMs: Date.now() - started,
    warnings,
    sportSrcConnected: isSportSrcEnabled(),
    syncedAt: new Date().toISOString(),
  };

  return summary;
}

/** Cadence for each job, in milliseconds. */
const CADENCE: Record<SyncJob, number> = {
  scores: 60_000,
  fixtures: 30 * 60_000,
  standings: 6 * 60 * 60_000,
};

/**
 * Decides which jobs are due, then runs them under a lock.
 *
 * Vercel's Hobby plan only allows a daily cron, so this is also called from
 * request handlers via `after()`. That keeps scores fresh on a busy matchday
 * without a paid scheduler, and the lock stops twenty concurrent page loads from
 * firing twenty syncs.
 */
export async function runScheduledSync(trigger: "cron" | "request" | "manual"): Promise<{
  ran: SyncJob[];
  skipped: SyncJob[];
  summaries: SyncSummary[];
}> {
  const states = await readAllSyncStates();
  const due: SyncJob[] = [];

  for (const state of states) {
    if (ageMs(state) >= CADENCE[state.job]) due.push(state.job);
  }

  const ran: SyncJob[] = [];
  const skipped: SyncJob[] = [];
  const summaries: SyncSummary[] = [];

  // Run the cheapest, most time-sensitive job first so a slow standings call
  // never delays the score refresh.
  const order: SyncJob[] = ["scores", "fixtures", "standings"];
  const queue = order.filter((job) => due.includes(job));
  skipped.push(...order.filter((job) => !due.includes(job)));

  for (const job of queue) {
    const lockName = `sync:${job}`;
    const acquired = await acquireLock(lockName, 120);
    if (!acquired) {
      skipped.push(job);
      continue;
    }

    const startedAt = new Date().toISOString();
    const previous = states.find((state) => state.job === job);
    try {
      const summary = await syncFootballData(job);
      ran.push(job);
      summaries.push(summary);
      await writeSyncState({
        job,
        lastStartedAt: startedAt,
        lastFinishedAt: new Date().toISOString(),
        lastDurationMs: summary.durationMs,
        lastStatus: summary.warnings.length > 0 ? "partial" : "ok",
        lastError: summary.warnings[0] ?? null,
        liveMatches: summary.liveMatches,
        upcomingMatches: summary.upcomingMatches,
        matchesSynced: summary.matchesSynced,
        upstreamCalls: summary.upstreamCalls,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sync failed";
      console.error(`[sync] ${job} failed:`, message);
      await writeSyncState({
        job,
        lastStartedAt: startedAt,
        lastFinishedAt: new Date().toISOString(),
        lastDurationMs: Date.now() - new Date(startedAt).getTime(),
        lastStatus: "error",
        lastError: message,
        liveMatches: previous?.liveMatches ?? 0,
        upcomingMatches: previous?.upcomingMatches ?? 0,
        matchesSynced: previous?.matchesSynced ?? 0,
        upstreamCalls: takeUpstreamCallCount(),
      });
    } finally {
      await releaseLock(lockName);
    }
  }

  if (trigger !== "cron" && ran.length === 0 && skipped.length > 0) {
    // Nothing to do — the caller can stay silent.
  }

  return { ran, skipped, summaries };
}
