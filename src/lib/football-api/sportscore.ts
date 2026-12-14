// SportScore Free Sports Data API Client (~10,000 req/24h/IP, zero API key required)
// Docs: https://sportscore.com/developers/

const SPORTSCORE_BASE = (process.env.SPORTSCORE_BASE_URL ?? "https://sportscore.com").replace(/\/$/, "");
const APP_SRC = process.env.SPORTSCORE_APP_SRC ?? "touchline";

export interface SportScoreMatchSummary {
  home: string;
  away: string;
  home_logo: string;
  away_logo: string;
  home_score: string | number | null;
  away_score: string | number | null;
  status: string; // 'live' | 'upcoming' | 'finished' | etc.
  status_text: string;
  coverage_mlive?: boolean;
  live_minute?: number | string | null;
  time: string;
  competition: string;
  competition_logo: string;
  url: string;
  home_slug: string;
  away_slug: string;
  competition_slug: string;
  competition_popular?: boolean;
  country?: string;
  country_slug?: string;
  country_logo?: string;
}

export interface SportScoreIncident {
  time: number;
  type: string;
  type_id?: number;
  side: "home" | "away";
  player?: string;
  assist?: string;
  is_goal?: boolean;
  is_card?: boolean;
  home_score?: number;
  away_score?: number;
  slug?: string;
}

export interface SportScoreLineupPlayer {
  name: string;
  slug?: string;
  logo?: string;
  number?: number | string;
  position?: string;
  captain?: boolean;
  rating?: string | number;
  stats?: Record<string, unknown>;
}

export interface SportScoreMatchDetail extends SportScoreMatchSummary {
  id: string;
  round?: string;
  venue?: string;
  venue_city?: string;
  referee?: string;
  incidents?: SportScoreIncident[];
  stats?: Array<{
    name?: string;
    label?: string;
    home?: string | number;
    away?: string | number;
  }>;
  lineups?: {
    home_formation?: string;
    away_formation?: string;
    home_coach?: string | null;
    away_coach?: string | null;
    confirmed?: boolean;
    home_xi?: SportScoreLineupPlayer[];
    away_xi?: SportScoreLineupPlayer[];
    home_subs?: SportScoreLineupPlayer[];
    away_subs?: SportScoreLineupPlayer[];
  };
  home_ht_score?: number | null;
  away_ht_score?: number | null;
  odds?: {
    markets?: Array<{
      key: string;
      label: string;
      rows: Array<{ company: string; home: number; draw: number; away: number }>;
    }>;
  };
  tracker?: { id: string; profile?: string; sport?: string };
}

export interface SportScoreStandingRow {
  pos: number;
  team: string;
  team_logo: string;
  team_slug: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  promo_color?: string;
  promo_name?: string;
  form?: string;
}

export interface SportScoreStandingsResponse {
  sport: string;
  competition: string;
  competition_logo: string;
  competition_slug: string;
  tables: Array<{
    group: string;
    rows: SportScoreStandingRow[];
  }>;
  season_stats?: Record<string, unknown>;
}

export interface SportScoreTopScorer {
  rank: number;
  player: string;
  player_logo: string;
  player_slug: string;
  team: string;
  team_logo: string;
  team_slug: string;
  goals: number;
  assists: number;
  matches: number;
  rating?: number;
  minutes?: number;
}

export interface SportScoreTeamResponse {
  sport: string;
  team: {
    name: string;
    logo: string;
    slug: string;
    country?: string;
    country_logo?: string;
  };
  squad: Array<{
    name: string;
    slug: string;
    logo: string;
    position: string;
    position_code?: string;
    country?: string;
    country_logo?: string;
    age?: number;
    height_cm?: number;
  }>;
  matches: SportScoreMatchSummary[];
}

export interface SportScorePlayerResponse {
  sport: string;
  player: {
    name: string;
    logo: string;
    slug: string;
    country?: string;
    position?: string;
    age?: number;
    height_cm?: number;
    foot?: string;
    shirt_number?: number;
    team?: string;
    team_slug?: string;
  };
  stats?: Record<string, unknown> | null;
  season_stats?: Record<string, unknown> | null;
}

export interface SportScoreBracketResponse {
  sport: string;
  competition: string;
  competition_logo: string;
  rounds: Array<{
    name: string;
    abbr: string;
    matchups: Array<{
      home: string;
      home_logo: string;
      home_slug: string;
      away: string;
      away_logo: string;
      away_slug: string;
      home_score?: number | null;
      away_score?: number | null;
      winner?: string;
    }>;
  }>;
}

export const MAJOR_COMPETITIONS: Array<{
  slug: string;
  shortCode: string;
  name: string;
  country: string;
  category: string;
  accentColor: string;
  metaText: string;
  hasBracket: boolean;
}> = [
  {
    slug: "english-premier-league",
    shortCode: "EPL",
    name: "English Premier League",
    country: "England",
    category: "Domestic League",
    accentColor: "#C8F23C",
    metaText: "20 clubs · England",
    hasBracket: false,
  },
  {
    slug: "uefa-champions-league",
    shortCode: "UCL",
    name: "UEFA Champions League",
    country: "Europe",
    category: "Continental Cup",
    accentColor: "#6FB7FF",
    metaText: "36 clubs · Europe",
    hasBracket: true,
  },
  {
    slug: "spanish-la-liga",
    shortCode: "LAL",
    name: "Spanish La Liga",
    country: "Spain",
    category: "Domestic League",
    accentColor: "#FFC857",
    metaText: "20 clubs · Spain",
    hasBracket: false,
  },
  {
    slug: "italian-serie-a",
    shortCode: "SEA",
    name: "Italian Serie A",
    country: "Italy",
    category: "Domestic League",
    accentColor: "#9BE3C4",
    metaText: "20 clubs · Italy",
    hasBracket: false,
  },
  {
    slug: "bundesliga",
    shortCode: "BUN",
    name: "Bundesliga",
    country: "Germany",
    category: "Domestic League",
    accentColor: "#FF6B4A",
    metaText: "18 clubs · Germany",
    hasBracket: false,
  },
  {
    slug: "french-ligue-1",
    shortCode: "L1",
    name: "French Ligue 1",
    country: "France",
    category: "Domestic League",
    accentColor: "#D3B8FF",
    metaText: "18 clubs · France",
    hasBracket: false,
  },
  {
    slug: "uefa-europa-league",
    shortCode: "UEL",
    name: "UEFA Europa League",
    country: "Europe",
    category: "Continental Cup",
    accentColor: "#FF9C85",
    metaText: "36 clubs · Europe",
    hasBracket: true,
  },
  {
    slug: "caf-champions-league",
    shortCode: "CAF",
    name: "CAF Champions League",
    country: "Africa",
    category: "Continental Cup",
    accentColor: "#C8F23C",
    metaText: "16 clubs · Africa",
    hasBracket: true,
  },
];

// Simple in-memory TTL cache to stay well under SportScore burst recommendations
const cache = new Map<string, { expiresAt: number; value: unknown }>();

/**
 * Counts real network calls (cache hits are free) so the scheduler can budget
 * against the free tier instead of discovering the limit by being blocked.
 */
let upstreamCalls = 0;

export function takeUpstreamCallCount(): number {
  const value = upstreamCalls;
  upstreamCalls = 0;
  return value;
}

async function fetchJson<T>(path: string, ttlSeconds = 60): Promise<T | null> {
  const sep = path.includes("?") ? "&" : "?";
  const url = `${SPORTSCORE_BASE}${path}${sep}src=${encodeURIComponent(APP_SRC)}`;
  const cached = cache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value as T;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    upstreamCalls += 1;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Touchline-Football-Platform/1.0",
        Accept: "application/json",
      },
      next: { revalidate: ttlSeconds },
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as T & { error?: string };
    if (data && typeof data === "object" && "error" in data && data.error) {
      return null;
    }
    cache.set(url, { expiresAt: Date.now() + ttlSeconds * 1000, value: data });
    return data;
  } catch {
    return null;
  }
}

export function extractMatchIdFromUrl(url: string): string {
  const parts = url.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? url.replace(/[^a-zA-Z0-9_-]/g, "");
}

export function makeShortCode(name: string): string {
  const cleaned = name
    .replace(/\b(FC|AFC|CF|SC|AC|AS|SV|CSD|CD|FK|IF|Real|Club|United|City)\b/gi, "")
    .trim();
  const source = cleaned.length >= 3 ? cleaned : name;
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0].slice(0, 2) + words[1].slice(0, 1)).toUpperCase();
  }
  return source.slice(0, 3).toUpperCase();
}

export async function getMatchesFeed(limit = 50): Promise<SportScoreMatchSummary[]> {
  const data = await fetchJson<{ matches?: SportScoreMatchSummary[] }>(
    `/api/widget/matches/?sport=football&limit=${limit}`,
    60
  );
  return data?.matches ?? [];
}

export async function getMatchDetail(id: string): Promise<SportScoreMatchDetail | null> {
  const data = await fetchJson<{ match?: SportScoreMatchDetail }>(
    `/api/widget/match/?sport=football&id=${encodeURIComponent(id)}`,
    60
  );
  return data?.match ?? null;
}

export async function getStandings(slug: string): Promise<SportScoreStandingsResponse | null> {
  return fetchJson<SportScoreStandingsResponse>(
    `/api/widget/standings/?sport=football&slug=${encodeURIComponent(slug)}`,
    300
  );
}

export async function getTopScorers(
  slug: string,
  stat: "goals" | "assists" = "goals",
  limit = 20
): Promise<SportScoreTopScorer[]> {
  const data = await fetchJson<{ scorers?: SportScoreTopScorer[] }>(
    `/api/widget/topscorers/?sport=football&slug=${encodeURIComponent(slug)}&stat=${stat}&limit=${limit}`,
    300
  );
  return data?.scorers ?? [];
}

export async function getTeamProfile(slug: string, limit = 15): Promise<SportScoreTeamResponse | null> {
  return fetchJson<SportScoreTeamResponse>(
    `/api/widget/team/?sport=football&slug=${encodeURIComponent(slug)}&limit=${limit}`,
    180
  );
}

export async function getPlayerProfile(slug: string): Promise<SportScorePlayerResponse | null> {
  return fetchJson<SportScorePlayerResponse>(
    `/api/widget/player/?sport=football&slug=${encodeURIComponent(slug)}`,
    300
  );
}

export async function getTournamentBracket(slug: string): Promise<SportScoreBracketResponse | null> {
  return fetchJson<SportScoreBracketResponse>(
    `/api/widget/bracket/?sport=football&slug=${encodeURIComponent(slug)}`,
    300
  );
}
