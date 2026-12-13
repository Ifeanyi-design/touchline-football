// Optional SportSRC v3 client for third-party live stream embeds
// Enabled only when SPORTSRC_API_KEY is set in the environment.
// Docs: https://sportsrc.org/docs/

export interface SportSrcSource {
  id: string;
  streamNo: number;
  embedUrl: string;
  source: string;
  hd?: boolean;
  language?: string;
}

export interface SportSrcMatch {
  id: string;
  title: string;
  timestamp: number;
  status: string;
  status_detail?: string;
  teams: {
    home: { name: string; code?: string; badge?: string };
    away: { name: string; code?: string; badge?: string };
  };
  score?: { home?: number; away?: number };
}

const SPORTSRC_BASE = "https://api.sportsrc.org/v3/";

export function isSportSrcEnabled(): boolean {
  return Boolean(process.env.SPORTSRC_API_KEY?.trim());
}

export async function fetchSportSrcMatches(): Promise<SportSrcMatch[]> {
  const apiKey = process.env.SPORTSRC_API_KEY?.trim();
  if (!apiKey) return [];

  try {
    const res = await fetch(`${SPORTSRC_BASE}?type=matches&sport=football`, {
      headers: { "X-API-KEY": apiKey },
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: Array<{ matches?: SportSrcMatch[] }>;
    };
    if (!json.success || !Array.isArray(json.data)) return [];
    return json.data.flatMap((group) => group.matches ?? []);
  } catch {
    return [];
  }
}

export async function fetchSportSrcDetail(matchId: string): Promise<SportSrcSource[]> {
  const apiKey = process.env.SPORTSRC_API_KEY?.trim();
  if (!apiKey) return [];

  try {
    const res = await fetch(
      `${SPORTSRC_BASE}?type=detail&id=${encodeURIComponent(matchId)}`,
      {
        headers: { "X-API-KEY": apiKey },
        next: { revalidate: 60 },
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      success?: boolean;
      data?: { sources?: SportSrcSource[] };
    };
    return json.data?.sources ?? [];
  } catch {
    return [];
  }
}
