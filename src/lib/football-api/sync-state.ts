import { sql } from "drizzle-orm";
import { db } from "@/db";

export type SyncJob = "scores" | "fixtures" | "standings";

export interface SyncState {
  job: SyncJob;
  lastStartedAt: string | null;
  lastFinishedAt: string | null;
  lastDurationMs: number | null;
  lastStatus: "ok" | "partial" | "error" | null;
  lastError: string | null;
  liveMatches: number;
  upcomingMatches: number;
  matchesSynced: number;
  upstreamCalls: number;
}

const EMPTY: SyncState = {
  job: "scores",
  lastStartedAt: null,
  lastFinishedAt: null,
  lastDurationMs: null,
  lastStatus: null,
  lastError: null,
  liveMatches: 0,
  upcomingMatches: 0,
  matchesSynced: 0,
  upstreamCalls: 0,
};

function keyFor(job: SyncJob) {
  return `sync_state:${job}`;
}

export async function readSyncState(job: SyncJob): Promise<SyncState> {
  try {
    const result = await db.execute<{ value: Record<string, unknown> }>(
      sql`SELECT value FROM app_kv WHERE key = ${keyFor(job)} LIMIT 1`
    );
    const value = result.rows[0]?.value;
    if (!value) return { ...EMPTY, job };
    return { ...EMPTY, ...(value as Partial<SyncState>), job };
  } catch {
    return { ...EMPTY, job };
  }
}

export async function readAllSyncStates(): Promise<SyncState[]> {
  const jobs: SyncJob[] = ["scores", "fixtures", "standings"];
  return Promise.all(jobs.map(readSyncState));
}

export async function writeSyncState(state: SyncState): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO app_kv (key, value, updated_at)
      VALUES (${keyFor(state.job)}, ${JSON.stringify(state)}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()
    `);
  } catch (error) {
    console.warn("[sync-state] could not persist state:", error instanceof Error ? error.message : error);
  }
}

/** Milliseconds since the last successful run of a job, or Infinity if never. */
export function ageMs(state: SyncState): number {
  if (!state.lastFinishedAt) return Number.POSITIVE_INFINITY;
  const finished = new Date(state.lastFinishedAt).getTime();
  if (Number.isNaN(finished)) return Number.POSITIVE_INFINITY;
  return Date.now() - finished;
}

/**
 * Acquires a named lock stored in the database.
 *
 * Postgres advisory locks are session scoped, and the Neon HTTP driver opens a
 * new connection per query, so a lock acquired that way would be released
 * immediately. A row with an expiry works identically on both drivers and
 * self-heals if a function dies mid-run.
 */
export async function acquireLock(name: string, ttlSeconds: number): Promise<boolean> {
  try {
    const result = await db.execute<{ name: string }>(sql`
      INSERT INTO app_kv (key, value, updated_at)
      VALUES (
        ${`lock:${name}`},
        ${JSON.stringify({ until: new Date(Date.now() + ttlSeconds * 1000).toISOString() })}::jsonb,
        now()
      )
      ON CONFLICT (key) DO UPDATE
        SET value = excluded.value, updated_at = now()
        WHERE (app_kv.value ->> 'until')::timestamptz < now()
      RETURNING key AS name
    `);
    return result.rows.length > 0;
  } catch (error) {
    // If the lock table is unavailable we let the work proceed rather than
    // silently stopping all data refreshes.
    console.warn("[lock] unavailable, proceeding without lock:", error instanceof Error ? error.message : error);
    return true;
  }
}

export async function releaseLock(name: string): Promise<void> {
  try {
    await db.execute(
      sql`UPDATE app_kv SET value = ${JSON.stringify({ until: new Date(0).toISOString() })}::jsonb WHERE key = ${`lock:${name}`}`
    );
  } catch {
    // Lock will expire on its own.
  }
}

/**
 * Tracks how many upstream calls have been made today so the scheduler can stay
 * inside the free-tier quota instead of discovering the limit by being blocked.
 */
export async function recordUpstreamCalls(count: number): Promise<void> {
  if (count <= 0) return;
  try {
    await db.execute(sql`
      INSERT INTO app_kv (key, value, updated_at)
      VALUES (${"upstream:calls"}, ${JSON.stringify({ date: new Date().toISOString().slice(0, 10), count })}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET
        value = CASE
          WHEN app_kv.value ->> 'date' = ${new Date().toISOString().slice(0, 10)}
            THEN jsonb_set(app_kv.value, '{count}', to_jsonb(COALESCE((app_kv.value ->> 'count')::int, 0) + ${count}))
          ELSE ${JSON.stringify({ date: new Date().toISOString().slice(0, 10), count })}::jsonb
        END,
        updated_at = now()
    `);
  } catch {
    // Budget tracking is advisory; a failure must not stop a sync.
  }
}

export async function readUpstreamCalls(): Promise<{ date: string; count: number }> {
  try {
    const result = await db.execute<{ value: { date?: string; count?: number } }>(
      sql`SELECT value FROM app_kv WHERE key = 'upstream:calls' LIMIT 1`
    );
    const value = result.rows[0]?.value ?? {};
    const today = new Date().toISOString().slice(0, 10);
    if (value.date !== today) return { date: today, count: 0 };
    return { date: today, count: Number(value.count ?? 0) };
  } catch {
    return { date: new Date().toISOString().slice(0, 10), count: 0 };
  }
}
