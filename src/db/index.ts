import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "./schema";

const DEFAULT_LOCAL_URL = "postgresql://touchline:touchline_dev@localhost:5432/touchline";

export type DatabaseDriver = "neon" | "postgres";

export function resolveDatabaseDriver(): DatabaseDriver {
  const configured = (process.env.DATABASE_DRIVER ?? "auto").toLowerCase().trim();
  const url = process.env.DATABASE_URL ?? DEFAULT_LOCAL_URL;

  if (configured === "neon") return "neon";
  if (configured === "postgres" || configured === "pg") return "postgres";

  if (url.includes("neon.tech") || url.includes("neon.build")) {
    return "neon";
  }
  return "postgres";
}

function createDatabaseClient(): NodePgDatabase<typeof schema> {
  const url = process.env.DATABASE_URL ?? DEFAULT_LOCAL_URL;
  const driver = resolveDatabaseDriver();

  if (driver === "neon") {
    const client = neon(url);
    return drizzleNeon(client, { schema }) as unknown as NodePgDatabase<typeof schema>;
  }

  const globalForPg = globalThis as unknown as { __touchlinePool?: Pool };
  if (!globalForPg.__touchlinePool) {
    globalForPg.__touchlinePool = new Pool({
      connectionString: url,
      max: 12,
      idleTimeoutMillis: 30_000,
    });
  }
  return drizzlePg(globalForPg.__touchlinePool, { schema });
}

export const db = createDatabaseClient();

export function getDatabaseMode() {
  const driver = resolveDatabaseDriver();
  const url = process.env.DATABASE_URL ?? DEFAULT_LOCAL_URL;
  return {
    driver,
    label: driver === "neon" ? "Neon Serverless Postgres" : "PostgreSQL (node-postgres)",
    host: url.replace(/^postgres(?:ql)?:\/\/[^@]+@/, "").split("/")[0] ?? "localhost:5432",
  };
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    return { ok: true, latencyMs: Date.now() - start };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : "Database check failed",
    };
  }
}
