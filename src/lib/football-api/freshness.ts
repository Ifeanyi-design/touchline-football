import { after } from "next/server";
import { runScheduledSync } from "./sync";

/**
 * Per-instance throttle. The authoritative cadence lives in the sync scheduler;
 * this only avoids re-reading the state rows on every single request.
 */
let lastCheck = 0;
const CHECK_INTERVAL_MS = 30_000;

/**
 * Refreshes football data after the response has been sent.
 *
 * Vercel's Hobby plan limits cron jobs to once a day, which is far too slow for
 * live scores. Running the scheduler in `after()` means the first visitor after
 * a staleness window pays nothing in latency — the sync happens once the page is
 * already on its way — while the database lock stops concurrent requests from
 * stacking up work.
 */
export function ensureFreshData(): void {
  if (Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
  lastCheck = Date.now();

  try {
    after(async () => {
      try {
        await runScheduledSync("request");
      } catch (error) {
        console.error("[freshness] background sync failed:", error instanceof Error ? error.message : error);
      }
    });
  } catch {
    // Called outside a request scope (for example during a build). Nothing to do.
  }
}
