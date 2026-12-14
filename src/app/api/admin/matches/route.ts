import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { requireStaff } from "@/lib/admin";
import { apiError, cleanText, isSameOrigin, readJson } from "@/lib/http";
import { makeShortCode } from "@/lib/football-api/sportscore";

const createMatchSchema = z.object({
  homeName: z.string().trim().min(2).max(60),
  awayName: z.string().trim().min(2).max(60),
  competitionName: z.string().trim().min(2).max(80),
  competitionSlug: z.string().trim().min(2).max(80).default("english-premier-league"),
  kickoffAt: z.string().datetime().optional(),
  status: z.enum(["live", "upcoming", "finished"]).default("upcoming"),
  streamSource: z.string().trim().max(80).optional(),
  streamEmbedUrl: z
    .string()
    .trim()
    .url("Enter a full https:// embed URL")
    .refine((value) => value.startsWith("https://"), "Embed URLs must use https")
    .nullable()
    .optional(),
  accessTier: z.enum(["free", "account", "premium"]).default("free"),
  allowedRegions: z.string().trim().max(120).default("Global"),
  rightsHolder: z.string().trim().min(2, "Rights holder required").max(80),
  rightsCleared: z.boolean().default(false),
  venue: z.string().trim().max(80).optional(),
});

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return apiError("forbidden", "This request did not come from Touchline.");
  }

  const staff = await requireStaff();
  if (!staff.ok) return staff.response;

  const body = await readJson(req);
  if (!body.ok) return body.response;

  const parsed = createMatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError("bad_request", parsed.error.issues[0]?.message ?? "Invalid match setup");
  }

  const d = parsed.data;
  const id = `custom-${Date.now().toString(36)}`;
  const kickoff = d.kickoffAt ? new Date(d.kickoffAt) : new Date();

  try {
    const [created] = await db
      .insert(matches)
      .values({
        id,
        homeSlug: slugify(d.homeName),
        homeName: cleanText(d.homeName, 60),
        homeShort: makeShortCode(d.homeName),
        homeColor: "#6FB7FF",
        awaySlug: slugify(d.awayName),
        awayName: cleanText(d.awayName, 60),
        awayShort: makeShortCode(d.awayName),
        awayColor: "#FFC857",
        // No score is invented for a fixture that has not kicked off.
        homeScore: d.status === "upcoming" ? null : 0,
        awayScore: d.status === "upcoming" ? null : 0,
        status: d.status,
        statusText: d.status === "live" ? "LIVE" : d.status === "upcoming" ? "Scheduled" : "FT",
        liveMinute: null,
        kickoffAt: kickoff,
        competitionSlug: d.competitionSlug,
        competitionName: cleanText(d.competitionName, 80),
        venue: d.venue ? cleanText(d.venue, 80) : null,
        accessTier: d.accessTier,
        streamable: Boolean(d.streamEmbedUrl),
        streamSource: d.streamSource ? cleanText(d.streamSource, 80) : null,
        streamEmbedUrl: d.streamEmbedUrl ?? null,
        streamHealth: null,
        bitrateMbps: null,
        viewersCount: 0,
        rightsHolder: cleanText(d.rightsHolder, 80),
        rightsCleared: d.rightsCleared,
        allowedRegions: cleanText(d.allowedRegions, 120),
        featuredRank: 100,
        heroImage: "/images/hero-stadium.jpg",
        updatedAt: new Date(),
      })
      .returning();

    return NextResponse.json({ match: created }, { status: 201 });
  } catch (error) {
    console.error("[admin/matches] create failed:", error instanceof Error ? error.message : error);
    return apiError("server_error", "Could not create the match.");
  }
}
