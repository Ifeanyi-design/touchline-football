-- Touchline hardening migration.
-- Idempotent and additive: safe to run against an existing production database.
-- Applied automatically by `npm run db:migrate` and by the Vercel build step.

-- ---------------------------------------------------------------------------
-- 1. Coordination tables (job locks, sync state, rate limiting)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "app_kv" (
  "key" text PRIMARY KEY,
  "value" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "rate_limits" (
  "key" text PRIMARY KEY,
  "count" integer NOT NULL DEFAULT 0,
  "expires_at" timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS "rate_limits_expiry_idx" ON "rate_limits" ("expires_at");

-- ---------------------------------------------------------------------------
-- 2. Query indexes for the hot read paths
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS "sessions_user_idx" ON "sessions" ("user_id", "expires_at");

CREATE INDEX IF NOT EXISTS "matches_status_kickoff_idx" ON "matches" ("status", "kickoff_at");
CREATE INDEX IF NOT EXISTS "matches_kickoff_idx" ON "matches" ("kickoff_at");
CREATE INDEX IF NOT EXISTS "matches_competition_kickoff_idx" ON "matches" ("competition_slug", "kickoff_at");
CREATE INDEX IF NOT EXISTS "matches_featured_idx" ON "matches" ("featured_rank");

CREATE INDEX IF NOT EXISTS "chat_messages_match_idx" ON "chat_messages" ("match_id", "created_at");
CREATE INDEX IF NOT EXISTS "article_comments_slug_idx" ON "article_comments" ("article_slug", "created_at");
CREATE INDEX IF NOT EXISTS "notifications_user_idx" ON "notifications" ("user_id", "is_read", "created_at");
CREATE INDEX IF NOT EXISTS "reports_status_idx" ON "reports" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "library_items_user_idx" ON "library_items" ("user_id", "kind", "created_at");

-- ---------------------------------------------------------------------------
-- 3. Stream telemetry is no longer invented: null means "not reported"
-- ---------------------------------------------------------------------------

ALTER TABLE "matches" ALTER COLUMN "stream_health" DROP NOT NULL;
ALTER TABLE "matches" ALTER COLUMN "stream_health" DROP DEFAULT;
ALTER TABLE "matches" ALTER COLUMN "bitrate_mbps" DROP NOT NULL;
ALTER TABLE "matches" ALTER COLUMN "bitrate_mbps" DROP DEFAULT;

ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "detail_synced_at" timestamp;

-- Clear values that were generated from array indexes rather than measured.
UPDATE "matches" SET "stream_health" = NULL WHERE "stream_health" IN ('Good', 'Weak signal');
UPDATE "matches" SET "bitrate_mbps" = NULL WHERE "bitrate_mbps" IN ('4.8 Mbps', '1.9 Mbps');
UPDATE "matches" SET "viewers_count" = 0 WHERE "viewers_count" IN (6400, 9100, 4600, 8000, 12400);

-- Deduplicate library items before enforcing uniqueness.
DELETE FROM "library_items" a
  USING "library_items" b
  WHERE a.id > b.id
    AND a."user_id" = b."user_id"
    AND a."kind" = b."kind"
    AND a."target_id" = b."target_id";

CREATE UNIQUE INDEX IF NOT EXISTS "library_items_unique_idx"
  ON "library_items" ("user_id", "kind", "target_id");
