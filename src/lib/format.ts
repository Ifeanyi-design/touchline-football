/**
 * Shared formatting helpers.
 *
 * Times are rendered in West Africa Time everywhere. Before this existed the
 * fixtures list used WAT, the match preview printed GMT and the countdown rolled
 * its own maths, so the same kick-off could appear as three different times.
 */

export const APP_TIME_ZONE = "Africa/Lagos";
export const APP_TIME_LABEL = "WAT";

export function formatTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: APP_TIME_ZONE,
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: APP_TIME_ZONE,
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function formatDateTime(date: Date | string): string {
  return `${formatDate(date)} · ${formatTime(date)} ${APP_TIME_LABEL}`;
}

/** `YYYY-MM-DD` in the app time zone, used as the grouping key for fixtures. */
export function dateKey(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: APP_TIME_ZONE,
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function relativeDayLabel(key: string): string {
  const today = todayKey();
  if (key === today) return "Today";

  const tomorrow = new Date(Date.now() + 86_400_000);
  if (key === dateKey(tomorrow)) return "Tomorrow";

  const yesterday = new Date(Date.now() - 86_400_000);
  if (key === dateKey(yesterday)) return "Yesterday";

  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the target has passed. */
  elapsed: boolean;
}

/**
 * Splits the gap to a kick-off into calendar parts.
 *
 * The previous implementation divided total milliseconds by an hour and printed
 * the result directly, so a match two days away read "1152:16:13".
 */
export function countdownTo(target: Date | string, now: number = Date.now()): CountdownParts {
  const targetMs = typeof target === "string" ? new Date(target).getTime() : target.getTime();
  const diff = targetMs - now;
  const elapsed = diff <= 0;
  const total = Math.max(0, diff);

  return {
    days: Math.floor(total / 86_400_000),
    hours: Math.floor((total % 86_400_000) / 3_600_000),
    minutes: Math.floor((total % 3_600_000) / 60_000),
    seconds: Math.floor((total % 60_000) / 1000),
    elapsed,
  };
}

export function formatCountdown(parts: CountdownParts): string {
  if (parts.elapsed) return "Any moment now";
  const pad = (value: number) => String(value).padStart(2, "0");
  if (parts.days > 0) {
    return `${parts.days}d ${pad(parts.hours)}h ${pad(parts.minutes)}m`;
  }
  if (parts.hours > 0) {
    return `${parts.hours}h ${pad(parts.minutes)}m ${pad(parts.seconds)}s`;
  }
  return `${parts.minutes}m ${pad(parts.seconds)}s`;
}

/**
 * Competition names are long ("English Premier League", "Chinese Hong Kong
 * Premier League"). Chips need something that fits on one line without cutting a
 * word in half.
 */
export function shortCompetitionName(name: string): string {
  const known: Record<string, string> = {
    "english premier league": "Premier League",
    "uefa champions league": "Champions League",
    "uefa europa league": "Europa League",
    "uefa europa conference league": "Conference League",
    "spanish la liga": "La Liga",
    "italian serie a": "Serie A",
    "german bundesliga": "Bundesliga",
    "french ligue 1": "Ligue 1",
    "caf champions league": "CAF Champions League",
    "caf confederation cup": "CAF Confederation Cup",
    "saudi pro league": "Saudi Pro League",
    "usa major league soccer": "MLS",
    "mexico liga mx": "Liga MX",
    "japanese j1 league": "J1 League",
    "jleague u-21": "J-League U21",
  };
  const key = name.trim().toLowerCase();
  if (known[key]) return known[key];

  const words = name.trim().split(/\s+/);
  if (words.length <= 2) return name.trim();
  // Drop filler adjectives before truncating, so "Chinese Hong Kong Premier
  // League" becomes "Hong Kong Premier League" rather than "Chinese Hong".
  const filler = new Set(["english", "spanish", "italian", "german", "french", "chinese"]);
  const trimmed = words.filter((word) => !filler.has(word.toLowerCase()));
  return (trimmed.length > 0 ? trimmed : words).join(" ");
}

export type IncidentKind = "goal" | "own-goal" | "penalty" | "yellow" | "red" | "sub" | "var" | "other";

export interface IncidentMeta {
  kind: IncidentKind;
  code: string;
  label: string;
  color: string;
}

/** Maps the provider's free-text incident type onto a small, consistent set. */
export function incidentMeta(type: string, isGoal?: boolean, isCard?: boolean): IncidentMeta {
  const value = (type ?? "").toLowerCase();

  if (value.includes("own goal")) {
    return { kind: "own-goal", code: "OG", label: "Own goal", color: "var(--coral)" };
  }
  if (value.includes("penalty") && (isGoal || value.includes("goal"))) {
    return { kind: "penalty", code: "P", label: "Penalty", color: "var(--lime)" };
  }
  if (isGoal || value.includes("goal")) {
    return { kind: "goal", code: "G", label: "Goal", color: "var(--lime)" };
  }
  if (value.includes("red") || value.includes("second yellow")) {
    return { kind: "red", code: "R", label: "Red card", color: "var(--coral)" };
  }
  if (isCard || value.includes("yellow")) {
    return { kind: "yellow", code: "Y", label: "Yellow card", color: "var(--gold)" };
  }
  if (value.includes("sub")) {
    return { kind: "sub", code: "SUB", label: "Substitution", color: "var(--sky)" };
  }
  if (value.includes("var")) {
    return { kind: "var", code: "VAR", label: "VAR", color: "var(--lavender)" };
  }
  return { kind: "other", code: "•", label: type || "Event", color: "var(--text-subtle)" };
}

/** Collapses duplicate provider rows (same minute, type and player). */
export function dedupeIncidents<T extends { time: number; type: string; player?: string; side: string }>(
  incidents: T[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const incident of incidents) {
    const key = `${incident.time}|${incident.type}|${incident.player ?? ""}|${incident.side}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(incident);
  }
  return result;
}
