import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { matches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { makeShortCode } from "@/lib/football-api/sportscore";

const createMatchSchema = z.object({
  homeName: z.string().trim().min(2),
  awayName: z.string().trim().min(2),
  competitionName: z.string().trim().min(2),
  competitionSlug: z.string().trim().optional().default("english-premier-league"),
  kickoffAt: z.string().optional(),
  status: z.enum(["live", "upcoming", "finished"]).default("live"),
  streamSource: z.string().trim().optional().default("Touchline Broadcast Feed"),
  streamEmbedUrl: z.string().trim().optional().nullable(),
  accessTier: z.enum(["free", "account", "premium"]).default("free"),
  allowedRegions: z.string().trim().optional().default("Nigeria, Ghana"),
  rightsHolder: z.string().trim().min(2, "Rights holder required"),
  rightsCleared: z.boolean().default(true),
  venue: z.string().trim().optional().default("National Stadium"),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid match setup" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const id = `custom-${Date.now().toString(36)}`;
  const [created] = await db
    .insert(matches)
    .values({
      id,
      homeSlug: d.homeName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      homeName: d.homeName,
      homeShort: makeShortCode(d.homeName),
      homeColor: "#6FB7FF",
      awaySlug: d.awayName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      awayName: d.awayName,
      awayShort: makeShortCode(d.awayName),
      awayColor: "#FFC857",
      homeScore: d.status === "upcoming" ? null : 0,
      awayScore: d.status === "upcoming" ? null : 0,
      status: d.status,
      statusText: d.status === "live" ? "LIVE 1'" : d.status === "upcoming" ? "Scheduled" : "FT",
      liveMinute: d.status === "live" ? "1'" : null,
      kickoffAt: d.kickoffAt ? new Date(d.kickoffAt) : new Date(),
      competitionSlug: d.competitionSlug,
      competitionName: d.competitionName,
      venue: d.venue,
      accessTier: d.accessTier,
      streamable: true,
      streamSource: d.streamSource,
      streamEmbedUrl: d.streamEmbedUrl || null,
      streamHealth: "Good",
      bitrateMbps: "5.2 Mbps",
      viewersCount: d.status === "live" ? 1200 : 0,
      rightsHolder: d.rightsHolder,
      rightsCleared: d.rightsCleared,
      allowedRegions: d.allowedRegions,
      featuredRank: 1,
      heroImage: "/images/hero-stadium.jpg",
    })
    .returning();

  return NextResponse.json({ match: created }, { status: 201 });
}
