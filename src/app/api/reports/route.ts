import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const reportSchema = z.object({
  kind: z.enum([
    "stream_problem",
    "chat_report",
    "takedown",
    "broadcast_application",
  ]),
  matchId: z.string().optional().nullable(),
  targetLabel: z.string().trim().min(2, "Provide a target or match title"),
  reason: z.string().trim().min(2, "Provide a reason"),
  details: z.string().trim().optional().default(""),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }
  const rows = await db
    .select()
    .from(reports)
    .orderBy(desc(reports.createdAt));
  return NextResponse.json({ reports: rows });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report" },
        { status: 400 }
      );
    }

    const { kind, matchId, targetLabel, reason, details } = parsed.data;
    const [created] = await db
      .insert(reports)
      .values({
        kind,
        reporterName: user?.displayName ?? "Guest",
        matchId: matchId ?? null,
        targetLabel,
        reason,
        details,
        status: kind === "takedown" ? "Waiting" : "New",
      })
      .returning();

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Report submission failed" },
      { status: 500 }
    );
  }
}
