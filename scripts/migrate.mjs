#!/usr/bin/env node
/**
 * Idempotent SQL migration runner.
 *
 * Every file in ./drizzle is applied once, in filename order, and recorded in
 * the `_migrations` table. The SQL itself is written with IF NOT EXISTS guards
 * so it is also safe to re-run against a database that was previously managed
 * with `drizzle-kit push`.
 *
 * Usage:
 *   node scripts/migrate.mjs            # apply pending migrations
 *   node scripts/migrate.mjs --dry-run  # list what would run
 *
 * Env:
 *   DATABASE_URL   required
 *   MIGRATE_SOFT_FAIL=1  exit 0 even when the database is unreachable
 *                        (used by the Vercel build so a Neon hiccup does not
 *                        block a deploy; the app degrades gracefully)
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "drizzle");
const dryRun = process.argv.includes("--dry-run");
const softFail = process.env.MIGRATE_SOFT_FAIL === "1";

function normalizeUrl(raw) {
  // `channel_binding` is a libpq-only startup parameter that node-postgres
  // rejects. Neon adds it to copy-pasted connection strings, so strip it.
  const url = new URL(raw);
  url.searchParams.delete("channel_binding");
  if (!url.searchParams.has("sslmode") && !/localhost|127\.0\.0\.1/.test(url.hostname)) {
    url.searchParams.set("sslmode", "require");
  }
  return url.toString();
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.warn("[migrate] DATABASE_URL is not set — skipping migrations.");
    return;
  }

  const files = (await readdir(migrationsDir))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  if (dryRun) {
    console.log(`[migrate] ${files.length} migration file(s): ${files.join(", ")}`);
    return;
  }

  const client = new Client({
    connectionString: normalizeUrl(databaseUrl),
    connectionTimeoutMillis: 15_000,
    application_name: "touchline-migrate",
  });

  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_migrations" (
        "name" text PRIMARY KEY,
        "applied_at" timestamp NOT NULL DEFAULT now()
      )
    `);

    const { rows } = await client.query('SELECT "name" FROM "_migrations"');
    const applied = new Set(rows.map((row) => row.name));

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(join(migrationsDir, file), "utf8");
      process.stdout.write(`[migrate] applying ${file} ... `);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query('INSERT INTO "_migrations" ("name") VALUES ($1)', [file]);
        await client.query("COMMIT");
        count += 1;
        console.log("ok");
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`${file} failed: ${error.message}`);
      }
    }

    console.log(
      count === 0
        ? "[migrate] database is up to date."
        : `[migrate] applied ${count} migration(s).`
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`[migrate] ${error.message}`);
  if (softFail) {
    console.warn("[migrate] continuing because MIGRATE_SOFT_FAIL=1.");
    process.exit(0);
  }
  process.exit(1);
});
