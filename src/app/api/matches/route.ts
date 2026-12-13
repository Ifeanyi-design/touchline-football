import { NextResponse } from "next/server";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { matches } from "@/db/schema";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const competition = searchParams.get("competition");
    const date = searchParams.get("date");
    const streamable = searchParams.get("streamable");
    const limit = Math.min(Number(searchParams.get("limit") ?? 60) || 60, 150);

    const filters = [];
    if (status && ["live", "upcoming", "finished"].includes(status)) {
      filters.push(eq(matches.status, status));
    }
    if (competition && competition !== "all") {
      filters.push(eq(matches.competitionSlug, competition));
    }
    if (streamable === "true") {
      filters.push(eq(matches.streamable, true));
    }
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const start = new Date(`${date}T00:00:00.000Z`);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      filters.push(gte(matches.kickoffAt, start));
      filters.push(lt(matches.kickoffAt, end));
    }

    const rows = await db
      .select()
      .from(matches)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(asc(matches.featuredRank), asc(matches.kickoffAt))
      .limit(limit);

    return NextResponse.json({ matches: rows, total: rows.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load matches" },
      { status: 500 }
    );
  }
}
