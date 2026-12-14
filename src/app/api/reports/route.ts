import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { clientIp, limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const reportSchema = z.object({
  kind: z.enum(["stream_problem", "chat_report", "takedown", "broadcast_application"]),
  matchId: z.string().trim().max(80).optional().nullable(),
  targetLabel: z.string().trim().min(2, "Provide a target or match title").max(120),
  reason: z.string().trim().min(2, "Provide a reason").max(160),
  details: z.string().trim().max(1000).optional().default(""),
});

export async function GET() {
  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const rows = await db.select().from(reports).orderBy(desc(reports.createdAt));
  return NextResponse.json(
    { reports: rows },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const limited = await rateLimit({
    key: `report:${clientIp(req)}`,
    ...limits.report,
  });
  if (!limited.ok) {
    return apiError("rate_limited", "Too many reports from this network. Try again later.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = reportSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid report");
  }

  const { kind, matchId, targetLabel, reason, details } = parsed.data;

  try {
    const user = await getCurrentUser();
    const [created] = await db
      .insert(reports)
      .values({
        kind,
        reporterName: user?.displayName ?? "Guest",
        matchId: matchId ?? null,
        targetLabel: cleanText(targetLabel, 120),
        reason: cleanText(reason, 160),
        details: cleanText(details, 1000),
        status: kind === "takedown" ? "Waiting" : "New",
      })
      .returning();

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (error) {
    console.error("[reports] submit failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not submit the report. Please try again.");
  }
}
