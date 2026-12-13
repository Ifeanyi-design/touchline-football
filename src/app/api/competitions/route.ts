import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { competitions, matches } from "@/db/schema";

export async function GET() {
  const [comps, liveMatches] = await Promise.all([
    db.select().from(competitions).orderBy(asc(competitions.name)),
    db.select().from(matches).where(eq(matches.status, "live")),
  ]);

  const liveCounts = new Map<string, number>();
  for (const m of liveMatches) {
    liveCounts.set(
      m.competitionSlug,
      (liveCounts.get(m.competitionSlug) ?? 0) + 1
    );
  }

  return NextResponse.json({
    competitions: comps.map((c) => ({
      ...c,
      liveCount: liveCounts.get(c.slug) ?? 0,
    })),
  });
}
