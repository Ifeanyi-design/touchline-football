import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { limits, rateLimit, rateLimitHeaders } from "@/lib/rate-limit";

const schema = z.object({
  plan: z.enum(["premium"]),
  note: z.string().trim().max(500).optional(),
});

/**
 * Plan changes are not self-service: there is no payment provider wired up yet,
 * so "upgrade" records a request for staff instead of flipping the flag. The old
 * behaviour — accepting `plan` in user settings — let anyone grant themselves
 * Premium with one request.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", "Create a free account to request Premium.");

  if (user.plan === "premium") {
    return NextResponse.json({ ok: true, message: "Premium is already active on this account." });
  }

  const limited = await rateLimit({ key: `plan-request:${user.id}`, ...limits.report });
  if (!limited.ok) {
    return apiError("rate_limited", "You already have a request in the queue.", {
      headers: rateLimitHeaders(limited),
    });
  }

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = schema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", "Choose a plan to request.");
  }

  try {
    await db.insert(reports).values({
      kind: "upgrade_request",
      reporterName: user.displayName,
      targetLabel: `Premium · ${user.email}`,
      reason: "Premium access request",
      details: cleanText(parsed.data.note ?? "Requested from the plans page.", 500),
      status: "New",
    });

    return NextResponse.json({
      ok: true,
      message: "Request received. Staff will activate Premium on your account.",
    });
  } catch (error) {
    console.error("[plans] request failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "We could not record the request. Please try again.");
  }
}
