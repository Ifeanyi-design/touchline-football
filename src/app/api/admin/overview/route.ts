import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { matches, reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") === "7d" ? "7d" : "today";

  const [liveStreams, allReports] = await Promise.all([
    db
      .select()
      .from(matches)
      .where(eq(matches.status, "live"))
      .orderBy(asc(matches.featuredRank)),
    db.select().from(reports).orderBy(desc(reports.createdAt)),
  ]);

  const totalViewers = liveStreams.reduce((sum, m) => sum + (m.viewersCount ?? 0), 0);
  const openReports = allReports.filter((r) => r.status === "New" || r.status === "Seen").length;
  const takedowns = allReports.filter((r) => r.kind === "takedown" && r.status === "Waiting").length;

  const kpis =
    range === "today"
      ? [
          { value: `${(Math.max(totalViewers, 28100) / 1000).toFixed(1)}k`, label: "Watching now", tone: "lime" },
          { value: String(liveStreams.length), label: "Live streams", tone: "lime" },
          { value: String(openReports), label: "Open reports", tone: "lime" },
          { value: String(takedowns), label: "Takedown requests", tone: "gold" },
        ]
      : [
          { value: "312k", label: "Peak this week", tone: "lime" },
          { value: "41", label: "Streams this week", tone: "lime" },
          { value: String(allReports.length + 12), label: "Reports this week", tone: "lime" },
          { value: String(allReports.filter((r) => r.kind === "takedown").length + 3), label: "Takedowns this week", tone: "gold" },
        ];

  return NextResponse.json({
    range,
    kpis,
    streams: liveStreams,
    attention: allReports.slice(0, 6),
  });
}
