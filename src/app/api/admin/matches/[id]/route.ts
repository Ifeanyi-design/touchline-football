import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";

const patchMatchSchema = z
  .object({
    status: z.enum(["live", "upcoming", "finished"]).optional(),
    homeScore: z.number().int().min(0).max(99).nullable().optional(),
    awayScore: z.number().int().min(0).max(99).nullable().optional(),
    liveMinute: z.string().trim().max(10).nullable().optional(),
    accessTier: z.enum(["free", "account", "premium"]).optional(),
    streamHealth: z.enum(["Good", "Weak signal", "Offline"]).nullable().optional(),
    bitrateMbps: z.string().trim().max(20).nullable().optional(),
    rightsCleared: z.boolean().optional(),
    rightsHolder: z.string().trim().max(80).optional(),
    streamEmbedUrl: z
      .string()
      .trim()
      .url("Enter a full https:// embed URL")
      .refine((value) => value.startsWith("https://"), "Embed URLs must use https")
      .nullable()
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const { id } = await context.params;

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = patchMatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid update");
  }

  const d = parsed.data;
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (d.status !== undefined) {
    patch.status = d.status;
    patch.statusText = d.status === "live" ? "LIVE" : d.status === "upcoming" ? "Scheduled" : "FT";
    if (d.status !== "live") patch.liveMinute = null;
  }
  if (d.homeScore !== undefined) patch.homeScore = d.homeScore;
  if (d.awayScore !== undefined) patch.awayScore = d.awayScore;
  if (d.liveMinute !== undefined) patch.liveMinute = d.liveMinute;
  if (d.accessTier !== undefined) patch.accessTier = d.accessTier;
  if (d.streamHealth !== undefined) patch.streamHealth = d.streamHealth;
  if (d.bitrateMbps !== undefined) patch.bitrateMbps = d.bitrateMbps;
  if (d.rightsCleared !== undefined) patch.rightsCleared = d.rightsCleared;
  if (d.rightsHolder !== undefined) patch.rightsHolder = cleanText(d.rightsHolder, 80);
  if (d.streamEmbedUrl !== undefined) {
    patch.streamEmbedUrl = d.streamEmbedUrl;
    patch.streamable = Boolean(d.streamEmbedUrl);
  }

  try {
    const [updated] = await db.update(matches).set(patch).where(eq(matches.id, id)).returning();
    if (!updated) return apiError("not_found", "Match not found");
    return NextResponse.json({ match: updated });
  } catch (error) {
    console.error("[admin/matches] update failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "Could not update the match.");
  }
}
